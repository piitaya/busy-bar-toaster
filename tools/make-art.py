#!/usr/bin/env python3
"""
Draws the toaster's animations into src/animations, full screen (72x16), and packs them with the firmware's encoder.

    FIRMWARE=<path to busybar-firmware> python3 tools/make-art.py [--sheets <folder>]

The encoder is scripts/seq2anim.py of github.com/busy-app/busybar-firmware. The script needs Python 3.10 or later with Pillow and colorlog. --sheets also writes every animation as one enlarged picture.
"""

import json
import math
import os
import random
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "animations"
FIRMWARE = Path(os.environ.get("FIRMWARE", ROOT.parent / "busybar-firmware"))

FPS = 25
W = 72
H = 16

TOASTER_X = 2
TOASTER_Y = 5
SLOTS = [5, 14]
SLICE = 6
LEVER_X = 24
PLATE_X = 57
PLATE_Y = 13
REST = [(59, 7), (65, 7)]


def rgb(hex_color, alpha=255):
    return (int(hex_color[0:2], 16), int(hex_color[2:4], 16), int(hex_color[4:6], 16), alpha)


TOASTER_COLORS = {
    "h": rgb("F4F7FA"),
    "c": rgb("B9C2CB"),
    "s": rgb("7C858F"),
    "R": rgb("FF8F7E"),
    "r": rgb("E2483A"),
    "d": rgb("A62C22"),
    "o": rgb("3A3F45"),
    "t": rgb("3A3A3A"),
    "w": rgb("E8ECEF"),
    "g": rgb("8E979F"),
}

TOASTER = [
    ".hh......hhh......hhh.",
    "rRrrrrrrrrrrrrrrrrrrrd",
    "rRrrrrrrrrrrrrrrrrrrrd",
    "rRrrrrrrrrrrrrrrrrrrrd",
    "chhhhhhhhhhhhhhhhhhhcs",
    "rRrrrrrrrrrrrrrrocrrrd",
    "rRrrrrrrrrrrrrrrccrrrd",
    "rrrrrrrrrrrrrrrrrrrrrd",
    ".dddddddddddddddddddd.",
]

PLATE = [
    ".wwwwwwwwwwwww.",
    "..ggggggggggg..",
]

SLICE_ROWS = [
    ".cccc.",
    "cmmmmc",
    "cmmmmc",
    "cmmmmc",
    "cmmmmc",
    "cccccc",
]

TOASTS = {
    "pale": ("F2E2B6", "D9A860"),
    "golden": ("E39A3A", "8A4416"),
    "dark": ("6A3C1C", "3A2214"),
    "charcoal": ("2A2222", "4A4040"),
}


class Frame:
    def __init__(self):
        self.im = Image.new("RGBA", (W, H))

    def put(self, x, y, color):
        x, y = int(x), int(y)
        if 0 <= x < W and 0 <= y < H and color[3] > 0:
            base = self.im.getpixel((x, y))
            if color[3] == 255 or base[3] == 0:
                self.im.putpixel((x, y), color)
            else:
                a = color[3] / 255
                mixed = tuple(round(color[i] * a + base[i] * (1 - a)) for i in range(3))
                self.im.putpixel((x, y), (*mixed, max(base[3], color[3])))

    def sprite(self, rows, colors, x0, y0):
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in colors:
                    self.put(x0 + x, y0 + y, colors[ch])

    def rect(self, x0, y0, w, h, color):
        for y in range(h):
            for x in range(w):
                self.put(x0 + x, y0 + y, color)

    def disc(self, cx, cy, r, color):
        for y in range(math.floor(cy - r), math.ceil(cy + r) + 1):
            for x in range(math.floor(cx - r), math.ceil(cx + r) + 1):
                if math.hypot(x - cx, y - cy) <= r:
                    self.put(x, y, color)


def toaster(f, lever="up", glow=0.0, dx=0, dy=0, gleam=None, scorched=False):
    colors = dict(TOASTER_COLORS)
    if scorched:
        colors.update({"r": rgb("5A2A24"), "R": rgb("7A3A30"), "d": rgb("3A1A16"), "h": rgb("8A8F94")})
    f.sprite(TOASTER, colors, TOASTER_X + dx, TOASTER_Y + dy)
    if glow > 0:
        hot = rgb("FF7A1A", round(120 + 135 * glow))
        for sx in SLOTS:
            f.rect(sx + dx, TOASTER_Y + dy, SLICE, 1, hot)
    f.rect(LEVER_X + dx, TOASTER_Y + 1 + dy, 1, 7, TOASTER_COLORS["t"])
    lever_y = TOASTER_Y + (1 if lever == "up" else 6) + dy
    f.rect(LEVER_X - 1 + dx, lever_y, 3, 2, rgb("DDE3E8"))
    if gleam is not None:
        for y in range(9):
            x = round(gleam - y * 0.6)
            for w in range(2):
                px = TOASTER_X + x + w
                if TOASTER_X <= px < TOASTER_X + 22 and TOASTER[y][px - TOASTER_X] in "rRhc":
                    f.put(px + dx, TOASTER_Y + y + dy, (255, 255, 255, 110 if w else 170))


def plate(f, dy=0):
    f.sprite(PLATE, TOASTER_COLORS, PLATE_X, PLATE_Y + dy)


def slice_at(f, cx, cy, angle, kind):
    crumb, crust = TOASTS[kind]
    colors = {"m": rgb(crumb), "c": rgb(crust)}
    ca, sa = math.cos(angle), math.sin(angle)
    for y in range(math.floor(cy - 5), math.ceil(cy + 5)):
        for x in range(math.floor(cx - 5), math.ceil(cx + 5)):
            px, py = x + 0.5 - cx, y + 0.5 - cy
            u = ca * px + sa * py + SLICE / 2
            v = -sa * px + ca * py + SLICE / 2
            if 0 <= u < SLICE and 0 <= v < SLICE:
                ch = SLICE_ROWS[int(v)][int(u)]
                if ch in colors:
                    f.put(x, y, colors[ch])


def rested(f, kind):
    for x, y in REST:
        slice_at(f, x + SLICE / 2, y + SLICE / 2, 0, kind)


def scene(lever="up", with_plate=False, **kw):
    f = Frame()
    toaster(f, lever, **kw)
    if with_plate:
        plate(f)
    return f


def idle_frames():
    frames = []
    for i in range(75):
        gleam = -4 + i * 1.6 if i < 20 else None
        frames.append(scene("up", gleam=gleam).im)
    return frames


def heat_frames():
    frames = []
    rng = random.Random(3)
    waves = [(sx + rng.random() * SLICE, rng.random()) for sx in SLOTS for _ in range(3)]
    for i in range(20):
        f = scene("down", glow=0.5 + 0.5 * math.sin(i / 20 * 2 * math.pi))
        for x0, phase in waves:
            p = (i / 20 + phase) % 1
            x = x0 + math.sin(p * 2 * math.pi * 2) * 1.2
            y = TOASTER_Y - 1 - p * 5
            f.put(x, y, rgb("FFB070", round(170 * (1 - p))))
        frames.append(f.im)
    return frames


def done_frames(kind):
    frames = []
    for i in range(20):
        f = scene("up", with_plate=True)
        rested(f, kind)
        if kind == "golden":
            for n, (x, y) in enumerate([(56, 9), (71, 9), (56, 13), (71, 13)]):
                phase = (i + n * 5) % 20
                if phase < 6:
                    size = 1 if phase in (0, 5) else 2 if phase in (1, 4) else 3
                    star(f, x, y, size, "FFE680")
        if kind in ("dark", "charcoal"):
            for n in range(3 if kind == "dark" else 5):
                p = ((i / 20) + n / 5) % 1
                x = 60 + n * 2.3 + math.sin(p * 6 + n) * 1.2
                f.put(x, 7 - p * 7, rgb("8A8A8A", round(150 * (1 - p))))
        if kind == "charcoal" and i % 6 < 3:
            f.put(61, 10, rgb("FF5A1A"))
            f.put(67, 9, rgb("FF8A2A"))
        frames.append(f.im)
    return frames


def star(f, x, y, size, hex_color):
    c = rgb(hex_color)
    f.put(x, y, rgb("FFFFFF"))
    for r in range(1, size):
        alpha = round(255 * (1 - r / (size + 0.5)))
        for dx, dy in ((r, 0), (-r, 0), (0, r), (0, -r)):
            f.put(x + dx, y + dy, (*c[:3], alpha))


def flight(t, i):
    x0, y0 = SLOTS[i] + SLICE / 2, 2.5
    x1, y1 = REST[i][0] + SLICE / 2, REST[i][1] + SLICE / 2
    x = x0 + (x1 - x0) * t
    y = y0 + (y1 - y0) * t - 20 * t * (1 - t)
    return x, y, t * (4 * math.pi + i * math.pi)


FLY = 34
DELAY = 5


def fly_frames(kind):
    frames = []
    total = FLY + DELAY + 18
    for i in range(total):
        bounce = -1 if i in (1, 2) else 0
        f = Frame()
        toaster(f, "up" if i > 0 else "down", dy=bounce)
        landed = []
        for s in range(2):
            t = (i - s * DELAY) / FLY
            if t < 0:
                continue
            if t >= 1:
                landed.append(s)
                continue
            x, y, a = flight(t, s)
            if kind == "golden":
                for k in range(1, 4):
                    tx, ty, _ = flight(max(0, t - k * 0.03), s)
                    f.put(tx, ty, rgb("FFD060", 120 - k * 35))
            slice_at(f, x, y, a, kind)
        squash = 1 if any(i - s * DELAY - FLY in (0, 1) for s in landed) else 0
        plate(f, dy=squash)
        for s in landed:
            x, y = REST[s]
            slice_at(f, x + SLICE / 2, y + SLICE / 2 + squash, 0, kind)
        after = i - (FLY + DELAY)
        if after >= 0:
            if kind == "golden":
                burst(f, after)
            elif kind == "dark":
                puffs(f, after)
            elif kind == "pale" and after < 6:
                f.put(56 - after, 12 - (after % 3), rgb("F2E2B6"))
        frames.append(f.im)
    return frames


def burst(f, step):
    p = step / 17
    for n in range(10):
        angle = n / 10 * 2 * math.pi + 0.3
        r = 2 + p * 9
        x = 64.5 + math.cos(angle) * r * 1.4
        y = 9.5 + math.sin(angle) * r
        star(f, x, y, 2 if p < 0.6 else 1, "FFE680" if n % 2 else "FFFFFF")


def puffs(f, step):
    p = step / 17
    for n in range(4):
        cx = 60 + n * 3 + math.sin(n * 2 + p * 3)
        cy = 8 - p * 8 - n
        f.disc(cx, cy, 1 + p * 2.5, rgb("707070", round(170 * (1 - p))))


def flames(f, step, height, rng):
    for sx in SLOTS:
        for k in range(SLICE):
            h = height * (0.55 + 0.45 * math.sin(step * 1.7 + k * 1.3 + sx)) + rng.random() * 1.5
            for y in range(int(h)):
                top = y / max(1, h)
                color = "FFE070" if top < 0.3 else "FF9A20" if top < 0.65 else "FF3A10"
                f.put(sx + k, TOASTER_Y - 1 - y, rgb(color, 255 if top < 0.8 else 160))


def boom_frames():
    rng = random.Random(11)
    frames = []
    for i in range(70):
        f = Frame()
        if i < 26:
            if i % 4 < 2:
                f.rect(0, 0, W, H, rgb("FF2010", 70))
            dx, dy = rng.choice([-1, 0, 1]), rng.choice([-1, 0, 0, 1])
            toaster(f, "down", glow=1, dx=dx, dy=dy)
            plate(f)
            flames(f, i, 2 + i / 26 * 4, rng)
        elif i < 32:
            p = (i - 26) / 6
            toaster(f, "up", scorched=True)
            plate(f)
            r = 4 + p * 40
            for y in range(H):
                for x in range(W):
                    d = math.hypot((x - 13) / 1.6, y - 3)
                    if d < r:
                        f.put(x, y, rgb("FFF2C0" if d < r * 0.5 else "FF8A20", round(255 * (1 - p * 0.5))))
        else:
            p = (i - 32) / 37
            toaster(f, "up", scorched=True)
            plate(f)
            for s in range(2):
                t = min(1, max(0, (i - 40 - s * 4) / 14))
                if t > 0:
                    x1, y1 = REST[s][0] + SLICE / 2, REST[s][1] + SLICE / 2
                    slice_at(f, x1, -6 + (y1 + 6) * t * t, (1 - t) * 3, "charcoal")
            for n in range(14):
                cx = 4 + n * 5 + math.sin(n) * 2
                cy = 6 - p * 10 + (n % 3)
                f.disc(cx, cy, 3 + p * 2, rgb("3A3A3A", round(200 * (1 - p))))
        frames.append(f.im)
    return frames


def smoke_frames():
    frames = []
    for i in range(24):
        f = Frame()
        for n in range(6):
            p = ((i / 24) + n / 6) % 1
            sx = SLOTS[n % 2] + 1 + (n // 2) * 1.5
            x = sx + math.sin(p * 5 + n) * 1.5
            y = TOASTER_Y - 1 - p * 7
            f.disc(x, y, 0.6 + p * 1.4, rgb("909090", round(150 * (1 - p))))
        frames.append(f.im)
    return frames


def fire_frames():
    rng = random.Random(5)
    frames = []
    for i in range(16):
        f = Frame()
        flames(f, i, 4.5, rng)
        frames.append(f.im)
    return frames


def sections(groups):
    frames, marks, start = [], [], 0
    for name, group in groups:
        frames += group
        marks.append((name, start, start + len(group) - 1))
        start += len(group)
    return frames, marks


KINDS = ["pale", "golden", "dark", "charcoal"]

ANIMATIONS = {
    "scene": lambda: sections(
        [("idle", idle_frames()), ("heat", heat_frames())] + [(f"done_{k}", done_frames(k)) for k in KINDS]
    ),
    "fly": lambda: sections([(f"fly_{k}", fly_frames(k)) for k in KINDS[:3]] + [("boom", boom_frames())]),
    "fx": lambda: sections([("smoke", smoke_frames()), ("fire", fire_frames())]),
}


def save_anim(frames, marks, path):
    sys.path.insert(0, str(FIRMWARE / "scripts"))
    try:
        from seq2anim import BSBAnimConverter
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {FIRMWARE / 'scripts'} ({e}). Set FIRMWARE to a copy of busybar-firmware.")
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="toaster-art-") as tmp:
        folder = Path(tmp)
        for i, frame in enumerate(frames):
            frame.save(folder / f"frame_{i}.png")
        meta = {"fps": FPS, "color_mode": "argb8888", "sections": [{"name": n, "start": a, "end": b} for n, a, b in marks]}
        (folder / "meta.json").write_text(json.dumps(meta))
        BSBAnimConverter().convert_dir(folder, path)


def save_sheet(frames, path, scale=4):
    per_row = 6
    rows = math.ceil(len(frames) / per_row)
    sheet = Image.new("RGBA", ((W + 2) * per_row * scale, (H + 2) * rows * scale), (40, 0, 40, 255))
    for i, frame in enumerate(frames):
        bg = Image.new("RGBA", (W, H), (0, 0, 0, 255))
        bg.alpha_composite(frame)
        sheet.alpha_composite(bg.resize((W * scale, H * scale), Image.NEAREST), ((i % per_row) * (W + 2) * scale, (i // per_row) * (H + 2) * scale))
    sheet.save(path)


def main():
    sheets = None
    if "--sheets" in sys.argv:
        sheets = Path(sys.argv[sys.argv.index("--sheets") + 1])
        sheets.mkdir(parents=True, exist_ok=True)
    for name, make in ANIMATIONS.items():
        frames, marks = make()
        save_anim(frames, marks, OUT / f"{name}.anim")
        if sheets:
            save_sheet(frames, sheets / f"{name}.png")
        print(f"{name}.anim: {len(frames)} frames, {(OUT / f'{name}.anim').stat().st_size} bytes, " + ", ".join(f"{n} {a}-{b}" for n, a, b in marks))


if __name__ == "__main__":
    main()
