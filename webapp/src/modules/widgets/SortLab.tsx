import { useMemo, useState } from "react";
import { Panel, Segmented, Slider, Stat } from "../../components/ui";
import { ArrayBars, Legend, NumList, PlayerBar, usePlayer } from "../../components/viz";
import { useLang, type Txt } from "../../lib/i18n";
import { SORT_ALGOS, randomArray, sortTrace, type SortAlgo } from "../../lib/sorts";
import { C } from "../../lib/theme";

export const SORT_NAMES: Record<SortAlgo, Txt> = {
  selection: ["Selection", "انتخابی"],
  insertion: ["Insertion", "درجی"],
  bubble: ["Bubble", "حبابی"],
  merge: ["Merge", "ادغامی"],
  quick: ["Quick", "سریع"],
};

type Preset = "random" | "sorted" | "reversed" | "few";

function preset(p: Preset, n: number, seed: number) {
  const r = randomArray(n, seed);
  if (p === "sorted") return r.sort((a, b) => a - b);
  if (p === "reversed") return r.sort((a, b) => b - a);
  if (p === "few") return randomArray(n, seed, 4).map((x) => x * 20);
  return r;
}

/** Animated sort of one array with any of the five algorithms, plus a comparison table across all of them. */
export function SortLab({ algos = SORT_ALGOS, initial = "insertion" as SortAlgo, color = C.cur }: { algos?: SortAlgo[]; initial?: SortAlgo; color?: string }) {
  const { L, tx } = useLang();
  const [algo, setAlgo] = useState<SortAlgo>(initial);
  const [arr, setArr] = useState(() => randomArray(16, 42));
  const [seed, setSeed] = useState(42);
  const frames = useMemo(() => sortTrace(algo, arr), [algo, arr]);
  const p = usePlayer(frames, 8);
  const f = p.f;
  const totals = useMemo(() => algos.map((a) => ({ a, f: sortTrace(a, arr).at(-1)! })), [algos, arr]);
  const load = (pr: Preset) => {
    const s = seed + 1;
    setSeed(s);
    setArr(preset(pr, arr.length || 16, s));
  };

  return (
    <Panel
      title={L("Sorting visualizer", "نمایش مرتب‌سازی")}
      right={<Segmented value={algo} onChange={setAlgo} color={color} options={algos.map((a) => ({ value: a, label: tx(SORT_NAMES[a]) }))} />}
    >
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <NumList value={arr} onChange={setArr} max={60} label={L("Input array (edit and press Enter, or drag the bars)", "آرایهٔ ورودی (ویرایش کنید و Enter بزنید، یا ستون‌ها را بکشید)")} />
        <div className="w-40">
          <Slider label={L("Size", "اندازه")} value={arr.length} min={4} max={60} color={color} onChange={(n) => setArr(randomArray(n, seed))} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["random", ["Random", "تصادفی"]],
              ["sorted", ["Sorted", "مرتب"]],
              ["reversed", ["Reversed", "معکوس"]],
              ["few", ["Few distinct", "تکراری زیاد"]],
            ] as [Preset, Txt][]
          ).map(([k, t]) => (
            <button key={k} onClick={() => load(k)} className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-mute hover:border-dim hover:text-ink">
              {tx(t)}
            </button>
          ))}
          <button onClick={() => setArr([5, 2, 4, 6, 1, 3])} className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-mute hover:border-dim hover:text-ink">
            {L("Slide 46", "اسلاید ۴۶")}
          </button>
        </div>
      </div>
      <ArrayBars
        a={f.a}
        onSet={p.i === 0 ? (i, v) => setArr(arr.map((x, j) => (j === i ? v : x))) : undefined}
        colorOf={(i) => (f.sw.includes(i) ? C.swap : f.cmp.includes(i) ? C.compare : i === f.pivot ? C.pivot : f.done[i] ? C.done : undefined)}
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Legend
          items={[
            [C.compare, L("compared", "مقایسه")],
            [C.swap, L("written / swapped", "نوشتن / جابه‌جایی")],
            [C.pivot, L("pivot", "محور")],
            [C.done, L("in final place", "در جای نهایی")],
          ]}
        />
      </div>
      <div className="mt-4">
        <PlayerBar p={p} color={color} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={L("Comparisons", "مقایسه‌ها")} value={f.cmps} color={C.compare} />
        <Stat label={L("Writes", "نوشتن‌ها")} value={f.writes} color={C.swap} />
        <Stat label="n" value={arr.length} />
        <Stat label={L("n(n−1)/2", "n(n−1)/2")} value={(arr.length * (arr.length - 1)) / 2} sub={L("worst case of the quadratic sorts", "بدترین حالت روش‌های درجه دو")} />
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-start text-xs text-dim">
              <th className="py-1 text-start">{L("Same input, every algorithm", "همین ورودی، همهٔ الگوریتم‌ها")}</th>
              <th className="py-1 text-end">{L("comparisons", "مقایسه")}</th>
              <th className="py-1 text-end">{L("writes", "نوشتن")}</th>
            </tr>
          </thead>
          <tbody>
            {totals.map(({ a, f }) => (
              <tr key={a} className={a === algo ? "text-ink" : "text-mute"}>
                <td className="border-t border-line py-1.5">{tx(SORT_NAMES[a])}</td>
                <td className="border-t border-line py-1.5 text-end font-mono">{f.cmps}</td>
                <td className="border-t border-line py-1.5 text-end font-mono">{f.writes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
