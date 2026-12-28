"""Draws public/film: the camera film as pictures, for browsers without 3D graphics (reel.js plays them).
Run it again after changing shots.js, camera.js, leather.js or the model, or both versions will not match any more.

    pip install playwright pillow numpy && playwright install chromium
    python tools/film.py            (about an hour without a graphics card; it carries on where it stopped)
"""
import asyncio, base64, functools, http.server, json, os, sys, threading
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.join(HERE, '..', 'public'); RAW = os.path.join(HERE, 'film-raw'); OUT = os.path.join(SITE, 'film')
TIME = {1: (0, .09), 2: (.83, 1.22), 3: (1.94, 2.33), 4: (2.98, 3.40), 5: (4.12, 4.50), 6: (5.32, 5.80)}   # the same as in shots.js
BETWEEN = {1: 38, 2: 46, 3: 36, 4: 38, 5: 78}                                                              # pictures from each shot to the next

def moments():
    """[time, 1 for a resting shot]"""
    T = []
    for n, (a, b) in TIME.items():
        T += [(b, 0)] if n == 1 else [(round(float(t), 4), 1) for t in np.linspace(a, b, 5 if n < 6 else 3)]
        if n < 6: c = TIME[n + 1][0]; T += [(round(float(b + (c - b) * u), 4), 0) for u in np.linspace(0, 1, BETWEEN[n] + 2)[1:-1]]
    return T

# A picture shows a 1500 by 778 screen with 300 more at the sides and 120 above and below, the same as in reel.js. Only the part with the camera in it is
# kept, and the smaller that part is, the finer it is drawn. More samples where the lens is wide open.
DRAW = '''async ([t, rest]) => { const L = window.__lumino, C = L.C, W = 1500, H = 778, gl = document.querySelector('.gl'), p = L.pose(t, window.ref = window.ref || L.bases(W, H, H, false), W, H);
 const shoot = (x, y, w, h, r, n) => { C.size(w, h, r); C.cfg.samples = n; C.focusReset(); let g = 0; while (C.refine({ ...p, X: p.X + 300 - x, Y: p.Y + 120 - y }, .25) && g++ < 400); };
 shoot(0, 0, 2000, 1018, .25, 1); const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 500; c.height = 254; q.drawImage(gl, 0, 0, 500, 254); const a = q.getImageData(0, 0, 500, 254).data; let x0 = 500, y0 = 254, x1 = 0, y1 = 0;
 for (let y = 0; y < 254; y++) for (let x = 0; x < 500; x++) if (a[4 * (y * 500 + x) + 3] > 2) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
 const soft = 3 + Math.round((p.blur || 0) * 60); x0 = Math.max(0, x0 - soft) * 4; y0 = Math.max(0, y0 - soft) * 4; x1 = Math.min(2000, (x1 + 1 + soft) * 4); y1 = Math.min(1018, (y1 + 1 + soft) * 4); const w = x1 - x0, h = y1 - y0;
 const r = rest ? Math.min(1.6, Math.max(1, Math.sqrt(1.5e6 / (w * h)))) : Math.min(1.5, Math.max(.72, Math.sqrt(1.1e6 / (w * h)))); shoot(x0, y0, w, h, r, Math.round((rest ? 16 : 4) + Math.min(1, (p.blur || 0) / .15) * (rest ? 32 : 18))); return [gl.toDataURL('image/png'), [x0, y0, w, h]]; }'''
# the page itself would choose the pictures on a computer without a graphics card; here it must use its 3D camera
FORCE = '''const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { if (o) delete o.failIfMajorPerformanceCaveat; return g.call(this, k, o); }; const q = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (p) { return p === 37446 ? 'drawing' : q.call(this, p); };'''

async def draw(T, port):
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = await b.new_page(viewport=dict(width=900, height=460)); g.set_default_timeout(900000)
        await g.add_init_script(FORCE); await g.goto(f'http://127.0.0.1:{port}/'); await g.wait_for_function('() => window.__lumino'); await g.evaluate('() => { window.requestAnimationFrame = () => 0; }')
        for i, m in enumerate(T):
            f = f'{RAW}/{i:03d}.png'
            if os.path.exists(f): continue
            d, box = await g.evaluate(DRAW, list(m)); json.dump(box, open(f[:-3] + 'json', 'w')); open(f + '.part', 'wb').write(base64.b64decode(d.split(',')[1])); os.rename(f + '.part', f); print(i + 1, 'of', len(T), flush=True)
        await b.close()

def pack(T):
    os.makedirs(OUT, exist_ok=True)
    def one(i):
        m = Image.open(f'{RAW}/{i:03d}.png').convert('RGBA'); a = np.asarray(m)[..., 3] > 40; x, y, w, h = json.load(open(f'{RAW}/{i:03d}.json'))
        edge = x == 0 and a[:, :3].any(1).sum() > 6, y == 0 and a[:3].any(0).sum() > 6, x + w == 2000 and a[:, -3:].any(1).sum() > 6, y + h == 1018 and a[-3:].any(0).sum() > 6      # left, top, right, bottom
        m.save(f'{OUT}/{i:03d}.webp', quality=76 if T[i][1] else 70, method=6, alpha_quality=75); return [T[i][0], T[i][1], sum(int(v) << k for k, v in enumerate(edge)), x, y, w, h]
    with ThreadPoolExecutor() as p: L = list(p.map(one, range(len(T))))
    json.dump(L, open(f'{OUT}/film.json', 'w'), separators=(',', ':')); print(len(L), 'pictures,', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB')

if __name__ == '__main__':
    os.makedirs(RAW, exist_ok=True); T = moments(); s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(type('Quiet', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *a: None}), directory=SITE))
    threading.Thread(target=s.serve_forever, daemon=True).start(); asyncio.run(draw(T, s.server_address[1])); pack(T)
