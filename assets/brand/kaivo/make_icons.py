# Draws every Kaivo icon (concept A · Moment K) directly with Pillow, 4x supersampled, so there are no
# browser artefacts (the first export had scrollbar strips on the right/bottom edges).
# Usage (from repo root): python assets/brand/kaivo/make_icons.py
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).parent / 'export'
FOREST, MINT, CREAM = (6, 62, 43, 255), (123, 229, 154, 255), (242, 239, 230, 255)
SS = 4  # supersampling


def mark(size, bg='round', simple=False, scale=1.0):
    """bg: 'round' rounded tile, 'square' full-bleed tile, 'none' transparent. scale shrinks the glyph (safe zone)."""
    S = size * SS
    k = S / 96  # the mark is designed on a 96-unit grid
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if bg == 'round':
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(26 * k), fill=FOREST)
    elif bg == 'square':
        d.rectangle((0, 0, S, S), fill=FOREST)
    off = 48 - 48 * scale

    def p(x, y):
        return ((off + x * scale) * k, (off + y * scale) * k)

    def line(a, b, w, c):
        (x1, y1), (x2, y2) = p(*a), p(*b)
        r = w * scale * k / 2
        d.line((x1, y1, x2, y2), fill=c, width=int(r * 2))
        for x, y in ((x1, y1), (x2, y2)):
            d.ellipse((x - r, y - r, x + r, y + r), fill=c)

    if simple:
        for a, b in (((32, 24), (32, 72)), ((38, 50), (62, 26)), ((44, 52), (64, 72))):
            line(a, b, 14, MINT)
    else:
        line((32, 24), (32, 72), 10, MINT)
        line((38, 50), (62, 26), 10, CREAM)
        line((44, 52), (64, 72), 10, CREAM)
        cx, cy = p(68, 24)
        r = 7 * scale * k
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=MINT)
    return im.resize((size, size), Image.LANCZOS)


JOBS = {
    'icon.png': (1024, dict(bg='square')),
    'store-icon-512.png': (512, dict(bg='square')),
    'adaptive-icon.png': (1024, dict(bg='none', scale=0.72)),
    'splash.png': (240, dict(bg='round')),
    'mark-1024.png': (1024, dict(bg='round')),
    'favicon.png': (96, dict(bg='round', simple=True)),
    'favicon-48.png': (48, dict(bg='round', simple=True)),
    'favicon-32.png': (32, dict(bg='round', simple=True)),
    'favicon-16.png': (16, dict(bg='round', simple=True)),
}
for name, (size, opt) in JOBS.items():
    img = mark(size, **opt)
    if opt.get('bg') == 'square':
        img = img.convert('RGB')
    img.save(OUT / name)
mark(48, bg='round', simple=True).save(OUT / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
print('icons written to', OUT)
