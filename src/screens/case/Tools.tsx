import { useEffect, useState, type FormEvent } from "react";
import { has, judge, linkKey, shuffled, type VerdictInput } from "../../engine/logic";
import { grant, runOf } from "../../engine/actions";
import { setState, THREADS_NEEDED, threadCount, restartCase, updateRun, useSave, type Note } from "../../engine/store";
import type { CaseDef, Puzzle } from "../../engine/types";
import { CASES, SECRET_EPILOGUE } from "../../data";
import { beep, Empty, go, Modal, n, toast } from "../../ui/common";
import type { Props } from "./Explore";

const move = <T,>(a: T[], i: number, j: number) => {
  const out = [...a];
  const [x] = out.splice(i, 1);
  out.splice(j, 0, x);
  return out;
};

/* ——— لوحة الربط ——— */
export function BoardTab({ c, flags }: Props) {
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const ev = c.evidence.filter((e) => flags.has(e.id));
  const nodes = [...c.people.map((p, i) => ({ id: p.id, name: p.name, col: 0, row: i })), ...ev.map((e, i) => ({ id: e.id, name: e.name, col: 1, row: i }))];
  const byId = (id: string) => nodes.find((x) => x.id === id);
  const made = c.links.filter((l) => flags.has(linkKey(l.a, l.b)));
  const ROW = 68;
  const H = Math.max(c.people.length, ev.length, 1) * ROW;

  const attempt = (a: string, b: string) => {
    setSel(null);
    if (a === b) return;
    const l = c.links.find((x) => linkKey(x.a, x.b) === linkKey(a, b));
    if (l) {
      const unexamined = c.evidence.find((e) => (e.id === a || e.id === b) && e.exam && !flags.has("x:" + e.id));
      if (unexamined) return setMsg({ ok: false, t: `ربما… لكن «${unexamined.name}» لم يُفحص بعد. افحصه قبل أن تبني عليه.` });
      grant(c, [linkKey(a, b), ...(l.give ?? [])]);
      beep(720);
      return setMsg({ ok: true, t: `${l.kind === "تناقض" ? "تناقض" : "علاقة داعمة"}: ${l.why}` });
    }
    const near = c.near?.find(([x, y]) => linkKey(x, y) === linkKey(a, b));
    beep(200);
    setMsg({ ok: false, t: near ? near[2] : "لا توجد قاعدة منطقية تربط هذين بما لديك الآن. ابحث عن مكان أو وقت أو أثر مشترك." });
  };
  const pick = (id: string) => (sel && sel !== id ? attempt(sel, id) : setSel(sel === id ? null : id));

  return (
    <div className="space-y-4">
      <p className="text-mist">اضغط عنصرًا ثم آخر، أو اسحب واحدًا وأفلته على الثاني. صحيحة: {n(made.length)} من {n(c.links.length)}.</p>
      <p role="status" className={msg ? `paper border-s-4 p-3 ${msg.ok ? "border-[#2f6f3a]" : "border-crimson"}` : "sr-only"}>{msg?.t}</p>
      {!ev.length && <Empty>لا أدلة على اللوحة بعد.</Empty>}
      <div className="flex justify-between text-sm font-semibold text-mist"><span className="w-[42%]">الأشخاص</span><span className="w-[42%]">الأدلة</span></div>
      <div className="relative select-none" style={{ height: H }}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" style={{ direction: "ltr" }} aria-hidden="true">
          {made.map((l) => {
            const a = byId(l.a), b = byId(l.b);
            if (!a || !b) return null;
            const X = (col: number) => (col === 0 ? 58 : 42);
            const y1 = a.row * ROW + ROW / 2, y2 = b.row * ROW + ROW / 2;
            const bend = a.col === b.col ? (a.col === 0 ? 44 : 56) : 50;
            return <path key={l.a + l.b} d={`M${X(a.col)} ${y1}C${bend} ${y1} ${bend} ${y2} ${X(b.col)} ${y2}`} fill="none" stroke={l.kind === "تناقض" ? "#e0485c" : "#c2a05a"} strokeWidth="2.5" strokeDasharray={l.kind === "تناقض" ? "6 4" : undefined} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        {nodes.map((x) => (
          <button key={x.id} type="button" data-testid={`node-${x.id}`} draggable aria-pressed={sel === x.id}
            onClick={() => pick(x.id)}
            onDragStart={(e) => { e.dataTransfer.setData("text/plain", x.id); setSel(x.id); }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); attempt(e.dataTransfer.getData("text/plain"), x.id); }}
            className={`absolute flex w-[42%] items-center overflow-hidden rounded px-2 text-start text-sm leading-snug font-semibold ${x.col ? "bg-paper text-ink" : "border border-line bg-panel"} ${sel === x.id ? "ring-4 ring-crimson" : ""}`}
            style={{ top: x.row * ROW + 6, height: ROW - 12, [x.col ? "left" : "right"]: 0 }}>
            <span className="line-clamp-2">{x.name}</span>
          </button>
        ))}
      </div>
      {made.length > 0 && (
        <section>
          <h2 className="text-xl">ما أثبتّه</h2>
          <ul className="mt-2 space-y-2">{made.map((l) => <li key={l.a + l.b} className="panel p-3"><b className={l.kind === "تناقض" ? "text-[#ff8a98]" : "text-brass"}>{l.kind}</b>: {byId(l.a)?.name} ↔ {byId(l.b)?.name}<br /><span className="text-mist">{l.why}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}

/* ——— دفتر المحقق ——— */
const TAGS = ["ملاحظة", "شك", "سؤال", "استنتاج"];
export function NotesTab({ c, run, flags }: Props) {
  const blank = { id: "", tag: TAGS[0], text: "", ref: "" };
  // المسودة تبقى عند التنقل بين الأقسام أو تحديث الصفحة
  const draftKey = "case-zero-draft-" + c.id;
  const [draft, setDraft] = useState<Note>(() => { try { return JSON.parse(sessionStorage.getItem(draftKey) ?? "") as Note; } catch { return blank; } });
  useEffect(() => { try { sessionStorage.setItem(draftKey, JSON.stringify(draft)); } catch { /* اختياري */ } }, [draft, draftKey]);
  const [filter, setFilter] = useState("الكل");
  const [del, setDel] = useState<Note | null>(null);
  const [err, setErr] = useState("");
  const found = c.evidence.filter((e) => flags.has(e.id));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.text.trim()) { setErr("اكتب نص الملاحظة أولًا."); document.getElementById("note-text")?.focus(); return; }
    const note = { ...draft, id: draft.id || Date.now().toString(36), text: draft.text.trim() };
    updateRun(c.id, (r) => ({ ...r, notes: draft.id ? r.notes.map((x) => (x.id === draft.id ? note : x)) : [...r.notes, note] }));
    setDraft(blank); setErr(""); toast("حُفظت الملاحظة");
  };
  const met = c.people.filter((p) => run.log.some((k) => k.startsWith(p.id + "|")));
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <section className="space-y-3">
        <h2 className="text-xl">ملاحظاتي</h2>
        <form onSubmit={submit} className="panel space-y-2 p-3">
          <div className="flex flex-wrap gap-2">
            <select name="tag" aria-label="تصنيف الملاحظة" value={draft.tag} onChange={(e) => setDraft({ ...draft, tag: e.target.value })}>{TAGS.map((t) => <option key={t}>{t}</option>)}</select>
            <select name="ref" aria-label="الدليل المرتبط" className="min-w-0 flex-1" value={draft.ref} onChange={(e) => setDraft({ ...draft, ref: e.target.value })}><option value="">بلا دليل مرتبط</option>{found.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
          </div>
          <label htmlFor="note-text" className="sr-only">نص الملاحظة</label>
          <textarea id="note-text" name="note" autoComplete="off" rows={3} maxLength={600} className="w-full" placeholder="مثال: لماذا كان الباب مفتوحًا؟…" value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
          <p role="alert" className="text-sm text-brass">{err}</p>
          <div className="flex gap-2"><button type="submit" className="btn btn-red">{draft.id ? "حفظ التعديل" : "أضف الملاحظة"}</button>{draft.id && <button type="button" className="btn" onClick={() => setDraft(blank)}>إلغاء</button>}</div>
        </form>
        <div className="flex flex-wrap gap-2" role="group" aria-label="تصفية الملاحظات">{["الكل", ...TAGS].map((t) => <button key={t} type="button" aria-pressed={filter === t} className={`btn btn-sm ${filter === t ? "btn-red" : ""}`} onClick={() => setFilter(t)}>{t}</button>)}</div>
        <ul className="space-y-2">
          {run.notes.filter((x) => filter === "الكل" || x.tag === filter).map((x) => (
            <li key={x.id} className="paper p-3">
              <span className="chip">{x.tag}</span>
              <p className="my-1 break-words whitespace-pre-wrap">{x.text}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-sm" onClick={() => { setDraft({ ...x, ref: x.ref ?? "" }); document.getElementById("note-text")?.focus(); }}>تعديل</button>
                <button type="button" className="btn btn-sm" onClick={() => setDel(x)}>حذف</button>
                {x.ref && flags.has(x.ref) && <a className="btn btn-sm" href={`#/case/${c.id}/evidence/${x.ref}`}>فتح الدليل</a>}
              </div>
            </li>
          ))}
        </ul>
        {!run.notes.length && <p className="text-mist">دفترك فارغ. دوّن ما يلفتك قبل أن يفلت.</p>}
        <Modal open={!!del} onClose={() => setDel(null)} title="حذف الملاحظة؟">
          <p className="break-words">{del?.text}</p>
          <button type="button" data-testid="confirm-delete" className="btn btn-red mt-4" onClick={() => { updateRun(c.id, (r) => ({ ...r, notes: r.notes.filter((x) => x.id !== del!.id) })); if (draft.id === del!.id) setDraft(blank); setDel(null); }}>احذف</button>
        </Modal>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl">السجل التلقائي</h2>
        <div><h3>الأدلة</h3>{found.length ? <ul className="divide-y divide-line">{found.map((e) => <li key={e.id}><a className="flex min-h-11 items-center justify-between gap-2 hover:text-brass" href={`#/case/${c.id}/evidence/${e.id}`}><span className="min-w-0 truncate">{e.name}</span><span className="shrink-0 text-sm text-mist">فتح الدليل</span></a></li>)}</ul> : <p className="text-mist">لا شيء بعد.</p>}</div>
        <div><h3>من استمعت إليهم</h3><p className="text-mist">{met.length ? met.map((p) => p.name).join("، ") : "لم تستجوب أحدًا بعد."}</p></div>
        <div><h3>الأحداث</h3>{flags.has("T") ? <ol className="space-y-1">{c.timeline.events.map((e) => <li key={e.id}><b className="tabular-nums text-brass">{e.time}</b> — {e.text}</li>)}</ol> : <p className="text-mist">تُسجَّل الأحداث بعد ترتيب الخط الزمني.</p>}</div>
      </section>
    </div>
  );
}

/* ——— ترتيب القوائم (خط زمني ومقاطع) ——— */
function Sortable({ items, onChange, disabled, render }: { items: string[]; onChange: (v: string[]) => void; disabled?: boolean; render: (id: string) => React.ReactNode }) {
  return (
    <ol className="space-y-2">
      {items.map((id, i) => (
        <li key={id} data-item={id} draggable={!disabled}
          onDragStart={(e) => e.dataTransfer.setData("text/plain", id)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); const from = items.indexOf(e.dataTransfer.getData("text/plain")); if (from >= 0 && !disabled) onChange(move(items, from, i)); }}
          className="paper flex items-center gap-3 p-2">
          <span className="w-6 shrink-0 text-center font-display">{n(i + 1)}</span>
          <span className="min-w-0 flex-1">{render(id)}</span>
          {!disabled && <span className="flex shrink-0 gap-1">
            <button type="button" className="btn btn-sm !w-11 !px-0" aria-label="حرّك للأعلى" data-up disabled={i === 0} onClick={() => onChange(move(items, i, i - 1))}>▲</button>
            <button type="button" className="btn btn-sm !w-11 !px-0" aria-label="حرّك للأسفل" disabled={i === items.length - 1} onClick={() => onChange(move(items, i, i + 1))}>▼</button>
          </span>}
        </li>
      ))}
    </ol>
  );
}

export function TimelineTab({ c, run, flags }: Props) {
  const [msg, setMsg] = useState("");
  const tl = c.timeline;
  const ids = tl.events.map((e) => e.id);
  const solvedT = flags.has("T");
  if (!solvedT && !has(flags, tl.need)) return <Empty>الأحداث لم تتضح بعد. اجمع مزيدًا من الأوقات والإفادات ثم عد.</Empty>;
  const order = solvedT ? ids : run.order.length === ids.length && ids.every((i) => run.order.includes(i)) ? run.order : shuffled(ids, c.id);
  const check = () => {
    const right = order.filter((id, i) => ids[i] === id).length;
    if (right === ids.length) { grant(c, ["T"]); beep(800); setMsg(""); }
    else { beep(200); setMsg(`${n(right)} من ${n(ids.length)} في موضعها الصحيح. قارن الأوقات في الأدلة والأقوال.`); }
  };
  return (
    <div className="max-w-2xl space-y-3">
      <p className="text-mist">{tl.intro}</p>
      <Sortable items={order} disabled={solvedT} onChange={(v) => { updateRun(c.id, (r) => ({ ...r, order: v })); setMsg(""); }}
        render={(id) => { const e = tl.events.find((x) => x.id === id)!; return <>{solvedT && <b className="me-2 tabular-nums text-[#8a1c2c]">{e.time}</b>}{e.text}</>; }} />
      {solvedT ? <p className="panel border-brass p-3"><b className="text-brass">اتضح التسلسل:</b> {tl.reveal}</p> : <button type="button" data-testid="check-timeline" className="btn btn-red" onClick={check}>تحقق من الترتيب</button>}
      <p role="status" className="text-brass">{msg}</p>
    </div>
  );
}

/* ——— المختبر ——— */
function PuzzleCard({ c, z, done }: { c: CaseDef; z: Puzzle; done: boolean }) {
  const [msg, setMsg] = useState("");
  const [text, setText] = useState("");
  const [sel, setSel] = useState<number[]>([]);
  const [order, setOrder] = useState<string[]>(() => (z.kind === "order" ? shuffled(z.items, z.id + c.id) : []));
  const [match, setMatch] = useState<Record<string, string>>({});
  const [offset, setOffset] = useState(0);
  const finish = (ok: boolean) => {
    if (ok) { grant(c, [z.id, ...(z.give ?? [])]); beep(800); setMsg(""); }
    else { beep(200); setMsg(z.no); }
  };
  const shift = (t: string) => { const [h, m] = t.split(":").map(Number); const v = h * 60 + m - offset; return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`; };
  return (
    <section className="paper p-4" data-testid={`puzzle-${z.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">{z.title}</h2>{done && <span className="stamp text-[#1f5a2a]">حُلّ</span>}</div>
      <p className="mb-3">{z.intro}</p>
      {z.doc?.map((d) => <p key={d} className="border-s-4 border-[#8d826b] ps-3">{d}</p>)}
      {done ? <p className="mt-2 font-semibold">{z.ok}</p> : (
        <div className="mt-2 space-y-3">
          {z.kind === "pick" && shuffled(z.options, z.id + c.id).map((o) => <button key={o} type="button" data-option className="btn w-full !justify-start text-start" onClick={() => finish(o === z.options[0])}>{o}</button>)}
          {z.kind === "diff" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><h3>{z.left.title}</h3><ol className="space-y-1">{z.left.lines.map((l, i) => <li key={i} className="min-h-11 rounded border border-[#c3b89c] px-2 py-1">{n(i + 1)}. {l}</li>)}</ol></div>
                <div><h3>{z.right.title} (اضغط ما تغيّر)</h3><ol className="space-y-1">{z.right.lines.map((l, i) => <li key={i}><button type="button" data-line={i} aria-pressed={sel.includes(i)} className={`min-h-11 w-full rounded border px-2 py-1 text-start ${sel.includes(i) ? "border-crimson bg-[#b3263a22] font-semibold" : "border-[#c3b89c]"}`} onClick={() => setSel(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i])}>{n(i + 1)}. {l}</button></li>)}</ol></div>
              </div>
              <button type="button" data-submit className="btn btn-red" onClick={() => finish(sel.length === z.answer.length && z.answer.every((a) => sel.includes(a)))}>قدّم المقارنة</button>
            </>
          )}
          {z.kind === "code" && (
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); finish(text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "") === z.answer); }}>
              <input name="code" inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={4} dir="ltr" aria-label="الرمز" placeholder="0000…" className="w-32 !bg-white !text-ink" value={text} onChange={(e) => setText(e.target.value)} />
              <button type="submit" data-submit className="btn btn-red">جرّب الرمز</button>
            </form>
          )}
          {z.kind === "order" && (<><Sortable items={order} onChange={setOrder} render={(x) => x} /><button type="button" data-submit className="btn btn-red" onClick={() => finish(order.every((x, i) => x === z.items[i]))}>تحقق من الترتيب</button></>)}
          {z.kind === "match" && (
            <>
              {z.pairs.map(([left]) => (
                <label key={left} className="flex flex-wrap items-center gap-2"><b className="min-w-36">{left}</b>
                  <select data-match={left} name={left} className="min-w-0 flex-1 !bg-white !text-ink" value={match[left] ?? ""} onChange={(e) => setMatch({ ...match, [left]: e.target.value })}>
                    <option value="">اختر…</option>{shuffled(z.pairs.map((p) => p[1]), z.id).map((o) => <option key={o}>{o}</option>)}
                  </select>
                </label>
              ))}
              <button type="button" data-submit className="btn btn-red" onClick={() => finish(z.pairs.every(([l, r]) => match[l] === r))}>تحقق من المطابقة</button>
            </>
          )}
          {z.kind === "sync" && (
            <>
              <p className="muted">{z.anchor}</p>
              <label className="block font-semibold">سجل الأبواب متقدم بمقدار <span className="tabular-nums">{n(offset)}</span> دقيقة
                <input type="range" name="offset" min={0} max={15} value={offset} onChange={(e) => setOffset(+e.target.value)} className="w-full !border-0 !bg-transparent accent-crimson" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><h3>الكاميرات</h3><ul>{z.reference.map(([t, d]) => <li key={d}><b className="tabular-nums">{t}</b> {d}</li>)}</ul></div>
                <div><h3>الأبواب بعد التصحيح</h3><ul>{z.skewed.map(([t, d]) => <li key={d}><b className="tabular-nums text-[#8a1c2c]">{shift(t)}</b> {d}</li>)}</ul></div>
              </div>
              <button type="button" data-submit className="btn btn-red" onClick={() => finish(offset === z.answer)}>اعتمد المزامنة</button>
            </>
          )}
          <p role="status" className="font-semibold text-[#8a1c2c]">{msg}</p>
        </div>
      )}
    </section>
  );
}

export function LabTab({ c, flags }: Props) {
  return (
    <div className="max-w-3xl space-y-4">
      {c.puzzles.map((z) => flags.has(z.id) || has(flags, z.need)
        ? <PuzzleCard key={z.id} c={c} z={z} done={flags.has(z.id)} />
        : <div key={z.id} className="rounded-lg border border-dashed border-line p-4 text-mist">تحليل مقفل: «{z.title}». يلزمك دليل أو معلومة لم تصل إليها بعد.</div>)}
    </div>
  );
}

/* ——— خريطة التحركات ——— */
export function MapTab({ c, flags }: Props) {
  const tr = c.tracker!;
  const [i, setI] = useState(0);
  const marks = tr.frames[i].marks.filter((m) => has(flags, m.need));
  const conflicted = new Set(marks.filter((m) => marks.some((o) => o.who === m.who && o.at !== m.at)).map((m) => m.who));
  return (
    <div className="space-y-4">
      <h2 className="text-xl">{tr.title}</h2>
      <p className="text-mist">{tr.note}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="اختر الوقت">{tr.frames.map((f, k) => <button key={f.time} type="button" aria-pressed={k === i} className={`btn btn-sm tabular-nums ${k === i ? "btn-red" : ""}`} onClick={() => setI(k)}>{f.time}</button>)}</div>
      <div className="relative h-80 overflow-hidden rounded-lg border border-line bg-coal" aria-hidden="true" dir="ltr">
        {tr.places.map((p) => (
          <div key={p.id} className="absolute w-[19%] min-w-14 -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <div className="min-h-14 rounded border border-line bg-panel p-1">
              {marks.filter((m) => m.at === p.id).map((m, k) => <span key={k} className={`block truncate rounded px-1 text-[11px] ${conflicted.has(m.who) ? "bg-crimson text-white" : "bg-paper text-ink"} mb-0.5`}>{m.who}</span>)}
            </div>
            <b className="text-xs" dir="rtl">{p.name}</b>
          </div>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {marks.map((m, k) => <li key={k} className="flex flex-wrap items-center gap-2 py-2"><b>{m.who}</b> في {tr.places.find((p) => p.id === m.at)?.name}<span className="text-sm text-mist">— المصدر: {m.src}</span>{conflicted.has(m.who) && <span className="chip !border-crimson text-[#ff8a98]">روايتان مختلفتان</span>}</li>)}
      </ul>
    </div>
  );
}

/* ——— الحكم والتقرير ——— */
const rank = { wrong: 0, partial: 1, full: 2 };
export function VerdictTab({ c, run, flags }: Props) {
  const save = useSave();
  const [v, setV] = useState<VerdictInput>({ who: "", motive: "", seq: "", proof: [] });
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState(false);
  const V = c.verdict;
  const res = run.result;

  if (res) {
    const threads = threadCount(save);
    const secret = c.id === "c00" && res.ending === "full" && threads === 9 && res.hints === 0;
    const title = res.ending === "full" ? "نهاية كاملة: الحقيقة مثبتة" : res.ending === "partial" ? "نهاية جزئية: استنتاج ناقص" : "نهاية خاطئة: اتهام غير مدعوم";
    const mark = (ok: boolean) => <span className={`chip font-semibold ${ok ? "!border-[#2f6f3a] text-[#1f5a2a]" : "!border-crimson text-[#8a1c2c]"}`}>{ok ? "صحيح" : "غير صحيح"}</span>;
    const next = CASES[CASES.indexOf(c) + 1];
    return (
      <div className="enter max-w-2xl space-y-5">
        <div className="folder paper space-y-3 p-5" data-testid="report">
          <span className="tab">تقرير القضية {c.num}</span>
          <h2 className="text-2xl" data-testid="ending" data-ending={res.ending}>{title}</h2>
          <p>{V[res.ending]}</p>
          <p className="font-display text-3xl">{n(res.score)} / {n(100)} <span className="text-[#8a6a1f]" aria-label={`${res.stars} نجوم من 3`}>{"★".repeat(res.stars)}{"☆".repeat(3 - res.stars)}</span></p>
          <ul className="space-y-1">
            <li className="flex justify-between gap-2"><span>المسؤول</span>{mark(res.who)}</li>
            {res.ending !== "wrong" && <>
              <li className="flex justify-between gap-2"><span>الدافع</span>{mark(res.motive)}</li>
              <li className="flex justify-between gap-2"><span>تسلسل الأحداث</span>{mark(res.seq)}</li>
              {res.groups.map((g) => <li key={g.label} className="flex justify-between gap-2"><span>دليل على {g.label}</span>{mark(g.ok)}</li>)}
            </>}
            <li className="flex justify-between gap-2"><span>الأدلة المكتشفة</span><b>{n(res.found)} / {n(res.total)}</b></li>
            <li className="flex justify-between gap-2"><span>العلاقات الصحيحة</span><b>{n(res.links)} / {n(res.totalLinks)}</b></li>
            <li className="flex justify-between gap-2"><span>التلميحات المستخدمة</span><b>{n(res.hints)}</b></li>
          </ul>
          {c.links.some((l) => flags.has(linkKey(l.a, l.b))) && <details><summary className="min-h-11 cursor-pointer font-semibold">العلاقات التي أثبتّها</summary><ul className="list-disc ps-5">{c.links.filter((l) => flags.has(linkKey(l.a, l.b))).map((l) => <li key={l.a + l.b}>{l.why}</li>)}</ul></details>}
        </div>
        {secret && <div className="paper enter space-y-2 border-t-8 border-crimson p-5" data-testid="secret"><h2 className="text-2xl">الملحق السري</h2>{SECRET_EPILOGUE.map((p) => <p key={p}>{p}</p>)}</div>}
        {c.id === "c00" && res.ending === "full" && !secret && <p className="text-mist">يبقى ظرف مغلق في درجك. يُفتح لمن جمع خيوط ⊘ التسعة كلها ({n(threads)} الآن) وأغلق هذا الملف دون تلميحات.</p>}
        {c.id !== "c00" && next && res.ending !== "wrong" && (next.id !== "c00" || threads >= THREADS_NEEDED) && <button type="button" className="btn btn-red" onClick={() => go(`/case/${next.id}/file`)}>{next.id === "c00" ? "ملف بلا رقم ظهر في الأرشيف" : `القضية التالية: ${next.title}`}</button>}
        <div className="flex flex-wrap gap-3">
          {res.ending !== "full" && <button type="button" data-testid="retry" className="btn btn-red" onClick={() => { updateRun(c.id, (r) => ({ ...r, result: undefined })); setV({ who: "", motive: "", seq: "", proof: [] }); }}>أعد صياغة الحكم</button>}
          <button type="button" className="btn" onClick={() => setConfirm(true)}>إعادة القضية من البداية</button>
          <a className="btn" href="#/office">إلى المكتب</a>
        </div>
        <Modal open={confirm} onClose={() => setConfirm(false)} title="إعادة القضية؟">
          <p>يبدأ التحقيق من الصفر، وتبقى أفضل نتيجة في سجلك.</p>
          <button type="button" className="btn btn-red mt-4" onClick={() => { restartCase(c.id); setConfirm(false); go(`/case/${c.id}/file`); }}>أعد القضية</button>
        </Modal>
      </div>
    );
  }

  if (!has(flags, V.ready)) {
    const missing = V.ready.filter((r) => !flags.has(r)).length;
    return (
      <Empty>
        ملفك لا يكفي لحكم بعد: ينقصك {n(missing)} من العناصر الأساسية. راجع <a className="underline" href={`#/case/${c.id}/file`}>الأهداف</a>، وافحص الأدلة، وجرّب المختبر، أو اطلب تلميحًا.
      </Empty>
    );
  }

  const radios = (key: "who" | "motive" | "seq", legend: string, opts: string[]) => (
    <fieldset className="space-y-1">
      <legend className="mb-1 font-display text-lg">{legend}</legend>
      {shuffled(opts, c.id + key).map((o) => (
        <label key={o} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded border p-2 ${v[key] === o ? "border-crimson bg-[#b3263a18]" : "border-[#c3b89c]"}`}>
          <input type="radio" name={key} value={o} checked={v[key] === o} onChange={() => setV({ ...v, [key]: o })} className="size-5 min-h-0 shrink-0 accent-crimson" /><span>{o}</span>
        </label>
      ))}
    </fieldset>
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const gap = !v.who ? "who" : !v.motive ? "motive" : !v.seq ? "seq" : !v.proof.length ? "proof" : null;
    if (gap) {
      setErr("أكمل الأقسام الأربعة: المسؤول والدافع والتسلسل ودليل واحد على الأقل.");
      document.querySelector<HTMLInputElement>(`input[name="${gap}"]`)?.focus();
      return;
    }
    const cur = runOf(c.id);
    const result = judge(c, new Set(cur.flags), cur.hints, v);
    setState((s) => {
      const old = s.records[c.id];
      const better = !old || rank[result.ending] > rank[old.ending] || (result.ending === old.ending && result.score > old.score);
      const flagsAll = [...new Set([...(old?.flags ?? []), ...cur.flags])];
      const rec = better ? { ending: result.ending, score: result.score, stars: result.stars, hints: result.hints, flags: flagsAll } : { ...old, flags: flagsAll };
      return { ...s, records: { ...s.records, [c.id]: rec }, runs: { ...s.runs, [c.id]: { ...cur, result } } };
    });
    beep(result.ending === "full" ? 880 : 240);
    window.scrollTo(0, 0);
  };
  return (
    <form onSubmit={submit} className="folder paper max-w-2xl space-y-5 p-5" noValidate>
      <span className="tab">مذكرة الاستنتاج</span>
      {radios("who", V.whoLabel, V.who)}
      {radios("motive", "ما الدافع؟", V.motive)}
      {radios("seq", "كيف جرت الأحداث؟", V.seq)}
      <fieldset>
        <legend className="mb-1 font-display text-lg">الأدلة التي تستند إليها (حتى {n(V.max)})</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {c.evidence.filter((e) => flags.has(e.id)).map((e) => {
            const on = v.proof.includes(e.id);
            return (
              <label key={e.id} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded border p-2 ${on ? "border-crimson bg-[#b3263a18]" : "border-[#c3b89c]"} ${!on && v.proof.length >= V.max ? "opacity-50" : ""}`}>
                <input type="checkbox" name="proof" value={e.id} checked={on} disabled={!on && v.proof.length >= V.max} onChange={() => setV({ ...v, proof: on ? v.proof.filter((x) => x !== e.id) : [...v.proof, e.id] })} className="size-5 min-h-0 shrink-0 accent-crimson" /><span>{e.name}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <p role="alert" className="font-semibold text-[#8a1c2c]">{err}</p>
      <button type="submit" data-testid="submit-verdict" className="btn btn-red">قدّم الحكم</button>
    </form>
  );
}
