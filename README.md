# Initiative

The turn order of a tabletop RPG fight, on the table. A JavaScript app for the BUSY Bar.

The main display (72x16, color) tells the players whose turn it is and who is next. The back display (160x80,
gray) gives the game master the whole order, the round, and every effect with the rounds it has left. Setting up
a fight needs no typing: heroes and monsters are picked from a list drawn for the app, and each one's initiative
is set with the wheel. It works with any game that takes turns in an order.

<img src="screenshots/front-1@8x.png" width="576" alt="Whose turn it is: Mira the wizard, with the Dragon next">
<img src="screenshots/front-3@8x.png" width="576" alt="An effect on the Dragon: Burn for 2 rounds">
<img src="screenshots/front-2@8x.png" width="576" alt="Victory: a treasure chest with gold flying out">
<img src="screenshots/front-4@8x.png" width="576" alt="A tip card: Back takes the last turn back, then leaves">
<img src="screenshots/back-1@8x.png" width="480" alt="The back display: round 2 in initiative order, each effect with the rounds it has left, and the help lines">
<img src="screenshots/back-3@8x.png" width="480" alt="The back display: choosing an effect for the Dragon from Poison, Burn, Stun, Slow and Sleep">
<img src="screenshots/back-4@8x.png" width="480" alt="The back display: setting how many rounds Stun lasts on the Dragon">
<img src="screenshots/back-2@8x.png" width="480" alt="The back display: Declare victory? All foes are down. Start: yes, Back: no">

## How to use it

| Control | Setting up | In a fight |
| --- | --- | --- |
| Start | begin the fight | next turn; with a menu open, it only closes the menu, and the turn does not pass |
| Hold Start | begins the fight too | take the last turn back, as Back does |
| OK | Add, Roll call, or change someone | a menu for the one picked: down, effect, delay (on their own turn), initiative, remove |
| Hold OK | counts as OK | add someone to the fight, wherever the wheel is |
| Wheel | move along the list; change a number | look through the order |
| Back | one screen back; from the list, leave | close a card or menu; on the list, take the last turn back (up to 10, kept when the app is left); with none left, "Fight saved / Back: leave", and a second Back within 4 s leaves |

- **Held presses:** in a fight, Start held and OK held have their own jobs (take back, add); elsewhere they count
  as Start and OK, so a slow press is never lost.
- **Cards** (news such as "Goblin 2 is down"): Back only puts a card away.
- **Ends:** a number at its end (an initiative at 0 or 60, rounds at 20) nudges a pixel and back, with a soft low
  note; the nudge shows with sounds off.
- **Questions:** Remove, End fight, Clear all, Declare victory and Declare defeat ask first: "Clear all?" /
  "Start: yes  Back: no". Only Start/Pause says yes.
- **Help:** the back display's two bottom lines name every control of the screen, Start/Pause first:
  `START: NEXT   OK: OPEN   TURN: LOOK` / `HOLD OK: ADD   BACK: UNDO` (`BACK: LEAVE` once no turn is left to take
  back). Start held, which takes a turn back like Back, has no room on the line.
- **Button words:** on the main display, the name of a control (Start, OK, Back, Turn, Hold OK) is drawn in button
  blue in the tips, the questions and the notes that say which button to press.
- **Tips:** short cards, one control each with a picture of its button (OK held is drawn amber), the first
  time setting up and the first fight are reached. Each press moves on one card and does nothing else; Back puts
  them away and stays in the app. Show tips: Always brings them back at every launch.

- **Order:** highest initiative first; on a tie heroes before monsters, then whoever was added first. The back
  display's title says so: "Round 1, by initiative". Many tables let the game master settle a tie: press OK on
  someone and choose Initiative (one higher puts them first), or Delay on their turn.
- **Down:** stays in the list, dimmed, and the turn passes over them. "Back up" undoes it. When the last monster
  goes down, the game master is asked "Declare victory?" (Start/Pause: yes, Back: no). Yes: a treasure chest bursts
  open on the main display and coins spill out, with a fanfare, then **Victory!** stands alone, and the wheel is on
  End fight. A press during the victory only moves it on: the word Victory! still shows.
- **Effects** (Poison, Burn, Stun, Slow, Sleep, Fear, Blind, Weak, Bless, Shield, Hidden, Haste) last 1 to 20
  rounds. One round goes each time its owner's turn ends; an effect put on during its owner's own turn starts
  counting from their next turn. Setting one they carry to 0 rounds ends it early. Up to 3 each, each with its
  own animated icon. On their turn, the main display shows each effect under their name first, then who is next.
- **Delay:** on one's own turn, pick who to go after; they take that place in the order.
- **Remove** asks first. **Clear all** empties the list but keeps the party named in the settings.
- **Declare victory** and **Declare defeat** (rows of the fight's list, between Add and End fight) let the game
  master settle a fight by hand. Each asks first; victory shows the treasure chest; defeat shows a sword that cracks
  and falls under drifting red embers, then **Defeat** in red. Either way the wheel lands on End fight.
- **End fight** keeps the heroes and asks for their new initiative, one after another.
- Up to 16 in a fight.

## Settings

| Setting | What it does |
| --- | --- |
| Party names | The players' characters, separated by commas, each with an optional role for its icon: `Mira wizard, Tobin knight, Ash`. They join every new fight. Typed in the BUSY Bar's web page. |
| Main display faces | Players (the usual way): in a fight the main display always shows whose turn it is, and the game master works from the back display. Me: the main display follows the wheel and the menus. |
| Hide monsters | When the main display faces the players, it says "Foe" for every monster. The back display shows everything. |
| Turn animation | As the turn passes, the old name dims and a slash sweeps across over it, then the new name shows; and the fight's start, each round and victory are animated. Off: the words alone. |
| Sounds | A short sound for each turn, round, effect and fallen fighter. Off: silent; the lights still blink. |
| Show tips | Once (the default): the tips show the first time the app opens. Always: they show every time it opens. |

Nothing leaves the BUSY Bar: the app uses no network.

## How it is made

`src/main.ts` is short: it makes the parts below, wires them together and routes each control. Open it first.

| Part | Files | What it holds |
| --- | --- | --- |
| Rules | `fight.ts`, `party.ts`, `library.ts` | the fight with no display or storage (order, turns, rounds, effects, delay, undo); the party names typed in the settings; the designed lists of heroes, monsters and effects |
| Actions | `turns.ts`, `setup.ts`, `menu.ts`, `undo.ts` | passing the turn, beginning and ending a fight, taking a turn back; the list and adding someone; OK on someone's menu; the turns that can be taken back |
| Screens | `stages.ts`, `table.ts`, `screens.ts` | the screens that open over the list and what the wheel does on each; the fight as the settings shape it; what every screen shows on both displays |
| Drawing | `display.ts`, `views.ts`, `buttons.ts`, `screen.ts` | which screen is on each display, and the slash of a turn change over the dimmed old name; display elements; the tips' button pictures and the button words in blue; one request at a time, sending only what changed, each change in one request (what goes away is moved off in the same draw, then cleared) |
| Moments | `cards.ts`, `queue.ts`, `hints.ts`, `sound.ts` | what is shown for a moment, with its sound and lights, one card after another; the tips; sounds (`sound-lengths.ts` is written by `tools/make_sounds.py`) |
| Keeping | `store.ts`, `saver.ts`, `config.ts` | the saved fight, with the turns that can be taken back, and when it is written (at once, then at most every 2 s); the settings, read again every 4 s |
| Plumbing | `app.ts`, `input.ts`, `timer.ts`, `icons.ts` | the state every part shares; what a control means; timers that forget themselves when they fire; animation paths |

**Memory.** The app asks the bar for the default 128 KiB of heap. It talks to the bar through its own small client,
`shared/device.ts`, which makes only the five calls the app needs (draw, clear, read the settings, play and stop a
sound) under the device library's names; the library's full client loads all 52 of the bar's calls and held about
48 KiB more for the whole run. Measured in BUSY Bar Emulator on firmware 1.5.1 and 1.4.1, the worst peak (a full
fight of 16 with effects, the victory and the defeat) is about 100 KiB of the 128 KiB heap the manifest asks for.

A control goes one way: `input.ts` says what it means, `main.ts` hands it to `turns.ts`, `setup.ts` or `menu.ts`,
which change the fight through `fight.ts`; then `display.ts` asks `screens.ts` what both displays show,
`views.ts` turns that into elements, and `screen.ts` sends only those that changed. The rules know nothing of
displays, so they are tested on their own.

A request the BUSY Bar refuses never stops the app. Firmware 1.5.1 refuses to draw or clear (HTTP 409) while a BUSY
or custom timer runs; `screen.ts` keeps the newest frame and sends it again every few seconds, so the displays come
back clean when the timer ends. That refusal is expected, so it is not logged as an error.

Every icon, animation and sound is made by code in `tools/`, written for this app:

- `tools/make_art.py`: 44 animated icons (10 heroes, 14 monsters, 8 actions, 12 effects) and 6 animations as
  large as the display (the two turn slashes, the round and fight banners, the victory's treasure chest and the
  defeat's broken sword), packed with the
  BUSY Bar firmware's own encoder (`scripts/seq2anim.py` of busybar-firmware). Needs Pillow. The drawings are in
  `tools/art/`, one file per kind (`heroes.py`, `monsters.py`, `actions.py`, `effects.py`, `wide.py`, with the
  shared pixel canvas in `canvas.py`); `make_art.py` gathers them and packs them. `tools/art/app_icon.py` draws
  the app's two menu icons, crossed swords, to BUSY's icon rules; `python3 tools/make_art.py --app-icons` writes
  just those into `src/appmeta`.
  `python3 tools/make_art.py --sheets <folder>` also writes enlarged previews.
- `tools/make_sounds.py`: 12 sounds, computed as plain 16-bit samples, and `src/sound-lengths.ts`. Each is set to
  a loudness: every cue at -13 dBFS (the loudest 100 ms), close to the bar's own volume click, the victory's
  fanfare at -10, and the soft note at a number's end at -20.
- `tools/test_fight.ts`: checks the rules of the fight without a BUSY Bar: order and ties, turns and rounds,
  down, effects, delay, undo, joining and leaving, the party.
- `tools/test_screen.ts`: checks `screen.ts` against a stand-in BUSY Bar that refuses clears and draws: the app
  carries on, nothing stays stuck, the displays come back clean, a 409 is not logged, and each screen changes in one
  request (what goes away is moved off in the same draw).
- `tools/test_cards.ts`: checks the victory's and the defeat's cards: each animation alone on the display for as
  long as it runs, then the word alone; that the last monster down asks "Declare victory?" and that no press on the
  "is down" card answers it; that a press never puts the victory away; and Declare victory and Declare defeat, with
  a party typed on the settings page.
- `tools/test_interface.ts`: checks held presses, the tips (one card a press, Back, Show tips, each card's words
  within 56 px beside its button picture), every help line's format and width in the bar's font, the button words
  in blue, the questions' words, and the turns that can be taken back, saved and read back.
- `tools/check.ts`: the one `same()` the four test files share.
- Node 24 or later runs the tests as they are: `npm test`.

## Building

```sh
npm install
npm run typecheck
npm test
npm run build         # dist/io.github.deepshift-dev.initiatv.tgz
npm run app:install   # install it on the BUSY Bar connected over USB
npm run app:run
```

Built on Node 24 (`.nvmrc`). The BUSY Bar's own build and packaging reference is in `AGENTS.md`.

Tested in the BUSY Bar Emulator on firmware 1.5.1 and 1.4.1 (emulator-tested; not yet on a physical BUSY Bar).

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel Font,
© 2021 TakWolf, © 2024-2026 Flipper FZCO).

## Support

Questions, bugs and ideas are welcome: open an issue in this repository on GitHub
(https://github.com/DeepShift-Dev/busybar-initiative/issues).

## Licence

MIT.
