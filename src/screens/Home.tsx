import { useState } from "react";
import { CASES, caseById } from "../data";
import { isUnlocked, progressOf, restartCase, solved, stats, THREADS_NEEDED, useSave, type Save } from "../engine/store";
import { go, Meter, Modal, n, SceneArt } from "../ui/common";
import type { CaseDef } from "../engine/types";

export function currentCase(s: Save): CaseDef {
  const last = s.last && caseById(s.last.caseId);
  if (last && !solved(s, last.id)) return last;
  return CASES.find((c) => isUnlocked(s, c.id) && !solved(s, c.id)) ?? last ?? CASES[0];
}
export const resumePath = (s: Save) => {
  const c = currentCase(s);
  return `/case/${c.id}/${s.last?.caseId === c.id ? s.last.tab : "file"}`;
};

const Credit = () => (
  <p className="text-xs text-mist">
    تطوير: محمد يحيى أبو جريدة · Telegram{" "}
    <a className="inline-flex min-h-11 items-center text-brass underline" dir="ltr" href="https://t.me/ITV_K" target="_blank" rel="noreferrer">@ITV_K</a>
  </p>
);

export function Start() {
  const s = useSave();
  const hasSave = Object.values(s.runs).some((r) => r.flags.length) || Object.keys(s.records).length > 0;
  return (
    <main className="relative flex min-h-dvh flex-col bg-coal">
      <img src="./images/hero.jpg" alt="" width={1280} height={720} fetchPriority="high" className="h-[48dvh] w-full object-cover object-[25%] md:absolute md:inset-0 md:h-full md:object-center" />
      <div className="absolute inset-0 hidden bg-gradient-to-l from-coal via-coal/70 to-transparent md:block" />
      <div className="enter wrap relative flex flex-1 flex-col justify-center gap-4 py-6 md:items-start">
        <h1 className="text-5xl md:text-7xl" dir="ltr" translate="no">CASE ZERO</h1>
        <p className="font-display text-2xl text-brass">القضية صفر — حقّق • حلّل • اكشف الحقيقة</p>
        <p className="max-w-md text-mist">مدينة المرسى تحفظ أسرارها في ملفات. اجمع الأدلة، واجه الشهود، ولا تصدّق أول ما تراه.</p>
        <div className="flex flex-wrap gap-3">
          {hasSave && <button type="button" className="btn btn-red" onClick={() => go(resumePath(s))}>متابعة التحقيق</button>}
          <button type="button" className={`btn ${hasSave ? "" : "btn-red"}`} onClick={() => go("/office")}>{hasSave ? "دخول المكتب" : "ابدأ التحقيق"}</button>
          <a className="btn" href="#/help">طريقة اللعب</a>
        </div>
        <div className="mt-4"><Credit /></div>
      </div>
    </main>
  );
}

const TIPS = [
  "الشاهد الذي يصف ما رآه بدقة زائدة يستحق أن تقف حيث وقف.",
  "ساعتان تسجلان الحدث نفسه قد تختلفان. ابحث عن حدث مشترك.",
  "الكذب لا يعني الذنب. اسأل: ماذا يحمي هذا الشخص؟",
  "قبل أن تتهم أحدًا، تأكد أنك تستطيع إثبات المكان والوقت والدافع.",
  "افحص الدليل مرتين: نظرة أولى تقول ماذا، والثانية تقول لماذا.",
  "علامة صغيرة تتكرر في ملفين ليست صدفة.",
];

export function Office() {
  const s = useSave();
  const st = stats(s);
  const c = currentCase(s);
  const p = progressOf(s, c.id);
  const [tip, setTip] = useState(() => new Date().getDate() % TIPS.length);
  const [confirm, setConfirm] = useState(false);
  const earned = st.achievements.filter((a) => a.got).slice(-3);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-3xl">أهلًا، {s.name || "أيها المحقق"}</h1>
          <p className="text-mist">الرتبة: <b className="text-brass">{st.rank}</b> · {n(st.xp)} نقطة خبرة</p>
        </div>
        <div className="stamp text-brass">{n(st.completed)} / {n(CASES.length)} ملفًا مغلقًا</div>
      </div>

      <section className="folder paper" aria-labelledby="cur">
        <span className="tab">الملف المفتوح</span>
        <div className="grid md:grid-cols-[1fr_1.2fr]">
          <SceneArt art={c.scenes[0].art} hue={c.hue} className="h-full max-h-72 w-full" />
          <div className="space-y-3 p-5">
            <h2 id="cur" className="text-2xl">القضية {c.num}: {c.title}</h2>
            <p>{c.blurb}</p>
            <div className="flex items-center gap-3"><div className="flex-1"><Meter value={p} label="تقدم القضية" /></div><span className="tabular-nums">{n(p)}٪</span></div>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-red" onClick={() => go(resumePath(s))}>{p ? "متابعة من آخر نقطة" : "ابدأ التحقيق"}</button>
              {!!s.runs[c.id]?.flags.length && <button type="button" className="btn" onClick={() => setConfirm(true)}>إعادة القضية</button>}
            </div>
          </div>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
        {[["القضايا المكتملة", st.completed], ["الأدلة المكتشفة", st.evidence], ["الاستنتاجات الصحيحة", st.full], ["التلميحات المستخدمة", st.hints]].map(([k, v]) => (
          <div key={k} className="bg-night p-4"><dt className="text-sm text-mist">{k}</dt><dd className="font-display text-3xl tabular-nums">{n(v as number)}</dd></div>
        ))}
      </dl>

      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="mb-2 text-xl">القضايا</h2>
          <ul className="divide-y divide-line">
            {CASES.filter((x) => x.id !== "c00" || isUnlocked(s, x.id)).map((x) => {
              const open = isUnlocked(s, x.id);
              return (
                <li key={x.id}>
                  {open ? (
                    <a href={`#/case/${x.id}/file`} className="flex min-h-11 items-center justify-between gap-3 py-1 hover:text-brass"><span className="min-w-0 truncate">{x.num} — {x.title}</span><span className="chip">{solved(s, x.id) ? "مكتملة" : "متاحة"}</span></a>
                  ) : (
                    <div className="flex min-h-11 items-center justify-between gap-3 py-1 text-mist"><span className="min-w-0 truncate">{x.num} — {x.title}</span><span className="chip">مقفلة</span></div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        <section className="space-y-5">
          <div>
            <h2 className="mb-2 text-xl">آخر الإنجازات</h2>
            {earned.length ? <ul>{earned.map((a) => <li key={a.id}><b className="text-brass">{a.name}</b> — <span className="text-mist">{a.desc}</span></li>)}</ul> : <p className="text-mist">لا إنجازات بعد. أغلق ملفك الأول.</p>}
          </div>
          <div className="paper -rotate-1 p-4">
            <h2 className="text-lg">من دفتر المقدم سامر</h2>
            <p>{TIPS[tip]}</p>
            <button type="button" className="btn btn-sm mt-2" onClick={() => setTip((tip + 1) % TIPS.length)}>نصيحة أخرى</button>
          </div>
          {st.threads > 0 && <p className="text-sm text-mist">خيوط ⊘ المجموعة: <b className="text-frost">{n(st.threads)}</b> — يلزم {n(THREADS_NEEDED)} وإغلاق القضايا التسع.</p>}
        </section>
      </div>
      <Credit />
      <Modal open={confirm} onClose={() => setConfirm(false)} title="إعادة القضية من البداية؟">
        <p>سيُمسح تقدم الأدلة والاستجوابات في «{c.title}». ملاحظاتك وأفضل نتيجة سابقة تبقى.</p>
        <button type="button" className="btn btn-red mt-4" onClick={() => { restartCase(c.id); setConfirm(false); go(`/case/${c.id}/file`); }}>نعم، أعد القضية</button>
      </Modal>
    </div>
  );
}

export function Archive({ param }: { param?: string }) {
  const s = useSave();
  const threads = stats(s).threads;
  const stateOf = (c: CaseDef) => (!isUnlocked(s, c.id) ? "locked" : solved(s, c.id) ? "done" : s.runs[c.id]?.flags.length ? "active" : "open");
  const LABEL: Record<string, string> = { all: "الكل", open: "متاحة", active: "قيد التحقيق", done: "مكتملة", locked: "مقفلة" };
  const filter = param && param in LABEL ? param : "all";
  const list = CASES.filter((c) => (c.id !== "c00" || isUnlocked(s, c.id)) && (filter === "all" || stateOf(c) === filter));
  return (
    <div className="space-y-6">
      <h1 className="text-3xl">أرشيف القضايا</h1>
      <div className="flex flex-wrap gap-2" role="group" aria-label="تصفية القضايا">
        {Object.entries(LABEL).map(([k, v]) => <button key={k} type="button" aria-pressed={filter === k} className={`btn btn-sm ${filter === k ? "btn-red" : ""}`} onClick={() => go(`/archive/${k}`)}>{v}</button>)}
      </div>
      {!list.length && <p className="text-mist">لا ملفات بهذه الحالة.</p>}
      <ul className="space-y-10">
        {list.map((c) => {
          const st = stateOf(c);
          const rec = s.records[c.id];
          const i = CASES.indexOf(c);
          return (
            <li key={c.id} className={`folder paper`}>
              <span className="tab">ملف {c.num}</span>
              <div className="flex flex-col sm:flex-row">
                <div className="relative sm:w-64 sm:shrink-0">
                  <SceneArt art={c.scenes[0].art} hue={c.hue} className={`h-40 w-full sm:h-full ${st === "locked" ? "grayscale" : ""}`} />
                  <span className="absolute inset-y-0 right-0 w-2" style={{ background: c.hue }} />
                </div>
                <div className="min-w-0 flex-1 space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-2xl">{c.title}</h2><span className="stamp text-crimson">{LABEL[st]}</span></div>
                  <p>{c.blurb}</p>
                  <p className="muted text-sm">الصعوبة {"◆".repeat(c.level)}<span aria-hidden="true">{"◇".repeat(5 - c.level)}</span> · نحو {n(c.minutes)} دقيقة · {c.mechanic}</p>
                  {st === "locked" ? (
                    <p className="muted text-sm font-semibold">تُفتح بإغلاق ملف «{CASES[i - 1].title}» بنتيجة صحيحة.</p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <button type="button" className="btn btn-red" onClick={() => go(`/case/${c.id}/file`)}>{st === "done" ? "مراجعة الملف" : st === "active" ? "متابعة" : "افتح الملف"}</button>
                      <span className="muted text-sm tabular-nums">التقدم {n(progressOf(s, c.id))}٪{rec && rec.ending !== "wrong" ? ` · أفضل تقييم ${n(rec.score)}` : ""}</span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {!isUnlocked(s, "c00") && (
        <p className="rounded-lg border border-dashed border-line p-4 text-mist">
          <span aria-hidden="true">⊘ </span>في آخر الرف فراغ بلا رقم. ما يملؤه: إغلاق القضايا التسع وجمع {n(THREADS_NEEDED)} على الأقل من بطاقات ⊘ المخبأة (لديك {n(threads)}).
        </p>
      )}
    </div>
  );
}
