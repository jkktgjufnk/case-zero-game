import { useEffect, useRef, useState } from "react";
import { caseById } from "../../data";
import { has } from "../../engine/logic";
import { emptyRun, isUnlocked, setState, updateRun, useSave } from "../../engine/store";
import { Empty, Modal, n } from "../../ui/common";
import { EvidenceTab, FileTab, PeopleTab, SceneTab, TalkTab } from "./Explore";
import { BoardTab, LabTab, MapTab, NotesTab, TimelineTab, VerdictTab } from "./Tools";

const TABS = { file: "الملف", scene: "المسرح", evidence: "الأدلة", people: "الأشخاص", talk: "الاستجواب", board: "لوحة الربط", timeline: "الخط الزمني", map: "التحركات", lab: "المختبر", notes: "الدفتر", verdict: "الحكم" };
const VIEWS = { file: FileTab, scene: SceneTab, evidence: EvidenceTab, people: PeopleTab, talk: TalkTab, board: BoardTab, timeline: TimelineTab, map: MapTab, lab: LabTab, notes: NotesTab, verdict: VerdictTab };
type Tab = keyof typeof TABS;

export function CaseScreen({ id, tab: rawTab, param }: { id: string; tab?: string; param?: string }) {
  const save = useSave();
  const c = caseById(id);
  const unlocked = !!c && isUnlocked(save, id);
  const tab: Tab = rawTab && rawTab in TABS && (rawTab !== "map" || c?.tracker) ? (rawTab as Tab) : "file";
  const [hintOpen, setHint] = useState(false);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!unlocked) return;
    setState((s) => (s.last?.caseId === id && s.last.tab === tab ? s : { ...s, last: { caseId: id, tab } }));
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [id, tab, unlocked]);

  if (!c) return <Empty>لا يوجد ملف بهذا الرقم. <a className="underline" href="#/archive">عد إلى الأرشيف</a></Empty>;
  if (!unlocked) return <Empty>هذا الملف مقفل. أغلق القضية السابقة أولًا. <a className="underline" href="#/archive">عد إلى الأرشيف</a></Empty>;

  const run = save.runs[id] ?? emptyRun();
  const flags = new Set(run.flags);
  const View = VIEWS[tab];
  const hi = c.hints.findIndex((h) => !has(flags, h.until));
  const level = run.hintLevels[hi] ?? 0;
  const reveal = () => updateRun(id, (r) => ({ ...r, hints: r.hints + 1, hintLevels: { ...r.hintLevels, [hi]: level + 1 } }));
  const unseen = c.evidence.filter((e) => flags.has(e.id) && !run.seen.includes(e.id)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl">القضية {c.num}: {c.title}</h1>
        <button type="button" data-testid="hint" className="btn btn-sm" onClick={() => setHint(true)}>تلميح</button>
      </div>
      <nav ref={nav} aria-label="أقسام القضية" className="flex gap-1 overflow-x-auto border-b border-line">
        {(Object.keys(TABS) as Tab[]).filter((t) => t !== "map" || c.tracker).map((t) => (
          <a key={t} href={`#/case/${id}/${t}`} aria-current={t === tab ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center gap-1 rounded-t px-3 font-semibold ${t === tab ? "bg-paper text-ink" : "text-mist hover:bg-panel"}`}>
            {TABS[t]}{t === "evidence" && unseen > 0 && <span className="rounded-full bg-crimson px-1.5 text-xs text-white" aria-label={`${unseen} جديدة`}>{n(unseen)}</span>}
          </a>
        ))}
      </nav>
      <View key={id} c={c} run={run} flags={flags} param={param} />
      <Modal open={hintOpen} onClose={() => setHint(false)} title="تلميح">
        {save.settings.challenge ? <p>وضع التحدي مفعّل: لا تلميحات. يمكنك إيقافه من الإعدادات.</p>
          : hi < 0 ? <p>لديك المفاتيح الأساسية. اربط الأدلة، رتّب الخط الزمني، ثم قدّم حكمك.</p>
          : (
            <div className="space-y-3">
              {c.hints[hi].h.slice(0, level).map((h, i) => <p key={h} className="border-s-4 border-crimson ps-3"><b>{["خفيف", "أوضح", "مباشر"][i]}:</b> {h}</p>)}
              {level < 3 ? <button type="button" data-testid="reveal-hint" className="btn btn-red" onClick={reveal}>{["أعطني تلميحًا خفيفًا", "توجيهًا أوضح", "مساعدة مباشرة"][level]}</button> : <p className="muted">هذا أقصى ما يمكن قوله.</p>}
              <p className="muted text-sm">استخدمت {n(run.hints)} في هذه القضية.</p>
            </div>
          )}
      </Modal>
    </div>
  );
}
