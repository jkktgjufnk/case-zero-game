"""اختبار طرف إلى طرف: يلعب الحملة كاملة عبر واجهة المتصفح.
التشغيل: انظر README (يلزم تشغيل vite preview على المنفذ 4178).
"""
import json, os, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("BASE", "http://localhost:4178/")
SHOTS = os.path.join(ROOT, "docs", "screenshots")
os.makedirs(SHOTS, exist_ok=True)

def load_cases():
    tmp = tempfile.mkdtemp()
    src = os.path.join(tmp, "d.ts")
    open(src, "w").write(f'import {{CASES}} from "{ROOT}/src/data";process.stdout.write(JSON.stringify(CASES));')
    out = os.path.join(tmp, "d.cjs")
    subprocess.run(["npx", "esbuild", src, "--bundle", "--platform=node", f"--outfile={out}", "--log-level=warning"], cwd=ROOT, check=True)
    return json.loads(subprocess.check_output(["node", out]))

CASES = load_cases()
passed, failed, errors = [], [], []

def check(cond, name):
    (passed if cond else failed).append(name)
    if not cond: print("  ✗", name)

def save(page): return json.loads(page.evaluate("localStorage.getItem('case-zero-save')") or "null")
def flags(page, cid): return set((save(page) or {}).get("runs", {}).get(cid, {}).get("flags", []))

def nav(page, path):
    page.evaluate("p => location.hash = p", path)
    page.wait_for_timeout(30)

overflow = []
def check_overflow(page, where):
    w = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    if w > 1: overflow.append(f"{where}: {w}px")

def play(page, c):
    cid = c["id"]
    base = f"/case/{cid}"
    last = None
    while last != flags(page, cid):
        last = flags(page, cid)
        nav(page, f"{base}/scene")
        for s in c["scenes"]:
            tab = page.get_by_test_id(f"scene-{s['id']}")
            if not tab.count(): continue
            tab.click()
            for sp in s["spots"]:
                page.get_by_test_id(f"spot-{sp['id']}").click()
                if page.get_by_test_id("more").count(): page.get_by_test_id("more").click()
        for e in c["evidence"]:
            if e["id"] in flags(page, cid):
                nav(page, f"{base}/evidence/{e['id']}")
                if page.get_by_test_id("exam").count(): page.get_by_test_id("exam").click()
        for p in c["people"]:
            nav(page, f"{base}/talk/{p['id']}")
            for _ in range(2):
                for t in p["topics"]:
                    btn = page.get_by_test_id(f"topic-{t['id']}")
                    if btn.count(): btn.click()
            have = flags(page, cid)
            for k in p["react"]:
                ev = k[2:] if k.startswith("x_") else k
                if ev in have:
                    page.select_option("#present", ev)
                    page.get_by_test_id("present").click()
        nav(page, f"{base}/lab")
        for z in c["puzzles"]:
            card = page.get_by_test_id(f"puzzle-{z['id']}")
            if not card.count() or z["id"] in flags(page, cid): continue
            k = z["kind"]
            if k == "pick": card.get_by_role("button", name=z["options"][0], exact=True).click()
            elif k == "diff":
                for i in z["answer"]: card.locator(f"[data-line='{i}']").click()
                card.locator("[data-submit]").click()
            elif k == "code":
                card.locator("input").fill(z["answer"]); card.locator("[data-submit]").click()
            elif k == "match":
                for l, r in z["pairs"]: card.locator("select[data-match]").nth([p[0] for p in z["pairs"]].index(l)).select_option(r)
                card.locator("[data-submit]").click()
            elif k == "sync":
                card.locator("input[type=range]").fill(str(z["answer"])); card.locator("[data-submit]").click()
            elif k == "order":
                sort(card, z["items"], by_text=True); card.locator("[data-submit]").click()
        nav(page, f"{base}/timeline")
        if page.get_by_test_id("check-timeline").count():
            sort(page.locator("main"), [e["id"] for e in c["timeline"]["events"]])
            page.get_by_test_id("check-timeline").click()
    nav(page, f"{base}/board")
    for l in c["links"]:
        page.get_by_test_id(f"node-{l['a']}").click()
        page.get_by_test_id(f"node-{l['b']}").click()
    f = flags(page, cid)
    missing = [e["id"] for e in c["evidence"] if e["id"] not in f]
    check(not missing, f"{cid}: كل الأدلة قابلة للجمع من الواجهة {missing}")
    made = len([x for x in f if x.startswith("L:")])
    check(made == len(c["links"]), f"{cid}: كل الروابط تعمل ({made}/{len(c['links'])})")
    check("T" in f, f"{cid}: الخط الزمني")
    check(all(z["id"] in f for z in c["puzzles"]), f"{cid}: الألغاز")

def sort(scope, want, by_text=False):
    for target, key in enumerate(want):
        while True:
            items = scope.locator("li[data-item]")
            ids = [items.nth(i).get_attribute("data-item") for i in range(items.count())]
            pos = ids.index(key)
            if pos == target: break
            items.nth(pos).locator("[data-up]").click()

def verdict(page, c, who=0, proof=True):
    cid, v = c["id"], c["verdict"]
    nav(page, f"/case/{cid}/verdict")
    for name, val in (("who", v["who"][who]), ("motive", v["motive"][0]), ("seq", v["seq"][0])):
        page.locator(f"input[name='{name}'][value='{val}']").check()
    ids = []
    for g in v["proof"]:
        have = flags(page, cid)
        pick = next(i for i in g["any"] if i in have)
        if pick not in ids: ids.append(pick)
    if not proof:
        ids = [next(e["id"] for e in c["evidence"] if e["id"] in flags(page, cid) and not any(e["id"] in g["any"] for g in v["proof"]))]
    for i in ids: page.locator(f"input[name='proof'][value='{i}']").check()
    page.get_by_test_id("submit-verdict").click()
    return page.get_by_test_id("ending").get_attribute("data-ending")

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 360, "height": 740}, has_touch=True, locale="ar")
    page = ctx.new_page()
    page.set_default_timeout(8000)
    page.on("console", lambda m: m.type in ("error", "warning") and errors.append(m.text))
    page.on("pageerror", lambda e: errors.append(str(e)))
    external = []
    page.on("request", lambda r: not r.url.startswith((BASE, "data:", "blob:")) and external.append(r.url))

    page.goto(BASE); page.wait_for_load_state("networkidle")
    check(page.locator("html").get_attribute("dir") == "rtl", "الاتجاه RTL")
    check(page.get_by_text("محمد يحيى أبو جريدة").count() > 0, "اسم المطور ظاهر")
    check(page.locator("a[href='https://t.me/ITV_K']").count() == 1, "رابط Telegram")
    check(page.get_by_role("button", name="متابعة التحقيق").count() == 0, "لا زر متابعة دون حفظ")
    check_overflow(page, "start"); page.screenshot(path=f"{SHOTS}/01-start-mobile.png")
    page.get_by_role("button", name="ابدأ التحقيق").click()
    check_overflow(page, "office"); page.screenshot(path=f"{SHOTS}/02-office-mobile.png")
    nav(page, "/case/c02/file")
    check(page.get_by_text("هذا الملف مقفل").count() == 1, "القضية 02 مقفلة في البداية")

    # تلميحات
    nav(page, "/case/c01/file")
    page.get_by_test_id("hint").click(); page.get_by_test_id("reveal-hint").click()
    check(save(page)["runs"]["c01"]["hints"] == 1, "التلميح يُسجَّل")
    page.keyboard.press("Escape")

    # حفظ بعد إعادة التحميل
    nav(page, "/case/c01/scene"); page.get_by_test_id("spot-desk").click()
    before = flags(page, "c01"); page.reload(); page.wait_for_load_state("networkidle")
    check(before and flags(page, "c01") == before, "التقدم يبقى بعد تحديث الصفحة")
    nav(page, "/")
    page.get_by_role("button", name="متابعة التحقيق").click()
    check("c01/scene" in page.url, "المتابعة من آخر نقطة")

    # دفتر الملاحظات: إضافة وتعديل وحذف
    nav(page, "/case/c01/notes")
    page.fill("#note-text", "ملاحظة اختبار"); page.get_by_role("button", name="أضف الملاحظة").click()
    page.get_by_role("button", name="تعديل", exact=True).click(); page.fill("#note-text", "ملاحظة معدلة"); page.get_by_role("button", name="حفظ التعديل").click()
    check(save(page)["runs"]["c01"]["notes"][0]["text"] == "ملاحظة معدلة", "تعديل الملاحظة")
    page.get_by_role("button", name="حذف", exact=True).click(); page.get_by_test_id("confirm-delete").click()
    check(save(page)["runs"]["c01"]["notes"] == [], "حذف الملاحظة")

    # رابط خاطئ لا يُقبل
    nav(page, "/case/c01/board")
    page.get_by_test_id("node-marwan").click(); page.get_by_test_id("node-dina").click()
    check(not any(x.startswith("L:") for x in flags(page, "c01")), "الرابط غير المنطقي مرفوض")

    for i, c in enumerate(CASES):
        cid = c["id"]
        print("▶", cid, c["title"], flush=True)
        try:
            nav(page, f"/case/{cid}/file")
            check(page.get_by_text("هذا الملف مقفل").count() == 0, f"{cid}: مفتوحة بالتسلسل")
            if i == 0:
                play(page, c)
                check(verdict(page, c, who=1) == "wrong", "النهاية الخاطئة")
                nav(page, "/case/c02/file"); check(page.get_by_text("هذا الملف مقفل").count() == 1, "الخطأ لا يفتح التالية")
                nav(page, f"/case/{cid}/verdict"); page.get_by_test_id("retry").click()
                check(verdict(page, c, proof=False) == "partial", "النهاية الجزئية")
                page.get_by_test_id("retry").click()
                for tab in ["file", "scene", "evidence", "people", "talk", "board", "timeline", "lab", "notes"]:
                    nav(page, f"/case/{cid}/{tab}"); check_overflow(page, f"{cid}/{tab}")
                    if tab in ("scene", "board", "talk", "evidence"): page.screenshot(path=f"{SHOTS}/c01-{tab}-mobile.png")
            else:
                play(page, c)
                nav(page, f"/case/{cid}/file"); check_overflow(page, f"{cid}/file")
                if c.get("tracker"):
                    nav(page, f"/case/{cid}/map"); check_overflow(page, f"{cid}/map")
                    page.screenshot(path=f"{SHOTS}/{cid}-map-mobile.png")
                nav(page, f"/case/{cid}/lab"); check_overflow(page, f"{cid}/lab")
                nav(page, f"/case/{cid}/board"); check_overflow(page, f"{cid}/board")
            check(verdict(page, c) == "full", f"{cid}: النهاية الكاملة")
            check_overflow(page, f"{cid}/report")
            if cid == "c00":
                check(page.get_by_test_id("secret").count() == 1, "الملحق السري يُفتح بالخيوط التسعة ودون تلميحات")
                page.screenshot(path=f"{SHOTS}/c00-ending-mobile.png")
        except Exception as e:
            failed.append(f"{cid}: {str(e)[:400]}"); print("  ✗", str(e)[:600])
            page.screenshot(path=f"/tmp/fail-{cid}.png"); break

    s = save(page)
    check(len([r for r in s["records"].values() if r["ending"] == "full"]) == 10, "10 قضايا محلولة كاملة")
    for route in ["office", "archive", "profile", "settings", "help", "about"]:
        nav(page, f"/{route}"); check_overflow(page, route)
    nav(page, "/archive"); page.screenshot(path=f"{SHOTS}/03-archive-mobile.png")
    nav(page, "/profile"); page.screenshot(path=f"{SHOTS}/04-profile-mobile.png", full_page=True)

    # الإعدادات
    nav(page, "/settings")
    page.get_by_role("button", name="أكبر").click()
    check(page.evaluate("document.documentElement.style.fontSize") == "130%", "حجم النص")
    for route in ["office", "archive", "case/c01/scene", "case/c01/board", "case/c02/lab", "settings"]:
        nav(page, f"/{route}"); check_overflow(page, f"130% {route}")
    nav(page, "/settings")
    page.locator("input[name=motion]").uncheck()
    check("calm" in page.locator("html").get_attribute("class"), "إيقاف الحركة")
    page.locator("input[name=challenge]").check()
    nav(page, "/case/c01/file"); page.get_by_test_id("hint").click()
    check(page.get_by_text("وضع التحدي مفعّل").count() == 1, "وضع التحدي")
    page.keyboard.press("Escape")

    # تصدير / مسح / استيراد
    nav(page, "/settings")
    with page.expect_download() as d: page.get_by_role("button", name="تصدير التقدم").click()
    backup = d.value.path()
    page.get_by_role("button", name="مسح كل التقدم").click(); page.get_by_role("button", name="نعم، امسح كل شيء").click()
    check(save(page)["records"] == {}, "إعادة ضبط التقدم")
    page.set_input_files("input[type=file]", backup); page.get_by_role("button", name="استورد النسخة").click()
    check(len(save(page)["records"]) == 10, "استيراد النسخة")
    bad = os.path.join(tempfile.mkdtemp(), "bad.json"); open(bad, "w").write('{"x":1}')
    page.set_input_files("input[type=file]", bad)
    page.get_by_text("ليس نسخة احتياطية صالحة").wait_for()
    check(len(save(page)["records"]) == 10, "رفض ملف غير صالح دون مساس بالتقدم")

    # دون اتصال
    page.evaluate("navigator.serviceWorker.ready.then(() => true)")
    page.reload(); page.wait_for_load_state("networkidle")
    ctx.set_offline(True)
    try:
        page.reload(); page.wait_for_selector("h1", timeout=5000)
        check(True, "يعمل دون اتصال بعد التحميل الأول")
    except Exception as e:
        check(False, f"دون اتصال: {e}")
    ctx.set_offline(False)

    # كمبيوتر + لوحة المفاتيح + السحب والإفلات
    desk = ctx.new_page(); desk.set_viewport_size({"width": 1280, "height": 800})
    desk.on("pageerror", lambda e: errors.append(str(e)))
    desk.goto(BASE); desk.wait_for_load_state("networkidle")
    desk.screenshot(path=f"{SHOTS}/05-start-desktop.png")
    for route, name in [("office", "06-office"), ("archive", "07-archive"), ("case/c01/scene", "08-scene")]:
        nav(desk, f"/{route}"); check_overflow(desk, f"desktop {route}"); desk.screenshot(path=f"{SHOTS}/{name}-desktop.png")
    nav(desk, "/case/c02/file"); desk.get_by_role("button", name="ادخل مسرح الحادثة").focus(); desk.keyboard.press("Enter")
    check("c02/scene" in desk.url, "التنقل بلوحة المفاتيح")
    nav(desk, "/case/c01/verdict"); desk.get_by_role("button", name="إعادة القضية من البداية").click(); desk.get_by_role("button", name="أعد القضية", exact=True).click()
    check(flags(desk, "c01") == set() and save(desk)["records"]["c01"]["ending"] == "full", "إعادة اللعب تحفظ أفضل نتيجة")
    nav(desk, "/case/c01/scene"); desk.get_by_test_id("spot-lamp").click(); desk.get_by_test_id("spot-desk").click()
    nav(desk, "/case/c01/evidence/e2"); desk.get_by_test_id("exam").click()
    nav(desk, "/case/c01/board"); desk.drag_and_drop("[data-testid=node-e2]", "[data-testid=node-fuad]")
    check(any(x.startswith("L:") for x in flags(desk, "c01")), "السحب والإفلات")
    desk.screenshot(path=f"{SHOTS}/09-board-desktop.png")
    browser.close()

check(not overflow, f"لا تمرير أفقي: {overflow}")
check(not errors, f"لا أخطاء Console: {errors[:5]}")
check(not external, f"لا طلبات خارجية: {external[:5]}")
print(f"\nنجح {len(passed)} · فشل {len(failed)}")
for f in failed: print(" -", f)
sys.exit(1 if failed else 0)
