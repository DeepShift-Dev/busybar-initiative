// What a control means to the app: the wheel turned, OK, OK held, Start, Start held, Back. A button comes as "press",
// then "short" or "long" (and "repeat" while it is held), then "release". Start held and OK held have their own jobs
// in a fight (main.ts), and count as Start and OK elsewhere; Back held counts as one press, so that a press a moment
// too long is never lost. "repeat" counts for nothing.

/** `hold`: Start/Pause held. `holdOk`: OK held, which adds someone in a fight and counts as OK elsewhere. */
export type Intent = { kind: "turn"; delta: number } | { kind: "ok" } | { kind: "start" } | { kind: "hold" } | { kind: "holdOk" } | { kind: "back" };

/** The part of a BUSY Bar input event the app reads. */
export interface InputEvent {
  readonly key: "encoder" | "ok" | "start" | "back";
  readonly action: string;
  readonly delta?: number;
}

export function decode(event: InputEvent): Intent | null {
  if (event.key === "encoder") return { kind: "turn", delta: event.delta ?? 0 };
  if (event.action === "long") return event.key === "start" ? { kind: "hold" } : event.key === "ok" ? { kind: "holdOk" } : { kind: event.key };
  if (event.action !== "short") return null;
  return { kind: event.key };
}
