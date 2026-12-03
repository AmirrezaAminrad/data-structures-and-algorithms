import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type RefObject } from "react";
import { easeOutQuint } from "./lib/glide";
import { MODULES, getModule, type ModuleId } from "./lib/theme";
import { useLang, type Lang } from "./lib/i18n";
import { cn } from "./utils/cn";
import { ArrowCue, Segmented } from "./components/ui";
import Overview from "./modules/Overview";
import Basics from "./modules/Basics";
import Sorting from "./modules/Sorting";
import DivideConquer from "./modules/DivideConquer";
import Linear from "./modules/Linear";
import Trees from "./modules/Trees";
import SearchTrees from "./modules/SearchTrees";
import Heaps from "./modules/Heaps";
import Graphs from "./modules/Graphs";
import Projects from "./modules/Projects";
import Exams from "./modules/Exams";

const PAGES: Record<ModuleId, ComponentType<{ go: (id: ModuleId) => void }>> = {
  overview: Overview, basics: Basics, sorting: Sorting, dc: DivideConquer, linear: Linear,
  trees: Trees, bst: SearchTrees, heaps: Heaps, graphs: Graphs, projects: Projects, exams: Exams,
};
const IDS = MODULES.map((m) => m.id);

function readHash(): ModuleId {
  const h = window.location.hash.replace(/^#\/?/, "").split("/")[0] as ModuleId;
  return IDS.includes(h) ? h : "overview";
}

/** Box of the nav's aria-current item, for a highlight that slides; `live` is false on the first measure so it doesn't fly in. */
function useMark(ref: RefObject<HTMLElement | null>, page: ModuleId) {
  const [mark, setMark] = useState<{ x: number; y: number; w: number; h: number; live: boolean } | null>(null);
  const { lang } = useLang(); // a language switch flips the direction and relabels every item
  useLayoutEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const measure = () => {
      const a = nav.querySelector<HTMLElement>('[aria-current="page"]');
      setMark((m) => (a ? { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight, live: m !== null } : null));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    // items change width without resizing the nav (web fonts loading, relabelling), which moves the active one
    nav.querySelectorAll("button").forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [ref, page, lang]);
  return mark;
}

function LangToggle() {
  const { lang, setLang, L } = useLang();
  return (
    <Segmented<Lang>
      value={lang}
      onChange={setLang}
      ariaLabel={L("Language", "زبان")}
      className="shrink-0 flex-nowrap"
      options={[
        { value: "en", label: "EN" },
        { value: "fa", label: "فا" },
      ]}
    />
  );
}

function Logo() {
  const { L } = useLang();
  return (
    <span className="flex items-center gap-2.5 text-start">
      <svg className="shrink-0" width="28" height="28" viewBox="0 0 28 28" aria-hidden>
        <rect x="0.5" y="0.5" width="27" height="27" rx="7" fill="#191c22" stroke="#272b34" />
        <path d="M9.5 9.5h9M9.5 9.5 14 18.5M18.5 9.5 14 18.5" stroke="#7d8392" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="9.5" cy="9.5" r="2.75" fill="#e9eaee" />
        <circle cx="18.5" cy="9.5" r="2.75" fill="#e9eaee" />
        <circle cx="14" cy="18.5" r="2.75" fill="#22d3ee" />
      </svg>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-ink">DSALab</span>
        <span className="block text-xs text-dim">{L("Data structures & algorithms", "داده‌ساختارها و الگوریتم‌ها")}</span>
      </span>
    </span>
  );
}

/** Footer links that follow the course map's edges instead of the 00–10 numbering. */
function ModuleLinks({ label, ids, go, end }: { label: string; ids: ModuleId[]; go: (id: ModuleId) => void; end?: boolean }) {
  const { L, tx } = useLang();
  return (
    <div className={cn(end && "sm:text-end")}>
      <div className="mb-2 text-xs text-dim">{label}</div>
      {ids.length === 0 ? (
        <button onClick={() => go("overview")} className="group inline-flex min-h-10 items-center gap-1.5 text-sm text-mute transition-colors hover:text-ink">
          {end ? L("End of the course. Back to the map", "پایان درس. بازگشت به نقشه") : L("Nothing. Start here.", "هیچ. از همین‌جا شروع کنید.")}
          {end && <ArrowCue className="text-[13px]" />}
        </button>
      ) : (
        <div className={cn("flex flex-wrap gap-2", end && "sm:justify-end")}>
          {ids.map((id) => {
            const m = getModule(id);
            return (
              <button
                key={id}
                onClick={() => go(id)}
                className="group inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink transition-colors duration-200 hover:border-dim hover:bg-raised"
              >
                {!end && <ArrowCue back className="text-[13px] text-dim" />}
                <span className="font-mono text-xs" style={{ color: m.hex }}>{m.num}</span>
                {tx(m.short)}
                {end && <ArrowCue className="text-[13px] text-dim" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<ModuleId>(readHash);
  const { L, tx } = useLang();

  useEffect(() => {
    // "#/graphs/grid": open the module, then scroll to the section with id "grid"
    const toAnchor = () => {
      const id = window.location.hash.replace(/^#\/?/, "").split("/")[1];
      if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 80);
    };
    const onHash = () => {
      setPage(readHash());
      toAnchor();
    };
    toAnchor();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((id: ModuleId) => {
    window.location.hash = `/${id}`;
  }, []);

  useEffect(() => {
    const home = L("DSALab: Interactive Data Structures & Algorithms", "DSALab: داده‌ساختارها و الگوریتم‌ها به‌صورت تعاملی");
    document.title = page === "overview" ? home : `${tx(getModule(page).short)} · DSALab`;
  }, [page, L, tx]);

  // only a page change jumps to the top; switching language keeps the reader where they were
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);

  // both navs: one highlight slides to the active module (microinteractions.dev tab indicator)
  const sideNav = useRef<HTMLElement>(null);
  const topNav = useRef<HTMLElement>(null);
  const mark = useMark(sideNav, page);
  const topMark = useMark(topNav, page);
  useEffect(() => {
    const nav = topNav.current;
    const a = nav?.querySelector('[aria-current="page"]');
    if (!nav || !a) return;
    const n = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
    const from = nav.scrollLeft, by = r.left + r.width / 2 - (n.left + n.width / 2);
    // own quint tween instead of behavior:"smooth", so the scroll settles on the same curve as the highlight
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return void (nav.scrollLeft = from + by);
    const t0 = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const t = (now - t0) / 250;
      nav.scrollLeft = from + by * easeOutQuint(t);
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [page]);

  const Page = PAGES[page];
  const next = IDS[IDS.indexOf(page) + 1];
  const opens = MODULES.filter((m) => m.prereqs.includes(page) && m.id !== next).map((m) => m.id);

  return (
    <div className="min-h-screen lg:ps-[260px]">
      <aside className="fixed inset-y-0 start-0 hidden w-[260px] flex-col border-e border-line bg-bg px-3 py-5 lg:flex">
        <button onClick={() => go("overview")} className="mb-6 self-start rounded-lg px-2 text-start" aria-label={L("DSALab home", "خانهٔ DSALab")}>
          <Logo />
        </button>
        <nav ref={sideNav} className="relative flex-1 space-y-0.5 overflow-y-auto" aria-label={L("Modules", "بخش‌ها")}>
          {mark && (
            <span
              aria-hidden
              className={cn("pointer-events-none absolute inset-x-0 top-0 rounded-lg bg-raised", mark.live && "transition-[transform,height] duration-[250ms] ease-out-quint")}
              style={{ height: mark.h, transform: `translateY(${mark.y}px)` }}
            />
          )}
          {/* the rail: one line through the chapter dots, so the list reads as a path */}
          <span aria-hidden className="absolute start-[16px] top-5 w-px bg-line" style={{ height: `calc(${MODULES.length - 1} * 2.625rem)` }} />
          {MODULES.map((m) => {
            const active = m.id === page;
            return (
              <button
                key={m.id}
                onClick={() => go(m.id)}
                aria-current={active ? "page" : undefined}
                className="group relative flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-start"
              >
                <span
                  aria-hidden
                  className="size-[9px] shrink-0 rounded-full border-2 transition-colors duration-200"
                  style={{ borderColor: active ? m.hex : "#3a404d", background: active ? m.hex : "#0c0d10" }}
                />
                <span className="font-mono text-xs text-dim">{m.num}</span>
                <span className={cn("truncate text-sm", active ? "font-medium text-ink" : "text-mute group-hover:text-ink")}>
                  {tx(m.short)}
                </span>
              </button>
            );
          })}
        </nav>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-line px-2 pt-3">
          <span className="text-xs text-dim">{L("Language", "زبان")}</span>
          <LangToggle />
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-line bg-bg lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={() => go("overview")} className="text-start" aria-label={L("DSALab home", "خانهٔ DSALab")}>
            <Logo />
          </button>
          <LangToggle />
        </div>
        <nav ref={topNav} className="relative flex gap-1.5 overflow-x-auto px-3 pb-3" aria-label={L("Modules", "بخش‌ها")}>
          {topMark && (
            <span
              aria-hidden
              className={cn("pointer-events-none absolute left-0 top-0 rounded-lg border border-dim bg-raised", topMark.live && "transition-[transform,width] duration-[250ms] ease-out-quint")}
              style={{ width: topMark.w, height: topMark.h, transform: `translate(${topMark.x}px, ${topMark.y}px)` }}
            />
          )}
          {MODULES.map((m) => {
            const active = m.id === page;
            return (
              <button
                key={m.id}
                onClick={() => go(m.id)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative min-h-9 shrink-0 rounded-lg border px-3 text-[13px]",
                  active ? "border-transparent text-ink" : "border-line text-mute hover:text-ink",
                )}
              >
                <span className="me-1.5 font-mono text-xs" style={{ color: m.hex }}>{m.num}</span>
                {tx(m.short)}
              </button>
            );
          })}
        </nav>
      </div>

      <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-8 sm:py-12">
        <div key={page} className="rise-in">
          <Page go={go} />
        </div>

        <div className="mt-14 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
          <ModuleLinks label={L("Builds on", "پیش‌نیاز")} ids={getModule(page).prereqs} go={go} />
          <div className="space-y-4">
            {/* the numbered order reaches every chapter; the map's other outgoing edges ride along */}
            <ModuleLinks label={L("Next", "بعدی")} ids={next ? [next] : []} go={go} end />
            {opens.length > 0 && <ModuleLinks label={L("Also opens", "همچنین پیش‌نیازِ")} ids={opens} go={go} end />}
          </div>
        </div>
        <footer className="mt-10 text-xs leading-relaxed text-dim">
          {L(
            "Content follows the Data Structures & Algorithms course slides of K. Shakibaei (Islamic Azad University, Tabriz), grouped by topic.",
            "محتوا مطابق اسلایدهای درس داده‌ساختارها و الگوریتم‌ها، مدرس کیارش شکیبائی (دانشگاه آزاد اسلامی واحد تبریز)، با دسته‌بندی موضوعی.",
          )}
        </footer>
      </main>
    </div>
  );
}
