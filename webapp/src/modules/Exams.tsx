import { useEffect, useState, type ReactNode } from "react";
import { Button, ModuleHeader, Panel, Stat } from "../components/ui";
import { CodeBlock, TreeSvg } from "../components/viz";
import { EXAMS, RULES, examPoints, fa, ltrRuns, isRight, type Exam, type Mc, type Part, type Short, type Written } from "../lib/exams";
import { useLang, type Txt } from "../lib/i18n";
import { C, getModule } from "../lib/theme";
import { cn } from "../utils/cn";

interface Attempt {
  start?: number; // ms; the clock is derived from it, so leaving the page or reloading does not reset it
  done?: number;
  ans: Record<string, string>;
  marks: Record<string, number>; // self-marked part B points
}
const blank = (): Attempt => ({ ans: {}, marks: {} });
const key = (id: string) => `dsalab.exam.${id}`;
function load(id: string): Attempt {
  try {
    return { ...blank(), ...JSON.parse(sessionStorage.getItem(key(id)) ?? "{}") };
  } catch {
    return blank();
  }
}

/** One attempt per exam, kept in sessionStorage for the life of the tab. */
function useAttempt(id: string, onSave: () => void) {
  const [a, setA] = useState(() => load(id));
  const save = (next: Attempt) => {
    setA(next);
    try {
      sessionStorage.setItem(key(id), JSON.stringify(next));
    } catch {
      /* storage full or blocked: the attempt still works until the page closes */
    }
    // after the write: the exam cards read their status from storage. Typing an answer doesn't change a card.
    if (next.start !== a.start || next.done !== a.done || next.marks !== a.marks) onSave();
  };
  return [a, save] as const;
}

const fmtClock = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
const scoreA = (e: Exam, a: Attempt) =>
  e.a.reduce((t, q) => t + ((q.kind === "mc" ? a.ans[q.id] === String(q.answer) : isRight(q, a.ans[q.id] ?? "")) ? q.pts : 0), 0);
const scoreB = (e: Exam, a: Attempt) => e.b.reduce((t, q) => t + (a.marks[q.id] ?? 0), 0);
function Rich({ t }: { t: Txt }) {
  const { tx, isFa } = useLang();
  const s = tx(t);
  if (!isFa) return <>{s}</>;
  const out: ReactNode[] = [];
  let i = 0;
  for (const [a, b] of ltrRuns(s)) {
    out.push(s.slice(i, a), <span key={a} dir="ltr">{s.slice(a, b)}</span>);
    i = b;
  }
  out.push(s.slice(i));
  return <>{out}</>;
}
const fmtPts = (x: number) => (Number.isInteger(x) ? String(x) : String(+x.toFixed(2)));

function Model({ parts }: { parts: Part[] }) {
  return (
    <div className="space-y-3">
      {parts.map((p, i) =>
        "t" in p ? <p key={i} className="whitespace-pre-line text-sm leading-relaxed text-ink"><Rich t={p.t} /></p>
        : "mono" in p ? <CodeBlock key={i} code={p.mono} />
        : (
          <figure key={i}>
            <TreeSvg root={p.tree} maxWidth={520} r={15} fill={() => C.done} />
            <figcaption className="mt-1 text-xs text-dim"><Rich t={p.cap} /></figcaption>
          </figure>
        ),
      )}
    </div>
  );
}

function QHead({ n, pts, slides, done }: { n: string; pts: number; slides: string; done: boolean }) {
  const { L, isFa } = useLang();
  const p = isFa ? fa(fmtPts(pts)) : fmtPts(pts);
  return (
    <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="font-mono text-sm font-semibold text-ink">{n}</span>
      <span className="text-xs text-mute">{L(`${p} ${pts === 1 ? "point" : "points"}`, `${p} نمره`)}</span>
      {done && <span className="text-xs text-dim">{L(`slides ${slides}`, `اسلایدهای ${fa(slides)}`)}</span>}
    </div>
  );
}

function McQ({ q, n, a, set, done }: { q: Mc; n: string; a: string | undefined; set: (v: string) => void; done: boolean }) {
  return (
    <fieldset className="border-t border-line pt-5">
      <legend className="sr-only">{n}</legend>
      <QHead n={n} pts={q.pts} slides={q.slides} done={done} />
      <p className="mb-3 text-[15px] leading-relaxed text-ink"><Rich t={q.q} /></p>
      {q.code && <div className="mb-3"><CodeBlock code={q.code} /></div>}
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, i) => {
          const picked = a === String(i), right = i === q.answer;
          return (
            <label key={i} className={cn(
              "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors",
              done && right ? "border-good/60 bg-good/10" : done && picked ? "border-bad/60 bg-bad/10" : picked ? "border-dim bg-raised" : "border-line hover:border-dim",
              done && "cursor-default",
            )}>
              <input type="radio" name={q.id} checked={picked} disabled={done} onChange={() => set(String(i))} className="accent-[#e9eaee]" />
              <span dir="ltr" className="font-mono text-xs text-dim">{"abcd"[i]})</span>
              <span dir="auto" className="text-ink"><Rich t={o} /></span>
            </label>
          );
        })}
      </div>
      {done && <p className="mt-3 text-sm text-mute"><Rich t={q.why} /></p>}
    </fieldset>
  );
}

function ShortQ({ q, n, a, set, done }: { q: Short; n: string; a: string | undefined; set: (v: string) => void; done: boolean }) {
  const { L, tx } = useLang();
  const ok = isRight(q, a ?? "");
  return (
    <div className="border-t border-line pt-5">
      <QHead n={n} pts={q.pts} slides={q.slides} done={done} />
      <p className="mb-3 text-[15px] leading-relaxed text-ink"><Rich t={q.q} /></p>
      {q.code && <div className="mb-3"><CodeBlock code={q.code} /></div>}
      <label className="block max-w-md">
        <span className="mb-1 block text-xs text-dim">{L("Answer", "پاسخ")} ({tx(q.format)})</span>
        <input dir="ltr" value={a ?? ""} disabled={done} onChange={(e) => set(e.target.value)}
          className={cn("w-full rounded-lg border bg-bg/60 px-3 py-2 font-mono text-sm text-ink outline-none focus:border-dim", done ? (ok ? "border-good/60" : "border-bad/60") : "border-line")} />
      </label>
      {done && (
        <p className="mt-3 text-sm text-mute">
          <span className={ok ? "text-good" : "text-bad"}>{ok ? L("Correct. ", "درست. ") : L("Key: ", "پاسخ درست: ")}</span>
          {!ok && <span dir="ltr" className="font-mono text-ink">{q.answer}</span>}
          {!ok && " · "}
          <Rich t={q.why} />
        </p>
      )}
    </div>
  );
}

function WrittenQ({ q, n, a, set, mark, setMark, done }: { q: Written; n: string; a: string | undefined; set: (v: string) => void; mark: number | undefined; setMark: (v: number) => void; done: boolean }) {
  const { L } = useLang();
  const steps = Array.from({ length: q.pts * 4 + 1 }, (_, i) => i / 4);
  return (
    <div className="border-t border-line pt-5">
      <QHead n={n} pts={q.pts} slides={q.slides} done={done} />
      <p className="mb-3 text-[15px] leading-relaxed text-ink"><Rich t={q.q} /></p>
      {q.code && <div className="mb-3"><CodeBlock code={q.code} /></div>}
      <textarea dir="auto" value={a ?? ""} disabled={done} onChange={(e) => set(e.target.value)} rows={done ? Math.min(8, Math.max(2, (a ?? "").split("\n").length)) : 5}
        placeholder={L("Your answer (optional: you can also work on paper)", "پاسخ شما (اختیاری: می‌توانید روی کاغذ هم حل کنید)")}
        aria-label={L(`Answer to ${n}`, `پاسخ ${n}`)}
        className="w-full rounded-lg border border-line bg-bg/60 px-3 py-2 font-mono text-sm text-ink outline-none placeholder:text-dim focus:border-dim" />
      {done && (
        <div className="mt-3 rounded-xl border border-line bg-raised/50 p-4">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-good">{L("Model answer", "پاسخ نمونه")}</div>
          <Model parts={q.model} />
          <div className="mt-4 border-t border-line pt-3">
            <div className="mb-2 text-xs font-semibold text-mute">{L("Marking scheme", "بارم‌بندی")}</div>
            <ul className="space-y-1 text-sm">
              {q.scheme.map(([t, p], i) => (
                <li key={i} className="flex justify-between gap-4 text-mute"><span><Rich t={t} /></span><span dir="ltr" className="font-mono text-ink">{fmtPts(p)}</span></li>
              ))}
            </ul>
            <label className="mt-3 flex items-center gap-3 text-sm text-ink">
              {L("Your mark", "نمرهٔ شما")}
              <select dir="ltr" value={mark ?? ""} onChange={(e) => setMark(Number(e.target.value))} className="rounded-lg border border-line bg-bg px-2 py-1.5 font-mono text-sm text-ink">
                <option value="" disabled>–</option>
                {steps.map((v) => <option key={v} value={v}>{fmtPts(v)}</option>)}
              </select>
              <span className="text-dim">/ {fmtPts(q.pts)}</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

function Paper({ exam, onSave }: { exam: Exam; onSave: () => void }) {
  const { L, tx } = useLang();
  const mod = getModule("exams");
  const [a, save] = useAttempt(exam.id, onSave);
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState<"submit" | "retake" | null>(null);
  const started = a.start !== undefined, done = a.done !== undefined;
  const end = (a.start ?? 0) + exam.minutes * 60_000;
  const left = end - now;
  useEffect(() => {
    if (!started || done) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [started, done]);
  // time is up: hand the paper in as it stands
  useEffect(() => {
    if (started && !done && left <= 0) save({ ...a, done: end });
  });
  const setAns = (id: string) => (v: string) => save({ ...a, ans: { ...a.ans, [id]: v } });
  const unanswered = [...exam.a, ...exam.b].filter((q) => !(a.ans[q.id] ?? "").trim()).length;
  const pa = scoreA(exam, a), pb = scoreB(exam, a), marked = exam.b.filter((q) => a.marks[q.id] !== undefined).length;

  const header = (
    <div className="mb-6 rounded-xl border border-line bg-raised/40 p-4 text-sm">
      <div className="grid gap-x-6 gap-y-1 text-mute sm:grid-cols-2">
        <div>{L("Course: Data Structures & Algorithms", "درس: داده‌ساختارها و الگوریتم‌ها")}</div>
        <div>{L("Coverage: slides 1–209", "محدوده: اسلایدهای ۱ تا ۲۰۹")}</div>
        <div>{L(`Time: ${exam.minutes} minutes`, `زمان: ${fa(exam.minutes)} دقیقه`)}</div>
        <div>{L(`Total: ${examPoints(exam)} points`, `بارم کل: ${fa(examPoints(exam))} نمره`)}</div>
      </div>
      <p className="mt-2 text-xs text-dim">{L("A mock exam written from the course slides for practice; it is not an official university exam.", "این یک آزمون آزمایشی برای تمرین است که از روی اسلایدهای درس نوشته شده و آزمون رسمی دانشگاه نیست.")}</p>
    </div>
  );

  if (!started)
    return (
      <Panel title={tx(exam.title)}>
        {header}
        <ol className="mb-6 list-decimal space-y-2 ps-5 text-sm leading-relaxed text-mute">
          {RULES.map((r, i) => <li key={i}><Rich t={r} /></li>)}
        </ol>
        <Button variant="primary" color={mod.hex} onClick={() => (setNow(Date.now()), save({ ...blank(), start: Date.now() }))}>
          {L("Start the exam: the clock starts now", "شروع آزمون: زمان از همین لحظه شروع می‌شود")}
        </Button>
      </Panel>
    );

  return (
    <div className={cn(!done && "pb-24")}>
      <Panel title={tx(exam.title)}>
        {header}
        {done && (
          <div className="mb-8 grid gap-3 sm:grid-cols-3">
            <Stat label={L("Part A (automatic)", "بخش الف (خودکار)")} value={`${fmtPts(pa)} / 4`} color={C.cur} />
            <Stat label={L("Part B (self-marked)", "بخش ب (خودارزیابی)")} value={`${fmtPts(pb)} / 16`} color={C.pivot}
              sub={marked < exam.b.length ? L(`${exam.b.length - marked} of ${exam.b.length} still to mark`, `${fa(exam.b.length - marked)} سؤال از ${fa(exam.b.length)} هنوز نمره ندارد`) : L("all marked", "همه نمره‌گذاری شده")} />
            <Stat label={L("Total", "جمع")} value={`${fmtPts(pa + pb)} / 20`} color={pa + pb >= 10 ? C.done : C.swap} sub={L("10 is a pass", "حد قبولی ۱۰")} />
          </div>
        )}
        <h3 className="mb-1 text-base font-semibold text-ink">{L("Part A: short questions (4 points)", "بخش الف: سؤالات کوتاه (۴ نمره)")}</h3>
        <p className="mb-2 text-xs text-dim">{L("Choose one option, or type the answer in the box.", "یک گزینه را انتخاب کنید یا پاسخ را در کادر بنویسید.")}</p>
        <div className="space-y-6">
          {exam.a.map((q, i) =>
            q.kind === "mc"
              ? <McQ key={q.id} q={q} n={`A${i + 1}`} a={a.ans[q.id]} set={setAns(q.id)} done={done} />
              : <ShortQ key={q.id} q={q} n={`A${i + 1}`} a={a.ans[q.id]} set={setAns(q.id)} done={done} />,
          )}
        </div>
        <h3 className="mb-1 mt-12 text-base font-semibold text-ink">{L("Part B: written questions (16 points)", "بخش ب: سؤالات تشریحی (۱۶ نمره)")}</h3>
        <p className="mb-2 text-xs text-dim">{L("Show your working: the marking scheme gives points for each step.", "راه‌حل را کامل بنویسید: بارم‌بندی برای هر مرحله نمره دارد.")}</p>
        <div className="space-y-6">
          {exam.b.map((q, i) => (
            <WrittenQ key={q.id} q={q} n={`B${i + 1}`} a={a.ans[q.id]} set={setAns(q.id)} done={done}
              mark={a.marks[q.id]} setMark={(v) => save({ ...a, marks: { ...a.marks, [q.id]: v } })} />
          ))}
        </div>
        {done && (
          <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-5">
            {confirm === "retake" ? (
              <>
                <span className="text-sm text-mute">{L("Erase this attempt and start again?", "این تلاش پاک شود و دوباره شروع کنید؟")}</span>
                <Button onClick={() => (setConfirm(null), save(blank()))}>{L("Yes, erase it", "بله، پاک شود")}</Button>
                <Button variant="ghost" onClick={() => setConfirm(null)}>{L("Cancel", "انصراف")}</Button>
              </>
            ) : (
              <Button onClick={() => setConfirm("retake")}>{L("Retake this exam", "شرکت دوباره در این آزمون")}</Button>
            )}
          </div>
        )}
      </Panel>

      {!done && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur lg:start-[260px]">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-baseline gap-3">
              <span className="text-xs text-dim">{L("Time left", "زمان باقی‌مانده")}</span>
              <span dir="ltr" role="timer" aria-live="off" className={cn("font-mono text-xl font-semibold tabular-nums", left < 5 * 60_000 ? "text-bad" : "text-ink")}>{fmtClock(left)}</span>
            </div>
            {confirm === "submit" ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-mute">
                  {unanswered ? L(`${unanswered} question${unanswered === 1 ? "" : "s"} left blank. Submit anyway?`, `${fa(unanswered)} سؤال بی‌پاسخ است. با این حال ثبت شود؟`) : L("Submit the exam?", "آزمون ثبت شود؟")}
                </span>
                <Button variant="primary" color={mod.hex} onClick={() => (setConfirm(null), save({ ...a, done: Date.now() }))}>{L("Submit", "ثبت")}</Button>
                <Button variant="ghost" onClick={() => setConfirm(null)}>{L("Keep working", "ادامه")}</Button>
              </div>
            ) : (
              <Button onClick={() => setConfirm("submit")}>{L("Submit the exam", "ثبت آزمون")}</Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Exams() {
  const { L, tx } = useLang();
  const mod = getModule("exams");
  const [pick, setPick] = useState(EXAMS[0].id);
  const [, bump] = useState(0);
  const exam = EXAMS.find((e) => e.id === pick)!;
  // re-read on every render; the paper bumps this component when it saves
  const status = (e: Exam) => {
    const at = load(e.id);
    // an exam whose time ran out while another one was open is handed in when it is next opened; it is already over
    const over = at.start !== undefined && Date.now() >= at.start + e.minutes * 60_000;
    if (at.done !== undefined || over) return L(`Submitted · ${fmtPts(scoreA(e, at) + scoreB(e, at))} / 20 so far`, `ثبت شده · تاکنون ${fa(fmtPts(scoreA(e, at) + scoreB(e, at)))} از ۲۰`);
    if (at.start !== undefined) return L("In progress", "در حال انجام");
    return L("Not started", "شروع نشده");
  };
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "Three mock midterms on everything up to slide 209: analysis, insertion and merge sort, divide and conquer, stacks, queues and lists, trees, binary search trees, heaps, AVL trees and Huffman codes. Each is a 90-minute paper out of 20, laid out like a written university exam: eight short questions marked automatically, then seven written questions you mark yourself against a model answer.",
          "سه آزمون میان‌ترم آزمایشی از همهٔ مطالب تا اسلاید ۲۰۹: تحلیل الگوریتم، مرتب‌سازی درجی و ادغامی، تقسیم و حل، پشته و صف و لیست، درخت‌ها، درخت جستجوی دودویی، هرم، درخت AVL و کد هافمن. هر آزمون ۹۰ دقیقه و از ۲۰ نمره است و مثل یک امتحان کتبی دانشگاهی چیده شده: هشت سؤال کوتاه که خودکار تصحیح می‌شوند و هفت سؤال تشریحی که خودتان با پاسخ نمونه تصحیح می‌کنید.",
        )}
      </ModuleHeader>
      <div className="mb-8 grid gap-3 sm:grid-cols-3" role="tablist" aria-label={L("Exams", "آزمون‌ها")}>
        {EXAMS.map((e) => (
          <button key={e.id} role="tab" aria-selected={e.id === pick} onClick={() => setPick(e.id)}
            className={cn("rounded-xl border p-4 text-start transition-colors", e.id === pick ? "border-dim bg-raised" : "border-line hover:border-dim")}>
            <div className="text-sm font-semibold text-ink">{tx(e.title)}</div>
            <div className="mt-1 text-xs text-dim">{status(e)}</div>
          </button>
        ))}
      </div>
      <Paper key={exam.id} exam={exam} onSave={() => bump((x) => x + 1)} />
    </div>
  );
}
