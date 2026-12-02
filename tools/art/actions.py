"""Icons for the app's own actions: add, begin, down, effect, delay, initiative, remove, end."""

from .canvas import WIDTH, Frame, grid, hold


# ---------------------------------------------------------------- the app's own actions


def plus():
    """Add someone: a plus that pulses."""
    shape = ["...GG", "...GG", "...GG", "GGGGGGGG", "GGGGGGGG", "...GG", "...GG", "...GG"]
    a = Frame().rows(shape, 2, 3)
    b = Frame().rows([row.replace("G", "M") for row in shape], 2, 3)
    b.dot(1, 2, "L").dot(10, 2, "L").dot(1, 11, "L").dot(10, 11, "L")
    return hold([(a, 18), (b, 7)])


def swords():
    """Begin the fight: crossed swords, with a spark where they meet."""
    shape = """
............
W..........W
.W........W.
..W......W..
...W....W...
....W..W....
.....WW.....
.....WW.....
....W..W....
.K.W....W.K.
..K......K..
.k.K....K.k.
k..........k
"""
    a = grid(shape)
    b = grid(shape).rows([".L.", "LLL", ".L."], 4, 5).dot(7, 6, "L")
    c = grid(shape).dot(5, 4, "Y").dot(6, 4, "Y").dot(3, 6, "Y").dot(8, 6, "Y").dot(5, 9, "Y").dot(6, 9, "Y")
    return hold([(a, 18), (b, 3), (c, 3)])


def skull():
    """Down: a skull whose jaw drops."""
    top = """
............
............
...NNNNNN...
..NNNNNNNN..
..NNNNNNNN..
..N__NN__N..
..N__NN__N..
..NNN__NNN..
...NNNNNN...
"""
    jaw = ["N_N_N_", "NNNNNN"]
    a = grid(top).rows(jaw, 3, 9)
    b = grid(top).rows(jaw, 3, 10)
    return hold([(a, 16), (b, 8)])


def sand():
    """An effect that lasts: an hourglass in which a grain falls."""
    glass = """
............
.SSSSSSSSSS.
..s......s..
..sYYYYYYs..
...sYYYYs...
....sYYs....
.....ss.....
....s..s....
...s....s...
..s..YY..s..
..sYYYYYYs..
.SSSSSSSSSS.
"""
    frames = []
    for t in range(24):
        f = grid(glass)
        f.dot(5 + (t // 6) % 2, 7 + (t // 2) % 3, "Y")
        frames.append(f)
    return frames


def later():
    """Delay: an arrow that drops to a later place."""
    shape = ["..BBBBB", ".B.....B", ".......B", ".......B", ".......B", "....B..B..B", ".....B.B.B", "......BBB", ".......B"]
    return hold([(Frame().rows(shape, 0, 2), 12), (Frame().rows(shape, 0, 3), 12)])


def die():
    """Initiative: a many-sided die with a glint."""
    shape = """
............
.....KK.....
...KKkkKK...
.KKkk..kkKK.
.K.k....k.K.
.K..k..k..K.
.K..kkkk..K.
.K.k....k.K.
.Kk......kK.
.KKk....kKK.
...KKkkKK...
.....KK.....
"""
    frames = []
    for t in range(40):
        f = grid(shape)
        if t < 12:
            x = 1 + t
            for y in range(1, 12):
                if 0 <= x - (y - 1) // 3 < WIDTH and f.cells[y][x - (y - 1) // 3] == "K":
                    f.dot(x - (y - 1) // 3, y, "L")
        frames.append(f)
    return frames


def cross():
    """Remove: a red cross that pulses."""
    shape = ["RR......RR", ".RR....RR", "..RR..RR", "...RRRR", "....RR", "...RRRR", "..RR..RR", ".RR....RR", "RR......RR"]
    a = Frame().rows(shape, 1, 2)
    b = Frame().rows([row.replace("R", "r") for row in shape], 1, 2)
    return hold([(a, 16), (b, 8)])


def flag():
    """End the fight: a white flag that waves."""
    pole = Frame()
    for y in range(1, 14):
        pole.dot(2, y, "s")
    a = pole.copy().rows(["WWWWWWWW", "WWWWWWWW", "WWWWWWWW", "WWWWWWWW", "WWWWWWW."], 3, 2)
    b = pole.copy().rows(["WWWW....", "WWWWWWWW", "WWWWWWWW", "WWWWWWWW", "WWWWWWWW", "....WWWW"], 3, 1)
    c = pole.copy().rows(["....WWWW", "WWWWWWWW", "WWWWWWWW", "WWWWWWWW", "WWWWWWWW", "WWWW...."], 3, 1)
    return hold([(a, 6), (b, 6), (a, 6), (c, 6)])
