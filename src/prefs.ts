import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {LIVELIEST, livelinessFactor, outingIntervalMs} from './antics.js';
import {fetchStatus, type BrainStatus} from './brain.js';
import {BUILTIN_PACK_ID, listPacks, loadPack, packsDirectory, type LoadedPack} from './packs.js';
import {pastimeIntervalMs} from './pastimes.js';
import {ANTICS_SHORTCUT_KEY, TALK_SHORTCUT_KEY} from './settings.js';
import {STAT_COUNTERS, parseStats, sumDays, type StatCounter} from './stats.js';
import {OUTFIT_IDS, parseBirthday, type OutfitId} from './wardrobe.js';

const DAEMON_README_PATH = 'blob/main/daemon/README.md';
const MINUTE = 60 * 1000;

const STAT_LABELS: Record<StatCounter, string> = {
    notifications: 'Notifications',
    errors: 'Erreurs',
    successes: 'Succès',
    clicks: 'Clics',
    drags: 'Déplacements',
    sulks: 'Bouderies',
    storms: 'Départs furieux',
    nudges: 'Messages de scripts',
    talks: 'Répliques',
    crawls: 'Promenades',
    remarks: 'Remarques spontanées',
    pipelines: 'Pipelines en échec',
    commands: 'Commandes en échec',
    ignored: 'Pense-bêtes ignorés',
    focus: 'Sessions de concentration',
};

/** The groups of the statistics page: a title and how many days back it adds up, today included. */
const STAT_PERIODS: readonly {title: string; days: number}[] = [
    {title: "Aujourd'hui", days: 1},
    {title: '7 jours', days: 7},
    {title: '30 jours', days: 30},
];

export default class CrepePreferences extends ExtensionPreferences {
    override async fillPreferencesWindow(window: Adw.PreferencesWindow): Promise<void> {
        const settings = this.getSettings();
        const builtinAssets = this.dir.get_child('assets');
        // The pack she is drawn from right now: its name and word label the rows, its gaps grey some of them out.
        const pack = loadPack(settings.get_string('sprite-pack'), builtinAssets);
        window.add(characterPage(window, settings, pack));
        window.add(reactionsPage(settings, pack));
        window.add(workPage(settings));
        window.add(appearancePage(window, settings, builtinAssets, pack));
        window.add(this.brainPage(window, settings));
        window.add(statsPage(window, settings));
    }

    private brainPage(window: Adw.PreferencesWindow, settings: Gio.Settings): Adw.PreferencesPage {
        const page = new Adw.PreferencesPage({title: 'Cerveau', iconName: 'user-available-symbolic'});

        const conversation = new Adw.PreferencesGroup({
            title: 'Conversation',
            description: 'Avec crepe-daemon lancé, elle peut répondre à ce que tu lui écris. Sans lui, rien ne change.',
        });
        conversation.add(switchRow(settings, 'brain', 'Parler avec le démon', 'Ajoute « Lui parler… » à son menu et active le raccourci.'));
        conversation.add(switchRow(settings, 'brain-remarks', 'Remarques spontanées', 'Une remarque sur trois vient du démon. Chacune compte comme une requête.'));
        conversation.add(shortcutRow(window, settings, TALK_SHORTCUT_KEY, 'Raccourci pour lui parler'));
        page.add(conversation);

        const daemon = new Adw.PreferencesGroup({title: 'Démon'});
        daemon.add(statusRow(window));
        const install = new Adw.ActionRow({
            title: 'Installation',
            subtitle: 'Installer avec scripts/install-daemon.sh, puis enregistrer la clé avec python -m crepe_daemon --set-key',
        });
        const url = this.metadata.url;
        if (typeof url === 'string' && url.length > 0) {
            install.add_suffix(new Gtk.LinkButton({
                label: 'daemon/README.md',
                uri: `${url}/${DAEMON_README_PATH}`,
                valign: Gtk.Align.CENTER,
            }));
        }
        daemon.add(install);
        page.add(daemon);
        return page;
    }

}

/** How lively she is, where she goes, what she says and when she sleeps. */
function characterPage(window: Adw.PreferencesWindow, settings: Gio.Settings, pack: LoadedPack): Adw.PreferencesPage {
    const page = new Adw.PreferencesPage({title: 'Caractère', iconName: 'face-plain-symbolic'});

    const liveliness = new Adw.PreferencesGroup({title: 'Vivacité'});
    liveliness.add(livelinessRow(settings));
    liveliness.add(shortcutRow(window, settings, ANTICS_SHORTCUT_KEY, 'Raccourci « Fais quelque chose »'));
    liveliness.add(switchRow(settings, 'entertain-when-bored', "Me distrait quand je m'ennuie", 'Sans clavier ni souris une minute et demie, ou quand un chargement traîne.'));
    page.add(liveliness);

    const moves = new Adw.PreferencesGroup({title: 'Déplacements'});
    const crawl = expanderRow(settings, 'crawl', 'Se promène', 'Change de place et sort voir tes fenêtres.');
    crawl.add_row(crawlIntervalRow(settings));
    crawl.add_row(spinRow(settings, 'homesick-percent', 'Retour à sa place après un déplacement', 'Doublé si elle est agacée, toujours si elle boude.', 0, 100, '%'));
    moves.add(crawl);
    moves.add(switchRow(settings, 'perch', 'Se perche sur la fenêtre active', 'Sur sa barre de titre, au lieu de sa place.'));
    moves.add(switchRow(settings, 'dodge', "S'écarte de la fenêtre active", 'Quand elle la cache, puis revient.'));
    page.add(moves);

    const word = pack.manifest.word;
    const speech = new Adw.PreferencesGroup({title: 'Parole'});
    const talk = expanderRow(settings, 'talk', 'Parle', 'Remarques et réactions dans une bulle.');
    talk.add_row(spinRow(settings, 'comment-interval-minutes', 'Remarques spontanées toutes les', 'En moyenne. 0 = jamais.', 0, 180, 'min'));
    talk.add_row(spinRow(settings, 'crepe-speech', `Parle ${word}`, 'Avec la phrase lisible en petit dessous.', 0, 100, '%'));
    talk.add_row(switchRow(settings, 'react-to-music', 'Commente la musique', 'Les nouveaux morceaux, de temps en temps.'));
    speech.add(talk);
    page.add(speech);

    const sleep = new Adw.PreferencesGroup({title: 'Sommeil'});
    sleep.add(spinRow(settings, 'sleep-after-minutes', "S'endort après", 'Sans clavier ni souris.', 1, 120, 'min'));
    sleep.add(spinRow(settings, 'bedtime-hour', 'Va se coucher à partir de', "Jusqu'à 6 h du matin. 0 = jamais.", 0, 23, 'h'));
    page.add(sleep);
    return page;
}

/** What she reacts to, and the words that decide how. */
function reactionsPage(settings: Gio.Settings, pack: LoadedPack): Adw.PreferencesPage {
    const page = new Adw.PreferencesPage({title: 'Réactions', iconName: 'preferences-system-notifications-symbolic'});

    const reactions = new Adw.PreferencesGroup({title: 'Réactions'});
    reactions.add(switchRow(settings, 'react-to-notifications', 'Réagit aux notifications', 'Sursaute, puis facepalm ou pouce levé selon les mots-clés.'));
    reactions.add(switchRow(settings, 'react-to-windows', 'Réagit aux titres de fenêtre', 'Guette les mots-clés dans le titre de la fenêtre active.'));
    reactions.add(packRow(
        switchRow(settings, 'ink', "Crache de l'encre quand elle est furieuse", "Quelques taches qui s'effacent seules."),
        pack.dir.get_child('encre').query_exists(null), "Ce pack n'a pas dessiné d'encre."));
    reactions.add(packRow(
        switchRow(settings, 'eyes-follow', 'Suit la souris des yeux', 'Au repos, elle regarde vers le pointeur.'),
        !pack.review.missing.includes('yeux_est'), "Ce pack n'a pas dessiné les yeux tournés (poses yeux_*)."));
    page.add(reactions);

    const keywords = new Adw.PreferencesGroup({
        title: 'Mots-clés',
        description: "Séparés par des virgules, majuscules ou non. L'erreur l'emporte sur le succès.",
    });
    keywords.add(keywordsRow(settings, 'error-keywords', 'Facepalm sur'));
    keywords.add(keywordsRow(settings, 'success-keywords', 'Pouce levé sur'));
    keywords.add(keywordsRow(settings, 'busy-keywords', 'Tâche longue tant que le titre contient'));
    page.add(keywords);
    return page;
}

/** When she keeps quiet or out of sight, and how she follows the working day. */
function workPage(settings: Gio.Settings): Adw.PreferencesPage {
    const page = new Adw.PreferencesPage({title: 'Travail', iconName: 'alarm-symbolic'});

    const focus = new Adw.PreferencesGroup({
        title: 'Concentration',
        description: 'Lancée depuis son menu : ni remarques, ni promenades, ni réactions.',
    });
    focus.add(spinRow(settings, 'focus-minutes', 'Durée', '', 5, 180, 'min'));
    focus.add(switchRow(settings, 'focus-dnd', 'Ne pas déranger', 'Coupe les bannières de notification, puis les remet.'));
    page.add(focus);

    const discretion = new Adw.PreferencesGroup({title: 'Discrétion'});
    discretion.add(switchRow(settings, 'hide-during-screencast', "Se cache pendant le partage d'écran", "Et pendant un enregistrement d'écran."));
    discretion.add(switchRow(settings, 'quiet-during-calls', 'Se tait pendant les appels', 'Micro ou caméra utilisés ; elle résume ensuite ce que les scripts ont dit.'));
    page.add(discretion);

    const day = new Adw.PreferencesGroup({title: 'Journée'});
    day.add(spinRow(settings, 'pause-reminder-minutes', 'Rappelle de faire une pause après', "D'activité sans trois minutes de calme. 0 = jamais.", 0, 180, 'min'));
    const recap = expanderRow(settings, 'recap', 'Bilan du soir', 'Une fois par jour, elle résume la journée.');
    recap.add_row(spinRow(settings, 'recap-hour', 'Heure', 'Si elle est réveillée et visible.', 0, 23, 'h'));
    day.add(recap);
    page.add(day);
    return page;
}

/** How each outfit is named in the « Tenue forcée » list. */
const OUTFIT_LABELS: Record<OutfitId, string> = {
    masque_nuit: 'Masque de nuit (quand elle dort)',
    bonnet: 'Bonnet',
    lunettes: 'Lunettes de soleil',
    chapeau_fete: "Chapeau d'anniversaire",
    verre: 'Verre',
    transat: 'Transat',
};

function outfitsGroup(settings: Gio.Settings, pack: LoadedPack): Adw.PreferencesGroup {
    const hasOutfits = pack.dir.get_child('tenues.json').query_exists(null);
    const group = new Adw.PreferencesGroup({title: 'Tenues', sensitive: hasOutfits});
    if (!hasOutfits)
        group.description = "Ce pack n'a pas de tenues (pas de tenues.json) : rien à porter.";
    const outfits = expanderRow(settings, 'outfits', "S'habille selon le jour", "Bonnet l'hiver, lunettes l'été, chapeau à son anniversaire…");
    outfits.add_row(birthdayRow(settings));
    outfits.add_row(overrideRow(settings));
    group.add(outfits);
    return group;
}

/** Saved only once it is a date of the year; until then the row says it is wrong and the setting keeps its value. */
function birthdayRow(settings: Gio.Settings): Adw.EntryRow {
    const row = new Adw.EntryRow({title: 'Anniversaire (MM-JJ)', text: settings.get_string('birthday')});
    row.showApplyButton = true;
    row.connect('changed', () => {
        if (parseBirthday(row.text) === null)
            row.add_css_class('error');
        else
            row.remove_css_class('error');
    });
    row.connect('apply', () => {
        if (parseBirthday(row.text) === null)
            return;
        settings.set_string('birthday', row.text.trim());
    });
    return row;
}

/** « Aucune » follows the rules; any other entry is worn whatever the date. Bound by hand like the layer row. */
function overrideRow(settings: Gio.Settings): Adw.ComboRow {
    const values: readonly string[] = ['', ...OUTFIT_IDS];
    const row = new Adw.ComboRow({
        title: 'Tenue forcée',
        subtitle: 'Portée quel que soit le jour, pour la montrer.',
        model: Gtk.StringList.new(['Aucune', ...OUTFIT_IDS.map(id => OUTFIT_LABELS[id])]),
    });
    const sync = () => {
        row.selected = Math.max(0, values.indexOf(settings.get_string('outfit-override')));
    };
    sync();
    const handlerId = settings.connect('changed::outfit-override', sync);
    row.connect('destroy', () => settings.disconnect(handlerId));
    row.connect('notify::selected', () => {
        const value = values[row.selected];
        if (value !== undefined && value !== settings.get_string('outfit-override'))
            settings.set_string('outfit-override', value);
    });
    return row;
}

/** A row for something the pack may not have drawn: greyed out, with the reason, when it has not. */
function packRow<T extends Adw.PreferencesRow & {subtitle: string | null}>(row: T, available: boolean, reason: string): T {
    if (!available) {
        row.sensitive = false;
        row.subtitle = reason;
    }
    return row;
}

/** The pack she is drawn from, her size and whether she shows. */
function appearancePage(window: Adw.PreferencesWindow, settings: Gio.Settings, builtinAssets: Gio.File, pack: LoadedPack): Adw.PreferencesPage {
    const page = new Adw.PreferencesPage({title: 'Apparence', iconName: 'preferences-desktop-appearance-symbolic'});

    const character = new Adw.PreferencesGroup({
        title: 'Personnage',
        description: 'Un dossier avec un pack.json, dans le dossier des packs. PACKS.md explique comment en dessiner un.',
    });
    character.add(packChoiceRow(settings));
    character.add(packStateRow(settings, builtinAssets));
    character.add(packsFolderRow(window));
    page.add(character);

    const display = new Adw.PreferencesGroup({title: 'Affichage'});
    display.add(spinRow(settings, 'scale', 'Taille', "Pixels d'écran par pixel du sprite : 240 px à 3.", 1, 8, '×'));
    display.add(switchRow(settings, 'visible', `Afficher ${pack.manifest.name}`, 'Comme le bouton des réglages rapides.'));
    display.add(layerRow(settings));
    page.add(display);
    page.add(outfitsGroup(settings, pack));
    return page;
}

/** Crêpe first, then every folder of the packs directory, the unusable ones marked; choosing one writes the setting. */
function packChoiceRow(settings: Gio.Settings): Adw.ComboRow {
    const choices: {id: string; label: string}[] = [
        {id: BUILTIN_PACK_ID, label: 'Crêpe (intégrée)'},
        ...listPacks().map(entry => ({
            id: entry.id,
            label: entry.manifest ? `${entry.manifest.name} (${entry.id})` : `${entry.id} (pack illisible)`,
        })),
    ];
    const current = settings.get_string('sprite-pack');
    // A pack named in the setting but gone from the folder stays listed, so the row shows what is set.
    if (!choices.some(choice => choice.id === current))
        choices.push({id: current, label: `${current} (introuvable)`});

    const row = new Adw.ComboRow({
        title: 'Personnage',
        subtitle: 'Le changement est immédiat ; une bouderie en cours est oubliée.',
        model: Gtk.StringList.new(choices.map(choice => choice.label)),
    });
    const sync = () => {
        const index = choices.findIndex(choice => choice.id === settings.get_string('sprite-pack'));
        row.selected = Math.max(0, index);
    };
    sync();
    const handlerId = settings.connect('changed::sprite-pack', sync);
    row.connect('destroy', () => settings.disconnect(handlerId));
    row.connect('notify::selected', () => {
        const choice = choices[row.selected];
        if (choice && choice.id !== settings.get_string('sprite-pack'))
            settings.set_string('sprite-pack', choice.id);
    });
    return row;
}

/** What the extension makes of the chosen pack: loaded, with what it does differently, or refused and why. */
function packStateRow(settings: Gio.Settings, builtinAssets: Gio.File): Adw.ActionRow {
    const row = new Adw.ActionRow({title: 'État'});
    const sync = () => {
        row.subtitle = describePack(loadPack(settings.get_string('sprite-pack'), builtinAssets));
    };
    sync();
    const handlerId = settings.connect('changed::sprite-pack', sync);
    row.connect('destroy', () => settings.disconnect(handlerId));
    return row;
}

function describePack(pack: LoadedPack): string {
    if (pack.fallbackReason !== null)
        return `Pack refusé, Crêpe à la place : ${pack.fallbackReason}`;
    if (pack.builtIn)
        return 'Crêpe, le pack intégré. Tout est là.';
    const who = pack.manifest.author ? `${pack.manifest.name}, de ${pack.manifest.author}.` : `${pack.manifest.name}.`;
    const notes = pack.review.notes.length > 0 ? pack.review.notes.join(' ') : 'Toutes les animations sont là.';
    return `${who} ${notes}`;
}

/** Where to drop a pack, with a button that opens the folder in the file manager, creating it first. */
function packsFolderRow(window: Adw.PreferencesWindow): Adw.ActionRow {
    const directory = packsDirectory();
    const row = new Adw.ActionRow({title: 'Dossier des packs', subtitle: directory.get_path() ?? ''});
    const button = new Gtk.Button({label: 'Ouvrir', valign: Gtk.Align.CENTER});
    button.connect('clicked', () => {
        if (!directory.query_exists(null))
            directory.make_directory_with_parents(null);
        new Gtk.FileLauncher({file: directory}).launch(window, null, null);
    });
    row.add_suffix(button);
    row.activatableWidget = button;
    return row;
}

function switchRow(settings: Gio.Settings, key: string, title: string, subtitle: string): Adw.SwitchRow {
    const row = new Adw.SwitchRow({title, subtitle});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

/**
 * A setting that turns a whole behaviour on or off, with the rows that only
 * matter when it is on folded under it: switched off, they fold away.
 */
function expanderRow(settings: Gio.Settings, key: string, title: string, subtitle: string): Adw.ExpanderRow {
    const row = new Adw.ExpanderRow({title, subtitle, showEnableSwitch: true});
    settings.bind(key, row, 'enable-expansion', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

/** Calls `sync` now and whenever one of `keys` changes, until the row goes away. */
function followKeys(row: Gtk.Widget, settings: Gio.Settings, keys: readonly string[], sync: () => void): void {
    sync();
    const handlerIds = keys.map(key => settings.connect(`changed::${key}`, sync));
    row.connect('destroy', () => handlerIds.forEach(handlerId => settings.disconnect(handlerId)));
}

/** An average wait as the panel words it. */
function aboutEvery(milliseconds: number): string {
    if (milliseconds < MINUTE)
        return "moins d'une minute";
    return `${Math.round(milliseconds / MINUTE)} min`;
}

/** The layer setting's values, in the order the combo row lists them. */
const LAYERS: readonly {value: string; label: string}[] = [
    {value: 'top', label: 'Au-dessus des fenêtres'},
    {value: 'behind', label: 'Derrière les fenêtres'},
];

/** A combo row bound by hand: `Gio.Settings.bind` cannot map a string key to a selected index. */
function layerRow(settings: Gio.Settings): Adw.ComboRow {
    const row = new Adw.ComboRow({
        title: 'Couche',
        subtitle: 'Derrière, elle vit sur le bureau ; sa bulle reste devant.',
        model: Gtk.StringList.new(LAYERS.map(layer => layer.label)),
    });
    const sync = () => {
        const index = LAYERS.findIndex(layer => layer.value === settings.get_string('layer'));
        row.selected = Math.max(0, index);
    };
    sync();
    const handlerId = settings.connect('changed::layer', sync);
    row.connect('destroy', () => settings.disconnect(handlerId));
    row.connect('notify::selected', () => {
        const layer = LAYERS[row.selected];
        if (layer && layer.value !== settings.get_string('layer'))
            settings.set_string('layer', layer.value);
    });
    return row;
}

/** A number with its unit beside it, so the title does not have to carry it. */
function spinRow(settings: Gio.Settings, key: string, title: string, subtitle: string, lower: number, upper: number, unit: string): Adw.SpinRow {
    const row = new Adw.SpinRow({
        title,
        subtitle,
        adjustment: new Gtk.Adjustment({lower, upper, stepIncrement: 1, pageIncrement: 1}),
    });
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    const unitLabel = new Gtk.Label({label: unit, valign: Gtk.Align.CENTER});
    unitLabel.add_css_class('dim-label');
    row.add_suffix(unitLabel);
    return row;
}

/**
 * The crawl setting is the middle notch of the liveliness: the subtitle
 * says what it comes to at the notch set right now.
 */
function crawlIntervalRow(settings: Gio.Settings): Adw.SpinRow {
    const row = spinRow(settings, 'crawl-interval-minutes', 'Promenades toutes les', '', 0, 60, 'min');
    followKeys(row, settings, ['crawl-interval-minutes', 'liveliness'], () => {
        const minutes = settings.get_int('crawl-interval-minutes');
        row.subtitle = minutes === 0
            ? 'Jamais.'
            : `Au milieu de la vivacité. En ce moment : environ ${aboutEvery(minutes * MINUTE * livelinessFactor(settings.get_int('liveliness')))}.`;
    });
    return row;
}

/**
 * A slider from calm to restless. Its adjustment is what is bound: a
 * scale has no property of its own that a setting could follow.
 */
function livelinessRow(settings: Gio.Settings): Adw.ActionRow {
    const row = new Adw.ActionRow({title: 'Vivacité'});
    // What the notch set right now comes to, so moving the slider shows something.
    followKeys(row, settings, ['liveliness', 'crawl'], () => {
        const liveliness = settings.get_int('liveliness');
        const outing = outingIntervalMs(liveliness);
        const pastime = pastimeIntervalMs(liveliness);
        if (outing === 0 && pastime === 0) {
            row.subtitle = 'Ni sorties ni occupations.';
            return;
        }
        const outings = settings.get_boolean('crawl') ? `Sort environ toutes les ${aboutEvery(outing)}` : 'Ne sort pas (promenades coupées)';
        row.subtitle = `${outings}, s'occupe toutes les ${aboutEvery(pastime)}.`;
    });
    const adjustment = new Gtk.Adjustment({lower: 0, upper: LIVELIEST, stepIncrement: 1, pageIncrement: 1});
    settings.bind('liveliness', adjustment, 'value', Gio.SettingsBindFlags.DEFAULT);
    const scale = new Gtk.Scale({
        adjustment,
        digits: 0,
        roundDigits: 0,
        drawValue: false,
        valign: Gtk.Align.CENTER,
        widthRequest: 220,
    });
    scale.add_mark(0, Gtk.PositionType.BOTTOM, 'Calme');
    scale.add_mark(LIVELIEST, Gtk.PositionType.BOTTOM, 'Agitée');
    for (let notch = 1; notch < LIVELIEST; notch++)
        scale.add_mark(notch, Gtk.PositionType.BOTTOM, null);
    row.add_suffix(scale);
    return row;
}

function keywordsRow(settings: Gio.Settings, key: string, title: string): Adw.EntryRow {
    const row = new Adw.EntryRow({title, text: settings.get_strv(key).join(', ')});
    row.connect('apply', () => {
        const words = row.text.split(',').map(word => word.trim()).filter(word => word.length > 0);
        settings.set_strv(key, words);
    });
    row.showApplyButton = true;
    return row;
}

/**
 * The day's counters, the week's and the month's, read straight from the
 * setting and following it. The extension writes it once a minute at
 * most, so today lags behind by up to that.
 */
function statsPage(window: Adw.PreferencesWindow, settings: Gio.Settings): Adw.PreferencesPage {
    const page = new Adw.PreferencesPage({title: 'Statistiques', iconName: 'view-list-bullet-symbolic'});
    const valueLabels = STAT_PERIODS.map(period => {
        const group = new Adw.PreferencesGroup({title: period.title});
        const labels = new Map<StatCounter, Gtk.Label>();
        for (const counter of STAT_COUNTERS) {
            const row = new Adw.ActionRow({title: STAT_LABELS[counter]});
            const label = new Gtk.Label({label: '0', valign: Gtk.Align.CENTER});
            label.add_css_class('numeric');
            row.add_suffix(label);
            group.add(row);
            labels.set(counter, label);
        }
        page.add(group);
        return {days: period.days, labels};
    });

    const sync = () => {
        const days = parseStats(settings.get_string('stats'));
        const today = new Date();
        for (const {days: dayCount, labels} of valueLabels) {
            const totals = sumDays(days, today, dayCount);
            for (const [counter, label] of labels)
                label.label = String(totals[counter]);
        }
    };
    sync();
    const handlerId = settings.connect('changed::stats', sync);
    window.connect('close-request', () => {
        settings.disconnect(handlerId);
        return false;
    });

    const reset = new Adw.PreferencesGroup();
    const button = new Gtk.Button({label: 'Réinitialiser', halign: Gtk.Align.CENTER});
    button.add_css_class('destructive-action');
    button.connect('clicked', () => settings.set_string('stats', '{}'));
    reset.add(button);
    page.add(reset);
    return page;
}

/** One of her shortcuts, with a button to record a new one. */
function shortcutRow(window: Adw.PreferencesWindow, settings: Gio.Settings, key: string, title: string): Adw.ActionRow {
    const row = new Adw.ActionRow({title});
    const label = new Gtk.ShortcutLabel({disabledText: 'Aucun', valign: Gtk.Align.CENTER});
    const sync = () => {
        label.accelerator = settings.get_strv(key)[0] ?? '';
    };
    sync();
    const handlerId = settings.connect(`changed::${key}`, sync);
    row.connect('destroy', () => settings.disconnect(handlerId));

    const button = new Gtk.Button({label: 'Changer…', valign: Gtk.Align.CENTER});
    button.connect('clicked', () => captureShortcut(window, accelerator => {
        settings.set_strv(key, accelerator === null ? [] : [accelerator]);
    }));
    row.add_suffix(label);
    row.add_suffix(button);
    row.activatableWidget = button;
    return row;
}

/**
 * A small modal window that records the next key combination. Escape
 * cancels, Backspace alone turns the shortcut off (null). Modifiers alone
 * and plain letters are not shortcuts, so they are waited past.
 */
function captureShortcut(parent: Gtk.Window, onCaptured: (accelerator: string | null) => void): void {
    const dialog = new Adw.Window({
        modal: true,
        transientFor: parent,
        title: 'Nouveau raccourci',
        defaultWidth: 380,
        resizable: false,
    });
    const content = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL});
    content.append(new Adw.HeaderBar());
    content.append(new Adw.StatusPage({
        iconName: 'preferences-desktop-keyboard-shortcuts-symbolic',
        title: 'Appuie sur le raccourci',
        description: 'Échap pour annuler, Retour arrière pour le désactiver.',
    }));
    dialog.set_content(content);

    const keys = new Gtk.EventControllerKey();
    keys.connect('key-pressed', (_controller: Gtk.EventControllerKey, keyval: number, keycode: number, state: Gdk.ModifierType) => {
        const modifiers = state & Gtk.accelerator_get_default_mod_mask();
        if (modifiers === 0 && keyval === Gdk.KEY_Escape) {
            dialog.close();
            return Gdk.EVENT_STOP;
        }
        if (modifiers === 0 && keyval === Gdk.KEY_BackSpace) {
            onCaptured(null);
            dialog.close();
            return Gdk.EVENT_STOP;
        }
        // A bare letter would fire on every keystroke in every window.
        if (modifiers === 0 || !Gtk.accelerator_valid(keyval, modifiers))
            return Gdk.EVENT_STOP;
        onCaptured(Gtk.accelerator_name_with_keycode(null, keyval, keycode, modifiers));
        dialog.close();
        return Gdk.EVENT_STOP;
    });
    dialog.add_controller(keys);
    dialog.present();
}

/** Asked straight from this process: the preferences window has its own session bus connection. */
function statusRow(window: Adw.PreferencesWindow): Adw.ActionRow {
    const row = new Adw.ActionRow({title: 'État du démon', subtitle: '…'});
    const cancellable = new Gio.Cancellable();
    const refresh = () => {
        row.subtitle = '…';
        fetchStatus(cancellable, status => {
            row.subtitle = describeStatus(status);
        });
    };
    const button = new Gtk.Button({
        iconName: 'view-refresh-symbolic',
        valign: Gtk.Align.CENTER,
        tooltipText: 'Actualiser',
    });
    button.add_css_class('flat');
    button.connect('clicked', refresh);
    row.add_suffix(button);
    window.connect('close-request', () => {
        cancellable.cancel();
        return false;
    });
    refresh();
    return row;
}

function describeStatus(status: BrainStatus | null): string {
    if (status === null)
        return 'non démarré';
    if (!status.hasKey)
        return 'clé absente';
    const fake = status.fake ? ' (factice)' : '';
    return `${status.model}${fake}, ${status.requestsToday}/${status.dailyBudget} requêtes aujourd'hui`;
}
