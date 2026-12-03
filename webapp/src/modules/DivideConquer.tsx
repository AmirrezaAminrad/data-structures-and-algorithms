import { useMemo, useState } from "react";
import { Callout, ModuleHeader, Panel, Section, Segmented, Slider, Stat } from "../components/ui";
import { CodeBlock, NumList } from "../components/viz";
import { bigMul, master, strassen2, unroll, type M2 } from "../lib/analysis";
import { useLang } from "../lib/i18n";
import { C, getModule } from "../lib/theme";
import { HanoiLab } from "./widgets/HanoiLab";
import { SortLab } from "./widgets/SortLab";

const MERGE = `MERGE-SORT(A, p, r)
  if p >= r  return            // zero or one element: sorted
  q = floor((p + r) / 2)       // divide
  MERGE-SORT(A, p, q)          // conquer
  MERGE-SORT(A, q + 1, r)
  MERGE(A, p, q, r)            // combine: Θ(n)`;

/** The recursion tree of merge sort: splits going down, merges coming back up. */
function MergeTree() {
  const { L } = useLang();
  const mod = getModule("dc");
  const [a, setA] = useState([12, 3, 7, 9, 14, 6, 11, 2]); // slides 70-71
  const levels = useMemo(() => {
    const down: number[][][] = [[a]];
    while (down.at(-1)!.some((s) => s.length > 1))
      down.push(down.at(-1)!.flatMap((s) => (s.length > 1 ? [s.slice(0, Math.ceil(s.length / 2)), s.slice(Math.ceil(s.length / 2))] : [s])));
    const up: number[][][] = [];
    let cur = down.at(-1)!;
    for (let d = down.length - 2; d >= 0; d--) {
      const parents = down[d], next: number[][] = [];
      let k = 0;
      for (const p of parents) {
        if (p.length > 1) {
          next.push([...cur[k], ...cur[k + 1]].sort((x, y) => x - y));
          k += 2;
        } else next.push(cur[k++]);
      }
      up.push(next);
      cur = next;
    }
    return { down, up };
  }, [a]);
  const row = (segs: number[][], tone: string, key: string) => (
    <div key={key} dir="ltr" className="flex flex-wrap justify-center gap-2">
      {segs.map((s, i) => (
        <div key={i} className="flex rounded-md border" style={{ borderColor: tone + "88", background: tone + "14" }}>
          {s.map((v, j) => (
            <span key={j} className="px-1.5 py-1 font-mono text-xs text-ink">{v}</span>
          ))}
        </div>
      ))}
    </div>
  );
  return (
    <Panel title={L("Merge sort's recursion tree", "درخت بازگشت مرتب‌سازی ادغامی")}>
      <NumList value={a} onChange={setA} max={16} label={L("Array (up to 16 numbers)", "آرایه (حداکثر ۱۶ عدد)")} />
      <div className="mt-4 space-y-2">
        <div className="text-xs font-medium text-dim">{L("Divide", "تقسیم")}</div>
        {levels.down.map((l, i) => row(l, mod.hex, "d" + i))}
        <div className="pt-2 text-xs font-medium text-dim">{L("Combine (merge)", "ترکیب (ادغام)")}</div>
        {levels.up.map((l, i) => row(l, C.done, "u" + i))}
      </div>
      <p className="mt-3 text-xs text-dim">
        {L(
          `${levels.down.length - 1} levels of splitting, ⌈log₂ ${a.length}⌉ = ${Math.ceil(Math.log2(Math.max(1, a.length)))}; every merge level touches all n elements once, hence n·log₂n.`,
          `${levels.down.length - 1} سطح تقسیم، ⌈log₂ ${a.length}⌉ = ${Math.ceil(Math.log2(Math.max(1, a.length)))}؛ هر سطح ادغام همهٔ n عنصر را یک بار لمس می‌کند، پس n·log₂n.`,
        )}
      </p>
    </Panel>
  );
}

const PRESETS: { name: [string, string]; a: number; b: number; k: number }[] = [
  { name: ["Binary search", "جستجوی دودویی"], a: 1, b: 2, k: 0 },
  { name: ["Merge sort", "مرتب‌سازی ادغامی"], a: 2, b: 2, k: 1 },
  { name: ["Matrix product, 8 halves", "ضرب ماتریس، ۸ زیرمسئله"], a: 8, b: 2, k: 2 },
  { name: ["Strassen", "استراسن"], a: 7, b: 2, k: 2 },
  { name: ["Big integers, 4 products", "اعداد بزرگ، ۴ ضرب"], a: 4, b: 2, k: 1 },
  { name: ["Big integers, 3 products", "اعداد بزرگ، ۳ ضرب"], a: 3, b: 2, k: 1 },
  { name: ["T(n) = 3T(n/3) + n²", "T(n) = 3T(n/3) + n²"], a: 3, b: 3, k: 2 },
];

function MasterTheorem() {
  const { L, tx } = useLang();
  const mod = getModule("dc");
  const [a, setA] = useState(2), [b, setB] = useState(2), [k, setK] = useState(1);
  const r = master(a, b, k);
  const rows = unroll(a, b, k, 10).filter((_, i) => i % 2 === 0 || i === 10).slice(1);
  const cases = [
    L("Case 1: the leaves dominate (a > bᵏ, i.e. k < log_b a)", "حالت ۱: برگ‌ها غالب‌اند (a > bᵏ، یعنی k < log_b a)"),
    L("Case 2: every level costs the same (a = bᵏ, i.e. k = log_b a), one extra log n", "حالت ۲: هزینهٔ همهٔ سطح‌ها برابر است (a = bᵏ، یعنی k = log_b a) و یک log n اضافه می‌شود"),
    L("Case 3: the root's work dominates (a < bᵏ, i.e. k > log_b a)", "حالت ۳: کار ریشه غالب است (a < bᵏ، یعنی k > log_b a)"),
  ];
  return (
    <Panel title={L("Master theorem: T(n) = a·T(n/b) + nᵏ", "قضیهٔ اصلی: T(n) = a·T(n/b) + nᵏ")}>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button key={p.name[0]} onClick={() => (setA(p.a), setB(p.b), setK(p.k))}
            className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-mute hover:border-dim hover:text-ink">{tx(p.name)}</button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Slider label={L("a (subproblems)", "a (تعداد زیرمسئله‌ها)")} value={a} min={1} max={9} onChange={setA} color={mod.hex} />
        <Slider label={L("b (shrink factor)", "b (ضریب کوچک شدن)")} value={b} min={2} max={4} onChange={setB} color={mod.hex} />
        <Slider label={L("k (combine cost nᵏ)", "k (هزینهٔ ترکیب nᵏ)")} value={k} min={0} max={3} onChange={setK} color={mod.hex} />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label="log_b a" value={r.crit.toFixed(3)} />
        <Stat label="k" value={k} />
        <Stat label={L("Solution", "پاسخ")} value={<span dir="ltr">{r.theta}</span>} color={mod.hex} />
      </div>
      <p className="mt-3 text-sm text-mute">{cases[r.kase - 1]}</p>
      <table className="mt-3 w-full text-sm" dir="ltr">
        <thead>
          <tr className="text-xs text-dim">
            <th className="text-start">n</th>
            <th className="text-end">{L("T(n), unrolled exactly", "T(n)، محاسبهٔ دقیق")}</th>
            <th className="text-end">T(n) / {r.theta.slice(2, -1)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ n, t }) => (
            <tr key={n} className="font-mono text-mute">
              <td className="border-t border-line py-1">{n.toLocaleString("en")}</td>
              <td className="border-t border-line py-1 text-end">{t.toExponential(3)}</td>
              <td className="border-t border-line py-1 text-end text-ink">{(t / r.growth(n)).toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-dim">{L("The last column levels off to a constant: that constant is what Θ hides.", "ستون آخر به یک عدد ثابت میل می‌کند: همان ثابتی که Θ پنهانش می‌کند.")}</p>
    </Panel>
  );
}

const SEVEN = [
  "(A₀₀ + A₁₁)(B₀₀ + B₁₁)", "(A₁₀ + A₁₁)·B₀₀", "A₀₀·(B₀₁ − B₁₁)", "A₁₁·(B₁₀ − B₀₀)",
  "(A₀₀ + A₀₁)·B₁₁", "(A₁₀ − A₀₀)(B₀₀ + B₀₁)", "(A₀₁ − A₁₁)(B₁₀ + B₁₁)",
];

/** Slides 81-84: one split, seven products, four sums. */
function StrassenStep() {
  const { L } = useLang();
  const [A, setA] = useState<M2>([1, 2, 3, 4]);
  const [B, setB] = useState<M2>([2, 0, 1, 2]);
  const { m, c } = strassen2(A, B);
  const grid = (x: M2, tone?: string) => (
    <div dir="ltr" className="inline-grid grid-cols-2 gap-1 font-mono text-sm">
      {x.map((v, i) => <span key={i} className="w-10 rounded border border-line py-1 text-center" style={{ color: tone ?? C.ink }}>{v}</span>)}
    </div>
  );
  const take = (set: (x: M2) => void) => (a: number[]) => a.length === 4 && set(a as M2);
  return (
    <Panel title={L("Strassen's seven products on a 2×2 split", "هفت ضرب استراسن روی یک تقسیم ۲×۲")}>
      <div className="flex flex-wrap gap-3">
        <NumList value={A} onChange={take(setA)} max={4} label={<span dir="ltr">A = [A₀₀, A₀₁, A₁₀, A₁₁]</span>} />
        <NumList value={B} onChange={take(setB)} max={4} label={<span dir="ltr">B = [B₀₀, B₀₁, B₁₀, B₁₁]</span>} />
      </div>
      <div className="mt-4 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <table dir="ltr" className="w-full font-mono text-sm">
          <tbody>
            {m.map((v, i) => (
              <tr key={i}><td className="border-t border-line py-1 pe-2 text-dim">M{i + 1}</td><td className="border-t border-line py-1 text-mute">{SEVEN[i]}</td><td className="border-t border-line py-1 text-end text-ink">{v}</td></tr>
            ))}
          </tbody>
        </table>
        <div dir="ltr" className="space-y-2 font-mono text-sm text-mute">
          <div className="flex items-center gap-2">{grid(A)} × {grid(B)} = {grid(c, C.done)}</div>
          <div>C₀₀ = M1 + M4 − M5 + M7</div>
          <div>C₀₁ = M3 + M5</div>
          <div>C₁₀ = M2 + M4</div>
          <div>C₁₁ = M1 + M3 − M2 + M6</div>
        </div>
      </div>
      <p className="mt-3 text-xs text-dim">{L("Numbers here, but nothing above uses commutativity: the same formulas hold when every entry is an n/2 × n/2 block, so each of the seven products is a recursive call. The extra additions are Θ(n²) work.", "این‌جا اعداد هستند، ولی هیچ فرمولی از جابه‌جایی ضرب استفاده نمی‌کند: همین فرمول‌ها وقتی هر درایه یک بلوک n/2 × n/2 باشد هم برقرارند، پس هر یک از هفت ضرب یک فراخوانی بازگشتی است. جمع‌های اضافه کار Θ(n²) هستند.")}</p>
    </Panel>
  );
}

/** Slides 86-91: split each number in half, u = x·10^m + y and v = w·10^m + z. */
function BigMul() {
  const { L } = useLang();
  const mod = getModule("dc");
  const [u, setU] = useState("567832");
  const [v, setV] = useState("9423723");
  const ok = /^\d{1,60}$/.test(u) && /^\d{1,60}$/.test(v);
  const U = ok ? BigInt(u) : 0n, V = ok ? BigInt(v) : 0n;
  const n = Math.max(U.toString().length, V.toString().length), m = Math.floor(n / 2), p = 10n ** BigInt(m);
  const four = bigMul(U, V, false), three = bigMul(U, V, true);
  const field = (val: string, set: (s: string) => void, label: string) => (
    <label className="block flex-1">
      <span className="mb-1 block text-xs text-mute">{label}</span>
      <input dir="ltr" value={val} onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 60))} className="w-full rounded-lg border border-line bg-bg/60 px-3 py-1.5 font-mono text-sm text-ink outline-none focus:border-dim" />
    </label>
  );
  return (
    <Panel title={L("Multiplying large integers", "ضرب دو عدد صحیح بزرگ")}>
      <div className="flex flex-wrap gap-3">
        {field(u, setU, "u")}
        {field(v, setV, "v")}
      </div>
      {ok && (
        <>
          <div dir="ltr" className="mt-4 space-y-1 break-all font-mono text-sm text-mute">
            <div>n = {n}, m = ⌊n/2⌋ = {m}</div>
            <div>u = <span className="text-ink">{(U / p).toString()}</span> × 10^{m} + <span className="text-ink">{(U % p).toString()}</span>   (x, y)</div>
            <div>v = <span className="text-ink">{(V / p).toString()}</span> × 10^{m} + <span className="text-ink">{(V % p).toString()}</span>   (w, z)</div>
            <div>uv = xw·10^{2 * m} + (xz + wy)·10^{m} + yz = <span style={{ color: C.done }}>{four.product.toString()}</span></div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Stat label={L("4 products per split", "۴ ضرب در هر تقسیم")} value={four.mults} sub={L("one-digit multiplications, ≈ n²", "ضرب یک‌رقمی، ≈ n²")} color={C.swap} />
            <Stat label={L("3 products per split", "۳ ضرب در هر تقسیم")} value={three.mults} sub={<span dir="ltr">≈ n^log₂3 = n^1.58</span>} color={C.done} />
            <Stat label={L("Reference: n² and n^1.58", "مرجع: n² و n^1.58")} value={<span className="text-lg">{n * n}<span className="text-dim"> & </span>{Math.round(n ** Math.log2(3))}</span>} color={mod.hex} />
          </div>
        </>
      )}
      <p className="mt-3 text-xs text-dim">{L("The middle term needs xz + wy, not each product: (x + y)(w + z) − xw − yz gives it with one multiplication instead of two. T(n) = 4T(n/2) + cn = Θ(n²) becomes 3T(n/2) + cn = Θ(n^1.58). Try 60 nines in each field: the gap widens with n. For short numbers the extra additions and carries make three products no cheaper.", "جملهٔ میانی فقط به xz + wy نیاز دارد نه به تک‌تک ضرب‌ها: (x + y)(w + z) − xw − yz آن را با یک ضرب به‌جای دو ضرب می‌دهد. T(n) = 4T(n/2) + cn = Θ(n²) به 3T(n/2) + cn = Θ(n^1.58) تبدیل می‌شود. در هر خانه ۶۰ رقم ۹ بنویسید: فاصله با رشد n بیشتر می‌شود. برای اعداد کوتاه، جمع‌ها و رقم‌های نقلی اضافه باعث می‌شوند سه ضرب ارزان‌تر نباشد.")}</p>
    </Panel>
  );
}

function Strassen() {
  const { L } = useLang();
  const [j, setJ] = useState(6);
  const n = 2 ** j;
  return (
    <Panel title={L("Strassen: 7 multiplications instead of 8", "استراسن: ۷ ضرب به‌جای ۸")}>
      <div className="w-56"><Slider label={<span dir="ltr">n = 2^{j}</span>} value={j} min={1} max={12} onChange={setJ} /></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label={L("Classic: 8 per split", "روش معمول: ۸ ضرب در هر تقسیم")} value={(8 ** j).toExponential(2)} sub="n³" color={C.swap} />
        <Stat label={L("Strassen: 7 per split", "استراسن: ۷ ضرب در هر تقسیم")} value={(7 ** j).toExponential(2)} sub="n^2.807" color={C.done} />
        <Stat label={L("Saving", "صرفه‌جویی")} value={`${((1 - (7 / 8) ** j) * 100).toFixed(1)}%`} sub={L(`for a ${n}×${n} matrix`, `برای ماتریس ${n}×${n}`)} />
      </div>
      <p className="mt-3 text-sm text-mute">
        {L(
          "Splitting each matrix into four n/2 blocks needs 8 block products, giving T(n) = 8T(n/2) + Θ(n²) = Θ(n³), no better than the triple loop. Strassen's 7 cleverly combined products give T(n) = 7T(n/2) + Θ(n²) = Θ(n^log₂7).",
          "تقسیم هر ماتریس به چهار بلوک n/2 به ۸ ضرب بلوکی نیاز دارد: T(n) = 8T(n/2) + Θ(n²) = Θ(n³)، که از سه حلقهٔ تودرتو بهتر نیست. هفت ضرب ترکیبی استراسن می‌دهد T(n) = 7T(n/2) + Θ(n²) = Θ(n^log₂7).",
        )}
      </p>
    </Panel>
  );
}

export default function DivideConquer() {
  const mod = getModule("dc");
  const { L } = useLang();
  const [algo, setAlgo] = useState<"merge" | "quick">("merge");
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "Divide the problem into smaller instances of itself, conquer them recursively, and combine their answers. The running time obeys a recurrence, and the master theorem solves the common ones at a glance.",
          "مسئله را به نمونه‌های کوچک‌تری از خودش تقسیم کن، آن‌ها را به‌صورت بازگشتی حل کن و پاسخ‌ها را ترکیب کن. زمان اجرا از یک رابطهٔ بازگشتی پیروی می‌کند و قضیهٔ اصلی رابطه‌های رایج را فوراً حل می‌کند.",
        )}
      </ModuleHeader>

      <Section mod={mod} num="3.1" title={L("Merge sort", "مرتب‌سازی ادغامی (Merge Sort)")}
        lead={L("Split in half, sort each half, merge the two sorted halves in linear time: T(n) = 2T(n/2) + Θ(n).", "به دو نیم تقسیم کن، هر نیمه را مرتب کن و دو نیمهٔ مرتب را در زمان خطی ادغام کن: T(n) = 2T(n/2) + Θ(n).")}>
        <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
          <CodeBlock code={MERGE} />
          <MergeTree />
        </div>
        <div className="flex justify-end">
          <Segmented value={algo} onChange={setAlgo} color={mod.hex} options={[{ value: "merge", label: L("Merge", "ادغامی") }, { value: "quick", label: L("Quick", "سریع") }]} />
        </div>
        <SortLab key={algo} algos={[algo]} initial={algo} color={mod.hex} />
      </Section>

      <Section mod={mod} num="3.2" title={L("Solving recurrences with the master theorem", "حل روابط بازگشتی با قضیهٔ اصلی")}
        lead={L(
          "Compare the combine cost nᵏ with n^(log_b a), the number of leaves in the recursion tree. Whichever grows faster wins; if they tie, every level contributes equally and a log n factor appears.",
          "هزینهٔ ترکیب nᵏ را با n^(log_b a)، یعنی تعداد برگ‌های درخت بازگشت، مقایسه کنید. هر کدام سریع‌تر رشد کند برنده است؛ اگر برابر باشند همهٔ سطح‌ها سهم یکسان دارند و یک ضریب log n ظاهر می‌شود.",
        )}>
        <MasterTheorem />
        <Callout title={L("When the combine cost is not a power of n", "وقتی هزینهٔ ترکیب توانی از n نیست")} tone="note">
          {L("For T(n) = a·T(n/b) + f(n), compare f(n) with n^(log_b a): if n^(log_b a) is polynomially larger, T(n) = Θ(n^(log_b a)); if f(n) is, T(n) = Θ(f(n)); if f(n) = Θ(n^(log_b a)·logᵏ n), T(n) = Θ(n^(log_b a)·logᵏ⁺¹ n). So 4T(n/2) + log n = Θ(n²), 3T(n/4) + n log n = Θ(n log n) since n^0.79 < n log n, and 2T(n/2) + n log n = Θ(n log² n) with k = 1.", "برای T(n) = a·T(n/b) + f(n)، تابع f(n) را با n^(log_b a) مقایسه کنید: اگر n^(log_b a) به‌طور چندجمله‌ای بزرگ‌تر باشد T(n) = Θ(n^(log_b a))؛ اگر f(n) بزرگ‌تر باشد T(n) = Θ(f(n))؛ و اگر f(n) = Θ(n^(log_b a)·logᵏ n) باشد T(n) = Θ(n^(log_b a)·logᵏ⁺¹ n). پس 4T(n/2) + log n = Θ(n²)، و چون n^0.79 < n log n داریم 3T(n/4) + n log n = Θ(n log n)، و با k = 1 داریم 2T(n/2) + n log n = Θ(n log² n).")}
          <div className="mt-2">{L("Two general methods work where the theorem does not: substitution (guess the form, prove it by induction and find the constants) and the recursion tree (sum the cost level by level; merge sort has lg n + 1 levels of cn each).", "دو روش کلی جایی که قضیه کار نمی‌کند جواب می‌دهند: جایگذاری (شکل پاسخ را حدس بزنید، با استقرا ثابت کنید و ثابت‌ها را بیابید) و درخت بازگشت (هزینه را سطح‌به‌سطح جمع کنید؛ مرتب‌سازی ادغامی lg n + 1 سطح دارد که هر کدام cn هزینه دارند).")}</div>
        </Callout>
        <Strassen />
        <StrassenStep />
      </Section>

      <Section mod={mod} num="3.3" title={L("Multiplying large integers", "ضرب اعداد صحیح بزرگ")}
        lead={L(
          "Numbers too long for a machine word are multiplied digit by digit. Splitting each into a high and a low half turns one n-digit product into smaller ones, and saving one of the four products changes the exponent.",
          "اعدادی که در یک کلمهٔ ماشین جا نمی‌شوند رقم‌به‌رقم ضرب می‌شوند. تقسیم هر عدد به نیمهٔ بالا و پایین، یک ضرب n رقمی را به چند ضرب کوچک‌تر تبدیل می‌کند و حذف یکی از چهار ضرب، توان را عوض می‌کند.",
        )}>
        <BigMul />
      </Section>

      <Section mod={mod} num="3.4" title={L("Recursion without halving: Tower of Hanoi", "بازگشت بدون نصف کردن: برج هانوی")}
        lead={L(
          "Move n−1 disks out of the way, move the largest, move the n−1 back on top: T(n) = 2T(n−1) + 1 = 2ⁿ − 1. The subproblem shrinks by one, not by half, so the master theorem does not apply and the cost is exponential. Hanoi is not on the slides: it is here for C++ project 10.",
          "n−1 دیسک را کنار بگذار، بزرگ‌ترین را جابه‌جا کن و n−1 دیسک را دوباره رویش بگذار: T(n) = 2T(n−1) + 1 = 2ⁿ − 1. زیرمسئله یکی کوچک‌تر می‌شود نه نصف، پس قضیهٔ اصلی کاربرد ندارد و هزینه نمایی است. برج هانوی در اسلایدها نیست و برای پروژهٔ ۱۰ ++C اینجا آمده است.",
        )}>
        <HanoiLab color={mod.hex} />
        <Callout title={L("Three solvers, one answer", "سه حل‌کننده، یک پاسخ")} tone="idea">
          {L(
            "Project 10 computes the move list recursively, with an explicit stack, and with a closed formula (the disk to move at step i is the number of trailing zero bits of i, plus one). Its tests pin the three against each other move for move; switch the solver above and the animation is identical.",
            "پروژهٔ ۱۰ فهرست حرکت‌ها را به سه روش می‌سازد: بازگشتی، با پشتهٔ صریح و با فرمول بسته (دیسکِ گام i برابر تعداد صفرهای انتهایی i در مبنای دو به‌علاوهٔ یک است). تست‌هایش این سه را حرکت‌به‌حرکت با هم مقایسه می‌کنند؛ حل‌کنندهٔ بالا را عوض کنید و می‌بینید نمایش یکسان است.",
          )}
        </Callout>
      </Section>
    </div>
  );
}
