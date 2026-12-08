"""Test harness: serves the game (or one prototype) on a local web server and opens it in headless Chrome.

Test scripts in tools/game/ drive game/index.html; scripts in tools/<prototype>/ drive prototypes/<prototype>/index.html.
The folder name is how the harness knows what to load. Run scripts from their own folder:

    cd tools/big-hop-island-1 && python3 mech.py

The games load three.js from a CDN. The harness answers those requests from node_modules
(run `npm install` once in the repo root), so tests run offline and always use the same version.
Google Fonts requests are answered with an empty stylesheet, so text falls back to system fonts.

How tests drive a game: each prototype exposes a debug object on window (window.__bh for Big Hop,
window.__bvb for Bunny vs Bunny). Setting G.manual = true stops the game's own clock, and the test
then advances the physics by calling sim(1/120) itself, steering with input.bot = {mx, my, ...}.
That makes runs repeatable and fast: a bot can play minutes of game time in a second.
"""
import os, sys, threading, http.server, functools, socket
from contextlib import contextmanager
from playwright.sync_api import sync_playwright

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THREE_VERSION = '0.187.0'
THREE_DIR = os.path.join(REPO, 'node_modules', 'three', 'build')


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def _free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def _proto():
    # tools/<prototype>/<script>.py drives prototypes/<prototype>/; BH_PROTO overrides
    return os.environ.get('BH_PROTO') or os.path.basename(os.path.dirname(os.path.abspath(sys.argv[0])))


def _chrome():
    for p in (os.environ.get('CHROME_PATH'), '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'):
        if p and os.path.exists(p):
            return p
    return None  # Playwright's own Chromium (`python3 -m playwright install chromium`)


def _cdn(route):
    p = os.path.join(THREE_DIR, route.request.url.split('/build/')[-1].split('?')[0])
    if os.path.exists(p):
        route.fulfill(status=200, path=p, headers={'Content-Type': 'application/javascript', 'Access-Control-Allow-Origin': '*'})
    else:
        route.fulfill(status=404, body='missing: run npm install in the repo root')


@contextmanager
def game_page(viewport=(390, 844), dsf=1, touch=True, proto=None):
    """Yields (page, context) with the game loaded and ready. page.logs collects console errors and warnings."""
    name = proto or _proto()
    # tools/game/ drives the game itself (game/ at the repo root); any other folder drives prototypes/<name>/
    root = os.path.join(REPO, name) if name == 'game' else os.path.join(REPO, 'prototypes', name)
    if not os.path.exists(os.path.join(root, 'index.html')):
        raise SystemExit(f'Nothing to load at {root}. Run the script from tools/<name>/ or set BH_PROTO.')
    if not os.path.isdir(THREE_DIR):
        raise SystemExit('three.js not found: run `npm install` in the repo root first.')
    os.makedirs('shots', exist_ok=True)
    port = _free_port()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(_Quiet, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=_chrome(), headless=True,
                               args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
                                     '--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': viewport[0], 'height': viewport[1]}, device_scale_factor=dsf,
                            is_mobile=touch, has_touch=touch)
        page = ctx.new_page()
        page.logs = []
        # the software renderer warns when a screenshot reads pixels back; that is the test rig, not the game
        page.on('console', lambda m: page.logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') and 'GPU stall due to ReadPixels' not in m.text else None)
        page.on('pageerror', lambda e: page.logs.append(f'PAGEERROR: {e}'))
        page.route(f'https://cdn.jsdelivr.net/npm/three@{THREE_VERSION}/build/**', _cdn)
        page.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, body='', headers={'Content-Type': 'text/css'}))
        page.route('https://fonts.gstatic.com/**', lambda r: r.fulfill(status=404, body=''))
        page.goto(f'http://127.0.0.1:{port}/index.html')
        page.wait_for_function('window.__bhReady === true || window.__bvbReady === true', timeout=30000)
        try:
            yield page, ctx
        finally:
            b.close()
            srv.shutdown()
