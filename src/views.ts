// What the app puts on the displays.
//
// The main display (72x16, color) is the table's: an icon, a name, and one line under it. The back display
// (160x80, gray) is the game master's: a title, a list or a number being set, and a line of help. Every screen of
// the app is drawn on both, so the BUSY Bar can stand either way round.
import { advance, buttonLine, buttonPicture, type Button } from "./buttons.ts";
import { animPath } from "./icons.ts";
import type { Element } from "./screen.ts";

export const WHITE = "#FFFFFFFF";
export const SOFT = "#FFFFFFB0";
export const DIM = "#FFFFFF70";
const FAINT = "#FFFFFF38";
export const GREEN = "#40E070FF";
export const AMBER = "#FFB020FF";
export const RED = "#FF5050FF";
export const GOLD = "#FFD040FF";
export const BLUE = "#40A0FFFF";
export const PURPLE = "#B080FFFF";

const WIDTH = 72;
const TEXT_X = 15;
const TOP_Y = -1;
const BOTTOM_Y = 17;

/** The fonts the app draws in. BUSY's guidelines keep the tiny font off the back display, so it is not offered. */
type Font = "small" | "normal" | "condensed" | "bold" | "large";
type Align = "top_left" | "top_mid" | "top_right" | "center" | "bottom_left" | "bottom_right";

function text(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left"): Element {
  return { id, type: "text", text: value, font, color, x, y, align };
}

/** A text that may be longer than its room: the BUSY Bar scrolls it by itself when it is. */
function line(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align, room: number): Element {
  return {
    id,
    type: "text",
    text: value,
    font,
    color,
    x,
    y,
    align,
    width: room,
    scroll_rate: 900,
    scroll_start_delay: 900,
    scroll_repeat_delay: 1500,
  };
}

// ---------------------------------------------------------------- the main display

/** The main display's usual picture: an animated icon, a name beside it, and a line under the name. */
export interface Panel {
  /** The icon's animation: a kind's id, or one of the app's own. */
  readonly icon: string;
  readonly title: string;
  readonly color: string;
  readonly note: string;
  readonly noteColor?: string;
  /** The note names a control ("or press Start"): its name is drawn in button blue. */
  readonly buttons?: boolean;
}

/** Names longer than this go in the narrower font, so that most still fit without scrolling. */
const NARROW_FROM_LETTERS = 8;

export function panelFront(panel: Panel): Element[] {
  const narrow = panel.title.length > NARROW_FROM_LETTERS;
  return [
    { id: "icon", type: "animation", path: animPath(panel.icon), loop: true, section: "default", x: 1, y: 1, align: "top_left" },
    // The two fonts go under two ids: an element keeps the font it was first drawn in. The name's capitals take
    // rows 1 to 7 and the note's rows 10 to 14, so the block sits in the middle with a 1 px margin, like the icon.
    narrow
      ? line("name_c", panel.title, "condensed", panel.color, TEXT_X, TOP_Y, "top_left", WIDTH - TEXT_X - 1)
      : line("name_n", panel.title, "normal", panel.color, TEXT_X, TOP_Y, "top_left", WIDTH - TEXT_X - 1),
    ...noteFront(panel),
  ];
}

/** The line under the name. One that names a control is split so the name shows in blue; it is short enough to stand still. */
function noteFront(panel: Panel): Element[] {
  const color = panel.noteColor ?? SOFT;
  const room = WIDTH - TEXT_X - 1;
  if (panel.buttons === true && advance(panel.note) - 1 <= room) return buttonLine("note_b", panel.note, color, TEXT_X, BOTTOM_Y, "bottom_left");
  return [line("note", panel.note, "small", color, TEXT_X, BOTTOM_Y, "bottom_left", room)];
}

/**
 * An animation as large as the display, played once over whatever else is on it. `play` goes up each time one is
 * to be played: a new element is played from its start, one that is merely drawn again is not.
 */
export function wide(name: string, play: number, z = 1): Element {
  return { id: `wide${play % 2}`, type: "animation", path: animPath(name), loop: false, section: "default", x: 0, y: 0, align: "top_left", z_index: z };
}

/**
 * A panel as it shows under a moment: its words in their colours made see-through (the bar draws text over a plate
 * whatever its z_index, so the words are dimmed themselves), its icon under shade().
 */
export function dimmed(panel: Panel): Panel {
  const dim = (color: string): string => `${color.slice(0, 7)}58`;
  return { ...panel, color: dim(panel.color), noteColor: dim(panel.noteColor ?? SOFT) };
}

/** A see-through black plate over the whole main display: what is under it dims, and a moment plays over it. */
export function shade(): Element {
  return {
    id: "shade",
    type: "rectangle",
    x: 0,
    y: 0,
    width: WIDTH,
    height: 16,
    fill: "solid",
    fill_colors: ["#000000B0"],
    border_width: 0,
    align: "top_left",
    z_index: 1,
  };
}

/** A word across the middle of the display, for a new round or a fight's beginning; the animation, if any, frames it. */
export function bannerFront(word: string, color: string, anim: string | undefined, play: number): Element[] {
  const line = text("banner", word, "normal", color, WIDTH / 2, 8, "center");
  return anim === undefined ? [line] : [line, wide(anim, play)];
}

/** A tip: the button's picture, the control, and what it does. */
export interface Tip {
  readonly button: Button;
  readonly control: string;
  readonly effect: string;
}

/** The tips: one control each, and what it does. They show on both displays; the main display also pictures the button. */
export const HINTS: Record<"setup" | "fight", readonly Tip[]> = {
  setup: [
    { button: "turn", control: "Turn", effect: "pick a row" },
    { button: "ok", control: "Press OK", effect: "add or change" },
    { button: "start", control: "Press Start", effect: "begin the fight" },
  ],
  fight: [
    { button: "start", control: "Press Start", effect: "next turn" },
    { button: "back", control: "Back", effect: "undo, then leave" },
    { button: "turn", control: "Turn", effect: "look ahead" },
    { button: "ok", control: "Press OK", effect: "down, effects" },
    { button: "hold", control: "Hold OK", effect: "add someone" },
  ],
};

/** A tip card on the main display: the button's picture in the 12x16 corner, the words beside it from x 15. */
export function hintFront(tip: Tip): Element[] {
  return [
    buttonPicture(tip.button),
    ...buttonLine("h0", tip.control, WHITE, TEXT_X, TOP_Y, "top_left"),
    ...buttonLine("h1", tip.effect, SOFT, TEXT_X, BOTTOM_Y, "bottom_left"),
  ];
}

/** The answer line of every question: only Start/Pause says yes. */
export const ASK_FRONT = "Start: yes  Back: no";
export const ASK_BACK = "Start: yes   Back: no";

/** A question before something is taken away: what, and how to answer. */
export function askFront(question: string): Element[] {
  return [line("a0", question, "small", WHITE, 1, TOP_Y, "top_left", WIDTH - 2), ...buttonLine("a1", ASK_FRONT, SOFT, 1, BOTTOM_Y, "bottom_left")];
}

/** The elements a limit nudges one pixel: the line under a number or a question, on both displays, with its parts. */
const NUDGED = ["note", "a1", "b_value", "b_ask"];
export const nudged = (id: string): boolean => NUDGED.some((each) => id === each || id.startsWith(`${each}_`));

// ---------------------------------------------------------------- the back display

/** The back display is 160x80; its right 12 px are the BUSY Bar's own status bar. */
const BACK_LEFT = 3;
const BACK_RIGHT = 145;
const BACK_MIDDLE = (BACK_LEFT + BACK_RIGHT) / 2;
const TITLE_Y = 3;
const RULE_Y = 14;
/** The two help lines, bottom-aligned: the presses first, then holds and Back. */
const HELP_Y = [70, 79] as const;
const ROW_Y = 17;
const ROW_H = 9;
/** How many rows of a list fit between the title and the help. */
const ROWS = 5;
/** Where a row's text starts, leaving room for the cursor's ">". */
const ROW_X = 11;
/** A number being set: its label, and the number under it. */
const DIAL_LABEL_Y = 22;
const DIAL_VALUE_Y = 50;
/** A tip: the control, and what it does. */
const HINT_CONTROL_Y = 34;
const HINT_EFFECT_Y = 52;
/** A question: what it takes away, and how to answer. */
const ASK_LABEL_Y = 24;
const ASK_LINE_Y = 46;

/** A help line pair: `START: GO   OK: EDIT   TURN: PICK`, then holds and Back. */
export type Help = readonly [string, string];

/** The tips' help: any control moves on one card, Back puts them away. */
export const TIP_HELP: Help = ["START: NEXT   OK: NEXT   TURN: NEXT", "BACK: END TIPS"];

export interface Row {
  readonly text: string;
  /** What stands at the row's right end: effects, "down". */
  readonly right?: string;
  /** How bright the row is: the one whose turn it is bright, those who are down dim. */
  readonly tone?: "bright" | "soft" | "dim";
}

/** A list with a title: the order, a menu, the kinds to pick from. */
export interface ListView {
  readonly kind: "list";
  readonly title: string;
  /** What stands at the title's right end: the round, how many there are. */
  readonly right: string;
  readonly rows: readonly Row[];
  readonly cursor: number;
  readonly help: Help;
  /** A thin line is drawn above this row: where the round ends. */
  readonly rule?: number;
  /** Lines under the rows, for an empty list: what to do first. */
  readonly note?: readonly string[];
}

/** A number being set with the wheel. */
export interface DialView {
  readonly kind: "dial";
  readonly title: string;
  readonly right: string;
  readonly label: string;
  readonly value: string;
  readonly help: Help;
}

/** A question before something is taken away: Start/Pause says yes, Back says no. */
export interface AskView {
  readonly kind: "ask";
  readonly title: string;
  /** What a yes takes away. */
  readonly label: string;
}

/** The question's help. */
export const ASK_HELP: Help = ["START: YES", "BACK: NO"];

/** A card of the tips. */
export interface HintView {
  readonly kind: "hint";
  readonly control: string;
  readonly effect: string;
  readonly step: number;
  readonly steps: number;
}

export type BackView = ListView | DialView | HintView | AskView;

function backText(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left"): Element {
  return { id, type: "text", display: "back", text: value, font, color, x, y, align };
}

function backBar(id: string, x: number, y: number, width: number): Element {
  return { id, type: "rectangle", display: "back", x, y, width, height: 1, fill: "solid", fill_colors: [FAINT], border_width: 0, align: "top_left" };
}

const TONES = { bright: WHITE, soft: SOFT, dim: DIM } as const;

/** The title, its right-hand word, the rule under them and the line of help: the frame every back screen shares. */
function backChrome(title: string, right: string, help: Help): Element[] {
  const frame: Element[] = [
    backText("b_title", title, "small", WHITE, BACK_LEFT, TITLE_Y),
    backBar("b_rule", BACK_LEFT, RULE_Y, BACK_RIGHT - BACK_LEFT),
    // Small capitals, as BUSY's guidelines suggest for captions on the back display (tiny reads poorly there).
    backText("b_help0", help[0], "small", DIM, BACK_LEFT, HELP_Y[0], "bottom_left"),
    backText("b_help1", help[1], "small", DIM, BACK_LEFT, HELP_Y[1], "bottom_left"),
  ];
  if (right !== "") frame.push(backText("b_right", right, "small", DIM, BACK_RIGHT, TITLE_Y, "top_right"));
  return frame;
}

function listRows(view: ListView): Element[] {
  const frame: Element[] = [];
  // The window of rows: from the top while the cursor is in it, then far enough down to show the row after it too.
  const last = Math.max(0, view.rows.length - ROWS);
  const first = Math.min(last, Math.max(0, view.cursor - (ROWS - 2)));
  let slot = 0;
  for (; slot < ROWS && first + slot < view.rows.length; slot += 1) {
    const at = first + slot;
    const row = view.rows[at];
    const y = ROW_Y + slot * ROW_H;
    const color = TONES[row.tone ?? "soft"];
    if (at === view.cursor) frame.push(backText("b_cur", ">", "small", WHITE, BACK_LEFT, y));
    frame.push(backText(`b_x${slot}`, row.text, "small", at === view.cursor ? WHITE : color, ROW_X, y));
    if (row.right !== undefined && row.right !== "") frame.push(backText(`b_y${slot}`, row.right, "small", color, BACK_RIGHT, y, "top_right"));
    if (view.rule === at && slot > 0) frame.push(backBar("b_wrap", ROW_X, y - 1, BACK_RIGHT - ROW_X));
  }
  (view.note ?? []).forEach((line, at) => {
    frame.push(backText(`b_note${at}`, line, "small", DIM, ROW_X, ROW_Y + (slot + 1 + at) * ROW_H));
  });
  return frame;
}

export function backFrame(view: BackView): Element[] {
  switch (view.kind) {
    case "hint":
      return [
        ...backChrome("How to use it", `${view.step} of ${view.steps}`, TIP_HELP),
        backText("b_hint1", view.control, "large", WHITE, BACK_MIDDLE, HINT_CONTROL_Y, "center"),
        backText("b_hint2", view.effect, "normal", SOFT, BACK_MIDDLE, HINT_EFFECT_Y, "center"),
      ];
    case "dial":
      return [
        ...backChrome(view.title, view.right, view.help),
        backText("b_label", view.label, "small", SOFT, BACK_MIDDLE, DIAL_LABEL_Y, "top_mid"),
        backText("b_value", view.value, "large", WHITE, BACK_MIDDLE, DIAL_VALUE_Y, "center"),
      ];
    case "ask":
      return [
        ...backChrome(view.title, "", ASK_HELP),
        backText("b_label", view.label, "small", SOFT, BACK_MIDDLE, ASK_LABEL_Y, "top_mid"),
        backText("b_ask", ASK_BACK, "normal", WHITE, BACK_MIDDLE, ASK_LINE_Y, "center"),
      ];
    case "list":
      return [...backChrome(view.title, view.right, view.help), ...listRows(view)];
  }
}
