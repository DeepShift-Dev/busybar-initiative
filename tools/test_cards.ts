// Checks the victory's cards (src/cards.ts) without a BUSY Bar: the treasure chest has the display to itself and
// stay up as long as their animation runs, and the word Victory! comes after them, alone. Run with a Node that runs
// TypeScript as it is (24 or later):
//
//     node tools/test_cards.ts
import { readFileSync } from "node:fs";
import type { App } from "../src/app.ts";
import { CHEST_MS, DEFEAT_SHOW_MS, victoryCards, type Card } from "../src/cards.ts";
import type { Config } from "../src/config.ts";
import { add, begin, fillParty, newFight } from "../src/fight.ts";
import { chooseInMenu } from "../src/menu.ts";
import { partyKey, readParty } from "../src/party.ts";
import { createCardQueue, onCard } from "../src/queue.ts";
import { confirmNow } from "../src/setup.ts";
import type { Turns } from "../src/turns.ts";
import { done, same } from "./check.ts";


const [chest, word, ...more] = victoryCards(true);
same("two cards", more.length, 0);
same("the treasure chest first, with nothing else", [chest?.show, chest?.banner, chest?.panel], ["victory", undefined, undefined]);
same("the fanfare plays with the chest", chest?.sound, "victory");
same("then the word, alone", [word?.banner?.word, word?.banner?.anim, word?.show], ["Victory!", undefined, undefined]);
same("the word does not play the fanfare again", word?.sound, undefined);

// The animation's length, from the script that draws it.
const art = readFileSync(new URL("./art/wide.py", import.meta.url), "utf8");
const frames = Number(/^CHEST_FRAMES = (\d+)/m.exec(art)?.[1]);
const runs = (frames * 1000) / 25;
same("the chest card lasts as long as the animation, and not much longer", CHEST_MS >= runs && CHEST_MS - runs <= 200, true);
const defeatRuns = (Number(/^DEFEAT_FRAMES = (\d+)/m.exec(art)?.[1]) * 1000) / 25;
same("the broken sword's card lasts as long as its animation, and not much longer", DEFEAT_SHOW_MS >= defeatRuns && DEFEAT_SHOW_MS - defeatRuns <= 200, true);

const off = victoryCards(false);
same("without the animation, only the word, with the fanfare", off.map((c) => [c.banner?.word, c.banner?.anim, c.show, c.sound]), [["Victory!", undefined, undefined, "victory"]]);


// A fight with the party typed on the settings page. The last monster marked down asks "Declare victory?" (victory is
// never automatic); the question waits on the stack, where no press on the "is down" card can put it away or answer it.
{
  const party = readParty("Brannoc Wizard, Ysolde Archer");
  const config: Config = { party, partyKey: partyKey(party), facing: "players", secret: false, animation: true, sounds: true, tips: "once" };
  const fight = newFight();
  fillParty(fight, party, config.partyKey);
  add(fight, "goblin", "", 10, false);
  add(fight, "goblin", "", 10, false);
  begin(fight);
  const said: Card[] = [];
  const app = {
    fight, config, stack: [], cursor: 0, cards: {} as App["cards"], player: { play: () => undefined, stop: () => undefined } as unknown as App["player"],
    save: () => undefined, draw: () => undefined, say: (card: Card) => void said.push(card), canUndo: () => false, refuse: () => undefined,
  } as unknown as App;
  const turns = {} as Turns;
  same("the party are heroes, the goblins monsters", fight.order.map((c) => c.party), [true, true, false, false]);
  const [g1, g2] = fight.order.filter((c) => !c.party);
  chooseInMenu(app, turns, { at: "menu", who: g1.id, pick: 0 });
  same("the first goblin down: its card", [said.length, said[0]?.panel?.note], [1, "is down"]);
  said.length = 0;
  chooseInMenu(app, turns, { at: "menu", who: g2.id, pick: 0 });
  same("the last goblin down: its card, and no victory by itself", said.map((c) => c.show ?? c.banner?.word ?? c.panel?.note), ["is down"]);
  same("the game master is asked: Declare victory?", app.stack, [{ at: "confirm", what: "win" }]);
  const situation = { leads: false, keep: false, asking: true, started: true };
  same("Start on the \"is down\" card only puts it away: the question needs its own press", onCard("start", situation), "away");
  same("so does Start held", onCard("hold", situation), "away");
  same("with no question waiting, Start on news passes the turn", onCard("start", { ...situation, asking: false }), "through");
  same("both are down", [g1.down, g2.down], [true, true]);
  said.length = 0;
  confirmNow(app, turns, "win");
  same("Declare victory: the victory", said.map((c) => c.show ?? c.banner?.word), ["victory", "Victory!"]);
  said.length = 0;
  confirmNow(app, turns, "lose");
  same("Declare defeat: the broken sword, then the word in red, with the quiet sound", said.map((c) => [c.show ?? c.banner?.word, c.sound, c.banner?.color]), [["defeat", "ends", undefined], ["Defeat", undefined, "#FF5050FF"]]);
}


// A control on the cards never puts the victory away: on a card in front of it, those cards go and the victory stays;
// on the victory itself, only the card showing goes.
{
  const shown: string[] = [];
  const queue = createCardQueue((card) => void shown.push(card.show ?? card.banner?.word ?? card.panel?.note ?? "?"), () => undefined);
  queue.say({ panel: { icon: "skull", title: "Goblin 1", color: "#FFFFFFFF", note: "is down" }, ms: 2600 });
  for (const card of victoryCards(true)) queue.say(card);
  queue.clear(false);
  same("Back on the card in front: the victory comes", queue.top()?.show, "victory");
  queue.clear(false);
  same("Back on the chest: the word Victory! still comes", queue.top()?.banner?.word, "Victory!");
  queue.clear(false);
  same("and then the cards are gone", [queue.top(), shown], [undefined, ["is down", "victory", "Victory!"]]);
  queue.close();
}

done("The victory's cards hold.");
