import type {VisitBlocker} from './curiosity.js';
import type {Point} from './geometry.js';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** The top notch of the liveliness setting. */
export const LIVELIEST = 4;
/** Average wait between two outings of her own at each notch of the liveliness setting; 0 is never. */
const OUTING_EVERY: readonly number[] = [0, 20 * MINUTE, 10 * MINUTE, 5 * MINUTE, 2 * MINUTE];
/**
 * What the liveliness setting does to her other rhythms, crawls, idle remarks and
 * fidgets: their own settings are the middle notch, and the calmest notch slows them
 * down without stopping them. A factor rather than minutes added, so a short
 * interval and a long one change alike.
 */
const LIVELINESS_FACTOR: readonly number[] = [2, 1.5, 1, 0.6, 0.35];
/** Each wait is picked around the average, like her crawls: never like clockwork. */
const INTERVAL_SPREAD: [number, number] = [2 / 3, 4 / 3];
/** Due while she was only busy for a moment: she tries again this soon rather than a whole wait later. */
export const BUSY_RETRY_MS = 15 * SECOND;
/** What keeps her from an outing for a moment only; anything else is her wish or yours, and the turn is skipped. */
const BRIEF_BLOCKERS: readonly VisitBlocker[] = ['carried', 'crawling'];

/** Looking in on you: a wave, a sigh, or a glance at the pointer. */
export const DROP_IN_GESTURES: readonly string[] = ['coucou', 'soupir', 'regard'];
/** In front of something she went to see: puzzled, or already bored by it. */
export const EXPLORE_GESTURES: readonly string[] = ['gratter', 'baillement', 'soupir'];
/** Asked for a show where she cannot go anywhere. */
export const ON_THE_SPOT_GESTURES: readonly string[] = ['applaudissement', 'gratter', 'coucou', 'pouce'];

/** The average wait between two outings at that notch, 0 when she never goes out by herself. */
export function outingIntervalMs(liveliness: number): number {
    const notch = Math.min(LIVELIEST, Math.max(0, Math.round(liveliness)));
    return OUTING_EVERY[notch] ?? 0;
}

/** What to multiply her crawl, remark and fidget waits by at that notch. */
export function livelinessFactor(liveliness: number): number {
    const notch = Math.min(LIVELIEST, Math.max(0, Math.round(liveliness)));
    return LIVELINESS_FACTOR[notch] ?? 1;
}

/** The wait before her next outing, or null when she never goes out by herself. `random` is in [0, 1). */
export function nextOutingDelay(liveliness: number, random: () => number): number | null {
    const average = outingIntervalMs(liveliness);
    if (average <= 0)
        return null;
    const [low, high] = INTERVAL_SPREAD;
    return Math.round(average * (low + random() * (high - low)));
}

/** Whether what keeps her from an outing is over soon, so it is worth trying again shortly. */
export function onlyBusy(blockers: readonly VisitBlocker[]): boolean {
    return blockers.length > 0 && blockers.every(blocker => BRIEF_BLOCKERS.includes(blocker));
}

/** `drop-in`: by the window you work in. `explore`: something else on the screen, a window or a corner. */
export type OutingKind = 'drop-in' | 'explore';

/** Somewhere worth an outing. */
export interface Sight {
    kind: OutingKind;
    /** Where her top-left corner stops. */
    spot: Point;
    /** The monitor `spot` is on. */
    room: number;
    /** What her eyes go to once there. */
    lookAt: Point;
}

/**
 * Where an outing from `from` goes: a sight at least `minDistance` away,
 * a trip of a few pixels being no outing. Looking in on you and exploring
 * get even odds when both can be done, however many sights each has.
 * Null with nowhere to go. `random` is in [0, 1).
 */
export function pickSight(sights: readonly Sight[], from: Point, minDistance: number, random: () => number): Sight | null {
    const reachable = sights.filter(sight => Math.hypot(sight.spot.x - from.x, sight.spot.y - from.y) >= minDistance);
    const kinds = [...new Set(reachable.map(sight => sight.kind))];
    const kind = kinds[Math.floor(random() * kinds.length)];
    const ofKind = reachable.filter(sight => sight.kind === kind);
    return ofKind[Math.floor(random() * ofKind.length)] ?? null;
}

/** `items` in a random order, for trying each in turn. `random` is in [0, 1). */
export function inRandomOrder<T>(items: readonly T[], random: () => number): T[] {
    const shuffled = [...items];
    for (let last = shuffled.length - 1; last > 0; last--) {
        const other = Math.floor(random() * (last + 1));
        const moved = shuffled[last] as T;
        shuffled[last] = shuffled[other] as T;
        shuffled[other] = moved;
    }
    return shuffled;
}
