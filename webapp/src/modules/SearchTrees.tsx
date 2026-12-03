import { useState } from "react";
import { Button, Callout, ModuleHeader, Panel, Section, Stat } from "../components/ui";
import { KeyInput, NumList, TreeSvg } from "../components/viz";
import { bstDelete, bstFromKeys, bstInsert, bstSearch, extreme, type Step } from "../lib/bst";
import { useLang } from "../lib/i18n";
import { C, getModule } from "../lib/theme";
import { checkRb, cloneTree, height, rbValid, size, traverse, type TNode } from "../lib/trees";
import { AvlLab } from "./widgets/AvlLab";

function BstLab() {
  const { L, tx } = useLang();
  const mod = getModule("bst");
  const [seed, setSeed] = useState([60, 25, 70, 20, 50, 65, 30, 45]); // the tree of slides 140, 151 and 155
  const [step, setStep] = useState<Step>(() => ({ tree: bstFromKeys(seed), path: [], note: ["built from the sequence", "از روی دنباله ساخته شد"] }));
  const t = step.tree;
  const apply = (s: Step) => setStep(s);
  const ext = (side: "left" | "right") => {
    const path = extreme(t, side);
    apply({ tree: t, path, focus: path.at(-1), note: side === "left" ? [`minimum = ${path.at(-1)}: keep going left`, `کمینه = ${path.at(-1)}: مدام به چپ برو`] : [`maximum = ${path.at(-1)}: keep going right`, `بیشینه = ${path.at(-1)}: مدام به راست برو`] });
  };
  return (
    <Panel title={L("Binary search tree", "درخت جستجوی دودویی")}>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <NumList value={seed} max={31} onChange={(a) => (setSeed(a), setStep({ tree: bstFromKeys(a), path: [], note: ["built from the sequence", "از روی دنباله ساخته شد"] }))} label={L("Insert these keys in order", "این کلیدها را به ترتیب درج کن")} />
        <Button onClick={() => { const a = [...seed].sort((x, y) => x - y); setSeed(a); setStep({ tree: bstFromKeys(a), path: [], note: ["sorted input: the tree degenerates into a list", "ورودی مرتب: درخت به یک لیست تبدیل می‌شود"] }); }}>
          {L("Insert sorted", "درج به ترتیب مرتب")}
        </Button>
      </div>
      <KeyInput placeholder={L("key", "کلید")} onSubmit={(k) => apply(bstSearch(t, k))}>
        {(k) => (
          <>
            <Button disabled={k === null} onClick={() => k !== null && apply(bstSearch(t, k))}>{L("Search", "جستجو")}</Button>
            <Button disabled={k === null} onClick={() => k !== null && apply(bstInsert(t, k))}>{L("Insert", "درج")}</Button>
            <Button disabled={k === null} onClick={() => k !== null && apply(bstDelete(t, k))}>{L("Delete", "حذف")}</Button>
            <Button onClick={() => ext("left")}>{L("Min", "کمینه")}</Button>
            <Button onClick={() => ext("right")}>{L("Max", "بیشینه")}</Button>
          </>
        )}
      </KeyInput>
      <p className="mt-3 min-h-5 text-sm text-mute">{tx(step.note)}</p>
      <p className="text-xs text-dim">{L("Click a node to delete it.", "برای حذف یک گره روی آن کلیک کنید.")}</p>
      <div className="mt-2">
        <TreeSvg root={t} empty={L("empty tree", "درخت تهی")} onNode={(n) => apply(bstDelete(t, n.key as number))}
          title={(n) => L(`delete ${n.key}`, `حذف ${n.key}`)} fill={(n) => (n.key === step.focus ? mod.hex : step.path.includes(n.key as number) ? C.compare : undefined)} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={L("Nodes", "گره‌ها")} value={size(t)} />
        <Stat label={L("Height h", "ارتفاع h")} value={height(t)} sub={<span dir="ltr">⌈log₂(n+1)⌉ = {Math.ceil(Math.log2(size(t) + 1))}</span>} color={mod.hex} />
        <Stat label={L("Inorder", "میان‌ترتیب")} value={<span className="text-sm" dir="ltr">{traverse(t, "in").map((n) => n.key).join(" ")}</span>} />
      </div>
    </Panel>
  );
}

const b = (k: number, l: TNode | null = null, r: TNode | null = null): TNode => ({ key: k, left: l, right: r, red: false });
const R = (k: number, l: TNode | null = null, r: TNode | null = null): TNode => ({ key: k, left: l, right: r, red: true });
const RB_START = b(26, R(17, b(14, b(10), b(16)), b(21, b(19), b(23))), b(41, R(30, b(28), b(38)), b(47))); // black-height 3

function RedBlack() {
  const { L } = useLang();
  const [t, setT] = useState<TNode>(RB_START);
  const rep = checkRb(t);
  const toggle = (key: TNode["key"]) => {
    const c = cloneTree(t)!;
    const find = (n: TNode | null): void => {
      if (!n) return;
      if (n.key === key) n.red = !n.red;
      find(n.left);
      find(n.right);
    };
    find(c);
    setT(c);
  };
  const ok = rbValid(rep);
  const n = size(t);
  const rules = [
    [true, L("1. Every node is red or black.", "۱. هر گره یا قرمز است یا سیاه.")],
    [rep.rootBlack, L("2. The root is black.", "۲. ریشه سیاه است.")],
    [true, L("3. Every leaf (NIL) is black.", "۳. هر برگ (NIL) سیاه است.")],
    [rep.redRed.length === 0, L(`4. A red node has two black children.${rep.redRed.length ? ` Broken at ${rep.redRed.join(", ")}.` : ""}`, `۴. فرزندان گرهٔ قرمز سیاه‌اند.${rep.redRed.length ? ` در ${rep.redRed.join("، ")} نقض شده.` : ""}`)],
    [rep.unequal.length === 0, L(`5. All paths from a node down to NILs have the same number of black nodes.${rep.unequal.length ? ` Broken at ${rep.unequal.join(", ")}.` : ""}`, `۵. همهٔ مسیرهای یک گره تا برگ‌های NIL تعداد گرهٔ سیاه یکسان دارند.${rep.unequal.length ? ` در ${rep.unequal.join("، ")} نقض شده.` : ""}`)],
  ] as [boolean, string][];
  return (
    <Panel title={L("Red-black properties: click nodes to recolour", "ویژگی‌های قرمز-سیاه: برای تغییر رنگ روی گره‌ها کلیک کنید")}
      right={<Button onClick={() => setT(RB_START)}>{L("Reset", "بازنشانی")}</Button>}>
      <TreeSvg root={t} onNode={(nd) => toggle(nd.key)} title={(nd) => L(`${nd.key}: make it ${nd.red ? "black" : "red"}`, `${nd.key}: ${nd.red ? "سیاه" : "قرمز"} کن`)}
        note={(nd) => `bh ${rep.blackHeight.get(nd)}`} stroke={(nd) => (rep.redRed.includes(nd.key) || rep.unequal.includes(nd.key) ? "#fbbf24" : undefined)} />
      <ul className="mt-4 space-y-1 text-sm">
        {rules.map(([good, text], i) => (
          <li key={i} className={good ? "text-mute" : "text-bad"}>{good ? "✓ " : "✗ "}{text}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm" style={{ color: ok ? C.done : C.swap }}>
        {ok
          ? L(`Valid. Height ${height(t)} ≤ 2·log₂(n+1) = ${(2 * Math.log2(n + 1)).toFixed(2)}, as the theorem promises.`, `معتبر است. ارتفاع ${height(t)} ≤ 2·log₂(n+1) = ${(2 * Math.log2(n + 1)).toFixed(2)}، همان‌طور که قضیه تضمین می‌کند.`)
          : L("Not a red-black tree. bh = black-height below each node (NIL counts as one black).", "درخت قرمز-سیاه نیست. bh = ارتفاع سیاه زیر هر گره (NIL یک گرهٔ سیاه حساب می‌شود).")}
      </p>
    </Panel>
  );
}

export default function SearchTrees() {
  const mod = getModule("bst");
  const { L } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "In a binary search tree every key in the left subtree is smaller than the root and every key in the right subtree is larger. Search, insert, delete, minimum and maximum all cost O(h), so everything depends on keeping the height h near log₂ n.",
          "در درخت جستجوی دودویی همهٔ کلیدهای زیردرخت چپ از ریشه کوچک‌تر و همهٔ کلیدهای زیردرخت راست از آن بزرگ‌ترند. جستجو، درج، حذف، کمینه و بیشینه همه O(h) هزینه دارند، پس همه‌چیز به نزدیک نگه داشتن ارتفاع h به log₂ n بستگی دارد.",
        )}
      </ModuleHeader>
      <Section mod={mod} num="6.1" title={L("Binary search trees", "درخت جستجوی دودویی (BST)")}
        lead={L("An in-order walk lists the keys sorted in Θ(n). Deleting a node with two children replaces it with its in-order successor, the leftmost node of its right subtree.", "پیمایش میان‌ترتیب کلیدها را در Θ(n) به‌صورت مرتب فهرست می‌کند. برای حذف گرهٔ دارای دو فرزند، جانشین میان‌ترتیب آن (چپ‌ترین گرهٔ زیردرخت راست) جایش را می‌گیرد.")}>
        <BstLab />
        <Callout title={L("Tree sort, and how many shapes", "مرتب‌سازی درختی و تعداد شکل‌ها")} tone="idea">
          {L("Insert the keys into an empty BST and walk it in order: the output is sorted (tree sort). Push that in-order output onto a stack, pop it back and insert the keys into a new BST: they now arrive in decreasing order, and the tree is a chain leaning left. Three keys can arrive in 3! = 6 orders but give only 5 different trees, because 2,1,3 and 2,3,1 both build the balanced one.", "کلیدها را در یک BST تهی درج کنید و آن را میان‌ترتیب پیمایش کنید: خروجی مرتب است (مرتب‌سازی درختی). اگر این خروجی را در پشته بریزید، بیرون بکشید و در BST تازه‌ای درج کنید، کلیدها نزولی می‌رسند و درخت زنجیره‌ای مورب به چپ می‌شود. سه کلید به ۶ = !3 ترتیب می‌توانند برسند ولی فقط ۵ درخت متفاوت می‌سازند، چون 2,1,3 و 2,3,1 هر دو درخت متوازن را می‌سازند.")}
        </Callout>
        <Callout title={L("The degenerate case", "حالت تبهگن")} tone="warn">
          {L("Press 'Insert sorted': the same keys arrive in increasing order and every node gets only a right child. Height becomes n and search is back to a linear scan. Balanced trees exist to rule this out.", "دکمهٔ «درج به ترتیب مرتب» را بزنید: همان کلیدها به ترتیب صعودی درج می‌شوند و هر گره فقط فرزند راست می‌گیرد. ارتفاع n می‌شود و جستجو به پیمایش خطی برمی‌گردد. درخت‌های متوازن برای جلوگیری از همین ساخته شده‌اند.")}
        </Callout>
      </Section>
      <Section mod={mod} num="6.2" title={L("AVL trees: rebalancing by rotation", "درخت AVL: متوازن‌سازی با چرخش")}
        lead={L("Every node's two subtree heights differ by at most one. When an insert or delete breaks that, one of four rotations repairs it locally: LL (a left rotation), RR (a right rotation), LR or RL (two rotations), named as on slide 179, and the height stays below 1.44·log₂ n. This is project 04's visualizer, now computed in your browser.", "اختلاف ارتفاع دو زیردرخت هر گره حداکثر یک است. وقتی درج یا حذف این شرط را بشکند، یکی از چهار چرخش آن را به‌صورت محلی ترمیم می‌کند: LL (چرخش به چپ)، RR (چرخش به راست)، LR یا RL (دو چرخش)، با نام‌گذاری اسلاید ۱۷۹ و ارتفاع زیر 1.44·log₂ n می‌ماند. این همان نمایش پروژهٔ ۰۴ است که اکنون در مرورگر محاسبه می‌شود.")}>
        <AvlLab color={mod.hex} />
        <Callout title={L("The fewest nodes an AVL tree of height h can have", "کمترین تعداد گره در درخت AVL با ارتفاع h")} tone="note">
          {L("Take the root, a minimal subtree of height h − 1 and a minimal subtree of height h − 2 (the most lopsided the balance rule allows):", "ریشه، یک زیردرخت کمینه با ارتفاع h − 1 و یک زیردرخت کمینه با ارتفاع h − 2 (نامتوازن‌ترین حالتی که قاعدهٔ توازن اجازه می‌دهد):")}
          <div dir="ltr" className="my-2 font-mono text-ink">N(h) = N(h−1) + N(h−2) + 1,   N(0) = 1,   N(1) = 2</div>
          <table dir="ltr" className="my-2 font-mono text-sm">
            <tbody>
              <tr><td className="pe-3 text-dim">h</td>{[0, 1, 2, 3, 4, 5, 6].map((h) => <td key={h} className="w-10 border-s border-line text-center">{h}</td>)}</tr>
              <tr><td className="pe-3 text-dim">N(h)</td>{[1, 2, 4, 7, 12, 20, 33].map((v) => <td key={v} className="w-10 border-s border-line text-center text-ink">{v}</td>)}</tr>
            </tbody>
          </table>
          {L("Here the height counts edges (a lone root has height 0, unlike the level numbering of chapter 5). N(h) + 1 is a Fibonacci number, so N(h) grows like 1.618ʰ, which is where the 1.44·log₂ n height bound comes from.", "این‌جا ارتفاع بر حسب تعداد یال است (ریشهٔ تنها ارتفاع ۰ دارد، برخلاف شماره‌گذاری سطح‌ها در فصل ۵). N(h) + 1 یک عدد فیبوناچی است، پس N(h) مثل 1.618ʰ رشد می‌کند و کران ارتفاع 1.44·log₂ n از همین‌جا می‌آید.")}
        </Callout>
      </Section>
      <Section mod={mod} num="6.3" title={L("Red-black trees", "درخت‌های قرمز-سیاه")}
        lead={L("A looser balance rule: colour every node red or black so that no path is more than twice as long as another. A red-black tree with n internal nodes has height at most 2·log₂(n + 1).", "یک قاعدهٔ توازن آسان‌گیرتر: هر گره را قرمز یا سیاه رنگ کن طوری که هیچ مسیری بیش از دو برابر مسیر دیگر نباشد. درخت قرمز-سیاه با n گرهٔ داخلی حداکثر ارتفاع 2·log₂(n + 1) دارد.")}>
        <RedBlack />
      </Section>
    </div>
  );
}
