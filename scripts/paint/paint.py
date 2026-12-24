#!/usr/bin/env python3
"""The painter: briefs in, masters out.

    python3 scripts/paint/paint.py             # what is missing
    python3 scripts/paint/paint.py ui2 car     # these again, over the old ones
    python3 scripts/paint/paint.py --list

Sends each brief in briefs.py to Codex's image tool (through the codex-image skill's
script; CODEX_IMAGE says where it is) and keeps the result in assets/source/paint/ as
WebP. Then run cut.py, which turns the masters into what the game ships.

Unlike the levels and the sounds, a painting can't be rebuilt: ask twice and you get
two different pictures. So the masters are kept in the repo, nothing here runs as part
of a build, and one that exists is only painted over by name. Paintings count against
the ChatGPT plan Codex is signed in to.

A sheet that comes back with a haze where it should be empty is painted again: cut.py
finds the objects by what is transparent between them.
"""
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
from briefs import JOBS, SOURCE

OUT = os.path.join(SOURCE, "paint")
CODEX_IMAGE = os.environ.get("CODEX_IMAGE") or os.path.expanduser("~/.claude/skills/codex-image/scripts/codex_image.py")
TRIES = 4
AT_ONCE = 5


def is_clear(im):
    """Really cut out: a good part of it empty, and hardly anything half there."""
    if im.mode != "RGBA":
        return False
    a = np.array(im.getchannel("A"))
    return (a == 0).mean() > 0.3 and ((a > 20) & (a < 180)).mean() < 0.03


def as_png(path, folder):
    """The painter takes PNGs; the masters are WebP."""
    if path.endswith(".png"):
        return path
    out = os.path.join(folder, os.path.basename(path) + ".png")
    if not os.path.exists(out):
        Image.open(path).save(out)
    return out


def paint(name):
    job = JOBS[name]
    with tempfile.TemporaryDirectory() as folder:
        raw = os.path.join(folder, "out.png")
        cmd = [sys.executable, CODEX_IMAGE, "-", "-o", raw, "-a", job.get("shape", "square")]
        if job.get("clear"):
            cmd.append("-t")
        for ref in job["refs"]:
            cmd += ["-i", as_png(ref, folder)]
        for _ in range(TRIES):
            if os.path.exists(raw):
                os.remove(raw)
            run = subprocess.run(cmd, input=job["brief"], text=True, capture_output=True)
            if not os.path.exists(raw):
                said = (run.stderr or run.stdout).strip().splitlines()
                return f"{name}: nothing came back. {said[-1][:200] if said else ''}"
            im = Image.open(raw)
            if job.get("clear"):
                if not is_clear(im):
                    continue
                im.putalpha(im.getchannel("A").point(lambda v: 0 if v < 20 else v))
            im.save(os.path.join(OUT, name + ".webp"), quality=92, method=6)
            return f"{name}: painted"
    return f"{name}: still hazy after {TRIES} tries, left as it was"


def main():
    args = sys.argv[1:]
    if "--list" in args:
        print("\n".join(JOBS))
        return
    unknown = [a for a in args if a not in JOBS]
    if unknown:
        sys.exit(f"No such painting: {', '.join(unknown)} (--list names them)")
    names = args or [n for n in JOBS if not os.path.exists(os.path.join(OUT, n + ".webp"))]
    if not names:
        print("Nothing missing. Name a painting to paint it again.")
        return
    # The two sheets others copy go first.
    first = [n for n in names if n in ("town-village", "ui")]
    for batch in (first, [n for n in names if n not in first]):
        with ThreadPoolExecutor(AT_ONCE) as pool:
            for line in pool.map(paint, batch):
                print(line, flush=True)


if __name__ == "__main__":
    main()
