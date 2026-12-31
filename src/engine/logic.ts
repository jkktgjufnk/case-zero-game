// منطق اللعبة النقي (بلا واجهة) — يُستخدم أيضًا في فاحص قابلية الحل.
import type { CaseDef } from "./types";

export const has = (flags: Set<string>, req?: string[]) => !req || req.every((r) => flags.has(r));

export const linkKey = (a: string, b: string) => "L:" + [a, b].sort().join("|");

/** خلط ثابت حسب البذرة حتى لا يتغير ترتيب الخيارات بين الزيارات */
export function shuffled<T>(arr: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1540483477) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length > 1 && out.every((v, i) => v === arr[i])) out.push(out.shift()!);
  return out;
}

export type Ending = "full" | "partial" | "wrong";
export interface VerdictInput { who: string; motive: string; seq: string; proof: string[] }
export interface Result {
  ending: Ending;
  score: number;
  stars: number;
  who: boolean;
  motive: boolean;
  seq: boolean;
  groups: { label: string; ok: boolean }[];
  found: number;
  total: number;
  links: number;
  totalLinks: number;
  puzzles: number;
  hints: number;
}

export function judge(c: CaseDef, flags: Set<string>, hints: number, v: VerdictInput): Result {
  const who = v.who === c.verdict.who[0];
  const motive = v.motive === c.verdict.motive[0];
  const seq = v.seq === c.verdict.seq[0];
  const groups = c.verdict.proof.map((g) => ({ label: g.label, ok: g.any.some((id) => v.proof.includes(id)) }));
  const allProof = groups.every((g) => g.ok);
  const ending: Ending = !who ? "wrong" : motive && seq && allProof ? "full" : "partial";
  const found = c.evidence.filter((e) => flags.has(e.id)).length;
  const links = c.links.filter((l) => flags.has(linkKey(l.a, l.b))).length;
  const puzzles = c.puzzles.filter((p) => flags.has(p.id)).length;
  const verdictPts =
    (who ? 15 : 0) + (motive ? 8 : 0) + (seq ? 8 : 0) + Math.round((groups.filter((g) => g.ok).length / groups.length) * 14);
  const raw =
    (found / c.evidence.length) * 25 +
    (links / Math.max(1, c.links.length)) * 20 +
    (c.puzzles.length ? puzzles / c.puzzles.length : 1) * 10 +
    verdictPts -
    Math.min(15, hints * 2);
  const score = Math.max(0, Math.min(100, Math.round(raw)));
  const stars = ending === "full" ? (score >= 85 ? 3 : 2) : ending === "partial" ? 1 : 0;
  return {
    ending, score, stars, who, motive, seq, groups, found, total: c.evidence.length,
    links, totalLinks: c.links.length, puzzles, hints,
  };
}

export const RANKS = [
  { at: 0, name: "متدرب" },
  { at: 300, name: "مساعد محقق" },
  { at: 900, name: "محقق" },
  { at: 2200, name: "محقق خبير" },
  { at: 3800, name: "محقق أسطوري" },
];
