import type { ReactNode } from "react";
import { ModuleHeader, Panel, Section, Tag } from "../components/ui";
import { ArrowCue } from "../components/ui";
import { useLang, type Txt } from "../lib/i18n";
import { getModule, MODULES, type ModuleId } from "../lib/theme";
import { AutoLab, BloomLab, EditLab, HuffmanLab, RouteLab } from "./widgets/ProjectLabs";

interface Project {
  num: string;
  dir: string;
  title: Txt;
  what: Txt;
  result: Txt; // headline finding from the project's README
  lesson?: { id: ModuleId; anchor?: string };
  widget?: (color: string) => ReactNode;
}

const PROJECTS: Project[] = [
  { num: "01", dir: "01-shortest-paths", title: ["Shortest-path benchmark suite", "مجموعهٔ بنچمارک کوتاه‌ترین مسیر"],
    what: ["Dijkstra, Bellman-Ford, A* and Johnson's on one graph type, benchmarked across four graph families against anchored Big-O curves.", "دایکسترا، بلمن-فورد، A* و جانسون روی یک نوع گراف، با بنچمارک روی چهار خانوادهٔ گراف در برابر منحنی‌های Big-O."],
    result: ["Where reality diverges from theory: Bellman-Ford's early exit can beat heap-based Dijkstra, and A* loses to Dijkstra under a loose heuristic.", "جایی که واقعیت از نظریه جدا می‌شود: خروج زودهنگام بلمن-فورد می‌تواند از دایکسترای مبتنی بر هرم بهتر باشد و A* با تابع ابتکاری ضعیف از دایکسترا عقب می‌ماند."],
    lesson: { id: "graphs", anchor: "grid" } },
  { num: "02", dir: "02-dp-edit-distance", title: ["Edit distance, four ways", "فاصلهٔ ویرایشی به چهار روش"],
    what: ["One DP problem as naive recursion, memoized, tabulated and space-optimized, with measured time and memory.", "یک مسئلهٔ برنامه‌ریزی پویا به‌صورت بازگشت ساده، حافظه‌دار، جدولی و بهینه از نظر فضا، با زمان و حافظهٔ اندازه‌گیری‌شده."],
    result: ["About a 550× memory gap between the full table and the two-row version at n = 3200.", "حدود ۵۵۰ برابر اختلاف حافظه بین جدول کامل و نسخهٔ دوسطری در n = ۳۲۰۰."],
    widget: (c) => <EditLab color={c} /> },
  { num: "03", dir: "03-algorithm-visualizer", title: ["Algorithm visualizer", "نمایشگر الگوریتم"],
    what: ["Bubble, merge and quick sort plus BFS, DFS and Dijkstra on paintable weighted grids, each recording a step trace.", "مرتب‌سازی حبابی، ادغامی و سریع و BFS، DFS و دایکسترا روی شبکهٔ وزن‌دار قابل‌ویرایش، هر کدام با ثبت ردِ گام‌ها."],
    result: ["The C++ traces are pinned by tests to brute-force oracles; the same algorithms now drive the sorting and grid pages of this app.", "ردهای ++C با تست در برابر پیاده‌سازی‌های مرجع بررسی می‌شوند؛ همین الگوریتم‌ها اکنون صفحه‌های مرتب‌سازی و شبکهٔ این برنامه را می‌گردانند."],
    lesson: { id: "sorting" } },
  { num: "04", dir: "04-avl-tree", title: ["AVL tree with rotation visualizer", "درخت AVL با نمایش چرخش‌ها"],
    what: ["Full AVL insert and delete with the four rotation cases; invariants re-audited every 500 operations over a 20k-operation random sequence.", "درج و حذف کامل AVL با چهار حالت چرخش؛ ثابت‌ها هر ۵۰۰ عمل در یک دنبالهٔ تصادفی ۲۰ هزارتایی بازبینی می‌شوند."],
    result: ["Height stays within the 1.44·log₂n bound.", "ارتفاع زیر کران 1.44·log₂n می‌ماند."],
    lesson: { id: "bst" } },
  { num: "05", dir: "05-bloom-filter", title: ["Bloom filter", "فیلتر بلوم"],
    what: ["Space-efficient set membership with zero false negatives, built on the project's own BLAKE2b (verified against reference digests).", "عضویت در مجموعه با مصرف فضای کم و بدون منفی کاذب، بر پایهٔ پیاده‌سازی BLAKE2b خود پروژه (بررسی‌شده با خروجی‌های مرجع)."],
    result: ["Measured false-positive rate tracks (1 − e^(−kn/m))^k across two decades; 1.2 bytes per item vs 78.6 for std::unordered_set<std::string>.", "نرخ مثبت کاذب اندازه‌گیری‌شده در دو مرتبهٔ بزرگی با (1 − e^(−kn/m))^k منطبق است؛ ۱٫۲ بایت برای هر عنصر در برابر ۷۸٫۶ بایت برای std::unordered_set<std::string>."],
    widget: (c) => <BloomLab color={c} /> },
  { num: "06", dir: "06-union-find-kruskal", title: ["Union-find + Kruskal's MST", "union-find و درخت پوشای کمینهٔ کراسکال"],
    what: ["Path compression plus union by size; Kruskal cross-validated against Prim; an incremental-connectivity demo.", "فشرده‌سازی مسیر به‌علاوهٔ اتحاد بر اساس اندازه؛ کراسکال با پریم اعتبارسنجی متقابل شده؛ نمایش اتصال تدریجی."],
    result: ["The inverse-Ackermann bound made concrete: on an adversarial chain the depth stays ≤ 3 instead of n − 1.", "کران معکوس آکرمن به‌صورت ملموس: روی زنجیرهٔ بدترین حالت عمق به‌جای n − 1 حداکثر ۳ می‌ماند."],
    lesson: { id: "graphs", anchor: "mst" } },
  { num: "07", dir: "07-route-planner", title: ["Route planner: A* on a real map", "مسیریاب: A* روی نقشهٔ واقعی"],
    what: ["A real OpenStreetMap road network with haversine-heuristic A* against Dijkstra.", "شبکهٔ واقعی خیابان‌ها از OpenStreetMap با A* (تابع ابتکاری هاورساین) در برابر دایکسترا."],
    result: ["Identical optimal costs, with a median of 4.8× fewer node expansions for A*.", "هزینهٔ بهینهٔ یکسان، با میانهٔ ۴٫۸ برابر گسترش گرهٔ کمتر برای A*."],
    widget: (c) => <RouteLab color={c} /> },
  { num: "08", dir: "08-autocomplete-spellcheck", title: ["Autocomplete and spell-checker", "تکمیل خودکار و غلط‌یاب"],
    what: ["Trie prefix search with top-k-by-frequency suggestions and bounded-Levenshtein 'did you mean' over the 10k-word Google frequency list.", "جستجوی پیشوندی با ترای و پیشنهاد k مورد پربسامدتر، به‌علاوهٔ «منظورتان این بود؟» با لونشتاین محدود روی فهرست ۱۰ هزار کلمه‌ای گوگل."],
    result: ["Tested against brute-force references; the spell-check scan of all 10k words takes about 2 ms thanks to the two prunes.", "در برابر پیاده‌سازی‌های جستجوی کامل تست شده؛ به لطف دو هرس، بررسی هر ۱۰ هزار کلمه حدود ۲ میلی‌ثانیه طول می‌کشد."],
    widget: (c) => <AutoLab color={c} /> },
  { num: "09", dir: "09-huffman-compressor", title: ["Huffman compressor", "فشرده‌ساز هافمن"],
    what: ["A canonical-code Huffman CLI for arbitrary files, with an automatic stored-mode fallback.", "ابزار خط فرمان هافمن با کد متعارف برای هر نوع فایل، با بازگشت خودکار به حالت ذخیرهٔ خام."],
    result: ["Byte-for-byte round trips on empty, single-symbol, random and text inputs; prefix-freedom and Kraft equality verified; 33–40% real savings.", "بازسازی بایت‌به‌بایت روی ورودی‌های خالی، تک‌نماد، تصادفی و متنی؛ پیشوندآزادی و برابری کرافت بررسی شده؛ ۳۳ تا ۴۰ درصد صرفه‌جویی واقعی."],
    widget: (c) => <HuffmanLab color={c} /> },
  { num: "10", dir: "10-tower-of-hanoi", title: ["Tower of Hanoi", "برج هانوی"],
    what: ["One 2ⁿ − 1 move sequence computed three ways: recursion, explicit-stack simulation and the closed-form binary solution.", "یک دنبالهٔ 2ⁿ − 1 حرکتی که به سه روش محاسبه می‌شود: بازگشت، شبیه‌سازی با پشتهٔ صریح و راه‌حل بستهٔ دودویی."],
    result: ["The three are pinned move for move against each other, with measured constant-factor gaps between them.", "این سه حرکت‌به‌حرکت با هم مقایسه می‌شوند و اختلاف ضریب ثابتشان اندازه‌گیری شده است."],
    lesson: { id: "dc" } },
];

export default function Projects() {
  const mod = getModule("projects");
  const { L, tx } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "Ten C++20 projects sit next to this app in the repository, each with its own README, GoogleTest suite and benchmarks. This page shows what each one demonstrates and lets you try it here: five run below, the other five open in the chapter that teaches them.",
          "ده پروژهٔ ++C20 کنار همین برنامه در مخزن قرار دارند و هر کدام README، مجموعهٔ تست GoogleTest و بنچمارک خودش را دارد. این صفحه نشان می‌دهد هر پروژه چه چیزی را نشان می‌دهد و اجازه می‌دهد همین‌جا امتحانش کنید: پنج پروژه در همین صفحه اجرا می‌شوند و پنج پروژهٔ دیگر در فصلی که آن را درس می‌دهد باز می‌شوند.",
        )}
      </ModuleHeader>
      {PROJECTS.map((p) => (
        <Section key={p.num} mod={mod} id={`p${p.num}`} num={p.num} title={tx(p.title)}
          lead={<>{tx(p.what)} <span className="text-ink">{tx(p.result)}</span></>}>
          <div className="flex flex-wrap items-center gap-2">
            <Tag color={mod.hex}>{p.dir}/</Tag>
            <span className="text-xs text-dim">{L("C++20 · GoogleTest · see the folder's README for build and results", "++C20 · GoogleTest · برای ساخت و نتایج README همان پوشه را ببینید")}</span>
          </div>
          {p.widget?.(mod.hex)}
          {p.lesson && (
            <Panel>
              <a href={`#/${p.lesson.id}${p.lesson.anchor ? "/" + p.lesson.anchor : ""}`} className="group flex items-center justify-between gap-3">
                <span className="text-sm text-mute">
                  {L("Interactive version:", "نسخهٔ تعاملی:")}{" "}
                  <span className="font-semibold text-ink">{MODULES.find((m) => m.id === p.lesson!.id)!.num} · {tx(getModule(p.lesson.id).title)}</span>
                </span>
                <ArrowCue className="text-ink" />
              </a>
            </Panel>
          )}
        </Section>
      ))}
    </div>
  );
}
