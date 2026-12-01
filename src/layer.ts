import Meta from 'gi://Meta';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import type {Hitbox} from './hitbox.js';
import {isDesktop} from './presence.js';
import type {Layer} from './settings.js';
import type {CrepeSprite} from './sprite.js';

/**
 * Puts her on the stage, on top of the windows like the shell's own chrome
 * or under them, just above the desktop, and takes her off it. The sprite
 * only shows her; clicks go to the hitbox over her body, right above it.
 *
 * Under the windows she lives in the window group, among the window
 * actors. The compositor restacks that group by lowering every window to
 * the bottom in turn, which leaves any other actor above them all, so she
 * is put back under them after every restack. Clicks reach her there on
 * Wayland, where the shell picks what is under the pointer; on X11 the
 * shell only gets the clicks its input region asks for, and asking for
 * hers would steal them from the windows covering her, so she takes none.
 */
export class SpriteLayer {
    private readonly sprite: CrepeSprite;
    private readonly hitbox: Hitbox;
    /** Null while off the stage. */
    private layer: Layer | null = null;
    private restackHandlerId: number | null = null;
    private fullscreenHandlerId: number | null = null;
    private readonly moveHandlerIds: number[] = [];
    private keepsCompositing = false;

    constructor(sprite: CrepeSprite, hitbox: Hitbox) {
        this.sprite = sprite;
        this.hitbox = hitbox;
    }

    get isShown(): boolean {
        return this.layer !== null;
    }

    get current(): Layer | null {
        return this.layer;
    }

    /** On the stage in `layer`, moved there if she was in the other one. */
    show(layer: Layer): void {
        if (this.layer === layer)
            return;
        this.hide();
        if (layer === 'top')
            this.addTopChrome();
        else
            this.addUnderWindows();
        this.layer = layer;
    }

    hide(): void {
        if (this.layer === 'top') {
            this.stopWatchingFullscreen();
            Main.layoutManager.removeChrome(this.hitbox.actor);
            Main.layoutManager.removeChrome(this.sprite.actor);
        } else if (this.layer === 'behind') {
            if (this.restackHandlerId !== null)
                global.display.disconnect(this.restackHandlerId);
            this.restackHandlerId = null;
            global.window_group.remove_child(this.hitbox.actor);
            global.window_group.remove_child(this.sprite.actor);
        }
        this.layer = null;
    }

    /**
     * Not fullscreen-tracked: she may sit over a fullscreen window, and the
     * layout manager hiding her each time that monitor's fullscreen state
     * flipped had her blinking there.
     */
    private addTopChrome(): void {
        Main.layoutManager.addTopChrome(this.sprite.actor, {
            affectsInputRegion: false,
            affectsStruts: false,
            trackFullscreen: false,
        });
        Main.layoutManager.addTopChrome(this.hitbox.actor, {
            affectsInputRegion: true,
            affectsStruts: false,
            trackFullscreen: false,
        });
        this.watchFullscreen();
    }

    private watchFullscreen(): void {
        this.fullscreenHandlerId = global.display.connect('in-fullscreen-changed', () => this.syncCompositing());
        this.moveHandlerIds.push(
            this.sprite.actor.connect('notify::x', () => this.syncCompositing()),
            this.sprite.actor.connect('notify::y', () => this.syncCompositing()),
        );
        this.syncCompositing();
    }

    private stopWatchingFullscreen(): void {
        if (this.fullscreenHandlerId !== null)
            global.display.disconnect(this.fullscreenHandlerId);
        this.fullscreenHandlerId = null;
        for (const id of this.moveHandlerIds)
            this.sprite.actor.disconnect(id);
        this.moveHandlerIds.length = 0;
        this.setKeepsCompositing(false);
    }

    /**
     * A fullscreen window is handed straight to its monitor, past the
     * compositor and so past her, whenever its buffer allows it: she
     * vanished there and came back by fits. Composited while she stands on
     * that monitor, the window is drawn with her over it; elsewhere it keeps
     * the direct path.
     */
    private syncCompositing(): void {
        const monitorIndex = Main.layoutManager.findIndexForActor(this.sprite.actor);
        this.setKeepsCompositing(monitorIndex >= 0 && global.display.get_monitor_in_fullscreen(monitorIndex));
    }

    private setKeepsCompositing(keeps: boolean): void {
        if (keeps === this.keepsCompositing)
            return;
        this.keepsCompositing = keeps;
        if (keeps)
            Meta.disable_unredirect_for_display(global.display);
        else
            Meta.enable_unredirect_for_display(global.display);
    }

    private addUnderWindows(): void {
        global.window_group.add_child(this.sprite.actor);
        global.window_group.add_child(this.hitbox.actor);
        this.restackHandlerId = global.display.connect('restacked', () => this.sinkUnderWindows());
        this.sinkUnderWindows();
    }

    /** Right under the lowest window that is not the desktop, so above the background and the desktop icons. */
    private sinkUnderWindows(): void {
        const group = global.window_group;
        const lowestWindow = group.get_children().find(child => {
            if (!(child instanceof Meta.WindowActor))
                return false;
            const window = child.get_meta_window();
            return window !== null && !isDesktop(window);
        });
        if (lowestWindow)
            group.set_child_below_sibling(this.sprite.actor, lowestWindow);
        else
            group.set_child_above_sibling(this.sprite.actor, null);
        group.set_child_above_sibling(this.hitbox.actor, this.sprite.actor);
    }
}
