import Clutter from 'gi://Clutter';
import St from 'gi://St';

import {PopupAnimation} from 'resource:///org/gnome/shell/ui/boxpointer.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import type {CrepeSettings} from './settings.js';

/** Where the menu's arrow points from, along her width: her middle. */
const ARROW_ALIGNMENT = 0.5;
/** The keys the menu moves the focus with; pressed in the entry, the focus leaving it is wanted. */
const NAVIGATION_KEYS: readonly number[] = [
    Clutter.KEY_Up, Clutter.KEY_Down, Clutter.KEY_Tab, Clutter.KEY_ISO_Left_Tab,
];

interface Point {
    x: number;
    y: number;
}

export interface CrepeMenuActions {
    openPreferences: () => void;
    /** Sends her off-screen, or brings her back. */
    toggleHidden: () => void;
    isHidden: () => boolean;
    /** Turns notification banners off for the whole session. */
    muteNotifications: () => void;
    /** The daemon runs and she is allowed to use it. */
    canConverse: () => boolean;
    openPrompt: () => void;
    /** Asks her for a show: an outing, or a gesture where she is. */
    doSomething: () => void;
    /** Asks the daemon to drop what it remembers of the conversation. */
    forgetConversation: () => void;
    /** Starts a focus session of the set length, or ends the one going on. */
    toggleFocus: () => void;
    isFocusing: () => boolean;
    /** The text typed in the reminder entry; she answers in her bubble. */
    addReminder: (input: string) => void;
    /** Soonest first, `label` being "15h30 · appeler Paul". */
    pendingReminders: () => readonly {id: string; label: string}[];
    cancelReminder: (id: string) => void;
}

/**
 * The right-click menu on Crêpe: preferences, a show on demand, the crawl and talk switches,
 * a way to send her off-screen and one to hide her for good (the quick
 * settings toggle brings her back). After a flood of notifications it
 * also offers, for a while, to mute them. With the conversation daemon
 * running, it offers to talk to her and to make her forget it. A focus
 * session starts and ends from it too, and a reminder is typed into its
 * entry, the pending ones being listed in a submenu where each can be cancelled.
 */
export class CrepeMenu {
    private readonly settings: CrepeSettings;
    private readonly actions: CrepeMenuActions;
    private readonly menu: PopupMenu.PopupMenu;
    private readonly manager: PopupMenu.PopupMenuManager;
    private readonly muteItem: PopupMenu.PopupMenuItem;
    private readonly converseItem: PopupMenu.PopupMenuItem;
    private readonly forgetItem: PopupMenu.PopupMenuItem;
    private readonly crawlItem: PopupMenu.PopupSwitchMenuItem;
    private readonly talkItem: PopupMenu.PopupSwitchMenuItem;
    private readonly awayItem: PopupMenu.PopupMenuItem;
    private readonly focusItem: PopupMenu.PopupMenuItem;
    private readonly reminderEntry: St.Entry;
    private readonly remindersItem: PopupMenu.PopupSubMenuMenuItem;
    private readonly settingsHandlerIds: number[];
    private readonly stageFocusHandlerId: number;
    /**
     * Where the pointer was when the entry took the keyboard, and whether
     * the last key typed in it was one that moves the focus; null when the
     * entry does not have the keyboard.
     */
    private typingSnapshot: {pointer: Point; navigating: boolean} | null = null;

    /** `name` is what the pack calls her, for the entry that hides her. */
    constructor(sourceActor: Clutter.Actor, settings: CrepeSettings, actions: CrepeMenuActions, name: string) {
        this.settings = settings;
        this.actions = actions;

        // The arrow on the bottom edge opens the menu above her; the shell
        // flips it below on its own when there is no room above. The menu
        // only positions itself against its source, so a plain Clutter actor
        // is enough despite the St.Widget typing.
        this.menu = new PopupMenu.PopupMenu(sourceActor as St.Widget, ARROW_ALIGNMENT, St.Side.BOTTOM);
        Main.uiGroup.add_child(this.menu.actor);
        this.menu.actor.hide();

        // First, so it is noticed while it lasts.
        this.muteItem = new PopupMenu.PopupMenuItem('Couper les notifications');
        this.muteItem.connect('activate', () => {
            this.withdrawMuteOffer();
            this.actions.muteNotifications();
        });
        this.muteItem.visible = false;
        this.menu.addMenuItem(this.muteItem);

        this.converseItem = new PopupMenu.PopupMenuItem('Lui parler…');
        this.converseItem.connect('activate', () => this.actions.openPrompt());
        this.menu.addMenuItem(this.converseItem);

        const showItem = new PopupMenu.PopupMenuItem('Fais quelque chose');
        showItem.connect('activate', () => actions.doSomething());
        this.menu.addMenuItem(showItem);

        const preferencesItem = new PopupMenu.PopupMenuItem('Préférences…');
        preferencesItem.connect('activate', () => actions.openPreferences());
        this.menu.addMenuItem(preferencesItem);

        this.forgetItem = new PopupMenu.PopupMenuItem('Oublier notre conversation');
        this.forgetItem.connect('activate', () => this.actions.forgetConversation());
        this.menu.addMenuItem(this.forgetItem);

        this.focusItem = new PopupMenu.PopupMenuItem('');
        this.focusItem.connect('activate', () => this.actions.toggleFocus());
        this.menu.addMenuItem(this.focusItem);

        // Not an item to activate: a row that only holds the entry, which takes the keyboard on its own.
        const reminderRow = new PopupMenu.PopupBaseMenuItem({activate: false, can_focus: false});
        this.reminderEntry = new St.Entry({
            style_class: 'crepe-prompt-entry',
            hint_text: 'Pense-bête… (15h30 appeler Paul)',
            can_focus: true,
            x_expand: true,
        });
        this.reminderEntry.clutter_text.connect('activate', () => this.submitReminder());
        this.reminderEntry.clutter_text.connect('key-focus-in', () => this.takeTypingSnapshot());
        this.reminderEntry.clutter_text.connect('key-press-event', (_text: Clutter.Text, event: Clutter.Event) => {
            if (this.typingSnapshot)
                this.typingSnapshot.navigating = NAVIGATION_KEYS.includes(event.get_key_symbol());
            return Clutter.EVENT_PROPAGATE;
        });
        reminderRow.add_child(this.reminderEntry);
        this.menu.addMenuItem(reminderRow);

        this.remindersItem = new PopupMenu.PopupSubMenuMenuItem('Pense-bêtes');
        this.remindersItem.visible = false;
        this.menu.addMenuItem(this.remindersItem);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this.crawlItem = new PopupMenu.PopupSwitchMenuItem('Ramper', settings.crawl);
        this.crawlItem.connect('toggled', (_item: PopupMenu.PopupSwitchMenuItem, state: boolean) => {
            this.settings.crawl = state;
        });
        this.menu.addMenuItem(this.crawlItem);

        this.talkItem = new PopupMenu.PopupSwitchMenuItem('Parler', settings.talk);
        this.talkItem.connect('toggled', (_item: PopupMenu.PopupSwitchMenuItem, state: boolean) => {
            this.settings.talk = state;
        });
        this.menu.addMenuItem(this.talkItem);

        this.awayItem = new PopupMenu.PopupMenuItem('Se cacher');
        this.awayItem.connect('activate', () => this.actions.toggleHidden());
        this.menu.addMenuItem(this.awayItem);

        const hideItem = new PopupMenu.PopupMenuItem(`Masquer ${name}`);
        hideItem.connect('activate', () => {
            this.settings.visible = false;
        });
        this.menu.addMenuItem(hideItem);

        // The preferences window can change these settings while the menu exists.
        this.settingsHandlerIds = [
            settings.gsettings.connect('changed::crawl', () => this.syncSwitches()),
            settings.gsettings.connect('changed::talk', () => this.syncSwitches()),
            settings.gsettings.connect('changed::brain', () => this.syncSwitches()),
            settings.gsettings.connect('changed::focus-minutes', () => this.syncFocus()),
        ];

        // The grab it takes on open lets a click elsewhere or Escape close the menu.
        this.manager = new PopupMenu.PopupMenuManager(sourceActor);
        this.manager.addMenu(this.menu, 0);
        this.stageFocusHandlerId = global.stage.connect('notify::key-focus', () => this.keepTypingFocus());
        this.syncConversation();
        this.syncFocus();
        this.syncReminders();
    }

    get isOpen(): boolean {
        return this.menu.isOpen;
    }

    toggle(): void {
        if (!this.menu.isOpen) {
            this.syncSwitches();
            // Left from the last time it was open, it would pull the focus back unasked.
            this.typingSnapshot = null;
        }
        this.menu.toggle();
    }

    close(): void {
        if (this.menu.isOpen)
            this.menu.close(PopupAnimation.NONE);
    }

    offerMute(): void {
        this.muteItem.visible = true;
    }

    withdrawMuteOffer(): void {
        this.muteItem.visible = false;
    }

    /** The daemon came or went: the entries that need it follow, even with the menu open. */
    syncConversation(): void {
        const canConverse = this.actions.canConverse();
        this.converseItem.visible = canConverse;
        this.forgetItem.visible = canConverse;
    }

    /** A session started or ended, from here or from its timer. */
    syncFocus(): void {
        this.focusItem.label.text = this.actions.isFocusing()
            ? 'Arrêter la concentration'
            : `Mode concentration (${this.settings.focusMinutes} min)`;
    }

    /** The list of pending reminders changed, with the menu open or not. */
    syncReminders(): void {
        const pending = this.actions.pendingReminders();
        this.remindersItem.visible = pending.length > 0;
        this.remindersItem.label.text = `Pense-bêtes (${pending.length})`;
        this.remindersItem.menu.removeAll();
        for (const {id, label} of pending) {
            const item = new PopupMenu.PopupMenuItem(`${label}  ✕`);
            item.connect('activate', () => this.actions.cancelReminder(id));
            this.remindersItem.menu.addMenuItem(item);
        }
    }

    destroy(): void {
        global.stage.disconnect(this.stageFocusHandlerId);
        for (const id of this.settingsHandlerIds)
            this.settings.gsettings.disconnect(id);
        this.manager.removeMenu(this.menu);
        this.menu.destroy();
    }

    private submitReminder(): void {
        const input = this.reminderEntry.text.trim();
        if (input.length === 0)
            return;
        this.reminderEntry.text = '';
        // Closed first: her answer shows over her head, where the menu would sit.
        this.close();
        this.actions.addReminder(input);
    }

    /**
     * The shell only places the menu against her when it lays it out again,
     * and every key typed in the entry does that: with her gone elsewhere
     * meanwhile, the menu jumps to her, an item lands under a pointer that
     * stayed still and takes the keyboard on hover, mid-reminder. A focus
     * that leaves the entry with the pointer where it was and no navigation
     * key pressed is given back; otherwise someone chose another item.
     */
    private keepTypingFocus(): void {
        const snapshot = this.typingSnapshot;
        if (!snapshot || !this.menu.isOpen)
            return;
        const focus = (global.stage as Clutter.Stage).get_key_focus();
        if (focus === this.reminderEntry.clutter_text)
            return;
        if (!snapshot.navigating && samePoint(currentPointer(), snapshot.pointer)) {
            this.reminderEntry.grab_key_focus();
            return;
        }
        this.typingSnapshot = null;
    }

    private takeTypingSnapshot(): void {
        this.typingSnapshot = {pointer: currentPointer(), navigating: false};
    }

    private syncSwitches(): void {
        this.crawlItem.setToggleState(this.settings.crawl);
        this.talkItem.setToggleState(this.settings.talk);
        this.awayItem.label.text = this.actions.isHidden() ? 'Revenir' : 'Se cacher';
        this.syncConversation();
        this.syncFocus();
    }
}

function currentPointer(): Point {
    const [x, y] = global.get_pointer();
    return {x, y};
}

function samePoint(first: Point, second: Point): boolean {
    return first.x === second.x && first.y === second.y;
}
