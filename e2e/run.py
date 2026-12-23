"""Corre la lista fija de recorridos y arma el informe (e2e/out/informe.html).

Uso:  python3 e2e/run.py            (con la app exportada a web y servida en :8099)
"""
import asyncio, os, sys, html, json, time
sys.path.insert(0, os.path.dirname(__file__))
from playwright.async_api import async_playwright
from lib import Run, OUT, ROLES
import crawl, journeys, live

ONLY = sys.argv[1:]  # filtro opcional por nombre de recorrido


async def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".png"): os.remove(os.path.join(OUT, f))
    run = Run()
    t0 = time.time()
    async with async_playwright() as pw:
        if not ONLY or "crawl" in ONLY:
            for role in ROLES:
                await crawl.crawl(pw, run, role)
        if not ONLY or "live" in ONLY:
            await live.live(pw, run)
            await live.proposal(pw, run)
            await live.search_rep(pw, run)
            await live.explore_top(pw, run)
            await live.org_pages(pw, run)
            await live.recruit_live(pw, run)
            await live.coach_ficha(pw, run)
            await live.change_email(pw, run)
        if ONLY and "reclutar" in ONLY:
            await live.recruit_live(pw, run)
        for j in journeys.ALL:
            if ONLY and j.__name__ not in ONLY and "journeys" not in ONLY: continue
            try:
                await j(pw, run)
            except Exception as e:
                run.add(suite=j.__doc__ or j.__name__, role="-", name="no pudo arrancar", ok=False, detail=str(e).split("\n")[0], shot="", secs=0)
    ok = sum(r["ok"] for r in run.results); total = len(run.results)
    json.dump(run.results, open(os.path.join(OUT, "resultados.json"), "w"), ensure_ascii=False, indent=1)
    rows = []
    for r in run.results:
        img = f'<a href="{os.path.basename(r["shot"])}"><img src="{os.path.basename(r["shot"])}" loading="lazy"></a>' if r["shot"] else ""
        rows.append(f'<tr class="{"ok" if r["ok"] else "bad"}"><td>{"✓" if r["ok"] else "✗"}</td><td>{html.escape(r["suite"])}</td><td>{html.escape(r["role"])}</td><td>{html.escape(r["name"])}<div class="d">{html.escape(r["detail"])}</div></td><td>{img}</td></tr>')
    rows.sort(key=lambda x: 'class="ok"' in x)
    page = f"""<!doctype html><meta charset="utf-8"><title>Informe de pruebas FutboLink</title>
<style>body{{font-family:system-ui;margin:24px;color:#111}} h1{{margin:0 0 4px}} .s{{color:#555;margin-bottom:16px}}
table{{border-collapse:collapse;width:100%}} td{{border-bottom:1px solid #eee;padding:8px;vertical-align:top;font-size:14px}}
tr.bad td:first-child{{color:#dc2626;font-weight:800}} tr.ok td:first-child{{color:#16a34a;font-weight:800}}
.d{{color:#dc2626;font-size:12px;margin-top:4px;max-width:520px}} img{{width:90px;border:1px solid #ddd;border-radius:6px}}</style>
<h1>Pruebas automáticas · app FutboLink</h1><div class="s">{ok} de {total} pasos bien · {time.strftime('%d/%m/%Y %H:%M')} · {round(time.time()-t0)} s</div>
<table>{''.join(rows)}</table>"""
    open(os.path.join(OUT, "informe.html"), "w").write(page)
    print(f"\n{ok}/{total} pasos bien. Informe: {os.path.join(OUT, 'informe.html')}")

asyncio.run(main())
