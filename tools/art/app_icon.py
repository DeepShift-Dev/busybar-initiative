"""
The app's own icons in the BUSY Bar's menu, to BUSY's rules: two crossed swords, the mark of a fight.

Front, 8x8: three materials, each in three tones lit from the top right (highlight, base, shadow): steel blades,
brass guards and pommels, leather grips. The left sword lies behind the right one, so where they cross its blade
falls into shadow; its grip, further from the light, is the darker of the two.

Back, 11x11: the same swords in one grey, #888888, with no shading. The blades are diagonals drawn as a staircase
of 2 pixels a row, shifted 1 pixel each row.

Every pixel is fully opaque or fully clear.
"""

from PIL import Image

COLORS = {
    "S": "#F0F6FC", "s": "#98A8BC", "z": "#4A5868",  # steel: highlight, base, shadow
    "G": "#FFE47A", "g": "#D49A2C", "q": "#7C4C10",  # brass
    "L": "#D8956A", "l": "#9A5A30", "d": "#50280E",  # leather
    "#": "#888888",
}

FRONT = (
    "sS....sS",
    ".sS..sS.",
    "..sSsS..",
    "...sS...",
    "..szsS..",
    "qgG..qgG",
    ".dl..lL.",
    "q......G",
)

BACK = (
    "##.......##",
    ".##.....##.",
    "..##...##..",
    "...##.##...",
    "....###....",
    "....###....",
    "...##.##...",
    ".####.####.",
    ".##.....##.",
    "##.......##",
    "#.........#",
)


def picture(rows):
    """A grid of letters as an RGBA picture; '.' is clear."""
    im = Image.new("RGBA", (len(rows[0]), len(rows)), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        assert len(row) == im.width, (y, row)
        for x, letter in enumerate(row):
            if letter != ".":
                h = COLORS[letter].lstrip("#")
                im.putpixel((x, y), (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255))
    return im


def app_icons():
    """The two pictures, by the file names src/appmeta takes."""
    return {"icon_front_8x8.png": picture(FRONT), "icon_back_11x11.png": picture(BACK)}
