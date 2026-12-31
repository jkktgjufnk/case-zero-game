/* فاحص قابلية الحل: يلعب كل قضية آليًا بتنفيذ كل الأفعال المتاحة حتى الثبات، ثم يتحقق من المنطق والمراجع. */
import { CASES } from "../src/data";
import { has, linkKey, judge } from "../src/engine/logic";
import type { CaseDef } from "../src/engine/types";

let errors = 0;
const fail = (c: CaseDef, m: string) => { errors++; console.log(`✗ ${c.id}: ${m}`); };

for (const c of CASES) {
  const f = new Set<string>();
  const add = (x?: string[]) => x?.forEach((v) => f.add(v));
  let size = -1;
  while (size !== f.size) {
    size = f.size;
    for (const s of c.scenes) if (has(f, s.need)) for (const sp of s.spots) if (has(f, sp.need)) {
      f.add("s:" + sp.id); add(sp.give); add(sp.more?.give);
    }
    for (const e of c.evidence) if (f.has(e.id) && e.exam) { f.add("x:" + e.id); add(e.exam.give); }
    for (const p of c.people) {
      for (const t of p.topics) if (has(f, t.need)) { f.add(`q:${p.id}.${t.id}`); add(t.give); }
      for (const [k, v] of Object.entries(p.react)) {
        const id = k.startsWith("x_") ? k.slice(2) : k;
        if (f.has(id) && (!k.startsWith("x_") || f.has("x:" + id))) add(v[1]);
      }
    }
    for (const z of c.puzzles) if (has(f, z.need)) { f.add(z.id); add(z.give); }
    if (has(f, c.timeline.need)) f.add("T");
    for (const l of c.links) if ([l.a, l.b].every((n) => c.people.some((p) => p.id === n) || f.has(n))) { f.add(linkKey(l.a, l.b)); add(l.give); }
  }
  const ev = new Set(c.evidence.map((e) => e.id));
  const nodes = new Set([...ev, ...c.people.map((p) => p.id)]);
  for (const e of c.evidence) {
    if (!f.has(e.id)) fail(c, `دليل لا يمكن الوصول إليه: ${e.id}`);
  }
  if (ev.size !== c.evidence.length) fail(c, "معرف دليل مكرر");
  for (const l of c.links) for (const n of [l.a, l.b]) if (!nodes.has(n)) fail(c, `رابط إلى عنصر مجهول ${n}`);
  for (const [a, b] of c.near ?? []) for (const n of [a, b]) if (!nodes.has(n)) fail(c, `near مجهول ${n}`);
  for (const p of c.people) for (const k of Object.keys(p.react)) if (!ev.has(k.replace(/^x_/, ""))) fail(c, `رد على دليل مجهول ${p.id}.${k}`);
  const reqs: [string, string[] | undefined][] = [
    ["verdict.ready", c.verdict.ready], ["timeline", c.timeline.need], ["tracker", c.tracker?.need],
    ...c.hints.map((h, i): [string, string[]] => ["hint" + i, h.until]),
    ...c.objectives.map((o, i): [string, string[]] => ["objective" + i, o.done]),
    ...c.people.flatMap((p) => [
      ["motive " + p.id, p.motiveNeed] as [string, string[] | undefined],
      ...p.claims.flatMap((cl): [string, string[] | undefined][] => [["claim " + p.id, cl.need], ["ok " + p.id, cl.ok], ["no " + p.id, cl.no]]),
    ]),
    ...(c.tracker?.frames.flatMap((fr) => fr.marks.map((m): [string, string[] | undefined] => ["mark", m.need])) ?? []),
  ];
  for (const [n, r] of reqs) for (const x of r ?? []) if (!f.has(x)) fail(c, `${n} يتطلب علمًا غير قابل للتحقق: ${x}`);
  for (const g of c.verdict.proof) for (const id of g.any) if (!ev.has(id)) fail(c, `دليل إثبات مجهول ${id}`);
  for (const m of c.tracker?.frames.flatMap((x) => x.marks) ?? []) if (!c.tracker!.places.some((p) => p.id === m.at)) fail(c, `مكان مجهول ${m.at}`);
  if (c.id !== "c00" && !c.evidence.some((e) => e.thread)) fail(c, "لا يوجد خيط مشترك");
  // العدالة: لا يُسمح بالحكم قبل امتلاك دليل من كل مجموعة إثبات
  for (const g of c.verdict.proof) if (!g.any.some((id) => c.verdict.ready.includes(id) || c.verdict.ready.includes("x:" + id))) fail(c, `يمكن الحكم قبل الحصول على دليل «${g.label}»`);
  const proof = [...new Set(c.verdict.proof.map((g) => g.any[0]))];
  const good = { who: c.verdict.who[0], motive: c.verdict.motive[0], seq: c.verdict.seq[0], proof };
  if (proof.length > c.verdict.max) fail(c, "الإثبات أكبر من الحد");
  const full = judge(c, f, 0, good);
  if (full.ending !== "full" || full.score !== 100) fail(c, `النهاية الكاملة: ${full.ending} ${full.score}`);
  if (judge(c, f, 0, { ...good, proof: [] }).ending !== "partial") fail(c, "الجزئية لا تعمل");
  if (judge(c, f, 0, { ...good, who: c.verdict.who[1] }).ending !== "wrong") fail(c, "الخاطئة لا تعمل");
  console.log(`✓ ${c.id} «${c.title}»: أدلة ${c.evidence.length}، أشخاص ${c.people.length}، روابط ${c.links.length}، ألغاز ${c.puzzles.length}، أحداث ${c.timeline.events.length}`);
}
console.log(errors ? `\n${errors} أخطاء` : "\nكل القضايا قابلة للحل ومتسقة المراجع.");
process.exit(errors ? 1 : 0);
