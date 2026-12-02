// Where the app's animations are in its package: the .anim files drawn by tools/make_art.py.

export function animPath(name: string): string {
  return `animations/${name}.anim`;
}

/** The icon of an effect, by its id in library.ts. */
export function effectIcon(effect: string): string {
  return `fx_${effect}`;
}
