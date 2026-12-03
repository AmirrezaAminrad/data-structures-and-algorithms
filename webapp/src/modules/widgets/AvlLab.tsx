import { useMemo, useState } from "react";
import { Panel, Stat } from "../../components/ui";
import { PlayerBar, TreeSvg, usePlayer } from "../../components/viz";
import { Avl, balance, type Step } from "../../lib/bst";
import { useLang, type Txt } from "../../lib/i18n";
import { C } from "../../lib/theme";
import { height, size } from "../../lib/trees";

// The scenarios project 04's visualizer shipped with.
const SCENARIOS: { name: Txt; prelude: string; ops: string }[] = [
  { name: ["Demo: insert 1–8", "نمونه: درج ۱ تا ۸"], prelude: "", ops: "+1 +2 +3 +4 +5 +6 +7 +8" },
  { name: ["LL: 1, 2, 3 (single left rotation)", "LL: ۱، ۲، ۳ (چرخش سادهٔ چپ)"], prelude: "", ops: "+1 +2 +3" },
  { name: ["RR: 3, 2, 1 (single right rotation)", "RR: ۳، ۲، ۱ (چرخش سادهٔ راست)"], prelude: "", ops: "+3 +2 +1" },
  { name: ["RL: 1, 3, 2 (right then left)", "RL: ۱، ۳، ۲ (راست سپس چپ)"], prelude: "", ops: "+1 +3 +2" },
  { name: ["LR: 3, 1, 2 (left then right)", "LR: ۳، ۱، ۲ (چپ سپس راست)"], prelude: "", ops: "+3 +1 +2" },
  { name: ["Delete cascade", "حذف زنجیره‌ای"], prelude: "+8 +4 +12 +2 +6 +10 +14 +1 +3 +5 +7 +9 +11 +13 +15", ops: "-1 -3 -2 -5 -4" },
  { name: ["Two-child delete", "حذف گره با دو فرزند"], prelude: "+5 +3 +8 +2 +4 +7 +9", ops: "-5 -3" },
];

const parse = (s: string) =>
  s.split(/\s+/).filter((t) => /^[+-]\d{1,3}$/.test(t)).map((t) => [t[0], Number(t.slice(1))] as ["+" | "-", number]);

interface Frame extends Step { op: string; rotations: number }

function run(prelude: string, ops: string): Frame[] {
  const avl = new Avl();
  for (const [o, k] of parse(prelude)) o === "+" ? avl.insert(k) : avl.erase(k);
  avl.rotations = 0;
  const frames: Frame[] = [{ tree: structuredClone(avl.root), path: [], note: prelude ? ["starting tree", "درخت اولیه"] : ["empty tree", "درخت تهی"], op: "start", rotations: 0 }];
  for (const [o, k] of parse(ops)) {
    const steps = o === "+" ? avl.insert(k) : avl.erase(k);
    for (const s of steps) frames.push({ ...s, op: `${o}${k}`, rotations: avl.rotations });
  }
  return frames;
}

/** Port of project 04's generated visualizer: every insert/delete replayed step by step, rotations named. */
export function AvlLab({ color = C.path }: { color?: string }) {
  const { L, tx } = useLang();
  const [sc, setSc] = useState(0);
  const [custom, setCustom] = useState("+50 +20 +80 +10 +30 +25 -80");
  const [useCustom, setUseCustom] = useState(false);
  const frames = useMemo(() => (useCustom ? run("", custom) : run(SCENARIOS[sc].prelude, SCENARIOS[sc].ops)), [sc, custom, useCustom]);
  const p = usePlayer(frames, 1);
  const f = p.f;
  return (
    <Panel title={L("AVL tree, step by step", "درخت AVL، گام‌به‌گام")}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-xs text-mute">{L("Scenario", "سناریو")}</span>
          <select value={useCustom ? -1 : sc} onChange={(e) => (Number(e.target.value) < 0 ? setUseCustom(true) : (setUseCustom(false), setSc(Number(e.target.value))))}
            className="rounded-lg border border-line bg-bg px-2 py-1.5 text-sm text-ink">
            {SCENARIOS.map((s, i) => <option key={i} value={i}>{tx(s.name)}</option>)}
            <option value={-1}>{L("Custom…", "دلخواه…")}</option>
          </select>
        </label>
        {useCustom && (
          <label className="block flex-1">
            <span className="mb-1 block text-xs text-mute">{L("Operations: +k inserts k, −k deletes k", "عملیات: +k یعنی درج k و -k یعنی حذف k")}</span>
            <input dir="ltr" value={custom} onChange={(e) => setCustom(e.target.value)} className="w-full rounded-lg border border-line bg-bg/60 px-3 py-1.5 font-mono text-sm text-ink outline-none focus:border-dim" />
          </label>
        )}
      </div>
      <div className="mb-2 flex flex-wrap items-baseline gap-3">
        <span className="rounded-md border px-2 py-0.5 font-mono text-sm font-semibold" style={{ color, borderColor: color + "66" }}>{f.op}</span>
        <span className="text-sm text-mute">{tx(f.note)}</span>
      </div>
      <TreeSvg
        root={f.tree}
        empty={L("empty tree", "درخت تهی")}
        fill={(n) => (n.key === f.focus ? color : f.path.includes(n.key as number) ? C.compare : Math.abs(balance(n)) > 1 ? C.swap : undefined)}
        note={(n) => { const b = balance(n); return b === 0 ? "0" : b > 0 ? `+${b}` : String(b); }}
      />
      <div className="mt-3"><PlayerBar p={p} color={color} maxSpeed={6} /></div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={L("Nodes", "گره‌ها")} value={size(f.tree)} />
        <Stat label={L("Height", "ارتفاع")} value={height(f.tree)} sub={<span dir="ltr">≤ 1.44·log₂(n+2) = {(1.4404 * Math.log2(size(f.tree) + 2)).toFixed(1)}</span>} />
        <Stat label={L("Single rotations", "چرخش‌های ساده")} value={f.rotations} color={color} sub={L("a double rotation counts 2", "چرخش دوگانه ۲ حساب می‌شود")} />
      </div>
      <p className="mt-2 text-xs text-dim">{L("Numbers under each node are balance factors: height(left) − height(right). Red outline = ±2, the moment a rotation is due.", "عدد زیر هر گره ضریب توازن است: ارتفاع چپ منهای ارتفاع راست. حاشیهٔ قرمز = ±۲، لحظه‌ای که چرخش لازم است.")}</p>
    </Panel>
  );
}
