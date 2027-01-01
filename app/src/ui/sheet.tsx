/** The one window every form, record and editor opens in, plus the small yes/no question. */
import type { ComponentChildren } from "preact";
import { signal } from "@preact/signals";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./icon";

/** True below 768px. Shared by every adaptive component so layout and sheet logic never disagree. */
const mq = typeof matchMedia === "function" ? matchMedia("(max-width: 767.98px)") : null;
export const isPhone = signal(!!mq?.matches);
/** True from 1024px: room for a side column next to the content. Tablets and phones use windows instead. */
const mqd = typeof matchMedia === "function" ? matchMedia("(min-width: 1024px)") : null;
export const isDesktop = signal(!!mqd?.matches);
mqd?.addEventListener("change", (e) => (isDesktop.value = e.matches));
mq?.addEventListener("change", (e) => (isPhone.value = e.matches));

/** Pixels the virtual keyboard covers at the bottom of the layout viewport. */
const kb = signal(0);
const vv = typeof window !== "undefined" ? window.visualViewport : null;
const syncKb = () => { if (vv) kb.value = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)); };
vv?.addEventListener("resize", syncKb);
vv?.addEventListener("scroll", syncKb);

const FOCUSABLE = "a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex='-1'])";

/* Open windows, newest last. Only the newest one answers Escape and the browser's Back button. */
const stack: { close: () => void }[] = [];
let at = ""; // the page the Back-button step was added on
/** While a window is open, one extra history step makes the phone's Back button close it instead of leaving the page. */
const syncBack = () => setTimeout(() => { try {
  const armed = !!history.state?.win;
  if (stack.length && !armed) { at = location.hash; history.pushState({ win: 1 }, ""); } else if (!stack.length && armed) history.back();
} catch { /* a sandboxed frame without history */ } }, 40);
if (typeof window !== "undefined") addEventListener("popstate", () => { if (stack.length && !history.state?.win && location.hash === at) { stack[stack.length - 1].close(); syncBack(); } });

/** Close a window; when something was typed in it that is not saved yet, ask first. */
export function leaveTyped(win: HTMLElement | null, close: () => void) {
  if (win?.dataset.typed) ask("Close without saving? What you typed here will be lost.", { ok: "Close without saving" }).then((ok) => ok && close()); else close();
}

/** Every window in Emerald: centred, one size (80% of the screen), title and Close on top, buttons at the foot. */
export function Sheet({ open = true, onClose, title, children, footer, flush, guard }: {
  open?: boolean; onClose: () => void; title?: ComponentChildren; children: ComponentChildren;
  /** The button row, always at the foot. */ footer?: ComponentChildren;
  /** The content fills the window and scrolls in its own panes. */ flush?: boolean;
  /** Nothing is saved until the main button: ask before throwing away what was typed. */ guard?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const shut = () => (guard ? leaveTyped(panel.current, onClose) : onClose());
  const closeNow = useRef(shut); closeNow.current = shut; // the handlers below are set up once; they must call the latest one

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null, me = { close: () => closeNow.current() };
    const p = panel.current!;
    stack.push(me); syncBack();
    (p.querySelector<HTMLElement>("[autofocus]") ?? p).focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== me || document.querySelector("[role=alertdialog]")) return; // another window or a question is on top
      if (e.key === "Escape") { e.stopImmediatePropagation(); closeNow.current(); }
      if (e.key !== "Tab") return;
      const f = [...p.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!f.length) return;
      const [a, z] = [f[0], f[f.length - 1]];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => { stack.splice(stack.indexOf(me), 1); syncBack(); document.removeEventListener("keydown", onKey, true); prev?.focus?.({ preventScroll: true }); };
  }, [open]);

  if (!open) return null;
  return (
    <div class="fixed inset-0 z-50 flex items-center justify-center" style={{ paddingBottom: `${kb.value}px` }}>
      <div class="absolute inset-0 bg-black/40 sheet-fade" onClick={shut} aria-hidden="true" />
      <div ref={panel} data-window role="dialog" aria-modal="true" tabIndex={-1} aria-label={typeof title === "string" ? title : undefined} onInput={(e) => { if ((e.target as Element).closest("[data-window]") === panel.current) panel.current!.dataset.typed = "1"; }}
        class="window relative win-in outline-none bg-c0 rounded-2xl shadow-2xl flex flex-col min-h-0 min-w-0 overflow-hidden">
        {title && (
          <div class="win-head">
            <h2 class="flex-1 min-w-0 text-head font-semibold tracking-tight truncate">{title}</h2>
            <button onClick={shut} aria-label="Close" class="win-x"><Icon name="close" size={17} /></button>
          </div>
        )}
        <div data-sheet-body class={`relative flex-1 min-h-0 ${flush ? "overflow-y-auto md:overflow-hidden overscroll-contain" : "win-body overflow-y-auto overscroll-contain px-4 md:px-6"} ${title && !flush ? "pt-4" : ""} ${!flush && (title || footer) ? "pb-4" : ""}`}>{children}</div>
        {footer && <div class="win-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ── Confirmation: promise-based replacement for window.confirm. A small centred card: it holds a question, not data. ── */
type Ask = { msg: string; ok: string; danger?: boolean; done: (v: boolean) => void; input?: { secret?: boolean } };
const answer = signal("");
const asking = signal<Ask | null>(null);
export function ask(msg: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((done) => (asking.value = { msg, ok: opts.ok ?? "Confirm", danger: opts.danger, done }));
}
/** Promise-based replacement for window.prompt: resolves to the typed text, or null when cancelled. */
export function askText(msg: string, opts: { ok?: string; value?: string; secret?: boolean } = {}): Promise<string | null> {
  answer.value = opts.value ?? "";
  return new Promise((res) => (asking.value = { msg, ok: opts.ok ?? "OK", input: { secret: opts.secret }, done: (v) => res(v ? answer.value : null) }));
}
const settle = (v: boolean) => { asking.value?.done(v); asking.value = null; };
const field = (a: Ask) => a.input ? <input autofocus class="mt-2 w-full h-10 rounded-lg border border-line bg-c0 px-3 text-body" {...({ type: a.input.secret ? "password" : "text" } as object)} value={answer.value} onInput={(e) => { answer.value = (e.target as HTMLInputElement).value; }} onKeyDown={(e) => e.key === "Enter" && settle(true)} /> : null;

export function AskHost() {
  const a = asking.value;
  /* Escape cancels the question wherever the focus is */
  useLayoutEffect(() => {
    if (!a) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); settle(false); } };
    document.addEventListener("keydown", k, true); return () => document.removeEventListener("keydown", k, true);
  }, [a]);
  if (!a) return null;
  const btns = (
    <>
      <button onClick={() => settle(false)} class="h-12 md:h-9 px-4 rounded-lg border border-line bg-c0 text-c4 text-head md:text-body font-semibold cursor-pointer">Cancel</button>
      <button autofocus={!a.input} onClick={() => settle(true)} class="h-12 md:h-9 px-4 rounded-lg bg-acc text-on-acc text-head md:text-body font-semibold cursor-pointer">{a.ok}</button>
    </>
  );
  return (
    <div class="fixed inset-0 z-[65] flex items-center justify-center p-4" style={{ paddingBottom: `${kb.value + 16}px` }} onKeyDown={(e) => e.key === "Escape" && settle(false)}>
      <div class="absolute inset-0 bg-black/30 sheet-fade" onClick={() => settle(false)} aria-hidden="true" />
      <div role="alertdialog" aria-modal="true" class="relative w-full max-w-sm bg-c0 rounded-2xl shadow-2xl p-5 flex flex-col gap-4">
        <div><p class="text-body leading-snug">{a.msg}</p>{field(a)}</div>
        <div class="flex justify-end gap-2">{btns}</div>
      </div>
    </div>
  );
}

/* ── Filter & Sort: phone collapses a toolbar into one trigger that opens a window. ── */
export function FilterSheet({ children, label = "Filter & sort", compact }: { children: ComponentChildren; label?: string; /** small pill for the page title row */ compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {compact
        ? <button onClick={() => setOpen(true)} aria-label={label} class="shrink-0 h-10 px-3 rounded-lg border border-line bg-c0 text-c4 text-body font-semibold inline-flex items-center gap-1.5 cursor-pointer"><Icon name="rows" size={14} /> Filter</button>
        : <button onClick={() => setOpen(true)} class="h-11 w-full px-3 rounded-lg border border-line bg-c0 text-c4 text-body font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
          <Icon name="rows" size={15} /> {label}
        </button>}
      <Sheet open={open} onClose={() => setOpen(false)} title={label} footer={<button onClick={() => setOpen(false)} class="rounded-lg bg-acc text-on-acc text-head font-semibold cursor-pointer">Done</button>}>
        <div class="flex flex-col items-stretch gap-3 pt-1 [&_select]:w-full [&_label]:w-full [&_label]:block">{children}</div>
      </Sheet>
    </>
  );
}

