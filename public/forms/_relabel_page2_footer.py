"""
Replace page2 bottom Name/Class/Div + Sign. of Principal boxes with
Branch Head / Parent's Signature (same font as page1 footer).
Keeps the rounded box borders and wave footer intact.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
BACKUP = ROOT / "page2.backup-before-footer.png"
OUT = ROOT / "page2.png"
EXISTING = ROOT.parents[2] / "existing-code" / "public" / "forms" / "page2.png"

FONT_PATH = r"C:\Windows\Fonts\arialbd.ttf"
FONT_SIZE = 15  # same as page1 footer labels

# Approximate interiors of the two rounded boxes (keep border strokes)
LEFT_INNER = (28, 858, 348, 914)
RIGHT_INNER = (382, 858, 696, 914)


def is_ink(rgb: tuple[int, int, int]) -> bool:
    r, g, b = rgb
    return r < 110 and g < 120 and b < 150 and (b >= r + 5 or r < 50)


def sample_ink(im: Image.Image) -> tuple[int, int, int]:
    # Sample from existing "Name :" area on backup
    samples = []
    for y in range(868, 886):
        for x in range(40, 100):
            c = im.getpixel((x, y))
            if is_ink(c):
                samples.append(c)
            if len(samples) >= 60:
                break
        if len(samples) >= 60:
            break
    if not samples:
        return (20, 40, 120)
    return tuple(int(sum(c[i] for c in samples) / len(samples)) for i in range(3))


def dense_bottom(im: Image.Image, x0: int, x1: int, y0: int, y1: int) -> int:
    bottom = y0
    for y in range(y0, y1):
        n = sum(1 for x in range(x0, x1 + 1) if is_ink(im.getpixel((x, y))))
        if n >= 20:
            bottom = y
    return bottom


def draw_boxed_label(
    im: Image.Image,
    draw: ImageDraw.ImageDraw,
    text: str,
    inner: tuple[int, int, int, int],
    font: ImageFont.FreeTypeFont,
    ink: tuple[int, int, int],
) -> tuple[int, int]:
    """Wipe inner, draw label + underline vertically centered. Returns (line_x0, line_y)."""
    x0, y0, x1, y1 = inner
    draw.rectangle(inner, fill=(255, 255, 255))

    bb = font.getbbox(text)
    text_h = bb[3] - bb[1]
    # Vertically center the label band inside the box
    mid = (y0 + y1) // 2
    line_y = mid + 4
    text_x = x0 + 10
    text_y = line_y - 1 - bb[3]
    draw.text((text_x, text_y), text, fill=ink, font=font)

    probe = text_x + (bb[2] - bb[0]) + 2
    actual = dense_bottom(im, text_x, probe, y0, line_y)
    shift = (line_y - 1) - actual
    if shift:
        draw.rectangle((text_x - 2, y0, min(probe + 10, x1 - 8), line_y - 1), fill=(255, 255, 255))
        text_y += shift
        draw.text((text_x, text_y), text, fill=ink, font=font)

    text_right = text_x
    for x in range(text_x, x1 - 10):
        if any(is_ink(im.getpixel((x, y))) for y in range(y0, line_y)):
            text_right = x

    line_x0 = text_right + 6
    line_x1 = x1 - 12
    draw.line([(line_x0, line_y), (line_x1, line_y)], fill=ink, width=2)
    print(f"'{text}' @ ({text_x},{text_y}) line {line_x0}->{line_x1} y={line_y} h≈{text_h}")
    return line_x0, line_y


def main() -> None:
    pristine = Image.open(BACKUP).convert("RGB")
    im = pristine.copy()
    ink = sample_ink(pristine)
    font = ImageFont.truetype(FONT_PATH, size=FONT_SIZE)
    draw = ImageDraw.Draw(im)
    print("ink:", ink, "font size:", FONT_SIZE)

    left_line = draw_boxed_label(im, draw, "Branch Head :", LEFT_INNER, font, ink)
    right_line = draw_boxed_label(im, draw, "Parent's Signature :", RIGHT_INNER, font, ink)
    print("lines:", left_line, right_line)

    im.save(OUT, format="PNG", optimize=True)
    print("saved", OUT)
    if EXISTING.parent.exists():
        im.save(EXISTING, format="PNG", optimize=True)
        print("synced", EXISTING)

    im.crop((20, 845, 710, 940)).save(ROOT / "_page2_boxes_after.png")
    im.crop((0, 820, im.width, im.height)).save(ROOT / "_page2_bottom_after.png")


if __name__ == "__main__":
    main()
