// The turns that Back (or Start held) can take back in a fight, the last one last. They are saved with the fight (store.ts), so
// that a fight left and opened again can still take its last turns back.
import { takeBack, type Combatant, type Fight, type Step } from "./fight.ts";

/** How many turns can be taken back. */
export const UNDO_STEPS = 10;

export interface Undo {
  remember(step: Step | null): void;
  /** Takes the last turn back. "none" when there is none; "gone" when who had it has left the fight. */
  takeBack(fight: Fight): Combatant | "none" | "gone";
  clear(): void;
  /** The turns as they stand, for saving. */
  list(): readonly Step[];
}

/** `saved`: the turns kept from the last time the app was open. */
export function createUndo(saved: readonly Step[] = []): Undo {
  let steps: Step[] = saved.slice(-UNDO_STEPS);
  return {
    remember(step) {
      if (step === null) return;
      steps.push(step);
      if (steps.length > UNDO_STEPS) steps.shift();
    },
    takeBack(fight) {
      const step = steps.pop();
      if (step === undefined) return "none";
      const c = takeBack(fight, step);
      if (c !== undefined) return c;
      // Who had that turn has left the fight: the turns before it cannot be taken back in order either.
      steps = [];
      return "gone";
    },
    clear() {
      steps = [];
    },
    list: () => steps,
  };
}
