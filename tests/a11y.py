"""تدقيق آلي: axe-core + أحجام أهداف اللمس على كل الشاشات بمقاسي هاتف."""
import json, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("BASE", "http://localhost:4178/")
AXE = open(os.path.join(ROOT, "node_modules/axe-core/axe.min.js")).read()
C = ["c01", "c02", "c05", "c09"]
ROUTES = ["", "office", "archive", "profile", "settings", "help", "about"] + [f"case/c01/{t}" for t in ["file", "scene", "evidence", "evidence/e1", "people", "talk", "board", "timeline", "lab", "notes", "verdict"]]
found, small, over = {}, {}, []
with sync_playwright() as p:
    b = p.chromium.launch()
    for width in (320, 414):
        pg = b.new_page(viewport={"width": width, "height": 720}, reduced_motion="reduce")
        pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload()
        pg.evaluate("location.hash='/case/c01/scene'"); pg.wait_for_timeout(150)
        for s in ["desk", "lamp"]: pg.get_by_test_id(f"spot-{s}").click()
        for r in ROUTES:
            pg.evaluate("r => location.hash = '/' + r", r); pg.wait_for_timeout(120)
            pg.add_script_tag(content=AXE) if not pg.evaluate("!!window.axe") else None
            res = pg.evaluate("axe.run(document, {runOnly: ['wcag2a','wcag2aa','best-practice']})")
            for v in res["violations"]:
                found.setdefault(v["id"], {"help": v["help"], "where": set(), "nodes": set()})
                found[v["id"]]["where"].add(r or "start"); found[v["id"]]["nodes"].add(v["nodes"][0]["html"][:110] + " || " + v["nodes"][0]["failureSummary"][-200:])
            for t in pg.evaluate("""[...document.querySelectorAll('a,button,select,summary,input:not([type=checkbox]):not([type=radio]):not([type=file])')]
                .filter(e => e.offsetParent && !e.closest('.sr-only') && !e.classList.contains('sr-only'))
                .map(e => [e.getBoundingClientRect(), e.textContent.trim().slice(0,30), e.closest('p')])
                .filter(([r, t, p]) => !p && r.width && (r.height < 43 || r.width < 40)).map(([r,t]) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`)"""):
                small.setdefault(t, r)
            w = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            if w > 1: over.append(f"{width} {r}: {w}")
        pg.close()
    b.close()
for k, v in found.items(): print(f"[{k}] {v['help']} | {sorted(v['where'])[:5]} | {list(v['nodes'])[:2]}")
print("أهداف لمس صغيرة:", small); print("تمرير أفقي:", over)
sys.exit(1 if found or over else 0)
