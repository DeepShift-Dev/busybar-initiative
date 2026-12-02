#!/usr/bin/env python3
"""
Draws Initiative's animations: every .anim under src/animations.

    python3 tools/make_art.py [--sheets <folder>]
    python3 tools/make_art.py --app-icons [--icon-preview <file.png>]

Three kinds of picture, all drawn by this code, pixel by pixel, for this app:

  - an icon (12x14) for every hero role and kind of monster in src/library.ts, each with a small motion of its own;
  - icons for the app's own actions (add, begin, down, effect, delay, initiative, remove, end), and one for each
    effect (poison, burn, stun and the rest);
  - animations as large as the display (72x16), played once: over the words, the slash of a turn change and the
    banners of a new round and of a fight's beginning; alone on the display, the treasure chest of a victory.

The frames are packed with the BUSY Bar firmware's own encoder (scripts/seq2anim.py of
github.com/busy-app/busybar-firmware), so the script needs those scripts and Pillow:

    BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py

--sheets also writes enlarged pictures of the frames, to look at without a bar. --app-icons writes only the app's
two menu icons into src/appmeta (tools/art/app_icon.py); --icon-preview first puts the old and new ones, 8 times
enlarged, side by side on one sheet. A full run writes the menu icons too.

The drawing is split by kind of picture, in the package tools/art: canvas.py (the drawing tools: Frame, hold,
grid), heroes.py (the ten heroes, from one shared build in person()), monsters.py, actions.py (the app's own
actions), effects.py, wide.py (the animations as large as the display), and app_icon.py (the app's icons in
the BUSY Bar's menu). This file holds the table of icons and the packing: the encoder, and the preview sheets.

Why animation files: the firmware plays a .anim by itself, 25 frames a second, while the app only names the file.
"""

import json
import os
import sys
import tempfile
import types
from pathlib import Path

from PIL import Image

from art.actions import cross, die, flag, later, plus, sand, skull, swords
from art.app_icon import app_icons
from art.canvas import FPS, HEIGHT, WIDTH
from art.effects import blind, bless, burn, fear, haste, hidden, poison, shield, sleep, slow, stun, weak
from art.heroes import ally, archer, bard, brawler, healer, hero, knight, rogue, shaman, wizard
from art.monsters import (
    bandit, bat, cultist, dragon, ghost, goblin, monster, ogre, skeleton, slime, snake, spider, wolf, zombie,
)
from art.wide import WIDE

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / ".tools/firmware-encoder/scripts"))
OUT = APP / "src/animations"

ICONS = {
    # heroes
    "knight": knight, "archer": archer, "rogue": rogue, "wizard": wizard, "healer": healer, "bard": bard,
    "brawler": brawler, "shaman": shaman, "hero": hero, "ally": ally,
    # monsters
    "goblin": goblin, "bandit": bandit, "wolf": wolf, "skeleton": skeleton, "zombie": zombie, "spider": spider,
    "bat": bat, "snake": snake, "slime": slime, "ghost": ghost, "cultist": cultist, "ogre": ogre, "dragon": dragon,
    "monster": monster,
    # actions
    "plus": plus, "swords": swords, "skull": skull, "sand": sand, "later": later, "die": die, "cross": cross,
    "flag": flag,
    # effects: fx_ and the effect's id in src/library.ts
    "fx_po": poison, "fx_bu": burn, "fx_st": stun, "fx_sl": slow, "fx_as": sleep, "fx_af": fear,
    "fx_bl": blind, "fx_we": weak, "fx_be": bless, "fx_sh": shield, "fx_hi": hidden, "fx_ha": haste,
}

# ---------------------------------------------------------------- packing


def encoder():
    """The firmware's converter. Its command line part wants colorlog, which the converter itself does not use."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        from seq2anim import BSBAnimConverter
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")
    return BSBAnimConverter()


def save_anim(convert, name, frames):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.anim"
    with tempfile.TemporaryDirectory(prefix="initiative-art-") as tmp:
        folder = Path(tmp)
        for i, frame in enumerate(frames):
            frame.image().save(folder / f"frame_{i}.png")
        (folder / "meta.json").write_text(json.dumps({"fps": FPS, "color_mode": "argb8888", "sections": []}))
        convert.convert_dir(folder, path)
    return path.stat().st_size


def distinct(frames):
    """The frames of a loop that differ from the one before, in order."""
    out = []
    for frame in frames:
        if not out or frame.cells != out[-1].cells:
            out.append(frame)
    return out


def save_gallery(folder, drawn, scale=6, shown=4, per_row=4):
    """Every icon on one sheet: up to `shown` different frames of each, side by side."""
    names = list(drawn)
    cell_w = (shown * (WIDTH + 1) + 3) * scale
    cell_h = (HEIGHT + 2) * scale
    rows = (len(names) + per_row - 1) // per_row
    sheet = Image.new("RGBA", (per_row * cell_w, rows * cell_h), (0, 0, 0, 255))
    for i, name in enumerate(names):
        poses = distinct(drawn[name])
        picks = [poses[j * len(poses) // min(shown, len(poses))] for j in range(min(shown, len(poses)))]
        for j, frame in enumerate(picks):
            im = frame.image().resize((WIDTH * scale, HEIGHT * scale), Image.NEAREST)
            sheet.alpha_composite(im, ((i % per_row) * cell_w + j * (WIDTH + 1) * scale, (i // per_row) * cell_h))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / "gallery.png")


def write_app_icons(preview=None, scale=8):
    """Writes src/appmeta's two icons; with `preview`, first a sheet of the old (above) and new (below) on black."""
    folder = APP / "src/appmeta"
    new = app_icons()
    if preview is not None:
        old = {name: Image.open(folder / name).convert("RGBA") for name in new}
        cell = 13 * scale
        sheet = Image.new("RGBA", (2 * cell + scale, 2 * cell + scale), (0, 0, 0, 255))
        for row, pictures in enumerate((old, new)):
            for col, name in enumerate(new):
                im = pictures[name]
                sheet.alpha_composite(im.resize((im.width * scale, im.height * scale), Image.NEAREST), (col * cell + scale, row * cell + scale))
        preview.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(preview)
        print(f"  preview (old above, new below): {preview}")
    for name, im in new.items():
        im.save(folder / name)
        print(f"  src/appmeta/{name}")


def save_strip(folder, name, frames, scale=4, step=2):
    """Every `step`-th frame of an animation as large as the display, one under another, enlarged."""
    shown = frames[::step]
    width, height = shown[0].width, shown[0].height
    sheet = Image.new("RGBA", (width * scale, len(shown) * (height + 1) * scale), (40, 40, 40, 255))
    for i, frame in enumerate(shown):
        im = Image.new("RGBA", (width, height), (0, 0, 0, 255))
        im.alpha_composite(frame.image())
        sheet.paste(im.resize((width * scale, height * scale), Image.NEAREST), (0, i * (height + 1) * scale))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / f"{name}.png")


def main():
    args = sys.argv[1:]
    preview = Path(args[args.index("--icon-preview") + 1]) if "--icon-preview" in args else None
    write_app_icons(preview)
    if "--app-icons" in args:
        return
    sheets = Path(args[args.index("--sheets") + 1]) if "--sheets" in args else None
    convert = encoder()
    drawn = {}
    total = 0
    for name, draw in ICONS.items():
        frames = draw()
        for frame in frames:
            assert frame.width == WIDTH and frame.height == HEIGHT, name
        drawn[name] = frames
        total += save_anim(convert, name, frames)
    for name, draw in WIDE.items():
        frames = draw()
        total += save_anim(convert, name, frames)
        if sheets:
            save_strip(sheets, name, frames)
    if sheets:
        save_gallery(sheets, drawn)
    print(f"  {len(ICONS)} icons and {len(WIDE)} wide animations in src/animations: {total} bytes")


if __name__ == "__main__":
    main()
