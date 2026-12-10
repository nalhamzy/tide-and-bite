# Makes assets/og.png (1200x630) and assets/icon-180.png. Run once: python tools/make-images.py
# Needs Pillow. The outputs are committed, so the nightly build does not need Python.
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SEA, LIGHT, SUN, NAVY = (10, 106, 148), (159, 212, 234), (240, 165, 0), (8, 20, 31)


def font(size, bold=False):
    for name in (["segoeuib.ttf", "arialbd.ttf"] if bold else ["segoeui.ttf", "arial.ttf"]):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def wave(draw, w, y, amp, period, color, width, phase=0.0):
    pts = [(x, y + amp * math.sin(2 * math.pi * x / period + phase)) for x in range(0, w + 1, 4)]
    draw.line(pts, fill=color, width=width, joint="curve")


def icon(size):
    s = 4  # draw big, then shrink for smooth edges
    im = Image.new("RGBA", (size * s, size * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, size * s - 1, size * s - 1], radius=int(size * s * 0.22), fill=SEA)
    wave(d, size * s, size * s * 0.58, size * s * 0.07, size * s * 0.5, (255, 255, 255), int(size * s * 0.08))
    wave(d, size * s, size * s * 0.77, size * s * 0.05, size * s * 0.5, LIGHT, int(size * s * 0.065))
    r = size * s * 0.1
    cx, cy = size * s * 0.69, size * s * 0.28
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=SUN)
    return im.resize((size, size), Image.LANCZOS)


def og():
    w, h = 1200, 630
    im = Image.new("RGB", (w, h), NAVY)
    d = ImageDraw.Draw(im)
    for i, (col, amp, y, wd) in enumerate([(SEA, 26, 470, 10), (LIGHT, 20, 530, 8), ((30, 80, 110), 16, 585, 6)]):
        wave(d, w, y, amp, 420, col, wd, phase=i)
    d.ellipse([960, 70, 1060, 170], fill=SUN)
    im.paste(icon(120), (80, 80), icon(120))
    d.text((80, 230), "Tide & Bite", font=font(92, True), fill=(255, 255, 255))
    d.text((84, 345), "Tide charts and fishing times for the US coast", font=font(38), fill=LIGHT)
    d.text((84, 398), "NOAA data · rebuilt every night · few ads", font=font(30), fill=(147, 167, 184))
    return im


(ROOT / "assets").mkdir(exist_ok=True)
og().save(ROOT / "assets" / "og.png", optimize=True)
icon(180).save(ROOT / "assets" / "icon-180.png", optimize=True)
print("wrote assets/og.png and assets/icon-180.png")
