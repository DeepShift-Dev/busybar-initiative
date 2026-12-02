// Checks the shared interface rules without a BUSY Bar: held presses (src/input.ts), the tips (src/hints.ts), the
// help lines and the questions' words and widths (src/screens.ts, src/views.ts), the button words in blue, and the
// turns that Back (or Start held) can take back, saved with the fight and read back (src/store.ts, src/undo.ts). Run with a Node that runs TypeScript as
// it is (24 or later):
//
//     node tools/test_interface.ts
import { readFileSync } from "node:fs";
import { advance, add, begin, type Fight } from "../src/fight.ts";
import { createHints, CARD_MS, TURN_GUARD_MS, type HintStore } from "../src/hints.ts";
import { decode } from "../src/input.ts";
import { HELP, turnNotes } from "../src/screens.ts";
import { BUTTON_BLUE, advance as letterAdvance, buttonLine } from "../src/buttons.ts";
import type { Config } from "../src/config.ts";
import type { HintSet } from "../src/store.ts";
import { loadFight, loadSteps, saveFight } from "../src/store.ts";
import { UNDO_STEPS, createUndo } from "../src/undo.ts";
import { ASK_BACK, ASK_FRONT, ASK_HELP, HINTS, TIP_HELP, askFront, hintFront, panelFront } from "../src/views.ts";
import { done, fail, same } from "./check.ts";


// ---------------------------------------------------------------- held presses

same("OK held has its own job (add, in a fight)", decode({ key: "ok", action: "long" }), { kind: "holdOk" });
same("Back held counts as Back", decode({ key: "back", action: "long" }), { kind: "back" });
same("Start held keeps its own job", decode({ key: "start", action: "long" }), { kind: "hold" });
same("a short Start is Start", decode({ key: "start", action: "short" }), { kind: "start" });
same("repeat counts for nothing", [decode({ key: "ok", action: "repeat" }), decode({ key: "start", action: "repeat" })], [null, null]);
same("press and release count for nothing", [decode({ key: "ok", action: "press" }), decode({ key: "back", action: "release" })], [null, null]);
same("the wheel", decode({ key: "encoder", action: "clockwise", delta: 1 }), { kind: "turn", delta: 1 });

// ---------------------------------------------------------------- the tips

function tips(always = false, marked: HintSet[] = []) {
  let clock = 0;
  const store: HintStore = { seen: (set) => marked.includes(set), mark: (set) => void marked.push(set), always: () => always };
  const hints = createHints(() => undefined, store, () => undefined, () => clock);
  return { hints, marked, later: (ms: number) => (clock += ms) };
}

{
  const { hints, marked, later } = tips();
  let after = 0;
  hints.then("fight", () => (after += 1));
  same("the fight's tips start on the first card", hints.showing()?.step, 1);
  later(TURN_GUARD_MS + 1);
  hints.step(false);
  same("a press moves on one card", hints.showing()?.step, 2);
  hints.step(true);
  same("a turn just after a card came up counts for nothing", hints.showing()?.step, 2);
  later(TURN_GUARD_MS + 1);
  hints.step(true);
  same("a turn later moves on one card", hints.showing()?.step, 3);
  same("not seen yet, and nothing came after", [marked, after], [[], 0]);
  hints.end();
  same("Back puts them away, counts them seen, and what came after runs", [hints.showing(), marked, after], [null, ["fight"], 1]);
  same("seen: not due again", hints.due("fight"), false);
}
{
  const { hints, marked } = tips();
  hints.then("setup", () => undefined);
  for (let i = 0; i < HINTS.setup.length; i += 1) hints.step(false);
  same("past the last card they end and count as seen", [hints.showing(), marked], [null, ["setup"]]);
}
{
  const { hints, marked } = tips();
  hints.then("setup", () => undefined);
  hints.close();
  same("closed partway: not counted seen, so due next time", [marked, hints.due("setup")], [[], true]);
}
{
  const { hints } = tips(true, ["setup", "fight"]);
  same("Always: due although seen before", hints.due("setup"), true);
  hints.then("setup", () => undefined);
  hints.end();
  same("Always: once in a run", hints.due("setup"), false);
}
same("a card stays a few seconds", CARD_MS >= 2000 && CARD_MS <= 3000, true);

// ---------------------------------------------------------------- words and widths

/** A font's advances, from busy-lib's font map (as safecracker/tools/text_width.py reads them). */
function advances(font: string): Record<string, number> {
  const path = new URL(`../node_modules/@busy-app/busy-lib/dist/Utils/font/maps/${font}.json`, import.meta.url);
  const raw = JSON.parse(readFileSync(path, "utf8")).fonts[font] as { runs: number[]; firstCode: number; fallback: number[] };
  const table: [number, number, number][] = [];
  let prev = raw.firstCode;
  for (let i = 0; i < raw.runs.length; i += 5) {
    const first = prev + raw.runs[i];
    const last = first + raw.runs[i + 1];
    table.push([first, last, raw.runs[i + 2]]);
    prev = last;
  }
  const out: Record<string, number> = {};
  for (let c = 32; c < 127; c += 1) out[String.fromCharCode(c)] = table.find(([a, b]) => a <= c && c <= b)?.[2] ?? raw.fallback[0];
  return out;
}
const FONTS = { small: advances("small"), normal: advances("normal"), large: advances("large") };
function width(font: keyof typeof FONTS, text: string): number {
  let w = -1;
  for (const letter of text) w += FONTS[font][letter];
  return w;
}

/** The back display's room left of the status bar, from x = 3 to 145; the main display's, from x = 1 to 71. */
const BACK_ROOM = 142;
const FRONT_ROOM = 70;
const PAIR = /^(HOLD )?(START|OK|TURN|BACK): [A-Z ]+$/;

const lines: [string, readonly [string, string]][] = [...Object.entries(HELP), ["tips", TIP_HELP], ["ask", ASK_HELP]];
for (const [screen, pair] of lines) {
  for (const line of pair) {
    same(`${screen}: "${line}" fits`, width("small", line) <= BACK_ROOM, true);
    for (const each of line.split("   ")) same(`${screen}: "${each}" is CONTROL: ACTION`, PAIR.test(each), true);
  }
  same(`${screen}: Back is named on the second line`, /BACK: /.test(pair[1]), true);
  same(`${screen}: no hold or Back on the first line`, /HOLD|BACK/.test(pair[0]), false);
  const order = pair[0].split("   ").map((each) => each.split(":")[0]);
  same(`${screen}: Start, then OK, then the wheel`, order.slice().sort((a, b) => ["START", "OK", "TURN"].indexOf(a) - ["START", "OK", "TURN"].indexOf(b)), order);
}
// The fight list's title labels the numbers; with its right-hand count it must leave a gap on the back display.
same("\"Round 99, by initiative\" and \"16 in fight\" share the title line", width("small", "Round 99, by initiative") + 4 + width("small", "16 in fight") <= BACK_ROOM, true);
same("the fight names Hold OK and Back's undo", HELP.fight[1], "HOLD OK: ADD   BACK: UNDO");
same("with nothing to take back, Back leaves", HELP.fightNoUndo[1], "HOLD OK: ADD   BACK: LEAVE");
same("the question's answer fits the main display", width("small", ASK_FRONT) <= FRONT_ROOM, true);
same("and the back display", width("normal", ASK_BACK) <= BACK_ROOM, true);
for (const label of ["Monsters go; the heroes stay.", "Everyone goes but the party.", "They leave the fight."]) {
  same(`"${label}" fits`, width("small", label) <= BACK_ROOM, true);
}
/** A tip's words stand beside the button's picture, from x = 15 to 70, leaving the 1 px margin on the right. */
const TIP_ROOM = 56;
const PICTURED: Record<string, string> = { turn: "Turn", ok: "Press OK", hold: "Hold OK", start: "Press Start", holdStart: "Hold Start", back: "Back" };
for (const [set, cards] of Object.entries(HINTS)) {
  for (const { button, control, effect } of cards) {
    same(`${set} tip "${control}" fits beside the picture`, width("small", control) <= TIP_ROOM, true);
    same(`${set} tip "${effect}" fits beside the picture`, width("small", effect) <= TIP_ROOM, true);
    same(`${set} tip "${control}" fits the back display`, width("large", control) <= BACK_ROOM, true);
    same(`${set} tip "${control}" pictures the button it names`, PICTURED[button], control);
  }
}
same("the undo tip pictures Back", HINTS.fight.find((tip) => tip.effect.includes("undo"))?.button, "back");
same("the add tip pictures OK held", HINTS.fight.find((tip) => tip.effect.includes("add"))?.button, "hold");


// ---------------------------------------------------------------- button words in blue

for (let c = 32; c < 127; c += 1) {
  const letter = String.fromCharCode(c);
  if (letterAdvance(letter) !== FONTS.small[letter]) same(`the advance of "${letter}" matches the font map`, letterAdvance(letter), FONTS.small[letter]);
}
type TextPart = { id: string; text: string; color: string; x: number };
const texts = (elements: { type: string }[]): TextPart[] => elements.filter((e) => e.type === "text") as unknown as TextPart[];
/** The words of a line split in parts: control names in blue, the rest in `rest`, side by side with no gap or overlap. */
function blueLine(what: string, parts: TextPart[], line: string, rest: string): void {
  let at = parts[0]?.x ?? 0;
  let joined = "";
  for (const part of parts) {
    const gap = line.slice(joined.length).indexOf(part.text);
    joined += line.slice(joined.length, joined.length + gap);
    at += letterAdvance(line.slice(joined.length - gap, joined.length));
    same(`${what}: "${part.text}" stands where the line puts it`, part.x, at);
    const control = /^(Hold Start|Hold OK|Start|OK|Back|Turn)$/.test(part.text);
    same(`${what}: "${part.text}" in ${control ? "button blue" : "the line's colour"}`, part.color, control ? BUTTON_BLUE : rest);
    joined += part.text;
    at += letterAdvance(part.text);
  }
  same(`${what}: every word is drawn`, joined, line);
}
for (const [set, cards] of Object.entries(HINTS)) {
  for (const tip of cards) {
    const parts = texts(hintFront(tip));
    blueLine(`${set} tip "${tip.control}"`, parts.filter((p) => p.id.startsWith("h0")), tip.control, "#FFFFFFFF");
    same(`${set} tip "${tip.control}" names a control in blue`, parts.some((p) => p.color === BUTTON_BLUE), true);
  }
}
blueLine("the question's answer", texts(askFront("End fight?")).filter((p) => p.id.startsWith("a1")), ASK_FRONT, "#FFFFFFB0");
blueLine("a note that names a button", texts(panelFront({ icon: "swords", title: "Begin fight", color: "#FFD040FF", note: "or press Start", buttons: true })).filter((p) => p.id.startsWith("note")), "or press Start", "#FFFFFFB0");
same("a note that is a word, not a button, stays one colour", texts(panelFront({ icon: "plus", title: "Goblin", color: "#FFFFFFFF", note: "Back up" })).filter((p) => p.color === BUTTON_BLUE).length, 0);
same("a split line keeps its ids apart", buttonLine("x", "Start: yes  Back: no", "#FFFFFFB0", 1, 17, "bottom_left").map((e) => e.id), ["x", "x_1", "x_2", "x_3"]);

// ---------------------------------------------------------------- the turns that can be taken back, saved

const kept = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
};
const report = (err: unknown): void => {
  fail(`with ${String(err)}`);
};

const fight: Fight = loadFight(report);
add(fight, "knight", "Mira", 18, true);
add(fight, "goblin", "", 12, false);
add(fight, "goblin", "", 7, false);
begin(fight);
const undo = createUndo();
for (let i = 0; i < 4; i += 1) undo.remember(advance(fight).step);
saveFight(fight, undo.list());

const again = loadFight(report);
const steps = loadSteps(again, UNDO_STEPS, report);
same("four turns are read back", steps.length, 4);
same("the fight is where it was", [again.round, again.turn], [fight.round, fight.turn]);
const back = createUndo(steps);
const first = back.takeBack(again);
same("after reopening, Start held takes the last turn back", [typeof first === "object" ? first.name || first.kind : first, again.turn], ["Mira", 0]);
for (let i = 0; i < 3; i += 1) back.takeBack(again);
same("and every turn before it, to the fight's first", [again.round, again.turn, back.takeBack(again)], [1, 0, "none"]);
saveFight(again, back.list());
same("an emptied history is not written", JSON.parse(kept.get("fight") ?? "{}").u, undefined);

kept.set("fight", JSON.stringify({ ...JSON.parse(kept.get("fight") ?? "{}"), u: [["x"], 5, [1, 2, [[1, [["nope", 2]], 0]], 0, 0]] }));
same("damaged turns are left out, not trusted", loadSteps(loadFight(report), UNDO_STEPS, report).length, 1);


{
  const notesFight = loadFight(report);
  add(notesFight, "knight", "Mira", 18, true);
  add(notesFight, "goblin", "", 12, false);
  begin(notesFight);
  notesFight.order[0].effects.push({ e: "po", left: 2 } as never);
  const config: Config = { party: [], partyKey: "", facing: "players", secret: false, animation: true, sounds: true, tips: "once" };
  const notes = turnNotes(notesFight, config, notesFight.order[0]).map((n) => n.text);
  same("an effect shows before who is next", [notes[0].startsWith("Poison"), notes[notes.length - 1].startsWith("next:")], [true, true]);
}

done("The interface rules hold.");
