"""The twelve effect icons: poison, burn, stun and the rest."""

from .canvas import WIDTH, Frame, hold


# ---------------------------------------------------------------- effects
#
# Each effect has an icon of its own, shown when it is picked, put on someone, and when it wears off.


def poison():
    """A flask of something green; bubbles rise and pop."""
    flask = """
....SSSS....
....s..s....
.....ss.....
.....ss.....
....sQQs....
...sQQQQs...
..sQQQQQQs..
..sqQQQQQs..
..sqqQQQQs..
..sqqqQQQs..
...sqqqqs...
....ssss....
"""
    frames = []
    for t in range(40):
        f = Frame().rows(flask, 0, 2)
        y = 10 - (t % 20) // 3
        x = 5 + (t // 20)
        if y >= 6:
            f.dot(x, y, "W")
        elif y == 5:
            f.dot(x, y + 1, "Q")
            f.dot(x - 1, 4, "Q").dot(x + 1, 4, "Q")
        frames.append(f)
    return frames


def burn():
    """A flame that flickers."""
    a = """
.....Y......
.....YY.....
....YYY.....
....YyYY....
...YyyYY....
...YyUyYY...
..YyUUUyY...
..YyUEUyYY..
..YyUEEUyY..
..YyUEEUyY..
...YyUUyY...
....YyyY....
"""
    b = """
......Y.....
.....YY.....
.....YYY....
....YYyY....
....YYyyY...
...YYyUyY...
...YyUUUyY..
..YYyUEUyY..
..YyUEEUyY..
..YyUEEUyY..
...YyUUyY...
....YyyY....
"""
    c = """
............
....Y.......
....YY......
....YYY.....
...YYyYY....
...YyyyY....
..YyUUyYY...
..YyUEUyY...
..YyUEEUyY..
..YyUEEUyY..
...YyUUyY...
....YyyY....
"""
    return hold([(Frame().rows(a, 0, 1), 4), (Frame().rows(b, 0, 1), 4), (Frame().rows(c, 0, 1), 4)])


def stun():
    """Stars circle round a dazed head."""
    head = """
............
............
............
............
............
...HHHHHH...
..HHHHHHHH..
..H_H__H_H..
..HH_HH_HH..
..HHHHHHHH..
..HHH__HHH..
...HHHHHH...
"""
    ring = [(1, 2), (3, 1), (6, 0), (9, 1), (10, 2), (8, 3), (5, 3), (2, 3)]
    frames = []
    for t in range(32):
        f = Frame().rows(head, 0, 1)
        for k in range(3):
            x, y = ring[(t // 4 + k * 3) % len(ring)]
            f.dot(x, y + 1, "Y")
        frames.append(f)
    return frames


def slow():
    """A snail creeps along and back."""
    shell = """
...oOOo.....
..oOooOo....
.oOo..oOo...
.oO.oo.Oo...
.oOo..oOo...
..oOOOOo....
"""
    frames = []
    for t in range(48):
        dx = (t // 12) % 2
        f = Frame()
        f.rows(shell, dx, 5)
        f.rows("ZZZZZZZZZZ", dx, 11)
        f.dot(9 + dx, 10, "Z").dot(10 + dx, 9, "Z").dot(10 + dx, 8, "Z").dot(11 + dx, 7, "W")
        f.dot(9 + dx, 8, "Z").dot(9 + dx, 7, "W")
        frames.append(f)
    return frames


def sleep():
    """Z's drift up."""
    big = ["CCCCC", "...C.", "..C..", ".C...", "CCCCC"]
    small = ["CCCC", "..C.", ".C..", "CCCC"]
    frames = []
    for t in range(36):
        f = Frame()
        p = t % 36
        f.rows(big, 1, 9 - p // 6)
        f.rows(small, 7, 6 - ((p + 18) % 36) // 6)
        frames.append(f)
    return frames


def fear():
    """A pale face, wide-eyed, that trembles; a drop of sweat runs."""
    face = """
...wwwwww...
..wwwwwwww..
.wwWWwwWWww.
.ww_Www_Www.
.wwWWwwWWww.
.wwwwwwwwww.
.wwww__wwww.
.www_ww_www.
..wwwwwwww..
...wwwwww...
"""
    frames = []
    for t in range(30):
        dx = [0, 1, 0, -1][t % 4] if t % 10 < 6 else 0
        f = Frame().rows(face, dx, 2)
        f.dot(10 + dx, 3 + (t // 3) % 4, "C")
        frames.append(f)
    return frames


def blind():
    """An eye that closes, with a bar across it."""
    open_eye = """
............
...SSSSSS...
..S......S..
.S..WWWW..S.
S..WWBBWW..S
S..WWBBWW..S
.S..WWWW..S.
..S......S..
...SSSSSS...
"""
    shut = """
............
............
............
............
SSSSSSSSSSSS
.S........S.
..SSSSSSSS..
............
............
"""
    def bar(f):
        for i in range(12):
            f.dot(i, 11 - i if i > 0 else 11, "R")
        return f
    return hold([(bar(Frame().rows(open_eye, 0, 2)), 20), (bar(Frame().rows(shut, 0, 2)), 10)])


def weak():
    """A sword that droops and snaps."""
    whole = """
..........W.
.........W..
........W...
.......W....
......W.....
.....W......
..K.W.......
...K........
..k.K.......
.k..........
"""
    broken = """
............
............
............
............
......W.....
.....W......
..K.W.......
...K........
..k.K.......
.k..........
"""
    piece = Frame().rows(broken, 0, 2)
    for x in range(8, 12):
        piece.dot(x, 13, "W")
    return hold([(Frame().rows(whole, 0, 2), 18), (piece, 14)])


def bless():
    """A halo over a small light, with rays that turn."""
    frames = []
    for t in range(24):
        f = Frame()
        f.rows([".KKKKKK.", "K......K", ".KKKKKK."], 2, 1)
        f.rows([".LL.", "LWWL", "LWWL", ".LL."], 4, 7)
        if (t // 6) % 2 == 0:
            for x, y in ((5, 5), (6, 5), (2, 8), (9, 8), (5, 12), (6, 12)):
                f.dot(x, y, "Y")
        else:
            for x, y in ((3, 6), (8, 6), (3, 11), (8, 11)):
                f.dot(x, y, "Y")
        frames.append(f)
    return frames


def shield():
    """A shield, with a glint that runs across it."""
    shape = """
.SSSSSSSSSS.
.SBBBBBBBBS.
.SBBBKKBBBS.
.SBBBKKBBBS.
.SBKKKKKKBS.
.SBKKKKKKBS.
.SBBBKKBBBS.
..SBBKKBBS..
..SBBBBBBS..
...SBBBBS...
....SBBS....
.....SS.....
"""
    frames = []
    for t in range(40):
        f = Frame().rows(shape, 0, 1)
        if t < 12:
            for y in range(1, 13):
                x = t - y // 2 + 2
                if 0 <= x < WIDTH and f.cells[y][x] in ("B", "K"):
                    f.dot(x, y, "W")
        frames.append(f)
    return frames


def hidden():
    """A figure that fades to dots and back."""
    body = """
....HHHH....
....HHHH....
....HHHH....
...VVVVVV...
..VVVVVVVV..
..V.VVVV.V..
..V.VVVV.V..
....VVVV....
....V..V....
....V..V....
...VV..VV...
"""
    frames = []
    for t in range(40):
        phase = t // 10  # 0 solid, 1 half, 2 dots, 3 half
        f = Frame()
        for y, row in enumerate(body.strip("\n").split("\n")):
            for x, ch in enumerate(row):
                if ch == ".":
                    continue
                keep = phase == 0 or (phase in (1, 3) and (x + y) % 2 == 0) or (phase == 2 and (x + y) % 4 == 0)
                if keep:
                    f.dot(x, y + 2, "s" if phase else ch)
        frames.append(f)
    return frames


def haste():
    """A bolt of lightning with speed lines."""
    bolt = """
......YY....
.....YY.....
....YY......
...YYYYY....
.....YY.....
....YY......
...YY.......
..Y.........
"""
    frames = []
    for t in range(16):
        f = Frame().rows(bolt, 2, 3)
        off = t % 4
        for y in (4, 7, 10):
            for x in range(3):
                xx = (x * 2 + off) % 6 - 1
                if 0 <= xx < 3:
                    f.dot(xx, y, "C")
        if t % 8 < 2:
            f.dot(9, 3, "W")
        frames.append(f)
    return frames
