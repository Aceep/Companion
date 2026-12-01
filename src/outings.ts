import Meta from 'gi://Meta';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {
    BUSY_RETRY_MS,
    DROP_IN_GESTURES,
    EXPLORE_GESTURES,
    ON_THE_SPOT_GESTURES,
    inRandomOrder,
    nextOutingDelay,
    onlyBusy,
    pickSight,
    type Sight,
} from './antics.js';
import type {IdleBehaviour} from './behaviour.js';
import {Boredom, STILL_BEFORE_BORED} from './boredom.js';
import type {EyesFollower} from './gaze.js';
import {isDesktop, type Presence} from './presence.js';
import type {Positioner} from './positioner.js';
import type {CrepeSettings} from './settings.js';
import type {CrepeSprite} from './sprite.js';
import type {TimerPool} from './timers.js';
import {visitBlockers, visitSpot} from './visits.js';

/** Arrived, she takes the sight in for this long before her gesture. */
const LOOK_BEFORE_GESTURE = 1500;
/** From her arrival to the way home. */
const STAY = 6 * 1000;
/** Asleep, carried or mid-crawl she cannot set off home: she tries again this often. */
const RETURN_RETRY = 5 * 1000;
/** A trip sent elsewhere on the way (a window to get out of the way of) never arrives: past this, she heads home anyway. */
const TRIP_PATIENCE = 2 * 60 * 1000;
/** Sides of her frame: a sight closer than this is no trip. */
const SHORTEST_TRIP = 2;

/**
 * Her outings: every so often, as lively as the setting says, she leaves
 * her spot to look in on the window you work in, or to go and see
 * another window or a corner of the screen; she looks, makes a gesture,
 * has a word for you when it is you she came to see, and crawls home. Asked for one (her menu, the
 * shortcut), she sets off at once, or makes a gesture on the spot when
 * she cannot go anywhere. With the setting for it, your boredom sends
 * her out too: nothing touched for a minute and a half with you still at
 * the desk and she comes to see you about it, and a window that keeps
 * loading gets her doing something else. An outing is a visit as far as the presence is
 * concerned, so her spot stays hers. `antics.ts` decides; this only
 * looks around and moves her.
 */
export class Outings {
    private readonly sprite: CrepeSprite;
    private readonly presence: Presence;
    private readonly behaviour: IdleBehaviour;
    private readonly positioner: Positioner;
    private readonly eyes: EyesFollower;
    private readonly timers: TimerPool;
    private readonly settings: CrepeSettings;
    /** A meeting, silent or hidden: she keeps to her spot. */
    private readonly inMeeting: () => boolean;
    private readonly idleMonitor: Meta.IdleMonitor;
    private readonly boredom = new Boredom();
    private stillWatchId: number | null = null;
    private running = false;
    /** From setting off to turning back; the visits leave her alone meanwhile. */
    private out = false;
    private cancelNext: (() => void) | null = null;
    private cancelGesture: (() => void) | null = null;
    private cancelReturn: (() => void) | null = null;

    constructor(
        sprite: CrepeSprite,
        presence: Presence,
        behaviour: IdleBehaviour,
        positioner: Positioner,
        eyes: EyesFollower,
        timers: TimerPool,
        settings: CrepeSettings,
        inMeeting: () => boolean,
    ) {
        this.sprite = sprite;
        this.presence = presence;
        this.behaviour = behaviour;
        this.positioner = positioner;
        this.eyes = eyes;
        this.timers = timers;
        this.settings = settings;
        this.inMeeting = inMeeting;
        this.idleMonitor = global.backend.get_core_idle_monitor();
    }

    /** Goes out only while she is shown; whatever outing she is on, the presence ends it when she is hidden. */
    sync(active: boolean): void {
        if (!active) {
            this.stop();
            return;
        }
        if (this.running)
            return;
        this.running = true;
        this.scheduleNext();
        this.watchStillness();
    }

    /** On an outing, on her way there or stopped there. */
    get isOut(): boolean {
        return this.out;
    }

    stop(): void {
        this.running = false;
        this.out = false;
        this.unwatchStillness();
        this.cancelNext?.();
        this.cancelNext = null;
        this.cancelGesture?.();
        this.cancelGesture = null;
        this.cancelReturn?.();
        this.cancelReturn = null;
    }

    /** The liveliness or the boredom setting changed: the wait under way is picked again, the watch follows. */
    refresh(): void {
        if (!this.running)
            return;
        this.scheduleNext();
        this.watchStillness();
    }

    /** Asked for a show: an outing right now, or a gesture where she is when she cannot set off. */
    perform(): void {
        if (!this.running || this.goOut())
            return;
        this.gesture(ON_THE_SPOT_GESTURES);
    }

    /** A window has kept you waiting long enough for her to tap at it for a while: she finds something else to do. */
    passTheTime(): void {
        const now = Date.now();
        if (!this.running || !this.settings.entertainWhenBored || !this.boredom.isDue(now))
            return;
        if (this.goOut())
            this.boredom.entertained(now);
    }

    private watchStillness(): void {
        this.unwatchStillness();
        if (this.settings.entertainWhenBored)
            this.stillWatchId = this.idleMonitor.add_idle_watch(STILL_BEFORE_BORED, () => this.comeAndSee());
    }

    private unwatchStillness(): void {
        if (this.stillWatchId !== null)
            this.idleMonitor.remove_watch(this.stillWatchId);
        this.stillWatchId = null;
    }

    /**
     * You are there and have not touched anything for a while: she comes
     * to the window you were in and says so, or says it from where she is
     * when that window is next to her or there is none.
     */
    private comeAndSee(): void {
        const now = Date.now();
        if (!this.boredom.isDue(now))
            return;
        if (this.goOut('ennui')) {
            this.boredom.entertained(now);
            return;
        }
        if (!this.behaviour.gesture('regard'))
            return;
        this.behaviour.remark('ennui');
        this.boredom.entertained(now);
    }

    private scheduleNext(): void {
        this.cancelNext?.();
        this.cancelNext = null;
        const delay = nextOutingDelay(this.settings.liveliness, Math.random);
        if (delay === null)
            return;
        this.cancelNext = this.timers.schedule(delay, () => this.setOffOnTime());
    }

    /** Her own outing is due; carried or mid-crawl she tries again shortly, otherwise the next one is picked. */
    private setOffOnTime(): void {
        this.cancelNext = null;
        if (!this.goOut() && onlyBusy(visitBlockers(this.presence, this.behaviour, this.inMeeting()))) {
            this.cancelNext = this.timers.schedule(BUSY_RETRY_MS, () => this.setOffOnTime());
            return;
        }
        this.scheduleNext();
    }

    /**
     * False when she is not free to leave her spot, not allowed to crawl,
     * or has nowhere to go. Sent by your boredom (`ennui`), it is you she
     * comes to see, and that is what her line is about.
     */
    private goOut(line: 'passage' | 'ennui' = 'passage'): boolean {
        if (!this.settings.crawl || visitBlockers(this.presence, this.behaviour, this.inMeeting()).length > 0)
            return false;
        const sights = line === 'ennui' ? this.sights().filter(sight => sight.kind === 'drop-in') : this.sights();
        const sight = pickSight(sights, this.positioner.position, SHORTEST_TRIP * this.sprite.size, Math.random);
        if (!sight)
            return false;
        if (!this.presence.visit(sight.spot, sight.room, () => this.arrived(sight, line)))
            return false;
        this.out = true;
        this.cancelReturn?.();
        this.cancelReturn = this.timers.schedule(TRIP_PATIENCE, () => this.headHome());
        return true;
    }

    private arrived(sight: Sight, line: 'passage' | 'ennui'): void {
        this.eyes.lookAt(sight.lookAt, STAY);
        this.cancelGesture?.();
        this.cancelGesture = this.timers.schedule(LOOK_BEFORE_GESTURE, () => {
            this.cancelGesture = null;
            if (sight.kind === 'explore') {
                this.gesture(EXPLORE_GESTURES);
                return;
            }
            // The gesture first, the line after it: she came to say something, every other time.
            this.gesture(DROP_IN_GESTURES);
            this.behaviour.remark(line);
        });
        this.cancelReturn?.();
        this.cancelReturn = this.timers.schedule(STAY, () => this.headHome());
    }

    private headHome(): void {
        this.cancelReturn = null;
        // Carried or sent off meanwhile: the outing is over already.
        if (!this.presence.isVisiting) {
            this.out = false;
            return;
        }
        // A crawl of her own is finished first, and asleep she cannot set off: she tries again.
        if (this.behaviour.isCrawling || !this.presence.endVisit()) {
            this.cancelReturn = this.timers.schedule(RETURN_RETRY, () => this.headHome());
            return;
        }
        this.out = false;
    }

    /** The first of `names`, in a random order, that she is free to make and that the pack drew. */
    private gesture(names: readonly string[]): void {
        for (const name of inRandomOrder(names, Math.random)) {
            if (this.behaviour.gesture(name))
                return;
        }
    }

    /** Every window of the workspace, the one you work in apart, and the four corners of every monitor. */
    private sights(): Sight[] {
        const size = this.sprite.size;
        const focused = global.display.focus_window;
        const sights: Sight[] = [];
        for (const window of this.windows()) {
            const room = window.get_monitor();
            const area = this.positioner.placementAreaOfMonitor(room);
            const y = this.positioner.rowIn(room);
            if (!area || y === null)
                continue;
            const frame = window.get_frame_rect();
            sights.push({
                kind: window === focused ? 'drop-in' : 'explore',
                spot: visitSpot(frame, size, area, y),
                room,
                lookAt: {x: frame.x + frame.width / 2, y: frame.y + frame.height / 2},
            });
        }
        for (const monitor of Main.layoutManager.monitors) {
            const area = this.positioner.placementAreaOfMonitor(monitor.index);
            if (!area)
                continue;
            // From a corner there is only the room itself to look at.
            const lookAt = {x: monitor.x + monitor.width / 2, y: monitor.y + monitor.height / 2};
            for (const x of [area.minX, area.maxX]) {
                for (const y of [area.minY, area.maxY])
                    sights.push({kind: 'explore', spot: {x, y}, room: monitor.index, lookAt});
            }
        }
        return sights;
    }

    /** The windows she could go and see: normal ones, shown, on this workspace, the desktop's left out. */
    private windows(): Meta.Window[] {
        const workspace = global.workspace_manager.get_active_workspace();
        return global.display.get_tab_list(Meta.TabList.NORMAL, workspace).filter(window =>
            !window.minimized && !isDesktop(window) && window.get_window_type() === Meta.WindowType.NORMAL);
    }
}
