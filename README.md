# Crêpe

A bored pixel-art octopus that lives in the corner of your GNOME desktop,
fidgets while you work, falls asleep when you leave and waves when you
come back. Built as a GNOME Shell extension so she can see what happens on
screen (notifications, focused window, pointer, idle time), which a regular
window cannot do under Wayland.

Who she is, and the questions any new idea has to pass, are in
[MANIFESTE.md](MANIFESTE.md).

Sprites and animation timings come from Theo's `pieuvre_animations.zip`
and are kept verbatim in `assets/`. See his brief for the style rules and
the PixelLab recipe for new animations.

She can also be drawn as someone else: a sprite pack is a folder of 80×80
frames under the names below, chosen in the preferences, with its own
name, word and lines. [PACKS.md](PACKS.md) (in French, for the people
who draw them) says what a pack holds and `./pack <id>` creates,
describes and checks one.

## Requirements

- GNOME Shell 46 (Wayland or X11)
- Node 22 for the TypeScript build

## Develop

```sh
npm install
npm run build      # tsc -> dist/
npm run deploy     # build + copy to ~/.local/share/gnome-shell/extensions/
npm run nested     # deploy + run an isolated nested GNOME Shell with Crêpe enabled
```

`npm test` compiles `src/` and `tests/` to `build/test/` and runs the
tests with `node --test`. Only modules without a value import from
`gi://` load under node; those are the ones marked "No GNOME dependency"
in the layout below, and the ones the tests cover.

The nested shell has its own D-Bus session and an in-memory GSettings
backend, so enabling the extension there never affects your real session.
Close the nested window to stop it.

To use Crêpe for real, deploy then log out and back in (Wayland cannot
reload extensions in place), then:

```sh
gnome-extensions enable crepe@aceep.github.io
```

A "Crêpe" toggle in the quick settings menu hides or shows her without
disabling the extension. Settings live in the extension's preferences:

- on the "Caractère" page: "Vivacité", a slider from "Calme" to "Agitée"
  for how often she goes out by herself (0 never, then about every 20,
  10, 5 and 2 minutes; default 2) and takes up a pastime (never, then
  about every 25, 12, 6 and 3 minutes), its subtitle telling what the
  notch set comes to; the shortcut that asks her to do something right
  now (`Super+J` by default) and "Me distrait quand je m'ennuie" (on by
  default). "Se promène" folds what depends on it: the average minutes
  between two crawls of her own (default 5), and the chance she crawls
  back after being dropped (default 25 %). Those crawls and her fidgets
  (every one to three minutes) are the middle notch of "Vivacité": the
  slider multiplies them by 2, 1.5, 1, 0.6 and 0.35 from "Calme" to
  "Agitée", and the row says what it comes to right now. Then perching
  on the focused window (off by default) and "S'écarte de la fenêtre
  active" (on by default). "Parle" folds the average minutes between two
  idle remarks (default 30, whatever the slider), how much she speaks
  her own language and whether she remarks on music. Each wait is
  picked between two thirds and four thirds of its average, 0 meaning
  never. Last, the minutes of inactivity before she falls asleep and the
  hour after which she goes to bed by herself (0 turns it off, default
  20);
- on the "Réactions" page, reacting to notifications and to window
  titles, ink, "Suit la souris des yeux" (on by default), and the error,
  success and busy keywords;
- on the "Travail" page, the length of a focus session (default 45
  minutes) and whether it turns notification banners off (on by
  default), hiding during screencasts and keeping quiet during calls,
  the minutes of continuous activity before she suggests a break (0
  turns it off, default 50), and the evening recap with its hour (on,
  18 by default);
- on the "Apparence" page, the sprite pack she is drawn from (Crêpe, or
  a folder of `~/.local/share/crepe/packs`, see [PACKS.md](PACKS.md)),
  what the extension makes of it, her size, whether she is shown at all
  and "Couche": above the windows (default) or behind them; under
  "Tenues", whether she dresses up at all, folding her birthday
  (`MM-JJ`, 21 May by default; a date that does not exist is refused)
  and "Tenue forcée", one outfit she wears whatever the date, to show
  it off;
- on the "Cerveau" page, the conversation daemon: whether to use it,
  whether it may write some of her idle remarks, and the shortcut to
  talk to her;
- on the "Statistiques" page, what she counted today, over 7 days and
  over 30 days, with a "Réinitialiser" button.

Open them with:

```sh
gnome-extensions prefs crepe@aceep.github.io
```

## What she does

- Sits still and blinks every few seconds. Every one to three minutes
  (more or less often as "Vivacité" says) she breathes, sighs, yawns,
  glances towards the pointer, scratches her head or taps a tentacle
  for three seconds.
- Falls asleep after a configurable idle time, waves when you come back.
- Jumps on any notification. If its title or body contains an error
  keyword she facepalms instead; a success keyword earns a thumbs up.
  Standing in the left or right third of the primary monitor, half the
  time she points a tentacle towards its top centre, where the banner
  shows, instead of jumping. On another monitor there is no banner in
  sight, so she jumps.
- Watches the focused window's title with the same keywords, so a
  terminal or IDE tab that says "failed" gets the facepalm. One reaction
  every four seconds at most.
- After three errors within half an hour, the next success gets a slow,
  sarcastic round of applause instead of a thumbs up. The same error
  title in the same window a third time within half an hour gets a
  puzzled head scratch instead of a facepalm.
- A focused window whose title keeps saying it is loading (`loading`,
  `chargement`, `compiling`, `building`, `installing`, `en cours`, or a
  title ending in `…` or `...`) for 30 seconds gets her tapping a
  tentacle, over and over, until the title moves on or focus does.
  Interrupted meanwhile (carried, asleep, sent somewhere, sulking), she
  gets back to it once she is free again, while the title still waits.
- A new window opening clearly to one side of her, in the room she is
  in, may get pointed at, silently, once a minute at most.
- A window title that says it is busy (`building`, `npm run`, `cargo`,
  `pytest`, `chargement`...; the list is a setting) for two minutes or
  more, then stops saying it, earns a thumbs up and a remark about
  patience. If the title turns to an error instead, the facepalm wins.
- Every few minutes (5 on average, a setting, scaled by "Vivacité") she crawls sideways to a
  new spot: two times out of three on the monitor she is on, otherwise
  on one she can crawl to beside it, never one above or below.
- "Se cacher" in her menu sends her crawling to the nearest wall, an
  edge of the screen with no monitor past it at her height, and past it, until only the tips of her tentacles stick out. She
  ignores everything out there, notifications included. She comes back
  to her spot when you click what is left of her, when she wakes up from
  a nap out there (you were away long enough for her to doze off, then
  came back), or when you toggle her off and on in quick settings. While
  she is away or still crawling there, the same menu entry reads
  "Revenir". A click out there is not pestering.
- With "Perches on the focused window" on, she crawls onto the right end
  of the focused window's title bar, when it is on the monitor she is
  on, and rides along when it moves. She
  goes back to her own spot when focus goes to the desktop or the window
  is minimized or closed. Drop her somewhere and that becomes her spot.
- Resting, her eyes follow the pointer, in eight directions. Within 60
  pixels of her body, or once the pointer has been still for 4 seconds,
  she looks straight ahead again. Blinks are drawn on the straight pose.
  The pointer is polled every 150 ms, only while the setting is on and
  she is shown; mid-gesture, asleep, carried or crawling she does not
  look around.
- A pointer left alone for two minutes while you are still at the
  keyboard (idle for less than a minute) is a toy. Calm, awake, at her
  spot or on a visit, not focusing, not in a meeting, not hushed, and
  with the pointer at least 150 pixels from her, she stares at it, then
  three seconds later creeps up on it along her row, stopping 30 pixels
  short of it, or right under or over it when it is well above or below
  her. If it moves more than 20 pixels on the way she stops, looks away
  and crawls back to where she started, without a word. If it stays put
  she stays by it, eyes on it, and one time in two says something
  (`souris`). That is not her spot: her next stroll takes her back
  there, and so does focus kept in her room for three minutes, as after
  a visit. Once every 15 minutes at most. It rides on the eyes'
  polling, so with "Suit la souris des yeux" off there is no game.
- Above the windows she can sit right over the one you work in. When
  the focused window comes under her (more than a quarter of her frame
  over it, once it has stopped moving for 400 ms), she crawls along her
  row to the nearest spot clear of it, inside the work area of the
  monitor she is on; a window on another monitor is not in her way. A window
  taking the whole row (maximized) sends her to the bottom-right corner
  instead. Three seconds after that window loses focus or moves off her
  spot, she crawls back there; dropped somewhere meanwhile, that is her
  spot now. The first time a window sends her aside she may say so
  (`esquive`, one time in three); never from the corner. One dodge every
  10 seconds at most, and none while she is perched, hiding, asleep,
  carried, storming off or focusing, nor in the "behind" layer. Mid-crawl
  she finishes the crawl first, then looks again.
- "Couche" in the preferences puts her behind the windows instead: on
  the desktop, above the wallpaper and the desktop icons, under every
  window. Her speech bubble stays above the windows so it can be read.
  The switch takes effect at once. Clicks reach her wherever she shows
  on Wayland; on X11 she takes none in that layer, since claiming her
  spot for the shell would steal clicks from the windows covering her.
- A click on her is a hello. Only her body takes clicks: the transparent
  margin of her frame lets them through, so perched on a title bar she
  does not steal clicks from the window's buttons.
- She does not like being pestered. Clicks and moves add up (a move
  counts double) and wear off at one point every 20 seconds. From 4
  points she looks away with a sigh; at 8 she swings her bat once, then
  sulks for a minute and a half with the bat held in front of her: no
  fidgets, no crawling, one-word answers to clicks. Every poke while she
  sulks pushes its end back. When it is over she puts the bat away
  behind her, with a word about it. Notifications still make her jump.
- Keep pestering her while she sulks until the score reaches its cap of
  12 points and she has had enough: a word on her way out, then she
  crawls off by the nearest wall, all of her this time,
  nothing left to click. For a minute she ignores everything:
  notifications, scripts, the menu (there is nothing to right-click),
  `Super+C`. Then she crawls back by the same side to her spot, bat still
  in hand, with a word about it: the score is down to 8 and she sulks at
  least another minute, so the next poke does not send her away again.
  A calm octopus never storms off in one go, it takes pestering her
  mid-sulk. Turning her off with the quick settings toggle while she is
  gone, then on again, brings her straight back home, still sulking.
- Dropped somewhere else, she sometimes says she was better off where
  she was and crawls straight back there: one time in four when calm by
  default ("Retour à sa place", 0 to 100 %), twice that when annoyed,
  every time while she sulks. Not when dropped within 40 pixels of where
  she was, nor with crawling turned off.
- She talks, a little. A bubble above her head shows a short line when a
  notification arrives, when something fails or succeeds, when you click
  her, when she falls asleep or wakes up, and now and then for no reason
  (every 30 minutes on average, a setting scaled by "Vivacité"; 0 turns
  those off).
  Greetings get a remark about the hour now and then (morning, evening,
  Friday afternoon). The first greeting or click of the day, before ten,
  tells the time.
  Most of the time she says it in Crêpe, the way a Pokémon only says its
  name: every word becomes "crêpe" (`Crêpe` with a capital, `CRÊPE` in
  capitals, sometimes `crêêêpe` in a long word or an exclamation), the
  punctuation stays, and so do the values filled into the line (the
  time, a track title, a script's text, a count) and any number. The
  sentence in clear shows in small print under it. "Parle crêpe" sets
  the share of lines said that way, 70 % by default (0: always in clear,
  100: always in Crêpe). Lines whose words are the news are always in
  clear: reminders, the evening recap and the weekly bilan, the meeting
  summary, the facts of the week, and anything passed on as is (the
  daemon's answers and remarks, `info` nudges).
- At the tenth notification within an hour (then the twentieth...) she
  asks if she should mute them, and her menu offers "Couper les
  notifications" for five minutes. It turns notification banners off for
  the whole desktop. When banners go off, by her or by you, she puts a
  tentacle to her mouth and says nothing at all until they come back on,
  which she remarks on. She still jumps when a notification comes in.
- Past bedtime (20:00 by default, until 6 in the morning) she announces
  she is going to bed after one of her fidgets and falls asleep. That nap
  ends like any other: once you have been idle for the sleep delay and
  come back. Ten minutes later, if it is still late, she goes back to bed.
- After 50 minutes of activity without three idle minutes in a row she
  yawns and tells you to take a break, then waits for another 50.
- She listens to the first media player on the session bus (anything
  speaking MPRIS) and now and then remarks on a new track, sometimes by
  its title. When music stops after more than twenty minutes, she
  notices the quiet. At most one line every 45 seconds, clicks,
  greetings and annoyance aside. The lines live in `assets/repliques.json`, one list per
  event; add a string to a list and redeploy. Every event key must stay
  present and non-empty or the extension refuses to load. A line may
  use `{heure}` (the time, `HH:MM`) anywhere, and `{titre}` (the track
  title) in `musique`, `{texte}` (what a script sent, see below) in
  the nudge events, `{tickets}` (the last count of open tickets a
  script sent) in any event she says on her own (`retour`, `matin`,
  `clic`, `commentaire`...), where such a line comes up one time in
  three once the count is known and never before, and `{notifs}`,
  `{erreurs}`, `{succes}`, `{clics}`, `{nudges}` in `bilan`, `{resume}` in
  `reunion_fin_resume`; any other
  name between braces is refused at load. A switch in the menu and in
  the preferences silences her.
- "Mode concentration (45 min)" in her menu (the length is a setting)
  starts a focus session: no idle remarks, no crawls of her own, no
  fidgets, no bedtime, no reactions to notifications, window titles or
  music. She holds still. Only clicks (which still annoy her) and
  `attention` nudges get through. With "Ne pas déranger pendant la
  concentration" on, notification banners go off for the session and
  back to what they were after, without her usual tentacle to the mouth.
  The entry reads "Arrêter la concentration" meanwhile; when the session
  ends, by itself or from the menu, she says so (`fin_concentration`)
  and everything resumes. Hiding or disabling her ends it silently, and
  the banners come back.
- Once a day, during the recap hour (18 by default), if she is shown,
  awake, at home, not focusing and not hushed, she sums up the day from
  her counters: notifications, errors, successes, clicks on her and
  script nudges (`bilan`). A day with none of those gets a shorter line.
  The day of the last recap is kept in the settings, so logging in again
  does not repeat it; missed for the whole hour, it is skipped.
- She counts, per day: notifications, errors and successes (keywords in
  notifications, window titles she reacted to, failed pipelines from
  scripts), clicks, drags, sulks, storms, nudges, lines said, crawls and
  idle remarks. The last 30 days live in the `stats` setting as JSON,
  written at most once a minute and when the extension is disabled; the
  "Statistiques" page of the preferences reads it.
- Pestered past her patience she spits ink: 1 to 3 dark splats on the monitor she is on, below
  the top bar, over the windows, taking no clicks, fading away in about 20 seconds (3 on screen
  at most). She does it when she storms off and once per sulk when poked meanwhile (`encre`),
  never during a meeting, and they vanish when she is hidden. "Crache de l'encre" turns it off.
  The splats are drawn by `scripts/make-ink.py` into `assets/encre/`.
- She remembers the week. The stats also count failed pipelines and commands, ignored
  reminders and focus sessions. At most once a day an idle remark is replaced by a notable fact
  of the last 7 days, not today ("Au fait, mardi : 4 pipelines cassés. Je dis ça…":
  `rappel_pipeline`, `rappel_commandes`, `rappel_bouderie`, `rappel_focus`, with `{jour}` and `{nombre}`). On Friday from
  17:00, with the recap on, she sums the week up once (`bilan_semaine`, `{resume}`).
- She dresses up for the occasion, see "Tenues" below.
- A right-click opens a small menu: preferences, the focus session,
  switches for crawling and talking, a way to send her off-screen ("Se
  cacher") and one to hide her completely.
- The whole desktop is her home and each monitor a room of it. You can
  drag her anywhere on any monitor. Crawling sideways, she goes on from
  one monitor to the next where their edges touch at her height, lowered
  into a smaller one if she has to; an edge with nothing past it is a
  wall, and the only kind she hides or storms off by. She remembers the
  monitor (`home-monitor`: `primary`, or `left`, `right`, `up`, `down`
  of it) and the spot on it across logouts, and crawls at that height;
  logged out mid-crawl, she comes back where the crawl stopped. While
  her monitor is unplugged she lives on the primary, and once it is
  plugged in again she crawls back to it, unless she is hiding, storming
  off, perched or out of a window's way, in which case she goes there on
  her way back. A change of the desktop's scale, of the monitors or of
  their work area (a panel or a dock coming or going) puts her back at
  her spot within the new bounds.
- A window in another room does not exist for her, until you have worked
  in that room for two minutes in a row (focus moving between its
  windows included) while at the desk. Then she goes to see: she
  crawls there, room to room, to her usual height on that monitor, under
  the focused window's middle if that leaves her out of its way,
  otherwise just beside it, and looks at it; one time in three she says
  so (`curieuse`). With "Perches on the focused window" on, she goes on
  to its title bar. Over there, that room is hers for everything: her
  strolls, getting out of a window's way, perching, the windows she
  points at. Her spot does not move (a visit is not a move; a drop is,
  as ever): once the focus has been back in her own room, or on the
  desktop, for three minutes in a row, she crawls back to it. One visit
  every 10 minutes at most, and none while she is out of a window's way,
  perched, hiding, storming off, sulking, focusing, in a meeting,
  asleep, carried or crawling. Picked up, sent to hide, storming off or
  toggled off, the visit is over; the room she went to see unplugged, she
  heads home.
- Every so often, as "Vivacité" says, she goes out: next to the window
  you work in, on her monitor or another, or to explore, which is another
  window of the workspace or a corner of a monitor. Both get even odds
  when both can be done, and a sight less than two of her widths away is
  no trip. Once there she looks at it (from a corner, at the middle of
  the screen), a second and a half later makes a gesture (a wave, a sigh
  or a glance at the pointer for you; a head scratch, a yawn or a sigh
  for the rest), and six seconds after arriving crawls home. Exploring,
  she says nothing. Looking in on you, one time in two she has a word
  (`passage`): about her own life two times in three, otherwise about
  the moment, which is its season (`hiver`, `printemps`, `ete`,
  `automne`, by the month), the morning, the evening or the Friday
  afternoon the greetings already know, or a Monday before 14:00
  (`lundi`). An outing is a visit: her spot does not move, and the same things
  keep her from setting off, "Se promène" off included. "Fais quelque
  chose" in her menu, or its shortcut, sends her out at once; when she
  cannot go anywhere she makes a gesture where she is (applause, a head
  scratch, a wave or a thumbs up), unless she sleeps, sulks or focuses.
- With "Me distrait quand je m'ennuie" (on by default), your boredom
  sends her out too, once every ten minutes at most. Nothing touched for
  a minute and a half while you are still at the desk, and she comes to
  the window you were in, makes her gesture and says so (`ennui`); when
  that window is next to her already, or there is none, she glances at
  the pointer and says it from where she is. A window title still
  loading a minute after she started tapping, and she goes out as she
  would on her own, then comes back to her tapping if it is not over.
- Every so often too, as "Vivacité" says (never at the lowest notch,
  then about every 25, 12, 6 and 3 minutes), she takes up a pastime
  where she is: she reads, knits, juggles or has a snack, for 20 to 45
  seconds, without a word. Only
  from her resting pose, and not while she sulks, focuses, sleeps or is
  away; due mid-gesture, mid-crawl, carried or tapping, she tries again
  15 seconds later, and so does an outing due while she is carried or
  crawling. A reaction, a click, an outing, being picked up or a focus
  session puts it down at once. A pack draws any of them (`lecture`,
  `tricot`, `jonglage`,
  `grignotage`); without any, she has no pastime. While a player on
  this desktop plays music and "Commente la musique" is on, her pastime
  is a dance (`danse`) instead, which stops with the music.

## Tenues

Outfits are 80×80 PNGs drawn over her frame, or under it, at the same
origin, scaled with her and never blurred. They change nothing else: her
hitbox, bubble and menu stay where they were, and they follow her in
both layers. What she wears:

| Outfit | When |
| --- | --- |
| `masque_nuit` | A sleep mask, while she sleeps |
| `bonnet` | A red knit hat, from 1 December to the end of February, all day |
| `lunettes` | Sunglasses, from 21 June to 1 September, 11:00 to 17:00, not asleep |
| `chapeau_fete` | A party hat on her birthday, all day, asleep too. It replaces the knit hat |
| `verre`, `transat` | A drink and a deckchair on Friday from 17:00 until midnight. Sulking, the bat replaces the drink; the deckchair stays |

What she wears is checked every minute and every time she starts an
animation, so falling asleep, waking up and the bat coming out show at
once. The first time each of `bonnet`, `lunettes`, `chapeau_fete` and the
Friday pair goes on in a day, she says a word about it (`tenue_hiver`,
`tenue_ete`, `tenue_fete`, `tenue_vendredi` in `assets/repliques.json`)
when she can: shown, awake, at home, not focusing, not hushed, and past
the usual 45 seconds between two lines; otherwise she tries again at the
next minute while she still wears it. The day each one was said lives in
the `last-outfit-lines` setting, so logging in again does not repeat it.
The sleep mask comes with falling asleep, which has its own line.

"S'habille selon le jour" off (`outfits`) takes everything off, forced
outfit included. "Tenue forcée" (`outfit-override`) makes her wear that
outfit alone instead of what the rules say; it still shows only during
the animations it allows, so the sleep mask needs her asleep. Putting a
forced outfit on counts as putting it on: it gets its line of the day.

`assets/tenues.json` describes each outfit:

```json
"bonnet": {
  "usage": "…",
  "calques": [{"fichier": "tenues/bonnet.png", "z": "devant", "suit_la_tete": true}],
  "visible_pendant": ["attente", "yeux_*"],
  "cache_pendant": ["marche_*", "menace"]
}
```

- `calques`: one or more layers. `z` is `devant` (over her) or
  `derriere` (under her, like the deckchair). With `suit_la_tete`, the
  layer moves up and down with her head, frame by frame: the extension
  finds the top of her head in every frame when it decodes them, so a
  hat stays on through a breath, a yawn or a jump.
- `visible_pendant` (optional): the only animations it shows during;
  `cache_pendant`: animations it hides during, whichever else allows it.
  A name ending in `*` covers every animation starting with the rest.
  Hats come off for a crawl, a bat swing and a head scratch, the glasses
  for a facepalm or a tentacle to the mouth, the drink shows only while
  she rests, since her tentacles move in every gesture.

Every outfit the rules know must be in it, every file must exist and
every animation name must match one, or the extension refuses to load.

The PNGs in `assets/tenues/` are hand-drawn placeholders made by
`scripts/make-outfits.py`, on the coordinates of `attente_00.png` (her
head's top on row 20, her eyes on rows 39 to 45), in her palette, with
a 1 px dark outline and flat fills. The script is deterministic. To use
other art, save an 80×80 RGBA PNG under the same name, positioned
against `attente_00.png` the same way (against her head in the resting
pose for a layer that follows her head), and do not rerun the script,
or remove that outfit from its `OUTFITS` table first. Adjust
`visible_pendant` and `cache_pendant` if the new art needs it.

## Lui parler

With the optional daemon in `daemon/` running, she can answer what you
type to her. Without it nothing changes: the menu entries below stay
hidden and she keeps to her written lines.

- `Super+C` (a setting) or "Lui parler…" in her menu opens a small box
  over her head. Enter sends, Escape or a click anywhere else closes it.
  While she thinks the bubble shows "…"; her answer replaces it and the
  box stays open for the next one. Hidden with the toggle she is not
  there to talk to and the shortcut does nothing; sent off-screen, she
  comes back for it.
- When the daemon cannot answer she says so in her own words: no key or
  no daemon, the day's budget spent, or the remote model failing or too
  slow (45 seconds). The reason goes to the shell's journal, never to
  the screen. These lines are the `cerveau_absent`, `cerveau_fatigue`
  and `cerveau_panne` events of `assets/repliques.json`.
- "Oublier notre conversation", at the bottom of the same part of the
  menu, makes the daemon drop the exchanges it keeps.
- "Remarques spontanées" in the preferences (off by default) lets one
  idle remark in three come from the daemon, under the same cooldown as
  the written ones. The daemon also has to allow remarks in its own
  config; when it has nothing to say, she says nothing.

What is sent, with each question or remark, and nothing else: the hour
and the day of the week, her mood (calm, annoyed or sulking, storming
off counting as sulking), whether she is asleep, the last five things
that happened to her (event kind and how many seconds ago: a
notification, an error, a click, a nudge from a script...), the last
three lines she said, and, only while "Reacts to window titles" is on,
the focused window's title and application name. The daemon adds the
last 20 exchanges it keeps (what you typed and what she answered); see
`daemon/README.md` for what it stores and where.

Install the daemon, then store an API key in the desktop keyring:

```sh
scripts/install-daemon.sh
cd ~/.local/share/crepe/daemon && ../daemon-venv/bin/python -m crepe_daemon --set-key
```

To stop it, turn "Parler avec le démon" off in the preferences (the
extension stops watching for the daemon), or stop the daemon itself with
`systemctl --user disable --now crepe-daemon`.

## Depuis un script

The extension exports an object on the shell's own connection to the
session bus, so any script, build tool or editor with a post-task hook can
make her react:

```sh
gdbus call --session --dest org.gnome.Shell --object-path /io/github/aceep/Crepe \
    --method io.github.aceep.Crepe.Nudge tache_terminee "mon-projet"
```

`Nudge(s kind, s text)` takes one of these kinds; `text` may be empty:

| Kind | What she does |
| --- | --- |
| `tache_terminee` | Points towards the focused window: something somewhere finished |
| `attention` | Jumps: something is waiting for you. The only one that wakes her up |
| `pipeline_echec` | Facepalms, naming `text` (the project, the branch) |
| `ticket_nouveau` | Jumps, naming `text` (the ticket) |
| `tickets_ouverts` | Remarks on `text` open tickets. A plain number is also kept for her greetings (`{tickets}`) |
| `travail_non_commite` | Glances towards the pointer: uncommitted work lying around (`crepe · 3 fichiers · 2 h`) |
| `machine` | Something about the computer (`disque 92 %`): a glance, or a jump when `text` mentions `batterie` |
| `agenda` | Taps a tentacle for a few seconds: a meeting is coming (`Point équipe dans 10 min`) |
| `commande_echec` | Facepalms, naming `text` (the command and its exit code, `make · 2`). At most one shown a minute. Sent by the terminal hook, see below |
| `commande_longue` | A sigh, naming `text` (`npm · 3 min 12 s`). Dropped while a terminal window has the focus. Sent by the terminal hook |
| `musique` | A remark on a new track, `text` being `Titre — Artiste`. Sent by the daemon's Spotify watcher for her other devices; ignored while a player on this desktop plays or when it is the track that player just reported. Only with "Commente la musique" |
| `musique_fin` | Notices the quiet after a long listening session on another device. Same rules |
| `info` | Says `text` as is, cut to 160 characters, no gesture |

`text` goes into her line on a single line, cut to 60 characters
(`info` aside); lines that need it are skipped when it is empty. Any
other kind is refused with the `io.github.aceep.Crepe.Error.UnknownKind`
error. Lines follow the "Parler" switch; with banners off she keeps them
to herself like the rest. Nudges are ignored while she is hidden, off the
screen, storming off or asleep (`attention` wakes her with a start), in
a focus session (`attention` aside), and
each kind gets through once every five seconds at most, extra ones being
dropped. Every nudge that gets through is one of the recent events the
daemon is told about, under its kind.

### Pense-bêtes

"Pense-bête…" in her menu is an entry to type into (Enter validates): `15h30 appeler Paul`,
`dans 20 min sortir le pain`, `dans 1h30 pause`, `dans 1h 15 min pause`, `demain 9h rendez-vous`,
`midi déjeuner` (`midi` and `minuit` stand for 12h and 0h), with an optional `:` or ` - ` before
the text. Minutes after a space need their unit, so `dans 1h 2 courses` is in an hour. The text is
kept on one line and cut to 100 characters. A time already past today means tomorrow. She confirms in her
bubble, or says she did not understand and gives an example. "Pense-bêtes (n)" lists the
pending ones (20 at most); clicking one cancels it. From a script:

```sh
gdbus call --session --dest org.gnome.Shell --object-path /io/github/aceep/Crepe \
    --method io.github.aceep.Crepe.Remind "dans 20 min" "sortir le pain"
```

It answers with her confirmation, or fails with `io.github.aceep.Crepe.Error.BadTime` (the
message has examples), `...Error.TooMany`, or `...Error.TooFast` for a second call within five
seconds. They live in the `reminders` setting, so a re-login
keeps them; overdue ones are delivered when she starts ("Tu avais un pense-bête à 14h : ..."). When one
rings, her bubble stays until you click her (a click that is no pestering), she wakes up for
it, and ignored, she repeats it every 5 minutes, 3 times at most, getting a little more
annoyed each time. One at a time: another one coming due meanwhile waits for that click, or
for her to give up on the first. During a meeting it waits and is said first when it ends, before the summary.
The lines are `pense_bete`, `pense_bete_relance`, `pense_bete_ok`, `pense_bete_incompris`,
`pense_bete_en_retard`, `pense_bete_plein` (`{texte}`, `{heure}`, and `{quand}` in `pense_bete_ok`).

### Meetings

While the screen is shared or recorded she leaves the stage altogether
(sprite, bubble, outfits) and comes back a few seconds after it ends;
"Se cache pendant le partage d'écran" turns this off. While an application
uses the microphone or a camera she stays, but says nothing and ignores
nudges and notifications; "Se tait pendant les appels" turns this off.
Nudges that come in meanwhile are counted (20 at most), and once the
meeting is over she says one line, such as "Pendant ta réu : 2 pipelines
en échec, 1 ticket." (`reunion_fin_resume`), or `reunion_fin_rien` after
a meeting of two minutes or more without news. The line waits for her to be
awake, at home, not focusing and not hushed, and is dropped after ten
minutes. Focus sessions and "ne pas déranger" work as before.

The signals are the ones the shell's own indicators use: the remote access
controller's `new-handle` (screen sharing, remote desktop, portal
screencasts) and `Main.screenshotUI`'s `screencast-in-progress` (the
built-in recorder); the volume control's source outputs for the
microphone; `Shell.CameraMonitor` for cameras, which only sees PipeWire
cameras, not an application opening `/dev/video*` directly. No daemon is
needed.

### Terminal hook

`scripts/crepe-shell-hook.bash` tells her when a command fails or takes
long. Source it from `~/.bashrc`, after any prompt setup:

```sh
source /path/to/crepe/scripts/crepe-shell-hook.bash
```

A failed command sends `commande_echec` (`make · 2`); a successful one that
took `CREPE_LONG_SECONDS` seconds (60 by default) or more sends
`commande_longue` (`npm · 3 min 12 s`). A long command that also failed is
reported as a failure only. Ctrl+C (130) and Ctrl+Z (148), empty lines and
the first prompt send nothing. The name is the first word of the line,
past `VAR=value` prefixes, read from the history, so a line the history
ignores (`HISTCONTROL=ignorespace`) is named after the previous one. The hook
needs bash 5 and an interactive shell, prints nothing, keeps `$?` and the
`PROMPT_COMMAND` you had (string or array), and calls `gdbus` from a
detached process, so a missing `gdbus` or extension costs nothing. It
times commands with `PS0` and sets no `DEBUG` trap.

`Ping() -> (s version)` returns the extension's version, to check she is
there:

```sh
gdbus call --session --dest org.gnome.Shell --object-path /io/github/aceep/Crepe \
    --method io.github.aceep.Crepe.Ping
```

## Layout

| Path | Role |
| --- | --- |
| `src/pack.ts` | What a sprite pack is: its manifest, the body box, the animations every pack needs and what stands in for the ones it lacks. No GNOME dependency, shared with the preferences |
| `src/packs.ts` | The packs directory, reading a pack's manifest and animations, the fall-back to Crêpe when a pack cannot be used. Shared with the preferences |
| `src/animations.ts` | Loads a pack's `animations.json`, resolves frame files, fills the pack's gaps with mirrors and stand-ins |
| `src/player.ts` | Animation state machine: loops, one-shots, tail loops; tells a listener each animation that starts. No GNOME dependency |
| `src/sprite.ts` | Clutter actor showing the current frame, nearest-neighbour upscaling, mirrored frames, layers over and under it, where her head is in each frame |
| `src/outfit.ts` | Loads `assets/tenues.json`, and the outfit layers on the sprite shown per animation and moved with her head |
| `src/wardrobe.ts` | Which outfits she wears for a date and her state, and which still owe their line of the day. No GNOME dependency, shared with the preferences |
| `src/gaze.ts` | Which way her eyes look, the eye poses' names, and the pointer polling that turns them and tells the pointer game |
| `src/dodge.ts` | Moving out of the focused window's way and back, overlap and free-spot maths |
| `src/layer.ts` | Puts her on the stage above the windows (top chrome) or below them (window group), kept there across restacks |
| `src/hitbox.ts` | Invisible actor over her body that takes clicks, kept on the sprite |
| `src/positioner.ts` | Keeps her inside a monitor's work area at a remembered spot, moves her sideways from monitor to monitor, off-screen past a wall or anywhere for trips |
| `src/monitors.ts` | The monitors as rooms of one home: which room a point is in, which edges touch and which are walls, where a room is from the primary, crawl routes and stroll destinations. No GNOME dependency |
| `src/geometry.ts` | The point and rectangle shapes the pure modules share |
| `src/presence.ts` | Where she is when not at her spot: hiding off-screen, storming off, perched on the focused window, out of its way, visiting another room. Drives the trips there and back |
| `src/curiosity.ts` | When she goes to see the room you work in and when she comes back, and her game with a pointer left alone. No GNOME dependency |
| `src/visits.ts` | Visits to another room and to the pointer: where the focus and the pointer are, where she goes, and the way back |
| `src/antics.ts` | How often she goes out by herself, which sight she picks and the gestures she makes there. No GNOME dependency |
| `src/pastimes.ts` | Which pastime she takes up when left alone, how often and for how long. No GNOME dependency |
| `src/outings.ts` | Her outings: the windows and corners worth one, the trip there, the gesture and the way home, by herself, on demand or sent by your boredom |
| `src/boredom.ts` | How long a stillness or a wait must last before she does something about it, and how often she may. No GNOME dependency |
| `src/drag.ts` | Click versus drag on the hitbox, pointer grab while she is carried |
| `src/menu.ts` | Right-click menu: preferences, a show on demand, focus session, crawl and talk switches, off-screen and hide entries, temporary mute offer, conversation entries |
| `src/behaviour.ts` | Blinks, rare fidgets, crawling, sleep on idle and at bedtime, wave on return, reactions, impatient tapping, hush, pestering, break reminder, focus sessions, trips she is sent on, events worth a line |
| `src/mood.ts` | Annoyance score from clicks and moves, decay, sulking and storming off. No GNOME dependency |
| `src/nudge.ts` | The `io.github.aceep.Crepe` D-Bus object scripts call (`Nudge`, `Remind`, `Ping`) |
| `src/nudgetext.ts` | Nudge kinds, per-kind rate limit, text clean-up (invisible characters, one line, cut). No GNOME dependency |
| `src/voice.ts` | Picks a line from `assets/repliques.json`: cooldown, odds, time of day, placeholders, the evening recap, whether it is said in Crêpe. No Clutter dependency |
| `src/crepespeak.ts` | Rewrites a line in Crêpe, punctuation, filled values and numbers kept. No GNOME dependency |
| `src/meeting.ts` | Screen sharing, microphone and camera signals from the shell |
| `src/digest.ts` | What a meeting hides or silences, and the count of nudges she missed. No GNOME dependency |
| `src/terminals.ts` | The terminal emulators whose focus silences `commande_longue`. No GNOME dependency |
| `src/reminders.ts` | French time parser for reminders, the pending list and its delivery and nagging. No GNOME dependency |
| `src/memory.ts` | The week's notable fact and the Friday bilan text. No GNOME dependency |
| `src/tracks.ts` | One music remark per track whichever source tells first. No GNOME dependency |
| `src/ink.ts`, `src/inkspots.ts` | The ink splats on screen, and where they may fall (pure) |
| `src/stats.ts` | Daily counters, their JSON in the `stats` setting, sums over days. No GNOME dependency, shared with the preferences |
| `src/bubble.ts` | Speech bubble above her head, with the line in clear in small print under a line said in Crêpe; follows her and fades out on its own |
| `src/prompt.ts` | The box to type something to her, over her head, with a modal grab while open |
| `src/brain.ts` | Conversation daemon on the session bus: name watch, calls, errors sorted by kind. No shell UI, shared with the preferences |
| `src/context.ts` | Recent events and lines, and the context JSON sent with each question. No GNOME dependency |
| `src/watchers.ts` | Notification, focused-window title and new-window sources |
| `src/music.ts` | MPRIS player watcher on the session bus, and the pure tracker deciding what is a new track or a long session ending |
| `src/trackers.ts` | Notification tally per hour, long tasks and waits seen in window titles, recent errors, continuous activity, bedtime hours. No GNOME dependency |
| `src/keywords.ts` | Text to reaction mapping. No GNOME dependency |
| `src/settings.ts` | Typed view over the GSettings schema |
| `src/toggle.ts` | Quick settings on/off switch, bound to the `visible` setting |
| `src/prefs.ts` | Preferences window (libadwaita) |
| `src/extension.ts` | Wires everything into the shell, cleans up on disable |
| `schemas/` | GSettings schema, compiled at deploy time |
| `scripts/` | Terminal hook for bash, deploy, nested-shell, blink-frame, menace-pose, eye-pose and placeholder-outfit helpers, and `pack.py`, the sprite-pack tool behind `./pack` |

## Sprite packs

`./pack <id>` at the repository root creates a pack folder under
`~/.local/share/crepe/packs/`, then on later runs writes its
`animations.json` from the PNGs present and checks it; `scripts/pack.py`
exposes the three steps separately on any folder.

`assets/` is itself a pack: `pack.json` names her and her word, and the
animation names are the contract any other pack follows (`attente`,
`clignement` and `marche_droite` required, the rest optional, see
[PACKS.md](PACKS.md) for what she does without each). The `sprite-pack`
setting names a folder of `~/.local/share/crepe/packs`; empty means
Crêpe. A pack that cannot be read, or lacks a required animation, gives
way to Crêpe with the reason in the journal, so she never leaves the
screen over a bad pack. Changing the setting disables and enables the
extension on the next idle tick; her spot, reminders and counters live
in the settings and survive, a sulk under way does not.

Another pack's character is not Crêpe: the toggle and the menu call it
by the pack's name, its language repeats the pack's word, and its lines
come from `assets/repliques_generiques.json` (the same events, no
octopus in them) with the pack's own `repliques.json` taking over event
by event. Outfits, ink and the toggle icon are the pack's when it has
them and absent otherwise, and the preferences grey the matching rows.

## Animation metadata

`assets/animations.json` is Theo's file with these additions:

- `boucle_fin` on `endormie`: the 1-based inclusive frame range to loop
  once she is asleep (frames 5 to 8), as described in his brief.
- `attente`: a single-frame loop, the resting pose. It is the default
  state instead of `respiration`, so her tentacles stay still.
- `clignement`: a four-frame blink drawn on top of the resting pose with
  the closed-eye arc from `endormie`. Both are generated by
  `scripts/make-blink.py` from `respiration_00.png`; rerun it if that
  frame changes.
- `menace_tenue`, `menace_clignement`, `menace_rangee`: her resting pose and
  blink while she sulks, bat in hand, and the swing played backwards when
  she puts it away. Generated by `scripts/make-menace-pose.py` from the
  `menace` frames (the last one is the held pose); rerun it if they change.

- `yeux_<direction>` and `menace_yeux_<direction>` (`nord`, `nord_est`,
  `est`, `sud_est`, `sud`, `sud_ouest`, `ouest`, `nord_ouest`): the
  resting pose and the bat pose with both eyes moved inside the face,
  two pixels sideways or one up or down (one each way on the
  diagonals), like Theo's glance. The eyes keep their exact shape and
  nothing else changes; `scripts/make-eyes.py` derives them from
  `attente_00.png` and `menace_tenue_00.png` and checks both. Rerun it if
  those frames change.

`pointer` is only drawn pointing right. `src/animations.ts` adds
`pointer_gauche`, the same frames flipped horizontally when they are
decoded; her body sits in the middle of the frame, so nothing shifts.

## Typings

`@girs/gnome-shell@46` targets GNOME 46. Its transitive `@girs/*`
packages are pinned through `overrides` in `package.json`; without that
npm installs several incompatible copies of the GObject typings and
`tsc` rejects perfectly valid calls.
