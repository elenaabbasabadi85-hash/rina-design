import sys
from PIL import Image
n = sys.argv[1]; k = int(sys.argv[2]) if len(sys.argv) > 2 else 4
ts = [Image.open(f'/home/claude/rina3d/out/{n}_t{i}.png').convert('RGB') for i in range(k)]
W = ts[0].size[0]; H = sum(t.size[1] for t in ts)
c = Image.new('RGB', (W, H)); y = 0
for t in ts: c.paste(t, (0, y)); y += t.size[1]
c.save(f'/home/claude/rina3d/web2/pano-{n}.jpg', quality=85, optimize=True, progressive=True)
c.resize((1600, 800)).save(f'/home/claude/rina3d/out/{n}_preview.jpg', quality=82)
print(n, W, H)
