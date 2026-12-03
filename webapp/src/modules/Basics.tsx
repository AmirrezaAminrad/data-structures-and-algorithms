import { useMemo, useState } from "react";
import { Button, Callout, ModuleHeader, Panel, Section, Segmented, Slider, Stat, Switch } from "../components/ui";
import { ArrayBars, Cells, CodeBlock, PlayerBar, usePlayer } from "../components/viz";
import { GROWTH, LOOPS, harmonic, hires } from "../lib/analysis";
import { useLang } from "../lib/i18n";
import { binarySearch, randomArray, sequentialSearch } from "../lib/sorts";
import { C, getModule } from "../lib/theme";

// slide 13: recursive, with a three-way COMPARE
const BINSEARCH = `int binsearch(int list[], int searchnum, int left, int right)
{
/* search list[0] <= list[1] <= ... <= list[n-1] for searchnum.
   Return its position if found. Otherwise return -1 */
  int middle;
  if (left <= right) {
    middle = (left + right) / 2;
    switch (COMPARE(list[middle], searchnum)) {
      case -1: return
        binsearch(list, searchnum, middle + 1, right);
      case 0: return middle;
      case 1: return
        binsearch(list, searchnum, left, middle - 1);
    }
  }
  return -1;
}`;

function SearchLab() {
  const { L } = useLang();
  const mod = getModule("basics");
  const [n, setN] = useState(24);
  const arr = useMemo(() => [...new Set(randomArray(n * 2, 5, 99))].slice(0, n).sort((a, b) => a - b), [n]);
  const [x, setX] = useState(arr[Math.floor(arr.length * 0.7)] ?? 0);
  const [kind, setKind] = useState<"seq" | "bin">("bin");
  const frames = useMemo(() => (kind === "seq" ? sequentialSearch(arr, x) : binarySearch(arr, x)), [kind, arr, x]);
  const p = usePlayer(frames, 2);
  const f = p.f;
  return (
    <Panel
      title={L("Sequential vs binary search", "جستجوی ترتیبی در برابر دودویی")}
      right={<Segmented value={kind} onChange={setKind} color={mod.hex} options={[{ value: "seq", label: L("Sequential", "ترتیبی") }, { value: "bin", label: L("Binary", "دودویی") }]} />}
    >
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Slider label="n" value={n} min={4} max={40} onChange={setN} color={mod.hex} />
        <label className="block text-xs text-mute">
          {L("Search for x =", "جستجوی x =")}
          <select dir="ltr" value={x} onChange={(e) => setX(Number(e.target.value))} className="ms-2 rounded-md border border-line bg-bg px-2 py-1 font-mono text-ink">
            {[...arr, 100].map((v) => (
              <option key={v} value={v}>{v === 100 ? L("100 (absent)", "۱۰۰ (موجود نیست)") : v}</option>
            ))}
          </select>
        </label>
      </div>
      <Cells
        a={arr}
        w={34}
        base={kind === "seq" ? 1 : 0} // slide 14 indexes S[1..n] and returns 0 for "absent"; slide 13 uses list[0..n-1]
        colorOf={(i) => (i === f.found ? C.done : i === f.at ? C.compare : i >= f.lo && i <= f.hi ? undefined : "#3a404d")}
      />
      <div className="mt-4">
        <PlayerBar p={p} color={mod.hex} maxSpeed={10} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={L("Comparisons", "مقایسه‌ها")} value={f.steps} color={C.compare} />
        <Stat label={L("Worst, sequential", "بدترین، ترتیبی")} value={arr.length} sub="n" />
        <Stat label={L("Worst, binary", "بدترین، دودویی")} value={Math.floor(Math.log2(arr.length)) + 1} sub="⌊log₂ n⌋ + 1" />
      </div>
    </Panel>
  );
}

function LoopCounter() {
  const { L } = useLang();
  const mod = getModule("basics");
  const [id, setId] = useState(LOOPS[1].id);
  const [n, setN] = useState(16);
  const ex = LOOPS.find((l) => l.id === id)!;
  const count = ex.count(n);
  return (
    <Panel title={L("How many times does the basic operation run?", "دستور مبنایی چند بار اجرا می‌شود؟")}
      right={<Segmented value={id} onChange={setId} color={mod.hex} options={LOOPS.map((l, i) => ({ value: l.id, label: String(i + 1) }))} />}>
      <div className="grid gap-5 lg:grid-cols-2">
        <CodeBlock code={ex.code} />
        <div className="space-y-4">
          <Slider label="n" value={n} min={1} max={id === "matrix" ? 40 : 200} onChange={setN} color={mod.hex} />
          <div className="grid grid-cols-2 gap-3">
            <Stat label={L("Counted by running it", "شمارش با اجرا")} value={count.toLocaleString("en")} color={mod.hex} />
            <Stat label={L("Closed form", "فرمول بسته")} value={ex.formula(n).toLocaleString("en")} sub={<span dir="ltr">{ex.formulaText}</span>} />
          </div>
          <div className="text-sm text-mute">
            {L("Order of growth:", "مرتبهٔ رشد:")} <span className="font-mono font-semibold text-ink">{ex.order}</span>
          </div>
        </div>
      </div>
    </Panel>
  );
}

/** Growth chart with linear/log axes (slide 40). */
function GrowthChart() {
  const { L } = useLang();
  const [n, setN] = useState(20);
  const [log, setLog] = useState(true);
  const W = 640, H = 260, P = 34;
  const ys = GROWTH.map((g) => Array.from({ length: n }, (_, i) => g.f(i + 1)));
  const top = Math.max(...ys.flat());
  const Y = (v: number) => H - P - (log ? Math.log10(Math.max(v, 1)) / Math.log10(Math.max(top, 10)) : v / top) * (H - 2 * P);
  const X = (i: number) => P + (i / Math.max(1, n - 1)) * (W - 2 * P);
  const [hover, setHx] = useState<number | null>(null); // hovered index into ys[k]
  const hx = hover === null ? null : Math.min(hover, n - 1); // n may shrink after a touch
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W;
    setHx(Math.min(n - 1, Math.max(0, Math.round(((x - P) / (W - 2 * P)) * (n - 1)))));
  };
  const fmt = (v: number) => (v < 100 ? String(+v.toFixed(1)) : v < 1e6 ? Math.round(v).toLocaleString("en") : v.toExponential(1));
  return (
    <Panel title={L("Orders of growth", "مرتبه‌های رشد")}>
      <div className="mb-3 flex flex-wrap items-center gap-6">
        <div className="w-56"><Slider label="n" value={n} min={4} max={60} onChange={setN} /></div>
        <Switch on={log} onChange={setLog} label={L("Logarithmic y-axis", "محور y لگاریتمی")} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHx(null)}>
        <line x1={P} y1={H - P} x2={W - P} y2={H - P} stroke={C.line} />
        <line x1={P} y1={P} x2={P} y2={H - P} stroke={C.line} />
        <text x={W - P} y={H - 10} textAnchor="end" fontSize={11} fill={C.dim}>n</text>
        {GROWTH.map((g, k) => (
          <g key={g.name}>
            <polyline fill="none" stroke={g.color} strokeWidth={2} points={ys[k].map((v, i) => `${X(i)},${Math.max(P - 6, Y(v))}`).join(" ")} />
            <text x={W - P + 4} y={Math.max(P, Math.min(H - P, Y(ys[k][n - 1])))} fontSize={11} fill={g.color}>{g.name}</text>
          </g>
        ))}
        {hx !== null && (
          <g pointerEvents="none">
            <line x1={X(hx)} y1={P - 6} x2={X(hx)} y2={H - P} stroke={C.dim} strokeDasharray="3 3" />
            {GROWTH.map((g, k) => <circle key={g.name} cx={X(hx)} cy={Math.max(P - 6, Y(ys[k][hx]))} r={3} fill={g.color} />)}
            {/* readout flips to the left of the line past the middle so it never runs off the chart */}
            <g fontSize={11} textAnchor={hx > (n - 1) / 2 ? "end" : "start"} stroke={C.body} strokeWidth={4} strokeLinejoin="round" paintOrder="stroke">
              {GROWTH.map((g, k) => (
                <text key={g.name} x={X(hx) + (hx > (n - 1) / 2 ? -8 : 8)} y={P + 6 + k * 14} fill={g.color}>{g.name} = {fmt(ys[k][hx])}</text>
              ))}
            </g>
          </g>
        )}
      </svg>
      <p className="mt-2 text-xs text-dim">
        {L("At n = 60, 2ⁿ is already about 10¹⁸: no constant factor rescues an exponential algorithm.", "در n = ۶۰ مقدار 2ⁿ حدود ۱۰¹⁸ است: هیچ ضریب ثابتی الگوریتم نمایی را نجات نمی‌دهد.")}
      </p>
    </Panel>
  );
}

/** Slide 41: f(n) = 4n² + 100n + 500 is O(n²): find c and n₀ with f(n) ≤ c·n² for all n ≥ n₀. */
function BigOProof() {
  const { L } = useLang();
  const [c, setC] = useState(5);
  const [n0, setN0] = useState(10);
  const f = (n: number) => 4 * n * n + 100 * n + 500;
  const N = 140, W = 640, H = 220, P = 30;
  const top = Math.max(f(N), c * N * N);
  const X = (n: number) => P + (n / N) * (W - 2 * P), Y = (v: number) => H - P - (v / top) * (H - 2 * P);
  const firstBad = Array.from({ length: N - n0 + 1 }, (_, i) => n0 + i).find((n) => f(n) > c * n * n);
  const ok = firstBad === undefined && 4 < c; // c > 4 is needed for the bound to hold forever
  const line = (g: (n: number) => number) => Array.from({ length: N }, (_, i) => `${X(i + 1)},${Y(g(i + 1))}`).join(" ");
  return (
    <Panel title={L("Proving f(n) = O(n²)", "اثبات f(n) = O(n²)")}>
      <p className="mb-3 font-mono text-sm text-ink" dir="ltr">f(n) = 4n² + 100n + 500 ≤ c · n² {L("for all", "برای همهٔ")} n ≥ n₀ ?</p>
      <div className="mb-3 grid gap-4 sm:grid-cols-2">
        <Slider label="c" value={c} min={1} max={604} onChange={setC} color={C.pivot} />
        <Slider label="n₀" value={n0} min={1} max={120} onChange={setN0} color={C.compare} />
      </div>
      <Button onClick={() => (setC(604), setN0(1))}>{L("Slide 41's choice: n₀ = 1, c = 4 + 100 + 500 = 604", "انتخاب اسلاید ۴۱: n₀ = 1 و c = 4 + 100 + 500 = 604")}</Button>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full">
        <rect x={X(n0)} y={P} width={W - P - X(n0)} height={H - 2 * P} fill={ok ? "#34d39914" : "#fb718514"} />
        <line x1={X(n0)} y1={P} x2={X(n0)} y2={H - P} stroke={C.compare} strokeDasharray="4 4" />
        <polyline fill="none" stroke={C.cur} strokeWidth={2} points={line(f)} />
        <polyline fill="none" stroke={C.pivot} strokeWidth={2} points={line((n) => c * n * n)} />
        <text x={X(N) - 4} y={Y(f(N)) - 6} textAnchor="end" fontSize={11} fill={C.cur}>f(n)</text>
        <text x={X(N) - 4} y={Y(c * N * N) + 14} textAnchor="end" fontSize={11} fill={C.pivot}>c·n²</text>
      </svg>
      <div className={ok ? "mt-2 text-sm text-good" : "mt-2 text-sm text-bad"}>
        {ok
          ? L(`Holds: for every n ≥ ${n0}, f(n) ≤ ${c}n². So f(n) = O(n²).`, `برقرار است: برای هر n ≥ ${n0} داریم f(n) ≤ ${c}n². پس f(n) = O(n²).`)
          : c <= 4
            ? L("Fails for large n whatever n₀ is: with c ≤ 4 the 100n + 500 part always wins eventually.", "برای n بزرگ، هر n₀ که باشد، برقرار نیست: با c ≤ ۴ بخش 100n + 500 همیشه سرانجام برنده است.")
            : L(`Fails at n = ${firstBad}. Increase c or n₀.`, `در n = ${firstBad} برقرار نیست. c یا n₀ را بزرگ‌تر کنید.`)}
      </div>
    </Panel>
  );
}

/** Slides 42-44: the strict bounds o and ω, and how the five notations compare (like ≤, ≥, =, <, > on numbers). */
function NotationTable() {
  const { L } = useLang();
  const rows: [string, string, string][] = [
    ["f = O(g)", "a ≤ b", "∃ c, n₀: 0 ≤ f(n) ≤ c·g(n)"],
    ["f = Ω(g)", "a ≥ b", "∃ c, n₀: 0 ≤ c·g(n) ≤ f(n)"],
    ["f = Θ(g)", "a = b", "∃ c₁, c₂, n₀: c₁·g(n) ≤ f(n) ≤ c₂·g(n)"],
    ["f = o(g)", "a < b", "∀ c > 0 ∃ n₀: f(n) < c·g(n)   ⇔   f(n)/g(n) → 0"],
    ["f = ω(g)", "a > b", "∀ c > 0 ∃ n₀: c·g(n) < f(n)   ⇔   f(n)/g(n) → ∞"],
  ];
  return (
    <Panel title={L("Five notations, five comparisons", "پنج نماد، پنج مقایسه")}>
      <table dir="ltr" className="w-full font-mono text-sm">
        <thead><tr className="text-xs text-dim"><th className="pb-1 text-start">{L("notation", "نماد")}</th><th className="pb-1 text-start">{L("like", "مانند")}</th><th className="pb-1 text-start">{L("definition", "تعریف")}</th></tr></thead>
        <tbody>
          {rows.map(([n, like, def]) => (
            <tr key={n}><td className="border-t border-line py-1.5 pe-3 text-ink">{n}</td><td className="border-t border-line py-1.5 pe-3 text-mute">{like}</td><td className="border-t border-line py-1.5 text-mute">{def}</td></tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 grid gap-3 text-sm text-mute sm:grid-cols-2">
        <div><span className="font-semibold text-ink">{L("Transitive", "تعدی")}</span>{L(": all five. f = O(g) and g = O(h) give f = O(h).", ": هر پنج نماد. از f = O(g) و g = O(h) نتیجه می‌شود f = O(h).")}</div>
        <div><span className="font-semibold text-ink">{L("Reflexive", "بازتابی")}</span>{L(": f = O(f), f = Ω(f), f = Θ(f), but never f = o(f).", ": f = O(f)، f = Ω(f) و f = Θ(f)، ولی هرگز f = o(f).")}</div>
        <div><span className="font-semibold text-ink">{L("Symmetric", "تقارن")}</span>{L(": f = Θ(g) ⇔ g = Θ(f).", ": f = Θ(g) ⇔ g = Θ(f).")}</div>
        <div><span className="font-semibold text-ink">{L("Transpose symmetry", "ترانهادهٔ تقارن")}</span>{L(": f = O(g) ⇔ g = Ω(f), and f = o(g) ⇔ g = ω(f).", ": f = O(g) ⇔ g = Ω(f) و f = o(g) ⇔ g = ω(f).")}</div>
      </div>
      <p className="mt-3 text-xs text-dim">{L("Where the analogy breaks: two numbers always compare, two functions need not. n and n^(1+sin n) are neither O nor Ω of each other.", "جایی که شباهت می‌شکند: دو عدد همیشه قابل مقایسه‌اند، ولی دو تابع نه. n و n^(1+sin n) نه O یکدیگرند و نه Ω.")}</p>
    </Panel>
  );
}

const HIRE = `HIRE-ASSISTANT(n)
  best = 0        // dummy, worse than all
  for i = 1 to n
    interview i
    if i is better than best
      best = i
      hire i`;

const shuffled = (n: number) => {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Slides 54-56: count the hires, not the running time. */
function HireLab() {
  const { L } = useLang();
  const mod = getModule("basics");
  const [n, setN] = useState(20);
  const [q, setQ] = useState(() => shuffled(20));
  const hired = new Set(hires(q));
  const avg = useMemo(() => Array.from({ length: 2000 }, () => hires(shuffled(n)).length).reduce((a, b) => a + b, 0) / 2000, [n]);
  const resize = (m: number) => (setN(m), setQ(shuffled(m)));
  return (
    <Panel title={L("How many times do we hire?", "چند بار استخدام می‌کنیم؟")}>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-56"><Slider label={L("n candidates", "n داوطلب")} value={n} min={5} max={40} onChange={resize} color={mod.hex} /></div>
        <Button onClick={() => setQ(shuffled(n))}>{L("Random order", "ترتیب تصادفی")}</Button>
        <Button onClick={() => setQ(Array.from({ length: n }, (_, i) => i + 1))}>{L("Worst: ascending", "بدترین: صعودی")}</Button>
        <Button onClick={() => setQ(Array.from({ length: n }, (_, i) => n - i))}>{L("Best: best first", "بهترین: بهترین اول")}</Button>
      </div>
      <ArrayBars a={q} height={120} colorOf={(i) => (hired.has(i) ? C.done : undefined)} sub={(i) => i + 1} />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={L("Hires, this order", "استخدام، این ترتیب")} value={hired.size} color={C.done} />
        <Stat label={L("Interviews", "مصاحبه‌ها")} value={n} sub={L("always n", "همیشه n")} />
        <Stat label={L("Mean of 2000 random orders", "میانگین ۲۰۰۰ ترتیب تصادفی")} value={avg.toFixed(2)} color={mod.hex} />
        <Stat label={<span dir="ltr">Hₙ = 1 + ½ + … + 1/n</span>} value={harmonic(n).toFixed(2)} sub={<span dir="ltr">≈ ln n + 0.58</span>} />
      </div>
      <p className="mt-3 text-xs text-dim">
        {L(
          "Bar height is a candidate's quality; green bars are the hires, the running maxima. The worst case hires all n, but in a random order candidate i is the best of the first i with probability 1/i, so the expected number of hires is Hₙ = Θ(log n) (the textbook's probabilistic analysis).",
          "ارتفاع هر ستون شایستگی داوطلب است و ستون‌های سبز استخدام‌ها، یعنی بیشینه‌های جاری. در بدترین حالت هر n نفر استخدام می‌شوند، ولی در ترتیب تصادفی داوطلب i با احتمال 1/i بهترینِ i نفر اول است، پس امید ریاضی تعداد استخدام‌ها Hₙ = Θ(log n) است (تحلیل احتمالاتی کتاب درسی).",
        )}
      </p>
    </Panel>
  );
}

export default function Basics() {
  const mod = getModule("basics");
  const { L } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "Before comparing algorithms we need a yardstick that ignores the machine: count how often the basic operation runs as a function of the input size n, then keep only the order of growth.",
          "پیش از مقایسهٔ الگوریتم‌ها به معیاری مستقل از ماشین نیاز داریم: تعداد اجرای دستور مبنایی را به‌صورت تابعی از اندازهٔ ورودی n بشماریم و فقط مرتبهٔ رشد آن را نگه داریم.",
        )}
      </ModuleHeader>

      <Section mod={mod} num="1.1" title={L("What makes something an algorithm", "شرایط الگوریتم")}
        lead={L("Five conditions from the slides: every algorithm must satisfy all of them.", "پنج شرط از اسلایدها که هر الگوریتمی باید همه را داشته باشد.")}>
        <div className="grid gap-3 sm:grid-cols-5">
          {[
            [L("Input", "ورودی"), L("zero or more quantities supplied from outside", "صفر یا چند مقدار که از بیرون داده می‌شود")],
            [L("Output", "خروجی"), L("at least one quantity is produced", "دست‌کم یک مقدار تولید می‌شود")],
            [L("Definiteness", "قطعیت"), L("every step is clear and unambiguous", "هر دستور روشن و بدون ابهام است")],
            [L("Finiteness", "متناهی بودن"), L("it stops after a finite number of steps", "پس از تعداد متناهی گام پایان می‌یابد")],
            [L("Effectiveness", "کارایی"), L("each step is basic enough to carry out by hand", "هر دستور آن‌قدر ساده است که با دست هم انجام‌شدنی باشد")],
          ].map(([t, d], i) => (
            <div key={i} className="rounded-xl border border-line bg-surface/60 p-3">
              <div className="font-semibold text-ink">{t}</div>
              <div className="mt-1 text-xs leading-relaxed text-dim">{d}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section mod={mod} num="1.2" title={L("Searching: the first analysis", "جستجو: نخستین تحلیل")}
        lead={L(
          "Sequential search checks items one by one: 1 comparison at best, n at worst. If x is in the array with probability p, equally likely in each place, the average is A(n) = n(1 − p/2) + p/2: (n + 1)/2 when x is surely there, 3n/4 + 1/4 when p = 1/2 (slides 36–37). Binary search halves a sorted range at each step, so it needs at most ⌊log₂ n⌋ + 1.",
          "جستجوی ترتیبی عناصر را یکی‌یکی بررسی می‌کند: در بهترین حالت ۱ مقایسه و در بدترین حالت n. اگر x با احتمال p در آرایه باشد و در هر خانه با احتمال برابر، حالت میانگین A(n) = n(1 − p/2) + p/2 است: اگر x حتماً باشد (n + 1)/2 و اگر p = 1/2 باشد 3n/4 + 1/4 (اسلایدهای ۳۶ و ۳۷). جستجوی دودویی در هر گام بازهٔ مرتب را نصف می‌کند، پس حداکثر ⌊log₂ n⌋ + 1 مقایسه لازم دارد.",
        )}>
        <div className="grid gap-5 lg:grid-cols-[1fr_1.5fr]">
          <CodeBlock code={BINSEARCH} />
          <SearchLab />
        </div>
      </Section>

      <Section mod={mod} num="1.3" title={L("Counting steps", "شمارش گام‌ها")}
        lead={L(
          "The slides' exercises: for each fragment, count how many times x = x + 1 runs. Slide n and check that the closed form matches a real count.",
          "تمرین‌های اسلایدها: برای هر قطعه کد بشمارید دستور x = x + 1 چند بار اجرا می‌شود. n را تغییر دهید و ببینید فرمول بسته با شمارش واقعی یکی است.",
        )}>
        <LoopCounter />
        <Callout title={L("Space complexity", "پیچیدگی فضا")} tone="note">
          <span dir="ltr" className="font-mono">S(P) = c + Sₚ(I)</span>
          {L(
            ": a fixed part c (code, simple variables, constants) plus a variable part that depends on the instance I, such as an array of size n or the recursion stack. Recursive binary search uses O(log n) stack space; the loop above uses O(1).",
            ": بخش ثابت c (کد، متغیرهای ساده، ثابت‌ها) به‌علاوهٔ بخش متغیری که به نمونهٔ I بستگی دارد، مثل آرایه‌ای با اندازهٔ n یا پشتهٔ بازگشت. جستجوی دودویی بازگشتی O(log n) فضای پشته می‌گیرد و حلقهٔ بالا O(1).",
          )}
        </Callout>
      </Section>

      <Section mod={mod} num="1.4" title={L("Asymptotic notation: O, Ω and Θ", "نمادهای مجانبی: O، Ω و Θ")}
        lead={L(
          "f(n) = O(g(n)) if some constant c and some n₀ make f(n) ≤ c·g(n) for every n ≥ n₀. Ω is the same with ≥, and Θ means both at once. Constants and lower-order terms drop out; only the shape of the curve remains.",
          "f(n) = O(g(n)) یعنی ثابت c و n₀ وجود دارند که برای هر n ≥ n₀ داشته باشیم f(n) ≤ c·g(n). نماد Ω همین تعریف با ≥ است و Θ یعنی هر دو با هم. ضرایب ثابت و جمله‌های مرتبهٔ پایین‌تر حذف می‌شوند و فقط شکل منحنی باقی می‌ماند.",
        )}>
        <BigOProof />
        <NotationTable />
        <GrowthChart />
      </Section>

      <Section mod={mod} num="1.5" title={L("Probabilistic analysis: the hiring problem", "تحلیل احتمالاتی: مسئلهٔ استخدام")}
        lead={L(
          "An agency sends one candidate a day. Interviewing costs a little, hiring costs a lot, and you always keep the best person seen so far. The analysis counts how often the expensive operation runs, exactly as step counting does: with m hires the cost is n·cᵢ + m·cₕ.",
          "یک مؤسسهٔ کاریابی هر روز یک داوطلب معرفی می‌کند. مصاحبه هزینهٔ کمی دارد و استخدام هزینهٔ زیادی، و شما همیشه بهترین فردی را که تاکنون دیده‌اید نگه می‌دارید. تحلیل، دفعات اجرای عمل پرهزینه را می‌شمارد، درست مثل شمارش گام‌ها: با m استخدام هزینه n·cᵢ + m·cₕ است.",
        )}>
        <div className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
          <CodeBlock code={HIRE} />
          <HireLab />
        </div>
      </Section>
    </div>
  );
}
