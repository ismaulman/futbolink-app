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
VERIFIED_LABEL = "Verificado"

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

    def __init__(self, pw, run, label, acc, handler=None):
        super().__init__(pw, run, "Cuenta real con servidor vacío", "jugador")
        self.role, self.acc, self.state, self.handler = label, acc, {}, handler

    async def __aenter__(self):
        from lib import BASE
        self.browser = await self.pw.chromium.launch()
        self.page = await self.browser.new_page(viewport={"width": 390, "height": 844}, locale="es-AR")
        pg = self.page
        pg.set_default_timeout(5000)
        pg.on("pageerror", lambda e: self.errors.append(f"error: {e}"))
        pg.on("console", lambda m: m.type == "error" and not IGNORE.search(m.text) and self.errors.append(f"consola: {m.text[:300]}"))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.dismiss()))
        await pg.route("**/futbolink-production.up.railway.app/**", self.handler or make_server(self.acc, self.state))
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


# --------------------------------------------------------------- propuesta del jugador (Mis postulaciones)
JOB = lambda jid, title, rec: {"id": jid, "title": title, "nationality": "Italia", "location": "Bari", "salary": "800", "currencyType": "EUR",
                               "createdAt": "2026-12-01T10:00:00Z", "positions": ["Delantero Centro"], "recruiter": rec}
CLUB_REC = {"id": "44444444-4444-4444-4444-444444444444", "role": "PLAYER", "puesto": "Director Deportivo", "name": "Dir"}
AGENCY_REC = {"id": "55555555-5555-5555-5555-555555555555", "role": "RECRUITER", "puesto": "Agente FIFA", "nameAgency": "Agencia X"}


async def proposal(pw, run):
    acc = ACCOUNTS["jugador (cuenta)"]
    apps = [
        {"id": "a1", "status": "INTERESTED", "job": JOB("66666666-6666-6666-6666-666666666661", "Delantero – Club directo", CLUB_REC)},
        {"id": "a2", "status": "INTERESTED", "job": JOB("66666666-6666-6666-6666-666666666662", "Extremo – Por agencia", AGENCY_REC)},
        {"id": "a3", "status": "IN_REVIEW", "job": JOB("66666666-6666-6666-6666-666666666663", "Lateral – En revisión", CLUB_REC)},
    ]
    sent = {}
    base = make_server(acc, {})

    async def handler(route):
        url = route.request.url.split("railway.app", 1)[-1]
        if url.startswith(f"/applications/player/{acc['id']}"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(apps))
        if "/messages/player-proposals/eligibility/" in url:
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(
                {"eligible": True, "reason": None, "recruiterVerified": True, "jobId": apps[0]["job"]["id"], "jobTitle": apps[0]["job"]["title"], "jobSalary": "800", "jobCurrency": "EUR"}))
        if url.startswith("/messages/player-proposals") and route.request.method == "POST":
            sent["body"] = route.request.post_data_json
            return await route.fulfill(status=201, content_type="application/json", body="{}")
        await base(route)

    async with LiveSession(pw, run, "jugador con interés", acc, handler) as s:
        s.suite = "Propuesta del jugador"
        await s.page.evaluate("window.__e2e.tab('perfil')")
        await s.page.wait_for_timeout(300)

        async def open_apps(pg):
            await s.open("applications")
            await pg.wait_for_timeout(1500)
            n = await pg.get_by_text("Enviar propuesta", exact=True).count()
            assert n == 1, f"tenía que haber 1 botón de propuesta (solo la de club), hay {n}"
        await s.step("Mis postulaciones: propuesta solo en la búsqueda de un club", open_apps, must_see=["Delantero – Club directo", "Extremo – Por agencia", "Lateral – En revisión"])

        async def filter_interest(pg):
            await s.click("Interesados en vos")
        await s.step("Filtro por estado: interesados", filter_interest, must_see="Delantero – Club directo")

        async def send(pg):
            await s.click("Enviar propuesta")
            await pg.wait_for_timeout(600)
            await pg.get_by_placeholder("Monto").fill("1200")
            await s.click("Ya mismo")
            await pg.get_by_text("Enviar propuesta", exact=True).last.click()
            await pg.wait_for_timeout(800)
            b = sent.get("body") or {}
            assert b.get("recruiterId") == CLUB_REC["id"] and b.get("offer", {}).get("salaryAmount") == 1200, f"se mandó mal: {b}"
        await s.step("Enviar propuesta al club (sueldo, desde cuándo)", send, must_see="¡Propuesta enviada!")


# --------------------------------------------------------------- buscador del jugador: representación y directores deportivos
async def search_rep(pw, run):
    acc = ACCOUNTS["jugador (cuenta)"]
    base = make_server(acc, {})
    agents = {"data": [
        {"id": "77777777-7777-7777-7777-777777777771", "name": "Ana", "lastname": "Agente", "role": "RECRUITER", "source": "user", "country": "Italia", "imgUrl": None},
        {"id": "77777777-7777-7777-7777-777777777772", "name": "Talent Pro", "nameAgency": "Talent Pro", "role": "AGENCY", "source": "page", "country": "España", "imgUrl": None},
    ], "total": 2}
    people = {"users": [
        {"id": "88888888-8888-8888-8888-888888888881", "name": "Juan", "lastname": "Delantero", "role": "PLAYER", "puesto": "Jugador", "primaryPosition": "Delantero Centro", "nationality": "Argentina", "trajectoryVerifiedAt": "2026-01-01", "trayectorias": [{"club": "Club Atlético Sur", "fechaInicio": "2024-01-01"}]},
        {"id": "88888888-8888-8888-8888-888888888882", "name": "Pedro", "lastname": "Director", "role": "PLAYER", "puesto": "Director Deportivo", "nationality": "Italia"},
        {"id": "88888888-8888-8888-8888-888888888883", "name": "Luis", "lastname": "Libre", "role": "PLAYER", "puesto": "Jugador", "primaryPosition": "Portero", "nationality": "Uruguay", "trayectorias": []},
    ], "total": 3}
    quota = {"q": {"limit": 0, "used": 0, "remaining": 0}}

    async def handler(route):
        url = route.request.url.split("railway.app", 1)[-1]
        if url.startswith("/user/search-agents"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(agents))
        if url.startswith("/user/search/users"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(people))
        if url.endswith("/verification-status"):
            ok = "888888888883" in url
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps({"isVerified": ok}))
        if "/representation-requests-remaining" in url:
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(quota["q"]))
        if url.startswith("/agents/discover"):
            card = lambda i, n, c, p: {"id": i, "name": n, "imgUrl": None, "country": c, "verified": True, "players": p, "lastActiveAt": None,
                                       "createdAt": None, "canApply": p > 5, "responseRate": None, "pageSlug": None}
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps({
                "country": "italia", "recommended": [card("77777777-7777-7777-7777-777777777771", "Ana Agente", "Italia", 8)],
                "nearYou": [], "mostPlayers": [card("77777777-7777-7777-7777-777777777772", "Talent Pro", "España", 30)], "activeWeek": [], "newcomers": []}))
        if url.startswith("/agents/") and url.endswith("/profile"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps({
                "id": "77777777-7777-7777-7777-777777777771", "name": "Ana Agente", "imgUrl": None, "country": "Italia", "verified": True, "players": 8,
                "lastActiveAt": None, "createdAt": "2025-01-01T00:00:00Z", "canApply": True, "responseRate": 80, "pageSlug": None,
                "socials": {}, "languages": [], "worksIn": None, "page": None,
                "portfolio": [{"id": "88888888-8888-8888-8888-888888888881", "name": "Juan Delantero", "imgUrl": None, "position": "Delantero Centro",
                               "nationality": "Argentina", "age": 22, "club": "Club Atlético Sur", "league": None}]}))
        await base(route)

    async with LiveSession(pw, run, "buscador del jugador", acc, handler) as s:
        s.suite = "Buscador del jugador"

        async def people_(pg):
            await s.open("search")
            await pg.wait_for_timeout(400)
            await pg.keyboard.type("a")
            await pg.wait_for_timeout(1500)
            txt = await s.visible_text()
            assert "Pedro Director" not in txt, "el jugador ve a un director deportivo"
            assert "Juan Delantero" in txt and "Luis Libre" in txt, "faltan jugadores"
            # Sello solo para los verificados de verdad (Luis), no por tener la trayectoria revisada (Juan).
            await pg.wait_for_timeout(600)
            seals = await pg.get_by_label(VERIFIED_LABEL).count()
            assert seals == 1, f"sellos de verificado: {seals} (tendría que haber 1)"
        await s.step("No aparecen directores deportivos", people_)

        async def rep(pg):
            await pg.keyboard.press("Backspace")
            await s.click("Representación", exact=False, last=False)
            await pg.wait_for_timeout(1200)
        await s.step("Representación: agentes por secciones", rep, must_see=["Recomendados para vos", "Ana Agente", "Con más jugadores", "Talent Pro"])

        async def noplan(pg):
            await pg.get_by_label("Ana Agente").first.click()
            await pg.wait_for_timeout(1200)
        await s.step("Perfil del agente; sin plan: ver planes", noplan, must_see=["Representa a 8 jugadores", "Juan Delantero", "Para pedir representación necesitás un plan", "Ver planes en futbolink.net"])


async def recruit_live(pw, run):
    """Staff con cuenta: buscador (Top 10, ligas, filtros) y Recruit Match (posición busca sola)."""
    acc = ACCOUNTS["staff (cuenta)"]
    base = make_server(acc, {})
    pl = lambda i, n, l, pos, age, club, logo=None: {"id": i, "name": n, "lastname": l, "primaryPosition": pos, "age": age, "nationality": "Argentina",
        "trayectorias": [{"club": club, "fechaFinalizacion": None, "clubPageLogo": logo}] if club else []}
    rows = [
        {"player": pl("m1", "Bruno", "Sosa", "Delantero Centro", 22, "Sportivo Italiano"), "score": 91,
         "breakdown": [{"key": "position", "status": "match", "points": 30, "weight": 30}, {"key": "age", "status": "match", "points": 20, "weight": 20}, {"key": "league", "status": "partial", "points": 8, "weight": 15}]},
        {"player": pl("m2", "Iván", "Rojas", "Delantero Centro", 27, None), "score": 64,
         "breakdown": [{"key": "position", "status": "match", "points": 30, "weight": 30}, {"key": "age", "status": "miss", "points": 0, "weight": 20}]},
    ]
    users = [{"id": "u1", "name": "Tomás", "lastname": "Vega", "role": "PLAYER", "primaryPosition": "Extremo Izquierdo", "age": 20, "nationality": "Argentina", "trayectorias": []},
             {"id": "u2", "name": "Luca", "lastname": "Neri", "role": "PLAYER", "primaryPosition": "Portero", "age": 24, "nationality": "Italia", "trayectorias": [{"club": "ASD Vibonese", "fechaFinalizacion": None}]}]
    top = [{"id": f"t{i}", "rank": i + 1, "name": n, "lastname": "", "primaryPosition": "Mediocampista Central", "nationality": "Italia", "age": 21 + i, "views": 90 - i * 7}
           for i, n in enumerate(["Marco Testa", "Pietro Galli", "Nico Russo"])]
    leagues = [{"id": "lgA", "name": "Serie D", "division": "Cuarta división"}, {"id": "lgB", "name": "Eccellenza", "division": "Quinta división"}]

    props = [
        {"id": "th1", "status": "ACCEPTED", "stage": "AGREED", "createdAt": "2026-12-01T10:00:00Z", "player": {"id": "pp1", "name": "Bruno Sosa"}, "offer": {"type": "CONTRACT", "organization": {"name": "Club Prueba"}}, "negotiation": {}},
        {"id": "th2", "status": "OPEN", "stage": "SENT", "createdAt": "2026-12-10T10:00:00Z", "player": {"id": "pp2", "name": "Iván Rojas"}, "offer": {"type": "CONTRACT"}, "negotiation": {}},
    ]
    posted = []

    async def handler(route):
        url = route.request.url.split("railway.app", 1)[-1]
        J = lambda o: route.fulfill(status=200, content_type="application/json", body=json.dumps(o))
        if url.startswith("/messages/proposals/mine"): return await J(props)
        if url.startswith("/messages/threads/th1/signing") and route.request.method == "POST":
            posted.append(route.request.post_data)
            return await J({"stage": "WAITING"})
        if url.startswith("/messages/threads/th1"):
            return await J({"thread": {"id": "th1", "kind": "PROPOSAL", "status": "ACCEPTED", "signing": {"stage": "TALKS", "mine": None, "other": None, "canAnswer": True, "signedAt": None, "publish": {"mine": None, "other": None}}}, "messages": []})
        if url.startswith("/recruit-entitlements/me"):
            return await J({"plan": {"tier": "PRO"}, "capabilities": {"canSearch": True, "maxResults": None, "allowedFilters": ["age", "nationality", "pasaporteUe", "leagueExperience", "availability", "contract"],
                                                                      "canSeeCompatibility": True, "canViewContacts": True, "canUseShortlist": True, "canReceiveAlerts": True}})
        if url.startswith("/recruit-match/featured"): return await J({"results": rows[:1], "total": 1})
        if url.startswith("/recruit-match/search"): return await J({"results": rows, "total": 2, "criteria": {"position": "Delantero Centro", "profileKind": "FOOTBALLER"}})
        if url.startswith("/weekly-top/most-viewed"): return await J(top)
        if url.startswith("/organization-pages/leagues-for-filter"): return await J(leagues)
        if url.startswith("/user/search/users"):
            only = [u for u in users if "currentLeagueId=lgA" not in url or u["id"] == "u2"]
            return await J({"users": only, "total": len(only)})
        await base(route)

    async with LiveSession(pw, run, "reclutar", acc, handler) as s:
        s.suite = "Buscador y Recruit Match (cuenta real)"

        async def buscar(pg):
            await pg.evaluate("window.__e2e.tab('buscar')")
            await pg.wait_for_timeout(1200)
        await s.step("Buscador: filtros y tarjetas simples", buscar, must_see=["Buscar jugadores", "Filtros", "Tomás Vega", "Sin club", "ASD Vibonese"])

        async def liga(pg):
            await pg.get_by_label("País donde juega", exact=True).first.click()
            await pg.wait_for_timeout(400)
            await pg.get_by_text("Italia", exact=True).last.click()
            await pg.wait_for_timeout(600)
            await pg.get_by_label("Liga", exact=True).first.click()
            await pg.wait_for_timeout(600)
            await pg.get_by_text("Serie D", exact=True).last.click()
            await pg.wait_for_timeout(1000)
        await s.step("Buscador: país y liga traen sus jugadores", liga, must_see=["Luca Neri", "1 jugador"])

        async def match(pg):
            await pg.evaluate("window.__e2e.open('match')")
            await pg.wait_for_timeout(1000)
        await s.step("Recruit Match: posiciones a la vista", match, must_see=["¿Qué posición buscás?", "Delantero Centro", "Más criterios"])

        async def pick(pg):
            await pg.get_by_label("Delantero Centro", exact=True).first.click()
            await pg.wait_for_timeout(1600)
        await s.step("Recruit Match: al tocar la posición busca sola", pick, must_see=["Bruno Sosa", "91% compatible", "Iván Rojas", "Sin club"])

        async def seguimiento(pg):
            await pg.evaluate("window.__e2e.open(null)")
            await pg.evaluate("window.__e2e.tab('inicio')")
            await pg.wait_for_timeout(1500)
            await pg.get_by_text("Tus propuestas", exact=True).first.scroll_into_view_if_needed()
        await s.step("Inicio: Tus propuestas y ¿se concretó?", seguimiento, must_see=["enviadas", "aceptada", "¿Se concretó el fichaje de Bruno Sosa?"])

        async def si(pg):
            await pg.get_by_text("Sí, se fichó", exact=True).first.click()
            await pg.wait_for_timeout(800)
            assert posted and '"YES"' in posted[0], f"no se mandó YES: {posted}"
        await s.step("Responder Sí se guarda en el servidor", si, must_see="Cuando Bruno Sosa también lo confirme")


async def org_pages(pw, run):
    """Páginas de club y liga con cuenta real: estadio, plantel, qué busca, escalera y grupos."""
    acc = ACCOUNTS["jugador (cuenta)"]
    base = make_server(acc, {})
    CLUB, LIGA = "c0000000-0000-0000-0000-000000000001", "l0000000-0000-0000-0000-000000000004"
    lg = lambda i, n, d, cat=None: {"id": i, "type": "LEAGUE", "name": n, "country": "Italia", "division": d, "status": "APPROVED", "category": cat}
    siblings = {"data": [lg("l1", "Serie A", "Primera división"), lg("l2", "Serie B", "Segunda división"), lg("l3", "Serie C", "Tercera división"),
                         lg(LIGA, "Serie D", "Cuarta división"), lg("l5", "Eccellenza Calabria", "Quinta división"),
                         lg("l6", "Eccellenza Sicilia", "Quinta división"), lg("l7", "Eccellenza Lazio", "Quinta división")]}
    clubs = {"data": [{"id": f"cc{i}", "type": "CLUB", "name": n, "groupName": g, "country": "Italia", "region": "Calabria"}
                      for i, (n, g) in enumerate([("ASD Vibonese", "Girone I"), ("US Locri", "Girone I"), ("Trapani", "Girone I"), ("Ravenna", "Girone D")])]}
    club = {"id": CLUB, "type": "CLUB", "name": "ASD Vibonese", "country": "Italia", "region": "Calabria", "province": "Vibo Valentia",
            "foundationYear": "1928", "description": "Club histórico de Calabria.", "stadiumName": "Stadio Luigi Razza", "stadiumCapacity": 6000,
            "stadiumYear": "1931", "stadiumSurface": "Césped natural", "groupName": "Girone I", "viewsCount": 120,
            "league": {"id": LIGA, "name": "Serie D", "division": "Cuarta división", "country": "Italia"}}
    league = {**lg(LIGA, "Serie D", "Cuarta división"), "leagueTier": "Semiprofesional", "description": "Cuarta categoría del fútbol italiano."}
    squad = [{"id": "p1", "name": "Marco", "lastname": "Bianchi", "role": "PLAYER", "primaryPosition": "Delantero Centro", "squadCategory": "Primera"},
             {"id": "p2", "name": "Luca", "lastname": "Rossi", "role": "PLAYER", "primaryPosition": "Portero", "squadCategory": "Juveniles"}]

    async def handler(route):
        url = route.request.url.split("railway.app", 1)[-1]
        J = lambda o: route.fulfill(status=200, content_type="application/json", body=json.dumps(o))
        if url == f"/organization-pages/{CLUB}": return await J(club)
        if url == f"/organization-pages/{LIGA}": return await J(league)
        if url.endswith("/engagement"): return await J({"followers": 37, "following": False})
        if url.endswith(f"{CLUB}/squad"): return await J(squad)
        if url.startswith(f"/scouting/clubs/{CLUB}/needs"): return await J({"positions": ["Delantero Centro", "Lateral Izquierdo"], "minAge": 18, "maxAge": 24})
        if url.startswith("/organization-pages?type=LEAGUE"): return await J(siblings)
        if url.startswith("/organization-pages?type=CLUB"): return await J(clubs)
        if url.endswith("/league-stats"): return await J({"players": 412, "averageAge": 23.4, "openOffers": 9})
        await base(route)

    async with LiveSession(pw, run, "páginas", acc, handler) as s:
        s.suite = "Páginas de club y liga (cuenta real)"

        async def club_(pg):
            await pg.evaluate(f"window.__e2e.page('{CLUB}', 'CLUB')")
            await pg.wait_for_timeout(1500)
        await s.step("Club: liga, estadio y plantel", club_, must_see=["ASD Vibonese", "Serie D", "Stadio Luigi Razza", "Plantel (2)", "Marco Bianchi", "37 seguidores"])

        async def stadium(pg):
            await s.click("Estadio")
            await pg.wait_for_timeout(500)
        await s.step("Club: estadio con capacidad", stadium, must_see=["Capacidad", "Césped natural"])

        async def needs(pg):
            await s.click("Club", exact=True)
            await pg.wait_for_timeout(500)
        await s.step("Club: qué busca e info", needs, must_see=["Qué busca el club", "Delantero Centro", "Club histórico de Calabria."])

        async def league_(pg):
            await pg.evaluate(f"window.__e2e.page('{LIGA}', 'LEAGUE')")
            await pg.wait_for_timeout(1500)
        await s.step("Liga: clubes por grupo", league_, must_see=["Serie D", "Clubes (4)", "Girone D", "Girone I", "ASD Vibonese"])

        async def ladder(pg):
            await s.click("Escalera")
            await pg.wait_for_timeout(500)
        await s.step("Liga: escalera y regionales", ladder, must_see=["Serie A", "Serie B", "Serie C", "Estás acá", "Ligas regionales (3)"])


async def explore_top(pw, run):
    """Explorar con cuenta real: Top 10 de la semana y últimos fichajes vienen del servidor."""
    acc = ACCOUNTS["jugador (cuenta)"]
    base = make_server(acc, {})
    top = [{"id": f"99999999-9999-9999-9999-99999999999{i}", "rank": i + 1, "name": n, "lastname": "Top", "primaryPosition": "Delantero Centro",
            "nationality": "Argentina", "imgUrl": None, "age": 23, "views": 50 - i} for i, n in enumerate(["Ariel", "Bruno", "Ciro"])]
    signings = {"items": [{"id": "s1", "playerName": "Fede Fichaje", "playerAge": 24, "playerPosition": "Portero", "type": "LIBRE",
                           "toClubName": "Club Destino", "signingDate": "2026-12-01", "window": "2026-W", "viewsCount": 3}], "total": 1}

    async def handler(route):
        url = route.request.url.split("railway.app", 1)[-1]
        if url.startswith("/weekly-top/most-viewed"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(top))
        if url.startswith("/fichajes?"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(signings))
        await base(route)

    async with LiveSession(pw, run, "explorar", acc, handler) as s:
        s.suite = "Explorar (cuenta real)"

        async def open_(pg):
            await s.tab("explorar")
            await pg.wait_for_timeout(1500)
        await s.step("Top 10 de la semana y fichajes reales", open_, must_see=["Top 10 de la semana", "Ariel Top", "50 visitas", "Últimos fichajes", "Fede Fichaje"])


async def coach_ficha(pw, run):
    """Coach (soporte con IA) con cuenta real, y la ficha sin datos de contacto."""
    acc = ACCOUNTS["jugador (cuenta)"]
    base = make_server(acc, {})
    reply = {"id": "c1", "status": "AI", "messages": [
        {"id": "m1", "role": "USER", "body": "Tengo una duda sobre mi cuenta", "createdAt": "2026-12-12T10:00:00Z"},
        {"id": "m2", "role": "AI", "body": "Podés cambiar tu contraseña desde **Ajustes**.", "createdAt": "2026-12-12T10:00:02Z"}]}

    async def handler(route):
        url = route.request.url.split("railway.app", 1)[-1]
        if url.startswith("/support/message"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(reply))
        if url.startswith("/support/me"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps({"enabled": True, "unread": 0}))
        if url.startswith("/support/case"):
            return await route.fulfill(status=200, content_type="application/json", body="null")
        if url.startswith("/support/message"):
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps(reply))
        await base(route)

    async with LiveSession(pw, run, "coach", acc, handler) as s:
        s.suite = "Coach y ficha (cuenta real)"

        async def coach(pg):
            await s.open("help")
            await pg.wait_for_timeout(500)
            await s.click("Hablar con Coach")
            await pg.wait_for_timeout(800)
            await s.click("Mi cuenta", last=True)
            await pg.wait_for_timeout(1500)
        await s.step("Coach responde y pregunta si se resolvió", coach, must_see=["Podés cambiar tu contraseña desde", "¿Pudimos resolver tu consulta?"])

        async def ficha(pg):
            await s.open("cv")
            await pg.wait_for_timeout(900)
            txt = await s.visible_text()
            assert "@" not in txt, "la ficha muestra un mail"
        await s.step("Ficha sin mail ni teléfono", ficha, must_see=["Mi ficha FutboLink", "Contacto a través de FutboLink"])


async def change_email(pw, run):
    """Cambiar el mail con cuenta real: contraseña → código al mail nuevo → mail cambiado."""
    acc = ACCOUNTS["jugador (cuenta)"]
    base = make_server(acc, {})
    sent = {}

    async def handler(route):
        url = route.request.url.split("railway.app", 1)[-1]
        if url.startswith("/account/email-change/request"):
            sent["req"] = json.loads(route.request.post_data or "{}")
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "expiresInMinutes": 15}))
        if url.startswith("/account/email-change/confirm"):
            body = json.loads(route.request.post_data or "{}")
            if body.get("code") != "482913":
                return await route.fulfill(status=400, content_type="application/json", body=json.dumps({"message": "El código no es correcto."}))
            return await route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "email": "nuevo@futbolink.test"}))
        await base(route)

    async with LiveSession(pw, run, "cambiar mail", acc, handler) as s:
        s.suite = "Cambiar el mail (cuenta real)"
        pg = s.page

        async def step1(pg):
            await s.open("settings")
            await pg.wait_for_timeout(600)
            await s.click("Cambiar")
            await pg.wait_for_timeout(500)
            await pg.get_by_placeholder("nombre@mail.com").fill("nuevo@futbolink.test")
            await pg.locator("input[type=password]").fill("secreta123")
            await s.click("Mandar código")
            await pg.wait_for_timeout(800)
            assert sent.get("req") == {"newEmail": "nuevo@futbolink.test", "password": "secreta123"}, f"pedido raro: {sent}"
        await s.step("Pide el código con mail nuevo y contraseña", step1, must_see="Te mandamos un código de 6 cifras")

        async def wrong(pg):
            await pg.get_by_placeholder("000000").fill("111111")
            await s.click("Confirmar")
            await pg.wait_for_timeout(700)
        await s.step("Código incorrecto: avisa", wrong, must_see="El código no es correcto.")

        async def ok(pg):
            await pg.get_by_placeholder("000000").fill("482913")
            await s.click("Confirmar")
            await pg.wait_for_timeout(700)
        await s.step("Código correcto: mail cambiado", ok, must_see=["¡Listo!", "nuevo@futbolink.test"])
