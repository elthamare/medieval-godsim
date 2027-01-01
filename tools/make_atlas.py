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


# --- Sprites propios top-down en estilo/paleta Kenney ---
# Los de Medieval RTS son laterales: pino 26x48 (cápsula) y casa 44x60 con
# tejado de 2/3 de la altura. Aquí copas anchas y edificios proporcionados.
import math, random
def tree_sprite(seed, base, dark, light, fruit=None):
    rnd=random.Random(seed); im=Image.new('RGBA',(72,72),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.ellipse([18,60,54,70],fill=(0,0,0,60))
    d.rectangle([33,52,39,66],fill=(110,76,44,255),outline=(74,50,28,255))
    cx,cy=36,34
    for r,col in [(27,dark),(23,base)]:
        for k in range(9):
            a=k/9*6.283+rnd.uniform(-.2,.2); rr=rnd.uniform(8,15)
            x,y=cx+math.cos(a)*rr*.95,cy+math.sin(a)*rr*.8
            d.ellipse([x-r*.62,y-r*.58,x+r*.62,y+r*.58],fill=col+(255,))
        d.ellipse([cx-r,cy-r*.88,cx+r,cy+r*.88],fill=col+(255,))
    for k in range(26):
        a=rnd.uniform(0,6.28); rr=rnd.uniform(2,20)
        x,y=cx+math.cos(a)*rr-4,cy+math.sin(a)*rr*.8-5
        d.ellipse([x,y,x+5,y+4],fill=light+(255,))
    if fruit:
        for k in range(9):
            x,y=cx+rnd.uniform(-20,20),cy+rnd.uniform(-16,16)
            d.ellipse([x,y,x+4,y+4],fill=fruit+(255,))
    return im
def building_sprite(roof, roof_dark, wall, wall_dark, kind='house'):
    Wd,Ht=(76,92) if kind=='tower' else (96,80)
    im=Image.new('RGBA',(Wd,Ht),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.ellipse([8,Ht-10,Wd-8,Ht-1],fill=(0,0,0,55))
    fx0,fx1=14,Wd-22; fy0,fy1=(34 if kind=='tower' else 40),Ht-6
    # pared lateral integrada (no losa suelta) y fachada ~45% de la altura
    d.polygon([(fx1,fy0),(Wd-8,fy0-8),(Wd-8,fy1-8),(fx1,fy1)],fill=wall_dark+(255,),outline=(90,70,50,255))
    d.rectangle([fx0,fy0,fx1,fy1],fill=wall+(255,),outline=(90,70,50,255),width=2)
    for x in range(fx0+8,fx1-4,14): d.line([(x,fy0+2),(x,fy1-2)],fill=wall_dark+(160,),width=2)
    # tejado proporcionado con cumbrera y tejas
    d.polygon([(6,fy0+2),(24,10),(Wd-30,10),(Wd-6,fy0-6),(fx1,fy0+2)],fill=roof+(255,),outline=(70,52,38,255))
    d.polygon([(Wd//2,10),(Wd-30,10),(Wd-6,fy0-6),(fx1,fy0+2),(Wd//2,fy0+2)],fill=roof_dark+(255,))
    d.line([(24,10),(Wd-30,10)],fill=(255,255,255,90),width=3)
    for i in range(1,4):
        y=10+(fy0-8)*i/4; d.line([(12+i*3,y),(Wd-12-i*2,y-4)],fill=(0,0,0,45),width=2)
    # puerta y ventanas
    cx=(fx0+fx1)//2
    if kind in ('warehouse','mill','lumber'):
        d.rectangle([cx-13,fy0+8,cx+13,fy1],fill=(122,84,48,255),outline=(80,56,30,255),width=2)
        d.line([(cx-13,fy0+8),(cx+13,fy1)],fill=(80,56,30,255),width=3)
        d.line([(cx+13,fy0+8),(cx-13,fy1)],fill=(80,56,30,255),width=3)
    else:
        d.rectangle([cx-6,fy1-20,cx+6,fy1],fill=(110,76,44,255),outline=(74,50,28,255),width=2)
        d.ellipse([cx+2,fy1-11,cx+5,fy1-8],fill=(240,210,120,255))
    for wx in (fx0+7,fx1-16):
        d.rectangle([wx,fy0+9,wx+9,fy0+19],fill=(150,190,205,255),outline=(90,70,50,255),width=2)
        d.line([(wx+4,fy0+9),(wx+4,fy0+19)],fill=(90,70,50,255))
    if kind=='inn':
        for i in range(5): d.rectangle([fx0+4+i*11,fy0+2,fx0+13+i*11,fy0+10],fill=((196,84,84) if i%2 else (244,238,220))+(255,))
    if kind in ('healer','hall'):
        d.rectangle([cx-3,14,cx+3,30],fill=(250,248,240,255)); d.rectangle([cx-8,19,cx+8,25],fill=(250,248,240,255))
    if kind=='barracks':
        d.polygon([(cx-8,14),(cx+8,14),(cx+8,24),(cx,31),(cx-8,24)],fill=(168,52,52,255),outline=(240,220,170,255))
    if kind=='tower':
        for i in range(5): d.rectangle([10+i*13,2,19+i*13,14],fill=(150,152,158,255),outline=(96,98,104,255))
    if kind in ('house','inn','healer'):
        d.rectangle([Wd-34,8,Wd-25,24],fill=(150,110,90,255),outline=(100,72,56,255))
    return im

GREEN = (0.22, 0.48)   # tejados verdes Kenney
sprites = {}
# Terreno
sprites['grass0'] = recolor_hue(tile(57),0,sat=0.58,val=0.94); sprites['grass1'] = recolor_hue(tile(58),0,sat=0.55,val=0.9)
sprites['grass2'] = recolor_hue(tile(57),0.015,sat=0.5,val=1.02); sprites['grass3'] = recolor_hue(tile(58),-0.015,sat=0.62,val=0.86)
sprites['water0'] = recolor_hue(tile(27),0,sat=0.62,val=0.94); sprites['water1'] = recolor_hue(tile(28),0.01,sat=0.58,val=1.0)
sprites['dirt'] = tile(13); sprites['stonefloor'] = tile(15)
sprites['woodfloor'] = tile(55); sprites['sand'] = tile(1)
# Naturaleza
sprites['tree0']=tree_sprite(1,(74,140,62),(46,102,48),(128,186,92))
sprites['tree1']=tree_sprite(2,(58,128,74),(36,92,56),(110,176,104))
sprites['tree2']=tree_sprite(3,(92,150,58),(58,110,42),(150,198,96),fruit=(214,84,74))
sprites['tree3']=tree_sprite(4,(66,134,88),(40,98,66),(118,184,128))
sprites['bush'] = env(13); sprites['berrybush'] = env(20)
sprites['rock0'] = env(8); sprites['rock1'] = env(9); sprites['rock2'] = env(10)
sprites['ore'] = env(11); sprites['log'] = env(6); sprites['stump'] = env(5)
sprites['fire'] = env(21)
# Edificios (Medieval RTS) y variantes de tejado
sprites['house0']=building_sprite((84,150,92),(58,116,70),(242,230,200),(214,196,160))
sprites['house1']=building_sprite((196,92,72),(158,66,52),(246,234,210),(218,200,166))
sprites['house2']=building_sprite((84,118,168),(60,90,136),(238,230,214),(206,196,172))
sprites['house3']=building_sprite((168,124,72),(132,94,52),(240,224,192),(210,190,152))
sprites['warehouse']=building_sprite((150,104,64),(116,78,46),(226,204,168),(196,172,132),'warehouse')
sprites['lumber']=building_sprite((104,128,76),(76,100,54),(232,214,178),(200,180,140),'lumber')
sprites['hunter']=building_sprite((96,116,66),(70,90,48),(236,222,190),(204,188,150))
sprites['inn']=building_sprite((150,84,120),(116,60,94),(246,236,214),(216,200,170),'inn')
sprites['hall']=building_sprite((120,96,150),(92,72,120),(244,238,222),(212,204,182),'hall')
sprites['healer']=building_sprite((92,164,128),(64,128,98),(248,246,236),(216,214,198),'healer')
sprites['tower']=building_sprite((110,114,122),(84,88,98),(186,188,194),(150,152,160),'tower')
sprites['barracks']=building_sprite((140,76,64),(108,56,48),(232,220,196),(200,186,158),'barracks')
sprites['castle']=building_sprite((110,114,122),(84,88,98),(196,198,204),(158,160,168),'tower')
sprites['barn']=building_sprite((176,84,66),(140,62,50),(240,228,200),(208,192,158),'warehouse')
sprites['mill']=building_sprite((168,128,80),(132,98,58),(244,234,208),(212,196,164),'mill')
sprites['blades0'] = struct(13); sprites['blades1'] = struct(14); sprites['blades2'] = struct(15)
sprites['tent'] = struct(1)
sprites['market'] = struct(22)
sprites['shrine'] = struct(12)
sprites['shed'] = struct(3)
sprites['gate'] = struct(8)
def composite(top, wall=(238,226,196), door=(110,76,44), win=(90,120,140)):
    # Algunos sprites RTS son solo la parte alta; se completa la fachada para
    # que el edificio se vea entero y proporcionado en su huella.
    im = Image.new('RGBA',(64,64),(0,0,0,0)); d = ImageDraw.Draw(im)
    d.rectangle([12,30,52,63], fill=wall+(255,), outline=(90,70,50,255), width=2)
    d.rectangle([27,44,37,63], fill=door+(255,))
    d.rectangle([17,38,23,46], fill=win+(255,)); d.rectangle([41,38,47,46], fill=win+(255,))
    im.alpha_composite(top,(0,0)); return im
# Aldeanos: variantes de color del pack de unidades
for i, n in enumerate([5, 6, 11, 12, 17, 18, 23, 24, 4, 10, 16, 22]):
    sprites[f'villager{i}'] = unit(n)
sprites['militia'] = unit(19)
sprites['bandit'] = recolor_hue(unit(7), 0, sat=0.35, val=0.75)

# Empaquetado simple en filas
CELL = 100; COLS = 8
names = sorted(sprites)
rows = (len(names) + COLS - 1) // COLS
atlas = Image.new('RGBA', (COLS*CELL, rows*CELL), (0, 0, 0, 0))
meta = {}
for i, name in enumerate(names):
    x, y = (i % COLS)*CELL, (i // COLS)*CELL
    sp = sprites[name]
    bbox = sp.getbbox() or (0,0,sp.width,sp.height)
    trimmed = sp.crop(bbox)  # proporción original intacta, sin estirar a 64x64
    atlas.alpha_composite(trimmed, (x, y))
    meta[name] = [x, y, trimmed.width, trimmed.height]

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
