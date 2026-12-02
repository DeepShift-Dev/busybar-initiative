// Writes the fight to storage at once when it changes, but not more often than every few seconds: a burst of
// changes (Start pressed again and again) is written once at its end. Every write rewrites the saved file in flash.
import { createTimer } from "./timer.ts";

const WRITE_EVERY_MS = 2000;

export interface Saver {
  /** The fight changed: write it now, or at the end of the burst. */
  save(): void;
  /** Writes what is still waiting; for leaving the app. */
  flush(): void;
}

export function createSaver(write: () => void, report: (err: unknown) => void): Saver {
  const timer = createTimer();
  /** When the fight was last written, in ms since 1970. */
  let written = 0;
  const writeNow = (): void => {
    timer.cancel();
    written = Date.now();
    try {
      write();
    } catch (err) {
      report(err);
    }
  };
  return {
    save(): void {
      const wait = written + WRITE_EVERY_MS - Date.now();
      if (wait <= 0) writeNow();
      else if (!timer.pending) timer.start(wait, writeNow);
    },
    flush(): void {
      if (timer.pending) writeNow();
    },
  };
}
