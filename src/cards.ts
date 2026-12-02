// Cards: what the main display shows for a moment when something happens (someone goes down, an effect ends, a new
// round), with its sound and the color the status lights blink in.
import { effectIcon } from "./icons.ts";
import { effectOf } from "./library.ts";
import type { Sound } from "./sound.ts";
import type { Face } from "./table.ts";
import { AMBER, GOLD, GREEN, PURPLE, RED, WHITE, type Panel } from "./views.ts";

/** How long a card stays. */
const CARD_MS = 1700;
/** How long a banner stays: a new round, the fight's beginning. Its animation is as long. */
const BANNER_MS = 1500;
/** The victory's treasure chest: 68 frames at 25 a second (tools/art/wide.py), then a moment of dark display. */
export const CHEST_MS = 2800;
/** Then the word Victory!, by itself. */
const VICTORY_MS = 1600;

export interface Card {
  readonly panel?: Panel;
  /** A word across the display, framed by an animation as large as the display, or alone. */
  readonly banner?: { readonly word: string; readonly color: string; readonly anim?: string };
  /** An animation as large as the display, alone on it: no words over it. */
  readonly show?: string;
  readonly sound?: Sound;
  readonly led?: string;
  readonly ms: number;
  /**
   * A card that must be seen (the victory, a defeat): a control used on it puts away only it, and a control used on
   * the cards in front of it never puts it away.
   */
  readonly keep?: boolean;
}

export function rounds(n: number): string {
  return n === 1 ? "1 round" : `${n} rounds`;
}

/** A card about someone: their name, an icon, and a line under the name. */
function about(who: Face, line: { icon: string; note: string; noteColor?: string; sound?: Sound; led?: string }): Card {
  return {
    panel: { icon: line.icon, title: who.name, color: who.color, note: line.note, noteColor: line.noteColor },
    sound: line.sound,
    led: line.led,
    ms: CARD_MS,
  };
}

function banner(word: string, color: string, anim: string, sound: Sound, led: string, ms = BANNER_MS): Card {
  return { banner: { word, color, anim }, sound, led, ms };
}

export const fightCard = (): Card => banner("Fight!", WHITE, "clash", "begin", GREEN);

export const roundCard = (round: number): Card => banner(`Round ${round}`, GOLD, "round", "round", GOLD);

/**
 * The victory, once declared: a treasure chest bursts open and coins spill across the display, then the word Victory!
 * stands alone. The two never share a frame (words over an animation as large as the display can vanish on the bar).
 * Without the animation, the word.
 */
export function victoryCards(animation: boolean): Card[] {
  const word = { word: "Victory!", color: GOLD };
  if (!animation) return [{ banner: word, sound: "victory", led: GREEN, ms: VICTORY_MS, keep: true }];
  return [{ show: "victory", sound: "victory", led: GREEN, ms: CHEST_MS, keep: true }, { banner: word, ms: VICTORY_MS, keep: true }];
}

export const downCard = (who: Face): Card => about(who, { icon: "skull", note: "is down", noteColor: RED, sound: "down", led: RED });

export const upCard = (who: Face): Card => about(who, { icon: who.icon, note: "is back up", noteColor: GREEN, sound: "add", led: GREEN });

export const effectCard = (who: Face, effect: string, n: number): Card =>
  about(who, { icon: effectIcon(effect), note: `${effectOf(effect).name} ${rounds(n)}`, noteColor: AMBER, sound: "effect", led: PURPLE });

export const endsCard = (who: Face, effect: string): Card =>
  about(who, { icon: effectIcon(effect), note: `${effectOf(effect).name} ends`, noteColor: AMBER, sound: "ends", led: AMBER });

export const joinCard = (who: Face, title: string, count: number): Card => ({
  panel: { icon: who.icon, title, color: who.color, note: count > 1 ? `${count} join the fight` : "joins the fight" },
  sound: "add",
  led: GREEN,
  ms: CARD_MS,
});

export const leftCard = (who: Face): Card => about(who, { icon: "cross", note: "left the fight", sound: "ends" });

export const delayCard = (who: Face, after: Face): Card => about(who, { icon: "later", note: `after ${after.name}`, noteColor: AMBER, sound: "add" });

export const undoCard = (who: Face): Card => about(who, { icon: who.icon, note: "turn taken back", noteColor: AMBER, sound: "back", led: AMBER });

/** The broken sword of a defeat: 50 frames at 25 a second (tools/art/wide.py), then a moment of dark display. */
export const DEFEAT_SHOW_MS = 2100;

/**
 * The game master declared a defeat: a sword cracks and falls under drifting red embers, then the word Defeat in red,
 * with the quiet sound and one red blink. Without the animation, the word.
 */
export function defeatCards(animation: boolean): Card[] {
  const word = { word: "Defeat", color: RED };
  if (!animation) return [{ banner: word, sound: "ends", led: RED, ms: VICTORY_MS, keep: true }];
  return [{ show: "defeat", sound: "ends", led: RED, ms: DEFEAT_SHOW_MS, keep: true }, { banner: word, ms: VICTORY_MS, keep: true }];
}

/** In a fight with no turn left to take back, the first Back: the fight is kept, and a second Back leaves. */
export const LEAVE_MS = 4000;
export const leaveCard = (): Card => ({ panel: { icon: "flag", title: "Fight saved", color: WHITE, note: "Back: leave", buttons: true }, ms: LEAVE_MS });
export const overCard = (played: number): Card => ({
  panel: { icon: "flag", title: "Fight over", color: WHITE, note: `after ${rounds(played)}` },
  sound: "ends",
  ms: CARD_MS,
});

export const resumeCard = (round: number): Card => ({
  panel: { icon: "swords", title: `Round ${round}`, color: GOLD, note: "the fight goes on" },
  ms: CARD_MS,
});

/**
 * A word about what cannot be done, and why. The red cross alone carries the status colour; the words stay white.
 * `buttons`: the note names a control ("finish or Back"), drawn in button blue.
 */
export const refuseCard = (title: string, note: string, buttons = false): Card => ({
  panel: { icon: "cross", title, color: WHITE, note, buttons },
  sound: "nope",
  led: RED,
  ms: CARD_MS,
});
