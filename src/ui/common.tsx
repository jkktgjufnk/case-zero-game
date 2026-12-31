import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Prop } from "../engine/types";
import { getState } from "../engine/store";

export const nf = new Intl.NumberFormat("ar");
export const n = (x: number) => nf.format(x);

/* ——— التوجيه بالوسم (#) ——— */
export const useRoute = () => {
  const read = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [r, setR] = useState(read);
  useEffect(() => {
    const on = () => setR(read());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return r;
};
export const go = (path: string) => { location.hash = path; };

/* ——— إشعارات وصوت ——— */
let push: (m: string) => void = () => {};
let actx: AudioContext | null = null;
export function beep(freq = 520) {
  if (!getState().settings.sound) return;
  try {
    actx ??= new AudioContext();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.07, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.25);
    o.connect(g).connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + 0.26);
  } catch { /* الصوت اختياري */ }
}
export const toast = (m: string) => push(m);

export function Toasts() {
  const [list, setList] = useState<{ id: number; m: string }[]>([]);
  useEffect(() => {
    let k = 0;
    push = (m) => {
      const id = ++k;
      setList((l) => [...l.slice(-2), { id, m }]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 3500);
    };
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-20 z-50 flex flex-col items-center gap-2 md:bottom-6">
      {list.map((t) => (
        <div key={t.id} className="enter paper border-s-4 border-crimson px-4 py-2 text-sm font-semibold">{t.m}</div>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}>
      {open && (
        <div className="paper p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h2 className="min-w-0 text-xl">{title}</h2>
            <button type="button" className="btn btn-sm shrink-0" onClick={onClose}>إغلاق</button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${value}%` }} />
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-lg border border-dashed border-line p-6 text-center text-mist">{children}</p>
);

export function Avatar({ name, seed, size = 56 }: { name: string; seed: number; size?: number }) {
  const hues = ["#7a3b46", "#3d5a80", "#4f6b3a", "#6d5a8a", "#8a6a3a", "#2f6f62"];
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" className="shrink-0 rounded">
      <rect width="60" height="60" fill={hues[seed % hues.length]} />
      <circle cx="30" cy={22 + (seed % 3)} r={11 + (seed % 2)} fill="#0e1626" />
      <path d={`M8 60c1-18 11-24 22-24s21 6 22 24z`} fill="#0e1626" />
      {seed % 2 === 0 && <path d="M15 17h30l-5-9H20z" fill="#0a0d14" />}
      <text x="30" y="54" textAnchor="middle" fill="#e9e2d0" fontSize="13" fontFamily="Messiri, Tahoma">{name.replace(/^(د\. |أم )/, "")[0]}</text>
    </svg>
  );
}

/* ——— مشاهد SVG ——— */
function Shape({ p: [k, x, y, w, h], hue }: { p: Prop; hue: string }) {
  const dark = "#0b1019", wood = "#2b2430", edge = "#8792aa";
  const R = (a: number, b: number, c: number, d: number, fill: string, rx = 0.6) => <rect x={a} y={b} width={c} height={d} fill={fill} rx={rx} />;
  switch (k) {
    case "wall": return <>{R(x, y, w, h, hue, 0)}<rect x={x} y={y} width={w} height={h} fill="#000" opacity=".55" /><path d={`M0 ${h}H100`} stroke={edge} strokeWidth=".3" /></>;
    case "window": return <>{R(x, y, w, h, "#1c2c4d")}<path d={`M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}`} stroke={dark} strokeWidth="1" />{[0.2, 0.45, 0.7, 0.85].map((i) => <path key={i} d={`M${x + w * i} ${y + 2}l-1 ${h * 0.4}`} stroke="#8fb0e0" strokeWidth=".25" opacity=".6" />)}</>;
    case "door": return <>{R(x, y, w, h, wood)}{R(x + w * 0.15, y + h * 0.08, w * 0.7, h * 0.35, dark)}<circle cx={x + w * 0.82} cy={y + h * 0.55} r="1" fill="#c2a05a" /></>;
    case "desk": case "table": return <>{R(x, y, w, 3.5, "#4a3833")}{R(x + 2, y + 3, 2.5, h - 3, wood)}{R(x + w - 4.5, y + 3, 2.5, h - 3, wood)}{k === "desk" && R(x + w * 0.6, y + 3.5, w * 0.3, h * 0.55, wood)}</>;
    case "counter": return <>{R(x, y, w, 3, "#4a3833")}{R(x + 1, y + 3, w - 2, h - 3, wood)}<path d={`M${x + w / 3} ${y + 3}v${h - 3}M${x + (2 * w) / 3} ${y + 3}v${h - 3}`} stroke={dark} strokeWidth=".5" /></>;
    case "lamp": return <><path d={`M${x + w / 2} ${y}L${x - w} ${y + h * 1.4}H${x + w * 2}z`} fill="#f1c878" opacity=".13" /><path d={`M${x} ${y + h * 0.45}L${x + w * 0.25} ${y}H${x + w * 0.75}L${x + w} ${y + h * 0.45}z`} fill="#c2a05a" />{R(x + w * 0.45, y + h * 0.45, w * 0.1, h * 0.5, "#c2a05a")}{R(x + w * 0.2, y + h * 0.9, w * 0.6, h * 0.1, "#c2a05a")}</>;
    case "stand": return <>{R(x + w * 0.45, y, w * 0.1, h, wood)}<path d={`M${x + w * 0.2} ${y + h * 0.15}h${w * 0.6}l${w * 0.2} ${h * 0.65}H${x}z`} fill="#1a1f2e" stroke={edge} strokeWidth=".3" />{R(x + w * 0.1, y + h - 1.5, w * 0.8, 1.5, wood)}</>;
    case "shelf": return <>{R(x, y, w, h, wood)}{[0, 1, 2].map((r) => <g key={r}>{R(x + 1, y + 1 + (r * h) / 3, w - 2, h / 3 - 2, dark)}{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={x + 2 + (i * (w - 4)) / 5} y={y + 2 + (r * h) / 3 + ((i + r) % 3)} width={(w - 4) / 7} height={h / 3 - 4 - ((i + r) % 3)} fill={["#6b3a42", "#3d5a80", "#8a7650"][(i + r) % 3]} />)}</g>)}</>;
    case "cabinet": return <>{R(x, y, w, h, "#2c3348")}{[1, 2, 3].map((i) => <g key={i}><path d={`M${x} ${y + (h * i) / 4}h${w}`} stroke={dark} strokeWidth=".6" />{R(x + w / 2 - 1.5, y + (h * i) / 4 - h / 8, 3, 1, "#c2a05a")}</g>)}</>;
    case "safe": return <>{R(x, y, w, h, "#3a4257")}{R(x + 2, y + 2, w - 4, h - 4, "#2a3042")}<circle cx={x + w / 2} cy={y + h / 2} r={w / 6} fill="none" stroke="#c2a05a" strokeWidth="1" /><path d={`M${x + w / 2} ${y + h / 2 - w / 6}v${w / 3}`} stroke="#c2a05a" strokeWidth=".6" /></>;
    case "bed": return <>{R(x, y + h * 0.4, w, h * 0.4, "#39445f")}{R(x, y, w * 0.08, h, wood)}{R(x + w * 0.1, y + h * 0.25, w * 0.25, h * 0.2, "#c9c4b6", 1.5)}{R(x + w - 2, y + h * 0.4, 2, h * 0.6, wood)}</>;
    case "paper": return <>{R(x, y, w, h, "#e9e2d0", 0.2)}<path d={`M${x + 1} ${y + h * 0.3}h${w - 2}M${x + 1} ${y + h * 0.6}h${w - 3}`} stroke="#5a5244" strokeWidth=".3" /></>;
    case "phone": return R(x, y, w, h, "#05070b", 1);
    case "frame": return <>{R(x, y, w, h, "#8a7650")}{R(x + 1, y + 1, w - 2, h - 2, "#41506e")}<path d={`M${x + 1} ${y + h - 1}l${w * 0.3}-${h * 0.5} ${w * 0.2} ${h * 0.25} ${w * 0.2}-${h * 0.3} ${w * 0.25} ${h * 0.55}z`} fill={dark} /></>;
    case "clock": return <><circle cx={x + w / 2} cy={y + h / 2} r={w / 2} fill="#e9e2d0" /><path d={`M${x + w / 2} ${y + 2}v${h / 2 - 2}l${w / 4} 1`} stroke={dark} strokeWidth=".6" fill="none" /></>;
    case "chair": return <>{R(x, y, w * 0.2, h, "#4a3833")}{R(x, y + h * 0.5, w, h * 0.12, "#4a3833")}{R(x + w * 0.85, y + h * 0.6, w * 0.15, h * 0.4, "#4a3833")}</>;
    case "plant": return <>{[-1, 0, 1].map((i) => <ellipse key={i} cx={x + w / 2 + i * w * 0.3} cy={y + h * 0.35 + Math.abs(i) * 2} rx={w * 0.2} ry={h * 0.3} fill="#3f6a48" />)}{R(x + w * 0.2, y + h * 0.6, w * 0.6, h * 0.4, "#7a4a34")}</>;
    case "tree": return <>{R(x + w * 0.4, y + h * 0.4, w * 0.2, h * 0.6, wood)}<circle cx={x + w / 2} cy={y + h * 0.3} r={w * 0.55} fill="#1f3a34" /></>;
    case "rug": return R(x, y, w, h, "#4a2630", 2);
    case "car": return <>{R(x, y, w, h, "#202c47", 8)}{[0, 1, 2, 3, 4].map((i) => <g key={i}>{R(x + 6 + i * (w / 5), y + 5, w / 7, h * 0.35, "#0b1424", 2)}</g>)}<circle cx={x + 16} cy={y + h + 3} r="4" fill={dark} stroke={edge} /><circle cx={x + w - 16} cy={y + h + 3} r="4" fill={dark} stroke={edge} /></>;
    case "box": return <>{R(x, y, w, h, "#6a5438")}<path d={`M${x} ${y + h * 0.25}h${w}`} stroke={dark} strokeWidth=".5" />{R(x + w * 0.4, y, w * 0.2, h * 0.25, "#c2a05a", 0)}</>;
    case "stairs": return <>{[0, 1, 2, 3, 4, 5].map((i) => <g key={i}>{R(x + (i * w) / 6, y + h - ((i + 1) * h) / 6, w / 6, ((i + 1) * h) / 6, i % 2 ? "#30384e" : "#283045", 0)}</g>)}</>;
    case "piano": return <>{R(x, y, w, h * 0.7, dark)}{R(x, y + h * 0.4, w, h * 0.12, "#e9e2d0", 0)}{R(x + 1, y + h * 0.7, 2, h * 0.3, dark)}{R(x + w - 3, y + h * 0.7, 2, h * 0.3, dark)}</>;
    case "screen": return <>{R(x, y, w, h, dark)}{R(x + 0.8, y + 0.8, w - 1.6, h - 1.6, "#2c5a78")}{R(x + w * 0.4, y + h, w * 0.2, 2, dark)}</>;
    case "cup": return <>{R(x, y + h * 0.3, w * 0.7, h * 0.7, "#d8d2c0", 1)}<path d={`M${x + w * 0.7} ${y + h * 0.45}q${w * 0.35} 1 0 ${h * 0.35}`} stroke="#d8d2c0" fill="none" strokeWidth=".7" /></>;
    case "bag": return <>{R(x, y + h * 0.2, w, h * 0.8, "#6b4a2e", 1.5)}<path d={`M${x + w * 0.3} ${y + h * 0.2}v-${h * 0.2}h${w * 0.4}v${h * 0.2}`} fill="none" stroke="#6b4a2e" strokeWidth="1.2" />{R(x + w * 0.44, y + h * 0.35, w * 0.12, h * 0.15, "#c2a05a")}</>;
    case "tower": return <>{R(x, y, w, h, "#1b2338")}{[0, 1, 2, 3, 4].map((i) => <g key={i}>{R(x + w * 0.25, y + 3 + i * (h / 6), w * 0.5, 2, i % 2 ? "#c2a05a" : "#0b1019", 0)}</g>)}</>;
  }
}

export function SceneArt({ art, hue, label, className = "" }: { art: Prop[]; hue: string; label?: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 62" className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} preserveAspectRatio="xMidYMid slice" style={{ direction: "ltr" }}>
      <rect width="100" height="62" fill="#121829" />
      {art.map((p, i) => <Shape key={i} p={p} hue={hue} />)}
    </svg>
  );
}
