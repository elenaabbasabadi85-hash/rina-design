"""
One-off: builds references/home/hero-mask.png, the silhouette of the guide in the hero photo, so the
homepage ribbon (src/app/HeroRibbon.tsx) can pass BEHIND her and never over her face or body.

Runs locally (the photo is never uploaded) with the open-source U^2-Net human segmentation model
(rembg release, Apache-2.0):  https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx

    python -I scripts/hero-mask.py <path/to/u2net_human_seg.onnx> <workdir>

Needs: numpy, onnxruntime, and node + sharp (already in the project) for image I/O.
Two passes: the whole photo finds the guide (largest person blob), then a crop around her is
segmented again at a higher effective resolution. Then `npm run hero` makes the web masks.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
import onnxruntime as ort

MODEL, WORK = sys.argv[1], Path(sys.argv[2])
WORK.mkdir(parents=True, exist_ok=True)
SRC = 'references/home/hero-clean.png'
OUT = 'references/home/hero-mask.png'
S = 320

def node(js):
    subprocess.run(['node', '-e', js], check=True)

def segment(raw_path):
    rgb = np.fromfile(raw_path, dtype=np.uint8).reshape(S, S, 3).astype(np.float32)
    x = rgb / max(rgb.max(), 1)
    x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    x = x.transpose(2, 0, 1)[None].astype(np.float32)
    sess = ort.InferenceSession(MODEL, providers=['CPUExecutionProvider'])
    d = sess.run(None, {sess.get_inputs()[0].name: x})[0][0, 0]
    return (d - d.min()) / max(d.max() - d.min(), 1e-6)

def largest_blob(m):
    """Keep only the largest connected component (the guide; drops small background people)."""
    h, w = m.shape
    lab = np.zeros((h, w), np.int32)
    best, best_n, cur = 0, 0, 0
    for y0 in range(h):
        for x0 in range(w):
            if m[y0, x0] and not lab[y0, x0]:
                cur += 1; n = 0; stack = [(y0, x0)]; lab[y0, x0] = cur
                while stack:
                    y, x = stack.pop(); n += 1
                    for yy, xx in ((y+1, x), (y-1, x), (y, x+1), (y, x-1)):
                        if 0 <= yy < h and 0 <= xx < w and m[yy, xx] and not lab[yy, xx]:
                            lab[yy, xx] = cur; stack.append((yy, xx))
                if n > best_n: best, best_n = cur, n
    return lab == best

sharp = "require('" + str(Path('node_modules/sharp').resolve()).replace(chr(92), '/') + "')"
node(f"{sharp}('{SRC}').metadata().then(m=>require('fs').writeFileSync('{WORK.as_posix()}/meta.json',JSON.stringify({{w:m.width,h:m.height}})))")
meta = json.loads((WORK / 'meta.json').read_text()); W, H = meta['w'], meta['h']

# pass 1: whole photo → bounding box of the guide
node(f"{sharp}('{SRC}').removeAlpha().resize({S},{S},{{fit:'fill'}}).raw().toBuffer().then(b=>require('fs').writeFileSync('{WORK.as_posix()}/full.rgb',b))")
blob = largest_blob(segment(WORK / 'full.rgb') > 0.5)
ys, xs = np.nonzero(blob)
pad = 0.12
x0 = max(0, int((xs.min() / S - pad) * W)); x1 = min(W, int((xs.max() / S + pad) * W))
y0 = max(0, int((ys.min() / S - pad) * H)); y1 = H
cw, ch = x1 - x0, y1 - y0
print('guide box', x0, y0, cw, ch)

# pass 2: the crop around her, segmented again
node(f"{sharp}('{SRC}').removeAlpha().extract({{left:{x0},top:{y0},width:{cw},height:{ch}}}).resize({S},{S},{{fit:'fill'}}).raw().toBuffer().then(b=>require('fs').writeFileSync('{WORK.as_posix()}/crop.rgb',b))")
m = segment(WORK / 'crop.rgb')
m = np.where(largest_blob(m > 0.5), m, 0)
(np.clip(m, 0, 1) * 255).astype(np.uint8).tofile(WORK / 'crop.mask')

# back to full size (bilinear in numpy), placed on a transparent canvas: white, alpha = mask
def resize(a, w, h):
    sy = (np.arange(h) + 0.5) * a.shape[0] / h - 0.5
    sx = (np.arange(w) + 0.5) * a.shape[1] / w - 0.5
    y0 = np.clip(np.floor(sy).astype(int), 0, a.shape[0] - 1); y1 = np.clip(y0 + 1, 0, a.shape[0] - 1)
    x0_ = np.clip(np.floor(sx).astype(int), 0, a.shape[1] - 1); x1_ = np.clip(x0_ + 1, 0, a.shape[1] - 1)
    fy = np.clip(sy - y0, 0, 1)[:, None]; fx = np.clip(sx - x0_, 0, 1)[None, :]
    top = a[y0][:, x0_] * (1 - fx) + a[y0][:, x1_] * fx
    bot = a[y1][:, x0_] * (1 - fx) + a[y1][:, x1_] * fx
    return top * (1 - fy) + bot * fy

alpha = np.zeros((H, W), np.float32)
piece = resize(m.astype(np.float32), cw, ch)
# firm up the edge a little (the model's edge is soft at this scale) without losing the feathering
piece = np.clip((piece - 0.35) / 0.4, 0, 1)
alpha[y0:y0 + ch, x0:x0 + cw] = piece
rgba = np.full((H, W, 4), 255, np.uint8)
rgba[..., 3] = (alpha * 255).round().astype(np.uint8)
rgba.tofile(WORK / 'full.rgba')
node(f"{sharp}(require('fs').readFileSync('{WORK.as_posix()}/full.rgba'),{{raw:{{width:{W},height:{H},channels:4}}}}).png().toFile('{OUT}')")
print('wrote', OUT)
