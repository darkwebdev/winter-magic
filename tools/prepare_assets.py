"""Turn the approved alpha PNGs into runtime WebP sprites plus metadata.

Usage: python tools/prepare_assets.py [debug-overlay.png]   (needs pillow, numpy, scipy)

- drops stray speckles that are not attached to the silhouette
- trims transparent margins and scales to runtime size
- writes src/scene/sprites.json: size, coarse hit mask, normalized anchors
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
NAMES = {"mage": "ice-mage", "princess": "winter-princess", "tabby": "tabby", "tree": "christmas-tree"}
HEIGHT = {"mage": 1000, "princess": 860, "tabby": 760, "tree": 1300}
MASK_W = 48
# Anchors measured on the untrimmed source art, normalized to its full size.
HAND = (0.875, 0.205)
MOUTH = {"tabby": (0.47, 0.41), "princess": (0.445, 0.305)}
STAR = (0.4975, 0.077)
ORNAMENTS = [  # x, y, radius (fraction of width), measured by eye
    (.507, .244, .050), (.331, .345, .034), (.573, .340, .035), (.711, .369, .041),
    (.368, .482, .054), (.515, .463, .034), (.761, .523, .036), (.231, .572, .047),
    (.663, .662, .052), (.148, .647, .030), (.505, .698, .046), (.828, .737, .037),
    (.298, .771, .052), (.668, .829, .044),
]

# The same balls fitted exactly on the 968x1300 runtime tree, in pixels, and a clean patch of branches.
BALLS_PX = [
    (491.9, 318.5, 50), (318.8, 458.2, 33.5), (557.9, 447.5, 34), (695.4, 487.6, 39.2),
    (353, 638.6, 53.6), (499.9, 612.3, 33.2), (743.7, 694.2, 34.8), (217.2, 759.5, 45.6),
    (647.8, 877.5, 50.6), (133.2, 856.4, 28), (490.9, 923.3, 44.8), (814.7, 977.3, 35.6),
    (281, 1018.7, 50.6), (652.8, 1097.9, 41.2),
]
BRANCH_PX = (566, 968, 39)

def find_bulbs(im):
    a = np.asarray(im).astype(float)
    r, g, b, al = (a[..., i] for i in range(4))
    hot = (r > 245) & (g > 215) & (b > 110) & (b < 235) & (r - b > 25) & (al > 200)
    lab, n = ndi.label(ndi.binary_closing(hot, iterations=2))
    out = []
    H, W = hot.shape
    for i, s in enumerate(ndi.find_objects(lab), 1):
        area = int((lab[s] == i).sum())
        if not 40 < area < 900:
            continue
        cy, cx = ndi.center_of_mass(lab == i)
        x, y = cx / W, cy / H
        if y < 0.15 or any(np.hypot(x - ox, (y - oy) * H / W) < r * 1.25 for ox, oy, r in ORNAMENTS):
            continue
        out.append((x, y))
    return out

meta = {}
for key, name in NAMES.items():
    im = Image.open(ROOT / "assets" / f"{name}-alpha.png").convert("RGBA")
    a = np.array(im)
    lab, n = ndi.label(a[..., 3] > 24)
    sizes = ndi.sum(np.ones_like(lab), lab, range(1, n + 1))
    keep = lab == (int(np.argmax(sizes)) + 1)
    near = ndi.binary_dilation(keep, iterations=2)
    a[..., 3] = np.where(near, a[..., 3], 0)
    clean = Image.fromarray(a)
    x0, y0, x1, y1 = clean.getchannel("A").getbbox()
    W, H = im.size
    def norm(x, y):
        return [round((x * W - x0) / (x1 - x0), 4), round((y * H - y0) / (y1 - y0), 4)]
    trimmed = clean.crop((x0, y0, x1, y1))
    h = HEIGHT[key]
    w = round(trimmed.width * h / trimmed.height)
    out = trimmed.resize((w, h), Image.LANCZOS)
    out.save(ROOT / "public/assets" / f"{name}.webp", quality=86, alpha_quality=92, method=6)
    mh = round(MASK_W * h / w)
    m = np.asarray(out.getchannel("A").resize((MASK_W, mh), Image.BOX)) > 100
    entry = {"file": f"assets/{name}.webp", "width": w, "height": h,
             "mask": ["".join("1" if v else "0" for v in row) for row in m]}
    if key == "mage":
        entry["hand"] = norm(*HAND)
    if key in MOUTH:
        entry["mouth"] = norm(*MOUTH[key])
    if key == "tree":
        entry["star"] = norm(*STAR)
        assert (w, h) == (968, 1300), "refit BALLS_PX and BRANCH_PX to the new tree size"
        runtime = lambda b: [round(b[0] / w, 4), round(b[1] / h, 4), round(b[2] / w, 4)]
        entry["ornaments"] = [runtime(b) for b in BALLS_PX]
        entry["branch"] = runtime(BRANCH_PX)
        entry["bulbs"] = [norm(x, y) for x, y in find_bulbs(im)]
    meta[key] = entry
    print(key, out.size, "components dropped", n - 1)

(ROOT / "src/scene/sprites.json").write_text(json.dumps(meta, indent=1) + "\n")

if len(sys.argv) > 1:
    sheet = Image.new("RGB", (3000, 1000), (20, 30, 80))
    x = 0
    for key, e in meta.items():
        im = Image.open(ROOT / "public" / e["file"]).convert("RGBA")
        im = im.resize((round(im.width * 900 / im.height), 900))
        sheet.paste(im, (x, 20), im)
        d = ImageDraw.Draw(sheet)
        def dot(p, c, r=6):
            cx, cy = x + p[0] * im.width, 20 + p[1] * 900
            d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=c, width=2)
        for k in ("hand", "mouth", "star"):
            if k in e: dot(e[k], "magenta", 10)
        for o in e.get("ornaments", []): dot(o, "cyan", o[2] * im.width)
        for b in e.get("bulbs", []): dot(b, "magenta", 7)
        x += im.width + 10
    sheet.save(sys.argv[1])
