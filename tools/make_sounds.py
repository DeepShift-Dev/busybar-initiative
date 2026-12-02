#!/usr/bin/env python3
"""
Makes Initiative's sounds: every .snd under src/sounds.

    python3 tools/make_sounds.py

A .snd file is plain sound samples with no header: 16-bit, little-endian, one channel, 44100 a second (what the
BUSY Bar firmware's own converter, scripts/audio.py, writes). The sounds here are tones, so they are computed
outright; nothing else is needed.

hero and foe are the two turn changes: two notes up for a hero, two lower notes down for a monster. round is a
drum and three rising notes for a new round; begin is a short call to arms; down is a note that falls; effect is a
shimmer for an effect put on someone, ends a soft pair of notes when one wears off; add is a tap for somebody
joining; victory is a short fanfare when the last monster goes down; back slides down twice for a turn taken back; nope is a low note for what cannot be done;
edge is a short, soft low note for a turn of the wheel (or OK) that goes no further: a number at its end, a question.

Every sound is then set to a loudness from LEVELS ("loud": the highest RMS over any 100 ms, in dBFS, as the
project's .tools/sound_levels.py measures it): the everyday cues all at -13, close to the BUSY Bar's own volume
click, the victory a little louder at -10, and the edge note soft at -20, as quiet as a wheel tick should be. No
peak may pass -1 dBFS.

It also writes src/sound-lengths.ts, the length of each sound in ms, which src/sound.ts reads to know when a
sound has ended (the BUSY Bar refuses a stop when nothing plays).
"""

import math
import struct
from pathlib import Path

RATE = 44100
APP = Path(__file__).resolve().parent.parent
OUT = APP / "src/sounds"
LENGTHS = APP / "src/sound-lengths.ts"


def tone(hz, seconds, volume=0.6, edge=0.25):
    """A tone with a soft start and end; `edge` adds overtones, so a small speaker carries a low note."""
    count = int(RATE * seconds)
    fade_in, fade_out = int(RATE * 0.004), int(RATE * 0.03)
    samples = []
    for i in range(count):
        envelope = min(1.0, i / fade_in, (count - i) / fade_out)
        phase = 2 * math.pi * hz * i / RATE
        wave = math.sin(phase) + edge * math.sin(2 * phase) + edge * 0.5 * math.sin(3 * phase)
        samples.append(volume * envelope * wave / (1 + edge * 1.5))
    return samples


def ring(hz, seconds, volume=0.6, decay=4.5):
    """A struck note that dies away; a lower `decay` lets it ring on longer."""
    count = int(RATE * seconds)
    fade_in = int(RATE * 0.002)
    samples = []
    for i in range(count):
        envelope = min(1.0, i / fade_in) * math.exp(-decay * i / count)
        wave = math.sin(2 * math.pi * hz * i / RATE) + 0.35 * math.sin(2 * math.pi * hz * 2.76 * i / RATE)
        samples.append(volume * envelope * wave / 1.35)
    return samples


def glide(start_hz, end_hz, seconds, volume=0.6):
    """A note that slides from one pitch to another."""
    count = int(RATE * seconds)
    fade_in, fade_out = int(RATE * 0.004), int(RATE * 0.05)
    samples = []
    phase = 0.0
    for i in range(count):
        hz = start_hz * (end_hz / start_hz) ** (i / count)
        phase += 2 * math.pi * hz / RATE
        envelope = min(1.0, i / fade_in, (count - i) / fade_out)
        samples.append(volume * envelope * (math.sin(phase) + 0.3 * math.sin(2 * phase)) / 1.3)
    return samples


def drum(seconds=0.16, volume=0.8):
    """A thump: a low note that drops fast and dies away."""
    count = int(RATE * seconds)
    samples = []
    phase = 0.0
    for i in range(count):
        hz = 70 + 170 * math.exp(-18 * i / count)
        phase += 2 * math.pi * hz / RATE
        samples.append(volume * math.exp(-5 * i / count) * (math.sin(phase) + 0.4 * math.sin(3 * phase)) / 1.4)
    return samples


def at(parts):
    """Lays sounds on a timeline: parts are (start in seconds, samples)."""
    length = max(int(RATE * start) + len(samples) for start, samples in parts)
    out = [0.0] * length
    for start, samples in parts:
        offset = int(RATE * start)
        for i, value in enumerate(samples):
            out[offset + i] += value
    return out


SOUNDS = {
    "hero": at([(0, tone(659.3, 0.10)), (0.10, tone(987.8, 0.16))]),
    "foe": at([(0, tone(311.1, 0.11, 0.6, 0.7)), (0.11, tone(233.1, 0.18, 0.6, 0.7))]),
    "round": at([(0, drum()), (0.14, tone(523.3, 0.10, 0.5)), (0.24, tone(659.3, 0.10, 0.5)), (0.34, tone(784.0, 0.24, 0.55))]),
    "begin": at([(0, drum()), (0.10, tone(392.0, 0.09, 0.5, 0.5)), (0.20, tone(392.0, 0.09, 0.5, 0.5)),
                 (0.30, tone(523.3, 0.12, 0.5, 0.5)), (0.43, tone(784.0, 0.30, 0.55, 0.5))]),
    "down": at([(0, glide(520.0, 130.0, 0.32)), (0.30, drum(0.14, 0.6))]),
    "effect": at([(0, ring(1318.5, 0.12, 0.45)), (0.07, ring(1760.0, 0.12, 0.45)), (0.14, ring(2093.0, 0.24, 0.45))]),
    "ends": at([(0, tone(880.0, 0.12, 0.4)), (0.13, tone(659.3, 0.20, 0.4))]),
    "victory": at([(0, drum()), (0.12, tone(523.3, 0.10, 0.45)), (0.22, tone(659.3, 0.10, 0.45)), (0.32, tone(784.0, 0.10, 0.45)),
                   (0.44, tone(1046.5, 0.40, 0.4)), (0.44, tone(784.0, 0.40, 0.3)), (0.44, tone(659.3, 0.40, 0.25))]),
    # Rings on a little, so it can be as loud as the other cues without its first strike passing -1 dBFS.
    "add": ring(880.0, 0.16, 0.5, decay=2.5),
    "back": at([(0, glide(988.0, 659.3, 0.14, 0.5)), (0.15, glide(659.3, 440.0, 0.16, 0.5))]),
    "nope": tone(196.0, 0.22, 0.5, 0.6),
    "edge": tone(220.0, 0.09, 0.5, 0.6),
}


# How loud each sound is at its loudest, in dBFS: every cue alike, the victory a step above them, the edge soft.
CUE = -13.0
LEVELS = {name: CUE for name in SOUNDS} | {"victory": -10.0, "edge": -20.0}
PEAK = 10 ** (-1 / 20)  # -1 dBFS


def loudest(samples, window=RATE // 10):
    """The highest RMS over any `window` samples (the whole sound if it is shorter)."""
    squares = [v * v for v in samples]
    if len(squares) <= window:
        return math.sqrt(sum(squares) / len(squares))
    total = best = sum(squares[:window])
    for i in range(window, len(squares)):
        total += squares[i] - squares[i - window]
        best = max(best, total)
    return math.sqrt(best / window)


def leveled(name, samples):
    """The sound scaled to its loudness in LEVELS; its peak must stay at -1 dBFS or below."""
    gain = 10 ** (LEVELS[name] / 20) / loudest(samples)
    out = [v * gain for v in samples]
    peak = max(abs(v) for v in out)
    assert peak <= PEAK, f"{name}: peak {20 * math.log10(peak):.1f} dBFS at {LEVELS[name]} loud"
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    lengths = {}
    for name, samples in SOUNDS.items():
        samples = leveled(name, samples)
        data = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, value)) * 32767)) for value in samples)
        (OUT / f"{name}.snd").write_bytes(data)
        lengths[name] = round(1000 * len(samples) / RATE)
        print(f"  src/sounds/{name}.snd: {lengths[name]} ms, {len(data)} bytes")
    entries = "\n".join(f"  {name}: {ms}," for name, ms in lengths.items())
    LENGTHS.write_text(
        "// Written by tools/make_sounds.py: how long each sound in src/sounds lasts, in ms. Do not edit by hand.\n\n"
        f"export const SOUND_MS = {{\n{entries}\n}} as const;\n\n"
        "export type Sound = keyof typeof SOUND_MS;\n"
    )
    print(f"  {LENGTHS.relative_to(APP)}")


if __name__ == "__main__":
    main()
