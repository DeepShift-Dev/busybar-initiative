"""Initiative's drawing tools: the screen sizes, the colors, Frame, hold and grid."""

from PIL import Image

FPS = 25
WIDTH, HEIGHT = 12, 14
SCREEN = (72, 16)

CLEAR = (0, 0, 0, 0)
COLORS = {
    "W": "#FFFFFF", "w": "#C8D4E8", "S": "#A0B0C0", "s": "#607080", "V": "#485868",
    "H": "#FFD0A0", "h": "#D09060", "L": "#FFF6B0",
    "Y": "#FFE040", "y": "#FFA020", "K": "#FFD040", "k": "#C08010",
    "B": "#40A0FF", "b": "#2060C0", "C": "#80E8FF", "D": "#3070D0",
    "G": "#40E070", "g": "#209040", "M": "#60F0C0", "Z": "#90B878",
    "R": "#FF5050", "r": "#C02020", "E": "#FF3030", "T": "#FF6090",
    "X": "#E8D0FF", "P": "#B080FF", "p": "#7040C0",
    "O": "#C07030", "o": "#804818", "N": "#F0E8D0", "n": "#B0A080",
    "Q": "#B0FF60", "q": "#60B020", "U": "#FF8030",
}


def color(letter):
    h = COLORS[letter].lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


class Frame:
    """One frame: a small grid of letters, '.' for nothing."""

    def __init__(self, width=WIDTH, height=HEIGHT):
        self.width, self.height = width, height
        self.cells = [["."] * width for _ in range(height)]

    def dot(self, x, y, letter):
        if 0 <= x < self.width and 0 <= y < self.height:
            self.cells[y][x] = "." if letter == "_" else letter
        return self

    def rows(self, text, dx=0, dy=0):
        """Paints a picture written as rows of letters; '.' leaves what is there, '_' rubs it out."""
        lines = text.strip("\n").split("\n") if isinstance(text, str) else text
        for y, row in enumerate(lines):
            for x, letter in enumerate(row):
                if letter != ".":
                    self.dot(x + dx, y + dy, letter)
        return self

    def copy(self):
        other = Frame(self.width, self.height)
        other.cells = [row[:] for row in self.cells]
        return other

    def image(self):
        im = Image.new("RGBA", (self.width, self.height), CLEAR)
        for y, row in enumerate(self.cells):
            for x, letter in enumerate(row):
                if letter != ".":
                    im.putpixel((x, y), color(letter))
        return im


def hold(steps):
    """Frames from (frame, how many ticks it stays) pairs."""
    frames = []
    for frame, ticks in steps:
        frames.extend([frame] * ticks)
    return frames


def grid(text):
    return Frame().rows(text)
