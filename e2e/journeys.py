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
            await pg.get_by_label("Delantero Centro", exact=True).first.click()
            await pg.wait_for_timeout(400)
        await s.step("Recruit Match: buscar delanteros", match, must_see="perfiles encontrados")

        async def candidates(pg):
            await s.tab("panel")
            await pg.wait_for_timeout(500)
            await s.click("Revisar")
        await s.step("Mi panel: revisar postulantes", candidates)

        async def find_players(pg):
            await s.tab("buscar")
            await pg.wait_for_timeout(500)
        await s.step("Buscar: jugadores desde la barra de abajo", find_players, must_see="Buscar jugadores")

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
            await s.tab("inicio")
            await pg.wait_for_timeout(500)
            await s.click("Mi portafolio", exact=False, last=True)
        await s.step("Inicio: abrir portafolio desde herramientas", portfolio, must_see="Representados")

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
    """Quien recluta: Mis puestos / Mis jugadores"""
    for role in ["club", "agencia"]:
        async with Session(pw, run, "Quien recluta", role) as s:
            pg = s.page
            staff = role == "club"

            async def home(pg):
                await s.tab("inicio")
                await pg.wait_for_timeout(700)
            if staff:
                await s.step("staff: Mis puestos con postulantes y jugadores que encajan", home, must_see=["Tus búsquedas", "Jugadores de tu liga y alrededores", "Ver postulantes", "Mis búsquedas"])
            else:
                await s.step("agencia: Mis jugadores con búsquedas que les sirven", home, must_see=["Tus jugadores", "Búsquedas para tus jugadores", "Le sirve a Lucas", "Oportunidades"])

            if staff:
                async def league(pg):
                    await pg.get_by_label("Abajo: Promozione Calabria – Girone A").first.click()
                    await pg.wait_for_timeout(500)
                await s.step("staff: jugadores de su liga, una arriba y una abajo", league, must_see=["Jugadores de tu liga y alrededores", "Tu liga", "Andrea Conte", "Disponible"])

            if staff:
                async def applicants(pg):
                    await s.click("Revisar")
                    await pg.wait_for_timeout(700)
                await s.step("staff: abre los postulantes de un puesto", applicants, must_see="Delantero Centro – Eccellenza")
            else:
                async def opps(pg):
                    await pg.get_by_label("1 búsqueda le sirve").first.click()
                    await pg.wait_for_timeout(700)
                await s.step("agencia: oportunidades de un jugador", opps, must_see="1 búsqueda abierta le sirve a Lucas.")

            async def tap_alert(pg):
                await s.tab("perfil")
                await pg.wait_for_timeout(400)
                await pg.evaluate("window.__e2e.push({screen: 'puesto', jobId: 'mo1'})" if staff else "window.__e2e.push({screen: 'oportunidades'})")
                await pg.wait_for_timeout(800)
            await s.step(f"{role}: tocar un aviso abre la pantalla justa", tap_alert,
                         must_see="Delantero Centro – Eccellenza" if staff else "Oportunidades")

            async def msgs(pg):
                await s.tab("mensajes")
                await pg.wait_for_timeout(600)
            await s.step(f"{role}: pestaña Mensajes", msgs, must_see=["Mensajes", "No leídos"])

            async def fresh(pg):
                await pg.evaluate("window.__e2e.fresh()")
                await pg.wait_for_timeout(900)
            if staff:
                await s.step("staff: primera vez pregunta qué puesto cubrir", fresh, must_see=["¿Qué puesto necesitás cubrir?", "Otro puesto", "Jugadores destacados ahora"])
            else:
                await s.step("agencia: primera vez invita a sumar un jugador", fresh, must_see=["Sumá a tu primer jugador", "Sumar con una captura"])

            async def tour(pg):
                await s.open("help")
                await pg.wait_for_timeout(600)
                await s.click("Ver recorrido")
                await pg.wait_for_timeout(1200)
            await s.step(f"{role}: recorrido desde Ayuda", tour, must_see=["¡Bienvenido a FutboLink!", "1 de 7"])

            async def walk(pg):
                for _ in range(6):
                    await pg.get_by_text("Siguiente", exact=True).last.click()
                    await pg.wait_for_timeout(700)
            await s.step(f"{role}: recorrido hasta el final", walk, must_see=["¡Listo!", "7 de 7"])

            async def finish(pg):
                await s.click("Finalizar")
                await pg.wait_for_timeout(600)
            await s.step(f"{role}: cierra el recorrido", finish, must_see="Mis búsquedas" if staff else "Mis jugadores")


async def perfil_jugador(pw, run):
    """Completar perfil (jugador)"""
    async with Session(pw, run, "Completar perfil", "jugador") as s:
        pg = s.page

        async def lista(pg):
            await s.open("edit")
            await pg.wait_for_timeout(700)
        await s.step("lista con el menú de abajo", lista, must_see=["Editar perfil", "Pie hábil, altura y peso", "Inicio"])

        async def posicion(pg):
            await pg.get_by_text("Posición", exact=True).first.click()
            await pg.wait_for_timeout(600)
            await pg.get_by_label("Extremo Derecho").first.click()
            await pg.wait_for_timeout(400)
        await s.step("cancha: elegir la secundaria", posicion, must_see=["Principal", "Extremo Derecho", "Elegir por nombre"])

        async def cuerpo(pg):
            await s.tab("inicio")
            await pg.wait_for_timeout(300)
            await s.open("edit")
            await pg.wait_for_timeout(500)
            await pg.get_by_text("Pie hábil, altura y peso", exact=True).first.click()
            await pg.wait_for_timeout(600)
            await pg.get_by_label("Izquierdo").first.click()
            await pg.get_by_label("Peso +").first.click()
            await pg.wait_for_timeout(300)
        await s.step("pie hábil con los pies y altura/peso con − y +", cuerpo, must_see=["Ambidiestro", "Altura", "Peso"])

        async def idiomas(pg):
            await s.tab("inicio")
            await pg.wait_for_timeout(300)
            await s.open("edit")
            await pg.wait_for_timeout(500)
            await pg.get_by_text("Idiomas", exact=True).first.click()
            await pg.wait_for_timeout(600)
            await pg.get_by_label("Francés").first.click()
            await pg.wait_for_timeout(500)
        await s.step("idiomas con bandera y nivel", idiomas, must_see=["Francés", "Intermedio", "Nativo"])


async def carga_rapida(pw, run):
    """Agencia: sumar jugador con una captura"""
    async with Session(pw, run, "Carga rápida", "agencia") as s:
        pg = s.page

        async def entrar(pg):
            await pg.evaluate("window.__e2e.fresh()")
            await pg.wait_for_timeout(700)
            await s.click("Sumar con una captura")
            await pg.wait_for_timeout(800)
        await s.step("abre la carga rápida", entrar, must_see=["Cargalo en segundos", "Subir captura", "Pegar enlace", "o cargalo a mano"])

        async def leer(pg):
            await s.click("Pegar enlace")
            await pg.wait_for_timeout(300)
            await pg.get_by_placeholder("Pegá el enlace del perfil o el texto con sus datos").fill("https://www.transfermarkt.it/marco-bianchi/profil/spieler/000000")
            await s.click("Leer datos")
            await pg.wait_for_timeout(2600)
        await s.step("lee los datos y los deja para revisar", leer, must_see=["Revisá y creá el perfil", "Marco Bianchi", "Delantero Centro / Extremo Izquierdo", "184 cm · 78 kg · Derecho"])


async def representacion(pw, run):
    """Jugador: buscar representante"""
    async with Session(pw, run, "Representación", "jugador") as s:
        pg = s.page

        async def buscar(pg):
            await s.open("findAgent")
            await pg.wait_for_timeout(800)
        await s.step("secciones distintas para elegir agente", buscar, must_see=["Recomendados para vos", "Agentes en Italia", "Con más jugadores", "Activo hoy"])

        async def perfil(pg):
            await pg.get_by_label("Gol Sports Management").first.click()
            await pg.wait_for_timeout(800)
        await s.step("perfil del agente con cartera y contacto", perfil, must_see=["Gol Sports Management", "Representa a 34 jugadores", "el contacto es con la solicitud", "Pedir representación"])

        async def pedir(pg):
            await s.click("Pedir representación")
            await pg.wait_for_timeout(500)
            await s.click("Enviar solicitud")
            await pg.wait_for_timeout(600)
        await s.step("pedir representación", pedir, must_see="Solicitud enviada. Te avisamos cuando responda.")

        async def editar(pg):
            await s.tab("inicio")
            await pg.wait_for_timeout(300)
            await s.open("edit")
            await pg.wait_for_timeout(500)
            await pg.get_by_text("Contacto", exact=True).first.click()
            await pg.wait_for_timeout(600)
        await s.step("Editar perfil: botón para buscar representante", editar, must_see=["Buscar representante", "Mi agente no está en FutboLink"])


async def buscador(pw, run):
    """Quien recluta: buscador simple (filtros en renglones grandes, se aplican solos)"""
    async with Session(pw, run, "Buscador", "club") as s:
        pg = s.page

        async def abrir(pg):
            await s.tab("buscar")
            await pg.wait_for_timeout(700)
        await s.step("filtros a la vista, sin deslizar", abrir, must_see=["Buscar jugadores", "Filtros", "Posición", "Edad", "País donde juega", "Disponibles", "Sin agente"])

        async def posicion(pg):
            await pg.get_by_label("Posición", exact=True).first.click()
            await pg.wait_for_timeout(500)
            await s.click("Delantero Centro", last=True)
            await pg.wait_for_timeout(500)
        await s.step("elegir posición busca sola", posicion, must_see=["Delantero Centro", "Borrar filtros", "Lucas Fernández"])

        async def staff(pg):
            await s.click("Staff técnico")
            await pg.wait_for_timeout(400)
        await s.step("staff técnico pide el puesto", staff, must_see=["Puesto", "Elegí arriba el puesto que buscás"])


async def seguimiento(pw, run):
    """Staff: su búsqueda con los postulantes nuevos primero, propuesta desde postulantes y "¿se concretó?"."""
    async with Session(pw, run, "Seguimiento", "club") as s:
        pg = s.page

        async def inicio(pg):
            await s.tab("inicio")
            await pg.wait_for_timeout(700)
        await s.step("inicio: la búsqueda con los postulantes nuevos", inicio, must_see=["Tus búsquedas", "Revisar", "2 postulantes nuevos"])

        async def propuestas(pg):
            await pg.get_by_text("Tus propuestas", exact=True).first.scroll_into_view_if_needed()
            await pg.wait_for_timeout(400)
        await s.step("Tus propuestas: enviadas, aceptadas y fichajes", propuestas, must_see=["Tus propuestas", "¿Se concretó el fichaje de Matteo Rossi?", "Sí, se fichó", "Todavía no"])

        async def si(pg):
            await s.click("Sí, se fichó")
            await pg.wait_for_timeout(500)
        await s.step("responder Sí: queda como caso de éxito", si, must_see="Cuando Matteo Rossi también lo confirme")

        async def postulantes(pg):
            await pg.evaluate("window.scrollTo(0,0)")
            await s.click("Revisar")
            await pg.wait_for_timeout(700)
            await pg.get_by_label("Enviar propuesta").first.click()
            await pg.wait_for_timeout(500)
        await s.step("postulantes: enviar propuesta desde la lista", postulantes, must_see="Enviada")


ALL = [jugador, club, agencia, recorrido, perfil_jugador, carga_rapida, representacion, buscador, seguimiento]
