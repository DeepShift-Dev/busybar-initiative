// Checks the screen helper (src/screen.ts) without a BUSY Bar, with a stand-in for the bar that can refuse requests.
// Firmware 1.5.1 answers 409 to a clear or a draw while a BUSY or custom timer runs; this test is the proof that a
// refused clear (or draw) never stops the app, leaves nothing stuck, heals once the bar takes requests again, and
// that the expected 409 is never logged as an error. Run with a Node that runs TypeScript as it is (24 or later):
//
//     node tools/test_screen.ts
import type { DisplayClearParams, DisplayDrawParams } from "@busy-app/busy-lib";
import { MAX_ELEMENTS, OFF_X, busyRefusal, createScreen, type DisplayClient, type Element } from "../src/screen.ts";
import { done, same } from "./check.ts";


const RETRY = 30;
const settle = (ms = 5): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** A bar that keeps what is drawn, logs every request in short, and refuses what it is told to. */
function fakeBar() {
  const drawn = new Map<string, string>();
  const log: string[] = [];
  const bar = { drawn, log, refuseClear: false, refuseDraw: false, onClear: (): void => undefined };
  const refusal = (): Error => new Error("409: display is busy");
  const client: DisplayClient = {
    async DisplayDraw(params: DisplayDrawParams): Promise<void> {
      await settle(1);
      const ids = (params.elements ?? []).map((e) => e.id);
      log.push(`draw ${ids.join(",")}${params.led_notification_color === undefined ? "" : " led"}`);
      if (bar.refuseDraw) throw refusal();
      for (const e of params.elements ?? []) drawn.set(e.id, JSON.stringify(e));
    },
    async DisplayClear(params: DisplayClearParams = {}): Promise<void> {
      await settle(1);
      bar.onClear();
      const ids = params.element_ids;
      log.push(ids === undefined ? "clear all" : `clear ${ids.join(",")}`);
      if (bar.refuseClear) throw refusal();
      if (ids === undefined) drawn.clear();
      else for (const id of ids) drawn.delete(id);
    },
  };
  return { bar, client };
}

const text = (id: string, words: string): Element =>
  ({ id, type: "text", text: words, x: 0, y: 0, font: "small", color: "#FFFFFFFF", display: "front" }) as Element;
const ids = (drawn: Map<string, string>): string[] => [...drawn.keys()].sort();

async function main(): Promise<void> {
  {
    const { bar, client } = fakeBar();
    const reports: unknown[] = [];
    const screen = createScreen("test", client, (err) => reports.push(err), RETRY);
    screen.show([text("a", "one"), text("b", "two")]);
    await settle(20);
    screen.show([text("a", "one"), text("c", "three")]);
    await settle(20);
    same("one draw swaps the screen: what went (moved off) with what changed, then the clear", bar.log, ["draw a,b", "draw b,c", "clear b"]);
    same("the bar shows the frame", ids(bar.drawn), ["a", "c"]);
    screen.reset();
    screen.show([text("a", "one")]);
    await settle(20);
    same("a reset sends the frame whole, with nothing cleared first", bar.log.slice(3), ["draw c,a", "clear c"]);
    same("nothing reported", reports.length, 0);
  }

  {
    // A BUSY timer starts: the bar refuses every clear.
    const { bar, client } = fakeBar();
    const reports: unknown[] = [];
    const screen = createScreen("test", client, (err) => reports.push(err), RETRY);
    screen.show([text("a", "card"), text("b", "list")]);
    await settle(20);
    bar.refuseClear = true;
    screen.reset();
    screen.show([text("b", "list 2")]);
    await settle(10);
    same("the frame is drawn whole before the refused clear", bar.log.slice(1), ["draw a,b", "clear a"]);
    same("the new frame is on the bar", bar.drawn.get("b")?.includes("list 2"), true);
    same("reported once", reports.length, 1);
    screen.show([text("b", "list 3")]);
    await settle(10);
    same("the app carries on: each frame tries the clear and goes out whole", bar.log.slice(3), ["clear all", "draw b"]);
    same("still reported once", reports.length, 1);
    await settle(RETRY + 20);
    same("tries again by itself", bar.log.slice(5, 7), ["clear all", "draw b"]);
    // The timer ends: the bar takes clears again.
    bar.refuseClear = false;
    await settle(RETRY + 20);
    same("heals: the stale element is gone", ids(bar.drawn), ["b"]);
    same("and shows the newest frame", bar.drawn.get("b")?.includes("list 3"), true);
    const count = bar.log.length;
    await settle(RETRY * 3);
    same("no more retries once healed", bar.log.length, count);
    screen.show([text("b", "list 4")]);
    await settle(10);
    same("back to sending only what changed", bar.log.slice(count), ["draw b"]);
    same("reported once in all", reports.length, 1);
  }

  {
    // Taking away elements a frame no longer has is refused.
    const { bar, client } = fakeBar();
    const reports: unknown[] = [];
    const screen = createScreen("test", client, (err) => reports.push(err), RETRY);
    screen.show([text("a", "x"), text("b", "y")]);
    await settle(20);
    bar.refuseClear = true;
    screen.show([text("a", "x")]);
    await settle(10);
    same("a refused removal is reported", reports.length, 1);
    bar.refuseClear = false;
    screen.show([text("a", "x2")]);
    await settle(20);
    same("the next frame starts clean", bar.log.slice(1), ["draw b", "clear b", "clear all", "draw a"]);
    same("nothing stale stays", ids(bar.drawn), ["a"]);
  }

  {
    // A refused draw.
    const { bar, client } = fakeBar();
    const reports: unknown[] = [];
    const screen = createScreen("test", client, (err) => reports.push(err), RETRY);
    bar.refuseDraw = true;
    screen.show([text("a", "x")], "#FF0000FF");
    await settle(10);
    same("a refused draw is reported", reports.length, 1);
    bar.refuseDraw = false;
    await settle(RETRY + 20);
    same("sent again by itself, clean", bar.log.slice(1), ["clear all", "draw a"]);
    same("and on the bar", ids(bar.drawn), ["a"]);
  }

  {
    // Firmware 1.3.1 clears the app's elements on a short Back: a request on its way can then be refused.
    const { bar, client } = fakeBar();
    const reports: unknown[] = [];
    const screen = createScreen("test", client, (err) => reports.push(err), RETRY);
    screen.show([text("a", "x"), text("b", "y")]);
    await settle(20);
    bar.refuseClear = true;
    bar.onClear = (): void => {
      bar.onClear = (): void => undefined;
      screen.reset();
    };
    screen.show([text("a", "x")]);
    await settle(10);
    bar.refuseClear = false;
    screen.show([text("a", "back")]);
    await settle(20);
    same("a request a reset overtook is not reported", reports.length, 0);
    same("and the next frame starts clean", bar.log.slice(-2), ["clear all", "draw a"]);
  }


  {
    // The swap: what goes away is moved off in the same request as the new frame, never cleared before it.
    const { bar, client } = fakeBar();
    const requests: { kind: string; elements: Element[]; led?: string }[] = [];
    const watched: DisplayClient = {
      async DisplayDraw(params) {
        requests.push({ kind: "draw", elements: params.elements ?? [], led: params.led_notification_color });
        await client.DisplayDraw(params);
      },
      async DisplayClear(params) {
        requests.push({ kind: "clear", elements: [] });
        await client.DisplayClear(params);
      },
    };
    const screen = createScreen("test", watched, () => undefined, RETRY);
    const many = (prefix: string, n: number): Element[] => Array.from({ length: n }, (_, i) => text(`${prefix}${i}`, "w"));
    screen.show(many("old", 25));
    await settle(30);
    requests.length = 0;
    screen.show(many("new", 10), "#00FF00FF");
    await settle(30);
    same("no clear before the first draw", requests[0].kind, "draw");
    same("at most MAX_ELEMENTS a request", requests.filter((r) => r.kind === "draw").every((r) => r.elements.length <= MAX_ELEMENTS), true);
    const draws = requests.filter((r) => r.kind === "draw").flatMap((r) => r.elements);
    same("every old element moved off", draws.filter((e) => e.id.startsWith("old")).map((e) => (e as { x: number }).x), Array(25).fill(OFF_X));
    same("old ones go first", requests[0].elements.every((e) => e.id.startsWith("old")), true);
    same("the blink rides on the first draw only", requests.filter((r) => r.led !== undefined).length === 1 && requests[0].led !== undefined, true);
    same("the clear comes last", requests[requests.length - 1].kind, "clear");
    same("then only the new frame is there", ids(bar.drawn), many("new", 10).map((e) => e.id).sort());
  }

  {
    // Firmware 1.5.1 under a timer: the 409 is retried until the bar takes the frame, and never reported.
    const reports: unknown[] = [];
    let busy = true;
    const drawn: string[] = [];
    const client: DisplayClient = {
      async DisplayDraw(params) {
        await settle(1);
        if (busy) throw Object.assign(new Error("display is busy"), { status: 409 });
        drawn.push((params.elements ?? []).map((e) => e.id).join(","));
      },
      async DisplayClear() {
        await settle(1);
        if (busy) throw Object.assign(new Error("display is busy"), { status: 409 });
      },
    };
    const screen = createScreen("test", client, (err) => reports.push(err), RETRY);
    screen.show([text("a", "x")]);
    await settle(RETRY + 20);
    same("a 409 is not reported", reports.length, 0);
    busy = false;
    await settle(RETRY + 20);
    same("the frame goes out once the timer ends", drawn.includes("a"), true);
    same("409 is the busy refusal; others are not", [busyRefusal({ status: 409 }), busyRefusal(new Error("409")), busyRefusal({ status: 500 })], [true, false, false]);
    screen.close();
  }

  {
    // Leaving while refused: no retry after close.
    const { bar, client } = fakeBar();
    const screen = createScreen("test", client, () => undefined, RETRY);
    bar.refuseClear = true;
    screen.reset();
    screen.show([text("a", "x")]);
    await settle(10);
    screen.close();
    const count = bar.log.length;
    await settle(RETRY * 3);
    same("nothing is sent after close", bar.log.length, count);
  }

  done("The screen helper survives every refusal.");
}

void main();
