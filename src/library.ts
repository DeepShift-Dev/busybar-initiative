// The designed lists: who can be in a fight, and what can be put on them. Every name is a plain word, written for
// this app; every kind has an animated icon of the same id, drawn by tools/make_art.py.

export type Side = "hero" | "foe";

export interface Kind {
  /** Also the name of its icon: animations/<id>.anim. */
  readonly id: string;
  readonly name: string;
  readonly side: Side;
  /** The color of its name on the main display. */
  readonly color: string;
}

function hero(id: string, name: string, color: string): Kind {
  return { id, name, side: "hero", color };
}

function foe(id: string, name: string, color: string): Kind {
  return { id, name, side: "foe", color };
}

export const HEROES: readonly Kind[] = [
  hero("knight", "Knight", "#A8C8F0FF"),
  hero("archer", "Archer", "#50E080FF"),
  hero("rogue", "Rogue", "#B890FFFF"),
  hero("wizard", "Wizard", "#D0A0FFFF"),
  hero("healer", "Healer", "#FFFFFFFF"),
  hero("bard", "Bard", "#FFB040FF"),
  hero("brawler", "Brawler", "#FFD0A0FF"),
  hero("shaman", "Shaman", "#60F0C0FF"),
  hero("hero", "Hero", "#60B0FFFF"),
  hero("ally", "Ally", "#E09050FF"),
];

export const MONSTERS: readonly Kind[] = [
  foe("goblin", "Goblin", "#60E070FF"),
  foe("bandit", "Bandit", "#E08050FF"),
  foe("wolf", "Wolf", "#B0C0D0FF"),
  foe("skeleton", "Skeleton", "#F0E8D0FF"),
  foe("zombie", "Zombie", "#90B878FF"),
  foe("spider", "Spider", "#B080FFFF"),
  foe("bat", "Bat", "#A878F8FF"),
  foe("snake", "Snake", "#40E070FF"),
  foe("slime", "Slime", "#40E0A0FF"),
  foe("ghost", "Ghost", "#E0F0FFFF"),
  foe("cultist", "Cultist", "#FF6060FF"),
  foe("ogre", "Ogre", "#FFA020FF"),
  foe("dragon", "Dragon", "#FF5050FF"),
  foe("monster", "Monster", "#B080FFFF"),
];

/** What a hero is when nothing says otherwise, and what the main display shows for a monster that is kept hidden. */
/** A kind by its id in one list; the lists are written in this file, so a missing id is a mistake caught at start. */
function byId(list: readonly Kind[], id: string): Kind {
  const kind = list.find((each) => each.id === id);
  if (kind === undefined) throw new Error(`no kind "${id}" in library.ts`);
  return kind;
}

/** A hero with no role of their own (a party name with no role), and how a hidden monster shows. */
export const PLAIN_HERO: Kind = byId(HEROES, "hero");
export const PLAIN_FOE: Kind = byId(MONSTERS, "monster");

export function kindOf(id: string): Kind | undefined {
  for (const kind of HEROES) if (kind.id === id) return kind;
  for (const kind of MONSTERS) if (kind.id === id) return kind;
  return undefined;
}

export interface EffectKind {
  /** Kept in the saved fight, so it never changes: two letters of the effect's first name (as: asleep, af: afraid). */
  readonly id: string;
  readonly name: string;
}

export const EFFECTS: readonly EffectKind[] = [
  { id: "po", name: "Poison" },
  { id: "bu", name: "Burn" },
  { id: "st", name: "Stun" },
  { id: "sl", name: "Slow" },
  { id: "as", name: "Sleep" },
  { id: "af", name: "Fear" },
  { id: "bl", name: "Blind" },
  { id: "we", name: "Weak" },
  { id: "be", name: "Bless" },
  { id: "sh", name: "Shield" },
  { id: "hi", name: "Hidden" },
  { id: "ha", name: "Haste" },
];

export function effectOf(id: string): EffectKind {
  for (const effect of EFFECTS) if (effect.id === id) return effect;
  return EFFECTS[0];
}

export const LIMITS = {
  /** How many can be in a fight. */
  combatants: 16,
  /** How many effects one of them can carry. */
  effects: 3,
  initMin: 0,
  initMax: 60,
  /** The initiative the wheel starts from. */
  initStart: 10,
  roundsMax: 20,
  roundsStart: 3,
  /** How many monsters of a kind can be added at once. */
  countMax: 8,
  /** How many members the party named in the settings can have, and how long a name can be. */
  party: 8,
  nameLetters: 10,
} as const;
