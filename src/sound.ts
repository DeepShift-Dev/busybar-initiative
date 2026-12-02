// The app's sounds, made by tools/make_sounds.py, which also writes how long each one lasts.
import { device } from "@shared/device";
import { SOUND_MS, type Sound } from "./sound-lengths.ts";

export type { Sound };

/** A sound this close to its end is left to end: a stop that arrives after it has ended is refused. */
const NEARLY_OVER_MS = 80;

export interface Player {
  play(sound: Sound): void;
  /** Stops the sound, if one is still playing. */
  stop(): void;
}

export function createPlayer(app: string, enabled: () => boolean, report: (err: unknown) => void): Player {
  /** When the sound that plays now ends, in ms since 1970. */
  let until = 0;
  return {
    play(sound: Sound): void {
      if (!enabled()) return;
      until = Date.now() + SOUND_MS[sound];
      void device.AudioPlay({ application_name: app, path: `sounds/${sound}.snd` }).catch(report);
    },
    stop(): void {
      // The BUSY Bar refuses a stop when no sound plays: ask only while one does.
      if (Date.now() >= until - NEARLY_OVER_MS) return;
      until = 0;
      // Called only on the way out: a stop that comes just too late is of no consequence, so it is not reported.
      void device.AudioStop().catch(() => undefined);
    },
  };
}
