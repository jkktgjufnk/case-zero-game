// أفعال اللاعب: تضيف الأعلام وتحفظ فورًا وتُشعر بما استُجد.
import type { CaseDef } from "./types";
import { emptyRun, getState, updateRun } from "./store";
import { beep, toast } from "../ui/common";

export const runOf = (id: string) => getState().runs[id] ?? emptyRun();

export function grant(c: CaseDef, flags: (string | undefined)[] | undefined) {
  if (!flags) return;
  const have = new Set(runOf(c.id).flags);
  const fresh = flags.filter((f): f is string => !!f && !have.has(f));
  if (!fresh.length) return;
  const times = Object.fromEntries(fresh.filter((f) => c.evidence.some((e) => e.id === f)).map((f) => [f, Date.now()]));
  updateRun(c.id, (r) => ({ ...r, flags: [...r.flags, ...fresh], found: { ...r.found, ...times } }));
  for (const f of fresh) {
    const e = c.evidence.find((x) => x.id === f);
    if (e) { toast(`دليل جديد: ${e.name}`); beep(660); }
  }
}
