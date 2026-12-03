// Single source of truth for the modules and the visual language.
import type { Txt } from "./i18n";

export type ModuleId =
  | "overview" | "basics" | "sorting" | "dc" | "linear" | "trees" | "bst" | "heaps" | "graphs" | "projects" | "exams";

export interface ModuleMeta {
  id: ModuleId;
  num: string;
  title: Txt;
  short: Txt;
  question: Txt;
  /** Direct prerequisites: the modules this one builds on. Drawn as the course map. */
  prereqs: ModuleId[];
  hex: string;
}

export const MODULES: ModuleMeta[] = [
  { id: "overview", prereqs: [], num: "00", title: ["The Big Picture", "تصویر کلی"], short: ["Overview", "مرور کلی"],
    question: ["What is a data structure, and why analyse algorithms?", "داده‌ساختار چیست و چرا الگوریتم‌ها را تحلیل می‌کنیم؟"],
    hex: "#e9eaee" },
  { id: "basics", prereqs: ["overview"], num: "01", title: ["Algorithms & Their Analysis", "الگوریتم و تحلیل آن"], short: ["Analysis", "تحلیل الگوریتم"],
    question: ["How do we count the cost of a program?", "هزینهٔ یک برنامه را چطور می‌شماریم؟"],
    hex: "#22d3ee" },
  { id: "sorting", prereqs: ["basics"], num: "02", title: ["Sorting", "مرتب‌سازی"], short: ["Sorting", "مرتب‌سازی"],
    question: ["How do we put n items in order?", "چطور n عنصر را مرتب کنیم؟"],
    hex: "#fb923c" },
  { id: "dc", prereqs: ["sorting"], num: "03", title: ["Divide & Conquer and Recurrences", "تقسیم و حل و روابط بازگشتی"], short: ["Divide & Conquer", "تقسیم و حل"],
    question: ["How does splitting a problem make it cheaper?", "شکستن مسئله چطور آن را ارزان‌تر می‌کند؟"],
    hex: "#a78bfa" },
  { id: "linear", prereqs: ["basics"], num: "04", title: ["Stacks, Queues & Linked Lists", "پشته، صف و لیست پیوندی"], short: ["Linear Structures", "ساختارهای خطی"],
    question: ["Which end does the next item leave from?", "عنصر بعدی از کدام سر خارج می‌شود؟"],
    hex: "#fbbf24" },
  { id: "trees", prereqs: ["linear"], num: "05", title: ["Trees & Traversals", "درخت‌ها و پیمایش‌ها"], short: ["Trees", "درخت‌ها"],
    question: ["How do we walk a hierarchy?", "یک ساختار سلسله‌مراتبی را چطور پیمایش کنیم؟"],
    hex: "#34d399" },
  { id: "bst", prereqs: ["trees", "dc"], num: "06", title: ["Search Trees: BST, AVL & Red-Black", "درخت‌های جستجو: BST، AVL و قرمز-سیاه"], short: ["Search Trees", "درخت‌های جستجو"],
    question: ["How do we keep a tree short?", "چطور درخت را کوتاه نگه داریم؟"],
    hex: "#f472b6" },
  { id: "heaps", prereqs: ["trees", "sorting"], num: "07", title: ["Heaps & Priority Queues", "هرم و صف اولویت"], short: ["Heaps", "هرم"],
    question: ["How do we always find the largest item fast?", "چطور بزرگ‌ترین عنصر را همیشه سریع پیدا کنیم؟"],
    hex: "#a3e635" },
  { id: "graphs", prereqs: ["heaps", "linear"], num: "08", title: ["Graphs", "گراف‌ها"], short: ["Graphs", "گراف‌ها"],
    question: ["How do we search a network?", "یک شبکه را چطور جستجو کنیم؟"],
    hex: "#38bdf8" },
  { id: "projects", prereqs: ["bst", "graphs"], num: "09", title: ["The Ten C++ Projects", "ده پروژهٔ ++C"], short: ["C++ Projects", "پروژه‌های ++C"],
    question: ["What does it look like at full scale?", "در مقیاس واقعی چه شکلی دارد؟"],
    hex: "#fb7185" },
  { id: "exams", prereqs: ["bst", "heaps"], num: "10", title: ["Midterm Exams", "آزمون‌های میان‌ترم"], short: ["Midterm Exams", "آزمون میان‌ترم"],
    question: ["Can you do it on paper, against the clock?", "روی کاغذ و با محدودیت زمان هم از پسش برمی‌آیید؟"],
    hex: "#e879f9" },
];

/** Edges p -> m for the course map, minus any p already reachable through another prerequisite of m. */
export function mapEdges(mods = MODULES): [ModuleId, ModuleId][] {
  const pre = new Map(mods.map((m) => [m.id, m.prereqs]));
  const reaches = (from: ModuleId, to: ModuleId): boolean => from === to || (pre.get(from) ?? []).some((q) => reaches(q, to));
  return mods.flatMap((m) =>
    m.prereqs.filter((p) => !m.prereqs.some((q) => q !== p && reaches(q, p))).map((p) => [p, m.id] as [ModuleId, ModuleId]),
  );
}

export const getModule = (id: ModuleId) => MODULES.find((m) => m.id === id)!;

/** Colours shared by every visualizer. */
export const C = {
  ink: "#e9eaee", mute: "#a4a9b6", dim: "#7d8392", line: "#272b34", body: "#121418", raised: "#191c22", bg: "#0c0d10",
  compare: "#fbbf24", swap: "#fb7185", pivot: "#a78bfa", done: "#34d399", cur: "#22d3ee", path: "#f472b6",
};
