// The app's settings: the party's own names, which way the main display faces, whether monsters are kept from the
// players, whether turns come with an animation and sounds, and whether the tips show every time. They are read when
// the app starts and again every 4 seconds, so a change in the BUSY Bar's web page shows within 5 seconds.
import { loadValues } from "@shared/settings";
import type { Member } from "./fight.ts";
import { partyKey, readParty } from "./party.ts";
import { createTimer } from "./timer.ts";

/** How often the settings are read again. */
const READ_EVERY_MS = 4000;

/** Who sits in front of the main display: the players (the usual way, controls towards the game master), or the game master. */
export type Facing = "players" | "me";

export interface Config {
  /** The party named in the settings, in order. */
  readonly party: readonly Member[];
  /** The party as one text: two readings name the same party when these are equal. */
  readonly partyKey: string;
  readonly facing: Facing;
  /** True when the players' display is to say "Foe" for every monster. */
  readonly secret: boolean;
  readonly animation: boolean;
  readonly sounds: boolean;
  /** Show tips: Once (the first time the app opens) or Always (every time it opens). */
  readonly tips: "once" | "always";
}

export const DEFAULTS: Config = { party: [], partyKey: "", facing: "players", secret: false, animation: true, sounds: true, tips: "once" };

/** The settings as saved; null when the BUSY Bar did not answer. */
export async function loadConfig(): Promise<Config | null> {
  const values = await loadValues();
  if (values === null) return null;
  const party = readParty(typeof values.names === "string" ? values.names : "");
  return {
    party,
    partyKey: partyKey(party),
    facing: values.facing === "me" ? "me" : "players",
    secret: values.secret === true,
    animation: values.animation !== false,
    sounds: values.sounds !== false,
    tips: values.show_tips === "always" ? "always" : "once",
  };
}

export function sameConfig(a: Config, b: Config): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Reads the settings every few seconds and hands each reading to `take`. A reading that fails is skipped, not the
 * end of the watch. Returns the way to stop it.
 */
export function watchConfig(take: (config: Config) => void, report: (err: unknown) => void): () => void {
  const timer = createTimer();
  let stopped = false;
  const next = (): void => {
    timer.start(READ_EVERY_MS, () => {
      void loadConfig()
        .then((config) => {
          if (!stopped && config !== null) take(config);
        })
        .catch(report)
        .then(() => {
          if (!stopped) next();
        });
    });
  };
  next();
  return () => {
    stopped = true;
    timer.cancel();
  };
}
