// What the app remembers between launches: the whole fight (who is in it, the order, the round, whose turn it is,
// every effect), the turns that Back (or Start held) can take back, and which of the tips were shown. saver.ts decides when
// the fight is written.
//
// The fight is kept short, one array per combatant: [id, kind, name, number, initiative, down, party, effects]; each
// turn that can be taken back as [who had it, round, effects it changed, order before a delay, initiative before it].
import { newFight, type Combatant, type Effect, type Fight, type Step } from "./fight.ts";
import { EFFECTS, LIMITS, kindOf } from "./library.ts";

const FIGHT = "fight";
/** Bounds for numbers read back, so that a damaged file cannot make one absurd. */
const MAX_ID = 1_000_000;
const MAX_ROUND = 9999;
const MAX_NUMBER = 99;

function whole(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

function effectsFrom(value: unknown): Effect[] {
  const out: Effect[] = [];
  if (!Array.isArray(value)) return out;
  for (const row of value as unknown[]) {
    if (!Array.isArray(row) || out.length >= LIMITS.effects) continue;
    const id = String(row[0]);
    if (!EFFECTS.some((effect) => effect.id === id) || out.some((effect) => effect.e === id)) continue;
    const effect: Effect = { e: id, left: whole(row[1], 1, LIMITS.roundsMax, 1) };
    if (row[2] === 1) effect.f = true;
    out.push(effect);
  }
  return out;
}

/** One combatant as saved; null for a row that is not one (an unknown kind, an id already taken). */
function combatantFrom(row: unknown, taken: readonly Combatant[]): Combatant | null {
  if (!Array.isArray(row)) return null;
  const kind = String(row[1]);
  const id = whole(row[0], 1, MAX_ID, 0);
  if (kindOf(kind) === undefined || id === 0 || taken.some((c) => c.id === id)) return null;
  return {
    id,
    kind,
    name: typeof row[2] === "string" ? row[2].slice(0, LIMITS.nameLetters) : "",
    n: whole(row[3], 0, MAX_NUMBER, 0),
    init: whole(row[4], LIMITS.initMin, LIMITS.initMax, LIMITS.initStart),
    down: row[5] === 1,
    party: row[6] === 1,
    effects: effectsFrom(row[7]),
  };
}

/** The fight as saved, with whatever is not sane left out or put right; a new one the first time or if it is damaged. */
export function loadFight(report: (err: unknown) => void): Fight {
  const fight = newFight();
  try {
    const text = localStorage.getItem(FIGHT);
    if (text === null) return fight;
    const saved = JSON.parse(text) as { s?: unknown; r?: unknown; t?: unknown; i?: unknown; p?: unknown; o?: unknown };
    if (!Array.isArray(saved.o)) return fight;
    for (const row of saved.o as unknown[]) {
      if (fight.order.length >= LIMITS.combatants) break;
      const c = combatantFrom(row, fight.order);
      if (c !== null) fight.order.push(c);
    }
    const highest = fight.order.reduce((most, c) => Math.max(most, c.id), 0);
    fight.nextId = Math.max(highest + 1, whole(saved.i, 1, MAX_ID, 1));
    fight.party = typeof saved.p === "string" ? saved.p : "";
    fight.started = saved.s === 1 && fight.order.length > 0;
    fight.round = fight.started ? whole(saved.r, 1, MAX_ROUND, 1) : 0;
    fight.turn = fight.started ? whole(saved.t, 0, fight.order.length - 1, 0) : 0;
    return fight;
  } catch (err) {
    report(err);
    return newFight();
  }
}

function effectRows(effects: readonly Effect[]): unknown[] {
  return effects.map((effect) => [effect.e, effect.left, effect.f === true ? 1 : 0]);
}

function stepRow(step: Step): unknown[] {
  return [
    step.turn,
    step.round,
    step.effects.map(([id, before, after]) => [id, effectRows(before), effectRows(after)]),
    step.order === undefined ? 0 : step.order.slice(),
    step.init === undefined ? 0 : step.init.slice(),
  ];
}

/** One turn as saved; null for a row that is not one. A turn that names someone gone is simply refused by takeBack. */
function stepFrom(row: unknown): Step | null {
  if (!Array.isArray(row) || !Array.isArray(row[2])) return null;
  const effects: [number, Effect[], Effect[]][] = [];
  for (const each of row[2] as unknown[]) {
    if (Array.isArray(each)) effects.push([whole(each[0], 0, MAX_ID, 0), effectsFrom(each[1]), effectsFrom(each[2])]);
  }
  const step: { turn: number; round: number; effects: typeof effects; order?: number[]; init?: [number, number] } = {
    turn: whole(row[0], 0, MAX_ID, 0),
    round: whole(row[1], 1, MAX_ROUND, 1),
    effects,
  };
  if (Array.isArray(row[3])) step.order = (row[3] as unknown[]).slice(0, LIMITS.combatants).map((id) => whole(id, 0, MAX_ID, 0));
  if (Array.isArray(row[4])) step.init = [whole(row[4][0], 0, MAX_ID, 0), whole(row[4][1], LIMITS.initMin, LIMITS.initMax, LIMITS.initStart)];
  return step;
}

/** The turns that can be taken back, as saved with the fight, the last one last; none for a fight not started. */
export function loadSteps(fight: Fight, most: number, report: (err: unknown) => void): Step[] {
  if (!fight.started) return [];
  try {
    const text = localStorage.getItem(FIGHT);
    if (text === null) return [];
    const saved = JSON.parse(text) as { u?: unknown };
    if (!Array.isArray(saved.u)) return [];
    const steps: Step[] = [];
    for (const row of (saved.u as unknown[]).slice(-most)) {
      const step = stepFrom(row);
      if (step !== null) steps.push(step);
    }
    return steps;
  } catch (err) {
    report(err);
    return [];
  }
}

export function saveFight(fight: Fight, steps: readonly Step[]): void {
  const rows = fight.order.map((c) => [c.id, c.kind, c.name, c.n, c.init, c.down ? 1 : 0, c.party ? 1 : 0, effectRows(c.effects)]);
  const saved: Record<string, unknown> = { s: fight.started ? 1 : 0, r: fight.round, t: fight.turn, i: fight.nextId, p: fight.party, o: rows };
  if (fight.started && steps.length > 0) saved.u = steps.map(stepRow);
  localStorage.setItem(FIGHT, JSON.stringify(saved));
}

/** The tips: one set for setting up, one for the fight. */
export type HintSet = "setup" | "fight";

export function hintSeen(which: HintSet): boolean {
  try {
    return localStorage.getItem(`hint_${which}`) !== null;
  } catch {
    // Storage that cannot be read is no reason to show the tips again and again.
    return true;
  }
}

export function markHintSeen(which: HintSet): void {
  localStorage.setItem(`hint_${which}`, "1");
}
