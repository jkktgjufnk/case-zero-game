import type { ReactNode } from "react";

const NAV = [
  ["office", "مكتبي", "M4 20V9l8-5 8 5v11h-5v-6H9v6z"],
  ["archive", "الأرشيف", "M3 5h18v4H3zM5 10h14v10H5zM9 13h6v2H9z"],
  ["profile", "ملفي", "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-7 8-7s8 3 8 7z"],
  ["settings", "الإعدادات", "M4 6h10v2H4zM17 5h3v4h-3zM4 16h3v2H4zM10 15h3v4h-3zM15 16h5v2h-5zM9 6"],
];

export function Shell({ current, children }: { current: string; children: ReactNode }) {
  const link = (cls: string) => NAV.map(([id, label, d]) => (
    <a key={id} href={`#/${id}`} aria-current={current === id ? "page" : undefined} className={`${cls} ${current === id ? "text-brass" : "text-mist hover:text-frost"}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={d} /></svg>
      {label}
    </a>
  ));
  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }} className="btn sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-night">تخطَّ إلى المحتوى</a>
      <header className="border-b border-line bg-coal">
        <div className="wrap flex h-14 items-center justify-between gap-4">
          <a href="#/" className="flex min-h-11 items-center font-display text-xl" dir="ltr" translate="no">CASE ZERO</a>
          <nav aria-label="التنقل الرئيسي" className="hidden gap-6 md:flex">{link("flex min-h-11 items-center gap-2 font-semibold")}</nav>
          <a href="#/about" className="flex min-h-11 items-center text-xs text-mist hover:text-frost">محمد يحيى أبو جريدة</a>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="wrap py-6 outline-none focus-visible:outline-3">{children}</main>
      <nav aria-label="التنقل السفلي" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-coal pb-[env(safe-area-inset-bottom)] md:hidden">
        {link("flex min-h-14 flex-col items-center justify-center text-xs font-semibold")}
      </nav>
    </div>
  );
}
