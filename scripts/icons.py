# Draws the app icons. Run with: python3 scripts/icons.py (needs Pillow).
from PIL import Image, ImageDraw, ImageFilter
N = 2048
im = Image.new('RGB', (N, N))
d = ImageDraw.Draw(im)
for y in range(N):
    t = y / N
    d.line([(0, y), (N, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip((18, 44, 66), (46, 108, 110))))
def u(*p): return [v * N / 100 for v in p]
def poly(c, *p): d.polygon(list(zip(u(*p[::2]), u(*p[1::2]))), fill=c)
moon = Image.new('L', (N, N), 0); m = ImageDraw.Draw(moon); m.ellipse(u(62, 14, 82, 34), fill=255); m.ellipse(u(57, 11, 76, 30), fill=0)
im.paste(Image.new('RGB', (N, N), '#fff0c4'), (0, 0), moon); d = ImageDraw.Draw(im)
for x, y, r in ((22, 20, .8), (38, 13, .6), (48, 24, .5), (86, 46, .7), (14, 40, .6)): d.ellipse(u(x - r, y - r, x + r, y + r), fill='#fff0c4')
for x, h in ((13, 26), (25, 19), (88, 24), (77, 18)):
    for k in range(3): w = 9 - k * 2; poly('#1d4a45', x - w, 72 - h * k * .28, x + w, 72 - h * k * .28, x, 72 - h * (.5 + k * .25))
d.ellipse(u(-20, 66, 120, 140), fill='#3f7d4a')
glow = Image.new('L', (N, N), 0); ImageDraw.Draw(glow).ellipse(u(22, 34, 78, 90), fill=150)
im.paste(Image.new('RGB', (N, N), '#ffc14d'), (0, 0), glow.filter(ImageFilter.GaussianBlur(N * .06))); d = ImageDraw.Draw(im)
d.rounded_rectangle(u(31, 50, 69, 76), N * .02, fill='#8a5230'); 
for y in (56, 62, 68): d.line(u(32, y, 68, y), fill='#6f3f24', width=N // 130)
poly('#e8773c', 24, 53, 76, 53, 63, 33, 37, 33); poly('#c65a2a', 24, 53, 76, 53, 75, 49.8, 25, 49.8)
d.rounded_rectangle(u(37, 57, 47, 67), N * .01, fill='#ffe28a'); d.line(u(42, 57, 42, 67), fill='#6f3f24', width=N // 110); d.line(u(37, 62, 47, 62), fill='#6f3f24', width=N // 110)
d.rounded_rectangle(u(54, 58, 63, 76), N * .01, fill='#4b2b1a'); d.ellipse(u(60.4, 66, 61.8, 67.4), fill='#ffe28a')
for x in range(8, 96, 9):
    if 30 < x + 3 < 70: continue
    poly('#d8a463', x, 86, x, 73, x + 3, 69.5, x + 6, 73, x + 6, 86)
for a, b in ((6, 30), (71, 97)): d.rounded_rectangle(u(a, 77, b, 80), N * .008, fill='#b98245')
for name, s in (('icon-512', 512), ('icon-192', 192), ('apple-touch-icon', 180)): im.resize((s, s), Image.LANCZOS).save(f'public/{name}.png', optimize=True)
