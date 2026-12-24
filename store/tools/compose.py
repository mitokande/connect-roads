#!/usr/bin/env python3
"""Store screenshots: raw captures (store/raw/<device>/*.png, from capture.mjs)
framed on the landscape of the region they were taken in, under a caption set in the
game's own display type.

    python3 store/tools/compose.py

Writes store/ios-6.9/, store/ipad-13/ and store/android-phone/ at the exact
sizes the stores ask for.
"""
import json
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW = os.path.join(ROOT, "store", "raw")
FONT = os.path.join(ROOT, "node_modules/@expo-google-fonts/fredoka/700Bold/Fredoka_700Bold.ttf")

INK = (46, 42, 69)
GOLD, WHITE = (255, 200, 61), (255, 255, 255)
# The paintings the game's own backdrops are cut from, and where each one's horizon is.
PAINT = os.path.join(ROOT, "assets", "source", "paint")
HORIZONS = json.load(open(os.path.join(ROOT, "scripts", "paint", "horizons.json")))
SKY = os.path.join(ROOT, "assets", "art", "sky")

# (raw capture, its region, caption line 1, caption line 2) — the order they appear in the store.
SHOTS = [
    ("1-home", "village", "A cosy road-building", "logic puzzle"),
    ("2-deduce", "riverside", "Count the clues.", "Find every road square."),
    ("3-drive", "riverside", "Finish the road —", "watch the town grow"),
    ("4-hint", "market", "Stuck? A hint shows", "the next step, and why"),
    ("5-map", "meadow", "600 levels on one", "long road trip"),
    ("6-lantern", "lantern", "Fog, rocks & night-time", "worlds to master"),
]

# out dir, canvas, raw device folder, caption size, frame width, frame top, bezel, radius
DEVICES = [
    ("ios-6.9", (1320, 2868), "phone", 104, 1060, 520, 22, 112),
    ("android-phone", (1080, 1920), "phone", 66, 738, 262, 15, 76),
    ("ipad-13", (2064, 2752), "ipad", 116, 1700, 470, 26, 70),
]


def background(w, h, region):
    """`Scenery`, by hand: the region's painting hung by its horizon, its sky carried on up."""
    land = Image.open(os.path.join(PAINT, f"back-{region}.webp")).convert("RGB")
    land = land.resize((w, round(land.height * w / land.width)), Image.LANCZOS)
    top = max(0, round(h * 0.6 - land.height * HORIZONS[region]))
    seam = land.crop((0, 0, w, 6)).resize((1, 1), Image.BOX).getpixel((0, 0))
    img = Image.new("RGB", (w, h), seam)
    d = ImageDraw.Draw(img)
    for y in range(top):
        d.line([(0, y), (w, y)], fill=tuple(round(c * (0.92 + 0.08 * y / top)) for c in seam))
    img.paste(land, (0, top))
    if region != "lantern":
        # a few clouds, peeking out from behind the frame: never under the caption
        for name, cx, cy, s in [("cloudBig", 0.05, 0.25, 0.34), ("cloudWide", 0.95, 0.37, 0.36), ("cloudSmall", 0.03, 0.5, 0.22)]:
            cloud = Image.open(os.path.join(SKY, name + ".png")).convert("RGBA")
            cloud = cloud.resize((round(w * s), round(cloud.height * w * s / cloud.width)), Image.LANCZOS)
            img.paste(cloud, (round(cx * w - cloud.width / 2), round(cy * h - cloud.height / 2)), cloud)
    return img


def caption(img, lines, size, top):
    """`Display`'s look: white letters, an ink outline, the outline again lower as a shadow."""
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, size)
    k = max(2, int(size * 0.075))
    drop = int(size * 0.09)
    y = top
    for i, line in enumerate(lines):
        fill = WHITE if i == 0 else GOLD
        w = d.textlength(line, font=font)
        x = (img.width - w) / 2
        d.text((x, y + drop), line, font=font, fill=INK, stroke_width=k, stroke_fill=INK)
        d.text((x, y), line, font=font, fill=fill, stroke_width=k, stroke_fill=INK)
        y += int(size * 1.18)


def framed(shot, width, bezel, radius):
    """The capture in a toy-ink bezel with rounded corners, and the shadow it casts."""
    h = round(shot.height * width / shot.width)
    screen = shot.convert("RGB").resize((width, h), Image.LANCZOS)
    W, H = width + bezel * 2, h + bezel * 2
    frame = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, W - 1, H - 1], radius=radius + bezel, fill=255)
    frame.paste(Image.new("RGBA", (W, H), INK + (255,)), (0, 0), m)
    sm = Image.new("L", (width, h), 0)
    ImageDraw.Draw(sm).rounded_rectangle([0, 0, width - 1, h - 1], radius=radius, fill=255)
    frame.paste(screen, (bezel, bezel), sm)
    shadow = Image.new("RGBA", (W + 160, H + 160), (0, 0, 0, 0))
    shadow.paste(Image.new("RGBA", (W, H), INK + (110,)), (80, 110), m)
    return frame, shadow.filter(ImageFilter.GaussianBlur(36))


def main():
    for out, (cw, ch), raw, csize, fw, ftop, bezel, radius in DEVICES:
        os.makedirs(os.path.join(ROOT, "store", out), exist_ok=True)
        for n, (name, region, l1, l2) in enumerate(SHOTS, 1):
            src = os.path.join(RAW, raw, name + ".png")
            if not os.path.exists(src):
                print("  missing", src)
                continue
            img = background(cw, ch, region).convert("RGBA")
            caption(img, [l1, l2], csize, int(ftop * 0.2))
            frame, shadow = framed(Image.open(src), fw, bezel, radius)
            x = (cw - frame.width) // 2
            img.alpha_composite(shadow, (x - 80, ftop - 80))
            img.alpha_composite(frame, (x, ftop))
            dest = os.path.join(ROOT, "store", out, f"{n}-{name.split('-', 1)[1]}.png")
            img.convert("RGB").save(dest, optimize=True)
            print("  ", os.path.relpath(dest, ROOT), img.size)


if __name__ == "__main__":
    main()
