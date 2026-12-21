"""Recorrido 2: lo que hace una persona de verdad, tocando botones, con cada rol.

Cada paso revisa que aparezca lo esperado. Si un texto de la app cambia, se ajusta acá.
"""
from lib import Session


async def jugador(pw, run):
    """Jugador"""
    async with Session(pw, run, "Jugador", "jugador") as s:
        pg = s.page

        async def open_offer(pg):
            await s.tab("mercado")
            await pg.wait_for_timeout(600)
            await s.click("Todas")
            await pg.wait_for_timeout(500)
            await s.click("Delantero Centro – Eccellenza")

        await s.step("Mercado: abrir una oferta", open_offer, must_see=["Publicada", "Aplicar ahora"])

        async def save(pg):
            await pg.get_by_label("Guardar oferta").first.click()
        await s.step("Oferta: guardar", save)
        await s.step("Oferta: queda marcada como guardada", lambda pg: pg.get_by_label("Quitar de guardadas").first.wait_for())

        async def share(pg):
            await pg.mouse.wheel(0, 2500)
            await pg.wait_for_timeout(300)
            await s.click("Copiar enlace", exact=False)
        await s.step("Oferta: compartir (copiar link)", share)

        async def report(pg):
            await s.click("Reportar esta oferta", exact=False)
        await s.step("Oferta: reportar (abre el formulario)", report, must_see="Reportar")

        async def apply(pg):
            await pg.keyboard.press("Escape")
            await pg.wait_for_timeout(400)
            await pg.mouse.wheel(0, -5000)
            await s.click("Aplicar ahora", last=True)
        await s.step("Oferta: postularme", apply, must_see="Postulación enviada")

        async def saved_tab(pg):
            await s.tab("inicio")
            await s.tab("mercado")
            await pg.wait_for_timeout(500)
            await s.click("Guardadas", exact=False)
        await s.step("Mercado: pestaña Guardadas", saved_tab, must_see="Delantero Centro")

        async def messages(pg):
            await s.tab("inicio")
            await s.label("Mensajes")
            await pg.wait_for_timeout(500)
            await s.click("CS Dinamic")
            await pg.get_by_placeholder("Escribí un mensaje…").fill("Hola, sigo interesado. Gracias!")
            await pg.keyboard.press("Enter")
            await pg.wait_for_timeout(400)
            await pg.get_by_label("Enviar", exact=False).last.click()
        await s.step("Mensajes: abrir conversación y escribir", messages, must_see="sigo interesado")

        async def notifs(pg):
            await s.tab("inicio")
            await s.label("Avisos")
            await pg.wait_for_timeout(500)
            await s.click("ASD Bari Nord", exact=False)
        await s.step("Avisos: tocar un aviso", notifs)

        async def search(pg):
            await s.tab("inicio")
            await pg.get_by_text("Buscar personas, clubes", exact=False).first.click()
            await pg.wait_for_timeout(400)
            await pg.keyboard.type("Lucas")
            await pg.wait_for_timeout(800)
            await s.click("Lucas Fernández", exact=False)
        await s.step("Buscar: encontrar un jugador y abrir su perfil", search, must_see="Trayectoria")

        async def report_user(pg):
            await s.label("Más opciones")
            await s.click("Denunciar")
            await s.click("Perfil falso")
        await s.step("Perfil ajeno: denunciar", report_user, must_see="Enviar denuncia")

        async def explore(pg):
            await pg.keyboard.press("Escape")
            await s.tab("explorar")
            await pg.wait_for_timeout(400)
            await s.click("Ligas")
            await pg.wait_for_timeout(600)
            await s.click("Serie D")
        await s.step("Explorar: Ligas → Serie D", explore, must_see="Serie D")

        async def edit(pg):
            await s.tab("perfil")
            await pg.wait_for_timeout(400)
            await s.click("Editar perfil")
            await pg.wait_for_timeout(500)
            await s.click("Datos personales")
        await s.step("Perfil: editar datos personales", edit)

        async def lang(pg):
            await s.open("settings")
            await pg.wait_for_timeout(500)
            await s.page.get_by_label("English").first.click()
        await s.step("Ajustes: cambiar idioma a inglés", lang, must_see="Settings")

        async def lang_back(pg):
            await s.page.get_by_label("Español").first.click()
        await s.step("Ajustes: volver a español", lang_back, must_see="Ajustes")

        async def logout(pg):
            await pg.mouse.wheel(0, 5000)
            await s.click("Cerrar sesión")
        await s.step("Ajustes: cerrar sesión", logout, must_see="Iniciar sesión con email")


async def club(pw, run):
    """Club"""
    async with Session(pw, run, "Club", "club") as s:
        pg = s.page

        async def wizard_start(pg):
            await s.tab("publicar")
            await pg.wait_for_timeout(500)
            await s.click("Un jugador")
            await s.click("Continuar", last=True)
        await s.step("Publicar: paso 1 (qué buscás)", wizard_start, must_see="2/8")

        async def wizard_location(pg):
            await s.click("País", exact=True)
            await pg.wait_for_timeout(400)
            await pg.keyboard.type("Italia")
            await pg.wait_for_timeout(400)
            await s.click("Italia", last=True)
            await pg.wait_for_timeout(400)
            await s.click("Continuar", last=True)
        await s.step("Publicar: paso 2 (país)", wizard_location, must_see="3/8")

        async def wizard_markets(pg):
            await s.click("Europa")
            await pg.wait_for_timeout(300)
            await s.click("Continuar", last=True)
        await s.step("Publicar: paso 3 (mercados)", wizard_markets, must_see="4/8")

        async def wizard_position(pg):
            await pg.get_by_label("Delantero Centro", exact=True).first.click()
            await pg.wait_for_timeout(300)
            await s.click("Continuar", last=True)
        await s.step("Publicar: paso 4 (posición en la cancha)", wizard_position, must_see="5/8")

        async def wizard_profile(pg):
            await s.click("Continuar", last=True)
            await pg.wait_for_timeout(500)
            await s.click("Continuar", last=True)
        await s.step("Publicar: pasos 5 y 6 (perfil y condiciones)", wizard_profile, must_see="7/8")

        async def wizard_urgency(pg):
            await s.click("Lo antes posible")
            await pg.wait_for_timeout(300)
            await s.click("Continuar", last=True)
        await s.step("Publicar: paso 7 (para cuándo)", wizard_urgency, must_see="8/8")

        async def wizard_publish(pg):
            await pg.get_by_text("Publicar", exact=False).last.click()
            await pg.wait_for_timeout(1500)
        await s.step("Publicar: confirmar y publicar", wizard_publish)

        async def match(pg):
            await s.open("match")
            await pg.wait_for_timeout(600)
            await s.click("Delantero Centro", exact=True)
            await s.click("Buscar", last=True)
        await s.step("Recruit Match: buscar delanteros", match)

        async def candidates(pg):
            await s.tab("panel")
            await pg.wait_for_timeout(500)
            await s.click("Revisar")
        await s.step("Mi panel: revisar postulantes", candidates)

        async def find_players(pg):
            await s.tab("inicio")
            await pg.wait_for_timeout(400)
            await s.click("Buscar jugadores")
        await s.step("Inicio: Buscar jugadores", find_players)

        async def reports(pg):
            await s.open("reports")
            await pg.wait_for_timeout(500)
            await s.click("Nuevo informe")
        await s.step("Informes de scouting: nuevo informe", reports)


async def agencia(pw, run):
    """Agencia"""
    async with Session(pw, run, "Agencia", "agencia") as s:
        pg = s.page

        async def portfolio(pg):
            await s.tab("panel")
            await pg.wait_for_timeout(500)
            await s.click("Mi portafolio", exact=False)
        await s.step("Mi panel: abrir portafolio", portfolio, must_see="Representados")

        async def offer_candidate(pg):
            await s.tab("mercado")
            await pg.wait_for_timeout(500)
            await s.click("Portero – Promozione")
            await pg.wait_for_timeout(500)
        # "Ofrecer un candidato" solo aparece con cuenta real de agencia (no en modo demo).
        await s.step("Oferta: abrir como agencia", offer_candidate, must_see="Publicada")

        async def repr_(pg):
            await s.open("representation")
        await s.step("Representación", repr_, must_see="Representación")

        async def proposals(pg):
            await s.open("proposals")
            await pg.wait_for_timeout(400)
            await s.click("Nueva propuesta")
        await s.step("Propuestas: nueva propuesta", proposals)


async def recorrido(pw, run):
    """Recorrido guiado (staff y agencia)"""
    for role in ["club", "agencia"]:
        async with Session(pw, run, "Recorrido guiado", role) as s:
            pg = s.page

            async def home(pg):
                await s.tab("inicio")
                await pg.wait_for_timeout(500)
            await s.step(f"{role}: inicio con primeros pasos", home, must_see=["Primeros pasos", "Así viene tu actividad de reclutamiento.", "Ver el recorrido de la app"])

            async def start(pg):
                await s.tab("panel")
                await pg.wait_for_timeout(400)
                await s.click("Ver recorrido")
                await pg.wait_for_timeout(900)
            await s.step(f"{role}: abre el recorrido", start, must_see=["¡Bienvenido a FutboLink!", "1 de 10"])

            async def walk(pg):
                for _ in range(9):
                    await pg.get_by_text("Siguiente", exact=True).last.click()
                    await pg.wait_for_timeout(700)
            await s.step(f"{role}: llega al último paso", walk, must_see=["¡Todo listo!", "10 de 10", "Publicar búsqueda"])

            async def finish(pg):
                await s.click("Finalizar")
                await pg.wait_for_timeout(600)
            await s.step(f"{role}: termina y vuelve al inicio", finish, must_see="Primeros pasos")


ALL = [jugador, club, agencia, recorrido]
