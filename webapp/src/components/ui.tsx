import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { useLang } from "../lib/i18n";
import type { ModuleMeta } from "../lib/theme";

/* ───────────── Layout primitives ───────────── */

export function ModuleHeader({ mod, children }: { mod: ModuleMeta; children?: ReactNode }) {
  const { tx } = useLang();
  return (
    <header className="mb-10">
      <div className="mb-3 flex items-center gap-2.5 text-sm text-dim">
        <span className="font-mono font-semibold" style={{ color: mod.hex }}>{mod.num}</span>
        <span aria-hidden className="h-px w-5 bg-line" />
        <span>{tx(mod.question)}</span>
      </div>
      <h1 className="text-3xl font-semibold tracking-tight text-balance text-ink sm:text-[40px] sm:leading-[1.1]">{tx(mod.title)}</h1>
      {children && <div className="mt-4 max-w-[68ch] text-base leading-relaxed text-mute sm:text-[17px]">{children}</div>}
    </header>
  );
}

export function Section({
  id,
  num,
  title,
  lead,
  mod,
  children,
}: {
  id?: string;
  num: string;
  title: ReactNode;
  lead?: ReactNode;
  mod: ModuleMeta;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mb-12 scroll-mt-24 last:mb-0">
      <div className="mb-3 flex items-baseline gap-3 border-t border-line pt-6">
        <span className="font-mono text-sm" style={{ color: mod.hex }}>{num}</span>
        <h2 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{title}</h2>
      </div>
      {lead && <div className="mb-5 max-w-[68ch] text-[15px] leading-relaxed text-mute">{lead}</div>}
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export function Panel({
  title,
  right,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-line bg-surface", className)}>
      {(title || right) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
          <div className="text-sm font-medium text-ink">{title}</div>
          <div className="flex items-center gap-2">{right}</div>
        </div>
      )}
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </div>
  );
}

export function Callout({
  title,
  children,
  tone = "idea",
}: {
  title: ReactNode;
  children: ReactNode;
  tone?: "idea" | "warn" | "note";
}) {
  const tones = { idea: "#a78bfa", warn: "#fbbf24", note: "#22d3ee" } as const;
  return (
    <div className="border-s-2 bg-surface/60 py-3 ps-4 pe-4 text-sm leading-relaxed text-mute" style={{ borderColor: tones[tone] }}>
      <div className="mb-1 text-sm font-semibold text-ink">{title}</div>
      {children}
    </div>
  );
}

/* ───────────── Controls ───────────── */

export function Button({
  children,
  onClick,
  variant = "subtle",
  disabled,
  className,
  title,
  label,
  active,
  color,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "subtle" | "ghost";
  disabled?: boolean;
  className?: string;
  title?: string;
  /** Accessible name for icon-only buttons. */
  label?: string;
  active?: boolean;
  color?: string;
}) {
  const style: CSSProperties | undefined =
    variant === "primary" && color ? { backgroundColor: color, color: "#0c0d10" } : undefined;
  return (
    <button
      type="button"
      title={title}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      style={style}
      className={cn(
        "group inline-flex min-h-8 select-none items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out-quint motion-safe:active:scale-[0.97]",
        variant === "primary" && !color && "bg-ink text-bg hover:bg-white",
        variant === "primary" && color && "hover:brightness-110",
        variant === "subtle" && "border border-line bg-raised text-ink hover:border-dim hover:bg-[#20242c]",
        variant === "ghost" && "text-mute hover:bg-white/5 hover:text-ink",
        active && "border-ink/60 bg-white/10",
        disabled && "pointer-events-none opacity-40",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Switch({
  on,
  onChange,
  label,
  hint,
  color = "#34d399",
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  color?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="group flex items-center gap-3 text-start"
    >
      <span
        className="relative inline-block h-6 w-11 shrink-0 rounded-full border border-line transition-colors duration-200"
        style={{ backgroundColor: on ? color : "#20242c" }}
      >
        <span
          className={cn(
            "absolute start-0.5 top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-transform duration-200 ease-out-quint",
            on && "translate-x-5 rtl:-translate-x-5",
          )}
        />
      </span>
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {hint && <span className="block text-xs text-dim">{hint}</span>}
      </span>
    </button>
  );
}

export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  color = "#e9eaee",
  className,
  ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; title?: string }[];
  color?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const idx = options.findIndex((o) => o.value === value);
  // One pill slides to the chosen option; it retargets from wherever it is if clicked mid-move.
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number; live: boolean } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const b = el.querySelectorAll<HTMLElement>(":scope > button")[idx];
      setPill((p) => (b ? { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight, live: p !== null } : null));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll(":scope > button").forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [idx, options.length]);

  return (
    <div ref={box} role="group" aria-label={ariaLabel} className={cn("relative inline-flex flex-wrap rounded-lg border border-line bg-bg/60 p-0.5", className)}>
      {pill && (
        <span
          aria-hidden
          className={cn("pointer-events-none absolute left-0 top-0 rounded-md shadow", pill.live && "transition-[transform,width,height,background-color] duration-[250ms] ease-out-quint")}
          style={{ width: pill.w, height: pill.h, transform: `translate(${pill.x}px, ${pill.y}px)`, backgroundColor: color }}
        />
      )}
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            title={o.title}
            aria-pressed={sel}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative rounded-md px-2.5 py-1 text-xs font-semibold sm:text-[13px]", // label colour switches instantly, the pill carries the motion
              sel ? "text-bg" : "text-mute hover:text-ink",
            )}
            style={sel && !pill ? { backgroundColor: color } : undefined}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Chevron that grows into an arrow on hover/focus of the nearest `.group` (microinteractions.dev "chevron morph"). Points forward in both LTR and RTL. */
export function ArrowCue({ back, className }: { back?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden className={cn("arrow-cue inline-block shrink-0 align-[-0.125em]", back ? "-scale-x-100 rtl:scale-x-100" : "rtl:-scale-x-100", className)}>
      <path className="arrow-cue-shaft" d="M3 8h9" />
      <path className="arrow-cue-head" d="M8.5 4.5 12 8l-3.5 3.5" />
    </svg>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  color = "#22d3ee",
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  color?: string;
}) {
  return (
    <label className="block">
      <div className="mb-2 flex items-baseline justify-between text-xs">
        <span className="font-medium text-mute">{label}</span>
        <span className="font-mono font-semibold text-ink">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--thumb": color } as CSSProperties}
      />
    </label>
  );
}

export function Stat({
  label,
  value,
  sub,
  color,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-line bg-bg px-3.5 py-3", className)}>
      <div className="text-xs text-dim">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold tabular-nums transition-colors" style={{ color: color ?? "#e9eaee" }}>
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-dim">{sub}</div>}
    </div>
  );
}

export function Tag({ children, color = "#a4a9b6", className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold", className)}
      style={{ color, borderColor: color + "55", backgroundColor: color + "14" }}
    >
      {children}
    </span>
  );
}

export function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-white/5 px-1 py-0.5 font-mono text-[0.85em] text-ink">{children}</code>;
}

/* ───────────── Small helpers ───────────── */

export const hex = (n: number, digits = 2) => n.toString(16).toUpperCase().padStart(digits, "0");
export const bin = (n: number, digits = 8) => n.toString(2).padStart(digits, "0");
