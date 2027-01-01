import { vOrders } from "../data";
import type { ComponentChildren } from "preact";
import { signal } from "@preact/signals";
import { useEffect, useState } from "preact/hooks";
import { lazy, useLocation } from "../router";
import { syncState } from "../data/sync";
import { NAV, NAV_GROUPS, NAV_TOOLS, type NavItem } from "../nav";
import { AskHost, Icon } from "../ui";
import { ToastHost } from "../ui/toast";
import { segmentOf } from "../data/inventory";
import { attention, batchesSig, tasksSig, can, isExternal, me, moduleOf, packSig, spoolsSig } from "../data";
import { theme, toggleTheme } from "./theme";
import { uploadsSig } from "../data/upload-state";
import { newFor, runNew } from "./create";
import logo from "./logo.webp";
/* the dock is loaded only once a file is actually uploading, the palette only once someone searches */
const UploadDock = lazy<Record<string, never>>(() => import("./UploadDock").then((m) => m.UploadDock));
const Palette = lazy<{ onClose: () => void }>(() => import("./Palette").then((m) => m.Palette));
const finding = signal(false);

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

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

/** The production segments share the /work prefix and have their own rows; every other /work page belongs to Orders. */
const SEG_HREFS = ["/work", "/work/b2b", "/work/inhouse", "/work/warehouse"];
const navOn = (path: string, href: string) => (href === "/work" ? path === href : href === "/work/orders" ? isActive(path, "/work") && ![...SEG_HREFS, "/work/invoice"].includes(path) : isActive(path, href));

const urgentCount = () => Object.values(attention(vOrders(), spoolsSig.value, packSig.value, batchesSig.value)).flat().filter((a) => a.t === "danger").length;
function navCount(href: string) {
  const seg = ({ "/work": "client", "/work/b2b": "bulk", "/work/inhouse": "inhouse" } as Record<string, string>)[href];
  if (seg) return vOrders().filter((o) => o.stage !== "archived" && segmentOf(o) === seg).length;
  return href === "/todo" ? tasksSig.value.filter((t) => !t.done).length : 0;
}
const Logo = ({ size }: { size: number }) => <img src={logo} alt="" width={size} height={size} class="shrink-0" />;

function Sidebar() {
  const { path } = useLocation();
  const c = collapsed.value;
  if (isExternal()) return null;
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((n) => can(moduleOf(n.href)) && !(c && n.sub)) })).filter((g) => g.items.length);
  const item = (n: NavItem) => {
    const on = c && n.href === "/work/orders" ? isActive(path, "/work") && path !== "/work/invoice" : navOn(path, n.href), k = navCount(n.href);
    return (
      <a key={n.href} href={n.href} aria-current={on ? "page" : undefined} title={c ? n.label : undefined} aria-label={c ? n.label : undefined}
        class={`relative flex items-center rounded-[10px] ${c ? "justify-center h-11" : n.sub ? "h-9 ml-[21px] pl-4 pr-2.5 text-[14px]" : "gap-3 h-10 px-3 text-[14.5px]"} ${on ? "bg-rail-on text-rail-fg font-semibold" : `${n.sub ? "text-rail-dim" : "text-rail-fg/90"} font-medium hover:bg-rail-on/50 hover:text-rail-fg`}`}>
        {n.sub ? <span aria-hidden="true" class="absolute -left-px inset-y-0 w-px bg-rail-line" /> : <span class={`shrink-0 ${on ? "" : "text-rail-dim"}`}><Icon name={n.icon} size={19} /></span>}
        {!c && <span class="flex-1 min-w-0">{n.label}</span>}
        {k > 0 && (c ? <span class="absolute top-1 right-1.5 min-w-4 h-4 px-1 rounded-full bg-rail-fg text-rail text-[10px] leading-4 text-center num">{k}</span> : <span class="num text-[13px] font-medium text-rail-dim">{k}</span>)}
      </a>
    );
  };
  const tool = "h-9 flex-1 rounded-[10px] inline-flex items-center justify-center cursor-pointer text-rail-dim hover:bg-rail-on/50 hover:text-rail-fg";
  return (
    <aside aria-label="Main navigation" class={`hidden md:flex flex-col shrink-0 min-h-0 bg-rail text-rail-fg pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] ${c ? "w-[68px]" : "w-[224px]"}`}>
      <a href="/" aria-label="Emerald home" class={`h-[60px] shrink-0 flex items-center gap-2 ${c ? "justify-center" : "px-4"}`}><Logo size={34} />{!c && <span class="text-[19px] font-semibold tracking-tight">Emerald</span>}</a>
      <nav class="flex-1 min-h-0 overflow-y-auto overscroll-contain hide-scroll flex flex-col gap-3 px-2.5 pb-3">
        {groups.map((g, gi) => (
          <div key={g.label || gi} class="flex flex-col gap-px">
            {g.label && (c ? <div class="h-px mx-2 mb-2 bg-rail-line" /> : <div class="px-3 pb-1 text-[12.5px] text-rail-dim">{g.label}</div>)}
            {g.items.map(item)}
          </div>
        ))}
      </nav>
      <div class={`shrink-0 flex gap-0.5 p-2.5 border-t border-rail-line ${c ? "flex-col" : ""}`}>
        {NAV_TOOLS.filter((n) => can(moduleOf(n.href))).map((n) => <a key={n.href} href={n.href} title={n.label} aria-label={n.label} aria-current={isActive(path, n.href) ? "page" : undefined} class={`${tool} ${c ? "!flex-none" : ""} ${isActive(path, n.href) ? "!bg-rail-on !text-rail-fg" : ""}`}><Icon name={n.icon} size={18} /></a>)}
        <button onClick={toggleTheme} title={theme.value === "dark" ? "Light theme" : "Dark theme"} aria-label="Toggle theme" class={`${tool} ${c ? "!flex-none" : ""}`}><Icon name={theme.value === "dark" ? "sun" : "moon"} size={18} /></button>
        <button onClick={toggleNav} title={c ? "Expand sidebar" : "Collapse sidebar"} aria-label={c ? "Expand navigation" : "Collapse navigation"} aria-expanded={!c} class={`${tool} ${c ? "!flex-none" : ""}`}><Icon name="panel" size={18} /></button>
      </div>
    </aside>
  );
}

/** Bell: a link to the Attention page (inline, never a popup). Badge counts urgent items only. */
function Bell() {
  const n = urgentCount();
  return (
    <a href="/alerts" aria-label={`Attention (${n} urgent)`} title="Attention" class="w-11 h-11 md:w-9 md:h-9 rounded-[10px] hover:bg-c0 flex items-center justify-center relative shrink-0">
      <Icon name="bell" size={19} />
      {n > 0 && <span class="absolute top-1 right-1 md:top-0 md:right-0 min-w-4 h-4 px-1 rounded-full bg-late text-c0 text-[10px] leading-4 text-center num">{n}</span>}
    </a>
  );
}

const SYNC: Record<string, [string, string]> = { synced: ["bg-acc", "Synced"], sending: ["bg-c2 animate-pulse", "Saving"], offline: ["bg-warn", "Offline"], error: ["bg-late", "Sync error"] };
function SyncDot() {
  const s = SYNC[syncState.value];
  return s ? <span role="status" aria-label={s[1]} title={s[1]} class={`w-2 h-2 rounded-full shrink-0 mx-1.5 ${s[0]}`} /> : null;
}

/** Top bar: find anything, create anything, what needs you. The page names itself just below. */
function TopBar() {
  const { path } = useLocation();
  const ext = isExternal();
  return (
    <header class="shrink-0 bg-canvas relative z-30 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] max-md:pl-[env(safe-area-inset-left)]">
      <div class="h-14 flex items-center gap-1 md:gap-2 px-2 md:px-5 2xl:px-6">
        <a href="/" aria-label="Emerald home" class={`${ext ? "" : "md:hidden"} w-11 h-11 flex items-center justify-center shrink-0`}><Logo size={32} /></a>
        {ext ? <span class="flex-1 text-[17px] font-semibold">Emerald</span> : (
          <button onClick={() => (finding.value = true)} aria-label="Search" aria-keyshortcuts="Meta+K Control+K" class="flex-1 md:max-w-[420px] min-w-0 h-10 md:h-9 px-3 rounded-[10px] bg-c0 border border-line hover:border-c2 flex items-center gap-2 text-c2 text-[14px] text-left cursor-pointer">
            <Icon name="search" size={16} /><span class="flex-1 min-w-0 whitespace-nowrap overflow-hidden">Search<span class="max-md:hidden"> or jump to</span></span><kbd class="hidden lg:inline font-sans text-[12px]">⌘K</kbd>
          </button>)}
        <div class="ml-auto flex items-center gap-0.5 md:gap-1 shrink-0">
          <SyncDot />
          {!ext && <NewMenu path={path} />}
          {!ext && <Bell />}
          <a href="/settings" aria-label={`Settings — ${me.value?.name}`} title={me.value?.name} class="hidden md:flex w-9 h-9 items-center justify-center shrink-0">
            <span class="w-8 h-8 rounded-full bg-rail text-rail-fg flex items-center justify-center text-[13px] font-semibold">{me.value?.name[0]}</span>
          </a>
        </div>
      </div>
    </header>
  );
}

function NewMenu({ path }: { path: string }) {
  const items = newFor(path);
  const [on, setOn] = useState(false);
  useEffect(() => { if (!on) return; const f = () => setOn(false); addEventListener("click", f); return () => removeEventListener("click", f); }, [on]);
  const cls = `h-10 md:h-9 max-md:w-10 md:px-3.5 rounded-[10px] border ${path === "/" ? "bg-acc text-on-acc border-transparent hover:brightness-110" : "bg-c0 border-line hover:border-c2"} inline-flex items-center justify-center gap-1.5 text-[13.5px] font-semibold cursor-pointer`;
  const word = (t: string) => <span class="max-md:sr-only">{t}</span>;
  if (items.length === 1) return <button class={cls} onClick={() => runNew(items[0])}><Icon name="plus" size={16} />{word(`New ${items[0].label.toLowerCase()}`)}</button>;
  return (
    <div class="relative" onClick={(e) => e.stopPropagation()}>
      <button class={cls} aria-haspopup="menu" aria-expanded={on} onClick={() => setOn(!on)}><Icon name="plus" size={16} />{word("New")}</button>
      {on && (
        <div role="menu" class="absolute right-0 top-11 z-40 w-56 rounded-[14px] bg-c0 shadow-lift p-1.5 pop-in">
          {items.map((it) => (
            <button key={it.label} role="menuitem" onClick={() => { setOn(false); runNew(it); }} class="w-full flex items-center gap-3 h-11 md:h-9 px-3 rounded-lg text-[14px] font-medium text-left hover:bg-c1 cursor-pointer">
              <span class="text-acc"><Icon name={it.icon} size={17} /></span>{it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Phone-only dock (< 768px): 5 thumb-zone tabs, in layout flow so it never covers content. */
function Dock() {
  const { path } = useLocation();
  const items = isExternal()
    ? [{ href: "/mauny/gst", label: "GST desk", icon: "money" }, { href: "/settings", label: "Settings", icon: "settings" }]
    : [...["/", "/work/orders", "/workshop", "/mauny"].map((h) => NAV.find((n) => n.href === h)!), { href: "/more", label: "More", icon: "grid" }].filter((n) => n.href === "/more" || can(moduleOf(n.href)));
  const on5 = (h: string) => isActive(path, h === "/work/orders" ? "/work" : h);
  const moreOn = !items.filter((n) => n.href !== "/more").some((n) => on5(n.href));
  return (
    <nav class="md:hidden relative z-30 isolate shrink-0 bg-c0 border-t border-line [transform:translateZ(0)] flex px-[max(4px,env(safe-area-inset-left))] pb-[env(safe-area-inset-bottom)]" aria-label="Main">
      {items.map((n) => {
        const on = n.href === "/more" ? moreOn : on5(n.href);
        return (
          <a key={n.href} href={n.href} aria-current={on ? "page" : undefined}
            class={`flex-1 relative flex flex-col items-center justify-center h-[58px] gap-0.5 text-[11px] min-w-0 ${on ? "text-c4 font-semibold" : "text-c2 font-medium"}`}>
            <span class={`relative inline-flex items-center justify-center h-7 w-14 rounded-full ${on ? "bg-acc-bg text-acc" : ""}`}><Icon name={n.icon} size={21} />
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
