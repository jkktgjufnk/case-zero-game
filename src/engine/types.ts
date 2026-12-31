// كل معرّف داخل القضية «علم» (flag): دليل، حقيقة، لغز… والشرط Req قائمة أعلام يجب أن تتحقق كلها.
export type Req = string[];

export type PropKind =
  | "window" | "door" | "desk" | "lamp" | "stand" | "shelf" | "safe" | "bed" | "paper" | "phone" | "frame"
  | "clock" | "chair" | "plant" | "rug" | "cabinet" | "car" | "box" | "stairs" | "piano" | "counter" | "screen"
  | "cup" | "bag" | "wall" | "tree" | "tower" | "table";
/** [النوع، س، ص، عرض، ارتفاع] على لوحة 100×62 */
export type Prop = [PropKind, number, number, number, number];

export interface Spot {
  id: string;
  name: string;
  x: number; // نسبة مئوية
  y: number;
  text: string;
  give?: string[];
  need?: Req;
  locked?: string;
  more?: { label: string; text: string; give?: string[] };
}
export interface Scene { id: string; name: string; desc: string; need?: Req; art: Prop[]; spots: Spot[] }

export interface Evidence {
  id: string;
  name: string;
  cat: "مادي" | "وثيقة" | "رقمي" | "إفادة" | "صورة";
  desc: string;
  source: string;
  exam?: { label: string; text: string; give?: string[] };
  optional?: boolean;
  inconclusive?: boolean;
  thread?: boolean; // خيط القضية الكبرى
}

export interface Claim { t: string; need?: Req; ok?: Req; no?: Req }
export interface Topic { id: string; q: string; a: string; need?: Req; give?: string[] }
export interface Person {
  id: string;
  name: string;
  role: string;
  relation: string;
  motive: string;
  motiveNeed?: Req;
  claims: Claim[];
  topics: Topic[];
  /** ردود المواجهة بالأدلة: [الرد، الأعلام المكتسبة] */
  react: Record<string, [string, string[]?]>;
  deflect: string;
  noTalk?: boolean;
}

export interface Link { a: string; b: string; kind: "دعم" | "تناقض"; why: string; give?: string[] }

export interface Timeline { need?: Req; intro: string; events: { id: string; time: string; text: string }[]; reveal: string }

interface PuzzleBase { id: string; title: string; intro: string; need?: Req; give?: string[]; doc?: string[]; ok: string; no: string }
export type Puzzle =
  | (PuzzleBase & { kind: "pick"; options: string[] }) // الإجابة الصحيحة أولًا وتُخلط عند العرض
  | (PuzzleBase & { kind: "diff"; left: { title: string; lines: string[] }; right: { title: string; lines: string[] }; answer: number[] })
  | (PuzzleBase & { kind: "order"; items: string[] }) // بالترتيب الصحيح
  | (PuzzleBase & { kind: "code"; answer: string })
  | (PuzzleBase & { kind: "match"; pairs: [string, string][] })
  | (PuzzleBase & { kind: "sync"; answer: number; anchor: string; reference: [string, string][]; skewed: [string, string][] });

export interface Tracker {
  title: string;
  note: string;
  need?: Req;
  places: { id: string; name: string; x: number; y: number }[];
  frames: { time: string; marks: { who: string; at: string; src: string; need?: Req }[] }[];
}

export interface Verdict {
  ready: Req;
  whoLabel: string;
  who: string[]; // الأول صحيح
  motive: string[];
  seq: string[];
  proof: { label: string; any: string[] }[];
  max: number;
  full: string;
  partial: string;
  wrong: string;
}

export interface CaseDef {
  id: string;
  num: string;
  title: string;
  blurb: string;
  level: 1 | 2 | 3 | 4 | 5;
  minutes: number;
  hue: string;
  mechanic: string;
  place: string;
  when: string;
  intro: string[];
  objectives: { t: string; done: Req }[];
  scenes: Scene[];
  evidence: Evidence[];
  people: Person[];
  links: Link[];
  near?: [string, string, string][];
  timeline: Timeline;
  puzzles: Puzzle[];
  tracker?: Tracker;
  hints: { until: Req; h: [string, string, string] }[];
  verdict: Verdict;
}
