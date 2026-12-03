// Interactive front ends for projects 02, 05, 07, 08 and 09.
import { useMemo, useRef, useState } from "react";
import { Panel, Segmented, Slider, Stat } from "../../components/ui";
import { measureFp, fpTheory, kOptimal, Bloom } from "../../lib/bloom";
import { useLang } from "../../lib/i18n";
import { loadRoad, nearest, route, type RoadData } from "../../lib/route";
import { C } from "../../lib/theme";
import { Dictionary, editTable, huffman, suggest, type HNode } from "../../lib/text";
import roadJson from "../../../../07-route-planner/data/cologne_center_road_network.json";
import wordsTxt from "../../../../08-autocomplete-spellcheck/data/google-10000-english-usa.txt?raw";

const field = "w-full rounded-lg border border-line bg-bg/60 px-3 py-1.5 font-mono text-sm text-ink outline-none focus:border-dim";

/* ───────────── 02 edit distance ───────────── */

export function EditLab({ color = C.cur }: { color?: string }) {
  const { L } = useLang();
  const [a, setA] = useState("kitten"), [b, setB] = useState("sitting");
  const A = [...a.slice(0, 14)], B = [...b.slice(0, 14)];
  const { d, ops, path } = useMemo(() => editTable(a.slice(0, 14), b.slice(0, 14)), [a, b]);
  const onPath = new Set(path.map(([i, j]) => `${i},${j}`));
  const tone = { keep: C.dim, sub: C.compare, ins: C.done, del: C.swap };
  return (
    <Panel title={L("Edit distance: the dynamic-programming table", "فاصلهٔ ویرایشی: جدول برنامه‌ریزی پویا")}>
      <div className="grid gap-3 sm:grid-cols-2">
        <input dir="ltr" value={a} maxLength={14} onChange={(e) => setA(e.target.value)} className={field} />
        <input dir="ltr" value={b} maxLength={14} onChange={(e) => setB(e.target.value)} className={field} />
      </div>
      <div dir="ltr" className="mt-4 overflow-x-auto">
        <table className="font-mono text-xs">
          <tbody>
            <tr><td /><td className="px-1.5 text-dim">ε</td>{B.map((c, j) => <td key={j} className="px-1.5 text-center text-ink">{c}</td>)}</tr>
            {d.map((row, i) => (
              <tr key={i}>
                <td className="pe-1.5 text-ink">{i ? A[i - 1] : <span className="text-dim">ε</span>}</td>
                {row.map((v, j) => (
                  <td key={j} className="h-7 w-7 border border-line text-center"
                    style={{ background: onPath.has(`${i},${j}`) ? color + "33" : undefined, color: onPath.has(`${i},${j}`) ? C.ink : C.mute }}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div dir="ltr" className="mt-3 flex flex-wrap gap-1">
        {ops.map((o, k) => (
          <span key={k} className="rounded border px-1.5 py-0.5 font-mono text-xs" style={{ borderColor: tone[o.op] + "88", color: tone[o.op] }}>
            {o.op === "keep" ? o.a : o.op === "sub" ? `${o.a}→${o.b}` : o.op === "ins" ? `+${o.b}` : `−${o.a}`}
          </span>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={L("Distance", "فاصله")} value={d[A.length][B.length]} color={color} />
        <Stat label={L("Table cells", "خانه‌های جدول")} value={(A.length + 1) * (B.length + 1)} sub="O(mn)" />
        <Stat label={L("Two-row version keeps", "نسخهٔ دوسطری نگه می‌دارد")} value={2 * (Math.min(A.length, B.length) + 1)} sub="O(min(m, n))" />
      </div>
      <p className="mt-2 text-xs text-dim">{L("D[i][j] = min(D[i−1][j] + 1 delete, D[i][j−1] + 1 insert, D[i−1][j−1] + [aᵢ ≠ bⱼ] substitute). The shaded cells are one optimal edit script traced back from the corner.", "D[i][j] = min(D[i−1][j] + 1 حذف، D[i][j−1] + 1 درج، D[i−1][j−1] + [aᵢ ≠ bⱼ] جایگزینی). خانه‌های رنگی یک دنبالهٔ ویرایش بهینه است که از گوشه به عقب ردیابی شده.")}</p>
    </Panel>
  );
}

/* ───────────── 05 Bloom filter ───────────── */

export function BloomLab({ color = C.cur }: { color?: string }) {
  const { L } = useLang();
  const [m, setM] = useState(64), [k, setK] = useState(3);
  const [words, setWords] = useState(["cat", "dog", "owl"]);
  const [probe, setProbe] = useState("cow");
  const [entry, setEntry] = useState("");
  const b = useMemo(() => {
    const f = new Bloom(m, k);
    words.forEach((w) => f.add(w));
    return f;
  }, [m, k, words]);
  const pos = b.positions(probe);
  const verdict = !probe ? null : b.has(probe) ? (words.includes(probe) ? "yes" : "fp") : "no";
  const n = 1000, curveM = 10000;
  const curve = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ k: i + 1, theory: fpTheory(curveM, n, i + 1), got: measureFp(curveM, i + 1, n, 4000) })), []);
  const top = Math.max(...curve.map((c) => Math.max(c.theory, c.got)));
  return (
    <Panel title={L("Bloom filter", "فیلتر بلوم")}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Slider label={L("bits m", "تعداد بیت m")} value={m} min={16} max={128} step={8} onChange={setM} color={color} />
        <Slider label={L("hash functions k", "تعداد تابع درهم‌ساز k")} value={k} min={1} max={6} onChange={setK} color={color} />
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="block w-40">
          <span className="mb-1 block text-xs text-mute">{L("add a word", "افزودن کلمه")}</span>
          <input dir="ltr" value={entry} onChange={(e) => setEntry(e.target.value)} onKeyDown={(e) => e.key === "Enter" && entry.trim() && (setWords([...words, entry.trim()]), setEntry(""))} className={field} />
        </label>
        <label className="block w-40">
          <span className="mb-1 block text-xs text-mute">{L("look up", "جستجو")}</span>
          <input dir="ltr" value={probe} onChange={(e) => setProbe(e.target.value.trim())} className={field} />
        </label>
        <div dir="ltr" className="flex flex-wrap gap-1">{words.map((w, i) => <span key={i} className="rounded border border-line px-1.5 py-0.5 font-mono text-xs text-ink">{w}</span>)}</div>
      </div>
      <div dir="ltr" className="mt-4 flex flex-wrap gap-[3px]">
        {Array.from(b.bits).map((bit, i) => (
          <div key={i} title={String(i)} className="h-5 w-3.5 rounded-sm"
            style={{ background: pos.includes(i) ? (bit ? C.compare : C.swap) : bit ? color : C.raised, outline: pos.includes(i) ? `1px solid ${C.ink}` : undefined }} />
        ))}
      </div>
      <p className="mt-3 text-sm" style={{ color: verdict === "no" ? C.done : verdict === "fp" ? C.swap : C.mute }}>
        {verdict === "no" && L(`"${probe}": a probed bit is 0, so it is definitely not in the set.`, `«${probe}»: یکی از بیت‌های بررسی‌شده ۰ است، پس قطعاً در مجموعه نیست.`)}
        {verdict === "yes" && L(`"${probe}": all ${k} bits are 1, and it really was added.`, `«${probe}»: هر ${k} بیت ۱ هستند و واقعاً اضافه شده بود.`)}
        {verdict === "fp" && L(`"${probe}": all ${k} bits are 1 but it was never added: a false positive.`, `«${probe}»: هر ${k} بیت ۱ هستند ولی هرگز اضافه نشده بود: مثبت کاذب.`)}
      </p>
      <div className="mt-4 border-t border-line pt-4">
        <div className="mb-2 text-xs text-dim">{L(`False-positive rate for n = ${n} keys in m = ${curveM} bits, by k: measured (dots) vs (1 − e^(−kn/m))^k (line). Optimum k = ${kOptimal(curveM, n)}.`, `نرخ مثبت کاذب برای n = ${n} کلید در m = ${curveM} بیت بر حسب k: اندازه‌گیری (نقطه‌ها) در برابر (1 − e^(−kn/m))^k (خط). k بهینه = ${kOptimal(curveM, n)}.`)}</div>
        <svg viewBox="0 0 480 150" className="w-full max-w-xl">
          <polyline fill="none" stroke={C.pivot} strokeWidth={2} points={curve.map((c) => `${20 + (c.k - 1) * 40},${135 - (c.theory / top) * 120}`).join(" ")} />
          {curve.map((c) => (
            <g key={c.k}>
              <circle cx={20 + (c.k - 1) * 40} cy={135 - (c.got / top) * 120} r={4} fill={color} />
              <text x={20 + (c.k - 1) * 40} y={148} textAnchor="middle" fontSize={10} fill={C.dim}>{c.k}</text>
            </g>
          ))}
        </svg>
      </div>
    </Panel>
  );
}

/* ───────────── 07 route planner ───────────── */

const ROAD = loadRoad(roadJson as unknown as RoadData);

export function RouteLab({ color = C.cur }: { color?: string }) {
  const { L } = useLang();
  const [s, setS] = useState(() => nearest(ROAD, 50.9431, 6.9598)); // Cologne main station
  const [t, setT] = useState(() => nearest(ROAD, 50.9378, 6.9633)); // Rhine promenade
  const [next, setNext] = useState<"s" | "t">("s");
  const [show, setShow] = useState<"astar" | "dijkstra">("astar");
  const svg = useRef<SVGSVGElement>(null);
  const geo = useMemo(() => {
    let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
    for (let i = 0; i < ROAD.lat.length; i++) {
      minLat = Math.min(minLat, ROAD.lat[i]); maxLat = Math.max(maxLat, ROAD.lat[i]);
      minLon = Math.min(minLon, ROAD.lon[i]); maxLon = Math.max(maxLon, ROAD.lon[i]);
    }
    const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180), W = 720, sc = W / ((maxLon - minLon) * k), H = (maxLat - minLat) * sc;
    const x = (i: number) => (ROAD.lon[i] - minLon) * k * sc, y = (i: number) => (maxLat - ROAD.lat[i]) * sc;
    let d = "";
    ROAD.adj.forEach((es, u) => es.forEach(({ to }) => { if (to > u) d += `M${x(u).toFixed(1)} ${y(u).toFixed(1)}L${x(to).toFixed(1)} ${y(to).toFixed(1)}`; }));
    return { W, H, x, y, d, inv: (px: number, py: number) => [maxLat - py / sc, minLon + px / (k * sc)] as const };
  }, []);
  const res = useMemo(() => ({ astar: route(ROAD, s, t, true), dijkstra: route(ROAD, s, t, false) }), [s, t]);
  const r = res[show];
  const click = (e: React.MouseEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const [lat, lon] = geo.inv(((e.clientX - box.left) / box.width) * geo.W, ((e.clientY - box.top) / box.height) * geo.H);
    const v = nearest(ROAD, lat, lon);
    if (next === "s") setS(v); else setT(v);
    setNext(next === "s" ? "t" : "s");
  };
  return (
    <Panel title={L("A* vs Dijkstra on Cologne's real street network", "A* در برابر دایکسترا روی شبکهٔ واقعی خیابان‌های کلن")}
      right={<Segmented value={show} onChange={setShow} color={color} options={[{ value: "astar", label: "A*" }, { value: "dijkstra", label: L("Dijkstra", "دایکسترا") }]} />}>
      <p className="mb-2 text-xs text-dim">{next === "s" ? L("Click the map to move the start (green).", "برای جابه‌جا کردن مبدأ (سبز) روی نقشه کلیک کنید.") : L("Click the map to move the destination (red).", "برای جابه‌جا کردن مقصد (قرمز) روی نقشه کلیک کنید.")}</p>
      <svg ref={svg} viewBox={`0 0 ${geo.W} ${geo.H}`} className="w-full cursor-crosshair rounded-xl border border-line bg-bg/60" onClick={click}>
        <path d={geo.d} stroke={C.line} strokeWidth={0.8} fill="none" />
        {r.expanded.map((v) => <circle key={v} cx={geo.x(v)} cy={geo.y(v)} r={1.6} fill={color} opacity={0.45} />)}
        <polyline fill="none" stroke={C.path} strokeWidth={3.5} strokeLinejoin="round" points={r.path.map((v) => `${geo.x(v)},${geo.y(v)}`).join(" ")} />
        <circle cx={geo.x(s)} cy={geo.y(s)} r={6} fill={C.done} stroke="#000" />
        <circle cx={geo.x(t)} cy={geo.y(t)} r={6} fill={C.swap} stroke="#000" />
      </svg>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={L("Route length", "طول مسیر")} value={Number.isFinite(r.meters) ? `${Math.round(r.meters)} m` : "–"} color={C.path} />
        <Stat label={L("Dijkstra expanded", "گره‌های گسترش‌یافتهٔ دایکسترا")} value={res.dijkstra.expanded.length} />
        <Stat label={L("A* expanded", "گره‌های گسترش‌یافتهٔ A*")} value={res.astar.expanded.length} color={color} />
        <Stat label={L("A* saving", "صرفه‌جویی A*")} value={`${(res.dijkstra.expanded.length / Math.max(1, res.astar.expanded.length)).toFixed(1)}×`} sub={L("same optimal length", "با همان طول بهینه")} />
      </div>
      <p className="mt-2 text-xs text-dim">{L(`${ROAD.lat.length.toLocaleString("en")} intersections from OpenStreetMap (project 07's offline extract). Edge weights and the A* heuristic are both great-circle metres, so the heuristic never overestimates and A* stays optimal.`, `${ROAD.lat.length.toLocaleString("en")} تقاطع از OpenStreetMap (نسخهٔ آفلاین پروژهٔ ۰۷). وزن یال‌ها و تابع ابتکاری A* هر دو فاصلهٔ کمان بزرگ به متر هستند، پس تابع ابتکاری هرگز بیش‌برآورد نمی‌کند و A* بهینه می‌ماند.`)}</p>
    </Panel>
  );
}

/* ───────────── 08 autocomplete ───────────── */

const DICT = Dictionary.fromText(wordsTxt);

export function AutoLab({ color = C.cur }: { color?: string }) {
  const { L } = useLang();
  const [q, setQ] = useState("recieve");
  const s = useMemo(() => suggest(DICT, q), [q]);
  const label = { empty: L("type something", "چیزی بنویسید"), correct: L("a known word", "یک کلمهٔ شناخته‌شده"), prefix: L("prefix of known words", "پیشوند کلمه‌های شناخته‌شده"), unknown: L("unknown word", "کلمهٔ ناشناخته") }[s.status];
  return (
    <Panel title={L("Autocomplete and spell-check", "تکمیل خودکار و غلط‌یاب")}>
      <input dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} className={field} placeholder="type…" autoComplete="off" spellCheck={false} />
      <p className="mt-2 text-sm text-mute">{label}{s.matches ? L(` · ${s.matches} words start with it`, ` · ${s.matches} کلمه با آن شروع می‌شوند`) : ""}</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 text-xs font-semibold text-dim">{L("Completions (trie, by frequency)", "تکمیل‌ها (ترای، بر اساس بسامد)")}</div>
          <div dir="ltr" className="flex flex-wrap gap-1.5">
            {s.items.map((w) => <button key={w} onClick={() => setQ(w)} className="rounded-md border border-line px-2 py-1 font-mono text-sm text-ink hover:border-dim">{w}</button>)}
            {!s.items.length && <span className="text-sm text-dim">–</span>}
          </div>
        </div>
        <div>
          <div className="mb-1 text-xs font-semibold text-dim">{L("Did you mean (≤ 2 edits)", "منظورتان این بود؟ (حداکثر ۲ ویرایش)")}</div>
          <div dir="ltr" className="flex flex-wrap gap-1.5">
            {s.corrections.map((c) => (
              <button key={c.w} onClick={() => setQ(c.w)} className="rounded-md border px-2 py-1 font-mono text-sm hover:brightness-125" style={{ borderColor: color + "88", color }}>
                {c.w} <span className="text-[10px] text-dim">d={c.dist} #{c.rank + 1}</span>
              </button>
            ))}
            {!s.corrections.length && <span className="text-sm text-dim">–</span>}
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs text-dim">{L(`${DICT.words.length.toLocaleString("en")} words from project 08's Google frequency list. Corrections are ranked by frequency first, distance second: "teh" is 2 edits from "the" but 1 from "tech", and "the" is what the typist meant.`, `${DICT.words.length.toLocaleString("en")} کلمه از فهرست بسامد گوگل پروژهٔ ۰۸. پیشنهادها اول بر اساس بسامد و بعد فاصله مرتب می‌شوند: «teh» از «the» دو ویرایش و از «tech» یک ویرایش فاصله دارد، ولی منظور نویسنده «the» بوده است.`)}</p>
    </Panel>
  );
}

/* ───────────── 09 Huffman ───────────── */

export function HuffTree({ root, color }: { root: HNode; color: string }) {
  interface P { n: HNode; x: number; d: number; parent?: P; bit?: string }
  const pts: P[] = [];
  let leaf = 0, depth = 0;
  // leaves get consecutive x; an internal node sits midway over its two children
  const walk = (n: HNode, d: number, parent?: P, bit?: string): P => {
    depth = Math.max(depth, d);
    const me: P = { n, x: 0, d, parent, bit };
    me.x = n.sym !== undefined ? leaf++ : (walk(n.left!, d + 1, me, "0").x + walk(n.right!, d + 1, me, "1").x) / 2;
    pts.push(me);
    return me;
  };
  walk(root, 0);
  const dx = Math.min(48, 700 / Math.max(1, leaf)), dy = 46, W = leaf * dx + 20, H = (depth + 1) * dy + 20;
  const X = (x: number) => 10 + dx / 2 + x * dx, Y = (d: number) => 18 + d * dy;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full" style={{ maxWidth: W }}>
      {pts.map((p, i) => p.parent && (
        <g key={"e" + i}>
          <line x1={X(p.parent.x)} y1={Y(p.parent.d)} x2={X(p.x)} y2={Y(p.d)} stroke={C.line} strokeWidth={1.5} />
          <text x={(X(p.parent.x) + X(p.x)) / 2 + (p.bit === "0" ? -6 : 6)} y={(Y(p.parent.d) + Y(p.d)) / 2} fontSize={10} fill={C.dim} textAnchor="middle">{p.bit}</text>
        </g>
      ))}
      {pts.map((p, i) => (
        <g key={"n" + i}>
          <circle cx={X(p.x)} cy={Y(p.d)} r={13} fill={p.n.sym !== undefined ? color + "33" : C.raised} stroke={p.n.sym !== undefined ? color : C.dim} />
          <text x={X(p.x)} y={Y(p.d) + 4} textAnchor="middle" fontSize={10} fill={C.ink}>{p.n.sym !== undefined ? (p.n.sym === " " ? "␣" : p.n.sym) : p.n.freq}</text>
        </g>
      ))}
    </svg>
  );
}

export function HuffmanLab({ color = C.cur }: { color?: string }) {
  const { L } = useLang();
  const [text, setText] = useState("abracadabra alakazam");
  const h = useMemo(() => huffman(text.slice(0, 120)), [text]);
  const rows = [...h.freq].sort((a, b) => b[1] - a[1]);
  const n = [...text.slice(0, 120)].length;
  return (
    <Panel title={L("Huffman coding", "کدگذاری هافمن")}>
      <input dir="ltr" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} className={field} />
      {h.root && (
        <div className="mt-4 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <HuffTree root={h.root} color={color} />
          <table dir="ltr" className="w-full font-mono text-sm">
            <thead><tr className="text-xs text-dim"><th className="text-start">sym</th><th className="text-end">freq</th><th className="text-end">code</th></tr></thead>
            <tbody>
              {rows.map(([s, f]) => (
                <tr key={s}><td className="border-t border-line py-0.5 text-ink">{s === " " ? "␣" : s}</td><td className="border-t border-line text-end text-mute">{f}</td><td className="border-t border-line text-end" style={{ color }}>{h.codes.get(s)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={L("Fixed 8 bits/char", "ثابت ۸ بیت برای هر نویسه")} value={8 * n} sub={L("bits", "بیت")} />
        <Stat label="Huffman" value={h.bits} sub={L(`bits · ${(h.bits / Math.max(1, n)).toFixed(2)} per char`, `بیت · ${(h.bits / Math.max(1, n)).toFixed(2)} برای هر نویسه`)} color={color} />
        <Stat label={L("Saving", "صرفه‌جویی")} value={`${n ? Math.round((1 - h.bits / (8 * n)) * 100) : 0}%`} sub={L("before the header", "بدون احتساب سرآیند")} />
      </div>
      <p className="mt-2 text-xs text-dim">{L("Greedy: repeatedly merge the two least frequent trees. Frequent symbols end up near the root with short codes, and no code is a prefix of another, so the bit stream decodes without separators. The codes shown are canonical: only the code lengths need to be stored.", "روش حریصانه: مدام دو درخت با کمترین بسامد را ادغام کن. نمادهای پرتکرار نزدیک ریشه با کد کوتاه قرار می‌گیرند و هیچ کدی پیشوند کد دیگر نیست، پس جریان بیت بدون جداکننده رمزگشایی می‌شود. کدهای نشان‌داده‌شده متعارف (canonical) هستند: فقط طول کدها باید ذخیره شود.")}</p>
    </Panel>
  );
}
