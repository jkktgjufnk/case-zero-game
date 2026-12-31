// الحالة والحفظ التلقائي في localStorage مع ترقيم إصدار وترحيل.
import { useSyncExternalStore } from "react";
import { CASES } from "../data";
import type { Ending, Result } from "./logic";
import { RANKS, linkKey } from "./logic";

export const SAVE_KEY = "case-zero-save";
export const SAVE_VERSION = 2;

export interface Note { id: string; tag: string; text: string; ref?: string }
export interface CaseRun {
  flags: string[];
  seen: string[]; // أدلة فتحها اللاعب
  notes: Note[];
  order: string[];
  hints: number;
  hintLevels: Record<number, number>;
  result?: Result;
  log: string[]; // ما قيل في الاستجوابات
  found: Record<string, number>; // وقت اكتشاف كل دليل
}
export interface CaseRecord { ending: Ending; score: number; stars: number; hints: number; flags: string[] }
export interface Settings { sound: boolean; motion: boolean; textScale: number; challenge: boolean }
export interface Save {
  v: number;
  name: string;
  settings: Settings;
  runs: Record<string, CaseRun>;
  records: Record<string, CaseRecord>;
  last?: { caseId: string; tab: string };
}

const fresh = (): Save => ({
  v: SAVE_VERSION,
  name: "",
  settings: { sound: false, motion: true, textScale: 100, challenge: false },
  runs: {},
  records: {},
});
export const emptyRun = (): CaseRun => ({ flags: [], seen: [], notes: [], order: [], hints: 0, hintLevels: {}, log: [], found: {} });

const isObj = (x: unknown): x is Record<string, any> => !!x && typeof x === "object" && !Array.isArray(x);
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);

/** ترحيل وتنظيف أي نسخة محفوظة أو مستوردة. تعيد null إن لم تكن نسخة صالحة. */
export function migrate(raw: unknown): Save | null {
  if (!isObj(raw) || typeof raw.v !== "number" || raw.v > SAVE_VERSION || !isObj(raw.runs)) return null;
  const base = fresh();
  const s: Settings = { ...base.settings };
  if (isObj(raw.settings)) {
    for (const k of ["sound", "motion", "challenge"] as const) if (typeof raw.settings[k] === "boolean") s[k] = raw.settings[k];
    const t = Number(raw.settings.textScale);
    if (t >= 87 && t <= 130) s.textScale = t;
  }
  const runs: Save["runs"] = {};
  const records: Save["records"] = {};
  for (const c of CASES) {
    const r = raw.runs[c.id];
    if (isObj(r)) {
      runs[c.id] = {
        flags: strings(r.flags),
        seen: strings(r.seen),
        order: strings(r.order),
        log: strings(r.log),
        found: isObj(r.found) ? Object.fromEntries(Object.entries(r.found).filter((e): e is [string, number] => typeof e[1] === "number")) : {},
        notes: Array.isArray(r.notes)
          ? r.notes.filter((n: any) => isObj(n) && typeof n.id === "string" && typeof n.text === "string" && typeof n.tag === "string")
          : [],
        hints: Number(r.hints) || 0,
        hintLevels: isObj(r.hintLevels) ? (r.hintLevels as Record<number, number>) : {},
        result: isObj(r.result) && Array.isArray(r.result.groups) ? (r.result as Result) : undefined,
      };
    }
    const rec = isObj(raw.records) ? raw.records[c.id] : null; // v1 لم يكن فيها records
    if (isObj(rec) && ["full", "partial", "wrong"].includes(rec.ending)) {
      records[c.id] = {
        ending: rec.ending as Ending,
        score: Number(rec.score) || 0,
        stars: Number(rec.stars) || 0,
        hints: Number(rec.hints) || 0,
        flags: strings(rec.flags),
      };
    }
  }
  const last = isObj(raw.last) && CASES.some((c) => c.id === raw.last!.caseId) && typeof raw.last.tab === "string"
    ? { caseId: String(raw.last.caseId), tab: String(raw.last.tab) }
    : undefined;
  return { v: SAVE_VERSION, name: typeof raw.name === "string" ? raw.name.slice(0, 30) : "", settings: s, runs, records, last };
}

function load(): Save {
  try {
    const txt = localStorage.getItem(SAVE_KEY);
    if (txt) return migrate(JSON.parse(txt)) ?? fresh();
  } catch { /* تخزين تالف أو محجوب: نبدأ من جديد */ }
  return fresh();
}

let state: Save = load();
export let storageOk = true;
const listeners = new Set<() => void>();

export function setState(fn: (s: Save) => Save) {
  state = fn(state);
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    storageOk = true;
  } catch {
    storageOk = false;
  }
  listeners.forEach((l) => l());
}
export const getState = () => state;
export const useSave = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), getState);

export const updateRun = (caseId: string, fn: (r: CaseRun) => CaseRun) =>
  setState((s) => ({ ...s, runs: { ...s.runs, [caseId]: fn(s.runs[caseId] ?? emptyRun()) } }));

export const resetAll = () => setState((s) => ({ ...fresh(), settings: s.settings }));
export const restartCase = (id: string) => updateRun(id, (r) => ({ ...emptyRun(), notes: r.notes }));
export const replaceSave = (s: Save) => setState(() => s);

/* ——— مشتقات التقدم ——— */
export const solved = (s: Save, id: string) => !!s.records[id] && s.records[id].ending !== "wrong";
export const allFlags = (s: Save, id: string) => new Set([...(s.records[id]?.flags ?? []), ...(s.runs[id]?.flags ?? [])]);
export const threadCount = (s: Save) =>
  CASES.filter((c) => c.id !== "c00" && c.evidence.some((e) => e.thread && allFlags(s, c.id).has(e.id))).length;
export const THREADS_NEEDED = 7;
export function isUnlocked(s: Save, id: string): boolean {
  const i = CASES.findIndex((c) => c.id === id);
  if (i <= 0) return i === 0;
  if (id === "c00") return CASES.slice(0, -1).every((c) => solved(s, c.id)) && threadCount(s) >= THREADS_NEEDED;
  return solved(s, CASES[i - 1].id);
}

export function progressOf(s: Save, id: string): number {
  const c = CASES.find((x) => x.id === id)!;
  const run = s.runs[id];
  if (!run || !run.flags.length) return solved(s, id) ? 100 : 0;
  if (run.result && run.result.ending !== "wrong") return 100;
  const f = new Set(run.flags);
  const items = [...c.evidence.map((e) => e.id), ...c.puzzles.map((p) => p.id), ...c.links.map((l) => linkKey(l.a, l.b)), "T"];
  return Math.min(99, Math.round((items.filter((i) => f.has(i)).length / items.length) * 100));
}

export function stats(s: Save) {
  let evidence = 0, links = 0, puzzles = 0, hints = 0, completed = 0, reacts = 0, allFound = 0;
  for (const c of CASES) {
    const f = allFlags(s, c.id);
    const n = c.evidence.filter((e) => f.has(e.id)).length;
    evidence += n;
    if (n === c.evidence.length) allFound++;
    links += c.links.filter((l) => f.has(linkKey(l.a, l.b))).length;
    puzzles += c.puzzles.filter((p) => f.has(p.id)).length;
    reacts += [...f].filter((x) => x.startsWith("R:")).length;
    hints += Math.max(s.runs[c.id]?.hints ?? 0, s.records[c.id]?.hints ?? 0);
    if (solved(s, c.id)) completed++;
  }
  const recs = Object.values(s.records);
  const full = recs.filter((r) => r.ending === "full").length;
  const threads = threadCount(s);
  const achievements = [
    { id: "first", name: "أول ملف مغلق", desc: "أغلق قضية واحدة", got: completed >= 1 },
    { id: "hawk", name: "عين الصقر", desc: "اعثر على كل أدلة قضية", got: allFound >= 1 },
    { id: "nomiss", name: "لا يفوتك دليل", desc: "كل الأدلة في 4 قضايا", got: allFound >= 4 },
    { id: "talk", name: "استجواب ناجح", desc: "واجه الشخصيات بأدلة مؤثرة 8 مرات", got: reacts >= 8 },
    { id: "clean", name: "بلا تلميحات", desc: "نهاية كاملة دون أي تلميح", got: recs.some((r) => r.ending === "full" && r.hints === 0) },
    { id: "lab", name: "يد المختبر", desc: "حل 10 ألغاز", got: puzzles >= 10 },
    { id: "thread", name: "ممسك الخيط", desc: `اجمع ${THREADS_NEEDED} خيوط مشتركة`, got: threads >= THREADS_NEEDED },
    { id: "zero", name: "ما قبل الواحد", desc: "أغلق القضية صفر", got: solved(s, "c00") },
  ];
  const xp = evidence * 10 + links * 15 + puzzles * 25 + recs.reduce((a, r) => a + (r.ending === "full" ? 200 : r.ending === "partial" ? 100 : 0), 0)
    + achievements.filter((a) => a.got).length * 50;
  let ri = 0;
  RANKS.forEach((r, i) => { if (xp >= r.at) ri = i; });
  return { evidence, links, puzzles, hints, completed, full, threads, achievements, xp, rank: RANKS[ri].name, next: RANKS[ri + 1] };
}
