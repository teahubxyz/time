# pics.py <out of run.py> <folder for the pictures> <folder with Skoot's sheets>: the picture of each of them, for picking one
import sys, os, json
from PIL import Image
out, to, sheets = sys.argv[1:4]; n = 0; size = 0; r = json.load(open(out + '/audit.json'))
for k in r:
    s, i = k.rsplit('_', 1)
    if s == 'grifters-squaddies': continue
    im = Image.open(f'{out}/{k}.figure.webp').convert('RGBA').resize((200, 250), Image.LANCZOS); os.makedirs(f'{to}/{s}', exist_ok=True); p = f'{to}/{s}/{i}.webp'; im.save(p, 'WEBP', quality=80, method=6, alpha_quality=85); n += 1; size += os.path.getsize(p)
print(n, 'figures', round(size / 1e6, 2), 'MB')
d = json.load(open('/tmp/roster.json')); j = 0; S = {}; n = size = 0
for s in d['order']:
    c = d['c'][s]; many = len(c['names'].split('|')) if c.get('names') else len(c['tok'].split(','))
    for i in range(many):
        if s == 'grifters-squaddies':
            f, k = divmod(j, 266); S.setdefault(f, Image.open(f'{sheets}/sheet{f}.webp').convert('RGB')); x, y = k % 19 * 100, k // 19 * 138; im = S[f].crop((x + 5, y + 2, x + 95, y + 2 + 112)); os.makedirs(f'{to}/{s}', exist_ok=True); p = f'{to}/{s}/{i}.webp'; im.save(p, 'WEBP', quality=72, method=6); n += 1; size += os.path.getsize(p)
        j += 1
print(n, 'squaddies', round(size / 1e6, 2), 'MB')
