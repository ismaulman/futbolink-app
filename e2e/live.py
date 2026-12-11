"""Recorrido 3: cuenta real (como si entraras con tu mail) contra un servidor simulado VACÍO.

Prueba el caso de una cuenta nueva sin datos: todas las pantallas tienen que abrir y mostrar
su estado vacío sin romperse. También prueba qué pasa si el servidor se cae.
"""
import asyncio, base64, json, re, time, os
from lib import Session, OUT, IGNORE
from crawl import TABS, OVERLAYS

ACCOUNTS = {
    "jugador (cuenta)": {"id": "11111111-1111-1111-1111-111111111111", "role": "PLAYER", "puesto": None, "name": "Prueba", "lastname": "Jugador"},
    "staff (cuenta)": {"id": "22222222-2222-2222-2222-222222222222", "role": "PLAYER", "puesto": "Entrenador", "name": "Prueba", "lastname": "Staff", "searchIntent": "BOTH"},
    "agencia (cuenta)": {"id": "33333333-3333-3333-3333-333333333333", "role": "RECRUITER", "puesto": "Agente FIFA", "name": "Prueba", "nameAgency": "Agencia Prueba"},
}


def jwt(acc):
    b = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
    return f'{b({"alg": "none"})}.{b({"id": acc["id"], "role": acc["role"], "puesto": acc["puesto"], "email": "prueba@futbolink.test", "exp": int(time.time()) + 3600})}.x'


def make_server(acc, state):
    user = {**acc, "email": "prueba@futbolink.test", "subscriptionType": "Amateur", "nationality": "Argentina", "imgUrl": None}

    async def handler(route):
        req = route.request
        url = req.url.split("railway.app", 1)[-1]
        if state.get("down"):
            return await route.fulfill(status=503, content_type="application/json", body='{"message":"down"}')
        if req.method == "GET" and re.match(rf"^/user/{acc['id']}(\?|$)", url):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(user))
        body = "[]" if req.method == "GET" and not re.search(r"/(me|status|stats|summary|count|entitlements|onboarding-status|plan)(\?|/|$)", url) else "{}"
        await route.fulfill(status=200, content_type="application/json", body=body)
    return handler


# Datos inventados del modo demo: NUNCA tienen que aparecer en una cuenta real.
DEMO_MARKERS = ["LUCAS24", "1284", "Matteo Rossi", "Lucas Fernández", "Diego Ramírez", "Sports Link", "86 visitas",
                "Delanteros", "Para ver en vivo", "Perth United", "Sur Talent", "Marco Bellini", "Gol Sports"]


class LiveSession(Session):
    async def step(self, name, fn, must_see=None):
        ok = await super().step(name, fn, must_see)
        txt = await self.visible_text()
        leaks = [m for m in DEMO_MARKERS if m in txt]
        if leaks and ok:
            r = self.run.results[-1]
            r["ok"] = False
            r["detail"] = "muestra datos de demo en una cuenta real: " + ", ".join(leaks)
            print(f"   ↳ {r['detail']}")
        return ok and not leaks

    def __init__(self, pw, run, label, acc):
        super().__init__(pw, run, "Cuenta real con servidor vacío", "jugador")
        self.role, self.acc, self.state = label, acc, {}

    async def __aenter__(self):
        from lib import BASE
        self.browser = await self.pw.chromium.launch()
        self.page = await self.browser.new_page(viewport={"width": 390, "height": 844}, locale="es-AR")
        pg = self.page
        pg.set_default_timeout(5000)
        pg.on("pageerror", lambda e: self.errors.append(f"error: {e}"))
        pg.on("console", lambda m: m.type == "error" and not IGNORE.search(m.text) and self.errors.append(f"consola: {m.text[:300]}"))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.dismiss()))
        await pg.route("**/futbolink-production.up.railway.app/**", make_server(self.acc, self.state))
        await pg.goto(BASE)
        await pg.wait_for_function("!!window.__e2eLogin", timeout=15000)
        await pg.evaluate(f"window.__e2eLogin('{jwt(self.acc)}')")
        await pg.wait_for_function("window.__e2e && window.__e2e.role()", timeout=10000)
        await pg.wait_for_timeout(1500)
        return self


async def live(pw, run):
    for label, acc in ACCOUNTS.items():
        async with LiveSession(pw, run, label, acc) as s:
            for t in TABS:
                await s.step(f"pestaña {t}", lambda pg, t=t: s.tab(t))
            for o in OVERLAYS:
                if o == "folders":  # con cuenta real "Mis carpetas" abre el tablero de candidatos ("board")
                    continue
                await s.step(f"pantalla {o}", lambda pg, o=o: s.open(o))
            # servidor caído: tiene que avisar, no romperse
            async def down(pg):
                s.state["down"] = True
                await s.tab("mercado")
                await pg.wait_for_timeout(1500)
            await s.step("servidor caído: la app avisa y no se rompe", down)
            s.state["down"] = False
