import { useMemo, useState } from "react";
import { Panel, Segmented, Slider, Stat } from "../../components/ui";
import { PlayerBar, useGlide, usePlayer } from "../../components/viz";
import { hanoiBinary, hanoiRecursive, hanoiStack, pegsAfter, type Move } from "../../lib/hanoi";
import { useLang } from "../../lib/i18n";
import { C } from "../../lib/theme";

type Strat = "recursive" | "stack" | "binary";
const SOLVERS: Record<Strat, (n: number) => Move[]> = { recursive: hanoiRecursive, stack: hanoiStack, binary: hanoiBinary };
const PALETTE = ["#22d3ee", "#a78bfa", "#34d399", "#fbbf24", "#fb923c", "#f472b6", "#38bdf8", "#a3e635", "#fb7185", "#e9eaee"];

/** Port of project 10's visualizer: the three solvers produce the same move list; the page animates it. */
export function HanoiLab({ color = C.pivot }: { color?: string }) {
  const { L } = useLang();
  const [n, setN] = useState(4);
  const [strat, setStrat] = useState<Strat>("recursive");
  const moves = useMemo(() => SOLVERS[strat](n), [strat, n]);
  const steps = useMemo(() => Array.from({ length: moves.length + 1 }, (_, i) => i), [moves]);
  const p = usePlayer(steps, 3);
  const pegs = pegsAfter(n, moves, p.f);
  const last = p.f > 0 ? moves[p.f - 1] : null;
  const disk = p.f > 0 ? 31 - Math.clz32(p.f & -p.f) + 1 : 0;
  const W = 600, H = 40 + n * 20 + 30, pegX = [100, 300, 500];
  // each disc slides to its new peg; above ~12 moves/s the glide is skipped so playback keeps up
  const at = useGlide(new Map(pegs.flatMap((stack, pi) => stack.map((d, k) => [String(d), [pegX[pi], H - 30 - (k + 1) * 20]]))), p.speed > 12 ? 0 : 260);
  return (
    <Panel
      title={L("Tower of Hanoi", "برج هانوی")}
      right={
        <Segmented value={strat} onChange={setStrat} color={color}
          options={[{ value: "recursive", label: L("Recursive", "بازگشتی") }, { value: "stack", label: L("Explicit stack", "پشتهٔ صریح") }, { value: "binary", label: L("Binary formula", "فرمول دودویی") }]} />
      }
    >
      <div className="mb-3 w-56"><Slider label={L("Disks", "دیسک‌ها")} value={n} min={1} max={10} onChange={setN} color={color} /></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {pegX.map((x, i) => (
          <g key={i}>
            <rect x={x - 3} y={24} width={6} height={H - 54} rx={3} fill={C.line} />
            <text x={x} y={H - 8} textAnchor="middle" fontSize={12} fill={last && last[1] === i ? color : C.dim}>{"ABC"[i]}</text>
          </g>
        ))}
        <rect x={20} y={H - 30} width={W - 40} height={4} rx={2} fill={C.line} />
        {pegs.map((stack, pi) =>
          stack.map((d, k) => {
            const w = 30 + (d / n) * 150, [x, y] = at.get(String(d)) ?? [pegX[pi], H - 30 - (k + 1) * 20];
            return <rect key={d} x={x - w / 2} y={y} width={w} height={17} rx={5} fill={PALETTE[(d - 1) % PALETTE.length]} opacity={last && last[1] === pi && k === stack.length - 1 ? 1 : 0.8} />;
          }),
        )}
      </svg>
      <div className="mt-3"><PlayerBar p={p} color={color} maxSpeed={60} /></div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={L("Move", "حرکت")} value={`${p.f} / ${moves.length}`} sub={<span dir="ltr">2ⁿ − 1 = {2 ** n - 1}</span>} />
        <Stat label={L("Last move", "آخرین حرکت")} value={last ? `${"ABC"[last[0]]} → ${"ABC"[last[1]]}` : "–"} color={color} />
        <Stat label={L("Disk moved", "دیسک جابه‌جاشده")} value={disk || "–"} sub={L("= trailing zeros of the step + 1", "= تعداد صفرهای انتهایی شمارهٔ گام + ۱")} />
      </div>
    </Panel>
  );
}
