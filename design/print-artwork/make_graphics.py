"""Generates KOVENIK streetwear graphics as flat, 4-colour vector SVGs (no gradients, no live text).

Palette: black #0A0A0A, white #FFFFFF, grey #6B6B6B, red #D5001C.
Usage: python make_graphics.py <site_graphics_dir> <print_artwork_dir>
"""
import math
import os
import sys

BLACK, WHITE, GREY, RED = '#0A0A0A', '#FFFFFF', '#6B6B6B', '#D5001C'


def pts(points):
    return ' '.join(f'{x:.1f},{y:.1f}' for x, y in points)


# ---------------------------------------------------------------- block letters
# Each glyph lives in a W x H box with stroke thickness T; returned as a list of polygons (point lists).
def glyph(ch, W=50.0, H=70.0, T=15.0):
    if ch == 'K':
        # one closed outline: stem, upper arm, lower leg
        return [[(0, 0), (T, 0), (T, 26), (33, 0), (W, 0), (27, 36), (W, H), (33, H), (T, 46), (T, H), (0, H)]]
    if ch == 'O':
        return [[(0, 0), (W, 0), (W, H), (0, H), (0, 0), (T, T), (T, H - T), (W - T, H - T), (W - T, T), (T, T)]]
    if ch == 'V':
        return [[(0, 0), (T * 1.1, 0), (W / 2, H - T * 1.6), (W - T * 1.1, 0), (W, 0), (W / 2 + T * 0.55, H), (W / 2 - T * 0.55, H)]]
    if ch == 'E':
        return [
            [(0, 0), (W, 0), (W, T), (T, T), (T, H / 2 - T / 2), (W * 0.82, H / 2 - T / 2), (W * 0.82, H / 2 + T / 2),
             (T, H / 2 + T / 2), (T, H - T), (W, H - T), (W, H), (0, H)],
        ]
    if ch == 'N':
        # one closed outline; diagonal runs top-left to bottom-right (a regular N)
        return [[(0, 0), (T, 0), (W - T, 44), (W - T, 0), (W, 0), (W, H), (W - T, H), (T, 26), (T, H), (0, H)]]
    if ch == 'I':
        return [[(W / 2 - T / 2, 0), (W / 2 + T / 2, 0), (W / 2 + T / 2, H), (W / 2 - T / 2, H)]]
    raise ValueError(ch)


def word_polys(word, x, y, scale, gap=12.0):
    """Polygons for a word set in block letters, top-left at (x, y)."""
    out, cx = [], x
    for ch in word:
        W = 30.0 if ch == 'I' else 50.0
        for poly in glyph(ch, W=W):
            out.append([(cx + px * scale, y + py * scale) for px, py in poly])
        cx += (W + gap) * scale
    return out, cx - x - gap * scale


def word_width(word, scale, gap=12.0):
    return sum((30.0 if c == 'I' else 50.0) for c in word) * scale + gap * scale * (len(word) - 1)


def poly_svg(poly, fill, stroke=None, sw=0, extra=''):
    s = f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="miter" paint-order="stroke"' if stroke else ''
    # fill-rule evenodd so the O counter stays open
    return f'<polygon points="{pts(poly)}" fill="{fill}" fill-rule="evenodd"{s}{extra}/>'


# ---------------------------------------------------------------- 1. seamless geometric tile (site)
def geo_tile():
    """80x80, tileable on all edges, no focal point, transparent. Elements crossing an edge are repeated on the
    opposite edge so the seams match exactly."""
    S = 80
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">',
             '<title>KOVENIK seamless geometric pattern tile</title>']
    # grey 45-degree bands y = x + c, period 80 on both axes (drawn long and clipped by the viewBox)
    for c in (-120, -40, 40, 120):
        parts.append(f'<line x1="-20" y1="{-20 + c}" x2="{S + 20}" y2="{S + 20 + c}" stroke="{GREY}" stroke-width="10"/>')
    # red diamonds on the corners (each corner shows a quarter, so four tiles rebuild one diamond) and the centre
    def diamond(cx, cy, r, fill):
        return f'<polygon points="{cx},{cy - r} {cx + r},{cy} {cx},{cy + r} {cx - r},{cy}" fill="{fill}" stroke="{BLACK}" stroke-width="3"/>'
    for cx, cy in ((0, 0), (S, 0), (0, S), (S, S)):
        parts.append(diamond(cx, cy, 11, RED))
    parts.append(diamond(40, 40, 11, RED))
    # white squares sitting on the grey bands
    for cx, cy in ((20, 60), (60, 20)):
        parts.append(f'<rect x="{cx - 6}" y="{cy - 6}" width="12" height="12" fill="{WHITE}" stroke="{BLACK}" stroke-width="3" transform="rotate(45 {cx} {cy})"/>')
    parts.append('</svg>')
    return '\n'.join(parts)


# ---------------------------------------------------------------- 2. bold layered abstract (print)
def star(cx, cy, r_out, r_in, n=5, rot=-90):
    p = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(rot + i * 180 / n)
        p.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return p


def abstract_layers():
    W, H = 3600, 4200  # 12 x 14 in at 300 ppi
    cx, cy = W / 2, H / 2
    O = 44  # heavy outline weight
    g = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
         '<title>KOVENIK print: layered abstract (bold streetwear graphic)</title>']
    # back layer: big grey disc, offset hard black shadow
    g.append(f'<circle cx="{cx + 70}" cy="{cy + 70}" r="1250" fill="{BLACK}"/>')
    g.append(f'<circle cx="{cx}" cy="{cy}" r="1250" fill="{GREY}" stroke="{BLACK}" stroke-width="{O}"/>')
    # grey disc speed lines (white bars cut across the lower half)
    for i, yy in enumerate((cy + 380, cy + 560, cy + 740)):
        half = math.sqrt(max(1250 ** 2 - (yy - cy) ** 2, 0)) - 60
        g.append(f'<rect x="{cx - half}" y="{yy}" width="{2 * half}" height="{70 - i * 15}" fill="{WHITE}"/>')
    # red tilted slab
    slab = [(cx - 1350, cy - 520), (cx + 1180, cy - 980), (cx + 1380, cy + 120), (cx - 1150, cy + 580)]
    g.append(f'<polygon points="{pts([(x + 60, y + 60) for x, y in slab])}" fill="{BLACK}"/>')
    g.append(poly_svg(slab, RED, BLACK, O))
    # white lightning shard on top
    bolt = [(cx - 260, cy - 1500), (cx + 420, cy - 1500), (cx + 80, cy - 420), (cx + 560, cy - 420),
            (cx - 380, cy + 1150), (cx - 120, cy + 180), (cx - 620, cy + 180)]
    g.append(f'<polygon points="{pts([(x + 60, y + 60) for x, y in bolt])}" fill="{BLACK}"/>')
    g.append(poly_svg(bolt, WHITE, BLACK, O))
    # block wordmark across the slab (geometric block letters; not the brand logo)
    word = 'KOVENIK'
    sc = 4.2
    ww = word_width(word, sc)
    polys, _ = word_polys(word, cx - ww / 2, cy + 1400, sc)
    for p in polys:
        g.append(poly_svg([(x + 36, y + 36) for x, y in p], BLACK))
    for p in polys:
        g.append(poly_svg(p, WHITE, BLACK, 28))
    # accents: stars + dots + bars
    for sx, sy, r in ((cx - 1350, cy - 1250, 210), (cx + 1380, cy + 1000, 170), (cx + 1420, cy - 1300, 120)):
        g.append(poly_svg(star(sx, sy, r, r * 0.42), RED, BLACK, 26))
    for dx, dy in ((cx - 1500, cy + 900), (cx - 1420, cy + 1040), (cx + 1100, cy - 1650)):
        g.append(f'<circle cx="{dx}" cy="{dy}" r="48" fill="{BLACK}"/>')
    for i in range(4):
        g.append(f'<rect x="{cx + 900 + i * 110}" y="{cy + 1780}" width="60" height="200" fill="{GREY}" stroke="{BLACK}" stroke-width="18"/>')
    g.append('</svg>')
    return '\n'.join(g)


# ---------------------------------------------------------------- 3. varsity crest (print)
def varsity_crest():
    W, H = 3600, 4200
    cx = W / 2
    O = 40
    g = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
         '<title>KOVENIK print: vintage varsity crest</title>']
    top, bottom, half = 500, 3500, 1250

    def shield(inset):
        t, b, h = top + inset, bottom - inset * 1.4, half - inset
        p = [(cx - h, t), (cx + h, t), (cx + h, t + 1500 - inset * 0.3)]
        for i in range(1, 25):  # curved lower half down to the point
            a = i / 24
            p.append((cx + h * (1 - a) * math.cos(a * math.pi / 2.6), t + 1500 - inset * 0.3 + (b - (t + 1500 - inset * 0.3)) * math.sin(a * math.pi / 2)))
        p.append((cx, b))
        mirrored = [(2 * cx - x, y) for x, y in reversed(p[2:-1])]
        return p + mirrored

    g.append(f'<polygon points="{pts([(x + 70, y + 70) for x, y in shield(0)])}" fill="{BLACK}"/>')
    g.append(poly_svg(shield(0), BLACK, BLACK, O))
    g.append(poly_svg(shield(70), WHITE))
    g.append(poly_svg(shield(140), RED))
    # varsity stripes (white / grey) across the top of the shield
    for i, col in enumerate((WHITE, GREY, WHITE)):
        y = top + 230 + i * 120
        g.append(f'<rect x="{cx - half + 140}" y="{y}" width="{2 * (half - 140)}" height="70" fill="{col}"/>')
    # giant block K monogram with grey drop and white outline
    sc = 24
    kw, kh = 50 * sc, 70 * sc
    kx, ky = cx - kw / 2, 1180
    for p in glyph('K'):
        g.append(poly_svg([(kx + x * sc + 90, ky + y * sc + 90) for x, y in p], GREY, BLACK, 30))
    for p in glyph('K'):
        g.append(poly_svg([(kx + x * sc, ky + y * sc) for x, y in p], WHITE, BLACK, O))
    # stars either side of the monogram
    for sx in (cx - 900, cx + 900):
        g.append(poly_svg(star(sx, 1700, 150, 62), WHITE, BLACK, 24))
    # ribbon banner with the word
    rb_y, rb_h = 3080, 520
    left = [(cx - 1650, rb_y + 120), (cx - 1300, rb_y + 120), (cx - 1300, rb_y + rb_h + 120), (cx - 1650, rb_y + rb_h + 120), (cx - 1500, rb_y + rb_h / 2 + 120)]
    right = [(2 * cx - x, y) for x, y in left]
    for tail in (left, right):
        g.append(poly_svg(tail, GREY, BLACK, 30))
    band = [(cx - 1350, rb_y), (cx + 1350, rb_y), (cx + 1350, rb_y + rb_h), (cx - 1350, rb_y + rb_h)]
    g.append(f'<polygon points="{pts([(x + 50, y + 50) for x, y in band])}" fill="{BLACK}"/>')
    g.append(poly_svg(band, BLACK, BLACK, O))
    word = 'KOVENIK'
    s2 = 4.6
    ww = word_width(word, s2)
    polys, _ = word_polys(word, cx - ww / 2, rb_y + (rb_h - 70 * s2) / 2, s2)
    for p in polys:
        g.append(poly_svg(p, WHITE))
    g.append('</svg>')
    return '\n'.join(g)


if __name__ == '__main__':
    site_dir, print_dir = sys.argv[1], sys.argv[2]
    os.makedirs(site_dir, exist_ok=True)
    os.makedirs(print_dir, exist_ok=True)
    files = {
        os.path.join(site_dir, 'kv-geo-tile.svg'): geo_tile(),
        os.path.join(print_dir, 'kv-print-abstract-layers.svg'): abstract_layers(),
        os.path.join(print_dir, 'kv-print-varsity-crest.svg'): varsity_crest(),
    }
    for path, svg in files.items():
        with open(path, 'w', encoding='utf-8') as f:
            f.write(svg + '\n')
        print(path, len(svg))
