#!/usr/bin/env python3
"""Painted sheets in, game art out.

    python3 scripts/paint/cut.py            # everything
    python3 scripts/paint/cut.py town ui    # only these groups

Reads the paintings kept in assets/source/paint/ (paint.py is where they come
from) and writes the small images the game ships in assets/art/, plus src/art.ts,
the table the components read them through. Like the level bank and the sounds, the
output is baked: this script and the paintings are the source.

Needs Python 3 with Pillow, numpy and scipy. With the `imagequant` package as well,
sprites get a better 256-colour palette; without it Pillow's own is used.

What it does to a sheet:
  * finds the nine objects by their alpha, whatever gaps the painter left;
  * drops the faint haze a generated alpha channel leaves in the "empty" parts;
  * lays each on its own square, at one scale and on one spot;
  * casts its shadow, down and to the right, so every piece in the game is lit by
    the same sun — which is why the briefs ask for objects with no shadow at all.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

try:
    import imagequant
except ImportError:
    imagequant = None

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "assets", "source", "paint")
OUT = os.path.join(ROOT, "assets", "art")

# --- what is on each sheet -------------------------------------------------------
# In reading order. `name-2` is a second drawing of the same thing: the game picks
# between them by the square's hash. None is a painting nobody uses.

TOWN = {
    "village": ["house-1", "house-2", "house-3", "well-1", "garden-1", "fountain-1", "shop-1", "shop-2", "stall-1"],
    "farm": ["trees-1", "trees-2", "trees-3", "pond-1", "barn-1", "hay-1", "field-1", "sheep-1", "orchard-1"],
    "city": ["terrace-1", "terrace-2", "canal-1", "tower-1", "tower-2", "tower-3", "helipad-1", "beehives-1", "pumpkins-1"],
    "mountain": ["pines-1", "pines-2", "rocks-1", "rocks-2", "lake-1", "cabin-1", "cabin-2", "lavarock-1", "hotspring-1"],
    "coast": ["hut-1", "hut-2", "lighthouse-1", "boat-1", "boat-2", "umbrella-1", "palms-1", "tiki-1", "lagoon-1"],
    "warmcold": ["adobe-1", "adobe-2", "cactus-1", "mesa-1", "oasis-1", "chalet-1", "snowpines-1", "snowman-1", "rink-1"],
    "east": ["ice-1", "snowrocks-1", "lit-1", "lit-2", "lamps-1", "stonehouse-1", "cherry-1", "cherry-2", "teahouse-1"],
    "castle": ["koi-1", "turret-1", "turret-2", "keep-1", "maze-1", "windmill-1", "chapel-1", "bushes-1", "flowers-1"],
}
# Lying on the ground rather than standing on it: only a thin shadow.
FLAT = {"garden", "pond", "field", "canal", "lake", "hotspring", "lagoon", "oasis", "rink", "ice", "koi", "maze", "boat", "umbrella", "flowers"}

PROPS = {
    "a": ["fence", "sheep", "picket", "postbox", "crates", "stall", "railing", "reeds", "hydrant"],
    "b": ["bench", "pine", "signpost", "flags", "cairn", "bucket", "parasol", "appletree", "barrow"],
    "c": ["saguaro", "canyonrock", "palm", "torches", "snowman", "snowpine", "lanternpost", "lanterns", "lava"],
    "d": ["vent", "cherry", "stonelantern", "wall", "tower", "bush", None, "sunflowers", None],
}
SKY = ["balloonRed", "balloonBlue", "plane", "eagle", "glider", "gondola", "lantern", "dragon", "kitePink"]
AIR = ["cloudBig", "cloudWide", "cloudSmall", "moon"]
UI = {
    "ui": ["heart", "star", "bulb", "map", "calendar", "lock", "tools", "car", "flag"],
    "ui2": ["heartBroken", "flame", None, "clapper", "wand", "hand", "cottage", None, None],
}
# Where each backdrop's horizon came out, as a fraction of its height — measured
# off the painting, since the brief only asks for it.
BACKS = json.load(open(os.path.join(os.path.dirname(__file__), "horizons.json")))

SHADE = (24, 44, 40)


# --- tools --------------------------------------------------------------------------

def load(name):
    for ext in ("webp", "png"):
        p = os.path.join(SRC, f"{name}.{ext}")
        if os.path.exists(p):
            return Image.open(p)
    raise SystemExit(f"no painting called {name} in {SRC}")


def objects(im, cols=3, rows=3):
    """The sheet's objects in reading order, each cropped to itself, haze removed."""
    a = np.array(im.convert("RGBA"))
    alpha = a[..., 3].astype(int)
    alpha[alpha < 20] = 0
    solid = ndimage.binary_dilation(alpha > 60, iterations=5)
    label, n = ndimage.label(solid)
    ys, xs = np.where(alpha > 60)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    owner = np.full(n + 1, -1)
    big = np.bincount(label.ravel())
    for i, (cy, cx) in enumerate(ndimage.center_of_mass(solid, label, range(1, n + 1)), 1):
        if big[i] < 250:
            continue  # a speck
        c = min(cols - 1, max(0, int((cx - x0) / (x1 - x0 + 1) * cols)))
        r = min(rows - 1, max(0, int((cy - y0) / (y1 - y0 + 1) * rows)))
        owner[i] = r * cols + c
    out = []
    for k in range(cols * rows):
        mask = np.isin(label, np.where(owner == k)[0])
        if not mask.any():
            raise SystemExit(f"object {k + 1} is missing")
        one = a.copy()
        one[..., 3] = np.where(mask, alpha, 0)
        ys, xs = np.where(one[..., 3] > 0)
        out.append(Image.fromarray(one[ys.min():ys.max() + 1, xs.min():xs.max() + 1]))
    return out


def fit(im, w, h):
    """Scaled to fit a box, resampled with the colour weighted by its alpha."""
    k = min(w / im.width, h / im.height)
    size = (max(1, round(im.width * k)), max(1, round(im.height * k)))
    a = np.array(im).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    chans = [Image.fromarray(a[..., i]).resize(size, Image.LANCZOS) for i in range(4)]
    b = np.stack([np.array(c) for c in chans], -1)
    al = np.clip(b[..., 3:], 0, 255)
    b[..., :3] = np.where(al > 0.5, b[..., :3] / np.maximum(al, 0.5) * 255, 0)
    b[..., 3:] = al
    return Image.fromarray(np.clip(b, 0, 255).astype(np.uint8), "RGBA")


def cast(canvas, im, x, y, flat=False, strength=0.34):
    """Put `im` on the canvas with its shadow under it, thrown down and to the right."""
    w, h = canvas.size
    mask = Image.new("L", (w, h), 0)
    mask.paste(im.getchannel("A"), (x, y))
    if flat:
        k = h * 0.02
        shadow = mask.transform((w, h), Image.AFFINE, (1, 0, -k, 0, 1, -k * 1.3), Image.BICUBIC)
        shadow = shadow.filter(ImageFilter.GaussianBlur(h * 0.012))
    else:
        # A squashed, leaning copy hinged where the object meets the ground.
        ground = y + im.height * 0.93
        squash, lean = 0.38, 0.5
        # out(x, y) = in(x + lean·(y − g)/squash…, g + (y − g)/squash)
        shadow = mask.transform((w, h), Image.AFFINE, (1, lean / squash, -lean / squash * ground, 0, 1 / squash, ground - ground / squash), Image.BICUBIC)
        near = mask.transform((w, h), Image.AFFINE, (1, 0, -h * 0.012, 0, 1, -h * 0.025), Image.BICUBIC)
        shadow = Image.fromarray(np.maximum(np.array(shadow), (np.array(near) * 0.8).astype(np.uint8)))
        shadow = shadow.filter(ImageFilter.GaussianBlur(h * 0.016))
    # Faded out before the square's edge, or a long shadow ends in a ruled line.
    edge = np.clip((w - 1 - np.arange(w)) / (w * 0.2), 0, 1)
    layer = Image.new("RGBA", (w, h), SHADE + (0,))
    layer.putalpha(Image.fromarray((np.array(shadow) * edge * strength).astype(np.uint8)))
    canvas.alpha_composite(layer)
    canvas.alpha_composite(im, (x, y))
    return canvas


def save(im, path, colours=256):
    """A small PNG: 256 colours, alpha included."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if imagequant:
        im = imagequant.quantize_pil_image(im, dithering_level=0.8, max_colors=colours, min_quality=0, max_quality=95)
    else:
        im = im.quantize(colours, Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    im.save(path, optimize=True)


# --- the groups --------------------------------------------------------------------------

TOWN_PX = 208


def town():
    for sheet, names in TOWN.items():
        for name, im in zip(names, objects(load(f"town-{sheet}"))):
            flat = name.split("-")[0] in FLAT
            s = TOWN_PX
            box = 0.9 if flat else 0.86
            im = fit(im, s * box, s * box)
            # Standing pieces share a ground line a little above the square's foot,
            # with room to the right for the shadow.
            x = round((s - im.width) / 2 - (0 if flat else s * 0.03))
            y = round((s - im.height) / 2) if flat else round(s * 0.93 - im.height - max(0, s * 0.86 - im.height) * 0.35)
            canvas = cast(Image.new("RGBA", (s, s), SHADE + (0,)), im, max(0, x), y, flat)
            save(canvas, f"{OUT}/town/{name}.png")


def props():
    aspects = {}
    for sheet, names in PROPS.items():
        for name, im in zip(names, objects(load(f"props-{sheet}"))):
            if name is None:
                continue
            im = fit(im, 400, 300)
            pad = 12
            w, h = im.width + pad * 2, im.height + pad
            canvas = Image.new("RGBA", (w, h), SHADE + (0,))
            # Side-on, so the shadow is only a pool at its feet.
            pool = Image.new("L", (w, h), 0)
            feet = np.array(im.getchannel("A"))[-max(6, im.height // 10):].max(0)
            xs = np.where(feet > 80)[0]
            l, r = (xs.min(), xs.max()) if len(xs) else (0, im.width)
            yy, xx = np.mgrid[0:h, 0:w]
            d = ((xx - pad - (l + r) / 2) / ((r - l) / 2 + 10)) ** 2 + ((yy - (h - pad)) / 9) ** 2
            pool = Image.fromarray((np.clip(1.4 - d, 0, 1) * 88).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
            layer = Image.new("RGBA", (w, h), SHADE + (0,))
            layer.putalpha(pool)
            canvas.alpha_composite(layer)
            canvas.alpha_composite(im, (pad, 0))
            aspects[name] = round(w / h, 3)
            save(canvas, f"{OUT}/props/{name}.png")
    return aspects


def hue(im, turn):
    hsv = np.array(im.convert("RGB").convert("HSV"))
    hsv[..., 0] = (hsv[..., 0].astype(int) + turn) % 256
    rgb = Image.fromarray(hsv, "HSV").convert("RGB")
    rgb.putalpha(im.getchannel("A"))
    return rgb


def helmet(im):
    """The paraglider's pilot, in a yellow helmet. It was painted red, over a blue
    suit, and at the size it flies those two colours are somebody else's plumber."""
    low = int(im.height * 0.55)
    pilot = im.crop((0, low, im.width, im.height))
    a = np.array(pilot).astype(int)
    red = (a[..., 0] > 120) & (a[..., 1] < a[..., 0] * 0.52) & (a[..., 2] < a[..., 0] * 0.52)
    out = np.array(pilot)
    out[red] = np.array(hue(pilot, 32))[red]
    im = im.copy()
    im.paste(Image.fromarray(out), (0, low))
    return im


def sky():
    aspects = {}
    for name, im in zip(SKY, objects(load("sky"))):
        if name == "glider":
            im = helmet(im)
        im = fit(im, 330 if name == "plane" else 210, 210)
        aspects[name] = round(im.width / im.height, 3)
        save(im, f"{OUT}/sky/{name}.png")
        if name == "kitePink":
            save(hue(im, 140), f"{OUT}/sky/kiteBlue.png")
            aspects["kiteBlue"] = aspects[name]
    for name, im in zip(AIR, objects(load("air"), 2, 2)):
        im = fit(im, 200 if name == "moon" else 420, 300)
        aspects[name] = round(im.width / im.height, 3)
        save(im, f"{OUT}/sky/{name}.png")
        if name.startswith("cloud"):
            # The same clouds at dusk, for the warm skies.
            a = np.array(im).astype(np.float32)
            a[..., :3] = a[..., :3] * np.array([1.0, 0.86, 0.8])
            warm = name + "Warm"
            save(Image.fromarray(a.astype(np.uint8), "RGBA"), f"{OUT}/sky/{warm}.png")
            aspects[warm] = aspects[name]
    return aspects


def ui():
    for sheet, names in UI.items():
        for name, im in zip(names, objects(load(sheet))):
            if name is None:
                continue
            s = 300 if name == "hand" else 132
            im = fit(im, s, s)
            canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))
            canvas.alpha_composite(im, ((s - im.width) // 2, (s - im.height) // 2))
            save(canvas, f"{OUT}/ui/{name}.png")
            if name in ("heart", "star"):
                # Spent, or not earned yet: the same shape pressed into the paper.
                a = np.array(canvas).astype(np.float32)
                grey = a[..., :3].mean(-1, keepdims=True)
                a[..., :3] = np.array([176, 166, 176]) * (0.75 + 0.3 * grey / 255)
                a[..., 3] *= 0.5
                save(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA"), f"{OUT}/ui/{name}Off.png")


def car():
    """One white car, taken apart so the game can paint it: the panels as a mask to
    tint, and everything else — glass, lamps, tyres, outline, light and shade — on top."""
    im = load("car").convert("RGBA")
    a = np.array(im).astype(np.float32)
    a[..., 3][a[..., 3] < 20] = 0
    ys, xs = np.where(a[..., 3] > 60)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    rgb, alpha = a[..., :3], a[..., 3] / 255
    light = rgb.mean(-1) / 255
    colour = rgb.max(-1) - rgb.min(-1)
    # The panels: pale, and the same grey in every channel.
    panel = (np.clip((light - 0.42) / 0.16, 0, 1) * np.clip((44 - colour) / 18, 0, 1))
    solid = ndimage.binary_opening(panel > 0.5, iterations=2)
    label, _ = ndimage.label(solid)
    sizes = np.bincount(label.ravel())
    sizes[0] = 0
    keep = np.isin(label, np.where(sizes > 4000)[0])
    keep = ndimage.binary_dilation(keep, iterations=4)
    panel = panel * keep
    h, w = panel.shape
    # The roof is the panel over the cabin, between the two windscreens.
    yy, xx = np.mgrid[0:h, 0:w]
    u, v = xx / w, yy / h
    n = 5
    inside = (np.abs((u - 0.415) / 0.2) ** n + np.abs((v - 0.5) / 0.262) ** n)
    roof = np.clip((1.0 - inside) * 9, 0, 1) * panel
    bright = np.percentile(light[panel > 0.9], 82)
    dark = np.clip((bright - light) / bright * 1.25, 0, 1)
    shine = np.clip((light - 0.955) / 0.045, 0, 1) * 0.55
    # On the panels: black for the shading, white for the shine. Off them: the painting.
    on = np.zeros_like(a)
    pa = np.maximum(dark, shine)
    on[..., :3] = np.where((shine > dark)[..., None], 255, 20)
    on[..., 3] = pa
    top = np.zeros_like(a)
    p = panel[..., None]
    ta = on[..., 3] * panel + (1 - panel)
    top[..., :3] = (on[..., :3] * (on[..., 3:] * p) + rgb * (1 - p)) / np.maximum(ta[..., None], 1e-3)
    top[..., 3] = ta * alpha * 255
    out = {
        "body": np.dstack([np.full((h, w, 3), 255.0), panel * alpha * 255]),
        "roof": np.dstack([np.full((h, w, 3), 255.0), roof * alpha * 255]),
        "top": top,
    }
    for name, layer in out.items():
        im = Image.fromarray(np.clip(layer, 0, 255).astype(np.uint8), "RGBA")
        save(fit(im, 240, 240), f"{OUT}/car/{name}.png")
    return round(w / h, 3)


def backs():
    meta = {}
    for name, horizon in BACKS.items():
        im = load(f"back-{name}").convert("RGB")
        a = np.array(im).astype(np.float32)
        h, w = a.shape[:2]
        # The sky above the painting is drawn by the game, so the top row has to be
        # one colour, and the bottom row too: the land carries on below it.
        seam, foot = a[: h // 60].mean((0, 1)), a[-h // 40:].mean((0, 1))
        t = np.clip(np.arange(h) / (h * horizon * 0.55), 0, 1)[:, None, None]
        t = t * t * (3 - 2 * t)
        a = seam * (1 - t) + a * t
        b = np.clip((h - 1 - np.arange(h)) / (h * 0.09), 0, 1)[:, None, None]
        a = foot * (1 - b) + a * b
        os.makedirs(f"{OUT}/back", exist_ok=True)
        Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8)).save(f"{OUT}/back/{name}.jpg", quality=84, optimize=True, progressive=False)
        # The region's postcard on the map: the strip of the painting round its horizon.
        strip = Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8))
        y = int(h * horizon) - 150
        strip.crop((0, y, w, y + 236)).save(f"{OUT}/back/{name}-strip.jpg", quality=86, optimize=True, progressive=False)
        hexed = lambda c: "#" + "".join(f"{int(round(v)):02X}" for v in c)
        meta[name] = {"horizon": horizon, "seam": hexed(seam), "foot": hexed(foot)}
    return meta


def shade():
    """Light and shade the game lays over its own drawings: no painting needed."""
    os.makedirs(f"{OUT}/shade", exist_ok=True)

    def grey(value, alpha, name):
        a = np.dstack([value, value, value, alpha])
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA").save(f"{OUT}/shade/{name}.png", optimize=True)

    # A rounded face, lit from above: white fading out by the middle, then dark.
    y = np.linspace(0, 1, 64)[:, None].repeat(8, 1)
    up = np.clip(1 - y / 0.55, 0, 1) ** 1.3 * 82
    down = np.clip((y - 0.55) / 0.45, 0, 1) ** 1.6 * 34
    grey(np.where(up > down, 255, 20), np.maximum(up, down), "sheen")

    # The same for a disc: a crescent of light at the top left, shade at the foot.
    s = 160
    yy, xx = np.mgrid[0:s, 0:s] / (s - 1) * 2 - 1
    d = np.hypot(xx, yy)
    edge = np.clip((1 - d) * s / 3, 0, 1)
    lit = np.clip(1 - np.hypot(xx + 0.32, yy + 0.42) / 0.95, 0, 1) ** 1.2 * 105
    dim = np.clip(np.hypot(xx + 0.18, yy + 0.3) - 0.78, 0, 1) ** 1.4 * 150
    grey(np.where(lit > dim, 255, 20), np.maximum(lit, dim) * edge, "dome")

    # A soft round light, and a soft round shadow.
    glow = np.clip(1 - d, 0, 1) ** 1.7 * 255
    grey(np.full_like(d, 255), glow, "glow")
    grey(np.full_like(d, 20), np.clip(1 - d, 0, 1) ** 1.1 * 150, "pool")

    # The lawn's light: mown texture that never makes a shape, brighter towards the
    # sun, and the shadow the frame throws along the top and left edges.
    s = 512
    rng = np.random.default_rng(7)
    def noise(sigma, squash=1.0):
        n = ndimage.gaussian_filter(rng.standard_normal((s, s)), (sigma * squash, sigma), mode="wrap")
        return n / n.std()
    yy, xx = np.mgrid[0:s, 0:s] / (s - 1)
    tone = noise(9, 0.6) * 2.6 + noise(2.2, 0.7) * 2.6 + 6
    tone += (0.5 - (xx + yy) / 2) * 34
    tone = np.clip(tone, -60, 60)
    grey(np.where(tone > 0, 255, 16), np.abs(tone) * np.where(tone > 0, 1.25, 0.7), "lawn")


GROUPS = {"town": town, "props": props, "sky": sky, "ui": ui, "car": car, "back": backs, "shade": shade}

def table(facts):
    """src/art.ts: every picture the game ships, by what it is."""
    req = lambda path: f'require("../assets/art/{path}")'
    out = [
        "// GENERATED by `python3 scripts/paint/cut.py` — do not edit.",
        "//",
        "// Every painted picture the game ships, by what it is of. The paintings are in",
        "// assets/source/paint/ and the briefs they were painted from in scripts/paint/.",
        "",
        "/** A picture trimmed to its subject, and its width over its height. */",
        "export type Art = { src: number; aspect: number };",
        "",
        "/** The town, seen from above, a square each. More than one drawing of a thing is picked between by hash. */",
        "export const TOWN_ART = {",
    ]
    kinds = {}
    for names in TOWN.values():
        for n in names:
            kinds.setdefault(n.split("-")[0], []).append(n)
    for kind in sorted(kinds):
        out.append(f"  {kind}: [{', '.join(req(f'town/{n}.png') for n in sorted(kinds[kind]))}] as number[],")
    out += ["};", ""]
    for const, note, folder in (
        ("PROP_ART", "What stands on the near hill, side-on.", "props"),
        ("SKY_ART", "What crosses the sky.", "sky"),
    ):
        out += [f"/** {note} */", f"export const {const} = {{"]
        out += [f"  {n}: {{ src: {req(f'{folder}/{n}.png')} as number, aspect: {a} }}," for n, a in sorted(facts[folder].items())]
        out += ["};", ""]
    icons = sorted([n for n in UI["ui"] + UI["ui2"] if n] + ["heartOff", "starOff"])
    out += ["/** The things the game counts, sells and points with, square. */", "export const ICON_ART = {"]
    out += [f"  {n}: {req(f'ui/{n}.png')} as number," for n in icons]
    out += ["};", "", "/** One car in three layers: two to tint, and everything the paint doesn't touch. */", "export const CAR_ART = {"]
    out += [f"  {n}: {req(f'car/{n}.png')} as number," for n in ("body", "roof", "top")]
    out += [f"  aspect: {facts['car']},", "};", "", "/** Light and shade laid over what the game draws itself. */", "export const SHADE_ART = {"]
    out += [f"  {n}: {req(f'shade/{n}.png')} as number," for n in ("dome", "glow", "lawn", "pool", "sheen")]
    out += ["};", "", "/**", " * The landscapes: one a region, and the classic one for the screens with no region.", " * `horizon` is where the sky ends, as a fraction of the height; `seam` and `foot` are", " * the colours the picture ends in, for the sky above it and the land below; `strip` is", " * the band round the horizon, for the map.", " */", "export const BACK_ART = {"]
    for n, m in facts["back"].items():
        out.append(f'  {n}: {{ src: {req(f"back/{n}.jpg")} as number, strip: {req(f"back/{n}-strip.jpg")} as number, horizon: {m["horizon"]}, seam: "{m["seam"]}", foot: "{m["foot"]}" }},')
    out += ["};", "", "/** The shape of every landscape: its height over its width. */", f"export const BACK_TALL = {facts['backTall']};", ""]
    open(os.path.join(ROOT, "src", "art.ts"), "w").write("\n".join(out))


if __name__ == "__main__":
    want = sys.argv[1:] or list(GROUPS)
    cache = os.path.join(SRC, "facts.json")
    facts = json.load(open(cache)) if os.path.exists(cache) else {}
    for g in want:
        got = GROUPS[g]()
        if got is not None:
            facts[g] = got
        if g == "back":
            im = Image.open(f"{OUT}/back/classic.jpg")
            facts["backTall"] = round(im.height / im.width, 4)
        print("cut", g)
    os.makedirs(OUT, exist_ok=True)
    json.dump(facts, open(cache, "w"), indent=1, sort_keys=True)
    table(facts)
