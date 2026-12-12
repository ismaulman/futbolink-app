"""Recorrido 1: abre TODAS las pestañas y pantallas con cada rol y revisa que ninguna se rompa
y que se vea la pantalla correcta (por su título)."""
from lib import Session

TABS = {"inicio": "Hola", "mercado": "Mercado", "explorar": None, "panel": None, "perfil": None}
OVERLAYS = {
    "settings": "Ajustes", "messages": "Mensajes", "publish": "¿Qué estás buscando?", "folders": "Mis carpetas",
    "match": "Recruit Match", "plan": "Mi plan", "verification": "Verificar mi perfil", "pages": "Mis páginas",
    "notifications": "Avisos", "applications": "Mis postulaciones", "help": "Centro de ayuda", "coach": "Coach", "cv": "Mi ficha FutboLink",
    "representation": "Representación", "proposals": "Mis propuestas", "invite": "Invitar amigos",
    "reports": "Informes de scouting", "compare": "Comparar jugadores", "myClub": "Mi club", "tryouts": "Pruebas y cursos",
    "guides": "Guías", "leagues": "Ligas", "clubs": "Clubes", "signings": "Fichajes", "countries": "Mercado por país",
    "news": "Noticias", "review": None, "search": "Personas", "edit": "Editar perfil",
    # según el rol (si el rol no la tiene, la app vuelve al inicio sin romperse)
    "portfolio": None, "board": None,
}


async def crawl(pw, run, role):
    async with Session(pw, run, "Todas las pantallas", role) as s:
        for t, see in TABS.items():
            await s.step(f"pestaña {t}", lambda pg, t=t: s.tab(t), must_see=see)
        for o, see in OVERLAYS.items():
            await s.step(f"pantalla {o}", lambda pg, o=o: s.open(o), must_see=see)
