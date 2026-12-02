"""The fourteen monsters."""

from .canvas import Frame, grid, hold
from .heroes import person


# ---------------------------------------------------------------- monsters


def goblin():
    """Shakes a club."""
    base = person(["", "", "...GGGGG"], [".GGGYGYGGG", "...GG_GG"], "O", "G", "G", "o", "O", "G", "g")
    up = base.copy().rows([".oo", "ooo", ".o.", ".o.", ".o."], 9, 2)
    down = base.copy().rows(["ooo", "ooo", ".o.", ".o."], 9, 4)
    return hold([(up, 12), (down, 6), (up, 5), (down, 6)])


def bandit():
    """A curved blade, swung."""
    base = person(["", "...RRRRR", "...RRRRRR"], ["...H_H_HR", "...sssss"], "O", "o", "H", "K", "O", "s", "o")
    a = base.copy().dot(9, 7, "k").dot(9, 6, "W").dot(10, 5, "W").dot(10, 4, "W").dot(11, 3, "W").dot(11, 2, "W")
    b = base.copy().dot(9, 7, "k").dot(10, 7, "W").dot(11, 7, "W").dot(11, 8, "W").dot(10, 6, "L")
    return hold([(a, 22), (b, 6), (a, 12)])


def skeleton():
    """Its jaw chatters."""
    base = person(["", "...NNNNN", "...NNNNN"], ["...N_N_N", "...NNNNN"], "N", "n", "N", "n", "N", "N", "n")
    base.rows("_N_N_", 3, 6).dot(4, 9, "_").dot(6, 9, "_")
    for y in range(2, 7):
        base.dot(10, y, "S")
    base.rows("nnn", 9, 7)
    shut = base.copy()
    wide = base.copy().rows("N_N_N", 3, 4)
    return hold([(shut, 16), (wide, 3), (shut, 3), (wide, 3), (shut, 3), (wide, 3), (shut, 9)])


def zombie():
    """Arms out, it lurches."""
    def pose(lean):
        f = person(["", "...oo.oo", "...ZZZZZ"], ["...Z_ZRZ", "...ZZ_ZZ"], "s", "s", "s", "V", "s", "V", "Z")
        f.rows("ZZZ", 9, 5 + lean).rows("ZZZ", 9, 7 + lean)
        return f

    return hold([(pose(0), 14), (pose(1), 14)])


def wolf():
    """Wags its tail, then lifts its head to howl."""
    stand = """
............
............
........S.S.
........SSS.
.......SSYSS
.......SSSSw
......SSSS..
..SSSSSSSS..
..SSSSSSSS..
..SSSSSSSS..
..SS.s.SSs..
..S..s..S.s.
..S..s..S.s.
.SS.ss.SS.ss
"""
    howl = """
.........S.w
........SSS.
.......SSYS.
.......SSS..
.......SSS..
.......SSS..
......SSSS..
..SSSSSSSS..
..SSSSSSSS..
..SSSSSSSS..
..SS.s.SSs..
..S..s..S.s.
..S..s..S.s.
.SS.ss.SS.ss
"""
    a = grid(stand).dot(0, 5, "s").dot(1, 6, "s")
    b = grid(stand).dot(0, 7, "s").dot(1, 7, "s")
    h = grid(howl).dot(0, 6, "s").dot(1, 7, "s")
    return hold([(a, 5), (b, 5), (a, 5), (b, 5), (a, 5), (h, 20)])


def spider():
    """Its legs walk."""
    body = """
............
............
............
.....PP.....
....PPPP....
....PPPP....
....PRRP....
....PPPP....
....EPPE....
.....PP.....
"""
    legs_a = """
............
.p........p.
..p......p..
p..p....p..p
.p..p..p..p.
..pp....pp..
............
..pp....pp..
.p..p..p..p.
p..p....p..p
..p......p..
.p........p.
"""
    legs_b = """
............
............
.p........p.
..pp....pp..
p...p..p...p
.ppp....ppp.
............
.ppp....ppp.
p...p..p...p
..pp....pp..
.p........p.
............
"""
    a = grid(legs_a).rows(body)
    b = grid(legs_b).rows(body)
    return hold([(a, 6), (b, 6)])


def bat():
    """Flaps."""
    up = """
............
............
P..........P
PP........PP
PPP.p..p.PPP
PPPPppppPPPP
.PPPpEEpPPP.
..PPppppPP..
....pWWp....
.....pp.....
"""
    level = """
............
............
............
............
....p..p....
PPPPppppPPPP
PPPPpEEpPPPP
.PP.pppp.PP.
....pWWp....
.....pp.....
"""
    down = """
............
............
............
............
....p..p....
...PppppP...
.PPPpEEpPPP.
PPPPppppPPPP
PPP.pWWp.PPP
PP...pp...PP
P..........P
"""
    return hold([(grid(up), 4), (grid(level), 3), (grid(down), 4), (grid(level), 3)])


def snake():
    """Coiled, head up; its tongue flicks."""
    body = """
............
.....GGG....
....GG_GG...
....GGGGG...
.....GGG....
......GG....
.....GGY....
....GGY.....
..GGGGGGGG..
.GGYYYYYYGG.
.GG......GG.
.GGGGGGGGGG.
..YYYYYYYY..
"""
    still = grid(body)
    flick = grid(body).dot(9, 3, "R").dot(10, 3, "R")
    fork = grid(body).dot(9, 3, "R").dot(10, 2, "R").dot(10, 4, "R")
    return hold([(still, 22), (flick, 3), (fork, 4), (flick, 3), (still, 8)])


def slime():
    """Squashes and stretches."""
    tall = """
............
............
............
............
....GGGG....
...GGGGGG...
..GGMGGGGG..
..GMGGGGGG..
.GGGGGGGGGG.
.GG_GGG_GGG.
.GG_GGG_GGG.
.GGGGGGGGGG.
.GGGGGGGGGG.
..gggggggg..
"""
    wide = """
............
............
............
............
............
............
...GGGGGG...
..GGMGGGGG..
.GGMGGGGGGG.
GGGGGGGGGGGG
GGG_GGG_GGGG
GGGGGGGGGGGG
GGGGGGGGGGGG
.gggggggggg.
"""
    return hold([(grid(tall), 11), (grid(wide), 9)])


def ghost():
    """Floats up and down; its hem ripples."""
    body = """
...WWWWW....
..WWWWWWw...
.WWWWWWWWw..
.WW__W__Ww..
.WW__W__Ww..
.WWWWWWWWw..
.WWWW__WWw..
.WWWWWWWWw..
.WWWWWWWWw..
.WWWWWWWWw..
"""
    hem_a = [".WwWWwWWww", ".w.Ww.Ww.w"]
    hem_b = [".wWWwWWwWw", "..Ww.Ww.w."]

    def pose(dy, hem):
        return Frame().rows(body, 0, 1 + dy).rows(hem, 0, 11 + dy)

    return hold([(pose(0, hem_a), 7), (pose(0, hem_b), 7), (pose(1, hem_a), 7), (pose(1, hem_b), 7)])


def cultist():
    """Eyes in a hood, and a candle that flickers."""
    base = person(["....rrr", "...rrrrr", "..rrrrrrr"], ["..r_Y_Y_r", "..r_____r"], "r", "r", "H", "K", "r", "r", "r", robe=True)
    base.dot(9, 7, "N").dot(9, 6, "N")
    a = base.copy().dot(9, 5, "Y").dot(9, 4, "y")
    b = base.copy().dot(9, 5, "Y").dot(10, 4, "y")
    c = base.copy().dot(9, 5, "L").dot(9, 4, "Y").dot(9, 3, "y")
    return hold([(a, 5), (b, 5), (c, 5), (b, 4)])


def ogre():
    """Lifts a club and brings it down."""
    body = """
............
....yyyy....
...yyyyyy...
...y_yy_y...
...yyyyyy...
...yWyyWy...
.yyyyyyyyy..
yyyyyyyyyy..
yy.yyyyyy.y.
yy.OOOOOO.y.
yy.OOOOOO.y.
...yy..yy...
...yy..yy...
..yyy..yyy..
"""
    up = grid(body).rows(["oo", "oo", "oo", "oo", ".o", ".o", ".o"], 10, 1)
    down = grid(body).rows(["oo", "oo", "oo", ".o", ".o"], 10, 5)
    return hold([(up, 16), (down, 5), (up, 3), (down, 5)])


def dragon():
    """Horned and winged, its neck raised: it opens its jaws and breathes fire, its wing beating once."""
    body = """
..........N.
...r.....RN.
..ryr...RRR.
.ryyr..RYRRR
ryyr...RRRRR
ryr....RRR..
rr....RRRRR.
.....RRR....
....RRRK....
...RRRKKR...
..RRRKKKRR..
.RRRRKKKRR..
RR.RRRRRR...
R..kk...kk..
"""
    # The wing beats: for a moment it is drawn folded lower.
    wing_down = ["_____", "_____", "_____", "..ryr", ".ryyr", "ryyrr", "rrr.."]
    shut = grid(body)
    def breath(flames, wing=False):
        f = grid(body).rows("rr", 10, 5).dot(11, 5, ".")
        if wing:
            f.rows(wing_down, 0, 1)
        for x, y, letter in flames:
            f.dot(x, y, letter)
        return f
    a = breath([(10, 4, "y"), (11, 4, "Y")])
    b = breath([(10, 4, "y"), (11, 4, "L"), (11, 3, "y"), (11, 5, "y")], wing=True)
    c = breath([(10, 4, "Y"), (11, 4, "y"), (11, 3, "Y")])
    return hold([(shut, 22), (a, 3), (b, 5), (c, 4), (b, 4), (a, 3)])


def monster():
    """One eye that looks about, and blinks."""
    body = """
............
.p........p.
.pp......pp.
..pPPPPPPp..
.PPPPPPPPPP.
.PPPWWWWPPP.
.PPWWWWWWPP.
.PPWWWWWWPP.
.PPPWWWWPPP.
.PPPPPPPPPP.
.PW_W_W_WPP.
.PPPPPPPPPP.
..PPPPPPPP..
..pp....pp..
"""

    def pose(look):
        f = grid(body)
        if look is None:
            f.rows(["PPPP", "PPPPPP", "pppppp", "PPPP"], 3, 5).dot(3, 5, ".").dot(3, 8, ".")
            return grid(body).rows("PPPP", 4, 5).rows("PPPPPP", 3, 6).rows("pppppp", 3, 7).rows("PPPP", 4, 8)
        f.rows(["__", "__"], 5 + look, 6)
        return f

    return hold([(pose(0), 14), (pose(-1), 10), (pose(0), 6), (pose(1), 10), (pose(0), 6), (pose(None), 3)])
