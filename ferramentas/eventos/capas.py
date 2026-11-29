"""Capas ilustradas dos eventos (sem foto de terceiros). Uso: python3 capas.py ../../public/eventos"""
import math, random, sys, os
from PIL import Image, ImageDraw, ImageFilter

W, H = 1200, 750

def grad(c1, c2):
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)))
    return im

def bokeh(im, cores, n, rmin, rmax, alt=(0, 1), blur=6, seed=1):
    rnd = random.Random(seed)
    cam = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(cam)
    for _ in range(n):
        r = rnd.randint(rmin, rmax); x = rnd.randint(-r, W + r); y = rnd.randint(int(H * alt[0]), int(H * alt[1]))
        c = rnd.choice(cores); a = rnd.randint(60, 170)
        d.ellipse([x - r, y - r, x + r, y + r], fill=c + (a,))
    im.paste(cam.filter(ImageFilter.GaussianBlur(blur)), (0, 0), cam.filter(ImageFilter.GaussianBlur(blur)))

def araucaria(d, x, base, h, cor):
    d.line([(x, base), (x, base - h)], fill=cor, width=max(3, h // 45))
    andares = 6
    for i in range(andares):
        y = base - h * (0.45 + 0.55 * i / andares)
        larg = h * (0.42 - 0.05 * i)
        # galhos em forma de taça, típicos da araucária
        for lado in (-1, 1):
            pts = [(x, y + 6), (x + lado * larg * .55, y - h * .03), (x + lado * larg, y - h * .07), (x + lado * larg * .96, y - h * .035), (x + lado * larg * .5, y + h * .01)]
            d.polygon(pts, fill=cor)
    d.ellipse([x - h * .17, base - h - h * .06, x + h * .17, base - h + h * .03], fill=cor)

def serra(im, cor, seed, alt=.78, n=3):
    d = ImageDraw.Draw(im); rnd = random.Random(seed)
    pts = [(0, H)]
    for x in range(0, W + 60, 60): pts.append((x, H * alt + rnd.randint(-40, 30)))
    pts.append((W, H)); d.polygon(pts, fill=cor)
    for i in range(n * 4):
        araucaria(d, rnd.randint(0, W), H + 10, rnd.randint(int(H * .28), int(H * .55)), cor)

def estrelas(im, n, seed):
    d = ImageDraw.Draw(im); rnd = random.Random(seed)
    for _ in range(n):
        x, y = rnd.randint(0, W), rnd.randint(0, int(H * .55)); r = rnd.choice([1, 1, 1, 2])
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 250, 230))

def estrela_grande(im, cx, cy, r, cor=(255, 214, 120)):
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse([cx - r * 3, cy - r * 3, cx + r * 3, cy + r * 3], fill=cor + (90,))
    glow = glow.filter(ImageFilter.GaussianBlur(r)); im.paste(glow, (0, 0), glow)
    d = ImageDraw.Draw(im); pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5; rr = r if i % 2 == 0 else r * .42
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=cor)

def varal(im, y0, seed, cores):
    d = ImageDraw.Draw(im); rnd = random.Random(seed)
    for k in range(2):
        yb = y0 + k * 70; pts = []
        for x in range(-20, W + 40, 20):
            pts.append((x, yb + 45 * math.sin(x / W * math.pi * 2 + k)))
        d.line(pts, fill=(40, 30, 25), width=3)
        for x, y in pts[::3]:
            c = rnd.choice(cores)
            glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse([x - 22, y - 10, x + 22, y + 34], fill=c + (110,))
            glow = glow.filter(ImageFilter.GaussianBlur(10)); im.paste(glow, (0, 0), glow)
            d = ImageDraw.Draw(im); d.ellipse([x - 7, y + 4, x + 7, y + 22], fill=c)

def nota(d, x, y, s, cor):
    d.ellipse([x, y, x + s * 1.3, y + s], fill=cor)
    d.line([(x + s * 1.25, y + s * .4), (x + s * 1.25, y - s * 2.6)], fill=cor, width=max(3, s // 6))
    d.polygon([(x + s * 1.25, y - s * 2.6), (x + s * 2.1, y - s * 1.9), (x + s * 2.1, y - s * 1.5), (x + s * 1.25, y - s * 2.15)], fill=cor)

def lanterna(im, x, y, s, cor):
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse([x - s * 2, y - s * 1.6, x + s * 2, y + s * 2.4], fill=cor + (120,))
    glow = glow.filter(ImageFilter.GaussianBlur(s * .8)); im.paste(glow, (0, 0), glow)
    d = ImageDraw.Draw(im)
    d.line([(x, y - s * 2.2), (x, y - s * 1.1)], fill=(60, 45, 30), width=3)
    d.rounded_rectangle([x - s * .8, y - s * 1.1, x + s * .8, y + s * 1.3], radius=s * .5, fill=cor)
    d.rectangle([x - s * .9, y - s * 1.25, x + s * .9, y - s], fill=(70, 50, 30)); d.rectangle([x - s * .9, y + s * 1.2, x + s * .9, y + s * 1.45], fill=(70, 50, 30))

QUENTES = [(255, 205, 110), (255, 160, 90), (255, 235, 170), (240, 110, 90)]
NATAL = [(255, 210, 120), (230, 70, 60), (120, 200, 140), (255, 240, 200)]

def natal_luzes():
    im = grad((10, 28, 40), (24, 62, 52)); estrelas(im, 160, 2)
    bokeh(im, NATAL, 70, 10, 38, (.1, .75), 7, 3); estrela_grande(im, 600, 170, 46)
    varal(im, 300, 4, NATAL); serra(im, (8, 22, 20), 5, .8); return im

def natal_cantata():
    im = grad((26, 20, 48), (60, 30, 50)); estrelas(im, 120, 6); bokeh(im, QUENTES, 60, 12, 42, (.05, .8), 8, 7)
    d = ImageDraw.Draw(im)
    for i, (x, y, s) in enumerate([(300, 300, 34), (480, 220, 26), (690, 330, 40), (860, 230, 28), (980, 360, 22)]):
        nota(d, x, y, s, (255, 236, 190))
    serra(im, (14, 12, 24), 8, .8); return im

def natal_desfile():
    im = grad((14, 26, 52), (50, 40, 70)); estrelas(im, 100, 9); bokeh(im, QUENTES, 40, 10, 34, (.1, .7), 8, 10)
    for x, y, s, c in [(230, 260, 30, (255, 200, 110)), (430, 200, 24, (240, 120, 90)), (640, 280, 34, (255, 220, 140)), (850, 210, 26, (255, 170, 100)), (1010, 290, 28, (255, 210, 130))]:
        lanterna(im, x, y, s, c)
    serra(im, (12, 18, 30), 11, .82); return im

def natal_espetaculo():
    im = grad((40, 10, 14), (12, 6, 10))
    luz = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(luz).polygon([(560, 0), (640, 0), (900, H), (300, H)], fill=(255, 230, 170, 70))
    luz = luz.filter(ImageFilter.GaussianBlur(30)); im.paste(luz, (0, 0), luz)
    d = ImageDraw.Draw(im)
    for lado in (0, 1):  # cortinas
        for i in range(7):
            x = (i * 38) if lado == 0 else W - i * 38 - 38
            d.rectangle([x, 0, x + 34, H], fill=(120 - i * 6, 18, 26))
    d.rectangle([0, 0, W, 60], fill=(140, 22, 32)); estrela_grande(im, 600, 240, 40); bokeh(im, QUENTES, 25, 6, 16, (.2, .7), 4, 12)
    return im

def festival():
    im = grad((20, 40, 34), (190, 120, 70)); bokeh(im, QUENTES, 80, 10, 50, (.05, .7), 9, 13)
    varal(im, 180, 14, [(255, 200, 110), (255, 150, 90), (255, 235, 170)]); serra(im, (16, 30, 24), 15, .76); return im

def musica():
    im = grad((18, 24, 50), (90, 50, 80)); bokeh(im, QUENTES + [(140, 160, 255)], 70, 10, 44, (.05, .8), 8, 16)
    d = ImageDraw.Draw(im)
    for x, y, s in [(320, 330, 36), (520, 250, 28), (720, 340, 42), (900, 260, 30)]: nota(d, x, y, s, (255, 236, 200))
    serra(im, (12, 14, 28), 17, .82); return im

def cultura():
    im = grad((22, 30, 54), (70, 52, 70)); bokeh(im, QUENTES, 50, 10, 36, (.1, .7), 8, 18)
    for x, y, s, c in [(300, 260, 30, (255, 200, 110)), (600, 220, 36, (255, 220, 140)), (900, 270, 28, (255, 170, 100))]: lanterna(im, x, y, s, c)
    serra(im, (14, 18, 30), 19, .82); return im

def gastronomia():
    im = grad((60, 30, 20), (200, 120, 60)); bokeh(im, QUENTES, 90, 10, 50, (.05, .8), 10, 20)
    d = ImageDraw.Draw(im)
    for i in range(3):  # vapor
        x = 470 + i * 120
        d.line([(x + 25 * math.sin(t / 18), 420 - t) for t in range(0, 180, 4)], fill=(255, 240, 220), width=6)
    d.ellipse([360, 430, 840, 560], fill=(240, 230, 215)); d.ellipse([400, 450, 800, 535], fill=(160, 70, 40))
    serra(im, (40, 22, 16), 21, .9, 0); return im

def feiras():
    im = grad((30, 60, 50), (210, 170, 110)); bokeh(im, QUENTES, 60, 10, 40, (.05, .6), 9, 22)
    d = ImageDraw.Draw(im)
    for i, x in enumerate(range(80, W, 280)):  # barracas
        c = [(200, 70, 60), (60, 120, 90), (220, 160, 70)][i % 3]
        d.polygon([(x, 420), (x + 120, 340), (x + 240, 420)], fill=c); d.rectangle([x + 15, 420, x + 225, 560], fill=(245, 235, 215))
        for k in range(6): d.rectangle([x + 15 + k * 35, 420, x + 32 + k * 35, 440], fill=c)
    serra(im, (20, 40, 32), 23, .92, 0); return im

def turismo():
    im = grad((120, 170, 200), (230, 210, 170))
    sol = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sol).ellipse([800, 90, 960, 250], fill=(255, 240, 200, 230))
    im.paste(sol.filter(ImageFilter.GaussianBlur(4)), (0, 0), sol.filter(ImageFilter.GaussianBlur(4)))
    serra(im, (90, 120, 110), 24, .55, 0); serra(im, (50, 90, 70), 25, .68, 1); serra(im, (24, 52, 40), 26, .82, 2); return im

CAPAS = {'natal-luzes': natal_luzes, 'natal-cantata': natal_cantata, 'natal-desfile': natal_desfile, 'natal-espetaculo': natal_espetaculo,
         'festival': festival, 'musica': musica, 'cultura': cultura, 'gastronomia': gastronomia, 'feiras': feiras, 'turismo': turismo}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'saida'; os.makedirs(out, exist_ok=True)
    for nome, f in CAPAS.items():
        f().save(f'{out}/{nome}.webp', 'WEBP', quality=82); print(nome)
