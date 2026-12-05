"""
Redraw BOTH footer labels with the same font size/weight:
  Branch Head :          (left)
  Parent's Signature :   (right)
Keep shared underline Y, gaps before borders, borders uncut.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
BACKUP = ROOT / "page1.backup-parents-head.png"
OUT = ROOT / "page1.png"
EXISTING = ROOT.parents[2] / "existing-code" / "public" / "forms" / "page1.png"

LEFT_BORDER_SAFE = 24          # wipe/draw starts after left double-border
RIGHT_BORDER_SAFE = 698        # wipe/draw stops before right double-border
LEFT_LINE_END = 314            # original Branch Head underline end
RIGHT_LINE_END = 678           # gap before right border
FONT_PATH = r"C:\Windows\Fonts\arialbd.ttf"
FONT_SIZE = 15                 # same size/weight on both sides


def is_ink(rgb: tuple[int, int, int]) -> bool:
    r, g, b = rgb
    return r < 110 and g < 120 and b < 150 and (b >= r + 5 or r < 50)


def column_ink_span(im: Image.Image, x: int, y0: int, y1: int) -> int:
    ys = [y for y in range(y0, y1 + 1) if is_ink(im.getpixel((x, y)))]
    return (max(ys) - min(ys) + 1) if ys else 0


def find_text_bbox(im: Image.Image, x0: int, x1: int, y0: int, y1: int) -> tuple[int, int, int, int]:
    xs = [x for x in range(x0, x1 + 1) if column_ink_span(im, x, y0, y1) >= 4]
    if not xs:
        raise RuntimeError(f"No glyph columns in {(x0, x1, y0, y1)}")
    pts = [(x, y) for x in xs for y in range(y0, y1 + 1) if is_ink(im.getpixel((x, y)))]
    ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def find_underline_y(im: Image.Image, x0: int, x1: int, y0: int, y1: int) -> int:
    best_y, best_run = y0, 0
    for y in range(y0, y1 + 1):
        run = cur = 0
        for x in range(x0, x1 + 1):
            if is_ink(im.getpixel((x, y))):
                cur += 1
                run = max(run, cur)
            else:
                cur = 0
        if run > best_run:
            best_run, best_y = run, y
    return best_y


def dense_bottom(im: Image.Image, x0: int, x1: int, y0: int, y1: int, min_count: int = 30) -> int:
    bottom = y0
    for y in range(y0, y1):
        n = sum(1 for x in range(x0, x1 + 1) if is_ink(im.getpixel((x, y))))
        if n >= min_count:
            bottom = y
    return bottom


def label_right_edge(im: Image.Image, x0: int, x1: int, y0: int, y1: int) -> int:
    right = x0
    for x in range(x0, x1):
        if any(is_ink(im.getpixel((x, y))) for y in range(y0, y1)):
            right = x
    return right


def restore_borders(im: Image.Image, pristine: Image.Image, line_y: int) -> None:
    # Left vertical border
    im.paste(pristine.crop((0, 940, LEFT_BORDER_SAFE, 1010)), (0, 940))
    # Right vertical border (columns only — avoid old signature stub)
    im.paste(pristine.crop((702, 940, pristine.width, 1010)), (702, 940))
    for y in (line_y - 1, line_y, line_y + 1, line_y + 2):
        for x in range(RIGHT_LINE_END, 702):
            im.putpixel((x, y), (255, 255, 255))


def draw_label(
    im: Image.Image,
    draw: ImageDraw.ImageDraw,
    text: str,
    text_x: int,
    font: ImageFont.FreeTypeFont,
    ink: tuple[int, int, int],
    line_y: int,
    line_end: int,
    y0: int,
) -> None:
    bb = font.getbbox(text)
    # Shared baseline: letter bottoms 1px above underline
    target_bottom = line_y - 1
    text_y = target_bottom - bb[3]
    draw.text((text_x, text_y), text, fill=ink, font=font)

    probe = text_x + (bb[2] - bb[0]) + 2
    actual = dense_bottom(im, text_x, probe, y0, line_y, min_count=25)
    shift = target_bottom - actual
    if shift:
        # wipe only the label band (caller already cleared area; redraw clean)
        wipe_r = min(probe + 8, line_end)
        draw.rectangle((text_x - 2, y0 - 4, wipe_r, line_y - 1), fill=(255, 255, 255))
        text_y += shift
        draw.text((text_x, text_y), text, fill=ink, font=font)
        actual = dense_bottom(im, text_x, probe, y0, line_y, min_count=25)

    text_right = label_right_edge(im, text_x, line_end, y0, line_y)
    line_x0 = text_right + 6
    draw.line([(line_x0, line_y), (line_end, line_y)], fill=ink, width=2)
    print(f"  '{text}' text_y={text_y} bottom={actual} line {line_x0}->{line_end} @{line_y}")


def main() -> None:
    pristine = Image.open(BACKUP).convert("RGB")
    im = pristine.copy()
    y0, y1 = 955, 977

    left = find_text_bbox(im, 45, 200, y0, y1)
    right = find_text_bbox(im, 395, 560, y0, y1)
    lx0, ly0, lx1, ly1 = left
    rx0, ry0, rx1, ry1 = right
    line_y = find_underline_y(im, lx1 + 5, 360, y0, y1)
    print("left:", left, "right:", right, "line_y:", line_y)

    samples = []
    for y in range(ly0, ly1 + 1):
        for x in range(lx0, min(lx0 + 50, lx1 + 1)):
            c = im.getpixel((x, y))
            if is_ink(c):
                samples.append(c)
            if len(samples) >= 80:
                break
        if len(samples) >= 80:
            break
    ink = tuple(int(sum(c[i] for c in samples) / len(samples)) for i in range(3))
    print("ink:", ink)

    draw = ImageDraw.Draw(im)
    font = ImageFont.truetype(FONT_PATH, size=FONT_SIZE)
    print(f"font={FONT_PATH} size={FONT_SIZE} (same both sides)")

    # Clear BOTH label+underline strips (stay inside borders)
    draw.rectangle((LEFT_BORDER_SAFE, ly0 - 8, LEFT_LINE_END + 4, line_y + 6), fill=(255, 255, 255))
    draw.rectangle((rx0 - 16, ry0 - 8, RIGHT_BORDER_SAFE, line_y + 6), fill=(255, 255, 255))

    draw_label(im, draw, "Branch Head :", lx0, font, ink, line_y, LEFT_LINE_END, y0)
    draw_label(im, draw, "Parent's Signature :", rx0, font, ink, line_y, RIGHT_LINE_END, y0)

    restore_borders(im, pristine, line_y)

    for x in (14, 15, 19, 20, 703, 704, 707, 708):
        missing = [
            y
            for y in range(950, 985)
            if is_ink(pristine.getpixel((x, y))) and not is_ink(im.getpixel((x, y)))
        ]
        print(f"border x={x} missing={len(missing)}")

    im.save(OUT, format="PNG", optimize=True)
    print("saved", OUT)
    if EXISTING.parent.exists():
        im.save(EXISTING, format="PNG", optimize=True)
        print("synced", EXISTING)

    im.crop((30, 948, 720, 990)).save(ROOT / "_footer_after.png")
    im.crop((40, 948, 360, 985)).save(ROOT / "_cmp_left.png")
    im.crop((390, 948, 720, 985)).save(ROOT / "_cmp_right.png")


if __name__ == "__main__":
    main()
