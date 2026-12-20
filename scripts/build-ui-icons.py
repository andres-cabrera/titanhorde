#!/usr/bin/env python3
"""Íconos del lobby al estilo del kit de Andrés (v0.35): pixel art propio, con volumen.

Cada pieza se arma con formas simples sobre una grilla chica; el volumen sale de un relieve (distancia al
borde de cada pieza) iluminado desde arriba a la izquierda, y el color de rampas de la paleta de la guía
(oro, bronce, marfil, rojo HORDE). Contorno #0B0612 como el logo. Sin dibujos de terceros.

    python3 scripts/build-ui-icons.py   -> public/assets/ui/icono-*.png
"""
import math
import os

import numpy as np
from PIL import Image
from scipy import ndimage

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'ui')
INK = (0x0B, 0x06, 0x12, 255)


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


RAMPS = {
    # oscuro -> claro, de la paleta de la guía
    'gold': ['#4a2a22', '#754837', '#88503B', '#B27755', '#BB825C', '#CC9770', '#FFBA64', '#FFD39A', '#FFF1D5'],
    'steel': ['#1f1828', '#352c42', '#4f465e', '#6f6680', '#958aa0', '#c0b4bc', '#e7dcd6', '#FFF1D5'],
    'red': ['#2D0A0C', '#5B2223', '#712729', '#8E3435', '#AD3839', '#B34E4B', '#E37665'],
    'ivory': ['#5a4038', '#88503B', '#B27755', '#CC9770', '#E7CBB2', '#FFE7C8', '#FFF1D5'],
    'green': ['#0c2219', '#163a28', '#215234', '#2f6a3e', '#47864a', '#6fa85a', '#a3c977'],
    'dark': ['#0B0612', '#140c1c', '#1A1425', '#261A2F', '#352844'],
    'violet': ['#1A1425', '#261A2F', '#352844', '#48304C', '#6a4a72', '#9a78a4'],
}


class Icon:
    def __init__(self, n):
        self.n = n
        self.parts = []  # (mask, ramp, opts)

    def grid(self):
        y, x = np.mgrid[0:self.n, 0:self.n]
        return x + 0.5, y + 0.5

    def add(self, mask, ramp, bevel=2.0, dome=False, bias=0.0, flat=None):
        self.parts.append((mask.astype(bool), ramp, dict(bevel=bevel, dome=dome, bias=bias, flat=flat)))

    def render(self, light=(-0.7, -0.9, 1.0), outline=True, scale=1):
        n = self.n
        img = np.zeros((n, n, 4), np.uint8)
        owner = -np.ones((n, n), int)
        lx, ly, lz = light
        ln = math.sqrt(lx * lx + ly * ly + lz * lz)
        lx, ly, lz = lx / ln, ly / ln, lz / ln
        for i, (m, ramp, o) in enumerate(self.parts):
            if not m.any():
                continue
            cols = [hexc(c) for c in RAMPS[ramp]]
            if o['flat'] is not None:
                for yy, xx in zip(*np.nonzero(m)):
                    img[yy, xx] = cols[o['flat']]
                    owner[yy, xx] = i
                continue
            d = ndimage.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1]
            h = np.clip(d / o['bevel'], 0, 1)
            if o['dome']:
                h = np.sqrt(h)
            gy, gx = np.gradient(h)
            nx, ny, nz = -gx * 2.2, -gy * 2.2, np.ones_like(h)
            nl = np.sqrt(nx * nx + ny * ny + nz * nz)
            lit = (nx * lx + ny * ly + nz * lz) / nl
            # lit ~ 0.55 plano; bordes hacia la luz suben, los otros bajan
            # plano en el medio de la rampa (oro envejecido), bordes hacia la luz al oro de título, los otros al bronce
            t = np.clip(0.42 + (lit - 0.66) * 1.9 + o['bias'], 0, 0.999)
            idx = (t * len(cols)).astype(int)
            for yy, xx in zip(*np.nonzero(m)):
                img[yy, xx] = cols[idx[yy, xx]]
                owner[yy, xx] = i
        if outline:
            filled = owner >= 0
            # contorno de afuera
            grown = ndimage.binary_dilation(filled, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])
            ring = grown & ~filled
            img[ring] = INK
            # separación entre piezas: la de abajo pierde su borde donde toca a la de arriba
            for yy in range(n):
                for xx in range(n):
                    o = owner[yy, xx]
                    if o < 0:
                        continue
                    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                        y2, x2 = yy + dy, xx + dx
                        if 0 <= y2 < n and 0 <= x2 < n and owner[y2, x2] > o and self.parts[owner[y2, x2]][2].get('sep', True):
                            img[yy, xx] = INK
                            break
        im = Image.fromarray(img, 'RGBA')
        if scale > 1:
            im = im.resize((n * scale, n * scale), Image.NEAREST)
        return im


def sword_frame(x, y, ox, oy, ang):
    """Coordenadas (u a lo largo de la hoja, v a lo ancho) de una espada con el centro de la cruz en (ox, oy)."""
    c, s = math.cos(ang), math.sin(ang)
    dx, dy = x - ox, y - oy
    return dx * c + dy * s, -dx * s + dy * c


def swords():
    ic = Icon(32)
    x, y = ic.grid()
    for k, (ox, oy, ang) in enumerate(((9.0, 23.0, -math.pi / 4), (23.0, 23.0, -3 * math.pi / 4))):
        u, v = sword_frame(x, y, ox, oy, ang)
        L = 20.5
        w = np.where(u < L - 6, 2.2, 2.2 * np.clip((L - u) / 6, 0, 1) - 0.25)
        blade = (u > 0.5) & (u < L) & (np.abs(v) <= w)
        fuller = blade & (np.abs(v) < 0.6) & (u > 2) & (u < L - 5)
        guard = (u > -1.2) & (u <= 0.8) & (np.abs(v) <= 4.8 - np.clip(u, 0, 1) * 0.0)
        guard |= (u > -1.9) & (u <= 1.6) & (np.abs(v) <= 1.5)
        grip = (u > -5.2) & (u <= -1.4) & (np.abs(v) <= 1.2)
        pom = (u + 6.6) ** 2 + v ** 2 <= 2.0 ** 2
        ic.add(blade, 'steel', bevel=1.6, bias=0.12)
        ic.add(fuller, 'steel', flat=5)
        ic.parts[-1][2]['sep'] = False
        ic.add(grip, 'red', bevel=1.2, bias=0.05)
        ic.add(guard, 'gold', bevel=1.4, bias=0.05)
        ic.add(pom, 'gold', bevel=1.6, dome=True, bias=0.05)
    return ic.render()


def helmet():
    ic = Icon(32)
    x, y = ic.grid()
    cx = 15.5
    # penacho rojo que cae hacia atrás
    plume = ((x - 19) ** 2 / 9 ** 2 + (y - 6.5) ** 2 / 4.6 ** 2 <= 1) & (x > 12) & (y < 9.5)
    plume |= ((x - 26.2) ** 2 / 2.6 ** 2 + (y - 9.5) ** 2 / 4.4 ** 2 <= 1) & (x > 24)
    ic.add(plume, 'red', bevel=2.2, dome=True, bias=0.08)
    # yelmo: cúpula + cuerpo + barbilla
    dome_ = ((x - cx) ** 2 / 9.5 ** 2 + (y - 15) ** 2 / 9 ** 2 <= 1) & (y <= 15)
    body = (np.abs(x - cx) <= 9.5 - np.clip((y - 22) * 0.9, 0, 9)) & (y > 14.9) & (y <= 28)
    helm = dome_ | body
    ic.add(helm, 'gold', bevel=4.5, dome=True, bias=0.1)
    # cresta central
    crest = (np.abs(x - cx) <= 0.9) & (y >= 6.5) & (y <= 27)
    ic.add(crest, 'gold', bevel=1, bias=0.25)
    ic.parts[-1][2]['sep'] = False
    # visera: ranura oscura en T
    slit = ((np.abs(y - 16.5) <= 0.9) & (np.abs(x - cx) <= 7.2)) | ((np.abs(x - cx) <= 0.9) & (y >= 16) & (y <= 23))
    ic.add(slit & helm, 'dark', flat=0)
    ic.parts[-1][2]['sep'] = False
    # agujeros de respiración
    holes = np.zeros_like(helm)
    for hx, hy in ((11.5, 20.5), (11.5, 22.5), (19.5, 20.5), (19.5, 22.5)):
        holes |= (np.abs(x - hx) < 0.6) & (np.abs(y - hy) < 0.6)
    ic.add(holes, 'dark', flat=1)
    ic.parts[-1][2]['sep'] = False
    # botón de "reproducir" (la demo juega sola): gema roja redonda con triángulo marfil
    badge = (x - 25.5) ** 2 + (y - 26) ** 2 <= 5.3 ** 2
    ic.add(badge, 'red', bevel=2.5, dome=True, bias=0.05)
    tri = (x >= 23.4) & (x <= 28.6) & (np.abs(y - 26) <= (28.6 - x) * 0.62)
    ic.add(tri & badge, 'ivory', flat=6)
    return ic.render()


Z_GLYPHS = {
    7: ["1111111", "0000011", "0000110", "0001100", "0011000", "0110000", "1111111"],
    5: ["11111", "00011", "00110", "01100", "11111"],
    4: ["1111", "0011", "0110", "1111"],
}


def afk():
    ic = Icon(32)
    x, y = ic.grid()
    # luna creciente marfil
    moon = ((x - 11) ** 2 + (y - 19) ** 2 <= 9.5 ** 2) & ((x - 16) ** 2 + (y - 15.5) ** 2 > 8 ** 2)
    ic.add(moon, 'ivory', bevel=2.5, dome=True, bias=0.05)
    # tres Z doradas que suben
    zs = np.zeros((32, 32), bool)
    for size, ox, oy in ((7, 17, 13), (5, 24, 7), (4, 27, 1)):
        g = Z_GLYPHS[size]
        for r, row in enumerate(g):
            for col, ch in enumerate(row):
                if ch == '1':
                    zs[oy + r, ox + col] = True
        # trazo grueso: la Z de dos píxeles de ancho en la grande
        if size == 7:
            for r, row in enumerate(g):
                for col, ch in enumerate(row):
                    if ch == '1' and 0 < r < 6 and ox + col - 1 >= 0:
                        zs[oy + r, ox + col - 1] = True
            zs[oy + 1, ox:ox + 7] = True
            zs[oy + 5, ox:ox + 7] = True
    ic.add(zs, 'gold', bevel=1.2, bias=0.15)
    return ic.render()


def cart():
    ic = Icon(32)
    x, y = ic.grid()
    # canasta: trapecio
    top, bot = 9.0, 21.0
    left = lambda yy: 6.5 + (yy - top) * 0.28
    right = lambda yy: 27.5 - (yy - top) * 0.12
    basket = (y >= top) & (y <= bot) & (x >= left(y)) & (x <= right(y))
    inner = (y >= top + 2) & (y <= bot - 2) & (x >= left(y) + 2) & (x <= right(y) - 2)
    frame = basket & ~inner
    # varillas de la rejilla
    grid_ = inner & ((np.abs(((x - 7.0) % 4.5) - 0.5) < 0.6) | (np.abs(y - 15) < 0.6))
    ic.add(inner, 'violet', flat=2)
    ic.add(frame | grid_, 'gold', bevel=1.1, bias=0.1)
    # manija: palo que sube a la izquierda
    # manija: de la esquina de la canasta sube en diagonal hacia arriba a la izquierda
    handle = (np.abs((x - 6.8) - (y - 9.5) * 0.75) <= 0.9) & (y >= 3.2) & (y <= 10)
    grip = (x >= 0.6) & (x <= 4.4) & (y >= 2.2) & (y <= 4.4)
    ic.add(handle, 'gold', bevel=1, bias=0.05)
    ic.add(grip, 'red', bevel=1.2, bias=0.05)
    # base y ruedas
    base = (y >= 22.2) & (y <= 23.8) & (x >= 9.5) & (x <= 27)
    ic.add(base, 'gold', bevel=1, bias=0.0)
    for wx in (12.5, 24.0):
        wheel = (x - wx) ** 2 + (y - 27) ** 2 <= 2.9 ** 2
        ic.add(wheel, 'steel', bevel=1.5, dome=True, bias=-0.1)
        hub = (x - wx) ** 2 + (y - 27) ** 2 <= 0.9 ** 2
        ic.add(hub, 'gold', flat=6)
        ic.parts[-1][2]['sep'] = False
    # moneda dorada adentro
    coin = (x - 19.5) ** 2 + (y - 12.5) ** 2 <= 3.6 ** 2
    ic.add(coin, 'gold', bevel=1.8, dome=True, bias=0.1)
    return ic.render()


def lock():
    ic = Icon(32)
    x, y = ic.grid()
    cx = 16
    ring = ((x - cx) ** 2 + (y - 12) ** 2 <= 7 ** 2) & ((x - cx) ** 2 + (y - 12) ** 2 >= 4.2 ** 2) & (y <= 13)
    legs = (y > 12) & (y <= 16) & (((x >= cx - 7) & (x <= cx - 4.2)) | ((x >= cx + 4.2) & (x <= cx + 7)))
    ic.add(ring | legs, 'steel', bevel=1.4, bias=0.05)
    body = (x >= cx - 9) & (x <= cx + 9) & (y >= 15) & (y <= 28)
    ic.add(body, 'gold', bevel=3.5, dome=True, bias=0.08)
    hole = (((x - cx) ** 2 + (y - 20) ** 2 <= 1.9 ** 2) | ((np.abs(x - cx) <= 0.8) & (y >= 20) & (y <= 24.5)))
    ic.add(hole, 'dark', flat=0)
    ic.parts[-1][2]['sep'] = False
    return ic.render()


def tree():
    ic = Icon(24)
    x, y = ic.grid()
    cx = 12
    tiers = np.zeros((24, 24), bool)
    for top, bot, half in ((4, 10, 5.0), (7.5, 14.5, 7.5), (11.5, 19.5, 10.0)):
        tiers |= (y >= top) & (y <= bot) & (np.abs(x - cx) <= (y - top) / (bot - top) * half + 0.6)
    trunk = (np.abs(x - cx) <= 1.6) & (y > 19.4) & (y <= 22.5)
    ic.add(trunk, 'gold', bevel=1, bias=-0.15)
    ic.add(tiers, 'green', bevel=2.2, dome=True, bias=0.05)
    # adornos: rojos y dorados
    orn = []
    for ox, oy, ramp in ((10, 9, 'red'), (14.5, 12.5, 'gold'), (8, 15.5, 'gold'), (12.5, 17.5, 'red'), (17.5, 17.5, 'red'), (5.5, 18.5, 'red')):
        m = (x - ox) ** 2 + (y - oy) ** 2 <= 1.25 ** 2
        ic.add(m, ramp, bevel=1, dome=True, bias=0.15)
        ic.parts[-1][2]['sep'] = False
    # estrella
    star = (((np.abs(x - cx) + np.abs(y - 3) * 0.55) <= 1.8) | ((np.abs(x - cx) * 0.55 + np.abs(y - 3)) <= 2.3))
    ic.add(star, 'gold', bevel=1, bias=0.3)
    return ic.render()


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (('espadas', swords), ('yelmo', helmet), ('afk', afk), ('carrito', cart), ('candado', lock), ('arbol', tree)):
        im = fn()
        p = os.path.join(OUT, f'icono-{name}.png')
        im.save(p, optimize=True)
        print(p, im.size)


def bar_pieces(kit_dir):
    """Piezas chicas de las barras del kit de Andrés para la barra de XP (16 px) y las de vida: el cuerpo (marco en 9
    partes, sin la gema) y la gema suelta, reducidas a 1/6 del original promediando y con la paleta de la imagen."""
    out = {}
    for src, tag in (('barra-experiencia-vacia.png', 'xp'), ('barra-vida-vacia.png', 'vida')):
        im = Image.open(os.path.join(kit_dir, src)).convert('RGBA')
        W, H = im.size  # 591 x 138
        body = im.crop((124, 22, W, 118))
        gem = im.crop((0, 0, 128, H))
        for part, img, k in (('cuerpo', body, 6), ('gema', gem, 5)):
            small = img.resize((round(img.width / k), round(img.height / k)), Image.BOX)
            a = np.array(small)
            a[:, :, 3] = np.where(a[:, :, 3] > 110, 255, 0)
            if part == 'cuerpo':
                # la punta izquierda es la derecha espejada (sin la gema, la barra queda cerrada de los dos lados)
                cap = 10
                a = np.concatenate([a[:, ::-1][:, :cap], a[:, cap:]], axis=1)
            q = Image.fromarray(a, 'RGBA')
            p = os.path.join(OUT, f'barra-{tag}-{part}.png')
            q.save(p, optimize=True)
            out[p] = q.size
    return out


if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        print(bar_pieces(sys.argv[1]))
