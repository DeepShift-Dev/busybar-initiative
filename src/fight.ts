// The fight itself, with no display and no storage: who is in it, in what order, whose turn it is, and what each
// one carries. The order is kept as a list, not worked out from the initiative numbers each time, so that someone
// who delays can take a new place in it. Every rule here is checked by tools/test_fight.ts.
import { LIMITS, PLAIN_HERO, kindOf, type Kind } from "./library.ts";

export interface Effect {
  /** The id of an effect in the library. */
  e: string;
  /** How many of its owner's turns it still lasts. */
  left: number;
  /**
   * True for an effect put on during its owner's own turn: the end of that turn does not count, so that
   * "1 round" lasts through their next turn and not no time at all.
   */
  f?: boolean;
}

export interface Combatant {
  /** Its own number in this fight; never used twice. */
  id: number;
  /** The id of its kind in the library. */
  kind: string;
  /** A name of its own, from the party names; empty for one named after its kind. */
  name: string;
  /** Which of several of the same kind it is ("Goblin 2"); 0 for the only one. */
  n: number;
  init: number;
  down: boolean;
  /** True for a member of the party named in the settings. */
  party: boolean;
  effects: Effect[];
}

export interface Fight {
  started: boolean;
  /** The round being played, from 1; 0 before the fight. */
  round: number;
  /** Whose turn it is: a place in the order. */
  turn: number;
  order: Combatant[];
  nextId: number;
  /** The party names the heroes were last filled in from. */
  party: string;
}

/** A member of the party named in the settings. */
export interface Member {
  readonly name: string;
  readonly kind: string;
}

/** An effect that wore off as a turn went by. */
export interface Ended {
  readonly who: Combatant;
  readonly effect: string;
}

/**
 * What a passing of the turn changed, so that it can be taken back: who had the turn and the round; the effects of
 * everyone whose turn went by, before and after; and for a delay, the order and the number the delayer had.
 */
export interface Step {
  readonly turn: number;
  readonly round: number;
  readonly effects: readonly Changed[];
  readonly order?: readonly number[];
  readonly init?: readonly [id: number, init: number];
}

type Changed = readonly [id: number, before: Effect[], after: Effect[]];

/** What passing the turn did: the effects that wore off, and the effects that changed. */
interface Log {
  readonly ended: Ended[];
  readonly changed: Changed[];
}

export function newFight(): Fight {
  return { started: false, round: 0, turn: 0, order: [], nextId: 1, party: "" };
}

function copyEffect(effect: Effect): Effect {
  return effect.f === true ? { e: effect.e, left: effect.left, f: true } : { e: effect.e, left: effect.left };
}

export function kindFor(c: Combatant): Kind {
  return kindOf(c.kind) ?? PLAIN_HERO;
}

export function nameOf(c: Combatant): string {
  if (c.name !== "") return c.name;
  const kind = kindFor(c);
  return c.n > 0 ? `${kind.name} ${c.n}` : kind.name;
}

export function find(fight: Fight, id: number): Combatant | undefined {
  for (const c of fight.order) if (c.id === id) return c;
  return undefined;
}

export function isFull(fight: Fight): boolean {
  return fight.order.length >= LIMITS.combatants;
}

function living(fight: Fight): number {
  let count = 0;
  for (const c of fight.order) if (!c.down) count += 1;
  return count;
}

/** The one who has the turn; undefined before the fight. */
export function current(fight: Fight): Combatant | undefined {
  return fight.started ? fight.order[fight.turn] : undefined;
}

/** Where a combatant belongs: after everyone with a higher number; on a tie, heroes before monsters, then as added. */
function placeFor(fight: Fight, c: Combatant): number {
  const hero = kindFor(c).side === "hero";
  for (let at = 0; at < fight.order.length; at += 1) {
    const other = fight.order[at];
    if (other.init < c.init) return at;
    if (other.init === c.init && hero && kindFor(other).side === "foe") return at;
  }
  return fight.order.length;
}

/** Changes the order with `change`; the turn stays with whoever had it. */
function keepTurn(fight: Fight, change: () => void): void {
  const holder = current(fight);
  change();
  if (holder !== undefined && fight.order.indexOf(holder) >= 0) fight.turn = fight.order.indexOf(holder);
}

/** Adds someone; null when the fight is full. Several of a kind are numbered: "Goblin 1", "Goblin 2". */
export function add(fight: Fight, kind: string, name: string, init: number, party: boolean): Combatant | null {
  if (isFull(fight)) return null;
  let n = 0;
  if (name === "") {
    for (const other of fight.order) {
      if (other.kind !== kind || other.name !== "") continue;
      if (other.n === 0) other.n = 1;
      n = Math.max(n, other.n);
    }
    if (n > 0) n += 1;
  }
  const c: Combatant = { id: fight.nextId, kind, name, n, init, down: false, party, effects: [] };
  fight.nextId += 1;
  keepTurn(fight, () => fight.order.splice(placeFor(fight, c), 0, c));
  return c;
}

/** A turn of this one's has gone by: each effect loses a round, and those at zero end. */
function tick(c: Combatant, log: Log): void {
  if (c.effects.length === 0) return;
  const before = c.effects.map(copyEffect);
  const kept: Effect[] = [];
  for (const effect of c.effects) {
    if (effect.f === true) {
      delete effect.f;
      kept.push(effect);
      continue;
    }
    effect.left -= 1;
    if (effect.left > 0) kept.push(effect);
    else log.ended.push({ who: c, effect: effect.e });
  }
  c.effects = kept;
  log.changed.push([c.id, before, kept.map(copyEffect)]);
}

/**
 * Gives the turn to the first one standing from place `start` on, round the end of the order. Those who are down
 * are passed over, and their turn goes by too: their effects lose a round. True when the turn went past the end of
 * the order: a new round.
 */
function passTo(fight: Fight, start: number, log: Log): boolean {
  fight.turn = start;
  let wrapped = false;
  if (living(fight) === 0) {
    fight.turn = Math.min(start, fight.order.length - 1);
    return false;
  }
  for (;;) {
    if (fight.turn >= fight.order.length) {
      fight.turn = 0;
      wrapped = true;
    }
    const c = fight.order[fight.turn];
    if (!c.down) return wrapped;
    tick(c, log);
    fight.turn += 1;
  }
}

export interface Passed {
  /** False when there is nobody to pass the turn to. */
  readonly moved: boolean;
  readonly newRound: boolean;
  /** The effects that wore off as turns went by. */
  readonly ended: Ended[];
  /** How to take it back; null when it cannot be. */
  readonly step: Step | null;
}

const STILL: Passed = { moved: false, newRound: false, ended: [], step: null };

export function begin(fight: Fight): void {
  fight.started = true;
  fight.round = 1;
  passTo(fight, 0, { ended: [], changed: [] });
}

/** Start: the turn ends and passes to the next one standing. */
export function advance(fight: Fight): Passed {
  if (!fight.started || living(fight) === 0) return STILL;
  const log: Log = { ended: [], changed: [] };
  const step: Step = { turn: fight.order[fight.turn].id, round: fight.round, effects: log.changed };
  tick(fight.order[fight.turn], log);
  const newRound = passTo(fight, fight.turn + 1, log);
  if (newRound) fight.round += 1;
  return { moved: true, newRound, ended: log.ended, step };
}

/** Puts back an effect that a turn changed, unless it was changed again since: what the game master did stays. */
function restoreEffects(c: Combatant, before: readonly Effect[], after: readonly Effect[]): void {
  for (const was of before) {
    const then = after.find((effect) => effect.e === was.e);
    const now = c.effects.find((effect) => effect.e === was.e);
    if (then === undefined) {
      // It wore off with that turn: it comes back, if there is room.
      if (now === undefined && c.effects.length < LIMITS.effects) c.effects.push(copyEffect(was));
    } else if (now !== undefined && now.left === then.left && now.f === then.f) {
      now.left = was.left;
      if (was.f === true) now.f = true;
      else delete now.f;
    }
  }
}

/**
 * Takes a passing of the turn back: the turn returns to who had it, in the round it was; the effects that passing
 * changed are as they were (those that wore off come back); and a delay is undone. What was done since, such as
 * someone marked down or an effect put on, stays. Returns who has the turn again; undefined, and nothing changes,
 * when they have left the fight.
 */
export function takeBack(fight: Fight, step: Step): Combatant | undefined {
  const holder = find(fight, step.turn);
  if (!fight.started || holder === undefined) return undefined;
  if (step.order !== undefined) {
    const known = step.order;
    const added = fight.order.filter((c) => known.indexOf(c.id) < 0);
    const order: Combatant[] = [];
    for (const id of known) {
      const c = find(fight, id);
      if (c !== undefined) order.push(c);
    }
    fight.order = order;
    for (const c of added) fight.order.splice(placeFor(fight, c), 0, c);
  }
  if (step.init !== undefined) {
    const c = find(fight, step.init[0]);
    if (c !== undefined) c.init = step.init[1];
  }
  for (const [id, before, after] of step.effects) {
    const c = find(fight, id);
    if (c !== undefined) restoreEffects(c, before, after);
  }
  fight.turn = fight.order.indexOf(holder);
  fight.round = step.round;
  return holder;
}

/** When one of several of a kind is left alone, it is named plainly again: "Goblin", not "Goblin 1". */
function renumber(fight: Fight, kind: string): void {
  const same = fight.order.filter((c) => c.kind === kind && c.name === "");
  if (same.length === 1) same[0].n = 0;
}

/** Takes someone out of the fight. If it was their turn, it passes on. */
export function remove(fight: Fight, id: number): Passed {
  const at = fight.order.findIndex((c) => c.id === id);
  if (at < 0) return STILL;
  const [gone] = fight.order.splice(at, 1);
  renumber(fight, gone.kind);
  if (!fight.started) return STILL;
  if (fight.order.length === 0) {
    fight.started = false;
    fight.round = 0;
    fight.turn = 0;
    return STILL;
  }
  if (at < fight.turn) {
    fight.turn -= 1;
    return STILL;
  }
  if (at > fight.turn) return STILL;
  // It was their turn: it passes to whoever came after them, now at their place.
  const log: Log = { ended: [], changed: [] };
  const newRound = passTo(fight, at, log);
  if (newRound) fight.round += 1;
  return { moved: true, newRound, ended: log.ended, step: null };
}

/** Gives someone another initiative: they move to where it puts them. The turn stays with whoever has it. */
export function setInit(fight: Fight, id: number, init: number): void {
  const c = find(fight, id);
  if (c === undefined) return;
  keepTurn(fight, () => {
    fight.order.splice(fight.order.indexOf(c), 1);
    c.init = init;
    fight.order.splice(placeFor(fight, c), 0, c);
  });
}

export function markDown(c: Combatant, down: boolean): void {
  c.down = down;
}

/** True when every monster is down and there was at least one: the heroes have won. */
export function foesBeaten(fight: Fight): boolean {
  const foes = fight.order.filter((c) => kindFor(c).side === "foe");
  return foes.length > 0 && foes.every((c) => c.down);
}

/** True when this effect can go on someone: they carry it already, or have room for one more. */
export function canTake(c: Combatant, effect: string): boolean {
  return c.effects.some((each) => each.e === effect) || c.effects.length < LIMITS.effects;
}

/**
 * Puts an effect on someone, or sets anew the rounds of one they carry; 0 rounds ends it now. False when they
 * carry as many as they can. An effect put on during its owner's own turn starts to count from their next turn.
 */
export function setEffect(fight: Fight, c: Combatant, effect: string, rounds: number): boolean {
  if (rounds <= 0) {
    c.effects = c.effects.filter((each) => each.e !== effect);
    return true;
  }
  if (!canTake(c, effect)) return false;
  let carried = c.effects.find((each) => each.e === effect);
  if (carried === undefined) {
    carried = { e: effect, left: rounds };
    c.effects.push(carried);
  }
  carried.left = rounds;
  if (current(fight) === c) carried.f = true;
  else delete carried.f;
  return true;
}

/** Those someone could choose to go after: everyone else who is standing, in order, from the one after them. */
export function delayChoices(fight: Fight, id: number): Combatant[] {
  const at = fight.order.findIndex((c) => c.id === id);
  const out: Combatant[] = [];
  if (at < 0) return out;
  for (let step = 1; step < fight.order.length; step += 1) {
    const other = fight.order[(at + step) % fight.order.length];
    if (!other.down) out.push(other);
  }
  return out;
}

/**
 * Someone waits and goes right after another: they take that place in the order, and that initiative number. If
 * it was their turn, the turn passes on as Start would pass it, and can be taken back.
 */
export function delay(fight: Fight, id: number, afterId: number): Passed {
  const who = find(fight, id);
  const after = find(fight, afterId);
  if (who === undefined || after === undefined || who === after || after.down) return STILL;
  const move = (): void => {
    fight.order.splice(fight.order.indexOf(who), 1);
    who.init = after.init;
    fight.order.splice(fight.order.indexOf(after) + 1, 0, who);
  };
  const had = current(fight) === who;
  if (!had) {
    keepTurn(fight, move);
    return STILL;
  }
  const log: Log = { ended: [], changed: [] };
  const step: Step = { turn: who.id, round: fight.round, effects: log.changed, order: fight.order.map((c) => c.id), init: [who.id, who.init] };
  const newRound = passTo(fight, fight.turn + 1, log);
  if (newRound) fight.round += 1;
  keepTurn(fight, move);
  return { moved: true, newRound, ended: log.ended, step };
}

/** The fight is over: the heroes stay for the next one, as they came; the monsters and every effect go. */
export function endFight(fight: Fight): void {
  fight.started = false;
  fight.round = 0;
  fight.turn = 0;
  fight.order = fight.order.filter((c) => kindFor(c).side === "hero");
  for (const c of fight.order) {
    c.down = false;
    c.effects = [];
  }
}

/** The order as it is read: from whoever has the turn, round the end, back to the one before them. */
export function fromTurn(fight: Fight): Combatant[] {
  if (!fight.started) return fight.order.slice();
  return fight.order.slice(fight.turn).concat(fight.order.slice(0, fight.turn));
}

/** How many turns pass before this one's comes: 0 for the one who has it. Those who are down are not counted. */
export function turnsUntil(fight: Fight, c: Combatant): number {
  const list = fromTurn(fight);
  let turns = 0;
  for (let at = 1; at < list.length && list[at - 1] !== c; at += 1) {
    if (!list[at].down || list[at] === c) turns += 1;
  }
  return turns;
}

/** Who has the turn after this one; undefined when there is nobody else standing. */
export function nextUp(fight: Fight): Combatant | undefined {
  const list = fromTurn(fight);
  for (let at = 1; at < list.length; at += 1) if (!list[at].down) return list[at];
  return undefined;
}

/**
 * Fills in the party named in the settings, before a fight: the members it had are replaced by the ones named now,
 * each keeping their initiative when the name is still there. In a fight it waits, and is done after.
 */
export function fillParty(fight: Fight, members: readonly Member[], key: string): void {
  if (fight.started) return;
  fight.party = key;
  const before = fight.order.filter((c) => c.party);
  fight.order = fight.order.filter((c) => !c.party);
  for (const member of members) {
    const was = before.find((c) => c.name === member.name && c.kind === member.kind);
    add(fight, member.kind, member.name, was?.init ?? LIMITS.initStart, true);
  }
}

/** Empties the list before a fight; the party named in the settings stays, as it joins every new fight. */
export function clearAll(fight: Fight, members: readonly Member[], key: string): void {
  fight.order = [];
  fillParty(fight, members, key);
}
