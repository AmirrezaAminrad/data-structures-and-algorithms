import { useMemo, useState } from "react";
import { Callout, ModuleHeader, Panel, Section, Slider } from "../components/ui";
import { CodeBlock } from "../components/viz";
import { useLang } from "../lib/i18n";
import { randomArray, sortTrace } from "../lib/sorts";
import { C, getModule } from "../lib/theme";
import { SortLab } from "./widgets/SortLab";

const SELECTION = `// slide 12
for (i = 0; i < n; i++) {
  Examine list[i] to list[n-1] and suppose that
  the smallest integer is at list[min];
  Interchange list[i] and list[min];
}

// the same, written out in C
for (i = 0; i < n - 1; i++) {
  min = i;
  for (j = i + 1; j < n; j++)
    if (list[j] < list[min]) min = j;
  swap(list[i], list[min]);   // list[0..i] is now final
}`;

// slide 48, line for line
const INSERTION = `INSERTION-SORT(A, n)
1  for i = 2 to n
2      key = A[i]
3      // Insert A[i] into the sorted subarray A[1 : i-1].
4      j = i - 1
5      while j > 0 and A[j] > key
6          A[j + 1] = A[j]
7          j = j - 1
8      A[j + 1] = key`;

/** Insertion sort's three cases on the same n: comparisons measured, not assumed. */
function InsertionCases() {
  const { L } = useLang();
  const [n, setN] = useState(20);
  const rows = useMemo(() => {
    const sorted = Array.from({ length: n }, (_, i) => i + 1);
    const avg = Array.from({ length: 30 }, (_, s) => sortTrace("insertion", randomArray(n, s + 1, 1000)).at(-1)!.cmps);
    return [
      { name: L("Best: already sorted", "بهترین: از قبل مرتب"), v: sortTrace("insertion", sorted).at(-1)!.cmps, f: n - 1, fs: "n − 1", c: C.done },
      // expected comparisons = expected inversions n(n−1)/4, plus one stopping comparison per key unless it reaches the front
      { name: L("Average: random (30 runs)", "متوسط: تصادفی (۳۰ اجرا)"), v: Math.round(avg.reduce((a, b) => a + b) / avg.length),
        f: Math.round((n * (n - 1)) / 4 + n - Array.from({ length: n }, (_, k) => 1 / (k + 1)).reduce((a, b) => a + b)), fs: "≈ n(n−1)/4 + n − Hₙ", c: C.compare },
      { name: L("Worst: reversed", "بدترین: معکوس"), v: sortTrace("insertion", [...sorted].reverse()).at(-1)!.cmps, f: (n * (n - 1)) / 2, fs: "n(n−1)/2", c: C.swap },
    ];
  }, [n, L]);
  const max = Math.max(...rows.map((r) => r.v));
  return (
    <Panel title={L("Insertion sort: best, average and worst case", "مرتب‌سازی درجی: بهترین، متوسط و بدترین حالت")}>
      <Slider label="n" value={n} min={4} max={80} onChange={setN} />
      <div className="mt-4 space-y-3">
        {rows.map((r) => (
          <div key={r.fs}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-mute">{r.name}</span>
              <span className="font-mono text-ink">
                {r.v} <span className="text-dim">({r.fs} = {r.f})</span>
              </span>
            </div>
            <div className="h-3 rounded-full bg-bg/60">
              <div className="h-3 rounded-full transition-[width] duration-300" style={{ width: `${(r.v / max) * 100}%`, background: r.c }} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export default function Sorting() {
  const mod = getModule("sorting");
  const { L } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "Sorting is the course's running example: it is easy to state, it has many solutions, and those solutions differ wildly in cost. Every animation below counts its own comparisons, so the formulas from the analysis chapter can be checked against real runs.",
          "مرتب‌سازی مثال همیشگی این درس است: صورت مسئله ساده است، راه‌حل‌های زیادی دارد و هزینهٔ این راه‌حل‌ها بسیار متفاوت است. هر نمایش زیر تعداد مقایسه‌های خودش را می‌شمارد تا فرمول‌های فصل تحلیل را بتوان با اجرای واقعی سنجید.",
        )}
      </ModuleHeader>

      <Section
        mod={mod}
        num="2.1"
        title={L("Selection sort: the slides' first algorithm", "مرتب‌سازی انتخابی: اولین الگوریتم اسلایدها")}
        lead={L(
          "Find the smallest of the unsorted part and swap it to the front. The inner loop always scans to the end, so the comparison count is n(n−1)/2 for every input, sorted or not.",
          "کوچک‌ترین عنصرِ بخشِ مرتب‌نشده را پیدا کن و آن را به ابتدا ببر. حلقهٔ داخلی همیشه تا انتها می‌رود، پس تعداد مقایسه‌ها برای هر ورودی، مرتب یا نامرتب، n(n−1)/2 است.",
        )}
      >
        <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
          <CodeBlock code={SELECTION} />
          <Callout title={L("Try it", "امتحان کنید")} tone="note">
            {L(
              "Pick Selection below, then load a Sorted array: the comparison count does not drop. That is the difference between an algorithm whose cost depends only on n and one whose cost depends on the input itself.",
              "در نمایش زیر «انتخابی» را انتخاب کنید و یک آرایهٔ مرتب بارگذاری کنید: تعداد مقایسه‌ها کم نمی‌شود. فرق الگوریتمی که هزینه‌اش فقط به n بستگی دارد با الگوریتمی که به خودِ ورودی بستگی دارد همین است.",
            )}
          </Callout>
        </div>
      </Section>

      <Section
        mod={mod}
        num="2.2"
        title={L("Insertion sort", "مرتب‌سازی درجی (Insertion Sort)")}
        lead={L(
          "Like sorting a hand of cards: take the next card (the key) and slide it left past every larger card. A sorted input never slides, so the best case is linear; a reversed input slides every key all the way, so the worst case is quadratic.",
          "مثل مرتب کردن کارت‌های بازی در دست: کارت بعدی (کلید) را بردار و آن را از کنار هر کارت بزرگ‌تر به چپ ببر. در ورودی مرتب هیچ جابه‌جایی رخ نمی‌دهد و بهترین حالت خطی است؛ در ورودی معکوس هر کلید تا ابتدا می‌رود و بدترین حالت درجه دو است.",
        )}
      >
        <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
          <CodeBlock code={INSERTION} />
          <InsertionCases />
        </div>
      </Section>

      <Section
        mod={mod}
        num="2.3"
        title={L("Five sorts, one input", "پنج روش، یک ورودی")}
        lead={L(
          "Edit the array or load a preset, then compare. Merge sort and quicksort are divide-and-conquer algorithms; the next chapter analyses why merge sort needs only about n·log₂n comparisons. Bubble sort is not on the slides (it comes from project 03), and quicksort is only named in slide 58's list of divide-and-conquer examples.",
          "آرایه را ویرایش کنید یا یکی از حالت‌های آماده را بارگذاری کنید و مقایسه کنید. مرتب‌سازی ادغامی و سریع از روش تقسیم و حل استفاده می‌کنند؛ فصل بعد نشان می‌دهد چرا مرتب‌سازی ادغامی فقط حدود n·log₂n مقایسه لازم دارد. مرتب‌سازی حبابی در اسلایدها نیست (از پروژهٔ ۰۳ آمده است) و مرتب‌سازی سریع فقط در فهرست نمونه‌های تقسیم و حل در اسلاید ۵۸ نام برده شده است.",
        )}
      >
        <SortLab color={mod.hex} />
        <Callout title={L("Quicksort's worst case", "بدترین حالت مرتب‌سازی سریع")} tone="warn">
          {L(
            "This quicksort always uses the last element as pivot. On a Sorted or Reversed input every partition is maximally lopsided and the count jumps to n(n−1)/2, worse than merge sort. Random pivots make that unlikely; they do not make it impossible.",
            "این پیاده‌سازی همیشه آخرین عنصر را محور می‌گیرد. در ورودی مرتب یا معکوس هر افراز کاملاً نامتوازن است و تعداد مقایسه‌ها به n(n−1)/2 می‌رسد که از ادغامی بدتر است. انتخاب تصادفی محور این حالت را نامحتمل می‌کند، نه ناممکن.",
          )}
        </Callout>
      </Section>
    </div>
  );
}
