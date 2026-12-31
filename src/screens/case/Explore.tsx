import { useEffect, useState } from "react";
import { has, linkKey } from "../../engine/logic";
import { grant } from "../../engine/actions";
import { updateRun, type CaseRun } from "../../engine/store";
import type { CaseDef, Evidence, Person } from "../../engine/types";
import { Avatar, beep, Empty, go, Modal, n, SceneArt } from "../../ui/common";

const df = new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" });

export interface Props { c: CaseDef; run: CaseRun; flags: Set<string>; param?: string }

export function FileTab({ c, flags }: Props) {
  return (
    <div className="grid gap-8 md:grid-cols-[1.4fr_1fr]">
      <div className="folder paper space-y-3 p-5">
        <span className="tab">محضر الحادثة</span>
        <p className="muted text-sm font-semibold">{c.place} — {c.when}</p>
        {c.intro.map((p) => <p key={p} className="max-w-[65ch]">{p}</p>)}
        <button type="button" className="btn btn-red" onClick={() => go(`/case/${c.id}/scene`)}>ادخل مسرح الحادثة</button>
      </div>
      <div className="space-y-6">
        <section>
          <h2 className="text-xl">الأهداف الحالية</h2>
          <ul className="mt-2 space-y-2">
            {c.objectives.map((o) => {
              const done = has(flags, o.done);
              return <li key={o.t} className="flex gap-2"><span className={done ? "text-brass" : "text-mist"} aria-label={done ? "تم" : "لم يتم"}>{done ? "✔" : "○"}</span><span className={done ? "text-mist line-through" : ""}>{o.t}</span></li>;
            })}
          </ul>
        </section>
        <section>
          <h2 className="text-xl">الأشخاص المرتبطون</h2>
          <ul className="mt-2 space-y-2">
            {c.people.map((p, i) => <li key={p.id} className="flex items-center gap-3"><Avatar name={p.name} seed={i + +c.num} size={40} /><span><b>{p.name}</b><br /><span className="text-sm text-mist">{p.role}</span></span></li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function SceneTab({ c, flags, param }: Props) {
  const open = c.scenes.filter((s) => has(flags, s.need));
  const [spotId, setSpot] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const scene = open.find((s) => s.id === param) ?? open[0];
  const spot = scene.spots.find((s) => s.id === spotId);
  const visit = (id: string) => {
    const s = scene.spots.find((x) => x.id === id)!;
    setSpot(id);
    beep(440);
    if (has(flags, s.need)) grant(c, ["s:" + s.id, ...(s.give ?? [])]);
  };
  const gained = (ids?: string[]) => c.evidence.filter((e) => ids?.includes(e.id));
  const usable = spot && has(flags, spot.need);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="الأماكن">
        {c.scenes.map((s) => has(flags, s.need)
          ? <button key={s.id} type="button" data-testid={`scene-${s.id}`} aria-pressed={s.id === scene.id} className={`btn btn-sm ${s.id === scene.id ? "btn-red" : ""}`} onClick={() => { go(`/case/${c.id}/scene/${s.id}`); setSpot(null); }}>{s.name}</button>
          : <button key={s.id} type="button" className="btn btn-sm" disabled>مكان لم يُكتشف بعد</button>)}
      </div>
      <p className="text-mist">{scene.desc}</p>
      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className={`overflow-auto rounded-lg border border-line ${zoom ? "max-h-[60dvh] overscroll-contain" : ""}`} dir="ltr">
            <div className="relative aspect-[100/62]" style={{ width: zoom ? "180%" : "100%" }}>
              <SceneArt art={scene.art} hue={c.hue} label={`رسم: ${scene.name}. ${scene.desc}`} className="absolute inset-0 h-full w-full" />
              {scene.spots.map((s, i) => (
                <button key={s.id} type="button" className={`spot ${flags.has("s:" + s.id) ? "done" : ""}`} style={{ left: `${s.x}%`, top: `${s.y}%` }} aria-pressed={spotId === s.id} aria-label={`افحص: ${s.name}`} onClick={() => visit(s.id)}><span>{n(i + 1)}</span></button>
              ))}
            </div>
          </div>
          <button type="button" className="btn btn-sm mt-2" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? "تصغير المشهد" : "تكبير المشهد"}</button>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="مواضع الفحص">
            {scene.spots.map((s, i) => <li key={s.id}><button type="button" data-testid={`spot-${s.id}`} className="btn w-full !justify-start text-start" onClick={() => visit(s.id)}>{n(i + 1)}. {s.name}{flags.has("s:" + s.id) && <span className="ms-auto text-brass" aria-label="فُحص">✔</span>}</button></li>)}
          </ul>
        </div>
        <div className="paper min-h-40 p-4 lg:sticky lg:top-4" aria-live="polite">
          {!spot ? <p className="muted">اختر موضعًا من المشهد أو من القائمة.</p> : (
            <div className="space-y-3">
              <h2 className="text-xl">{spot.name}</h2>
              <p>{usable ? spot.text : spot.locked}</p>
              {usable && gained(spot.give).map((e) => <a key={e.id} href={`#/case/${c.id}/evidence/${e.id}`} className="block font-semibold text-[#8a1c2c] underline">في ملف الأدلة: {e.name}</a>)}
              {usable && spot.more && (flags.has("m:" + spot.id) ? (
                <div className="border-t border-[#8d826b] pt-3"><p>{spot.more.text}</p>{gained(spot.more.give).map((e) => <a key={e.id} href={`#/case/${c.id}/evidence/${e.id}`} className="block font-semibold text-[#8a1c2c] underline">في ملف الأدلة: {e.name}</a>)}</div>
              ) : <button type="button" data-testid="more" className="btn btn-red" onClick={() => grant(c, ["m:" + spot.id, ...(spot.more!.give ?? [])])}>{spot.more.label}</button>)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function statusOf(c: CaseDef, run: CaseRun, flags: Set<string>, e: Evidence): string[] {
  const out: string[] = [];
  if (!run.seen.includes(e.id)) out.push("جديد");
  else if (e.exam && !flags.has("x:" + e.id)) out.push("يحتاج فحصًا");
  else out.push("مفحوص");
  const linked = c.links.filter((l) => (l.a === e.id || l.b === e.id) && flags.has(linkKey(l.a, l.b)));
  if (linked.some((l) => l.kind === "تناقض")) out.push("متناقض");
  else if (linked.length) out.push("مرتبط");
  else if (e.inconclusive) out.push("غير حاسم");
  return out;
}

export function EvidenceTab({ c, run, flags, param }: Props) {
  const found = c.evidence.filter((e) => flags.has(e.id));
  const open = found.find((e) => e.id === param);
  const [cat, setCat] = useState("الكل");
  useEffect(() => {
    if (open && !run.seen.includes(open.id)) updateRun(c.id, (r) => ({ ...r, seen: [...r.seen, open.id] }));
  }, [open, run.seen, c.id]);
  const num = (e: Evidence) => `${c.num}-${String(c.evidence.indexOf(e) + 1).padStart(2, "0")}`;
  const cats = ["الكل", ...new Set(found.map((e) => e.cat))];
  return (
    <div className="space-y-4">
      <p className="text-mist">وجدت {n(found.length)} من {n(c.evidence.length)} أدلة.</p>
      {!found.length && <Empty>لم تجمع شيئًا بعد. <a className="underline" href={`#/case/${c.id}/scene`}>ابدأ من مسرح الحادثة</a>.</Empty>}
      {found.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="تصنيف الأدلة">{cats.map((x) => <button key={x} type="button" aria-pressed={cat === x} className={`btn btn-sm ${cat === x ? "btn-red" : ""}`} onClick={() => setCat(x)}>{x}</button>)}</div>}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {found.filter((e) => cat === "الكل" || e.cat === cat).map((e) => (
          <li key={e.id}>
            <a href={`#/case/${c.id}/evidence/${e.id}`} data-testid={`ev-${e.id}`} className="paper tag block h-full py-3 pe-3 hover:brightness-105">
              <span className="muted block text-xs" dir="ltr" style={{ textAlign: "right" }}>№ {num(e)}</span>
              <b className="block break-words">{e.name}</b>
              <span className="mt-1 flex flex-wrap gap-1"><span className="chip">{e.cat}</span>{statusOf(c, run, flags, e).map((s) => <span key={s} className={`chip font-semibold ${s === "جديد" || s === "متناقض" ? "!border-crimson text-[#8a1c2c]" : ""}`}>{s}</span>)}</span>
            </a>
          </li>
        ))}
      </ul>
      <Modal open={!!open} onClose={() => go(`/case/${c.id}/evidence`)} title={open?.name ?? ""}>
        {open && (
          <div className="space-y-3">
            <p className="muted text-sm">الرقم {num(open)} · التصنيف: {open.cat} · المصدر: {open.source} · تاريخ الاكتشاف: {run.found[open.id] ? df.format(run.found[open.id]) : "غير مسجل"}</p>
            <p className="text-lg">{open.desc}</p>
            {open.exam && (flags.has("x:" + open.id)
              ? <div className="border-t-2 border-crimson pt-3"><b>نتيجة الفحص</b><p>{open.exam.text}</p></div>
              : <button type="button" data-testid="exam" className="btn btn-red" onClick={() => { grant(c, ["x:" + open.id, ...(open.exam!.give ?? [])]); beep(600); }}>{open.exam.label}</button>)}
            <p className="flex flex-wrap gap-1">{statusOf(c, run, flags, open).map((s) => <span key={s} className="chip">{s}</span>)}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}

const motiveText = (p: Person, flags: Set<string>) => (has(flags, p.motiveNeed) ? p.motive : "لم يتضح بعد.");

export function PeopleTab({ c, flags }: Props) {
  return (
    <ul className="space-y-6">
      {c.people.map((p, i) => (
        <li key={p.id} className="paper p-4">
          <div className="flex items-start gap-3">
            <Avatar name={p.name} seed={i + +c.num} size={64} />
            <div className="min-w-0 flex-1"><h2 className="text-xl">{p.name}</h2><p className="muted text-sm">{p.role} — {p.relation}</p><p className="mt-1"><b>الدافع المحتمل:</b> {motiveText(p, flags)}</p></div>
          </div>
          <ul className="mt-3 space-y-1">
            {p.claims.filter((cl) => has(flags, cl.need)).map((cl) => {
              const no = cl.no && has(flags, cl.no), ok = !no && cl.ok && has(flags, cl.ok);
              return <li key={cl.t} className="flex items-start gap-2"><span className={`chip shrink-0 font-semibold ${no ? "!border-crimson text-[#8a1c2c]" : ok ? "!border-[#2f6f3a] text-[#1f5a2a]" : ""}`}>{no ? "تبيّن خلافه" : ok ? "ثبت" : "مجرد ادعاء"}</span><span>{cl.t}</span></li>;
            })}
          </ul>
          <a className="btn mt-3" href={`#/case/${c.id}/talk/${p.id}`}>استجوب</a>
        </li>
      ))}
    </ul>
  );
}

export function TalkTab({ c, run, flags, param }: Props) {
  const p = c.people.find((x) => x.id === param) ?? c.people[0];
  const [ev, setEv] = useState("");
  const found = c.evidence.filter((e) => flags.has(e.id));
  const say = (key: string, give?: string[]) => {
    updateRun(c.id, (r) => ({ ...r, log: r.log.includes(key) ? r.log : [...r.log, key] }));
    grant(c, give);
  };
  const ask = (tid: string) => {
    const t = p.topics.find((x) => x.id === tid)!;
    say(`${p.id}|q|${tid}`, [`q:${p.id}.${tid}`, ...(t.give ?? [])]);
  };
  const reactionKey = (id: string) => (flags.has("x:" + id) && p.react["x_" + id] ? "x_" + id : p.react[id] ? id : null);
  const present = () => {
    if (!ev) return;
    const k = reactionKey(ev);
    if (k) { say(`${p.id}|r|${k}`, [`R:${p.id}.${ev}`, ...(p.react[k][1] ?? [])]); beep(300); }
    else say(`${p.id}|d|${ev}`);
  };
  const lines = run.log.map((key) => {
    const [pid, type, id] = key.split("|");
    if (pid !== p.id) return null;
    if (type === "q") { const t = p.topics.find((x) => x.id === id); return t && { key, q: t.q, a: t.a }; }
    const eid = id.replace(/^x_/, "");
    const e = c.evidence.find((x) => x.id === eid);
    if (!e) return null;
    return { key, q: `(تضع أمامه: ${e.name})`, a: type === "r" ? p.react[id]?.[0] ?? p.deflect : p.deflect };
  }).filter((x): x is { key: string; q: string; a: string } => !!x);
  const topics = p.topics.filter((t) => has(flags, t.need));
  return (
    <div className="space-y-4">
      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="اختر من تستجوب">
        {c.people.map((x, i) => <a key={x.id} href={`#/case/${c.id}/talk/${x.id}`} data-testid={`person-${x.id}`} aria-current={x.id === p.id ? "true" : undefined} className={`btn shrink-0 !px-2 ${x.id === p.id ? "!border-brass bg-panel" : ""}`}><Avatar name={x.name} seed={i + +c.num} size={32} />{x.name}</a>)}
      </nav>
      <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="panel min-h-48 space-y-3 p-4" aria-live="polite">
          <h2 className="text-lg">محضر أقوال {p.name}</h2>
          {!lines.length && <p className="text-mist">يجلس قبالتك منتظرًا. اختر سؤالًا أو ضع أمامه دليلًا.</p>}
          {lines.map((l) => (
            <div key={l.key} className="space-y-2">
              <p className="ms-8 text-mist"><b className="text-brass">أنت:</b> {l.q}</p>
              <p className="paper px-3 py-2">{l.a}</p>
            </div>
          ))}
        </div>
        <div className="space-y-5">
          <section>
            <h3 className="mb-2 text-lg">الأسئلة</h3>
            <div className="space-y-2">
              {topics.map((t) => <button key={t.id} type="button" data-testid={`topic-${t.id}`} className="btn w-full !justify-start text-start" onClick={() => ask(t.id)}>{t.q}{run.log.includes(`${p.id}|q|${t.id}`) && <span className="ms-auto shrink-0 text-xs text-mist">سُئل</span>}</button>)}
              {topics.length < p.topics.length && <p className="text-sm text-mist">قد تظهر أسئلة أخرى حين تعرف أكثر.</p>}
            </div>
          </section>
          <section>
            <label htmlFor="present" className="mb-1 block font-semibold">واجهه بدليل</label>
            <div className="flex gap-2">
              <select id="present" name="evidence" className="min-w-0 flex-1" value={ev} onChange={(e) => setEv(e.target.value)}>
                <option value="">اختر دليلًا…</option>
                {found.map((e) => <option key={e.id} value={e.id}>{e.name}{flags.has("x:" + e.id) ? " (مفحوص)" : ""}</option>)}
              </select>
              <button type="button" data-testid="present" className="btn btn-red" disabled={!ev} onClick={present}>واجه</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
