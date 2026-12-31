# run.py <folder with the stage and audit.*> <folder with vrm/> <out> [only…]: every body, tried on in a real browser
import sys, os, json, base64, time, threading, http.server, functools
from playwright.sync_api import sync_playwright
site, home, out = sys.argv[1:4]; only = sys.argv[4:]; os.makedirs(out, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, p):
        p = p.split('?')[0]; return os.path.join(home, p[1:]) if p.startswith('/vrm/') else os.path.join(site, p[1:])
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8123), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
names = sorted(f[:-4] for f in os.listdir(home + '/vrm') if f.endswith('.vrm')); names = [n for n in names if not only or any(o in n for o in only)]
res = {}; path = out + '/audit.json'
if os.path.exists(path): res = json.load(open(path))
with sync_playwright() as p:
    def start():
        b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(); g.goto('http://127.0.0.1:8123/audit.html'); g.wait_for_function('window.ready', timeout=20000); return b, g
    b, g = start(); t = time.time()
    for k, n in enumerate(names):
        if n in res and not only: continue
        try:
            r = g.evaluate('async (u) => { try { return await audit(u, ' + os.environ.get('RULE','{}') + '); } catch (e) { return { failed: String(e && e.message || e) }; } }', f'/vrm/{n}.vrm')
            for w in ('figure', 'face', 'sat'):
                if r.get(w): open(f'{out}/{n}.{w}.webp', 'wb').write(base64.b64decode(r.pop(w).split(',')[1]))
        except Exception as e: r = {'failed': 'page: ' + str(e)[:200]}; b.close(); b, g = start()
        res[n] = r
        if k % 10 == 9: json.dump(res, open(path, 'w')); print(k + 1, 'of', len(names), round(time.time() - t), 's', flush=True)
        if k % 60 == 59: b.close(); b, g = start()
    json.dump(res, open(path, 'w')); print('done', len(res), 'failed', [n for n, r in res.items() if r.get('failed')], flush=True); b.close()
