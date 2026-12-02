"""The ten heroes, and person(), the build they share with the monsters that walk on two legs."""

from .canvas import Frame, grid, hold


# ---------------------------------------------------------------- people
#
# Heroes, and the monsters that walk on two legs, share a build: a head five pixels wide, a body, arms at its
# sides. What tells them apart is the hat, the colors, and what they hold and do with it.

FACE = ["...H_H_H", "...HHHHH"]


def person(hat, face, top, arm, hand, belt, low, leg, foot, robe=False):
    f = Frame()
    f.rows(hat, 0, 0)
    f.rows(face, 0, 3)
    body = [f"..{arm}{top * 5}{arm}", f"..{arm}{top * 5}{arm}", f"..{hand}{top * 5}{hand}", f"...{belt * 5}"]
    if robe:
        body += [f"...{low * 5}", f"...{low * 5}", f"..{low * 7}", f"..{low * 7}", f"..{foot}{low * 5}{foot}"]
    else:
        body += [f"...{low * 5}", f"...{leg * 2}.{leg * 2}", f"...{leg * 2}.{leg * 2}", f"...{leg * 2}.{leg * 2}", f"..{foot * 3}.{foot * 3}"]
    f.rows(body, 0, 5)
    return f


def knight():
    """A sword held up, with a glint that runs along it; now and then it is raised."""
    base = person(["....R", "...SSSSS", "...SSSSS"], ["...S_S_S", "...SSwSS"], "S", "s", "S", "k", "S", "s", "S")
    base.rows(["BBB", "BKB", "BKB", "BBB", ".B."], 0, 5)
    frames = []
    for t in range(60):
        f = base.copy()
        up = 1 if 30 <= t < 42 else 0
        for y in range(2, 7):
            f.dot(10, y - up, "W")
        f.rows(["KKK", ".k."], 9, 7 - up)
        if t < 10:
            f.dot(10, 6 - t // 2, "L")
        frames.append(f)
    return frames


def archer():
    """Draws the bow, lets the arrow fly, takes another."""
    base = person(["", "...GGGGG", "..GGGGGGG"], ["..GH_H_HG", "..GHHHHHG"], "G", "g", "H", "O", "G", "o", "O")
    bow = ["O", ".O", "..O", "..O", "..O", "..O", "..O", ".O", "O"]

    def pose(string, arrow):
        f = base.copy().rows(bow, 9, 2)
        if string == "drawn":
            f.dot(9, 3, "w").dot(9, 9, "w")
            for y in range(4, 9):
                f.dot(8, y, "w")
        else:
            for y in range(3, 10):
                f.dot(9, y, "w")
        if arrow == "nocked":
            f.rows("NNN", 9 if string == "rest" else 8, 6)
        elif arrow == "flying":
            f.rows("NW", 10, 6)
        return f

    return hold([(pose("rest", "nocked"), 22), (pose("drawn", "nocked"), 14), (pose("rest", "flying"), 2),
                 (pose("rest", "none"), 12)])


def rogue():
    """Two daggers; one flicks out."""
    base = person(["", "...ppppp", "..ppppppp"], ["..pH_H_Hp", "..pRRRRRp"], "p", "p", "H", "s", "p", "s", "s")
    base.rows(["W", "W", "k"], 1, 5)

    def pose(out, glint):
        f = base.copy()
        if out:
            f.rows("kWW", 9, 7)
            if glint:
                f.dot(11, 7, "L")
        else:
            f.rows(["W", "W", "W", "k"], 9, 4)
        return f

    return hold([(pose(False, False), 26), (pose(True, True), 3), (pose(True, False), 7), (pose(False, False), 14)])


def wizard():
    """The orb of the staff swells and throws sparks."""
    base = person([".....P", "....PYP", "..PPPPPPP"], ["...H_H_H", "...WWWWW"], "P", "p", "H", "K", "P", "p", "p", robe=True)
    base.dot(5, 5, "W")
    for y in range(3, 14):
        base.dot(10, y, "O")
    frames = []
    for t in range(50):
        f = base.copy()
        f.rows([".C.", "CWC", ".C."], 9, 0)
        phase = t % 25
        if 6 <= phase < 16:
            f.rows(["CWC", "WWW", "CWC"], 9, 0)
        if 8 <= phase < 14:
            f.dot(8, 0, "L").dot(11, 3, "L")
        if 10 <= phase < 18:
            f.dot(8 - (phase - 10) // 3, 3, "C")
        frames.append(f)
    return frames


def healer():
    """A hooded healer with a green cross and a potion: healing sparkles rise from it and fade."""
    base = person(["", "...wwwww", "..wWWWWWw"], ["..wH_H_Hw", "..wHHHHHw"], "W", "w", "H", "G", "W", "w", "w", robe=True)
    base.rows([".G.", "GGG", ".G."], 4, 5)
    base.rows([".o.", "CMC", "CMC", ".C."], 9, 5)
    # Each sparkle: when it starts, where it leaves the potion, and which way it drifts.
    sparkles = [(0, 10, 0), (12, 10, 1), (24, 10, -1), (36, 10, 0)]
    frames = []
    for t in range(48):
        f = base.copy()
        if t % 12 < 6:
            f.dot(10, 6, "Q")
        for start, x, drift in sparkles:
            age = (t - start) % 48
            if age >= 16:
                continue
            y = 4 - age // 4
            sx = x + (drift if age >= 8 else 0)
            letter = "M" if age < 6 else "G" if age < 12 else "g"
            f.dot(sx, y, letter)
            if age < 10:
                f.dot(sx - 1, y, "g").dot(sx + 1, y, "g").dot(sx, y - 1, "g").dot(sx, y + 1, "g") if age % 4 < 2 else None
        frames.append(f)
    return frames


def bard():
    """Plays a lute; notes drift up on either side."""
    base = person(["......Y", "...RRRRRY", "..RRRRRRR"], FACE, "y", "y", "H", "k", "y", "r", "o")
    base.rows([".OO", "OoOO", ".OO"], 5, 7)
    base.dot(9, 6, "o").dot(10, 5, "o").dot(11, 4, "o")

    def pose(step):
        f = base.copy()
        if step in (0, 1):
            y = 2 - step
            f.dot(10, y, "C").dot(10, y - 1, "C").dot(11, y - 1, "C")
        if step in (2, 3):
            y = 5 - (step - 2) * 2
            f.dot(0, y, "M").dot(0, y - 1, "M").dot(1, y - 1, "M")
        if step % 2 == 1:
            f.dot(6, 8, "L")
        return f

    return hold([(pose(0), 8), (pose(1), 8), (pose(2), 8), (pose(3), 8)])


def brawler():
    """Throws a right, then a left."""
    base = person(["", "...ooooo", "...RRRRR"], FACE, "H", "H", "W", "R", "D", "D", "H")

    def pose(punch):
        f = base.copy()
        if punch == "right":
            f.dot(8, 7, "_").rows("HHW", 9, 6)
        if punch == "left":
            f.dot(2, 7, "_").rows("WH", 0, 6)
        return f

    return hold([(pose(None), 14), (pose("right"), 6), (pose(None), 8), (pose("left"), 6), (pose(None), 10)])


def shaman():
    """A wisp circles the top of the staff."""
    base = person(["..N.....N", "..NN...NN", "...MMMMM"], FACE, "g", "g", "H", "O", "g", "o", "o", robe=True)
    for y in range(4, 14):
        base.dot(10, y, "o")
    base.dot(10, 3, "N").dot(10, 2, "N").dot(11, 4, "R").dot(11, 5, "M")
    ring = [(9, 1), (10, 0), (11, 1), (11, 3), (9, 3)]
    frames = []
    for t in range(40):
        f = base.copy()
        x, y = ring[(t // 4) % len(ring)]
        f.dot(x, y, "M")
        px, py = ring[(t // 4 - 1) % len(ring)]
        f.dot(px, py, "g")
        frames.append(f)
    return frames


def hero():
    """Carries a banner that flies."""
    base = person(["", "...OOOOO", "...OOOOO"], FACE, "B", "b", "H", "K", "B", "b", "O")
    for y in range(1, 14):
        base.dot(9, y, "s")
    a = base.copy().rows(["KK", "KK", "K."], 10, 1)
    b = base.copy().rows(["K.", "KK", "KK"], 10, 1)
    return hold([(a, 9), (b, 9)])


def ally():
    """A hound that sits and wags its tail."""
    body = """
............
............
............
......O..O..
......OOOO..
.....OOO_OO.
.....OOOOOoo
......RRRR..
.....OOOOO..
....OOOOOO..
...OOOOOOO..
...OOOOOOO..
...OO..OOO..
...OO..OO...
"""
    a = grid(body).dot(2, 8, "o").dot(2, 9, "O").dot(3, 10, "O")
    b = grid(body).dot(1, 9, "o").dot(2, 10, "O")
    c = grid(body).dot(1, 11, "o").dot(2, 11, "O")
    return hold([(a, 5), (b, 5), (c, 5), (b, 5)])
