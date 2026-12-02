// Written by tools/make_sounds.py: how long each sound in src/sounds lasts, in ms. Do not edit by hand.

export const SOUND_MS = {
  hero: 260,
  foe: 290,
  round: 580,
  begin: 730,
  down: 440,
  effect: 380,
  ends: 330,
  victory: 840,
  add: 160,
  back: 310,
  nope: 220,
  edge: 90,
} as const;

export type Sound = keyof typeof SOUND_MS;
