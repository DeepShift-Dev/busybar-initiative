// The app's one way to the displays. It keeps a single request in flight, sends only the elements that changed,
// and takes away the ones a new frame no longer has: one draw swaps the screen (the new elements, and the old ones
// moved off the display), then a clear removes the old ones out of sight. Old and new frames never mix.
//
// A request the bar refuses never stops the app. Firmware 1.5.1 answers 409 to a clear while a BUSY or custom timer
// runs: the helper then draws the whole frame anyway, and tries again a few seconds later until the bar takes it, so
// the displays come back clean once the timer ends. Tested without a bar in tools/test_screen.ts.
import type { DisplayClearParams, DisplayDrawParams } from "@busy-app/busy-lib";
import { createTimer } from "./timer.ts";

export type Element = NonNullable<DisplayDrawParams["elements"]>[number];

/** The two calls the helper makes (shared/device.ts in the app; a stand-in in the test). */
export interface DisplayClient {
  DisplayDraw(params: DisplayDrawParams): Promise<void>;
  DisplayClear(params?: DisplayClearParams): Promise<void>;
}

export interface Screen {
  /**
   * Shows this frame. Frames asked for while one is being sent are skipped, except the newest.
   * With `led`, the status lights blink in that color (#RRGGBBAA) as the frame goes out.
   */
  show(frame: Element[], led?: string): void;
  /**
   * The displays may have lost the app's elements (firmware 1.3.1 clears them on a short Back): the next frame is sent
   * whole, and the elements of the frame before that it no longer has are moved off and cleared as usual. Nothing is
   * cleared first, so the display never goes blank.
   */
  reset(): void;
  /** Stops sending. */
  close(): void;
}

/** True for the refusal firmware 1.5.1 gives while a timer runs (HTTP 409): expected, so never logged as an error. */
export function busyRefusal(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { status?: unknown }).status === 409;
}

/** How long after a refused request the latest frame is sent again. */
export const RETRY_MS = 5000;
/** Where an element that is going away is moved, in the same request as the new frame, before it is cleared. */
export const OFF_X = -1000;
/** The most elements in one draw request: big requests run a small app out of memory. */
export const MAX_ELEMENTS = 20;

export function createScreen(
  app: string,
  client: DisplayClient,
  report: (err: unknown) => void,
  retryMs: number = RETRY_MS,
): Screen {
  /** What the displays show, as far as the app knows: element id to the JSON last sent. */
  let shown = new Map<string, string>();
  let wanted: Element[] | null = null;
  /** The newest frame asked for, sent again after a refusal. */
  let last: Element[] | null = null;
  let busy = false;
  let closed = false;
  let clearFirst = false;
  /** Set by a reset: send every element of the next frame, changed or not. */
  let resend = false;
  let blink: string | undefined;
  /** Counts resets: a request that fails after a reset overtook it is expected (1.3.1 clears on a short Back). */
  let resets = 0;
  /** True from a refusal until a frame goes out whole: only the first refusal of a run is reported. */
  let refusing = false;
  const retry = createTimer();

  async function send(frame: Element[], before: number): Promise<void> {
    if (clearFirst) {
      shown = new Map();
      // A refused clear throws past this point only through the draw below: the frame is drawn whole either way.
      await client.DisplayClear({ application_name: app }).then(
        () => {
          clearFirst = false;
        },
        (err: unknown) => refused(err, before),
      );
    }
    const next = new Map<string, string>();
    const changed: Element[] = [];
    for (const element of frame) {
      const json = JSON.stringify(element);
      next.set(element.id, json);
      if (resend || shown.get(element.id) !== json) changed.push(element);
    }
    // A refused draw below starts the next frame with a clear, which sends it whole too.
    resend = false;
    const gone: string[] = [];
    const away: Element[] = [];
    shown.forEach((json, id) => {
      if (next.has(id)) return;
      gone.push(id);
      // The bar cannot take an element away inside a draw, but it applies a whole draw at once: the element, as last
      // drawn, moved off the display in the same request as the new frame, so old and new never show together.
      away.push({ ...(JSON.parse(json) as Element), x: OFF_X });
    });
    // What went away first, then what changed, at most MAX_ELEMENTS a request: the old screen goes at once.
    const elements = [...away, ...changed];
    const led = blink;
    blink = undefined;
    // The blink rides on a draw: send one even when no element changed.
    if (led !== undefined && elements.length === 0 && frame.length > 0) elements.push(frame[0]);
    for (let at = 0; at < elements.length; at += MAX_ELEMENTS) {
      const part = elements.slice(at, at + MAX_ELEMENTS);
      if (at === 0 && led !== undefined) {
        await client.DisplayDraw({ application_name: app, priority: 50, led_notification_color: led, elements: part });
      } else {
        await client.DisplayDraw({ application_name: app, priority: 50, elements: part });
      }
    }
    shown = next;
    if (gone.length > 0) {
      // They are off the display already, so the clear shows nothing. Elements the bar would not take away stay
      // there, out of sight: the next frame starts with a clear.
      await client.DisplayClear({ application_name: app, element_ids: gone }).catch((err: unknown) => refused(err, before));
    }
    if (!clearFirst) {
      refusing = false;
      retry.cancel();
    }
  }

  /**
   * A request the bar refused: start clean, and send the latest frame again in a while. One that a reset overtook
   * (sent before the reset, refused after it) is not reported: the reset's own frame is sent whole.
   */
  function refused(err: unknown, before: number): void {
    clearFirst = true;
    if (resets !== before) return;
    // A 409 is expected (firmware 1.5.1 refuses while a BUSY or custom timer runs): it is retried, not reported.
    if (!refusing && !busyRefusal(err)) report(err);
    refusing = true;
    retry.start(retryMs, () => {
      if (!closed && wanted === null && last !== null) {
        wanted = last;
        void pump();
      }
    });
  }

  async function pump(): Promise<void> {
    if (busy) return;
    busy = true;
    while (wanted !== null && !closed) {
      const frame = wanted;
      wanted = null;
      const before = resets;
      try {
        await send(frame, before);
      } catch (err) {
        // A draw refused: the displays are in an unknown state now, so the next frame starts clean.
        refused(err, before);
      }
    }
    busy = false;
  }

  return {
    show(frame: Element[], led?: string): void {
      if (led !== undefined) blink = led;
      wanted = frame;
      last = frame;
      void pump();
    },
    reset(): void {
      resets += 1;
      resend = true;
    },
    close(): void {
      closed = true;
      retry.cancel();
    },
  };
}
