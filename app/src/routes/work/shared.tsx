import { sortAbc } from "../../mock/types";
import { canSwitchMode, PAY_LABEL } from "../../data/mode";
import { itemLabel, ordersSig, log, clientsSig, invoicesSig, quotesSig, shipmentsSig, openOrderSig, openRecSig, RETURNED, returnSig } from "../../data";
import { navigate, path, lazy } from "../../router";
import { segmentOf, type Segment } from "../../data/inventory";
import { vOrders } from "../../data";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { ask, askText, Button, DetailHead, Fold, Icon, isPhone, Page, Status, type Tab } from "../../ui";
import { startRun, finishRun, runHours, undoRun, gramsPerPiece, runSpools, spoolLabel, printersSig, lineProgress, orderProgress, storeMedia, shrinkImage, batchesSig, consume, inr, isCancelled, orderConsumption, orderTotal, packSig, patchOrder, shortDate, spoolsSig, STAGE_LABEL, historySig, designSig, photosSig, nowS, uid, UNIT, type ConKind, type Order } from "../../data";
import { Thumb } from "../../ui/media";
import { PartsButton } from "./Parts";
import { advancesOf } from "../../data/ledger";
const AdvanceCard = lazy<{ order: Order }>(() => import("./Advance").then((m) => m.AdvanceCard));

/** Order panel state for a list page: reopens the order you came back to (and its scroll). */
export function useOpenOrder() {
  const st = useState<Order | null>(() => {
    const r = returnSig.value; if (openOrderSig.value || !r || r.path !== path.value) return null;
    returnSig.value = null; const y = r.scroll; setTimeout(() => { const m = document.querySelector("[data-split-main]"); if (m) m.scrollTop = y; }, 60);
    return vOrders().find((o) => o.no === r.no) ?? null;
  });
  const want = openOrderSig.value; // search or Home can ask for an order while this page is already showing
  useEffect(() => { if (!want) return; openOrderSig.value = null; const o = vOrders().find((x) => x.no === want); if (o) st[1](o); }, [want]);
  return st;
}
export function WorkShell({ title, sub, actions, toolbar, detail, children, tabs }: { /** pages of the same section */ tabs?: Tab[]; title: string; sub?: string; actions?: ComponentChildren; toolbar?: ComponentChildren; detail?: ComponentChildren | null; children: ComponentChildren }) {
  const r = returnSig.value; const back = r && r.path !== path.value ? r : null;
  return <Page title={title} sub={sub} actions={<>{back && <Button variant="outline" icon="back" onClick={() => navigate(back.path)}>Back to {back.no}</Button>}{actions}</>} tabs={tabs} toolbar={toolbar} detail={detail}>{children}</Page>;
}


import { RecordSheet } from "./RecordForms";
import { STEP_LABEL, STEP_STAGE, stepOf, type Step } from "../../data/steps";
import { ActHost, actOf, BY_HAND, moreFor, runAct, stepTo, type ActKind } from "./Act";
import { PURPOSES } from "./InHouseParts";
import { Menu } from "../../ui/disclose";
import { goQuote, owedOn } from "../../data/quoting";
/** Loads on the first tap: every work page shares this file. */
export const EditOrder = lazy(() => import("./EditOrder").then((m) => m.EditOrder));
const MOVES: Step[] = ["quote", "print", "ready", "done"];
/** One order in its window: steps on top, items and papers side by side, its next step at the foot. Render via the page's `detail` prop. */
export function OrderDetail({ order, onClose, onOpen }: { order: Order; onClose: () => void; onOpen: (o: Order) => void }) {
  const [edit, setEdit] = useState(false), [rec, setRec] = useState<string | null>(null), [doing, setDoing] = useState<ActKind | null>(null);
  const step = stepOf(order), act = actOf(order);
  const cons = orderConsumption(order.no);
  const used = cons.reduce((s, c) => s + c.cost, 0);
  const total = orderTotal(order);
  const hist = historySig.value.filter((h) => h.orderNo === order.no);
  const photos = photosSig.value.filter((p) => p.ref === order.no);
  const sel = "h-9 !min-h-0 rounded-lg border border-line bg-c0 px-2 text-body font-semibold min-w-0 cursor-pointer";
  const H = { client: "#4a7bd0", order: "#8a5cc2", prod: "#2e9a4b", docs: "#1f9a9a", internal: "#7a8594" };
  const filG = cons.filter((x) => x.kind === "filament").reduce((s, x) => s + x.qty, 0);
  const cl = clientsSig.value.find((c) => c.name.toLowerCase() === order.customer.toLowerCase());
  const qs = quotesSig.value.filter((q) => q.orderNo === order.no), invs = invoicesSig.value.filter((i) => i.orderNo === order.no), ships = shipmentsSig.value.filter((x) => x.orderNo === order.no);
  const docN = qs.length + invs.length + ships.length + photos.length + (order.po ? 1 : 0);
  const F = (id: string) => `${order.no}:${id}`;
  const seg = segmentOf(order);
  const Row = ({ k, v }: { k: string; v?: ComponentChildren }) => <div class="flex justify-between gap-3 py-1 border-t border-line first:border-0 text-body"><span class="text-c3 shrink-0">{k}</span><span class="text-right min-w-0 break-words">{v || "—"}</span></div>;
  const Doc = ({ label, sub, go }: { label: string; sub?: string; go: () => void }) => <button class="w-full flex items-center justify-between gap-2 py-1.5 border-t border-line first:border-0 text-left text-body cursor-pointer !min-h-0" onClick={() => { returnSig.value = { path: path.value, no: order.no, scroll: document.querySelector("[data-split-main]")?.scrollTop ?? 0 }; go(); }}><span class="min-w-0"><b>{label}</b>{sub && <span class="t-meta"> · {sub}</span>}</span><Icon name="right" size={12} /></button>;
  return (
    <div>
      <DetailHead title={<>{order.no} <span class="text-c3 font-medium">· {order.customer}</span></>} onClose={onClose} />
      {doing && <ActHost order={order} kind={doing} onClose={() => { setDoing(null); onOpen(vOrders().find((o) => o.id === order.id) ?? order); }} />}
      {rec && <RecordSheet order={order} field={rec} onClose={() => setRec(null)} onDone={(n) => onOpen(n)} />}
      {edit && <EditOrder order={order} onDone={(o) => { setEdit(false); if (o) onOpen(o); }} />}
      <div class="t-meta mb-3">Due {shortDate(order.due)}{seg !== "inhouse" && total ? ` · ${inr(total)}` : ""}</div>
      {order.blocked && <p class="rounded-lg bg-red-bg text-red px-3 py-2 text-body font-medium mb-3">{order.blocked}</p>}
      <ol class="grid grid-cols-4 gap-1.5 mb-3" aria-label="Steps">{MOVES.map((m, k) => { const at = MOVES.indexOf(step === "printing" ? "print" : step); return <li key={m}><button type="button" aria-current={k === at ? "step" : undefined} disabled={k === at} title={`Move to ${STEP_LABEL[m]}`} onClick={() => stepTo(order, STEP_STAGE[m]).then((n) => n && onOpen(n))}
        class="group w-full !min-h-0 py-1 text-left cursor-pointer disabled:cursor-default"><span class={`block h-1.5 rounded-full ${k <= at ? "bg-acc" : "bg-c2/25 group-hover:bg-c2/60"}`} /><span class={`block mt-1 text-meta ${k === at ? "font-semibold text-c4" : "text-c2"}`}>{k === at ? STEP_LABEL[step] : m === "print" ? "Print" : STEP_LABEL[m]}</span></button></li>; })}</ol>
      <div class="grid gap-x-8 xl:grid-cols-2 items-start pb-4">
      <div class="min-w-0">
      <Fold id={F("order")} hue={H.order} open title={`${seg === "inhouse" ? "Build" : "Items"} · ${order.items.length}`} meta={total ? inr(total) : "Internal"}>
        {(() => { const t = orderProgress(order); if (!(t.printed || t.failed || seg === "bulk")) return null;
          return <div class="mb-1">
            <div class="flex h-1.5 rounded-full bg-c1 overflow-hidden"><span class="bg-grn" style={{ width: `${t.qty ? Math.min(100, t.printed / t.qty * 100) : 0}%` }} /><span class="bg-red" style={{ width: `${t.qty ? Math.min(100, t.failed / t.qty * 100) : 0}%` }} /></div>
            <div class="text-meta font-medium mt-1"><span class="text-grn">{t.printed}</span><span class="text-c3">/{t.qty} printed</span> · <span class="text-red">{t.failed} wasted</span> · <span class="text-c3">{t.pending} pending</span></div>
          </div>; })()}
        <ul class="flex flex-col">{order.items.map((i, k) => <LineRow key={k} order={order} i={i} k={k} onOpen={onOpen} filG={filG} seg={seg} />)}</ul>
        {seg !== "inhouse" && <div class="flex justify-between text-body pt-2 mt-1 border-t border-line"><span class="text-c3">Total</span><b class="num">{inr(total)}</b></div>}
      </Fold>

      <Fold id={F("docs")} hue={H.docs} open={!isPhone.value} title="Documents & photos" meta={String(docN)} action={<label class="text-meta underline cursor-pointer">+ Photo<input type="file" accept="image/*" capture="environment" class="sr-only" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; shrinkImage(f).then((data) => { photosSig.value = [...photosSig.value, { id: uid(), ref: order.no, stage: STAGE_LABEL[order.stage], name: f.name, data: storeMedia(data, order.no + " " + f.name), at: nowS() }]; onOpen({ ...order }); }); }} /></label>}>
        {qs.map((q) => <Doc key={q.id} label={`Quotation ${q.no}`} sub={`${shortDate(q.date)} · ${q.outcome === "lost" ? "rejected" : q.outcome}`} go={() => goQuote(q.id)} />)}
        {order.po && <Row k="Purchase order" v={order.po} />}
        {invs.map((i) => <Doc key={i.id} label={`${i.kind === "credit" ? "Credit note" : "Invoice"} ${i.no}`} sub={`${shortDate(i.date)}${i.kind === "credit" || i.status === "cancelled" ? "" : i.paidOn ? " · paid" : " · unpaid"}${i.status === "cancelled" ? " · cancelled" : ""}`} go={() => { openRecSig.value = i.id; navigate("/work/invoice"); }} />)}
        {ships.map((x) => <Row key={x.id} k={x.courier === RETURNED ? `Returned ${shortDate(x.date)} · ${x.service}` : `Sent ${shortDate(x.date)} · ${x.courier}`} v={x.courier === RETURNED ? `${-x.lines.reduce((a, l) => a + l.qty, 0)} pcs` : x.courier === BY_HAND ? `${x.lines.reduce((a, l) => a + l.qty, 0)} pcs` : <button type="button" class="underline cursor-pointer !min-h-0" onClick={async () => { const t = await askText("Tracking number", { value: x.tracking }); if (t === null || t === undefined) return; shipmentsSig.value = shipmentsSig.value.map((y) => (y.id === x.id ? { ...y, tracking: t.trim() } : y)); log("Updated tracking", `${order.no} · ${x.courier}`); onOpen(patchOrder(order, { tracking: t.trim() })); }}>{x.tracking || "Add tracking"}</button>} />)}
        {!qs.length && !invs.length && !ships.length && !order.po && <p class="text-meta text-c3 mb-1">No documents yet.</p>}
        <div class="grid grid-cols-4 gap-2 mt-2">{photos.map((p) => <figure key={p.id} class="text-meta text-c3"><Thumb full={p.data} alt={p.name} class="w-full aspect-square" /><figcaption class="truncate">{p.stage}</figcaption></figure>)}
          {Array.from({ length: Math.max(0, 4 - photos.length) }, (_, k) => <figure key={`ph${k}`} class="text-meta text-c3"><Thumb alt="Photo" class="w-full aspect-square" onAdd={(f) => shrinkImage(f).then((data) => { photosSig.value = [...photosSig.value, { id: uid(), ref: order.no, stage: STAGE_LABEL[order.stage], name: f.name, data: storeMedia(data, order.no + " " + f.name), at: nowS() }]; onOpen({ ...order }); })} /><figcaption>{["QC", "Packing", "Shipping", "Other"][photos.length + k] ?? "Photo"}</figcaption></figure>)}</div>
      </Fold>

      </div>
      <div class="min-w-0">
      {seg !== "inhouse" && <Fold id={F("client")} hue={H.client} open={!isPhone.value} title="Client" meta={cl?.city || order.medium}>
        <Row k="Name" v={order.customer} />
        <Row k="Phone" v={cl?.phone && <a class="underline" href={`tel:${cl.phone}`}>{cl.phone}</a>} />
        <Row k="Email" v={cl?.email && <a class="underline" href={`mailto:${cl.email}`}>{cl.email}</a>} />
        <Row k="Delivery address" v={cl?.address} />
        <Row k="City" v={cl?.city} />
        <Row k="GSTIN" v={cl?.gstin} />
        <Row k="Came via" v={order.medium} />
        <button class="text-meta underline mt-1.5 cursor-pointer" onClick={() => { returnSig.value = { path: path.value, no: order.no, scroll: 0 }; openRecSig.value = order.customer; navigate("/work/clients"); }}>{cl ? "Edit client" : "Add to clients"}</button>
        {seg === "client" && <Row k="Payment" v={order.paid ? "Paid" : `Unpaid · ${inr(owedOn(order).due)} due`} />}
      </Fold>}

      {seg !== "inhouse" && <Fold id={F("pay")} hue={H.client} open={!isPhone.value} title="Payment & advance" meta={(() => { const adv = advancesOf(order.no).reduce((x, m) => x + m.amount, 0); return adv ? `${inr(adv)} received` : "no advance"; })()}><AdvanceCard order={order} /></Fold>}
      <Fold id={F("internal")} hue={H.internal} open={!isPhone.value} title="Internal" meta={total && used > 0 ? `${inr(used)} used · ${Math.round((1 - used / total) * 100)}% margin` : used > 0 ? `${inr(used)} used` : "Nothing recorded yet"}>
        {canSwitchMode() && order.type !== "inhouse" && <label class="flex items-center gap-2 text-meta mb-2"><span class="text-c3 w-24">Payment mode</span>
          <select class={`${sel} flex-1`} value={order.pay ?? "alpha"} onChange={(e) => { const m = (e.target as HTMLSelectElement).value as "alpha" | "beta"; ordersSig.value = ordersSig.value.map((x) => (x.id === order.id ? { ...x, pay: m } : x)); log("Payment mode", `${order.no} → ${PAY_LABEL[m]}`); onOpen({ ...order, pay: m }); }}>
            {(["alpha", "beta"] as const).map((m) => <option key={m} value={m}>{PAY_LABEL[m]}</option>)}</select></label>}
        <label class="flex items-center gap-2 text-meta mb-2"><input type="checkbox" checked={!!order.paid} onChange={() => onOpen(patchOrder(order, { paid: !order.paid }))} /> Payment received</label>
        <details class="text-meta"><summary class="cursor-pointer font-semibold py-1">Consumption · {inr(used)} · {cons.length}</summary>
          <ConsumeForm orderNo={order.no} batches={batchesSig.value.filter((b) => b.orderNo === order.no).map((b) => b.name)} />
          <ul class="flex flex-col mt-2">{cons.map((c) => <li key={c.id} class="flex justify-between gap-2 py-1 border-t border-line"><span class="min-w-0"><b class="capitalize">{c.kind}</b> · {itemLabel(c.item)}{c.batch ? ` · ${c.batch}` : ""}<span class="block text-c3">{c.at} · {c.who}</span></span><span class="num whitespace-nowrap text-right">{c.qty} {c.unit}<span class="block text-c3">{inr(c.cost)}</span></span></li>)}{!cons.length && <li class="text-c3">Nothing logged yet.</li>}</ul>
        </details>
        <details class="text-meta"><summary class="cursor-pointer font-semibold py-1">Stage history · {hist.length}</summary>
          <ul>{hist.map((h) => <li key={h.id} class="py-1 border-t border-line">{h.at} · {h.by}: {STAGE_LABEL[h.from]} → {STAGE_LABEL[h.to]}{h.reason ? ` — “${h.reason}”` : ""}</li>)}{!hist.length && <li class="text-c3">No moves yet.</li>}</ul>
        </details>
        <div class="flex justify-between items-center text-meta mt-2 pt-2 border-t border-line"><span class="text-c3">Created {shortDate(order.created)}</span></div>
      </Fold>
      </div>
      </div>
      <div class="win-foot">
        <Menu label={`More for ${order.no}`} items={moreFor(order, setDoing, () => setEdit(true), onOpen)} />
        {(step === "print" || step === "printing") && act?.kind !== "floor" && <Button variant="outline" onClick={() => setDoing("floor")}>Print floor</Button>}
        {seg !== "inhouse" && step !== "quote" && !isCancelled(order) && !invs.some((i) => i.status === "issued") && !order.invoiced && <Button variant="outline" onClick={() => setRec("invoiced")}>Raise invoice</Button>}
        {seg !== "inhouse" && step !== "quote" && !isCancelled(order) && !order.paid && <Button variant="outline" onClick={() => setRec("paid")}>Record payment</Button>}
        {act && <Button onClick={() => runAct(order, act.kind, setDoing)}>{act.label}</Button>}
      </div>
    </div>
  );
}

/** One order line: basic row; tap to reveal image upload and the design record. */
function LineRow({ order, i, k, onOpen, filG, seg }: { order: Order; i: Order["items"][number]; k: number; onOpen: (o: Order) => void; filG: number; seg: Segment }) {
  const [open, setOpen] = useState(false); const [drag, setDrag] = useState(false);
  const key = `${order.no}#${k}`; const d = designSig.value[key] ?? { file: "", profile: "", grams: 0, minutes: 0, bom: "", measuredBy: "", source: "slicer" as const };
  const set = (p: Partial<typeof d>) => (designSig.value = { ...designSig.value, [key]: { ...d, ...p, measuredBy: "you" } });
  const putItem = (p: Partial<typeof i>) => onOpen(patchOrder(order, { items: order.items.map((x, j) => (j === k ? { ...x, ...p } : x)) }));
  const attach = async (f?: File | null) => { if (!f || !f.type.startsWith("image/")) return;
    const [full, thumb] = await Promise.all([shrinkImage(f, 1920, 0.72), shrinkImage(f, 160, 0.6)]);
    putItem({ img: storeMedia(full, `${order.no} ${i.name}`), thumb }); };
  const c = "h-8 px-2 rounded-lg border border-line bg-c0 text-meta min-w-0";
  return <li class="border-t border-line first:border-0">
    <div class="flex items-center gap-2.5 py-2">
      <Thumb thumb={i.thumb} full={i.img} alt={i.name} onAdd={attach} />
      <button class="flex-1 min-w-0 text-left cursor-pointer !min-h-0" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span class="font-medium text-body block truncate">{i.name}</span>
        <span class="t-meta">×{i.qty}{seg !== "bulk" ? ` · ${[i.material, i.colour].filter(Boolean).join(" ")}` : ""}</span>
        {(() => { const p = lineProgress(order, i); if (!(p.printed || p.failed || seg === "bulk")) return null;
          const pct = i.qty ? Math.min(100, (p.printed / i.qty) * 100) : 0, wp = i.qty ? Math.min(100 - pct, (p.failed / i.qty) * 100) : 0;
          return <>
            <span class="flex h-1.5 rounded-full bg-c1 overflow-hidden mt-1 mb-0.5" aria-hidden="true"><span class="bg-grn" style={{ width: `${pct}%` }} /><span class="bg-red" style={{ width: `${wp}%` }} /></span>
            <span class="block text-meta font-medium"><span class="text-grn">{p.printed} done</span> · <span class="text-red">{p.failed} failed</span> · <span class="text-c3">{p.pending} left</span>{p.printing > 0 && <b class="text-c4"> · {p.printing} printing</b>}</span>
          </>; })()}
      </button>
      {seg === "client" && <span class="num text-body text-right whitespace-nowrap">{i.price ? inr(i.price * i.qty) : "—"}</span>}
      <button class="w-7 h-7 !min-h-0 grid place-items-center rounded-lg text-c3 cursor-pointer" style={{ transform: open ? "rotate(90deg)" : undefined }} onClick={() => setOpen(!open)} aria-label="More"><Icon name="right" size={12} /></button>
    </div>
    <div class="pb-2 flex"><PartsButton o={order} k={k} /></div>
    {open && <div class="pb-3 flex flex-col gap-2 text-meta pop-in">
      {seg === "inhouse" && <label class="flex items-center gap-2"><span class="text-c3">Purpose</span><select class={`${c} flex-1`} value={i.purpose ?? ""} onChange={(e) => putItem({ purpose: (e.target as HTMLSelectElement).value })}><option value="">Not set</option>{PURPOSES.map((x) => <option key={x}>{x}</option>)}</select></label>}
      {seg === "bulk" && <PrintRuns order={order} item={i} onOpen={onOpen} />}
      {seg === "bulk" ? <details><summary class="cursor-pointer t-meta py-1">Product image</summary>
      <label class={`flex items-center gap-2 rounded-lg border border-dashed p-2 cursor-pointer ${drag ? "border-acc bg-acc-bg" : "border-line"}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); attach(e.dataTransfer?.files?.[0]); }}
        onPaste={(e) => attach([...(e.clipboardData?.files ?? [])][0])} tabIndex={0}>
        <Icon name="image" size={16} /><span class="flex-1">{i.img ? "Replace product image" : "Add product image"} — drop, paste or pick</span>
        {i.img && <button class="underline text-red" onClick={(e) => { e.preventDefault(); putItem({ img: undefined, thumb: undefined }); }}>Remove</button>}
        <input type="file" accept="image/*" class="sr-only" onChange={(e) => attach((e.target as HTMLInputElement).files?.[0])} />
      </label>
      </details> : <>
      <label class={`flex items-center gap-2 rounded-lg border border-dashed p-2 cursor-pointer ${drag ? "border-acc bg-acc-bg" : "border-line"}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); attach(e.dataTransfer?.files?.[0]); }}
        onPaste={(e) => attach([...(e.clipboardData?.files ?? [])][0])} tabIndex={0}>
        <Icon name="image" size={16} /><span class="flex-1">{i.img ? "Replace product image" : "Add product image"} — drop, paste or pick</span>
        {i.img && <button class="underline text-red" onClick={(e) => { e.preventDefault(); putItem({ img: undefined, thumb: undefined }); }}>Remove</button>}
        <input type="file" accept="image/*" class="sr-only" onChange={(e) => attach((e.target as HTMLInputElement).files?.[0])} />
      </label>
      </>}
      {seg !== "bulk" && <>
      <div class="flex justify-between t-meta"><span>Est. cost {inr(i.cost * i.qty)}</span>{d.grams > 0 && <span>Sliced {d.grams * i.qty} g · logged {filG} g</span>}</div>
      <div class="grid grid-cols-2 gap-1.5">
        <input class={c} placeholder="Print file name" value={d.file} onInput={(e) => set({ file: (e.target as HTMLInputElement).value })} />
        <input class={c} placeholder="Slice profile" value={d.profile} onInput={(e) => set({ profile: (e.target as HTMLInputElement).value })} />
        <input class={c} type="number" placeholder="Sliced g" value={d.grams || ""} onInput={(e) => set({ grams: Number((e.target as HTMLInputElement).value) || 0 })} />
        <input class={c} type="number" placeholder="Sliced min" value={d.minutes || ""} onInput={(e) => set({ minutes: Number((e.target as HTMLInputElement).value) || 0 })} />
        <input class={`${c} col-span-2`} placeholder="BOM: magnets ×2, insert ×4…" value={d.bom} onInput={(e) => set({ bom: (e.target as HTMLInputElement).value })} />
      </div>
      </>}
    </div>}
  </li>;
}

/** Bulk lines print in runs: N units on a printer with a spool, then logged good / failed. */
/** Pick a spool in three steps: material type → colour → spool number. Empty spools are left out. */
function SpoolPick({ value, onChange, taken, n }: { value: string; onChange: (id: string) => void; taken: string[]; n: number }) {
  const all = spoolsSig.value.filter((x) => x.active !== false && x.status !== "empty" && x.grams > 0 && (x.id === value || !taken.includes(x.id)));
  const cur = all.find((x) => x.id === value);
  const [mat, setMat] = useState(cur?.material ?? ""), [col, setCol] = useState(cur?.colour ?? "");
  const mats = [...new Set(all.map((x) => x.material))].sort();
  const cols = [...new Set(all.filter((x) => x.material === mat).map((x) => x.colour))].sort();
  const nums = all.filter((x) => x.material === mat && x.colour === col).sort((a, b) => b.grams - a.grams);
  const c = "h-11 md:h-8 px-2 rounded-lg border border-line bg-c0 text-body md:text-meta min-w-0 w-full";
  const pickMat = (m: string) => { setMat(m); setCol(""); onChange(""); const cs = [...new Set(all.filter((x) => x.material === m).map((x) => x.colour))]; if (cs.length === 1) pickCol(cs[0], m); };
  const pickCol = (cl: string, m = mat) => { setCol(cl); const ns = all.filter((x) => x.material === m && x.colour === cl); onChange(ns.length ? ns.sort((a, b) => b.grams - a.grams)[0].id : ""); };
  return <div class="grid grid-cols-1 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.3fr)_minmax(0,1fr)] gap-1.5 flex-1 min-w-0">
    <select class={c} value={mat} onChange={(e) => pickMat((e.target as HTMLSelectElement).value)} aria-label={`Spool ${n} material`}><option value="">Type…</option>{mats.map((m) => <option key={m}>{m}</option>)}</select>
    <select class={c} value={col} disabled={!mat} onChange={(e) => pickCol((e.target as HTMLSelectElement).value)} aria-label={`Spool ${n} colour`}><option value="">Colour…</option>{cols.map((x) => <option key={x}>{x}</option>)}</select>
    <select class={c} value={value} disabled={!col} onChange={(e) => onChange((e.target as HTMLSelectElement).value)} aria-label={`Spool ${n}`}><option value="">Spool no…</option>{nums.map((x) => <option key={x.id} value={x.id}>#{x.slot ?? x.spoolNo}{x.brand ? ` · ${x.brand}` : ""} · {x.grams} g</option>)}</select>
  </div>;
}

export function PrintRuns({ order, item, onOpen }: { order: Order; item: Order["items"][number]; onOpen: (o: Order) => void }) {
  const runs = batchesSig.value.filter((b) => b.orderNo === order.no && b.name === item.name && (b.running || b.printer || b.spool));
  const p = lineProgress(order, item);
  const printers = printersSig.value.filter((x) => x.active !== false && x.status !== "down");
  const [qty, setQty] = useState(0), [part, setPart] = useState(""), [pr, setPr] = useState(""), [sps, setSps] = useState<string[]>([""]), [rk, setRk] = useState(0);
  const [fin, setFin] = useState<Record<string, [number, number]>>({}), [why, setWhy] = useState<Record<string, string>>({}), [hrs, setHrs] = useState<Record<string, number>>({});
  const c = "h-8 px-2 rounded-lg border border-line bg-c0 text-meta min-w-0";
  const room = Math.max(0, p.pending - p.printing);
  const gpp = gramsPerPiece(item.name);
  const byId = (id: string) => spoolsSig.value.find((x) => x.id === id);
  const picked = sps.map(byId).filter(Boolean) as NonNullable<ReturnType<typeof byId>>[];
  const start = (e: Event) => { e.preventDefault(); const n = qty || room || (part.trim() ? 1 : 0); if (!n) return; startRun(order, item.name, n, pr || printers[0]?.name || "Printer", picked.map((x) => ({ id: x.id, label: spoolLabel(x) })), part.trim() || undefined); setQty(0); setPart(""); setSps([""]); setRk(rk + 1); onOpen({ ...order }); };
  const live = runs.filter((r) => r.running), past = runs.filter((r) => !r.running);
  return <div class="flex flex-col gap-2">
    <form class="rounded-lg border border-c4/30 bg-c1 p-2 flex flex-col gap-1.5" onSubmit={start}>
      <span class="font-semibold text-meta">Start print <span class="t-meta font-normal">· {room} left to print</span></span>
      <div class="grid grid-cols-[72px_minmax(0,1fr)] gap-1.5">
        <input class={c} type="number" min={1} placeholder={String(room)} value={qty || ""} onInput={(e) => setQty(Number((e.target as HTMLInputElement).value) || 0)} aria-label="Pieces in this run" />
        <select class={c} value={pr || printers[0]?.name} onChange={(e) => setPr((e.target as HTMLSelectElement).value)} aria-label="Printer">{printers.map((x) => <option key={x.id} value={x.name}>{x.name}</option>)}</select>
      </div>
      <input class={c} value={part} onInput={(e) => setPart((e.target as HTMLInputElement).value)} placeholder="Part of a bigger piece? e.g. Left half (optional)" aria-label="Part (optional)" />
      <span class="t-meta">Spools / materials used on this printer — type, colour, then spool no. Press Start again for the next printer: each has its own run and its own filaments.</span>
      {sps.map((v, k) => <div key={`${rk}-${k}`} class="flex items-center gap-1.5">
        <span class="t-meta w-4 text-right">{k + 1}</span>
        <SpoolPick n={k + 1} value={v} taken={sps.filter((_, j) => j !== k)} onChange={(id) => setSps(sps.map((x, j) => (j === k ? id : x)))} />
        {sps.length > 1 && <button type="button" class="w-7 h-7 !min-h-0 rounded-lg text-c3 hover:bg-c0 cursor-pointer" onClick={() => setSps(sps.filter((_, j) => j !== k))} aria-label={`Remove spool ${k + 1}`}>×</button>}
      </div>)}
      <button type="button" class="self-start underline t-meta cursor-pointer !min-h-0" onClick={() => setSps([...sps, ""])}>+ Add another spool / material</button>
      {(() => { if (!gpp || !picked.length) return null;
        const need = Math.round(gpp * (qty || room)), have = picked.reduce((a, x) => a + x.grams, 0);
        return need > have ? <p class="text-meta text-red font-medium" role="alert">Needs about {need} g but the picked spool{picked.length > 1 ? "s hold" : " holds"} {have} g — add a spool or print fewer.</p>
          : <p class="t-meta">Needs about {need} g · {have} g on the picked spool{picked.length > 1 ? "s" : ""}</p>; })()}
      <button class="h-8 rounded-lg bg-acc text-on-acc text-meta font-medium cursor-pointer">Start print</button>
    </form>
    {live.map((r) => { const f = fin[r.id] ?? [r.units, 0]; const rs = runSpools(r); return <form key={r.id} class="rounded-lg border border-line p-2 flex flex-col gap-1.5" onSubmit={(e) => { e.preventDefault(); onOpen(finishRun(order, r.id, f[0], f[1], {}, why[r.id], hrs[r.id] ?? runHours(r))); }}>
      <div class="flex items-center gap-2"><Status tone="active">printing</Status><span class="flex-1 min-w-0 truncate"><b class="num">{r.units}×</b> {r.printer}{r.part ? ` · ${r.part}` : ""}{r.spool ? ` · ${r.spool}` : ""}{r.by ? <span class="t-meta"> · {r.by}</span> : null}</span></div>
      <div class="flex flex-wrap items-center gap-1.5">
        <label class="t-meta">Good</label><input class={`${c} w-14`} type="number" min={0} value={f[0]} onInput={(e) => setFin({ ...fin, [r.id]: [Number((e.target as HTMLInputElement).value) || 0, f[1]] })} />
        <label class="t-meta">Failed</label><input class={`${c} w-14`} type="number" min={0} value={f[1]} onInput={(e) => setFin({ ...fin, [r.id]: [f[0], Number((e.target as HTMLInputElement).value) || 0] })} />
        <label class="t-meta">Hours</label><input class={`${c} w-16`} type="number" min={0} step="0.1" value={hrs[r.id] ?? runHours(r)} onInput={(e) => setHrs({ ...hrs, [r.id]: Number((e.target as HTMLInputElement).value) || 0 })} aria-label="Print time in hours" />
        <button class="h-8 px-3 ml-auto rounded-lg bg-acc text-on-acc text-meta font-medium cursor-pointer">Print done</button>
      </div>
      {f[1] > 0 && <label class="flex items-center gap-1.5"><span class="t-meta">Why failed?</span>
        <select class={`${c} flex-1`} value={why[r.id] ?? ""} onChange={(e) => setWhy({ ...why, [r.id]: (e.target as HTMLSelectElement).value })} aria-label="Failure reason">
          <option value="">Pick a reason (optional)</option>{FAIL_REASONS.map((x) => <option key={x}>{x}</option>)}</select></label>}
      {rs.length > 0 && <p class="t-meta">Spools stay loaded. Grams are logged when a spool comes off: Floor → Loaded spools.</p>}
    </form>; })}
    {past.length > 0 && <details><summary class="cursor-pointer t-meta py-1">{past.length} run{past.length === 1 ? "" : "s"} done</summary>
      <ul class="flex flex-col divide-y divide-line">{past.map((r) => { const g = Object.values(r.grams ?? {}).reduce((a, x) => a + x, 0); return <li key={r.id} class="flex items-center gap-2 py-1.5">
        <span class="flex-1 min-w-0"><span class="block truncate">{r.printer || "—"}{r.spool ? ` · ${r.spool}` : ""}</span>
          <span class="block t-meta truncate">{[r.by, g ? `${g} g` : "", r.reason ? `failed: ${r.reason}` : ""].filter(Boolean).join(" · ") || "—"}</span></span>
        <span class="whitespace-nowrap"><span class="text-grn">{r.done} good</span> · <span class="text-red">{r.failed ?? 0} failed</span></span>
        {(r.failed ?? 0) > 0 && <button type="button" class="h-7 px-2 rounded-md bg-c1 text-meta font-semibold cursor-pointer !min-h-0" onClick={() => { startRun(order, item.name, r.failed!, r.printer || printers[0]?.name || "Printer", runSpools(r)); onOpen({ ...order }); }} title="Start a new run for just the failed pieces, same printer and spools">Reprint {r.failed}</button>}
        <button type="button" class="underline t-meta cursor-pointer !min-h-0" onClick={async () => { if (await ask(`Undo this run? ${r.done} good / ${r.failed ?? 0} failed come off the line (weighed grams stay). It goes back on the plate so you can log it again.`, { ok: "Undo run", danger: true })) onOpen(undoRun(order, r.id)); }}>Undo</button>
      </li>; })}</ul>
    </details>}
  </div>;
}

const FAIL_REASONS = sortAbc(["Warping / lifted", "Stringing", "Layer shift", "Spaghetti / detached", "Under-extrusion", "Clog", "Filament ran out", "Support failure", "Power cut", "Other"]);
const KINDS: ConKind[] = sortAbc(["filament", "machine", "power", "labour", "packing", "accessory", "part", "freight", "scrap"]);
export function ConsumeForm({ orderNo, batches = [] }: { orderNo?: string; batches?: string[] }) {
  const [k, setK] = useState<ConKind>("filament");
  const [item, setItem] = useState("");
  const [qty, setQty] = useState(0);
  const [batch, setBatch] = useState("");
  const opts = k === "filament" || k === "scrap" ? spoolsSig.value.map((s) => `${s.material} ${s.colour} · ${s.spoolNo}`)
    : k === "packing" ? packSig.value.map((p) => p.name) : k === "machine" || k === "power" ? ["P1S-01", "A1-01", "A1-02"] : [];
  const sm = "h-9 px-2 rounded-lg border border-line bg-c0 text-body min-w-0";
  return (
    <form class="grid grid-cols-2 md:flex md:flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!qty) return; consume({ kind: k, item: item || opts[0] || k, qty, orderNo, batch: batch || undefined, printer: k === "machine" || k === "power" ? item || opts[0] : undefined }); setQty(0); }}>
      <select class={sm} value={k} onChange={(e) => { setK((e.target as HTMLSelectElement).value as ConKind); setItem(""); }}>{KINDS.map((x) => <option key={x}>{x}</option>)}</select>
      {opts.length ? <select class={`${sm} flex-1`} value={item || opts[0]} onChange={(e) => setItem((e.target as HTMLSelectElement).value)}>{opts.map((o) => <option key={o}>{o}</option>)}</select>
        : <input class={`${sm} flex-1`} placeholder="What" value={item} onInput={(e) => setItem((e.target as HTMLInputElement).value)} />}
      <input class={`${sm} w-16`} type="number" placeholder={UNIT[k]} value={qty || ""} onInput={(e) => setQty(Number((e.target as HTMLInputElement).value) || 0)} aria-label={`Quantity (${UNIT[k]})`} />
      {batches.length > 0 && <select class={sm} value={batch} onChange={(e) => setBatch((e.target as HTMLSelectElement).value)}><option value="">Whole order</option>{batches.map((b) => <option key={b}>{b}</option>)}</select>}
      <button class="h-8 px-3 rounded-lg bg-acc text-on-acc text-meta font-medium cursor-pointer">Log</button>
    </form>
  );
}
