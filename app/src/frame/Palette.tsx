import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { navigate, useLocation } from "../router";
import { can, moduleOf } from "../data";
import { Icon } from "../ui";
import { pages, searchGroups, type Hit } from "../routes/hits";
import { newFor, runNew } from "./create";

type Row = Hit & { run: () => void };
/** ⌘K: type to find a record or a page; empty, it offers what you can create here and where you can go. */
export function Palette({ onClose }: { onClose: () => void }) {
  const { path } = useLocation();
  const [q, setQ] = useState(""), [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null);
  useEffect(() => { const prev = document.activeElement as HTMLElement | null; input.current?.focus(); return () => prev?.focus?.({ preventScroll: true }); }, []);
  const go = (h: Hit): Row => ({ ...h, run: () => { h.on?.(); navigate(h.href); } });
  const groups = useMemo<[string, Row[]][]>(() => {
    const create = newFor(path).filter((n) => can(moduleOf(n.href))).map((n): Row => ({ k: `new:${n.label}`, t: `New ${n.label.toLowerCase()}`, d: "", href: n.href, icon: n.icon, run: () => runNew(n) }));
    if (!q.trim()) return [["Create", create], ["Go to", pages.slice(0, 13).filter((p) => can(moduleOf(p.href)) && p.href !== path).map(go)]];
    const made = create.filter((r) => r.t.toLowerCase().includes(q.trim().toLowerCase()));
    return [...(made.length ? [["Create", made] as [string, Row[]]] : []), ...searchGroups(q).map(([g, l]): [string, Row[]] => [g, l.filter((h) => can(moduleOf(h.href))).slice(0, 6).map(go)]).filter(([, l]) => l.length)];
  }, [q, path]);
  const rows = groups.flatMap(([, l]) => l);
  const pick = (r?: Row) => { if (r) { onClose(); r.run(); } };
  useEffect(() => { list.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" }); }, [at, q]);
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => (i + 1) % Math.max(1, rows.length)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => (i - 1 + rows.length) % Math.max(1, rows.length)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(rows[at]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "Tab") e.preventDefault(); // the field keeps focus; arrows move through the results
  };
  let i = -1;
  return (
    <div class="fixed inset-0 z-[60] md:p-4 md:pt-[12vh] flex justify-center items-start" onKeyDown={key}>
      <div class="absolute inset-0 bg-black/35 sheet-fade" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label="Search" class="relative w-full md:max-w-[620px] max-md:h-full md:max-h-[66vh] bg-c0 md:rounded-2xl shadow-lift flex flex-col overflow-hidden pop-in max-md:pt-[env(safe-area-inset-top)]">
        <div class="shrink-0 flex items-center gap-3 px-4 h-14 border-b border-line">
          <span class="text-c2"><Icon name="search" size={19} /></span>
          <input ref={input} value={q} onInput={(e) => { setQ((e.target as HTMLInputElement).value); setAt(0); }} role="combobox" aria-expanded="true" aria-controls="pal-list" aria-activedescendant={rows.length ? `pal-${at}` : undefined} aria-label="Search" autocomplete="off" spellcheck={false} enterKeyHint="go"
            placeholder="Order, client, filament, page" class="flex-1 min-w-0 bg-transparent !outline-none text-[17px] placeholder:text-c2" />
          <button onClick={onClose} aria-label="Close search" class="w-10 h-10 -mr-2 rounded-lg text-c2 hover:bg-c1 grid place-items-center cursor-pointer"><Icon name="close" size={17} /></button>
        </div>
        <div ref={list} id="pal-list" role="listbox" aria-label="Results" class="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 pb-3">
          {groups.map(([g, l]) => (
            <div key={g} role="group" aria-label={g}>
              <div class="t-meta px-3 pt-2.5 pb-1">{g}</div>
              {l.map((r) => { const n = ++i, on = n === at; return (
                <div key={r.k} id={`pal-${n}`} role="option" aria-selected={on} onPointerMove={() => on || setAt(n)} onClick={() => pick(r)} class={`flex items-center gap-3 min-h-11 md:min-h-10 px-3 py-1.5 rounded-[10px] cursor-pointer ${on ? "bg-acc-bg" : ""}`}>
                  <span class={on ? "text-acc" : "text-c2"}><Icon name={r.icon} size={18} /></span>
                  <span class="flex-1 min-w-0 text-[14.5px] font-medium">{r.t}</span>
                  {r.d && <span class="t-meta shrink-0 capitalize">{r.d}</span>}
                </div>); })}
            </div>
          ))}
          {!rows.length && <p class="py-10 text-center text-c2">Nothing matches “{q}”.</p>}
        </div>
      </div>
    </div>
  );
}
