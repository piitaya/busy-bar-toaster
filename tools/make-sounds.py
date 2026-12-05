#!/usr/bin/env python3
"""Writes the app's sounds to src/sounds: raw 16-bit little-endian mono samples at 44100 Hz, the .snd format the bar plays."""

import math
import random
import struct
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "src" / "sounds"


def tone(freq, seconds, decay, partials=((1, 1),)):
    n = int(RATE * seconds)
    return [
        sum(amp * math.sin(2 * math.pi * freq * ratio * i / RATE) for ratio, amp in partials) * math.exp(-decay * i / RATE)
        for i in range(n)
    ]


def silence(seconds):
    return [0.0] * int(RATE * seconds)


def clunk():
    rng = random.Random(7)
    n = int(RATE * 0.18)
    noise = [rng.uniform(-1, 1) * math.exp(-60 * i / RATE) for i in range(n)]
    smooth = []
    last = 0.0
    for v in noise:
        last += (v - last) * 0.25
        smooth.append(last)
    thump = tone(95, 0.18, 22)
    click = tone(2400, 0.02, 200)
    return [s * 0.9 + t * 0.8 + (click[i] * 0.3 if i < len(click) else 0) for i, (s, t) in enumerate(zip(smooth, thump))]


def ding():
    return tone(1568, 1.3, 3.2, ((1, 0.7), (2.76, 0.2), (5.4, 0.08)))


def alarm():
    beep = [math.copysign(1, v) * 0.35 for v in tone(3100, 0.16, 0)]
    out = []
    for _ in range(3):
        out += beep + silence(0.1)
    return out


def best():
    out = []
    for freq in (1047, 1319, 1568, 2093):
        out += tone(freq, 0.11, 18, ((1, 0.6), (2, 0.15)))
    return out + tone(2093, 0.35, 8, ((1, 0.5), (2, 0.1)))


def boom():
    rng = random.Random(9)
    n = int(RATE * 0.9)
    out, last = [], 0.0
    for i in range(n):
        last += (rng.uniform(-1, 1) - last) * 0.08
        out.append(last * math.exp(-4 * i / RATE))
    rumble = tone(55, 0.9, 5)
    return [a * 3 + b * 0.6 for a, b in zip(out, rumble)]


def spring():
    n = int(RATE * 0.32)
    out, phase = [], 0.0
    for i in range(n):
        t = i / RATE
        freq = 260 + 700 * (t / 0.32) + 40 * math.sin(2 * math.pi * 28 * t)
        phase += 2 * math.pi * freq / RATE
        out.append(math.sin(phase) * math.exp(-6 * t))
    return out


def plop():
    n = int(RATE * 0.16)
    out, phase = [], 0.0
    for i in range(n):
        t = i / RATE
        phase += 2 * math.pi * (420 - 1400 * t) / RATE
        out.append(math.sin(phase) * math.exp(-28 * t))
    return out


def write(name, samples, gain):
    peak = max(1e-9, max(abs(v) for v in samples))
    data = b"".join(struct.pack("<h", int(v / peak * gain * 32767)) for v in samples)
    (OUT / f"{name}.snd").write_bytes(data)
    print(f"src/sounds/{name}.snd: {len(samples) / RATE:.2f} s, {len(data)} bytes")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    write("clunk", clunk(), 0.7)
    write("ding", ding(), 0.55)
    write("alarm", alarm(), 0.45)
    write("best", best(), 0.5)
    write("boom", boom(), 0.8)
    write("spring", spring(), 0.5)
    write("plop", plop(), 0.7)
