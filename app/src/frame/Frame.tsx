import { vOrders } from "../data";
import type { ComponentChildren } from "preact";
import { signal } from "@preact/signals";
import { useEffect, useRef, useState } from "preact/hooks";
import { lazy, useLocation } from "../router";
import { syncState } from "../data/sync";
import { NAV, OTHERS_TABS, sectionOf, YOURS, type NavItem } from "../nav";
import { AskHost, barSig, Icon, isPhone, Tip } from "../ui";
import { ToastHost } from "../ui/toast";
import { attention, batchesSig, can, isExternal, me, moduleOf, packSig, spoolsSig } from "../data";
import { theme, toggleTheme } from "./theme";
import { uploadsSig } from "../data/upload-state";
import { newFor, runNew } from "./create";
import logo from "./logo.webp";
/* the dock is loaded only once a file is actually uploading, the palette only once someone searches */
const UploadDock = lazy<Record<string, never>>(() => import("./UploadDock").then((m) => m.UploadDock));
const Palette = lazy<{ onClose: () => void }>(() => import("./Palette").then((m) => m.Palette));
const finding = signal(false);

/* Breakpoints: phone < 768 (dock), tablet 768–1023 (icon rail, expandable), desktop ≥ 1024 (full sidebar, collapsible).
   Collapse is remembered per device; default = rail on tablet, labels on desktop. */
const readCollapsed = () => {
  try { const v = localStorage.getItem("nav-collapsed"); if (v !== null) return v === "1"; } catch {}
  return innerWidth < 1024;
};
const collapsed = signal(readCollapsed());
const toggleNav = () => {
  collapsed.value = !collapsed.value;
  try { localStorage.setItem("nav-collapsed", collapsed.value ? "1" : "0"); } catch {}
};

addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !isExternal()) { e.preventDefault(); finding.value = !finding.value; } });

/** The menu a person sees: the outside accountant has only the GST desk. */
const menu = () => (isExternal() ? [{ href: "/mauny/gst", label: "GST desk", icon: "money" }, { href: "/settings", label: "Settings", icon: "settings" }] : NAV.filter((n) => can(moduleOf(n.href))));
const urgentCount = () => Object.values(attention(vOrders(), spoolsSig.value, packSig.value, batchesSig.value)).flat().filter((a) => a.t === "danger").length;
const openOrders = () => vOrders().filter((o) => o.stage !== "archived").length;
const Logo = ({ size }: { size: number }) => <img src={logo} alt="" width={size} height={size} class="shrink-0" />;

function Sidebar() {
  const { path } = useLocation();
  const c = collapsed.value, here = isExternal() ? path : sectionOf(path);
  /* narrow: icon with its name below; open: icon and name on one line */
  const row = c ? "flex-col justify-center gap-1 h-[54px] text-meta !leading-none text-center" : "gap-3 h-11 pointer-fine:h-9 px-3 text-body";
  const item = (n: NavItem) => {
    const on = here === n.href, k = n.href === "/work" ? openOrders() : 0;
    return (
      <a key={n.href} href={n.href} aria-current={on ? "page" : undefined}
        class={`relative flex items-center rounded-lg ${row} ${on ? "bg-rail-on text-rail-fg font-semibold" : "text-rail-fg/90 font-medium hover:bg-rail-on/50 hover:text-rail-fg"}`}>
        <span class={`shrink-0 ${on ? "" : "text-rail-dim"}`}><Icon name={n.icon} size={c ? 18 : 16} /></span>
        <span class={c ? "whitespace-nowrap" : "flex-1 min-w-0"}>{n.label}</span>
        {k > 0 && !c && <span aria-label={`${k} open orders`} class="num text-meta font-medium text-rail-dim">{k}</span>}
      </a>
    );
  };
  return (
    <aside aria-label="Main navigation" class={`hidden md:flex flex-col shrink-0 min-h-0 bg-rail text-rail-fg pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] ${c ? "w-[84px]" : "w-[196px]"}`}>
      <a href="/" aria-label="Emerald home" class={`h-14 shrink-0 flex items-center gap-2 ${c ? "justify-center" : "px-4"}`}><Logo size={28} />{!c && <span class="text-head font-semibold tracking-tight">Emerald</span>}</a>
      <nav class={`flex-1 min-h-0 overflow-y-auto overscroll-contain hide-scroll flex flex-col gap-1 pt-1 pb-2 ${c ? "px-1.5" : "px-2"}`}>{menu().map(item)}</nav>
    </aside>
  );
}

/** Bell: a link to the Attention page (inline, never a popup). Badge counts urgent items only. */
function Bell() {
  const n = urgentCount();
  return (
    <a href="/alerts" aria-label={`Attention (${n} urgent)`} title="Attention" class="w-11 h-11 md:w-9 md:h-9 rounded-lg hover:bg-c0 flex items-center justify-center relative shrink-0">
      <Icon name="bell" size={17} />
      {n > 0 && <span class="absolute top-1 right-1 md:top-0 md:right-0 min-w-4 h-4 px-1 rounded-full bg-late text-c0 text-meta leading-4 text-center num">{n}</span>}
    </a>
  );
}

const SYNC: Record<string, [string, string]> = { synced: ["bg-acc", "Synced"], sending: ["bg-c2 animate-pulse", "Saving"], offline: ["bg-warn", "Offline"], error: ["bg-late", "Sync error"] };
function SyncDot() {
  const s = SYNC[syncState.value];
  return s ? <span role="status" aria-label={s[1]} title={s[1]} class={`w-2 h-2 rounded-full shrink-0 mx-1.5 ${s[0]}`} /> : null;
}

/** Top bar. Phone: the page's name on the left, find · needs you · you on the right, like any phone app; the page's own button creates.
    Wider: find anything, create anything, what needs you; the page names itself just below. */
function TopBar() {
  const { path } = useLocation();
  const ext = isExternal();
  const phone = isPhone.value, bar = barSig.value ?? { title: OTHERS_TABS.find((t) => t.href === path)?.label ?? NAV.find((n) => n.href === sectionOf(path))?.label ?? "Emerald" }, sub = "sub" in bar ? bar.sub : undefined;
  if (phone) return (
    <header class="shrink-0 bg-canvas relative z-30 pt-[env(safe-area-inset-top)] px-[max(0px,env(safe-area-inset-left))]">
      <div class="h-14 flex items-center pl-3 pr-1">
        <div class="flex-1 min-w-0 flex items-center gap-1.5">
          {path === "/" && <span class="shrink-0 max-[359px]:hidden"><Logo size={30} /></span>}
          <h1 class={`min-w-0 break-words ${bar.title.length > 18 ? "text-head font-semibold leading-tight" : "t-title"}`}>{bar.title}</h1>
          {sub && <Tip text={sub} />}
        </div>
        <SyncDot />
        {!ext && path === "/" && <NewMenu path={path} />}
        {!ext && <button type="button" onClick={() => (finding.value = true)} aria-label="Search" class="w-11 h-11 shrink-0 rounded-lg grid place-items-center cursor-pointer"><Icon name="search" size={18} /></button>}
        {!ext && <Bell />}
        <You />
      </div>
    </header>
  );
  const iconBtn = "hidden md:flex w-9 h-9 items-center justify-center rounded-lg text-c3 hover:bg-c0 cursor-pointer shrink-0";
  return (
    <header class="shrink-0 bg-canvas relative z-30 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] max-md:pl-[env(safe-area-inset-left)]">
      <div class="h-14 md:h-13 flex items-center gap-1 md:gap-2 px-2 md:px-4 2xl:px-6">
        {!ext && <button onClick={toggleNav} aria-label={collapsed.value ? "Expand navigation" : "Collapse navigation"} title={collapsed.value ? "Expand menu" : "Collapse menu"} aria-expanded={!collapsed.value} class={iconBtn}><Icon name="panel" size={16} /></button>}
        <a href="/" aria-label="Emerald home" class={`${ext ? "" : "md:hidden"} w-11 h-11 flex items-center justify-center shrink-0`}><Logo size={32} /></a>
        {ext ? <span class="flex-1 text-head font-semibold">Emerald</span> : (
          <button onClick={() => (finding.value = true)} aria-label="Search" aria-keyshortcuts="Meta+K Control+K" class="flex-1 md:max-w-[340px] min-w-0 h-10 md:h-9 px-3 rounded-lg bg-c0 border border-line hover:border-c2 flex items-center gap-2 text-c2 text-body text-left cursor-pointer">
            <Icon name="search" size={16} /><span class="flex-1 min-w-0 whitespace-nowrap overflow-hidden">Search<span class="max-md:hidden"> or jump to</span></span><kbd class="hidden lg:inline font-sans text-meta">⌘K</kbd>
          </button>)}
        <div class="ml-auto flex items-center gap-0.5 md:gap-1 shrink-0">
          <SyncDot />
          {!ext && <NewMenu path={path} />}
          {!ext && <Bell />}
          <You />
        </div>
      </div>
    </header>
  );
}

/** Your picture: settings, light or dark, and the pages opened now and then. */
function You() {
  const { path } = useLocation();
  const [on, setOn] = useState(false), dark = theme.value === "dark";
  const box = useRef<HTMLDivElement>(null);
  // no stopPropagation here: the router reads link clicks at the top of the page
  useEffect(() => { if (!on) return; const f = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOn(false); }, k = (e: KeyboardEvent) => e.key === "Escape" && setOn(false); addEventListener("click", f); addEventListener("keydown", k); return () => { removeEventListener("click", f); removeEventListener("keydown", k); }; }, [on]);
  const row = "w-full flex items-center gap-3 h-11 md:h-9 px-3 rounded-lg text-body font-medium text-left hover:bg-c1 cursor-pointer";
  return (
    <div ref={box} class="relative">
      <button type="button" aria-label="Your menu" aria-haspopup="menu" aria-expanded={on} onClick={() => setOn(!on)} class="w-11 h-11 md:w-9 md:h-9 grid place-items-center cursor-pointer rounded-lg hover:bg-c0">
        <span class="w-7 h-7 rounded-full bg-rail text-rail-fg grid place-items-center text-meta font-semibold">{me.value?.name[0]}</span>
      </button>
      {on && (
        <div role="menu" class="absolute right-0 top-11 z-40 w-56 rounded-xl bg-c0 shadow-lift p-1.5 pop-in">
          <div class="px-3 pt-1.5 pb-2 text-body font-semibold truncate">{me.value?.name}</div>
          {YOURS.filter((n) => n.href === "/settings" || (!isExternal() && can(moduleOf(n.href)))).map((n) => <a key={n.href} role="menuitem" href={n.href} aria-current={path === n.href ? "page" : undefined} onClick={() => setOn(false)} class={row}><span class="text-c2"><Icon name={n.icon} size={16} /></span>{n.label}</a>)}
          <button role="menuitem" type="button" onClick={toggleTheme} class={row}><span class="text-c2"><Icon name={dark ? "sun" : "moon"} size={16} /></span>{dark ? "Light mode" : "Dark mode"}</button>
        </div>
      )}
    </div>
  );
}

function NewMenu({ path }: { path: string }) {
  const items = newFor(path);
  const [on, setOn] = useState(false);
  useEffect(() => { if (!on) return; const f = () => setOn(false); addEventListener("click", f); return () => removeEventListener("click", f); }, [on]);
  const cls = `h-10 md:h-9 max-md:w-10 md:px-3.5 rounded-lg border ${path === "/" ? "bg-acc text-on-acc border-transparent hover:brightness-110" : "bg-c0 border-line hover:border-c2"} inline-flex items-center justify-center gap-1.5 text-body font-semibold cursor-pointer`;
  const word = (t: string) => <span class="max-md:sr-only">{t}</span>;
  if (items.length === 1) return <button class={cls} onClick={() => runNew(items[0])}><Icon name="plus" size={16} />{word(`New ${items[0].label.toLowerCase()}`)}</button>;
  return (
    <div class="relative" onClick={(e) => e.stopPropagation()}>
      <button class={cls} aria-haspopup="menu" aria-expanded={on} onClick={() => setOn(!on)}><Icon name="plus" size={16} />{word("New")}</button>
      {on && (
        <div role="menu" class="absolute right-0 top-11 z-40 w-56 rounded-xl bg-c0 shadow-lift p-1.5 pop-in">
          {items.map((it) => (
            <button key={it.label} role="menuitem" onClick={() => { setOn(false); runNew(it); }} class="w-full flex items-center gap-3 h-11 md:h-9 px-3 rounded-lg text-body font-medium text-left hover:bg-c1 cursor-pointer">
              <span class="text-acc"><Icon name={it.icon} size={17} /></span>{it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Phone-only dock (< 768px): the same menu as thumb-zone tabs, in layout flow so it never covers content. */
function Dock() {
  const { path } = useLocation();
  const items = menu();
  const here = isExternal() ? path : sectionOf(path);
  return (
    <nav class="md:hidden relative z-30 isolate shrink-0 bg-c0 border-t border-line [transform:translateZ(0)] flex px-[max(4px,env(safe-area-inset-left))] pb-[env(safe-area-inset-bottom)]" aria-label="Main">
      {items.map((n) => {
        const on = here === n.href;
        return (
          <a key={n.href} href={n.href} aria-current={on ? "page" : undefined}
            class={`flex-1 relative flex flex-col items-center justify-center h-[58px] gap-0.5 text-dock min-w-0 ${on ? "text-c4 font-semibold" : "text-c2 font-medium"}`}>
            <span class={`relative inline-flex items-center justify-center h-7 w-full max-w-14 rounded-full ${on ? "bg-acc-bg text-acc" : ""}`}><Icon name={n.icon} size={21} />
            </span>
            <span>{n.label}</span>
          </a>
        );
      })}
    </nav>
  );
}

export function Frame({ children }: { children: ComponentChildren }) {
  const { path } = useLocation();
  useEffect(() => { finding.value = false; }, [path]);
  return (
    <div class="h-full flex overflow-hidden bg-canvas">
      <Sidebar />
      <div class="flex-1 min-w-0 min-h-0 flex flex-col">
        <TopBar />
        <main class="overflow-hidden flex-1 min-w-0 min-h-0 pr-[env(safe-area-inset-right)] max-md:pl-[env(safe-area-inset-left)]">{children}</main>
        <Dock />
      </div>
      {uploadsSig.value.length > 0 && <UploadDock />}
      {finding.value && <Palette onClose={() => (finding.value = false)} />}
      <ToastHost />
      <AskHost />
    </div>
  );
}
