/** Production: every order in one list, late first. Each row has one button, always its next step. */
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { ask, Button, Empty, Icon, inputCls, Pick } from "../../ui";
import { Thumb } from "../../ui/media";
import { lazy, path } from "../../router";
import { openQuoteSig } from "../../data/quoting";
import { segmentOf, SEGMENT_LABEL, type Segment } from "../../data/inventory";
import { batchesSig, clientsSig, duplicateOrder, inr, invoicesSig, log, me, orderPace, orderProgress, ordersSig, orderTotal, shortDate, toBin, today, vOrders, type Client, type Order } from "../../data";
import { STEP_LABEL, STEPS, stepOf, type Step } from "../../data/steps";
import { ActHost, actOf, type ActKind } from "./Act";
import { OrderDetail, useOpenOrder, WorkShell } from "./shared";
import { EditOrder } from "./EditOrder";
import { NewOrder } from "./NewOrder";
const StockPanel = lazy(() => import("./StockPanel").then((m) => m.StockPanel));
const QuickCreate = lazy(() => import("./InHouseParts").then((m) => m.QuickCreate));
const FinishedStock = lazy(() => import("./Warehouse").then((m) => m.FinishedStock));

const PAGE = 25;
const DAY = 86400000;
const left = (d: string) => Math.round((new Date(d + "T00:00:00").getTime() - new Date(today() + "T00:00:00").getTime()) / DAY);
const leftLabel = (n: number) => (n === 0 ? "today" : n > 0 ? `${n}d left` : `${-n}d late`);

/** Row menu: client, value, edit, delete. */
function RowMenu({ o, c, onOpen, onEdit, onSend }: { o: Order; c?: Client; onOpen: (o: Order) => void; onEdit: (o: Order) => void; /** some pieces are ready before the rest */ onSend?: () => void }) {
  const [on, setOn] = useState(false), btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!on) return; const f = () => setOn(false); addEventListener("click", f); addEventListener("scroll", f, true); addEventListener("resize", f); return () => { removeEventListener("click", f); removeEventListener("scroll", f, true); removeEventListener("resize", f); }; }, [on]);
  /* The menu lives in the browser's top layer, so no table, card or scroll area can crop it; it opens below the button, or above when there is no room. */
  useLayoutEffect(() => {
    const m = pop.current, b = btn.current; if (!on || !m || !b) return;
    try { m.showPopover(); } catch { /* an old browser: it still shows, just inline */ }
    const r = b.getBoundingClientRect(), h = m.offsetHeight, w = m.offsetWidth;
    m.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
    m.style.top = `${r.bottom + 4 + h > innerHeight - 8 ? Math.max(8, r.top - h - 4) : r.bottom + 4}px`;
    return () => { try { m.hidePopover(); } catch { /* already closed */ } };
  }, [on]);
  const it = "w-full text-left px-3 h-9 !min-h-0 text-body hover:bg-c1 cursor-pointer flex items-center gap-2";
  return (
    <div class="relative" onClick={(e) => e.stopPropagation()}>
      <button ref={btn} aria-label={`More for ${o.no}`} onClick={() => setOn(!on)} class="w-8 h-8 max-md:w-11 max-md:h-11 !min-h-0 rounded-lg grid place-items-center hover:bg-c1 cursor-pointer"><Icon name="more" size={16} /></button>
      {on && (
        <div ref={pop} {...({ popover: "manual" } as object)} onClick={(e) => e.stopPropagation()} class="fixed m-0 inset-auto w-64 max-h-[calc(100dvh-16px)] overflow-y-auto overscroll-contain rounded-xl bg-c0 text-c4 border border-line shadow-lg py-1">
          <div class="px-3 py-2 border-b border-line text-meta">
            <div class="font-semibold text-body">{o.customer}</div>
            {c ? <div class="text-c3">{[c.phone, c.email, c.city].filter(Boolean).join(" · ") || "No contact saved"}{c.gstin && <span class="block">GSTIN {c.gstin}</span>}{c.address && <span class="block">{c.address}</span>}</div> : <div class="text-c3">Not in clients list</div>}
          </div>
          <div class="px-3 py-2 border-b border-line flex justify-between text-body"><span class="text-c3">Order value</span><b class="num">{o.type === "inhouse" ? "Internal" : inr(orderTotal(o))}</b></div>
          <div class="px-3 py-1.5 border-b border-line flex justify-between text-meta text-c3"><span>Order no.</span><span class="font-mono">{o.no}</span></div>
          <div class="px-3 py-1.5 border-b border-line flex justify-between text-meta text-c3"><span>Payment</span><span>{o.paid ? "Paid" : "Unpaid"}{o.invoiced ? " · invoiced" : ""}</span></div>
          <button class={it} onClick={() => { setOn(false); onOpen(o); }}><Icon name="right" size={14} />Open details</button>
          <button class={it} onClick={() => { setOn(false); onEdit(o); }}><Icon name="edit" size={14} />Edit order</button>
          <button class={it} onClick={() => { setOn(false); onOpen(duplicateOrder(o)); }}><Icon name="copy" size={14} />Duplicate</button>
          {onSend && <button class={it} onClick={() => { setOn(false); onSend(); }}><Icon name="truck" size={14} />Dispatch a part</button>}
          {c?.phone && <a class={it} href={`https://wa.me/${c.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"><Icon name="out" size={14} />WhatsApp client</a>}
          <button class={`${it} text-warn`} onClick={async () => { setOn(false); if (await ask(`Delete order for ${o.customer}? It goes to the Bin.`, { ok: "Delete order", danger: true })) { toBin("Order", o, `${o.customer} · ${o.no}`, me.value?.name ?? "you"); log("Deleted order", o.no); } }}><Icon name="bin" size={14} />Delete order</button>
        </div>
      )}
    </div>
  );
}

type View = "" | Step | "stock";
type Kind = "all" | Segment;
/** Home's steps and every older page (QC, Packing, Archive, In-house …) open this page on the matching filter. */
const START: Record<string, [View, Kind?]> = { quote: ["quote"], print: ["print"], printing: ["printing"], ready: ["ready"], qc: ["ready"], packing: ["ready"], shipping: ["ready"], done: ["done"], archive: ["done"], warehouse: ["stock"], b2b: ["", "bulk"], bulk: ["", "bulk"], inhouse: ["", "inhouse"] };
const HUE: Record<Step, string> = { quote: "#8A93A3", print: "#6B8DB5", printing: "#C49A5A", ready: "#6E9C7C", done: "#8A93A3" };
const tint = (h: string) => ({ color: `color-mix(in oklab, ${h} 55%, var(--c-4))`, background: `color-mix(in srgb, ${h} 13%, transparent)` });

function Row({ o, onOpen, onEdit, onAct }: { o: Order; onOpen: (o: Order) => void; onEdit: (o: Order) => void; onAct: (o: Order, k: ActKind) => void }) {
  const s = stepOf(o), act = actOf(o), p = orderProgress(o), i = o.items[0], seg = segmentOf(o), own = seg === "inhouse";
  const c = clientsSig.value.find((x) => x.name.trim().toLowerCase() === o.customer.trim().toLowerCase());
  const on = [...new Set(batchesSig.value.filter((b) => b.running && b.orderNo === o.no).map((b) => b.printer).filter(Boolean))].join(", ");
  const d = left(o.due), pace = s === "printing" ? orderPace(o) : null, late = pace && Number.isFinite(pace.late) && pace.late > 0 && d >= 0;
  const billed = own || o.invoiced || invoicesSig.value.some((x) => x.orderNo === o.no && x.status === "issued");
  const note = o.blocked ? <span class="text-red">{o.blocked}</span> : s === "ready" ? !billed && <span class="text-amb">No invoice yet</span> : s === "quote" ? (act?.label === "Record answer" ? "Waiting for the client" : act?.quiet ? "Client said no" : "Not sent yet") : on ? `On ${on}` : p.failed ? <span class="text-red">{p.failed} wasted</span> : s === "done" ? "" : p.pending ? `${p.pending} to print` : "All printed";
  // a tap opens what you work in: the Print floor while printing, the order itself otherwise
  const go = () => (act?.kind === "floor" ? onAct(o, "floor") : onOpen(o));
  return (
    <div role="group" aria-label={`${o.no}, ${o.customer}`} class="relative grid items-center gap-x-3 gap-y-2 px-3.5 py-3 pointer-fine:py-2 border-t border-line first:border-0 hover:bg-c1/60 grid-cols-[44px_minmax(0,1fr)_auto] @3xl:grid-cols-[40px_minmax(150px,1.5fr)_minmax(130px,1fr)_84px_84px_124px_32px]">
      <button type="button" onClick={go} aria-label={`Open ${o.no}, ${o.customer}`} class="absolute inset-0 !min-h-0 cursor-pointer active:!scale-100" />
      <div class="pointer-events-none"><Thumb thumb={i?.thumb} alt={i?.name ?? ""} class="w-10 h-10 !rounded-lg" /></div>
      <div class="min-w-0 pointer-events-none">
        <div class="text-body font-semibold leading-snug truncate">{own ? i?.name : o.customer}</div>
        <div class="t-meta truncate">{own ? `${i?.qty ?? 0} pcs` : `${i?.qty ?? 0}× ${i?.name ?? ""}`}{o.items.length > 1 ? ` +${o.items.length - 1}` : ""}</div>
        <div class="t-meta truncate">{o.no} · {SEGMENT_LABEL[seg]}</div>
      </div>
      <div class="pointer-events-none @max-3xl:text-right @3xl:order-2">{s !== "done" && o.due && <>
        <div class="text-body font-semibold whitespace-nowrap">{shortDate(o.due)}</div>
        <div class={`text-meta font-medium whitespace-nowrap ${d < 0 || late ? "text-red" : d <= 2 ? "text-amb" : "text-c3"}`} title={late ? "At the pace printed so far" : undefined}>{late ? `${pace!.late}d behind` : leftLabel(d)}</div></>}</div>
      <div class="pointer-events-none @max-3xl:hidden @3xl:order-3"><span class="inline-flex items-center px-2 h-6 rounded-md text-meta font-semibold whitespace-nowrap" style={tint(HUE[s])}>{STEP_LABEL[s]}</span></div>
      {/* narrow: a second line under the name; wide: columns of the same row */}
      <div class="flex items-center gap-2 col-span-3 @3xl:contents">
      <div class="pointer-events-none min-w-0 flex-1 @3xl:order-1">
        {s === "print" || s === "printing" ? <div class="flex items-center gap-2"><span class="flex-1 flex h-1.5 rounded-full bg-c1 overflow-hidden" aria-hidden="true"><span class="bg-grn" style={{ width: `${p.qty ? Math.min(100, (p.printed / p.qty) * 100) : 0}%` }} /></span><span class="num text-meta font-semibold">{p.printed}/{p.qty}</span></div>
          : !own && <div class="num text-body font-medium">{inr(orderTotal(o))}{(s === "ready" || s === "done") && <span class={`text-meta font-semibold ml-1.5 ${o.paid ? "text-grn" : "text-amb"}`}>{o.paid ? "Paid" : "Unpaid"}</span>}</div>}
        {note && <div class="t-meta truncate mt-0.5">{note}</div>}
      </div>
      <div class="relative shrink-0 @max-3xl:w-[120px] @3xl:order-4">{act ? <button type="button" onClick={() => onAct(o, act.kind)} class={`w-full h-11 md:h-10 @3xl:!h-9 !min-h-0 px-3 rounded-lg text-body font-semibold whitespace-nowrap cursor-pointer hover:brightness-95 ${act.quiet ? "bg-c1 text-c3" : act.label === "Print done" || act.kind !== "floor" ? "bg-acc text-on-acc" : "bg-acc-bg text-acc"}`}>{act.label}</button>
        : null}</div>
      <div class="relative shrink-0 @max-3xl:-mr-2 @3xl:order-5"><RowMenu o={o} c={c} onOpen={onOpen} onEdit={onEdit} onSend={!own && o.stage === "production" && p.printed > 0 ? () => onAct(o, "send") : undefined} /></div>
      </div>
    </div>
  );
}

export default function Production() {
  const start = START[path.value.split("/")[2] ?? ""] ?? [""];
  const [view, setView] = useState<View>(start[0]), [kind, setKind] = useState<Kind>(start[1] ?? "all"), [q, setQ] = useState(""), [n, setN] = useState(PAGE);
  const [open, setOpen] = useOpenOrder(), [creating, setCreating] = useState(false), [quick, setQuick] = useState(false);
  const [edit, setEdit] = useState<Order | null>(null), [act, setAct] = useState<{ o: Order; kind: ActKind } | null>(null);
  const show = (o: Order | null) => { setCreating(false); setEdit(null); setOpen(o); };
  /* "Use in quotation" in Nexcal lands here with the order open and its quotation showing */
  const wantQuote = openQuoteSig.value;
  useEffect(() => { if (!wantQuote) return; const o = ordersSig.value.find((x) => x.id === wantQuote); openQuoteSig.value = null; if (o) { show(o); setAct({ o, kind: "quote" }); } }, [wantQuote]);
  /* Filament stock drawer. Open state is remembered on this device. */
  const [stock, setStock] = useState(() => { try { return innerWidth >= 1700 /* below this it covers the orders, so it only opens when asked */ && localStorage.getItem("emerald:stock:drawer") === "1"; } catch { return false; } });
  const flipStock = () => { const v = !stock; setStock(v); try { localStorage.setItem("emerald:stock:drawer", v ? "1" : "0"); } catch {} };

  const w = q.trim().toLowerCase();
  const mine = vOrders().filter((o) => (kind === "all" || segmentOf(o) === kind) && (!w || [o.no, o.customer, ...o.items.map((i) => i.name)].some((x) => x.toLowerCase().includes(w))));
  const by = new Map(mine.map((o) => [o.id, stepOf(o)]));
  const count = (v: View) => mine.filter((o) => (v ? by.get(o.id) === v : by.get(o.id) !== "done")).length;
  const list = mine.filter((o) => (view ? by.get(o.id) === view : by.get(o.id) !== "done")).sort((a, b) => view === "done" ? b.created.localeCompare(a.created) || b.no.localeCompare(a.no) : (a.due || "9").localeCompare(b.due || "9"));
  const cur = open && (vOrders().find((o) => o.id === open.id) ?? open);
  const chip = (v: View, label: string, k?: number) => { const on = view === v; return <button key={v} type="button" aria-pressed={on} onClick={() => { setView(v); setN(PAGE); }} class={`h-11 md:h-9 px-2 md:px-3 rounded-lg border inline-flex items-center justify-center gap-1.5 text-body whitespace-nowrap cursor-pointer ${on ? "bg-acc text-on-acc border-transparent font-semibold" : "bg-c0 border-line font-medium hover:border-c2"}`}>{label}{k !== undefined && <span class={`num ${on ? "" : "text-c2"}`}>{k}</span>}</button>; };
  return (
    <div class="relative flex h-full min-h-0">
      {act && <ActHost order={act.o} kind={act.kind} onClose={() => setAct(null)} />}
      {quick && <QuickCreate onClose={() => setQuick(false)} />}
      {edit && <EditOrder order={edit} onDone={(o) => { setEdit(null); if (o) setOpen(o); }} />}
      <div class="flex-1 min-w-0 h-full">
        <WorkShell title="Production" actions={<><Button variant="outline" icon="spool" onClick={flipStock} aria-pressed={stock}>{stock ? "Hide stock" : "Filament stock"}</Button><Button icon="plus" onClick={() => { setOpen(null); setCreating(true); }}>New order</Button></>}
          detail={creating ? <NewOrder onDone={show} onInHouse={() => { setCreating(false); setQuick(true); }} /> : cur && <OrderDetail order={cur} onClose={() => setOpen(null)} onOpen={setOpen} />}>
          <div role="group" aria-label="Show" class={`grid md:flex md:flex-wrap gap-1.5 ${count("quote") > 0 || view === "quote" ? "grid-cols-4 [&>:last-child]:col-span-2" : "grid-cols-3"}`}>
            {chip("", "All", count(""))}{STEPS.map((s) => (s !== "quote" || count(s) > 0 || view === s) && chip(s, STEP_LABEL[s], count(s)))}{chip("stock", "In stock")}
          </div>
          {view === "stock" ? <FinishedStock /> : <>
            <div class="flex items-center gap-2">
              <input type="search" aria-label="Filter orders" placeholder="Filter orders" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} class={`${inputCls} flex-1 md:!flex-none md:!w-64 min-w-0`} />
              <Pick menu title="Type" value={kind} on={setKind} items={["all", "client", "bulk", "inhouse"] as Kind[]} label={(k) => (k === "all" ? "All types" : SEGMENT_LABEL[k])} />
            </div>
            <div class="@container rounded-[var(--radius-card)] bg-c0 border border-line">
              {list.slice(0, n).map((o) => <Row key={o.id} o={o} onOpen={show} onEdit={setEdit} onAct={(x, k) => setAct({ o: x, kind: k })} />)}
              {!list.length && <Empty title={w ? "Nothing matches" : view ? `Nothing ${STEP_LABEL[view as Step].toLowerCase()}` : "No open orders"} />}
              {list.length > n && <button onClick={() => setN(n + PAGE)} class="w-full h-11 md:h-9 border-t border-line text-body font-medium text-c3 hover:bg-c1/60 cursor-pointer">Show {Math.min(PAGE, list.length - n)} more</button>}
            </div></>}
        </WorkShell>
      </div>
      {stock && <div aria-hidden="true" onClick={flipStock} class="absolute inset-0 z-20 bg-black/25 min-[1700px]:hidden" />}
      {stock && <div class="absolute inset-y-0 right-0 z-30 w-[min(420px,100%)] shadow-2xl min-[1700px]:static min-[1700px]:z-auto min-[1700px]:shrink-0 min-[1700px]:shadow-none min-[1700px]:w-[420px] h-full min-h-0 border-l border-line bg-c0"><StockPanel order={cur ?? undefined} onClose={flipStock} /></div>}
    </div>
  );
}
