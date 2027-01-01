#!/usr/bin/env python3
"""Compone el atlas del juego desde packs CC0 de Kenney (descargados de kenney.nl).
Salida: assets/atlas.png + src/atlas.js (PNG en base64, porque el snapshot de
GitHub de Muse solo admite UTF-8; el juego carga la copia incrustada)."""
import base64, colorsys, json, os
from PIL import Image, ImageDraw

PACKS = '/tmp/kenney/packs'
RTS = f'{PACKS}/medieval-rts/PNG/Default size'
ROOT = os.path.expanduser('~/workspace/medieval-godsim')

def load(p): return Image.open(p).convert('RGBA')
def struct(n): return load(f'{RTS}/Structure/medievalStructure_{n:02d}.png')
def env(n): return load(f'{RTS}/Environment/medievalEnvironment_{n:02d}.png')
def tile(n): return load(f'{RTS}/Tile/medievalTile_{n:02d}.png')
def unit(n): return load(f'{RTS}/Unit/medievalUnit_{n:02d}.png')

def recolor_hue(im, dh, sat=1.0, val=1.0, hue_range=None):
    """Desplaza el tono (dh en vueltas 0..1) de los píxeles opacos, opcionalmente
    solo los que caen en hue_range (min,max) en vueltas."""
    out = im.copy(); px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a < 40: continue
            h, s, v = colorsys.rgb_to_hsv(r/255, g/255, b/255)
            if hue_range and not (hue_range[0] <= h <= hue_range[1]): continue
            if s < 0.12: continue
            h = (h + dh) % 1.0; s = min(1, s*sat); v = min(1, v*val)
            r2, g2, b2 = colorsys.hsv_to_rgb(h, s, v)
            px[x, y] = (round(r2*255), round(g2*255), round(b2*255), a)
    return out

GREEN = (0.22, 0.48)   # tejados verdes Kenney
sprites = {}
# Terreno
sprites['grass0'] = tile(57); sprites['grass1'] = tile(58)
sprites['water0'] = tile(27); sprites['water1'] = tile(28)
sprites['dirt'] = tile(13); sprites['stonefloor'] = tile(15)
sprites['woodfloor'] = tile(55); sprites['sand'] = tile(1)
# Naturaleza
for i, n in enumerate([1, 2, 3, 4]): sprites[f'tree{i}'] = env(n)
sprites['bush'] = env(13); sprites['berrybush'] = env(20)
sprites['rock0'] = env(8); sprites['rock1'] = env(9); sprites['rock2'] = env(10)
sprites['ore'] = env(11); sprites['log'] = env(6); sprites['stump'] = env(5)
sprites['fire'] = env(21)
# Edificios (Medieval RTS) y variantes de tejado
sprites['house0'] = struct(17)
sprites['house1'] = recolor_hue(struct(17), -0.34, hue_range=GREEN)   # tejado rojo
sprites['house2'] = recolor_hue(struct(18), 0.34, hue_range=GREEN)    # tejado azul
sprites['house3'] = struct(10)
sprites['warehouse'] = struct(21)
sprites['lumber'] = struct(16)
sprites['hunter'] = recolor_hue(struct(10), -0.05, hue_range=GREEN)
sprites['inn'] = recolor_hue(struct(9), -0.28, hue_range=GREEN)       # tejado púrpura
sprites['hall'] = struct(4)
sprites['healer'] = struct(20)
sprites['tower'] = struct(5)
sprites['barracks'] = struct(2)
sprites['castle'] = struct(6)
sprites['barn'] = struct(19)
sprites['mill'] = struct(19)
sprites['blades0'] = struct(13); sprites['blades1'] = struct(14); sprites['blades2'] = struct(15)
sprites['tent'] = struct(1)
sprites['market'] = struct(22)
sprites['shrine'] = struct(12)
sprites['shed'] = struct(3)
sprites['gate'] = struct(8)
# Aldeanos: variantes de color del pack de unidades
for i, n in enumerate([5, 6, 11, 12, 17, 18, 23, 24, 4, 10, 16, 22]):
    sprites[f'villager{i}'] = unit(n)
sprites['militia'] = unit(19)
sprites['bandit'] = recolor_hue(unit(7), 0, sat=0.35, val=0.75)

# Empaquetado simple en filas
CELL = 64; COLS = 10
names = sorted(sprites)
rows = (len(names) + COLS - 1) // COLS
atlas = Image.new('RGBA', (COLS*CELL, rows*CELL), (0, 0, 0, 0))
meta = {}
for i, name in enumerate(names):
    x, y = (i % COLS)*CELL, (i // COLS)*CELL
    atlas.alpha_composite(sprites[name].resize((CELL, CELL), Image.NEAREST), (x, y))
    meta[name] = [x, y, CELL, CELL]

os.makedirs(f'{ROOT}/assets', exist_ok=True)
atlas.save(f'{ROOT}/assets/atlas.png', optimize=True)
b64 = base64.b64encode(open(f'{ROOT}/assets/atlas.png', 'rb').read()).decode()
# Partir en trozos para que el archivo sea legible/difundible
chunks = '\n'.join(f"  '{b64[i:i+100]}' +" for i in range(0, len(b64), 100)).rstrip('+')
with open(f'{ROOT}/src/atlas.js', 'w') as f:
    f.write("// Atlas de sprites Kenney (CC0, ver README) incrustado en base64:\n")
    f.write("// el snapshot de GitHub solo admite UTF-8. Regenerar con tools/make_atlas.py.\n")
    f.write(f"export const ATLAS_META = {json.dumps(meta)};\n")
    f.write("export const ATLAS_PNG =\n" + chunks + ";\n")
print('sprites', len(names), 'atlas', atlas.size,
      'png', os.path.getsize(f'{ROOT}/assets/atlas.png'),
      'js', os.path.getsize(f'{ROOT}/src/atlas.js'))
