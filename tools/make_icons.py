"""Draw the home-screen icons from Tabby's sprite. Usage: python tools/make_icons.py (needs pillow)"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/icons"
N = 1024
bg = Image.new("RGB", (N, N))
d = ImageDraw.Draw(bg)
for y in range(N):
    t = y / N
    d.line([(0, y), (N, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip((10, 18, 69), (52, 92, 190))))
glow = Image.new("L", (N, N))
ImageDraw.Draw(glow).polygon([(0, 330), (420, 210), (N, 40), (N, 300), (520, 430), (0, 560)], fill=150)
bg.paste((70, 225, 170), mask=glow.filter(ImageFilter.GaussianBlur(70)))
d = ImageDraw.Draw(bg)
for x, y, r in ((130, 170, 11), (880, 150, 13), (800, 420, 9), (150, 520, 12), (900, 640, 11), (330, 90, 8), (610, 80, 9)):
    d.ellipse((x - r, y - r, x + r, y + r), fill=(235, 245, 255))
cat = Image.open(ROOT / "public/assets/tabby.webp").convert("RGBA")
cat = cat.crop(cat.getbbox())
head = cat.crop((0, 0, cat.width, round(cat.height * 0.66)))
box = head.getbbox()
head = head.crop(box)
k = 760 / head.height  # antlers and face stay inside the area round masks keep
head = head.resize((round(head.width * k), 760), Image.LANCZOS)
bg.paste(head, ((N - head.width) // 2, N - 800 + 40), head)
OUT.mkdir(exist_ok=True)
for name, size in (("icon-512", 512), ("icon-192", 192), ("apple-touch-icon", 180)):
    bg.resize((size, size), Image.LANCZOS).save(OUT / f"{name}.png", optimize=True)
