"""Ayudantes de la lista fija de recorridos (pruebas automáticas) de la app FutboLink.

Corre la versión web de la app (export de Expo) en un navegador sin ventana, con el
servidor simulado: nunca toca el servidor real ni crea datos en FutboLink.
"""
import asyncio, json, os, re, time
from playwright.async_api import async_playwright

BASE = os.environ.get("E2E_URL", "http://localhost:8099/?e2e=1")
OUT = os.environ.get("E2E_OUT", os.path.join(os.path.dirname(__file__), "out"))
ROLES = {"jugador": "Jugador", "club": "Club", "agencia": "Agencia"}

# Errores de la consola que no son de la app (red bloqueada en la prueba, avisos de librerías).
IGNORE = re.compile(r"Failed to load resource|net::ERR|r2\.dev|flagcdn|expo\.dev|favicon|ResizeObserver|Download the React DevTools|shadow\*|textShadow|pointerEvents is deprecated|props.pointerEvents|useNativeDriver|aria-hidden|Blocked aria|Unexpected text node|deprecated", re.I)


class Run:
    def __init__(self):
        self.results = []  # dicts: suite, name, ok, detail, shot, secs

    def add(self, **kw):
        self.results.append(kw)
        mark = "OK " if kw["ok"] else "FALLA"
        print(f"[{mark}] {kw['suite']} · {kw['name']}" + ("" if kw["ok"] else f" — {kw['detail'][:160]}"), flush=True)


async def fake_server(route):
    """Servidor simulado: responde vacío a todo (el modo demo usa sus propios datos)."""
    req = route.request
    body = "[]" if req.method == "GET" and re.search(r"/(list|search|threads|notifications|jobs|applications)(\?|$)", req.url) else "{}"
    await route.fulfill(status=200, content_type="application/json", body=body)


class Session:
    """Un navegador con la app abierta y logueada en modo demo con un rol."""

    def __init__(self, pw, run, suite, role):
        self.pw, self.run, self.suite, self.role = pw, run, suite, role
        self.errors = []

    async def __aenter__(self):
        self.browser = await self.pw.chromium.launch()
        self.page = await self.browser.new_page(viewport={"width": 390, "height": 844}, locale="es-AR", device_scale_factor=1)
        pg = self.page
        pg.set_default_timeout(5000)
        pg.on("pageerror", lambda e: self.errors.append(f"error: {e}"))
        pg.on("console", lambda m: m.type == "error" and not IGNORE.search(m.text) and self.errors.append(f"consola: {m.text[:300]}"))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.dismiss()))
        await pg.route("**/futbolink-production.up.railway.app/**", fake_server)
        await pg.goto(BASE)
        await pg.get_by_text("Iniciar sesión con email", exact=True).click(timeout=15000)
        await pg.get_by_text(ROLES[self.role], exact=True).first.click()
        await pg.get_by_text("Entrar en modo demo (sin cuenta)", exact=True).click()
        await pg.wait_for_function("window.__e2e && window.__e2e.role()", timeout=10000)
        await pg.wait_for_timeout(1200)
        return self

    async def __aexit__(self, *a):
        await self.browser.close()

    async def visible_text(self):
        return await self.page.evaluate("document.body.innerText")

    async def step(self, name, fn, must_see=None):
        """Corre un paso; falla si hay error en la app, pantalla en blanco o no aparece `must_see`."""
        pg = self.page
        self.errors.clear()
        t0 = time.time()
        detail, ok = "", True
        try:
            await fn(pg)
            await pg.wait_for_timeout(700)
            if must_see:
                for txt in [must_see] if isinstance(must_see, str) else must_see:
                    await pg.get_by_text(txt, exact=False).first.wait_for(state="visible", timeout=5000)
            txt = await self.visible_text()
            if len(txt.strip()) < 15:
                ok, detail = False, "pantalla en blanco"
        except Exception as e:
            ok, detail = False, str(e).split("\n")[0]
        if self.errors:
            ok = False
            detail = (detail + " | " if detail else "") + " / ".join(dict.fromkeys(self.errors))
        safe = re.sub(r"[^a-z0-9]+", "_", f"{self.suite}_{self.role}_{name}".lower()).strip("_")[:90]
        shot = os.path.join(OUT, safe + ".png")
        try:
            await pg.screenshot(path=shot)
        except Exception:
            shot = ""
        self.run.add(suite=self.suite, role=self.role, name=name, ok=ok, detail=detail, shot=shot, secs=round(time.time() - t0, 1))
        return ok

    # atajos
    async def tab(self, key):
        await self.page.evaluate(f"window.__e2e.tab('{key}')")

    async def open(self, overlay):
        await self.page.evaluate(f"window.__e2e.open('{overlay}')")

    async def click(self, text, exact=True, last=False):
        loc = self.page.get_by_text(text, exact=exact)
        await (loc.last if last else loc.first).click()

    async def label(self, text):
        await self.page.get_by_label(text, exact=True).first.click()

    async def back(self):
        await self.page.get_by_label("Back").first.click()
