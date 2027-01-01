/* Separate from ./index so the table is not in the first load (see scripts/size-check.mjs): import it from here. */
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Empty, Collapse, Icon } from "./index";

/** card: where the column goes in the phone record card. Default = split key/value row; "status" = pill beside the title; "foot" = bottom meta line; "hide" = desktop only.
    level 2 = secondary data: hidden from the scannable row, revealed by the row's + toggle (desktop/tablet) and in the record sheet (phone). */
export type Col<T> = { key: string; label: string; render: (row: T) => ComponentChildren; align?: "right"; hideTablet?: boolean; card?: "status" | "foot" | "hide"; level?: 2 };
/** Table on iPad/desktop; vertical record cards on phone. Never scrolls sideways.
    act = the single contextual action for the row's current state; expand = extra Level-2 content under the row. */
export function Table<T>({ cols: all, rows, rowKey, onRow, act, expand }: { cols: Col<T>[]; rows: T[]; rowKey: (r: T) => string; onRow?: (r: T) => void; act?: (r: T) => ComponentChildren; expand?: (r: T) => ComponentChildren }) {
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  if (!rows.length) return <Empty title="Nothing here yet" />;
  const cols = all.filter((c) => c.level !== 2), l2 = all.filter((c) => c.level === 2);
  const canExpand = l2.length > 0 || !!expand;
  const toggle = (k: string) => setOpenRows((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const [head, ...rest] = cols;
  const hid = (c: Col<T>) => (c.hideTablet ? "hidden xl:table-cell" : "");
  const status = rest.filter((c) => c.card === "status"), foot = rest.filter((c) => c.card === "foot");
  const body = rest.filter((c) => !c.card);
  const span = cols.length + (canExpand ? 1 : 0) + (act ? 1 : 0);
  /* Row keyboard: ↑/↓ move, → expand, ← collapse, Enter open. */
  const key = (r: T, k: string) => (e: KeyboardEvent) => {
    const tr = e.currentTarget as HTMLElement;
    const sib = (d: 1 | -1) => { let x = tr as Element | null; do x = d > 0 ? x!.nextElementSibling : x!.previousElementSibling; while (x && !(x as HTMLElement).dataset.row); return x as HTMLElement | null; };
    if (e.key === "ArrowDown") { e.preventDefault(); sib(1)?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sib(-1)?.focus(); }
    else if (e.key === "ArrowRight" && canExpand && !openRows.has(k)) toggle(k);
    else if (e.key === "ArrowLeft" && openRows.has(k)) toggle(k);
    else if (e.key === "Enter" && e.target === tr) onRow?.(r);
  };
  const stop = (e: Event) => e.stopPropagation();
  return (
    <>
      <ul class="md:hidden flex flex-col divide-y divide-line">
        {rows.map((r) => (
          <li key={rowKey(r)}>
            <div role={onRow ? "button" : undefined} tabIndex={onRow ? 0 : undefined} onClick={onRow && (() => onRow(r))} onKeyDown={onRow && ((e) => e.key === "Enter" && e.target === e.currentTarget && onRow(r))}
              class={`block -mx-1 px-1 py-2.5 rounded-lg text-body ${onRow ? "cursor-pointer active:bg-c1" : ""}`}>
              <div class="flex items-start gap-2 min-h-6">
                <div class="flex-1 min-w-0 text-head font-semibold leading-snug break-words">{head.render(r)}</div>
                {status.map((c) => <div key={c.key} class="shrink-0">{c.render(r)}</div>)}
                {onRow && !act && <span class="shrink-0 text-c2 mt-0.5"><Icon name="right" size={14} /></span>}
              </div>
              {body.length > 0 && (
                /* three equal columns, label over value: the same field sits in the same place on every card */
                <dl class="mt-2 grid grid-cols-3 grid-flow-dense gap-x-2.5 gap-y-2 min-w-0">
                  {body.map((c) => ({ c, v: c.render(r) })).filter(({ v }) => v !== "—" && v !== "" && v != null && v !== "₹0").map(({ c, v }) => c.label ? (
                    <div key={c.key} class={`min-w-0 ${typeof v === "object" || String(v).length > 9 ? "col-span-2" : ""}`}>
                      <dt class="t-meta">{c.label}</dt>
                      <dd class={`font-medium break-words ${c.align === "right" ? "num" : ""}`}>{v}</dd>
                    </div>
                  ) : <dd key={c.key} class="col-span-full break-words">{v}</dd>)}
                </dl>
              )}
              {foot.length > 0 && <div class="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 t-meta">{foot.map((c) => <span key={c.key}>{c.label && `${c.label} `}{c.render(r)}</span>)}</div>}
              {act && <div class="mt-2.5 flex items-center justify-end gap-2 [&_button]:h-11 [&>*:first-child:not(:only-child)]:flex-1" onClick={stop}>{act(r)}</div>}
            </div>
          </li>
        ))}
      </ul>
      <table class="hidden md:table w-full text-body table-auto">
        <thead>
          <tr class="text-left">
            {canExpand && <th class="w-7"><span class="sr-only">Expand</span></th>}
            {cols.map((c) => <th key={c.key} class={`py-2 ${c.align === "right" ? "pr-6 text-right" : "pr-4"} ${hid(c)}`}>{c.label}</th>)}
            {act && <th class="text-right pr-1"><span class="sr-only">Action</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const k = rowKey(r), open = openRows.has(k);
            return [
              <tr key={k} data-row="1" tabIndex={0} onKeyDown={key(r, k)} onClick={onRow && (() => onRow(r))} aria-expanded={canExpand ? open : undefined}
                class={`h-11 pointer-fine:h-[37px] border-t border-line align-middle outline-none focus-visible:bg-c1 ${onRow ? "cursor-pointer hover:bg-c1/50" : ""}`}>
                {canExpand && <td class="pl-0.5 w-7" onClick={stop}><button tabIndex={-1} aria-label={open ? "Hide details" : "Show details"} aria-expanded={open} onClick={() => toggle(k)} class="w-6 h-6 rounded-md inline-flex items-center justify-center text-c3 hover:bg-c1 hover:text-c4 cursor-pointer"><span class={`inline-flex transition-transform ${open ? "rotate-90" : ""}`}><Icon name="right" size={12} /></span></button></td>}
                {cols.map((c) => { const v = c.render(r); /* short codes and dates stay on one line */ return <td key={c.key} class={`py-1 ${c.align === "right" ? "pr-6" : "pr-4"} ${c.align === "right" ? "text-right num whitespace-nowrap" : typeof v === "string" && v.length < 14 ? "whitespace-nowrap" : "break-words"} ${hid(c)}`}>{v}</td>; })}
                {act && <td class="py-1 pr-1 text-right whitespace-nowrap" onClick={stop}><span class="inline-flex items-center gap-1 pointer-fine:[&_button]:h-7">{act(r)}</span></td>}
              </tr>,
              canExpand && (
                <tr key={k + ":x"} class={open ? "" : "border-0"}>
                  <td colSpan={span} class="p-0">
                    <Collapse open={open}>
                      <div class="pl-8 pr-3 pb-3 pt-0.5 flex flex-col gap-2">
                        {l2.length > 0 && <dl class="flex flex-wrap gap-x-6 gap-y-1.5">{l2.map((c) => <div key={c.key} class="min-w-0"><dt class="t-meta">{c.label}</dt><dd class="text-body font-medium num">{c.render(r)}</dd></div>)}</dl>}
                        {expand?.(r)}
                      </div>
                    </Collapse>
                  </td>
                </tr>
              ),
            ];
          })}
        </tbody>
      </table>
    </>
  );
}
