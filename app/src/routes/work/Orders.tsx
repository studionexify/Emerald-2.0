import { pastValues, recall } from "../../data/memory";
import { clientsSig, ordersSig } from "../../data";
import { sortAbc } from "../../mock/types";
import { vOrders } from "../../data";
import { useState } from "preact/hooks";
import { Button, Card, DetailHead, Empty, Field, Icon, inputCls, isPhone, Pick, Progress, Status, Table } from "../../ui";
import { MetaRow } from "../../ui/disclose";
import { Initials, StagePill, STAGE_HREF } from "../../ui/stage-strip";
import { b2bFor } from "../../data/inventory";
import { canSwitchMode, PAY_LABEL } from "../../data/mode";
import { batchesSig, can, createOrder, inr, nextOf, orderProgress, STAGE_LABEL, today, orderTotal, type OrderType, shortDate, STAGES, TYPE_LABEL, SIZE_LABEL, B2B_TYPES, type OrderSize, type Order, type Stage } from "../../data";
import { moveWithUndo, OrderDetail, stageLabel, TypeChips, WorkShell, type TypeFilter , useOpenOrder } from "./shared";

const LATE = (o: Order) => o.stage !== "archived" && !!o.due && o.due < today();
const readView = () => { try { return localStorage.getItem("emerald:ordersView") === "list" ? "list" : "board"; } catch { return "board"; } };

export default function Orders() {
  const [f, setF] = useState<TypeFilter>("all"), [late, setLate] = useState(false), [q, setQ] = useState("");
  const [view, setV] = useState<"board" | "list">(readView);
  const setView = (v: "board" | "list") => { setV(v); try { localStorage.setItem("emerald:ordersView", v); } catch {} };
  const [open, setOpen] = useOpenOrder();
  const [creating, setCreating] = useState(false);
  const cur = open && (vOrders().find((o) => o.id === open.id) ?? open);
  const w = q.trim().toLowerCase(), lateN = vOrders().filter(LATE).length;
  const list = vOrders().filter((o) => (f === "all" || o.type === f) && (!late || LATE(o)) && (!w || [o.no, o.customer, ...o.items.map((i) => i.name)].some((x) => x.toLowerCase().includes(w))));
  return (
    <WorkShell title="Orders" actions={<Button icon="plus" onClick={() => { setOpen(null); setCreating(true); }}>New order</Button>}
      detail={creating ? <NewOrder onDone={(o) => { setCreating(false); if (o) setOpen(o); }} /> : cur && <OrderDetail order={cur} onClose={() => setOpen(null)} onOpen={setOpen} />}
      toolbar={<>
        <TypeChips value={f} onChange={setF} />
        {(lateN > 0 || late) && <button type="button" aria-pressed={late} onClick={() => setLate(!late)} class={`h-9 px-3 rounded-[10px] border text-[14px] font-semibold cursor-pointer ${late ? "bg-red-bg text-red border-transparent" : "bg-c0 text-c3 border-line hover:border-c2"}`}>Late <span class="num">{lateN}</span></button>}
        <input type="search" aria-label="Filter orders" placeholder="Filter" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} class={`${inputCls} md:!w-44`} />
        <span class="md:ml-auto"><Pick title="View" value={view} on={setView} items={["board", "list"]} /></span>
      </>}>
      {view === "board" ? <Board list={list} onOpen={(o) => { setCreating(false); setOpen(o); }} openId={cur?.id} /> : (
        <Card class="!py-1">
          <Table rows={list} rowKey={(o) => o.id} onRow={setOpen} cols={[
            { key: "no", label: "Order", render: (o) => <span class="flex items-center gap-2.5 min-w-0"><Initials name={o.customer} /><span class="flex flex-col min-w-0"><span class="truncate font-semibold">{o.customer}</span><MetaRow items={[o.no, o.items[0]?.name, o.items.length > 1 && `+${o.items.length - 1} more`]} /></span></span> },
            { key: "s", label: "Stage", card: "status", render: (o) => o.blocked ? <Status tone="blocked">{stageLabel(o)}</Status> : <StagePill stage={o.stage} label={stageLabel(o)} /> },
            { key: "d", label: "Due", card: "foot", render: (o) => <span class={`inline-flex items-center gap-1 whitespace-nowrap ${LATE(o) ? "text-late font-semibold" : ""}`}><Icon name="calendar" size={12} />{shortDate(o.due)}</span> },
            { key: "v", label: "Value", align: "right", render: (o) => (o.type === "inhouse" ? "—" : inr(orderTotal(o))) },
            { key: "t", label: "Type", level: 2, render: (o) => TYPE_LABEL[o.type] },
            { key: "m", label: "Medium", level: 2, render: (o) => o.medium },
            { key: "it", label: "Items", level: 2, render: (o) => o.items.map((i) => `${i.qty}× ${i.name} (${i.material} ${i.colour})`).join(", ") },
            { key: "dl", label: "Delivery", level: 2, render: (o) => !o.delivery ? "—" : o.delivery.method === "courier" ? `Courier${o.delivery.pincode ? ` · ${o.delivery.pincode}` : ""}` : o.delivery.method === "hand" ? "Hand delivery" : "Pickup" },
            { key: "bl", label: "Blocked", level: 2, render: (o) => o.blocked || "—" },
          ]} />
        </Card>
      )}
    </WorkShell>
  );
}

/** Kanban. Desktop: drag a card to any stage. Everywhere (touch and keyboard too): the card's arrow moves it one stage on. */
function Board({ list, onOpen, openId }: { list: Order[]; onOpen: (o: Order) => void; openId?: string }) {
  const [drag, setDrag] = useState<Order | null>(null), [over, setOver] = useState<Stage | null>(null);
  const phone = isPhone.value, showV = can("mauny");
  const at = (k: Stage) => list.filter((o) => o.stage === k).sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
  const runs = (k: Stage) => batchesSig.value.filter((b) => b.stage === (k as string) && list.some((o) => o.no === b.orderNo));
  const live = STAGES.filter((s) => s.key !== "archived");
  const [stage, setStage] = useState<Stage>(() => live.find((s) => at(s.key).length)?.key ?? "quotation");
  const cards = (k: Stage) => <>
    {at(k).map((o) => <BoardCard key={o.id} o={o} on={o.id === openId} onOpen={() => onOpen(o)} dragging={drag?.id === o.id} onDrag={phone ? undefined : setDrag} onEnd={() => { setDrag(null); setOver(null); }} />)}
    {runs(k).map((b) => <BatchCard key={b.id} b={b} onOpen={() => onOpen(vOrders().find((o) => o.no === b.orderNo)!)} />)}
  </>;
  if (phone) return (
    <>
      <div role="tablist" aria-label="Stage" class="grid grid-cols-3 gap-1.5">
        {live.map((s) => { const on = s.key === stage; return <button key={s.key} role="tab" aria-selected={on} onClick={() => setStage(s.key)} class={`h-11 px-2.5 min-w-0 rounded-[10px] border flex items-center justify-between gap-1 text-[14px] whitespace-nowrap cursor-pointer ${on ? "bg-acc text-on-acc border-transparent font-semibold" : "bg-c0 border-line text-c3 font-medium"}`}>{s.label.split(" &")[0]}<span class="num">{at(s.key).length}</span></button>; })}
      </div>
      <div class="flex flex-col gap-2.5">{cards(stage)}{!at(stage).length && !runs(stage).length && <Empty title={`Nothing in ${STAGE_LABEL[stage].toLowerCase()}`} />}</div>
    </>
  );
  const drop = (k: Stage) => ({
    onDragOver: (e: DragEvent) => { if (!drag) return; e.preventDefault(); if (over !== k) setOver(k); },
    onDrop: (e: DragEvent) => { e.preventDefault(); if (drag) moveWithUndo(vOrders().find((o) => o.id === drag.id) ?? drag, k); setDrag(null); setOver(null); },
  });
  const hot = (k: Stage) => (over === k && drag?.stage !== k ? "bg-acc-bg outline-2 outline-dashed -outline-offset-2 outline-acc" : "bg-[color-mix(in_oklab,var(--c-2)_7%,transparent)]");
  return (
    <div class="@container">
      {/* room for every stage side by side, else two rows of three: nothing scrolls off the edge */}
      <div class="grid gap-2.5 grid-cols-3 @min-[1080px]:grid-cols-[repeat(6,minmax(0,1fr))_44px] @min-[1080px]:min-h-[calc(100dvh-250px)]">
        {live.map((s) => { const c = at(s.key), v = c.filter((o) => o.type !== "inhouse").reduce((t, o) => t + orderTotal(o), 0); return (
          <section key={s.key} aria-label={`${s.label}, ${c.length} orders`} {...drop(s.key)} class={`min-w-0 min-h-[220px] rounded-[var(--radius-card)] p-2 ${hot(s.key)}`}>
            <a href={STAGE_HREF[s.key]} title={`Open ${s.label}`} class="flex items-baseline gap-2 px-1.5 pt-1 pb-2 hover:text-acc"><span class="text-[14px] font-semibold whitespace-nowrap">{s.label.split(" &")[0]}</span><span class="num text-[14px] text-c2">{c.length + runs(s.key).length}</span>{showV && v > 0 && <span class="ml-auto num t-meta">{inr(v)}</span>}</a>
            <div class="flex flex-col gap-2">{cards(s.key)}</div>
          </section>); })}
        <a href="/work/archive" aria-label={`Archive, ${at("archived").length} orders`} {...drop("archived")} class={`rounded-[var(--radius-card)] p-3 flex items-center justify-center gap-3 @max-[1080px]:col-span-3 @max-[1080px]:flex-row-reverse @min-[1080px]:flex-col @min-[1080px]:justify-start @min-[1080px]:px-0 text-c2 hover:text-c4 ${hot("archived")}`}><Icon name="archive" size={18} /><span class="num text-[14px]">{at("archived").length}</span><span class="text-[14px] font-medium @min-[1080px]:[writing-mode:vertical-rl]">Archive</span></a>
      </div>
    </div>
  );
}

function BoardCard({ o, on, onOpen, dragging, onDrag, onEnd }: { o: Order; on: boolean; onOpen: () => void; dragging: boolean; onDrag?: (o: Order) => void; onEnd: () => void }) {
  const next = nextOf(o), late = LATE(o), i = o.items[0], p = o.stage === "production" ? orderProgress(o) : null;
  return (
    <article draggable={!!onDrag} onDragStart={(e) => { e.dataTransfer!.effectAllowed = "move"; e.dataTransfer!.setData("text/plain", o.no); setTimeout(() => onDrag?.(o)); }} onDragEnd={onEnd}
      class={`relative rounded-xl bg-c0 border p-3 transition-[border-color,opacity] ${onDrag ? "cursor-grab active:cursor-grabbing" : ""} ${on ? "border-acc ring-1 ring-acc" : "border-line hover:border-c2"} ${dragging ? "opacity-40" : ""}`}>
      <button onClick={onOpen} aria-label={`Open ${o.no}, ${o.customer}`} class="absolute inset-0 !min-h-0 rounded-xl cursor-[inherit] active:!scale-100" />
      <div class="flex items-start gap-2.5 pointer-events-none">
        {i?.thumb && <img src={i.thumb} alt="" draggable={false} class="w-10 h-10 rounded-lg object-cover shrink-0" />}
        <div class="min-w-0 flex-1"><div class="text-[14px] font-semibold leading-snug">{o.customer || TYPE_LABEL[o.type]}</div><div class="text-[14px] text-c3 leading-snug">{i?.name}{o.items.length > 1 && <span class="text-c2"> +{o.items.length - 1}</span>}</div></div>
      </div>
      {p && p.qty > 0 && <div class="mt-2.5 flex items-center gap-2"><div class="flex-1"><Progress value={(p.printed / p.qty) * 100} /></div><span class="num t-meta">{p.printed}/{p.qty}</span></div>}
      {o.blocked && <div class="mt-2 flex gap-1.5 text-[14px] leading-snug text-late"><span class="pt-px"><Icon name="alert" size={14} /></span>{o.blocked}</div>}
      <div class="mt-2 flex items-center gap-2 min-h-8">
        <span class={`num text-[12px] ${late ? "text-late" : "text-c2"}`}>{o.due ? `${shortDate(o.due)}${late ? ", late" : ""}` : TYPE_LABEL[o.type]}</span>
        {next && <button onClick={() => moveWithUndo(o, next)} title={`Move to ${STAGE_LABEL[next]}`} aria-label={`Move ${o.no} to ${STAGE_LABEL[next]}`} class="relative ml-auto -mr-1 -mb-1 w-8 h-8 max-md:w-11 max-md:h-11 rounded-lg grid place-items-center text-c2 hover:bg-acc hover:text-on-acc cursor-pointer"><Icon name="arrow" size={16} /></button>}
      </div>
    </article>
  );
}

function BatchCard({ b, onOpen }: { b: import("../../data").Batch; onOpen: () => void }) {
  return (
    <button onClick={onOpen} class="w-full text-left rounded-xl px-3 py-2.5 cursor-pointer border border-dashed border-c2 text-[14px] hover:bg-c0">
      <span class="flex justify-between gap-2"><span class="font-medium">{b.name}</span><span class="num t-meta shrink-0">{b.done}/{b.units}</span></span>
      <span class="t-meta">Batch for {b.customer}</span>
    </button>
  );
}

export const PURPOSES = sortAbc(["Jig / tool", "Sample", "R&D", "Display", "Own use"]);
/** Everyone who has ordered or is a saved client — offered while typing a customer. */
const customerNames = () => [...new Set([...pastValues(clientsSig.value, "name"), ...pastValues(ordersSig.value, "customer")])].sort((a, b) => a.localeCompare(b));
/** How this customer usually comes and orders: filled from their last order. */
function customerMemory(name: string) {
  const o = recall(ordersSig.value.filter((x) => x.type !== "inhouse"), { customer: name }); if (!o) return {};
  return { medium: o.medium, ...(o.size ? { size: o.size } : {}), ...(o.b2b ? { b2b: o.b2b } : {}), ...(o.pay ? { pay: o.pay } : {}) };
}
function NewOrder({ onDone }: { onDone: (o: Order | null) => void }) {
  const [t, setT] = useState<OrderType>("client");
  const [d, setD] = useState({ customer: "", item: "", qty: 1, price: 0, medium: "Instagram", due: "", purpose: "Jig / tool", size: "small" as OrderSize, b2b: B2B_TYPES[0], pay: "alpha" as "alpha" | "beta" });
  const [err, setErr] = useState("");
  const f = (k: keyof typeof d) => ({ value: d[k], class: inputCls, onInput: (e: Event) => { const v = (e.target as HTMLInputElement).value; setD({ ...d, [k]: typeof d[k] === "number" ? Number(v) || 0 : v }); } });
  return (
    <div>
      <DetailHead title="New order" onClose={() => onDone(null)} />
      <div class="grid grid-cols-3 gap-2 mb-2">
        {(["inhouse", "client", "bulk"] as OrderType[]).map((k) => (
          <button key={k} onClick={() => setT(k)} class={`h-10 rounded-[10px] text-[14px] font-medium cursor-pointer ${t === k ? "bg-acc text-on-acc" : "bg-c1"}`}>{TYPE_LABEL[k]}</button>
        ))}
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        {t !== "inhouse" && <div class="col-span-2"><Field label={t === "bulk" ? "Business" : "Customer"}><input {...f("customer")} list="mem-customers" onInput={(e) => { const v = (e.target as HTMLInputElement).value; setD({ ...d, customer: v, ...customerMemory(v), ...(b2bFor(v) ?? {}) }); }} /><datalist id="mem-customers">{customerNames().map((n) => <option key={n} value={n} />)}</datalist></Field></div>}
        <div class="col-span-2"><Field label={t === "inhouse" ? "What are we making (jig, tool, sample)" : "Item"}><input {...f("item")} list="mem-items" onInput={(e) => { const v = (e.target as HTMLInputElement).value; const last = recall(ordersSig.value.flatMap((o) => o.items.map((i) => ({ ...i, created: o.created }))), { name: v }); setD({ ...d, item: v, ...(last && !d.price ? { price: last.price } : {}) }); }} /><datalist id="mem-items">{pastValues(ordersSig.value.flatMap((o) => o.items), "name").map((n) => <option key={n} value={n} />)}</datalist></Field></div>
        <Field label="Quantity"><input type="number" {...f("qty")} /></Field>
        {t !== "inhouse" ? <Field label="Unit price (₹)"><input type="number" {...f("price")} /></Field> : <Field label="Purpose"><select class={inputCls} value={d.purpose} onChange={(e) => setD({ ...d, purpose: (e.target as HTMLSelectElement).value })}>{PURPOSES.map((x) => <option key={x}>{x}</option>)}</select></Field>}
        {t !== "inhouse" && <Field label="Order type"><select class={inputCls} value={d.size} onChange={(e) => setD({ ...d, size: (e.target as HTMLSelectElement).value as OrderSize })}>{Object.entries(SIZE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>}
        {t !== "inhouse" && canSwitchMode() && <Field label="Payment mode"><select class={inputCls} value={d.pay} onChange={(e) => setD({ ...d, pay: (e.target as HTMLSelectElement).value as "alpha" | "beta" })}><option value="alpha">{PAY_LABEL.alpha}</option><option value="beta">{PAY_LABEL.beta}</option></select></Field>}
        {t !== "inhouse" && d.size === "b2b" && <Field label="B2B type"><select class={inputCls} value={d.b2b} onChange={(e) => setD({ ...d, b2b: (e.target as HTMLSelectElement).value })}>{B2B_TYPES.map((x) => <option key={x}>{x}</option>)}</select></Field>}
        {t !== "inhouse" && <Field label="Came via"><select class={inputCls} value={d.medium} onChange={(e) => setD({ ...d, medium: (e.target as HTMLSelectElement).value })}>{sortAbc(["Instagram", "WhatsApp", "Website", "Referral", "Word of mouth", "Exhibition", "Phone", "Email"]).map((m) => <option key={m}>{m}</option>)}</select></Field>}
        {t !== "inhouse" && <Field label="Due"><input type="date" {...f("due")} /></Field>}
      </div>
      {err && <p class="mt-2 text-[14px] text-warn" role="alert">{err}</p>}
      <Button class="mt-3" onClick={() => {
        const miss = [t !== "inhouse" && !d.customer.trim() && "customer", !d.item.trim() && "item", !(d.qty > 0) && "quantity", t !== "inhouse" && !(d.price > 0) && "unit price"].filter(Boolean);
        if (miss.length) { setErr(`Fill in: ${miss.join(", ")}.`); return; }
        onDone(createOrder({ type: t, ...d }));
      }}>{t === "inhouse" ? "Start in Production" : "Create quotation"}</Button>
    </div>
  );
}
