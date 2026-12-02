// What every part of the app shares: the fight, the settings, what is open over the list, and the means to show,
// sound and save. main.ts makes the one App; setup.ts, menu.ts and turns.ts act on it.
import type { Card } from "./cards.ts";
import type { Config } from "./config.ts";
import type { Fight } from "./fight.ts";
import type { CardQueue } from "./queue.ts";
import type { Player } from "./sound.ts";
import type { Stage } from "./stages.ts";
import { listRows, type ListRow } from "./table.ts";

export interface App {
  readonly fight: Fight;
  config: Config;
  /** The screens open over the list; the last is on top. */
  stack: Stage[];
  /** The row of the list the wheel is on. In a fight, row 0 is whoever has the turn. */
  cursor: number;
  readonly cards: CardQueue;
  readonly player: Player;
  /** The fight changed: it is written now, or at the end of a burst of changes. */
  save(): void;
  /** Draws both displays; with `led`, the status lights blink in that color. */
  draw(led?: string): void;
  say(card: Card): void;
  /** True when Back (or Start held) has a turn to take back. */
  canUndo(): boolean;
  /** Says what cannot be done, and why. `buttons`: the note names a control, drawn in button blue. */
  refuse(title: string, note: string, buttons?: boolean): void;
}

/** Puts the wheel on the first row of the list that is this, or on the first row. */
export function cursorOn(app: App, is: (row: ListRow) => boolean): void {
  app.cursor = Math.max(0, listRows(app.fight).findIndex(is));
}

/** Closes whatever is open over the list and puts the wheel on whoever has the turn (or the first row). */
export function backToList(app: App): void {
  app.stack = [];
  app.cursor = 0;
}
