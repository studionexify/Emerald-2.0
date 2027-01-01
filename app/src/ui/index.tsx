import { Fragment, toChildArray, type ButtonHTMLAttributes, type ComponentChildren } from "preact";
import { signal } from "@preact/signals";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { can, moduleOf } from "../data/auth";
import { useLocation } from "../router";
import { Icon } from "./icon";
import { FilterSheet, isPhone, leaveTyped, Sheet } from "./sheet";

export { Icon };
export { toast } from "./toast";
export { ask, askText, AskHost, FilterSheet, isDesktop, isPhone, Sheet } from "./sheet";

type Btn = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "ghost"; icon?: string };
export function Button({ variant = "primary", icon, children, class: c, ...rest }: Btn) {
  const v = {
    primary: "bg-acc text-on-acc border-transparent hover:brightness-110",
    outline: "bg-c0 text-c4 border-line hover:border-c2",
    ghost: "bg-transparent text-c4 border-transparent hover:bg-c1",
  }[variant];
  return (
    <button {...rest} class={`inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border text-body font-semibold whitespace-nowrap cursor-pointer disabled:opacity-100 disabled:bg-c1 disabled:text-c2 disabled:border-line ${v} ${c ?? ""}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </button>
  );
}

export function Card({ children, class: c, dark, dashed }: { children: ComponentChildren; class?: string; dark?: boolean; dashed?: boolean }) {
  const base = dark ? "bg-c0 border border-c2" : dashed ? "bg-transparent border border-dashed border-c2" : "bg-c0 border border-line";
  return <section class={`rounded-[var(--radius-card)] p-3.5 md:p-4 min-w-0 ${base} ${c ?? ""}`}>{children}</section>;
}

export function CardTitle({ children, action }: { children: ComponentChildren; action?: ComponentChildren }) {
  return (
    <div class="flex items-center justify-between gap-2 mb-2">
      <h2 class="t-section min-w-0">{children}</h2>
      {action}
    </div>
  );
}

export function Stat({ value, label }: { value: string | number; label: string; dark?: boolean }) {
  return (
    <div class="rounded-[var(--radius-card)] px-3.5 py-2.5 min-w-0 flex flex-col justify-center bg-c0 border border-line">
      <div class="t-meta truncate first-letter:uppercase">{label}</div>
      <div class="num text-fig font-semibold leading-tight mt-0.5">{value}</div>
    </div>
  );
}

export function Big({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div class="num text-3xl md:text-5xl 2xl:text-6xl font-semibold leading-none">{value}</div>
      <div class="text-meta md:text-body mt-1.5 opacity-80">{label}</div>
    </div>
  );
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ComponentChildren; onClick?: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={!!active} class={`h-8 px-3 inline-flex items-center rounded-lg text-body cursor-pointer whitespace-nowrap ${active ? "bg-c0 text-c4 font-semibold shadow-[0_1px_2px_rgb(0_0_0/.14),0_0_0_1px_var(--line)]" : "bg-transparent text-c3 font-medium hover:text-c4"}`}>
      {children}
    </button>
  );
}

export type Tab = { href: string; label: string; /** similar tabs sit together: a divider on the bar, a heading under "More" */ group?: string; /** always under "More", however wide the screen */ more?: boolean };
/** Section tabs: as many as fit stay visible, the rest open from "More". Same control on every screen size. */
const split = (l: Tab[], i: number) => i > 0 && l[i].group !== l[i - 1].group;
export const SectionTabs = ({ tabs }: { tabs: Tab[] }) => (isPhone.value ? <PhoneTabs tabs={tabs} /> : <BarTabs tabs={tabs} />);

/** Phone: one row you swipe sideways, never wrapped or squeezed; the chosen item is brought to the middle. A mouse wheel moves it too. */
export function Swipe({ at, label, class: c, children }: { /** what is chosen now */ at?: string; label: string; class?: string; children: ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current, on = el?.querySelector<HTMLElement>("[aria-current],[aria-pressed=true]"); if (!el || !on) return;
    const mid = () => { el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2; };
    mid(); document.fonts?.ready.then(mid);
  }, [at]);
  return <div ref={box} role="group" aria-label={label} onWheel={(e) => { if (!e.deltaX) e.currentTarget.scrollLeft += e.deltaY; }} class={`swipe hide-scroll relative flex md:flex-wrap min-w-0 overflow-x-auto overscroll-x-contain ${c ?? ""}`}>{children}</div>;
}

/** The same tabs in the same order on every page of a section. */
function PhoneTabs({ tabs }: { tabs: Tab[] }) {
  const { path } = useLocation();
  const on = [...tabs].sort((a, b) => b.href.length - a.href.length).find((t) => path === t.href || path.startsWith(t.href + "/"))?.href;
  return (
    <Swipe label="Sections" at={on} class="flex-1 border-b border-line">
      {tabs.filter((t) => can(moduleOf(t.href))).map((t) => <a key={t.href} href={t.href} aria-current={t.href === on ? "page" : undefined} class={`relative shrink-0 inline-flex items-center h-11 px-3 first:pl-0 text-body whitespace-nowrap ${t.href === on ? "text-c4 font-semibold shadow-[inset_0_-2px_0_var(--acc)]" : "text-c2 font-medium"}`}>{t.label}</a>)}
    </Swipe>
  );
}

function BarTabs({ tabs: all }: { tabs: Tab[] }) {
  const { path } = useLocation();
  const at = [...all].sort((a, b) => b.href.length - a.href.length).find((t) => path === t.href || path.startsWith(t.href + "/")), current = at?.href;
  const tabs = useMemo(() => all.filter((t) => can(moduleOf(t.href))), [all]);
  const box = useRef<HTMLDivElement>(null), ruler = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(tabs.length);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const measure = () => {
      const w = [...ruler.current!.children].map((c, i) => (c as HTMLElement).offsetWidth + (split(tabs, i) ? 17 : 0)), here = tabs.findIndex((t) => t.href === current);
      let n = tabs.filter((t) => !t.more).length;
      for (; n > 1; n--) if (w.slice(0, n).reduce((a, b) => a + b, 0) + (n < tabs.length ? 84 : 0) + (here >= n ? w[here] : 0) <= el.clientWidth + 24) break;
      setFit(n);
    };
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [tabs, current]);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("pointerdown", out); addEventListener("keydown", key);
    return () => { removeEventListener("pointerdown", out); removeEventListener("keydown", key); };
  }, [open]);
  const shown = tabs.slice(0, fit), here = tabs.find((t) => t.href === current);
  if (here && !shown.includes(here)) shown.push(here);
  const rest = tabs.filter((t) => !shown.includes(t)), groups = [...new Set(rest.map((t) => t.group ?? ""))];
  const cls = "relative inline-flex items-center h-10 pointer-coarse:h-11 px-3 text-body whitespace-nowrap";
  return (
    <div ref={box} class="relative border-b border-line">
      <div ref={ruler} aria-hidden="true" class="absolute invisible h-0 overflow-hidden flex pointer-events-none">{tabs.map((t) => <span key={t.href} class={`${cls} font-semibold shrink-0`}>{t.label}</span>)}</div>
      <nav aria-label="Sections" class="flex -mx-3">
        {shown.map((t, i) => { const on = t.href === current; return (<Fragment key={t.href}>
          {split(shown, i) && <span aria-hidden="true" class="w-px h-4 mx-2 self-center shrink-0 bg-c2/40" />}
          <a href={t.href} aria-current={on ? "page" : undefined} class={`${cls} ${on ? "text-c4 font-semibold" : "text-c2 font-medium hover:text-c4"}`}>{t.label}{on && <span aria-hidden="true" class="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-acc" />}</a></Fragment>); })}
        {rest.length > 0 && <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)} class={`${cls} gap-1 cursor-pointer font-medium ${open ? "text-c4" : "text-c2 hover:text-c4"}`}>More<span class={`inline-flex transition-transform ${open ? "rotate-180" : ""}`}><Icon name="down" size={13} /></span></button>}
      </nav>
      {open && <div class="absolute z-40 top-full mt-1.5 right-0 max-w-full max-h-[60dvh] overflow-y-auto rounded-xl bg-c0 shadow-lift p-2 pop-in flex max-md:flex-col md:gap-2">
        {groups.map((g) => <div key={g} class="min-w-44">{g && <div class="t-meta px-3 pt-1.5 pb-1">{g}</div>}{rest.filter((t) => (t.group ?? "") === g).map((t) => <a key={t.href} href={t.href} class="flex items-center h-9 max-md:h-11 px-3 rounded-lg text-body font-medium hover:bg-c1">{t.label}</a>)}</div>)}
      </div>}
    </div>
  );
}

/** Filter control: chips for up to 4 options, a dropdown beyond that. */
export function Pick<T extends string>({ value, on, items, label, title, menu }: { value: T; on: (v: T) => void; items: readonly T[] | T[]; label?: (v: T) => string; title?: string; /** always a dropdown */ menu?: boolean }) {
  const L = label ?? ((x: T) => x[0].toUpperCase() + x.slice(1));
  if (items.length <= 4 && !menu) return <div role="group" aria-label={title} class="inline-flex flex-wrap max-w-full items-center gap-0.5 p-0.5 rounded-lg bg-[color-mix(in_oklab,var(--c-2)_14%,transparent)]">{items.map((x) => <Chip key={x} active={value === x} onClick={() => on(x)}>{L(x).replace(/^./, (c) => c.toUpperCase())}</Chip>)}</div>;
  return (
    <label class="relative inline-block min-w-0">
      <span class="sr-only">{title ?? "Filter"}</span>
      <select value={value} onChange={(e) => on((e.target as HTMLSelectElement).value as T)} aria-label={title ?? "Filter"}
        class="appearance-none cursor-pointer h-9 pl-3 pr-8 rounded-lg bg-c0 border border-line text-body font-medium max-w-full truncate hover:border-c2">
        {items.map((x) => <option key={x} value={x}>{title ? `${title}: ${L(x)}` : L(x)}</option>)}
      </select>
      <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-c3"><Icon name="down" size={12} /></span>
    </label>
  );
}

/** Status without colour: shape + label. */
export type Tone = "done" | "active" | "waiting" | "blocked" | "idle";
export function Status({ tone, children }: { tone: Tone; children: ComponentChildren }) {
  const mark = {
    done: <Icon name="check" size={11} />,
    active: <span class="w-1.5 h-1.5 rounded-full bg-acc animate-pulse" />,
    waiting: <Icon name="hourglass" size={11} />,
    blocked: <Icon name="alert" size={11} />,
    idle: <span class="w-1.5 h-1.5 rounded-full bg-current opacity-60" />,
  }[tone];
  const pill = { done: "bg-grn-bg text-grn", active: "bg-acc-bg text-c4", waiting: "bg-amb-bg text-amb", blocked: "bg-red-bg text-red", idle: "bg-c1 text-c2" }[tone];
  return (
    <span class={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-meta font-semibold whitespace-nowrap ${pill}`}>
      {mark}
      <span class="inline-block first-letter:uppercase">{children}</span>
    </span>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <div class="h-1.5 rounded-full bg-c1 overflow-hidden" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div class="h-full bg-acc rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/** Small (i) next to a title; the explanation shows only on hover / focus. */
export function Tip({ text, children }: { text?: string; children?: ComponentChildren }) {
  return (
    <span class="relative inline-flex group align-middle shrink-0 max-md:w-11 max-md:h-11 max-md:-m-3.5 max-md:items-center max-md:justify-center" tabIndex={0} aria-label={text}>
      <span class="w-4 h-4 grid place-items-center text-c3 hover:text-c4 cursor-help"><Icon name="info" size={14} /></span>
      <span role="tooltip" class="pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 z-50 w-max max-w-[280px] max-md:fixed max-md:left-3 max-md:right-3 max-md:top-20 max-md:translate-x-0 max-md:w-auto max-md:max-w-none max-md:text-body rounded-lg bg-c4 text-c0 text-meta font-medium leading-snug px-2.5 py-1.5 shadow-lg hidden group-hover:block group-focus:block whitespace-normal normal-case tracking-normal">{text ?? children}</span>
    </span>
  );
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ComponentChildren }) {
  return (
    <div class="flex flex-col items-center justify-center text-center py-8 gap-2">
      <div class="text-body font-semibold text-c3">{title}</div>
      {hint && <p class="t-meta max-w-[36ch]">{hint}</p>}
      {action}
    </div>
  );
}

/** Height-animated collapse with no layout jump: grid rows 0fr → 1fr. Content stays mounted only while open. */
export function Collapse({ open, children, id }: { open: boolean; children: ComponentChildren; id?: string }) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => { if (open) setMounted(true); }, [open]);
  return (
    <div id={id} class="disc-x grid min-w-0" data-open={open ? "" : undefined} aria-hidden={!open} {...{ inert: !open || undefined }}
      onTransitionEnd={(e) => e.target === e.currentTarget && !open && setMounted(false)}>
      <div class="min-h-0 overflow-hidden">{(open || mounted) && children}</div>
    </div>
  );
}

/** A page's list; its open record shows in the window. Closing (Esc, outside, Back) presses the record's own Close, so an unsaved form can ask first. */
export function Split({ detail, children }: { detail: ComponentChildren | null; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div class="relative min-h-0 h-full">
      <div data-split-main class="page-scroll relative min-w-0 min-h-0 h-full overflow-y-auto overflow-x-auto overscroll-contain px-3 md:px-5 2xl:px-6 py-3 md:py-4">
        <div class="flex flex-col gap-5">{children}</div>
      </div>
      {detail && <Sheet onClose={() => ref.current?.querySelector<HTMLButtonElement>("[data-close]")?.click()}><div ref={ref} data-rec>{detail}</div></Sheet>}
    </div>
  );
}

/** Title and Close of a record shown in the window. */
export function DetailHead({ title, onClose, guard }: { title: ComponentChildren; onClose: () => void; /** a form: ask before losing what was typed */ guard?: boolean }) {
  const el = useRef<HTMLDivElement>(null), win = () => el.current!.closest<HTMLElement>("[data-window]");
  useEffect(() => { delete win()?.dataset.typed; }, [guard]);
  return (
    <div ref={el} class="win-head">
      <h2 class="flex-1 min-w-0 text-head font-semibold tracking-tight break-words leading-snug">{title}</h2>
      <button data-close class="win-x" onClick={() => (guard ? leaveTyped(win(), onClose) : onClose())} aria-label="Close"><Icon name="close" size={17} /></button>
    </div>
  );
}

/** In-page sub-sections: chips for ≤3, dropdown beyond. */
export function SubTabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  const m = new Map(items);
  return <Pick value={value} on={onChange} items={items.map(([k]) => k)} label={(k) => m.get(k) ?? k} />;
}

/** Phone: the page head floats over the list and slides away (transform only, so nothing reflows and the list never
    jumps) once you have scrolled down a little; any deliberate scroll up, or reaching the top, slides it back. */
function useHeadFold(on: boolean, headH: () => number) {
  const [open, setOpen] = useState(true);
  const [under, setUnder] = useState(false); // list content is under the head → hairline edge
  const st = useRef<{ y: number; acc: number; el?: HTMLElement }>({ y: 0, acc: 0 });
  const { path } = useLocation();
  useEffect(() => { if (!on) setOpen(true); }, [on]);
  useEffect(() => { st.current = { y: 0, acc: 0 }; setOpen(true); setUnder(false); }, [path]); // a new view starts with its head shown
  // after any re-render (filter, new data): if the list is back at the top or no longer scrolls, bring the head back
  useEffect(() => { const el = st.current.el; if (!open && el && (!el.isConnected || el.scrollTop <= headH() || el.scrollHeight - el.clientHeight < 4)) setOpen(true); });
  const onScroll = (e: Event) => {
    if (!on) return;
    const el = e.target as HTMLElement;
    if (!(el instanceof HTMLElement) || el.scrollHeight - el.clientHeight < 4) return; // sideways rows, short pages
    const s = st.current;
    if (s.el !== el) { s.el = el; s.y = el.scrollTop; s.acc = 0; }
    const y = el.scrollTop, dy = y - s.y, max = el.scrollHeight - el.clientHeight;
    s.y = y;
    const u = y > 1; if (u !== under) setUnder(u);
    if (y <= headH()) { s.acc = 0; if (!open) setOpen(true); return; } // near the top the head always shows
    if (y < 0 || y > max) return; // iOS rubber-band, either end
    if (dy > 0 !== s.acc > 0) s.acc = 0; // direction changed: start counting afresh
    s.acc += dy;
    if (open && s.acc > 28) setOpen(false);
    else if (!open && s.acc < -20) setOpen(true);
  };
  return { open, under, onScroll };
}

/** Phone: the open page's name, shown by the app bar (frame/Frame.tsx). */
export const barSig = signal<{ title: string; sub?: string } | null>(null);

/** A page: fixed head (title, actions, tabs, toolbar) + its own scroll area. Phone: the head floats over the list and slides away while scrolling down. */
export function Page({ title, sub, actions, tabs, toolbar, strip, detail, narrow, children }: {
  title: string; sub?: string; actions?: ComponentChildren; tabs?: Tab[]; toolbar?: ComponentChildren; /** Always-visible band under the toolbar (outside the scroll area). */ strip?: ComponentChildren;
  /** Pass to show an inline detail column (undefined = plain page). */ detail?: ComponentChildren | null; children: ComponentChildren;
  /** Reading width on big screens: head and content centred, not stretched edge to edge. */ narrow?: boolean;
}) {
  const nw = narrow ? " w-full max-w-3xl mx-auto" : "";
  const phone = isPhone.value;
  const headRef = useRef<HTMLDivElement>(null);
  const [hh, setHh] = useState(0);
  useLayoutEffect(() => {
    const el = headRef.current; if (!phone || !el) return;
    const m = () => setHh(Math.round(el.offsetHeight)); m();
    const ro = new ResizeObserver(m); ro.observe(el); return () => ro.disconnect();
  }, [phone]);
  useLayoutEffect(() => { if (!phone) return; barSig.value = { title, sub: tabs || !toolbar ? sub : undefined }; return () => { barSig.value = null; }; }, [phone, title, sub, !tabs && !!toolbar]);
  const fold = useHeadFold(phone, () => hh);
  const folded = phone && !fold.open;
  const head = (
    <header class={"flex items-center gap-3 min-w-0 min-h-9" + nw}>
      <div class="min-w-0 flex-1 flex items-center gap-2">
        <h1 class="t-title shrink-0 whitespace-nowrap">{title}</h1>
        {sub && <Tip text={sub} />}
      </div>
      {actions && <div class="flex flex-wrap justify-end gap-2 shrink-0">{actions}</div>}
    </header>
  );
  return (
    <div data-page class="relative flex flex-col h-full min-h-0" style={phone ? { "--head-h": `${hh}px`, "--sticky-top": folded ? "0px" : `${hh}px` } : undefined}>
      <div ref={headRef} data-page-head {...{ inert: folded || undefined }}
        class={phone
          ? `head-float absolute inset-x-0 top-0 z-20 flex flex-col gap-2 px-3 bg-canvas ${tabs || toolbar || strip ? "pb-1" : ""} ${fold.under && !folded ? "head-edge" : ""}`
          : "relative z-20 shrink-0 flex flex-col gap-2.5 px-5 2xl:px-6 pt-1 pb-1 bg-canvas"}
        style={phone ? { transform: folded ? "translate3d(0,-100%,0)" : "none" /* any transform would trap the filter sheet inside the head */ } : undefined}>
        {!phone && head}
        {phone ? (tabs || toolbar) && <div class="flex items-center justify-end gap-2 min-w-0">{tabs ? <SectionTabs tabs={tabs} /> : sub && <p class="flex-1 min-w-0 t-meta">{sub}</p>}{toolbar && <FilterSheet compact>{toolbar}</FilterSheet>}</div> : tabs && <SectionTabs tabs={tabs} />}
        {toolbar && !phone && <div class="flex flex-wrap items-center gap-2 min-w-0">{toolbar}</div>}
        {strip}
      </div>
      <div class="flex-1 min-h-0" onScrollCapture={fold.onScroll}>
        {detail !== undefined ? (
          <Split detail={detail}>{children}</Split>
        ) : (
          <div class="page-scroll relative h-full overflow-y-auto overscroll-contain px-3 md:px-5 2xl:px-6 py-3 md:py-4">
            <div class={"flex flex-col gap-4" + nw}>
              {children}
            </div>
          </div>
        )}
      </div>
      {actions && <ActionDock>{actions}</ActionDock>}
    </div>
  );
}

/** Phone-only action bar above the dock. One or two buttons sit side by side; with more, the main one keeps the bar and the rest wait under "···". */
export function ActionDock({ children }: { children: ComponentChildren }) {
  const [on, setOn] = useState(false);
  useEffect(() => { if (!on) return; const f = () => setOn(false), k = (e: KeyboardEvent) => e.key === "Escape" && f(); addEventListener("click", f); addEventListener("keydown", k); return () => { removeEventListener("click", f); removeEventListener("keydown", k); }; }, [on]);
  const flat = (c: ComponentChildren): ReturnType<typeof toChildArray> => toChildArray(c).flatMap((x) => (typeof x === "object" && x.type === Fragment ? flat(x.props.children) : [x]));
  const all = flat(children), main = all.at(-1), rest = all.length > 2 ? all.slice(0, -1) : [];
  if (!all.length) return null;
  const btn = "[&_button]:h-11 [&_button]:w-full [&_button]:!px-3 [&_a]:!h-11 [&_a]:w-full [&_label]:!h-11 [&_label]:w-full [&_label]:justify-center";
  return (
    <div data-actions class="md:hidden relative z-10 shrink-0 border-t border-line bg-c0 px-3 py-1.5 flex gap-2">
      {rest.length > 0 && <>
        <button type="button" aria-label="More actions" aria-haspopup="true" aria-expanded={on} onClick={(e) => { e.stopPropagation(); setOn(!on); }} class="w-11 h-11 shrink-0 rounded-lg border border-line grid place-items-center cursor-pointer"><Icon name="more" size={18} /></button>
        {on && <div class={`absolute left-3 bottom-full mb-2 min-w-52 max-w-[calc(100vw-24px)] p-1.5 rounded-xl bg-c0 shadow-lift pop-in flex flex-col [&_button]:!justify-start [&_button]:border-transparent [&_button]:gap-3 ${btn}`}>{rest}</div>}
      </>}
      {(rest.length ? [main] : all).map((x, i) => <div key={i} class={`min-w-0 flex-auto ${btn}`}>{x}</div>)}
    </div>
  );
}

/** Section divider: label, count, a rule that runs to the edge, optional action. */
export function Section({ title, note, action, fold, children }: { title: string; note?: string; action?: ComponentChildren; /** Phone: start folded to one row with this summary; tap opens. */ fold?: string; children: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  if (fold !== undefined && isPhone.value) return (
    <section class="min-w-0 rounded-[var(--radius-card)] bg-c0 border border-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} class="w-full min-h-[56px] px-4 py-2 flex items-center gap-3 text-left cursor-pointer">
        <span class="min-w-0 flex-1"><span class="block text-head font-semibold text-c4">{title}</span><span class="block t-meta num">{fold}</span></span>
        <span class={`text-c2 inline-flex transition-transform ${open ? "rotate-90" : ""}`}><Icon name="right" size={14} /></span>
      </button>
      <Collapse open={open}><div class="px-3 pb-3 flex flex-col gap-2">{action && <div class="flex justify-end px-1">{action}</div>}{children}</div></Collapse>
    </section>
  );
  return (
    <section class="flex flex-col gap-1 min-w-0">
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1 min-h-9">
        <h2 class="t-section whitespace-nowrap">{title}</h2>
        {note && <span class="t-meta whitespace-nowrap num">{note}</span>}
        <span class="flex-1" aria-hidden="true" />
        {action}
      </div>
      {children}
    </section>
  );
}

export function Fact({ label, value }: { label: string; value: ComponentChildren }) {
  return (
    <div>
      <div class="t-meta">{label}</div>
      <div class="text-body font-semibold mt-0.5 num">{value}</div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <label class="flex flex-col gap-1 text-body min-w-0">
      <span class="block text-meta font-medium text-c3 first-letter:uppercase">{label}</span>
      {children}
    </label>
  );
}

export const inputCls = "h-9 px-3 rounded-lg border border-line bg-c0 text-c4 text-body placeholder:text-c2 w-full hover:border-c2 focus:border-acc focus:ring-3 focus:ring-acc/20 outline-none";

/** Split-row key/value: label left, value right on one baseline. */
export function KV({ label, value, strong }: { label: ComponentChildren; value: ComponentChildren; strong?: boolean }) {
  return (
    <div class="flex items-baseline justify-between gap-3 py-1.5 border-t border-line first:border-0 min-w-0">
      <span class="text-body text-c3 min-w-0 truncate">{label}</span>
      <span class={`num text-body whitespace-nowrap ${strong ? "font-bold" : "font-medium"}`}>{value}</span>
    </div>
  );
}

const FOLD = new Map<string, boolean | undefined>();
/** Collapsible section for inspectors: one hairline row, opens in place. */
export function Fold({ title, meta, open, action, children, id }: { title: ComponentChildren; meta?: ComponentChildren; hue?: string; open?: boolean; action?: ComponentChildren; children: ComponentChildren; /** remembers open/closed */ id?: string }) {
  const o = id && FOLD.has(id) ? FOLD.get(id) : open;
  return (
    <details open={o} onToggle={id ? (e) => FOLD.set(id, (e.currentTarget as HTMLDetailsElement).open) : undefined} class="min-w-0 border-t border-line">
      <summary class="flex items-center gap-2 h-11 -mx-2 px-2 rounded-lg select-none cursor-pointer hover:bg-c1/60">
        <span class="text-body font-semibold min-w-0 truncate">{title}</span>
        {meta && <span class="ml-auto t-meta num whitespace-nowrap truncate">{meta}</span>}
        {action && <span class={meta ? "" : "ml-auto"} onClick={(e) => e.stopPropagation()}>{action}</span>}
        <span class={`chev inline-flex text-c2 ${meta || action ? "" : "ml-auto"}`}><Icon name="right" size={13} /></span>
      </summary>
      <div class="pb-3.5">{children}</div>
    </details>
  );
}

/** Disclosure triangle: collapsed detail behind a summary row. */
export function Disclosure({ title, meta, open, children, class: c }: { title: ComponentChildren; meta?: ComponentChildren; open?: boolean; children: ComponentChildren; class?: string }) {
  return (
    <details open={open} class={`rounded-[var(--radius-card)] bg-c0 border border-line min-w-0 ${c ?? ""}`}>
      <summary class="flex items-center gap-2 h-11 pointer-fine:h-9 px-4 select-none">
        <span class="chev text-c2 inline-flex"><Icon name="right" size={12} /></span>
        <span class="text-body font-semibold min-w-0 truncate">{title}</span>
        {meta && <span class="ml-auto t-meta num whitespace-nowrap">{meta}</span>}
      </summary>
      <div class="px-4 pb-4">{children}</div>
    </details>
  );
}

/** Inline meter: thin bar + figure. */
export function Meter({ value, label }: { value: number; label?: ComponentChildren }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <span class="inline-flex items-center gap-2 min-w-0 w-full">
      <span class="flex-1 h-1 rounded-full bg-c1 overflow-hidden min-w-[40px]"><span class={`block h-full rounded-full ${v < 20 ? "bg-warn" : "bg-acc"}`} style={{ width: `${v}%` }} /></span>
      {label !== undefined && <span class="num text-meta text-c3 whitespace-nowrap">{label}</span>}
    </span>
  );
}

/** Waterfall (masonry): items go, in order, into whichever column is shortest; column count follows the available width. */
export function Waterfall({ items, min = 340, max = 4, gap = "gap-4" }: { items: [number, ComponentChildren][]; min?: number; max?: number; gap?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setN(Math.max(1, Math.min(max, Math.floor((e.contentRect.width + 16) / (min + 16))))));
    ro.observe(el); return () => ro.disconnect();
  }, [min, max]);
  const cols: ComponentChildren[][] = Array.from({ length: n }, () => []); const h = Array(n).fill(0);
  items.forEach(([w, node]) => { const i = h.indexOf(Math.min(...h)); cols[i].push(node); h[i] += w; });
  return <div ref={ref} class={`flex items-start ${gap}`}>{cols.map((c, i) => <div key={i} class={`flex-1 min-w-0 flex flex-col ${gap}`}>{c}</div>)}</div>;
}

/** Waterfall for cards of unknown height: CSS columns, each card kept whole. */
export function Flow({ children, w = 380 }: { children: ComponentChildren; w?: number }) {
  return <div style={{ columnWidth: `${w}px`, columnGap: "1rem" }} class="[&>*]:break-inside-avoid [&>*]:mb-4 [&>*]:block -mb-4">{children}</div>;
}
