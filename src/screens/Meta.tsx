import { useRef, useState } from "react";
import { CASES } from "../data";
import { RANKS } from "../engine/logic";
import { allFlags, getState, migrate, replaceSave, resetAll, SAVE_KEY, setState, solved, stats, storageOk, useSave, type Save, type Settings } from "../engine/store";
import { beep, Meter, Modal, n, toast } from "../ui/common";

export function Profile() {
  const s = useSave();
  const st = stats(s);
  const cur = RANKS.filter((r) => r.at <= st.xp).pop()!;
  return (
    <div className="space-y-8">
      <h1 className="text-3xl">ملف المحقق</h1>
      <div className="folder paper p-5">
        <span className="tab">بطاقة الهوية</span>
        <label htmlFor="pname" className="block font-semibold">اسمك في الملفات</label>
        <input id="pname" name="detective-name" autoComplete="off" maxLength={30} value={s.name} placeholder="مثال: نور…" onChange={(e) => setState((x) => ({ ...x, name: e.target.value }))} className="w-full max-w-xs" />
        <p className="mt-3 font-display text-2xl">{st.rank}</p>
        <Meter label="التقدم نحو الرتبة التالية" value={st.next ? Math.round(((st.xp - cur.at) / (st.next.at - cur.at)) * 100) : 100} />
        <p className="muted text-sm">{n(st.xp)} نقطة خبرة{st.next ? ` · تبقى ${n(st.next.at - st.xp)} لرتبة ${st.next.name}` : " · بلغت أعلى رتبة"}</p>
        <p className="muted text-sm">الرتب: {RANKS.map((r) => r.name).join("، ")}.</p>
      </div>
      <section>
        <h2 className="mb-3 text-xl">الشارات</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {st.achievements.map((a) => (
            <li key={a.id} className={`flex items-center gap-3 rounded-lg border p-3 ${a.got ? "border-brass" : "border-line"}`}>
              <span className={`stamp ${a.got ? "text-brass" : "text-mist"}`}>{a.got ? "نلتها" : "مقفلة"}</span>
              <span className="min-w-0"><b>{a.name}</b><br /><span className="text-sm text-mist">{a.desc}</span></span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-2 text-xl">سجل القضايا</h2>
        <ul className="divide-y divide-line">
          {CASES.filter((c) => s.records[c.id]).map((c) => {
            const r = s.records[c.id];
            return <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{c.num} — {c.title}</span><span className="text-mist">{r.ending === "full" ? "حل كامل" : r.ending === "partial" ? "حل جزئي" : "اتهام خاطئ"} · {n(r.score)}/100 {"★".repeat(r.stars)}</span></li>;
          })}
        </ul>
        {!Object.keys(s.records).length && <p className="text-mist">لم تصدر حكمًا في أي قضية بعد.</p>}
        <p className="mt-3 text-sm text-mist">خيوط ⊘: {n(st.threads)} من 9 {CASES.filter((c) => c.id !== "c00" && solved(s, c.id) && !c.evidence.some((e) => e.thread && allFlags(s, c.id).has(e.id))).map((c) => `· لم تعثر على خيط القضية ${c.num}`).join(" ")}</p>
      </section>
    </div>
  );
}

export function SettingsScreen() {
  const s = useSave();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Save | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<Settings>) => setState((x) => ({ ...x, settings: { ...x.settings, ...p } }));
  const toggle = (k: "sound" | "motion" | "challenge", label: string, hint: string) => (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 border-b border-line py-2">
      <span><b>{label}</b><br /><span className="text-sm text-mist">{hint}</span></span>
      <input type="checkbox" name={k} className="size-6 min-h-0 shrink-0 accent-crimson" checked={s.settings[k]} onChange={(e) => { set({ [k]: e.target.checked }); if (k === "sound" && e.target.checked) beep(); }} />
    </label>
  );
  const exportSave = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(getState(), null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "case-zero-backup.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("صُدّرت النسخة الاحتياطية");
  };
  const importSave = async (f?: File) => {
    setError("");
    if (!f) return;
    try {
      if (f.size > 500_000) throw new Error();
      const data = migrate(JSON.parse(await f.text()));
      if (!data) throw new Error();
      setPending(data);
    } catch {
      setError("الملف ليس نسخة احتياطية صالحة من هذه اللعبة. اختر ملف case-zero-backup.json الذي صدّرته.");
    }
    if (file.current) file.current.value = "";
  };
  return (
    <div className="max-w-xl space-y-8">
      <h1 className="text-3xl">الإعدادات</h1>
      <section>
        {toggle("sound", "المؤثرات الصوتية", "نغمات قصيرة عند الاكتشاف. مغلقة افتراضيًا.")}
        {toggle("motion", "الحركة والانتقالات", "أوقفها على الأجهزة البطيئة.")}
        {toggle("challenge", "وضع التحدي", "يعطّل التلميحات تمامًا.")}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <b>حجم النص</b>
          <div className="flex gap-2" role="group" aria-label="حجم النص">
            {[[87, "صغير"], [100, "عادي"], [115, "كبير"], [130, "أكبر"]].map(([v, l]) => <button key={v} type="button" aria-pressed={s.settings.textScale === v} className={`btn btn-sm ${s.settings.textScale === v ? "btn-red" : ""}`} onClick={() => set({ textScale: v as number })}>{l}</button>)}
          </div>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl">النسخ الاحتياطي</h2>
        <p className="text-sm text-mist">يُحفظ تقدمك تلقائيًا في هذا المتصفح فقط، ولا يُرسل إلى أي جهة.</p>
        {!storageOk && <p role="alert" className="text-brass">المتصفح يمنع الحفظ. اخرج من وضع التصفح الخفي أو صدّر نسخة قبل الإغلاق.</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn" onClick={exportSave}>تصدير التقدم</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>استيراد نسخة</button>
          <input ref={file} type="file" name="backup" accept="application/json,.json" className="sr-only" aria-label="ملف النسخة الاحتياطية" tabIndex={-1} onChange={(e) => importSave(e.target.files?.[0])} />
        </div>
        <p role="alert" className="text-sm text-brass">{error}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl">إعادة الضبط</h2>
        <button type="button" className="btn" onClick={() => setConfirm(true)}>مسح كل التقدم</button>
        <p className="text-xs text-mist">مفتاح التخزين: <span dir="ltr" translate="no">{SAVE_KEY}</span></p>
      </section>
      <div className="flex gap-3"><a className="btn" href="#/help">طريقة اللعب</a><a className="btn" href="#/about">عن اللعبة</a></div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="مسح كل التقدم؟">
        <p>ستُحذف كل القضايا والملاحظات والشارات نهائيًا. لا يمكن التراجع دون نسخة احتياطية.</p>
        <button type="button" className="btn btn-red mt-4" onClick={() => { resetAll(); setConfirm(false); toast("مُسح التقدم"); }}>نعم، امسح كل شيء</button>
      </Modal>
      <Modal open={!!pending} onClose={() => setPending(null)} title="استبدال التقدم الحالي؟">
        <p>ستحل النسخة المستوردة محل تقدمك الحالي في هذا المتصفح.</p>
        <button type="button" className="btn btn-red mt-4" onClick={() => { replaceSave(pending!); setPending(null); toast("استُعيد التقدم"); }}>استورد النسخة</button>
      </Modal>
    </div>
  );
}

export function Help() {
  const steps: [string, string][] = [
    ["ملف القضية", "ابدأ بقراءة الحادثة والأهداف."],
    ["مسرح الجريمة", "اضغط النقاط المرقمة أو أسماءها في القائمة أسفل المشهد. بعض المواضع لها «نظرة أقرب»، وبعضها يُفتح بعد اكتشاف آخر."],
    ["غرفة الأدلة", "افتح كل دليل. زر الفحص الإضافي يكشف ما لا يُرى من النظرة الأولى."],
    ["الاستجواب", "اطرح الأسئلة، ثم واجه الشخص بدليل. الأسئلة الجديدة تظهر حين تعرف أكثر."],
    ["لوحة الربط", "اختر عنصرين (أو اسحب أحدهما على الآخر). تخبرك اللوحة إن كانت العلاقة منطقية ولماذا."],
    ["الخط الزمني والمختبر", "رتّب الأحداث وحل الألغاز؛ كلها تعتمد على ما جمعته."],
    ["الحكم", "اختر المسؤول والدافع والتسلسل وحتى أربعة أدلة تسند استنتاجك. يمكنك إعادة المحاولة."],
    ["التلميحات", "زر «تلميح» أعلى القضية: ثلاث درجات. تخصم قليلًا من التقييم."],
    ["الخيوط ⊘", "في كل قضية بطاقة مخبأة تحمل ⊘. اجمعها لتفتح ملفًا لا يظهر في الأرشيف."],
  ];
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl">طريقة اللعب</h1>
      <ol className="space-y-3">{steps.map(([t, d], i) => <li key={t} className="paper p-4"><h2 className="text-lg">{n(i + 1)}. {t}</h2><p>{d}</p></li>)}</ol>
      <a className="btn btn-red" href="#/office">إلى المكتب</a>
    </div>
  );
}

export function About() {
  return (
    <div className="folder paper max-w-xl space-y-3 p-6">
      <span className="tab">عن اللعبة</span>
      <h1 className="text-3xl" dir="ltr" translate="no" style={{ textAlign: "right" }}>CASE ZERO</h1>
      <p>لعبة تحقيق عربية: تسع قضايا مترابطة وملف أخير. كل الشخصيات والأماكن والأحداث خيالية.</p>
      <p className="font-display text-xl">التصميم والتطوير: محمد يحيى أبو جريدة</p>
      <p>Telegram: <a className="font-semibold underline" dir="ltr" href="https://t.me/ITV_K" target="_blank" rel="noreferrer">@ITV_K</a></p>
      <p className="muted text-sm">تعمل محليًا دون حساب أو خادم أو تتبّع. الخطوط: El Messiri وIBM Plex Sans Arabic برخصة OFL.</p>
      <a className="btn" href="#/office">عودة إلى المكتب</a>
    </div>
  );
}
