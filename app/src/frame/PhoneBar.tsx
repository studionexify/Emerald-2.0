/** Phone: one bar does everything. Burger (the whole app) · the page's name (its neighbours) · filter · ··· · +
    Every icon keeps its place on every page, and everything it opens drops down from this bar. Nothing scrolls sideways. */
import { Fragment, toChildArray, type ComponentChildren, type VNode } from "preact";
import { useEffect, useState } from "preact/hooks";
import { useLocation } from "../router";
import { MAUNY_TABS, OTHERS_TABS, pagesOf, SALES_TABS, sectionOf, WORKSHOP_TABS, YOURS, type NavItem } from "../nav";
import { barSig, Button, Collapse, Icon, useBack, type Tab } from "../ui";
import { can, isExternal, me, moduleOf } from "../data";
import { theme, toggleTheme } from "./theme";
import { newFor, runNew } from "./create";

type Open = "" | "nav" | "pages" | "filter" | "more" | "add";
const INSIDE: Record<string, Tab[]> = { "/quotation": SALES_TABS, "/workshop": WORKSHOP_TABS, "/mauny": MAUNY_TABS, "/calculator": OTHERS_TABS };
const allowed = (l: Tab[]) => l.filter((t) => can(moduleOf(t.href)));
const inPath = (path: string, l: Tab[]) => [...l].sort((a, b) => b.href.length - a.href.length).find((t) => path === t.href || path.startsWith(t.href + "/"));

/** The page's buttons, out of their fragments; a "More" menu among them gives its own rows. */
const flat = (c: ComponentChildren): VNode<any>[] => toChildArray(c).flatMap((x) => (typeof x !== "object" ? [] : x.type === Fragment || (x.props as any).menu ? flat(x.props.children) : [x as VNode<any>]));

const sq = "w-10 h-10 shrink-0 rounded-lg grid place-items-center cursor-pointer";
const rows = "[&_:is(button,label)]:!w-full [&_:is(button,label)]:!h-11 [&_:is(button,label)]:!px-3 [&_:is(button,label)]:!justify-start [&_:is(button,label)]:!gap-3 [&_:is(button,label)]:!border-transparent [&_:is(button,label)]:!bg-transparent [&_:is(button,label)]:!text-c4 [&_:is(button,label)]:!font-medium [&_:is(button,label)]:text-left [&_svg]:!w-4.5 [&_svg]:!h-4.5 [&_svg]:text-acc";

export function PhoneBar({ menu, alerts, sync, find }: { menu: NavItem[]; alerts: number; sync: ComponentChildren; find: () => void }) {
  const { path } = useLocation();
  const [open, setOpen] = useState<Open>(""), close = () => setOpen("");
  useEffect(close, [path]);
  useBack(!!open, close);
  const ext = isExternal(), home = path === "/", bar = barSig.value, pages = ext ? [] : allowed(pagesOf(path)), here = inPath(path, pages);
  const section = path.startsWith("/settings") ? "Settings" : menu.find((n) => n.href === sectionOf(path))?.label;
  const name = here?.label ?? bar?.title ?? section ?? "Emerald";
  const acts = home && !ext ? newFor(path).map((it) => <Button key={it.label} icon={it.icon} onClick={() => runNew(it)}>{it.label}</Button>) : flat(bar?.actions);
  /* "+" makes something new. Finishing something is a tick there. Any other button keeps its words, under the dots. */
  const last = acts.at(-1), plus = home ? acts : acts.filter((a) => a.props.icon === "plus"), main = plus.length ? plus : last?.props.icon === "check" && !last.props.variant ? [last] : [];
  const rest = acts.filter((a) => !main.includes(a));
  const icon = (k: Open, label: string, i: string, cls = "") => <button type="button" aria-label={label} aria-haspopup="true" aria-expanded={open === k} onClick={() => setOpen(open === k ? "" : k)} class={`${sq} ${open === k ? "bg-c1" : ""} ${cls}`}><Icon name={open === k ? "close" : i} size={19} /></button>;
  /* closed menus stay in the page, hidden, so "+ New" from elsewhere can press the button inside */
  const drop = (k: Open, cls: string, body: ComponentChildren, stay?: boolean) => <div data-drop={k} hidden={open !== k} onClick={stay ? undefined : (e) => { if ((e.target as Element).closest("button,a,label")) close(); }} class={`absolute top-full z-10 max-h-[70dvh] overflow-y-auto overscroll-contain rounded-xl bg-c0 border border-line shadow-lift p-1.5 pop-in ${cls}`}>{body}</div>;
  return (
    <header class={`shrink-0 bg-canvas relative ${open ? "z-40" : "z-30"} pt-[env(safe-area-inset-top)] px-[max(0px,env(safe-area-inset-left))]`}>
      {open && open !== "nav" && <div aria-hidden="true" onClick={close} class="fixed inset-0 bg-black/30 sheet-fade" />}
      <div data-bar class="relative bg-canvas h-12 flex items-center gap-0.5 px-1">
        <button type="button" aria-label={alerts && !ext ? `Menu, ${alerts} urgent` : "Menu"} aria-haspopup="true" aria-expanded={open === "nav"} onClick={() => setOpen("nav")} class={`${sq} relative`}><Icon name="menu" size={20} />{alerts > 0 && !ext && !home && <span class="absolute top-2 right-1.5 w-2 h-2 rounded-full bg-late ring-2 ring-canvas" />}</button>
        {pages.length > 1
          ? <button type="button" aria-haspopup="true" aria-expanded={open === "pages"} onClick={() => setOpen(open === "pages" ? "" : "pages")} class="flex-1 min-w-0 h-11 px-1 flex items-center text-left cursor-pointer">
            <span class="min-w-0"><span class="block text-meta text-c3 leading-none">{section}</span><h1 class="flex items-center gap-1 text-head font-semibold leading-tight mt-0.5"><span class="min-w-0">{name}</span><span class={`shrink-0 inline-flex text-c3 transition-transform ${open === "pages" ? "rotate-180" : ""}`}><Icon name="down" size={14} /></span></h1></span>
          </button>
          : <h1 class="flex-1 min-w-0 px-1 text-fig font-semibold tracking-tight leading-tight">{name}</h1>}
        {sync}
        {home && !ext && <button type="button" onClick={find} aria-label="Search" class={sq}><Icon name="search" size={19} /></button>}
        {home && !ext && <a href="/alerts" aria-label={`Attention (${alerts} urgent)`} class={`${sq} relative`}><Icon name="bell" size={19} />{alerts > 0 && <span class="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-late text-c0 text-meta leading-4 text-center num">{alerts}</span>}</a>}
        {bar?.toolbar && icon("filter", "Filter", "filter")}
        {rest.length > 0 && icon("more", "More actions", "more")}
        {main.length === 1 && <span class="contents [&_button]:!w-10 [&_button]:!h-10 [&_button]:!p-0 [&_button]:!gap-0 [&_button]:!text-[0px] [&_button]:!bg-acc [&_svg]:text-on-acc [&_button]:shrink-0 [&_button]:!mx-0.5 [&_svg]:!w-5 [&_svg]:!h-5">{main}</span>}
        {main.length > 1 && icon("add", "New", "plus", "!bg-acc text-on-acc mx-0.5")}
      </div>
      {pages.length > 1 && drop("pages", "inset-x-2", <nav aria-label="Pages" class="grid grid-cols-2 gap-0.5">{pages.map((t) => <a key={t.href} href={t.href} aria-current={t === here ? "page" : undefined} class={`min-w-0 min-h-11 px-2 py-1 rounded-lg flex items-center gap-2 text-body leading-tight ${t === here ? "bg-acc-bg text-acc font-semibold" : "font-medium"}`}><span class={`shrink-0 ${t === here ? "" : "text-c3"}`}><Icon name={t.icon!} size={17} /></span><span class="min-w-0">{t.label}</span></a>)}
        {bar?.sub && <p class="col-span-2 t-meta px-2 pt-1.5 pb-1 border-t border-line mt-1">{bar.sub}</p>}</nav>)}
      {bar?.toolbar && drop("filter", "inset-x-2 !p-3", <div class="flex flex-col items-stretch gap-2.5 [&_select]:!w-full [&_label]:w-full [&_label]:block">{bar.toolbar}</div>, true)}
      {rest.length > 0 && drop("more", `right-2 min-w-52 max-w-[calc(100%-16px)] flex flex-col ${rows}`, rest)}
      {main.length > 1 && drop("add", `right-2 min-w-52 max-w-[calc(100%-16px)] flex flex-col ${rows}`, main)}
      {open === "nav" && <Drawer menu={menu} alerts={alerts} find={find} close={close} />}
    </header>
  );
}

/** The whole app in one list. A section opens in place; the one you are in is already open. */
function Drawer({ menu, alerts, find, close }: { menu: NavItem[]; alerts: number; find: () => void; close: () => void }) {
  const { path } = useLocation(), ext = isExternal(), at = ext ? path : sectionOf(path), dark = theme.value === "dark";
  const [on, setOn] = useState(at);
  const row = "w-full min-h-11 px-3 rounded-lg flex items-center gap-3 text-left text-body font-medium cursor-pointer";
  const pic = (i: string, hot?: boolean) => <span class={`shrink-0 ${hot ? "text-acc" : "text-c3"}`}><Icon name={i} size={18} /></span>;
  const link = (href: string, label: string, i: string, extra?: ComponentChildren) => { const cur = at === href || path === href; return <a key={href} href={href} onClick={close} aria-current={cur ? "page" : undefined} class={`${row} ${cur ? "bg-acc-bg text-acc font-semibold" : ""}`}>{pic(i, cur)}<span class="flex-1">{label}</span>{extra}</a>; };
  return (
    <div class="fixed inset-0 z-50">
      <div aria-hidden="true" onClick={close} class="absolute inset-0 bg-black/40 sheet-fade" />
      <nav aria-label="Menu" class="absolute inset-y-0 left-0 w-[min(300px,86vw)] bg-c0 shadow-2xl flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] drawer-in">
        <div class="h-14 shrink-0 pl-3 pr-1.5 flex items-center gap-2.5 border-b border-line">
          <span class="w-8 h-8 shrink-0 rounded-full bg-rail text-rail-fg grid place-items-center text-body font-semibold">{me.value?.name[0]}</span>
          <span class="flex-1 min-w-0 text-body font-semibold truncate">{me.value?.name}</span>
          <button type="button" onClick={toggleTheme} aria-label={dark ? "Light mode" : "Dark mode"} class={sq}><Icon name={dark ? "sun" : "moon"} size={18} /></button>
          <button type="button" onClick={close} aria-label="Close menu" class={sq}><Icon name="close" size={18} /></button>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2">
          {!ext && <button type="button" onClick={() => { close(); find(); }} class={`${row} border border-line !font-normal text-c2 mb-2`}><Icon name="search" size={17} />Search</button>}
          {menu.map((n) => { const kids = ext ? [] : allowed(INSIDE[n.href] ?? []); if (!kids.length) return link(n.href, n.label, n.icon); const open = on === n.href, cur = inPath(path, kids); return (
            <div key={n.href}>
              <button type="button" aria-expanded={open} onClick={() => setOn(open ? "" : n.href)} class={row}>{pic(n.icon, at === n.href)}<span class="flex-1">{n.label}</span><span class={`text-c3 inline-flex transition-transform ${open ? "rotate-180" : ""}`}><Icon name="down" size={15} /></span></button>
              <Collapse open={open}><div class="ml-5 pl-3 border-l border-line mb-1">{kids.map((t) => <a key={t.href} href={t.href} onClick={close} aria-current={t === cur ? "page" : undefined} class={`min-h-10 px-2.5 rounded-lg flex items-center gap-2.5 text-body ${t === cur ? "bg-acc-bg text-acc font-semibold" : ""}`}>{pic(t.icon!, t === cur)}{t.label}</a>)}</div></Collapse>
            </div>); })}
          <div class="border-t border-line mt-2 pt-2">
            {!ext && link("/alerts", "Attention", "bell", alerts > 0 && <span class="min-w-5 h-5 px-1.5 rounded-full bg-late text-c0 text-meta leading-5 text-center num">{alerts}</span>)}
            {YOURS.filter((n) => n.href === "/settings" || (!ext && can(moduleOf(n.href)))).map((n) => link(n.href, n.label, n.icon))}
          </div>
        </div>
      </nav>
    </div>
  );
}
