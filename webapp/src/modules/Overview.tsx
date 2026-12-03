import { useState } from "react";
import { Callout, ModuleHeader, Panel, Section, Segmented } from "../components/ui";
import { CourseMap } from "../components/CourseMap";
import { useLang, type Txt } from "../lib/i18n";
import { getModule, type ModuleId } from "../lib/theme";

type Rep = "unsorted" | "sorted" | "list" | "bst";
const OPS: { op: Txt; cost: Record<Rep, string> }[] = [
  { op: ["search(x)", "جستجو(x)"], cost: { unsorted: "O(n)", sorted: "O(log n)", list: "O(n)", bst: "O(h)" } },
  { op: ["insert(x)", "درج(x)"], cost: { unsorted: "O(1)", sorted: "O(n)", list: "O(1)", bst: "O(h)" } },
  { op: ["delete(x)", "حذف(x)"], cost: { unsorted: "O(n)", sorted: "O(n)", list: "O(n)", bst: "O(h)" } },
  { op: ["minimum()", "کمینه()"], cost: { unsorted: "O(n)", sorted: "O(1)", list: "O(n)", bst: "O(h)" } },
  { op: ["list in order", "فهرست مرتب"], cost: { unsorted: "O(n log n)", sorted: "O(n)", list: "O(n log n)", bst: "O(n)" } },
];
const REPS: { v: Rep; t: Txt; note: Txt }[] = [
  { v: "unsorted", t: ["Unsorted array", "آرایهٔ نامرتب"], note: ["Append at the end; every search scans.", "درج در انتها؛ هر جستجو کل آرایه را می‌پیماید."] },
  { v: "sorted", t: ["Sorted array", "آرایهٔ مرتب"], note: ["Binary search is fast, but inserting shifts up to n items.", "جستجوی دودویی سریع است، اما درج تا n عنصر را جابه‌جا می‌کند."] },
  { v: "list", t: ["Linked list", "لیست پیوندی"], note: ["Insert at the head in O(1); no random access, so no binary search.", "درج در ابتدا O(1) است؛ دسترسی تصادفی ندارد، پس جستجوی دودویی ممکن نیست."] },
  { v: "bst", t: ["Search tree", "درخت جستجو"], note: ["Everything costs the height h: log n if balanced, n if not (chapter 6).", "هزینهٔ همه‌چیز ارتفاع h است: اگر متوازن باشد log n و وگرنه n (فصل ۶)."] },
];

/** One ADT (a dynamic set), four representations: the operations stay, the costs move. */
function AdtTable() {
  const { L, tx } = useLang();
  const [rep, setRep] = useState<Rep>("sorted");
  return (
    <Panel
      title={L("One ADT, four representations", "یک نوع دادهٔ مجرد، چهار پیاده‌سازی")}
      right={<Segmented value={rep} onChange={setRep} options={REPS.map((r) => ({ value: r.v, label: tx(r.t) }))} />}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_1.2fr]">
        <table className="w-full text-sm">
          <tbody>
            {OPS.map((o) => (
              <tr key={o.op[0]}>
                <td className="border-b border-line py-2 font-mono text-mute">{tx(o.op)}</td>
                <td className="border-b border-line py-2 text-end font-mono font-semibold text-ink">{o.cost[rep]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm leading-relaxed text-mute">
          {tx(REPS.find((r) => r.v === rep)!.note)}{" "}
          {L(
            "The caller sees the same five operations in every case: that separation of what from how is exactly what an abstract data type promises.",
            "کاربر در همهٔ حالت‌ها همین پنج عمل را می‌بیند: جدا کردن «چه» از «چگونه» دقیقاً همان قولی است که نوع دادهٔ مجرد می‌دهد.",
          )}
        </p>
      </div>
    </Panel>
  );
}

export default function Overview({ go }: { go: (id: ModuleId) => void }) {
  const mod = getModule("overview");
  const { L } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "A data structure is a way of organising data so that the operations a program needs are cheap. An algorithm is a finite list of precise steps that turns an input into an output. This app walks the course outline (analysis, sorting, divide and conquer, lists, trees, heaps, graphs) and lets you run every algorithm step by step.",
          "داده‌ساختار روشی برای سازمان‌دهی داده‌هاست تا عمل‌هایی که برنامه لازم دارد ارزان انجام شوند. الگوریتم فهرستی متناهی از گام‌های دقیق است که ورودی را به خروجی تبدیل می‌کند. این برنامه سرفصل‌های درس (تحلیل، مرتب‌سازی، تقسیم و حل، لیست‌ها، درخت‌ها، هرم و گراف) را دنبال می‌کند و اجازه می‌دهد هر الگوریتم را گام‌به‌گام اجرا کنید.",
        )}
      </ModuleHeader>

      <Section mod={mod} num="0.1" title={L("Data, ADTs and representations", "داده، نوع دادهٔ مجرد و نمایش")}
        lead={L(
          "An abstract data type (ADT) lists the data and the operations on it, and says nothing about how they are carried out. Choosing a data structure is choosing that how, and the choice decides which operations are fast.",
          "نوع دادهٔ مجرد (ADT) فقط داده‌ها و اعمال روی آن‌ها را مشخص می‌کند و دربارهٔ نحوهٔ اجرا چیزی نمی‌گوید. انتخاب داده‌ساختار یعنی انتخاب همین «نحوه»، و این انتخاب تعیین می‌کند کدام عمل‌ها سریع باشند.",
        )}>
        <AdtTable />
      </Section>

      <Section mod={mod} num="0.2" id="map" title={L("The route through the course", "مسیر درس")}
        lead={L(
          "Each arrow points from a chapter to one that builds on it. The numbers give one valid order; any order that follows the arrows works too.",
          "هر پیکان از یک فصل به فصلی می‌رود که بر پایهٔ آن ساخته شده است. شماره‌ها یک ترتیب معتبر را نشان می‌دهند؛ هر ترتیبی که از پیکان‌ها پیروی کند هم درست است.",
        )}>
        <CourseMap go={go} />
        <Callout title={L("Where the C++ is", "کد ++C کجاست")} tone="note">
          {L(
            "The visualizers here are TypeScript so they run in any browser. The ten full projects in this repository are C++20 with GoogleTest suites and benchmarks; chapter 09 shows each of them and points to its folder.",
            "نمایش‌های این برنامه با TypeScript نوشته شده‌اند تا در هر مرورگری اجرا شوند. ده پروژهٔ کامل این مخزن با ++C20 همراه با تست‌های GoogleTest و بنچمارک نوشته شده‌اند؛ فصل ۰۹ هر کدام را نشان می‌دهد و به پوشه‌اش ارجاع می‌دهد.",
          )}
        </Callout>
      </Section>
    </div>
  );
}
