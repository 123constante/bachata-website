"""Compare two folders of numbered PNG shots. Prints one line per shot that differs (or is missing)."""
import os
import sys

from PIL import Image, ImageChops

before, after = sys.argv[1], sys.argv[2]
names = sorted({n for d in (before, after) for n in os.listdir(d) if n.endswith('.png')}, key=lambda n: int(n[:-4]))
same = 0
for n in names:
    a, b = os.path.join(before, n), os.path.join(after, n)
    if not os.path.exists(a) or not os.path.exists(b):
        print(n, 'MISSING in', 'before' if not os.path.exists(a) else 'after')
        continue
    ia, ib = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    if ia.size != ib.size:
        print(n, 'SIZE', ia.size, '->', ib.size)
        continue
    box = ImageChops.difference(ia, ib).getbbox()
    if box is None:
        same += 1
        continue
    diff = ImageChops.difference(ia, ib).convert('L').point(lambda v: 255 if v > 24 else 0)
    px = sum(1 for v in diff.getdata() if v)
    print(n, 'DIFF box', box, 'pixels', px)
print('same:', same, 'of', len(names))
