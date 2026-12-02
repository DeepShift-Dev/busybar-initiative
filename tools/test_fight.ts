// Checks the fight's rules (src/fight.ts) without a BUSY Bar: the order, turns and rounds, those who are down,
// effects, delays, leaving and joining. Run with a Node that runs TypeScript as it is (24 or later):
//
//     node tools/test_fight.ts
import {
  add,
  advance,
  begin,
  clearAll,
  current,
  delay,
  delayChoices,
  endFight,
  fillParty,
  foesBeaten,
  fromTurn,
  markDown,
  nameOf,
  newFight,
  nextUp,
  remove,
  setEffect,
  setInit,
  takeBack,
  turnsUntil,
  type Combatant,
} from "../src/fight.ts";
import { readParty } from "../src/party.ts";
import { done, same } from "./check.ts";


function sample() {
  const fight = newFight();
  const wizard = add(fight, "wizard", "", 17, false)!;
  const goblin1 = add(fight, "goblin", "", 12, false)!;
  const knight = add(fight, "knight", "", 12, false)!;
  const goblin2 = add(fight, "goblin", "", 12, false)!;
  const rogue = add(fight, "rogue", "", 5, false)!;
  return { fight, wizard, goblin1, knight, goblin2, rogue };
}
const names = (list: readonly Combatant[]): string => list.map(nameOf).join(",");

// The order: highest first; on a tie heroes before monsters, then as added. Several of a kind are numbered.
{
  const { fight } = sample();
  same("order", names(fight.order), "Wizard,Knight,Goblin 1,Goblin 2,Rogue");
}

// Turns and rounds.
{
  const { fight, rogue, goblin1 } = sample();
  begin(fight);
  same("first turn", nameOf(current(fight)!), "Wizard");
  same("next up", nameOf(nextUp(fight)!), "Knight");
  same("turns until rogue", turnsUntil(fight, rogue), 4);
  goblin1.down = true;
  same("turns until rogue, one down", turnsUntil(fight, rogue), 3);
  advance(fight);
  const passed = advance(fight);
  same("down is passed over", nameOf(current(fight)!), "Goblin 2");
  same("no new round", passed.newRound, false);
  advance(fight);
  const wrapped = advance(fight);
  same("new round", [wrapped.newRound, fight.round, nameOf(current(fight)!)], [true, 2, "Wizard"]);
  same("from the turn", names(fromTurn(fight)), "Wizard,Knight,Goblin 1,Goblin 2,Rogue");
}

// Effects count their owner's turns, also for someone who is down. (Put on outside their own turn.)
{
  const { fight, wizard, goblin1 } = sample();
  begin(fight);
  advance(fight);
  setEffect(fight, wizard, "po", 2);
  setEffect(fight, goblin1, "st", 1);
  goblin1.down = true;
  const passed = advance(fight);
  same("ends for the one passed over", [passed.ended.map((ended) => ended.effect), nameOf(current(fight)!)], [["st"], "Goblin 2"]);
  advance(fight);
  advance(fight);
  let result = advance(fight);
  same("one round left after the wizard's turn", [nameOf(current(fight)!), result.ended.length], ["Knight", 0]);
  same("poison 1", wizard.effects[0].left, 1);
  for (let i = 0; i < 3; i += 1) advance(fight);
  result = advance(fight);
  same("poison ends after two of the wizard's turns", [result.ended.map((ended) => ended.effect), wizard.effects.length], [["po"], 0]);
  for (const id of ["po", "bu", "st"]) setEffect(fight, wizard, id, 3);
  same("three effects at most", setEffect(fight, wizard, "sl", 3), false);
  same("the same one is set anew", [setEffect(fight, wizard, "po", 9), wizard.effects[0].left], [true, 9]);
}

// An effect put on during its owner's own turn lasts through their next turn.
{
  const { fight, wizard } = sample();
  begin(fight);
  setEffect(fight, wizard, "be", 1);
  advance(fight);
  same("own turn does not count", wizard.effects.map((effect) => effect.left), [1]);
  for (let i = 0; i < 4; i += 1) advance(fight);
  same("the wizard's next turn", nameOf(current(fight)!), "Wizard");
  const result = advance(fight);
  same("then it ends", [result.ended.map((ended) => ended.effect), wizard.effects.length], [["be"], 0]);
}

// Taking a turn back: who had it, the round, and the effects, also those that wore off. Later changes stay.
{
  const { fight, wizard, rogue, goblin1 } = sample();
  begin(fight);
  for (let i = 0; i < 3; i += 1) advance(fight);
  setEffect(fight, rogue, "po", 1);
  setEffect(fight, wizard, "st", 2);
  advance(fight);
  same("rogue's turn", nameOf(current(fight)!), "Rogue");
  const result = advance(fight);
  same("a new round, poison gone", [fight.round, rogue.effects.length, wizard.effects[0].left], [2, 0, 2]);
  goblin1.down = true;
  same("taken back", nameOf(takeBack(fight, result.step!)!), "Rogue");
  same("as it was", [fight.round, rogue.effects.map((effect) => [effect.e, effect.left]), wizard.effects[0].left, goblin1.down], [1, [["po", 1]], 2, true]);
  const again = advance(fight);
  same("and on again", [fight.round, nameOf(current(fight)!), again.ended.length], [2, "Wizard", 1]);
  remove(fight, rogue.id);
  same("not when they have left", takeBack(fight, again.step!), undefined);
}

// Nobody standing: the turn does not move.
{
  const { fight } = sample();
  begin(fight);
  for (const c of fight.order) c.down = true;
  same("nobody up", advance(fight).moved, false);
}

// Delay: a new place and number; the turn passes on when it was theirs.
{
  const { fight, wizard, rogue, knight, goblin2 } = sample();
  begin(fight);
  same("choices", names(delayChoices(fight, wizard.id)), "Knight,Goblin 1,Goblin 2,Rogue");
  let result = delay(fight, wizard.id, goblin2.id);
  same("delayed", [names(fight.order), wizard.init, nameOf(current(fight)!), result.moved, result.newRound], ["Knight,Goblin 1,Goblin 2,Wizard,Rogue", 12, "Knight", true, false]);
  result = delay(fight, rogue.id, knight.id);
  same("someone else delays", [names(fight.order), nameOf(current(fight)!), result.moved], ["Knight,Rogue,Goblin 1,Goblin 2,Wizard", "Knight", false]);
  while (current(fight) !== wizard) advance(fight);
  result = delay(fight, wizard.id, knight.id);
  same("the last one delays into the next round", [names(fight.order), nameOf(current(fight)!), result.newRound, fight.round], ["Knight,Wizard,Rogue,Goblin 1,Goblin 2", "Knight", true, 2]);
}

// Leaving and joining in the middle of a fight.
{
  const { fight, wizard, rogue, knight } = sample();
  begin(fight);
  advance(fight);
  same("before", nameOf(current(fight)!), "Knight");
  remove(fight, wizard.id);
  same("an earlier one leaves", nameOf(current(fight)!), "Knight");
  remove(fight, knight.id);
  same("the one with the turn leaves", nameOf(current(fight)!), "Goblin 1");
  const dragon = add(fight, "dragon", "", 20, false)!;
  same("someone joins ahead", [names(fight.order), nameOf(current(fight)!)], ["Dragon,Goblin 1,Goblin 2,Rogue", "Goblin 1"]);
  setInit(fight, dragon.id, 1);
  same("a new number", [names(fight.order), nameOf(current(fight)!)], ["Goblin 1,Goblin 2,Rogue,Dragon", "Goblin 1"]);
  advance(fight);
  advance(fight);
  advance(fight);
  same("the last has the turn", nameOf(current(fight)!), "Dragon");
  same("the last leaves on their turn", [remove(fight, dragon.id).newRound, fight.round, nameOf(current(fight)!)], [true, 2, "Goblin 1"]);
  endFight(fight);
  same("after the fight the heroes stay", [names(fight.order), fight.started, rogue.effects.length], ["Rogue", false, 0]);
  remove(fight, rogue.id);
  same("empty", fight.order.length, 0);
}

// The party named in the settings.
{
  const fight = newFight();
  add(fight, "goblin", "", 8, false);
  fillParty(fight, [{ name: "Mira", kind: "wizard" }, { name: "Ash", kind: "hero" }], "a");
  setInit(fight, fight.order.find((c) => c.name === "Mira")!.id, 19);
  fillParty(fight, [{ name: "Mira", kind: "wizard" }, { name: "Tobin", kind: "knight" }], "b");
  same("party", [names(fight.order), fight.party], ["Mira,Tobin,Goblin", "b"]);
}

// Undoing a delay puts the order and the number back too, so nobody loses a turn.
{
  const { fight, wizard, knight, goblin2 } = sample();
  begin(fight);
  const passed = delay(fight, wizard.id, goblin2.id);
  same("delayed", [names(fight.order), nameOf(current(fight)!)], ["Knight,Goblin 1,Goblin 2,Wizard,Rogue", "Knight"]);
  same("taken back", nameOf(takeBack(fight, passed.step!)!), "Wizard");
  same("as before", [names(fight.order), wizard.init, knight.init], ["Wizard,Knight,Goblin 1,Goblin 2,Rogue", 17, 12]);
}

// Undo keeps what the game master did since: an effect put on after the turn stays.
{
  const { fight, goblin1 } = sample();
  begin(fight);
  setEffect(fight, goblin1, "st", 2);
  const passed = advance(fight);
  advance(fight);
  same("goblin's turn", nameOf(current(fight)!), "Goblin 1");
  const later = advance(fight);
  same("stun 1 left", goblin1.effects.map((effect) => [effect.e, effect.left]), [["st", 1]]);
  setEffect(fight, goblin1, "po", 3);
  takeBack(fight, later.step!);
  same("stun back to 2, poison stays", goblin1.effects.map((effect) => [effect.e, effect.left]), [["st", 2], ["po", 3]]);
  same("first step still fine", nameOf(takeBack(fight, passed.step!)!), "Wizard");
}

// Those who are down lose a round whichever way the turn passes them: Start, a delay, someone leaving.
{
  const { fight, wizard, knight, goblin1 } = sample();
  begin(fight);
  setEffect(fight, knight, "po", 3);
  markDown(knight, true);
  delay(fight, wizard.id, goblin1.id);
  same("passed over by a delay", [nameOf(current(fight)!), knight.effects[0].left], ["Goblin 1", 2]);
}

// An effect put on during its owner's own turn still lasts through their next turn when they delay.
{
  const { fight, wizard, rogue } = sample();
  begin(fight);
  setEffect(fight, wizard, "be", 1);
  delay(fight, wizard.id, rogue.id);
  same("wizard after rogue", names(fight.order), "Knight,Goblin 1,Goblin 2,Rogue,Wizard");
  for (let i = 0; i < 4; i += 1) advance(fight);
  same("the delayed turn", nameOf(current(fight)!), "Wizard");
  advance(fight);
  same("still blessed", wizard.effects.map((effect) => effect.left), [1]);
  for (let i = 0; i < 4; i += 1) advance(fight);
  same("ends after the next turn", advance(fight).ended.map((ended) => ended.effect), ["be"]);
}

// 0 rounds ends an effect now; the last monster down is a victory.
{
  const { fight, goblin1, goblin2 } = sample();
  begin(fight);
  setEffect(fight, goblin1, "po", 2);
  setEffect(fight, goblin1, "po", 0);
  same("ended early", goblin1.effects.length, 0);
  markDown(goblin1, true);
  same("one goblin left", foesBeaten(fight), false);
  markDown(goblin2, true);
  same("victory", foesBeaten(fight), true);
}

// A lone "Goblin 1" is plain "Goblin" again.
{
  const { fight, goblin1, goblin2 } = sample();
  remove(fight, goblin2.id);
  same("renamed", nameOf(goblin1), "Goblin");
}

// The party: changed during a fight, it arrives after; Clear all keeps it; names are read once.
{
  const fight = newFight();
  fillParty(fight, readParty("Mira wizard, Ash"), "a");
  begin(fight);
  fillParty(fight, readParty("Mira wizard, Tobin knight"), "b");
  same("not in the fight", [names(fight.order), fight.party], ["Mira,Ash", "a"]);
  endFight(fight);
  fillParty(fight, readParty("Mira wizard, Tobin knight"), "b");
  same("after the fight", names(fight.order), "Mira,Tobin");
  add(fight, "ogre", "", 5, false);
  clearAll(fight, readParty("Mira wizard, Tobin knight"), "b");
  same("clear all keeps the party", names(fight.order), "Mira,Tobin");
  same("read once", readParty("Ash, Ash, wizard, wizard, Kit rogue").map((one) => `${one.name}/${one.kind}`), ["Ash/hero", "/wizard", "Kit/rogue"]);
}

done("All of the fight's rules hold.");
