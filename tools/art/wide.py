"""The animations as large as the display (72x16): slashes, banners, the treasure chest, the broken sword, and the WIDE table."""

import math
import random

from .canvas import SCREEN, Frame


# ---------------------------------------------------------------- as large as the display
#
# A turn change is a slash: a leaning band of light that crosses the whole display in under half a second, from the
# left in blue for a hero, from the right in red for a monster. A new round and the start of a fight are two such
# bands that cross in the middle, and marks at both ends that stay while the words are read.


def band(frame, lead, letters, mirror=False):
    """A leaning band whose front is at x = lead: its first pixels the brightest, then two more shades, then sparks."""
    width, height = frame.width, frame.height
    bright, mid, dark = letters
    for y in range(height):
        for x in range(width):
            col = width - 1 - x if mirror else x
            behind = lead - (col + y // 2)
            if 0 <= behind < 3:
                frame.dot(x, y, bright)
            elif 3 <= behind < 8:
                frame.dot(x, y, mid)
            elif 8 <= behind < 12 and (x + y) % 2 == 0:
                frame.dot(x, y, dark)
            elif 12 <= behind < 22 and (x * 7 + y * 3) % 11 == 0:
                frame.dot(x, y, dark)


def slash(letters, mirror):
    def draw():
        frames = []
        for t in range(11):
            f = Frame(*SCREEN)
            band(f, -2 + t * 11, letters, mirror)
            frames.append(f)
        frames.append(Frame(*SCREEN))
        return frames
    return draw


BARS = ["KKKKKKKKKK", "kkkkkkkkkk"]
BLADES = """
W.......W
.W.....W.
..W...W..
...W.W...
....W....
...W.W...
.KW...WK.
..K...K..
.k.....k.
"""


def banner(letters, ends):
    """Two bands cross; what is at the ends stays for a second and a half, with a glint now and then."""
    def draw():
        frames = []
        for t in range(38):
            f = Frame(*SCREEN)
            if ends == "bars":
                f.rows(BARS, 2, 7).rows(BARS, 60, 7)
                if 14 <= t < 34:
                    x = (t - 14) // 2
                    f.dot(2 + x, 7, "L").dot(69 - x, 7, "L")
            else:
                f.rows(BLADES, 2, 3).rows(BLADES, 61, 3)
                if 14 <= t < 20:
                    f.dot(6, 7, "L").dot(65, 7, "L").dot(5, 6, "Y").dot(7, 6, "Y").dot(64, 6, "Y").dot(66, 6, "Y")
            if t < 12:
                band(f, -2 + t * 10, letters, False)
                band(f, -2 + t * 10, letters, True)
            frames.append(f)
        return frames
    return draw


# A victory is a treasure chest in the middle of the display, with nothing else on it: it shakes, its lid bursts
# open in a flash of gold light, and coins fly out to both sides, bounce, and spill across the floor, glinting, until
# all of it fades and the display is dark. The app shows the word Victory! by itself afterwards (text and an
# animation as large as the display in one frame are unreliable on the bar).

CHEST_X, FLOOR = 28, 15  # the chest's left edge (16 wide, centred), and the row coins come to rest on
CHEST_SHUT = """
..oooooooooooo..
.oOOOOOOOOOOOOo.
oOOkOOOOOOOOkOOo
oOOkOOOOOOOOkOOo
okkkkkkYYkkkkkko
oOOkOOOYYOOOkOOo
oOOkOOOOOOOOkOOo
oOOkOOOOOOOOkOOo
oOOkOOOOOOOOkOOo
okkkkkkkkkkkkkko
"""
# Open: the lid stands up behind (rows 3 to 6), and the gold inside shows above the front rim.
CHEST_OPEN = """
.oooooooooooooo.
oOOkOOOOOOOOkOOo
oOOkOOOOOOOOkOOo
okkkkkkkkkkkkkko
.o............o.
.oYLYKYLYKYLYKo.
oYKYLYKYYKYLKYKo
okkkkkkYYkkkkkko
oOOkOOOYYOOOkOOo
oOOkOOOOOOOOkOOo
oOOkOOOOOOOOkOOo
oOOkOOOOOOOOkOOo
okkkkkkkkkkkkkko
"""
OPEN_AT = 14  # the frame the lid bursts open
FADE_AT = 52  # from here everything darkens
CHEST_FRAMES = 68  # 2.72 s; the last frames are empty, so the display is dark when the animation ends
COINS = 26


def chest():
    """The victory: the chest shakes, bursts open, and coins spill across the display, over 2.7 seconds."""
    rnd = random.Random(7)
    coins = []
    for i in range(COINS):
        side = -1 if i % 2 == 0 else 1
        coins.append({
            "born": OPEN_AT + i * 26 // COINS,
            "x": CHEST_X + 7.5 + rnd.uniform(-3, 3),
            "y": 9.0,
            "vx": side * rnd.uniform(0.5, 2.3),
            "vy": -rnd.uniform(1.1, 2.0),
            "spin": rnd.randrange(4),
        })
    frames = []
    for t in range(CHEST_FRAMES):
        f = Frame(*SCREEN)
        if t >= FADE_AT + 12:
            frames.append(f)
            continue
        dim = t >= FADE_AT
        # The chest: still, then shaking, then open.
        if t < OPEN_AT:
            shake = 0 if t < 5 else (1 if t % 2 else -1)
            f.rows(CHEST_SHUT if not dim else CHEST_SHUT.replace("O", "o").replace("K", "k"), CHEST_X + shake, 6)
        else:
            picture = CHEST_OPEN
            if dim:
                picture = picture.replace("O", "o").replace("L", "k").replace("Y", "k").replace("K", "k")
            f.rows(picture, CHEST_X, 3)
        # The flash: rays of gold light from the open chest, for a moment.
        if OPEN_AT <= t < OPEN_AT + 8:
            age = t - OPEN_AT
            letter = "W" if age < 2 else "L" if age < 5 else "Y"
            cx = CHEST_X + 7
            for k in range(1, 4 + age // 2):
                for dx, dy in ((0, -1), (-1, -1), (1, -1), (-2, -1), (2, -1)):
                    if k % 2 == 0 or dx in (-1, 0, 1):
                        f.dot(cx + dx * k + (1 if dx >= 0 else 0), 9 + dy * k, letter)
        # The coins: each flies on its arc, bounces once or twice, and lies on the floor glinting.
        for c in coins:
            age = t - c["born"]
            if age < 0:
                continue
            x, y, vx, vy = c["x"], c["y"], c["vx"], c["vy"]
            for _ in range(age):
                x += vx
                vy += 0.22
                y += vy
                if y >= FLOOR:
                    y = FLOOR
                    vy = -vy * 0.4 if abs(vy) > 0.7 else 0.0
                    vx *= 0.55
            px, py = round(x), round(y)
            if dim:
                f.dot(px, py, "k").dot(px + 1, py, "k")
                continue
            resting = py >= FLOOR and vy == 0.0
            turn = (age + c["spin"]) % 4
            if resting or turn in (0, 2):
                f.dot(px, py, "Y").dot(px + 1, py, "K")
                if py - 1 >= 0 and not resting:
                    f.dot(px, py - 1, "L").dot(px + 1, py - 1, "Y")
            else:
                f.dot(px, py, "L").dot(px, py - 1, "Y")
            if resting and (t + c["spin"] * 5) % 17 == 0:
                f.dot(px, py - 1, "W")
        frames.append(f)
    return frames


# A defeat is a sword planted in the middle of the display that cracks and breaks: its top half topples to the ground
# while red embers drift down over everything, slowly, then all of it fades. The app shows the word Defeat in red by
# itself afterwards. Calm enough for the table: no flashing, one crack of light.

SWORD_X = 35  # the blade's left column (two wide)
DEFEAT_FRAMES = 50  # 2 s; the last frames are empty
CRACK_AT, FALL_AT, LAND_AT, DEFEAT_FADE = 12, 16, 30, 40


def sword_pixels():
    """The sword standing, point down on the ground: (x, y, letter)."""
    px = [(SWORD_X, 1, "Y"), (SWORD_X + 1, 1, "Y")]
    px += [(SWORD_X, y, "o") for y in (2, 3)] + [(SWORD_X + 1, y, "O") for y in (2, 3)]
    px += [(x, 4, "K") for x in range(SWORD_X - 3, SWORD_X + 5)]
    for y in range(5, 14):
        px += [(SWORD_X, y, "W"), (SWORD_X + 1, y, "S")]
    px += [(SWORD_X, 14, "S"), (SWORD_X + 1, 14, "s")]
    return px


def defeat():
    """The defeat: the sword cracks, its top half falls, and red embers drift down; then all fades."""
    rnd = random.Random(5)
    embers = [(rnd.uniform(0, 71), rnd.uniform(-20, 4), rnd.uniform(0.18, 0.4), rnd.random() * 6.28) for _ in range(30)]
    sword = sword_pixels()
    top = [p for p in sword if p[1] <= 8]
    bottom = [p for p in sword if p[1] > 8]
    frames = []
    for t in range(DEFEAT_FRAMES):
        f = Frame(*SCREEN)
        if t >= DEFEAT_FADE + 6:
            frames.append(f)
            continue
        fade = t >= DEFEAT_FADE
        dark = {"W": "s", "S": "V", "s": "V", "Y": "k", "K": "k", "O": "o", "o": "o"}
        # The embers: red sparks that drift down and sway, glowing and dimming.
        for i, (x0, y0, vy, phase) in enumerate(embers):
            y = y0 + vy * t
            x = x0 + 1.2 * math.sin(phase + t / 6)
            if 0 <= y < 16:
                glow = (t + i * 3) % 10
                letter = "r" if fade else ("E" if glow < 3 else "R" if glow < 7 else "r")
                f.dot(round(x), round(y), letter)
        # The ground the sword stands in.
        for x in range(SWORD_X - 6, SWORD_X + 8):
            glow = t >= FALL_AT and not fade and (x + t // 3) % 4 == 0
            f.dot(x, 15, "r" if glow else "o" if (x + t // 8) % 3 else "O")
        for x, y, letter in bottom:
            f.dot(x, y, dark[letter] if fade else letter)
        if t < FALL_AT:
            for x, y, letter in top:
                f.dot(x, y, letter)
            if CRACK_AT <= t < FALL_AT:
                f.dot(SWORD_X, 8, "W").dot(SWORD_X + 1, 8, "L").dot(SWORD_X + 2, 7, "L").dot(SWORD_X - 1, 9, "L")
        else:
            # The top half turns about its broken end and drops to the ground, to the left.
            k = min(1.0, (t - FALL_AT) / (LAND_AT - FALL_AT))
            angle = -math.pi / 2 * (k * k)
            px, py = SWORD_X, 8 + 6 * (k * k)
            for x, y, letter in top:
                dx, dy = x - px, y - 8
                rx = px + dx * math.cos(angle) - dy * math.sin(angle)
                ry = py + dx * math.sin(angle) + dy * math.cos(angle)
                if round(ry + 1e-6) <= 14:
                    f.dot(round(rx + 1e-6), round(ry + 1e-6), dark[letter] if fade else letter)
        frames.append(f)
    return frames


WIDE = {
    "turn_hero": slash(("W", "C", "B"), False),
    "turn_foe": slash(("L", "y", "R"), True),
    "round": banner(("L", "K", "k"), "bars"),
    "clash": banner(("W", "w", "S"), "blades"),
    "victory": chest,
    "defeat": defeat,
}
