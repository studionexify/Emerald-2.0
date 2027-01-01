/** The one button an order shows: always its next step. `actOf` says which, `ActHost` opens it (rendered by the page, so no card or scroll area can crop it). */
import { useState } from "preact/hooks";
import { lazy, navigate } from "../../router";
import { ask, askText, Button, Field, inputCls, Pick, Sheet, toast } from "../../ui";
import { sortAbc } from "../../mock/types";
import { addDays } from "../../data/store";
import { cancelRun } from "../../data/floor";
import { batchesSig, consSig, consume, duplicateOrder, inr, invoicesSig, isCancelled, lineProgress, log, me, moveTo, openRecSig, orderProgress, orderTotal, packRecSig, packSig, patchOrder, qcSig, RETURNED, shipmentsSig, toBin, today, uid, vOrders, type Order, type Stage } from "../../data";
import { declineQuote, goQuote, owedOn, putQuote, quoteOf, reopenQuote, unapprove } from "../../data/quoting";
import { advancesOf } from "../../data/ledger";
import { isRunning, stepOf, stepLabel } from "../../data/steps";
import { RecordSheet } from "./RecordForms";

const Floor = lazy<{ order: Order; onClose: () => void }>(() => import("./Floor").then((m) => m.Floor));

/** quote and resume act at once (`runAct`); the others open a window (`ActHost`) */
export type ActKind = "quote" | "resume" | "floor" | "check" | "redo" | "send" | "return";
export type Act = { kind: ActKind; label: string; /** waiting on someone else, or not the main thing to press */ quiet?: boolean };
const HOLD = "On hold";
export const isHeld = (o: Order) => !!o.blocked?.startsWith(HOLD);
/** Do an order's step: quotes live on the Quotation tab, a held order just resumes, everything else opens its window. */
export function runAct(o: Order, kind: ActKind, open: (k: ActKind) => void) {
  if (kind === "quote") return goQuote(o.id);
  if (kind === "resume") { patchOrder(o, { blocked: undefined }); log("Resumed order", o.no); return toast(`${o.no} is running again`); }
  open(kind);
}
/** Stop what the order has on the printers now. False when the person decides not to. */
async function stopPrints(o: Order, why: string): Promise<boolean> {
  const on = batchesSig.value.filter((b) => b.running && b.orderNo === o.no); if (!on.length) return true;
  const where = [...new Set(on.map((b) => b.printer).filter(Boolean))].join(", ");
  if (!(await ask(`${o.no} is still printing${where ? ` on ${where}` : ""}. ${why} stops that print and frees the printer.`, { ok: "Stop the print" }))) return false;
  on.forEach((b) => cancelRun(b.id)); log("Stopped print", `${o.no}${where ? ` · ${where}` : ""}`); return true;
}
async function holdOrder(o: Order) {
  const why = await askText(`Put ${o.no} on hold. What is it waiting for?`, { ok: "Put on hold" }); if (why === null) return;
  const n = patchOrder(o, { blocked: `${HOLD}${why.trim() ? `: ${why.trim()}` : ""}` }); log("Put on hold", `${o.no}${why.trim() ? ` · ${why.trim()}` : ""}`);
  toast(`${o.no} is on hold`, () => patchOrder(now(n), { blocked: o.blocked }));
}
const now = (o: Order) => vOrders().find((x) => x.id === o.id) ?? o;
/** The client cancelled: the order is kept under Done with the reason, counts for no money, and what was printed becomes free stock. */
async function cancelOrder(o: Order) {
  const adv = advancesOf(o.no).reduce((s, m) => s + m.amount, 0), bill = invoicesSig.value.find((i) => i.orderNo === o.no && i.kind === "invoice" && i.status === "issued");
  const also = [adv > 0 && `${inr(adv)} advance was received: refund it from the order's Payment section.`, bill && `Invoice ${bill.no} stays: cancel it or make a credit note on the Invoice tab.`].filter(Boolean).join(" ");
  const why = await askText(`Cancel ${o.no}? It is kept under Done and you can reopen it. ${also} Why was it cancelled?`, { ok: "Cancel order" }); if (why === null) return;
  if (!(await stopPrints(o, "Cancelling"))) return;
  const q = quoteOf(o); if (q?.outcome === "open") declineQuote(o, why);
  moveTo(patchOrder(now(o), { blocked: `Cancelled${why.trim() ? `: ${why.trim()}` : ""}` }), "archived", `cancelled${why.trim() ? `: ${why.trim()}` : ""}`);
  toast(`${o.no} cancelled`, () => reopenOrder(now(o)));
}
function reopenOrder(o: Order) {
  const back: Stage = o.approved || o.type === "inhouse" ? "production" : "quotation";
  const n = quoteOf(o)?.outcome === "lost" ? reopenQuote(o) : patchOrder(o, { blocked: undefined });
  toast(`${o.no} reopened in ${stepLabel(moveTo(n, back, "reopened"))}`);
}
async function deleteOrder(o: Order) {
  if (!(await ask(`Delete ${o.no}${o.customer ? ` for ${o.customer}` : ""}? It goes to the Bin. If the client cancelled, use Cancel order instead: it keeps the record.`, { ok: "Delete order", danger: true })) || !(await stopPrints(o, "Deleting"))) return;
  toBin("Order", now(o), `${o.customer} · ${o.no}`, me.value?.name ?? "you"); log("Deleted order", o.no); toast(`${o.no} is in the Bin`);
}
/** Everything else that can happen to an order. The row's menu and the order's own window show the same list. */
export function moreFor(o: Order, open: (k: ActKind) => void, edit: () => void, show: (o: Order) => void) {
  const s = stepOf(o), own = o.type === "inhouse", off = isCancelled(o), sent = shipmentsSig.value.some((x) => x.orderNo === o.no);
  return ([
    { label: "Edit order", icon: "edit", on: edit },
    { label: own ? "Print again as new" : "Repeat order", icon: "copy", on: () => (own ? show(duplicateOrder(o)) : goQuote(`copy:${o.id}`)) },
    { label: "Dispatch a part", icon: "truck", on: () => open("send"), hidden: own || o.stage !== "production" || !orderProgress(o).printed },
    { label: "Some failed, print again", icon: "repeat", on: () => open("redo"), hidden: s !== "ready" },
    { label: "Returned or damaged", icon: "back", on: () => open("return"), hidden: own || off || !(s === "done" || sent) },
    { label: "Put on hold", icon: "hourglass", on: () => holdOrder(o), hidden: s === "done" || !!o.blocked },
    { label: "Cancel order", icon: "close", on: () => cancelOrder(o), hidden: s === "done" },
    { label: "Reopen order", icon: "repeat", on: () => reopenOrder(o), hidden: s !== "done" },
    { label: "Delete order", icon: "bin", on: () => deleteOrder(o), danger: true },
  ] as { label: string; icon: string; on: () => void; hidden?: boolean; danger?: boolean }[]).filter((x) => !x.hidden);
}
/** A person moves the order to another step by hand. */
export async function stepTo(o: Order, to: Stage): Promise<Order | null> {
  if (to !== "production" && !(await stopPrints(o, "Moving it"))) return null;
  const cur = now(o); return moveWithUndo(isCancelled(cur) ? patchOrder(cur, { blocked: undefined }) : cur, to);
}
export function actOf(o: Order): Act | null {
  const s = stepOf(o);
  if (s === "done") return null;
  if (isHeld(o)) return { kind: "resume", label: "Resume", quiet: true };
  if (s === "quote") { const q = quoteOf(o); return { kind: "quote", label: !q ? "Create quote" : q.outcome === "lost" ? "Declined" : q.sent ? "Record answer" : "Send quote", quiet: q?.outcome === "lost" }; }
  if (s === "ready") return o.type === "inhouse" ? { kind: "check", label: "Mark done" } : { kind: "send", label: "Dispatch" };
  if (isRunning(o)) return { kind: "floor", label: "Print done" };
  if (orderProgress(o).pending === 0) return { kind: "check", label: o.type === "inhouse" ? "Mark done" : "Mark ready" };
  return { kind: "floor", label: s === "print" ? "Start print" : "Print more" };
}

/** Move an order and offer the way back: the undo is itself a move, so stage history stays complete. */
export function moveWithUndo(o: Order, to: Stage, /** also undone with the move */ alsoUndo?: (now: Order) => Order): Order {
  if (o.stage === to) return o;
  const from = o.stage, q = to === "quotation" ? quoteOf(o) : undefined, moved = moveTo(to === "quotation" ? unapprove(o) : o, to);
  toast(`${o.customer || o.no} moved to ${stepLabel(moved)}`, () => { const now = vOrders().find((x) => x.id === o.id); if (now?.stage !== to) return; if (q?.outcome === "approved") putQuote(q.id, { outcome: "approved" }); moveTo({ ...(alsoUndo ? alsoUndo(now) : now), approved: o.approved }, from, "undo"); });
  return moved;
}

export function ActHost({ order, kind, onClose }: { order: Order; kind: ActKind; onClose: () => void }) {
  const o = vOrders().find((x) => x.id === order.id) ?? order;
  return kind === "floor" ? <Floor order={o} onClose={onClose} /> : kind === "check" || kind === "redo" ? <CheckSheet o={o} redo={kind === "redo"} onClose={onClose} /> : kind === "return" ? <ReturnSheet o={o} onClose={onClose} /> : <DispatchSheet o={o} onClose={onClose} />;
}

const val = (e: Event) => (e.target as HTMLInputElement | HTMLSelectElement).value;
const num = (s: string) => Math.max(0, Math.floor(Number(s) || 0));
const DEFECTS = sortAbc(["Warping", "Layer shift", "Stringing", "Dimension off", "Surface defect", "Broken / weak"]);

/** Quality check: pass moves the order on; failed pieces go back to be printed again. */
function CheckSheet({ o, redo, onClose }: { o: Order; /** open on "Some failed" */ redo?: boolean; onClose: () => void }) {
  const own = o.type === "inhouse";
  const [res, setRes] = useState<"pass" | "fail">(redo ? "fail" : "pass"), [item, setItem] = useState(o.items[0]?.name ?? ""), [n, setN] = useState("1"), [defect, setDefect] = useState(DEFECTS[0]), [err, setErr] = useState("");
  const line = o.items.find((i) => i.name === item), got = line ? lineProgress(o, line, undefined, true) : null;
  const entry = (i: string, result: "pass" | "rework", d?: string) => ({ id: uid(), orderNo: o.no, item: i, result, grams: 0, ...(d ? { defect: d } : {}), by: me.value?.name ?? "You", date: today() });
  const save = () => {
    if (res === "pass") {
      qcSig.value = [...o.items.map((i) => entry(i.name, "pass")), ...qcSig.value]; log("QC Pass", o.no);
      moveWithUndo(patchOrder(o, { qcLogged: true }), own ? "archived" : "packing"); return onClose();
    }
    const bad = num(n); if (!line || !got || bad < 1 || bad > got.printed) return setErr(`Enter how many failed, 1 to ${got?.printed ?? 0}.`);
    qcSig.value = [entry(item, "rework", defect), ...qcSig.value]; log("QC Rework", `${o.no} · ${bad}× ${item} · ${defect}`);
    const next = patchOrder(o, { items: o.items.map((i) => (i === line ? { ...i, printed: got.printed - bad, failed: got.failed + bad } : i)) });
    if (next.stage !== "production") moveTo(next, "production", `QC: ${defect}`);
    toast(`${bad} ${bad === 1 ? "piece" : "pieces"} back to print`); onClose();
  };
  return (
    <Sheet open onClose={onClose} guard title={`${redo ? "Print again" : own ? "Mark done" : "Mark ready"} · ${o.no}`} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>{res === "fail" ? "Send back to print" : own ? "Mark done" : "Mark ready"}</Button></>}>
      <div class="grid gap-4">
        {!redo && <Pick title="Quality check" value={res} on={(v) => { setRes(v); setErr(""); }} items={["pass", "fail"] as const} label={(v) => (v === "pass" ? "All good" : "Some failed")} />}
        {res === "pass" && <ul class="rounded-lg border border-line divide-y divide-line">{o.items.map((i) => { const p = lineProgress(o, i, undefined, true); return <li key={i.name} class="flex items-center gap-3 px-3 py-2.5 text-body"><span class="min-w-0 mr-auto break-words">{i.name}<span class="t-meta block">{i.material} {i.colour}</span></span><span class={`num ${p.printed < i.qty ? "text-amb font-semibold" : ""}`}>{p.printed} of {i.qty} printed</span></li>; })}</ul>}
        {res === "fail" && <>
          {o.items.length > 1 && <Field label="Item"><select class={inputCls} value={item} onChange={(e) => setItem(val(e))}>{o.items.map((i) => <option key={i.name}>{i.name}</option>)}</select></Field>}
          <div class="grid grid-cols-2 md:grid-cols-3 gap-3"><Field label="Failed pieces"><input class={inputCls} type="number" min="1" max={got?.printed} value={n} onInput={(e) => setN(val(e))} /></Field>
            <Field label="What went wrong"><select class={inputCls} value={defect} onChange={(e) => setDefect(val(e))}>{DEFECTS.map((d) => <option key={d}>{d}</option>)}</select></Field></div></>}
        {err && <p role="alert" class="text-body font-semibold text-red">{err}</p>}
      </div>
    </Sheet>
  );
}

/** Goods came back after they were sent: print them again, or take them back and settle the money on the Invoice tab. */
function ReturnSheet({ o, onClose }: { o: Order; onClose: () => void }) {
  const gone = (name: string) => { const s = shipmentsSig.value.filter((x) => x.orderNo === o.no); return s.length ? s.reduce((a, x) => a + (x.lines.find((l) => l.name === name)?.qty ?? 0), 0) : o.items.find((i) => i.name === name)?.qty ?? 0; };
  const [item, setItem] = useState(o.items[0]?.name ?? ""), [n, setN] = useState("1"), [why, setWhy] = useState("Broken in transit"), [then, setThen] = useState<"again" | "refund">("again"), [err, setErr] = useState("");
  const line = o.items.find((i) => i.name === item), max = gone(item), bad = num(n);
  const save = () => {
    if (!line || bad < 1 || bad > max) return setErr(max ? `Enter how many came back, 1 to ${max}.` : "None of this item was sent.");
    // an order closed without a dispatch record gets one first, so the pieces that came back can be sent again
    const first = shipmentsSig.value.some((x) => x.orderNo === o.no) ? [] : [{ id: uid(), orderNo: o.no, date: today(), courier: BY_HAND, service: "", tracking: "", lines: o.items.map((i) => ({ name: i.name, qty: i.qty })), freightPaid: 0, freightRecovered: 0, eta: today() }];
    shipmentsSig.value = [{ id: uid(), orderNo: o.no, date: today(), courier: RETURNED, service: why, tracking: "", lines: [{ name: item, qty: -bad }], freightPaid: 0, freightRecovered: 0, eta: today() }, ...first, ...shipmentsSig.value];
    log("Returned", `${o.no} · ${bad}× ${item} · ${why}`);
    if (then === "again") {
      const p = lineProgress(o, line, undefined, true), next = patchOrder(o, { blocked: undefined, items: o.items.map((i) => (i === line ? { ...i, printed: Math.max(0, Math.min(p.printed, i.qty) - bad), failed: p.failed + bad } : i)) });
      if (next.stage !== "production") moveTo(next, "production", `returned: ${why}`);
      toast(`${bad} ${bad === 1 ? "piece" : "pieces"} back to print`);
    } else {
      const bill = invoicesSig.value.find((i) => i.orderNo === o.no && i.kind === "invoice" && i.status === "issued");
      if (bill) toast("Return saved. Make the credit note on the invoice.", () => { openRecSig.value = bill.id; navigate("/work/invoice"); }, "Open invoice"); else toast("Return saved");
    }
    onClose();
  };
  return (
    <Sheet open guard onClose={onClose} title={`Returned or damaged · ${o.no}`} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>{then === "again" ? "Send back to print" : "Save return"}</Button></>}>
      <div class="grid gap-4">
        <Pick title="What happens now" value={then} on={(v) => { setThen(v); setErr(""); }} items={["again", "refund"] as const} label={(v) => (v === "again" ? "Print again" : "Refund, no reprint")} />
        <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Field label="Item"><select class={inputCls} value={item} onChange={(e) => setItem(val(e))}>{o.items.map((i) => <option key={i.name}>{i.name}</option>)}</select></Field>
          <Field label={`Pieces back (of ${max} sent)`}><input class={inputCls} type="number" min="1" max={max} value={n} onInput={(e) => setN(val(e))} /></Field>
          <Field label="Reason"><select class={inputCls} value={why} onChange={(e) => setWhy(val(e))}>{sortAbc(["Broken in transit", "Wrong item sent", "Wrong colour or size", "Poor quality", "Client changed their mind"]).map((x) => <option key={x}>{x}</option>)}</select></Field>
        </div>
        <p class="t-meta">{then === "again" ? "The order goes back to Production with these pieces to print, and can be dispatched again." : "The order stays closed. Money is settled with a credit note on the Invoice tab."}</p>
        {err && <p role="alert" class="text-body font-semibold text-red">{err}</p>}
      </div>
    </Sheet>
  );
}

const COURIERS = sortAbc(["Delhivery", "DTDC", "Blue Dart", "India Post", "Shiprocket"]);
export const BY_HAND = "Hand delivery";
/** Dispatch: what goes out now and how. Tracking, packing material and freight are optional. Everything sent = done; a part keeps the order open. */
function DispatchSheet({ o, onClose }: { o: Order; onClose: () => void }) {
  const sent = (name: string) => shipmentsSig.value.filter((s) => s.orderNo === o.no).reduce((a, s) => a + (s.lines.find((l) => l.name === name)?.qty ?? 0), 0);
  // while it is still printing, offer what is printed and not yet sent; once ready, everything left
  const rows = o.items.map((i) => { const gone = sent(i.name), left = Math.max(0, i.qty - gone); return { i, left, now: o.stage === "production" ? Math.min(left, Math.max(0, lineProgress(o, i).printed - gone)) : left }; });
  const [qty, setQty] = useState<Record<string, string>>({}), [d, setD] = useState<Record<string, string>>({}), [pay, setPay] = useState<"" | "paid" | "invoiced">(""), [err, setErr] = useState("");
  const g = (k: string, def = "") => d[k] ?? def, set = (k: string) => (e: Event) => setD({ ...d, [k]: val(e) });
  const courier = g("courier", o.delivery && o.delivery.method !== "courier" ? BY_HAND : COURIERS[0]), hand = courier === BY_HAND;
  const packs = packSig.value.filter((p) => p.active !== false);
  const out = rows.map((r) => ({ name: r.i.name, qty: num(qty[r.i.name] ?? String(r.now)), left: r.left }));
  const all = out.every((l) => l.qty >= l.left), pcs = out.reduce((a, l) => a + l.qty, 0);
  const invoiced = o.invoiced || invoicesSig.value.some((i) => i.orderNo === o.no && i.status === "issued");
  const save = () => {
    const over = out.find((l) => l.qty > l.left);
    if (over) return setErr(`Only ${over.left} of ${over.name} left to send.`);
    if (!pcs && rows.some((r) => r.left)) return setErr("Enter how many pieces are going out.");
    const paid = Number(g("freight")) || 0, trk = g("trk").trim(), pm = g("pm"), pq = num(g("pq", "1")) || 1;
    const sid = uid(), pid = uid(), used: string[] = [], had = packs.find((p) => p.name === pm)?.qty ?? 0;
    if (pcs) shipmentsSig.value = [{ id: sid, orderNo: o.no, date: today(), courier, service: "", tracking: hand ? "" : trk, lines: out.filter((l) => l.qty > 0).map(({ name, qty }) => ({ name, qty })), freightPaid: hand ? 0 : paid, freightRecovered: hand ? 0 : Number(g("rec")) || 0, eta: hand ? today() : addDays(today(), 4) }, ...shipmentsSig.value];
    if (!hand && paid > 0) used.push(consume({ kind: "freight", item: courier, qty: paid, orderNo: o.no }).id);
    if (pm) { const c = consume({ kind: "packing", item: pm, qty: pq, orderNo: o.no }), cost = c.cost; used.push(c.id); packRecSig.value = [{ id: pid, order: o.no, box: pm, weight: "", materials: `${pq} × ${pm}`, cost, by: me.value?.name ?? "You", notes: "", date: today() }, ...packRecSig.value]; }
    log(`Dispatched ${out.filter((l) => l.qty).map((l) => `${l.qty}× ${l.name}`).join(", ")}`, o.no);
    const next = patchOrder(o, { ...(pm ? { packed: true } : {}), ...(!hand && trk ? { tracking: trk } : {}) });
    // undoing a dispatch takes back everything it recorded: the shipment, freight, packing used
    const takeBack = (now: Order) => {
      shipmentsSig.value = shipmentsSig.value.filter((x) => x.id !== sid); consSig.value = consSig.value.filter((x) => !used.includes(x.id)); packRecSig.value = packRecSig.value.filter((x) => x.id !== pid);
      if (pm) packSig.value = packSig.value.map((p) => (p.name === pm ? { ...p, qty: p.qty + Math.min(pq, had) } : p));
      return patchOrder(now, { packed: o.packed, tracking: o.tracking });
    };
    if (all) moveWithUndo(next, "archived", takeBack); else toast(`${pcs} sent, order stays open`, () => takeBack(now(o)));
    onClose();
  };
  if (pay) return <RecordSheet order={o} field={pay} onClose={() => setPay("")} onDone={() => setPay("")} />;
  return (
    <Sheet open onClose={onClose} guard title={`Dispatch · ${o.no}`} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>{all ? "Dispatch" : `Dispatch ${pcs} now`}</Button></>}>
      <div class="grid gap-x-6 gap-y-4 xl:grid-cols-2 items-start">
        <ul class="rounded-lg border border-line">{rows.map((r) => <li key={r.i.name} class="flex items-center gap-3 px-3 py-2 border-t border-line first:border-0 text-body">
          <span class="flex-1 min-w-0 font-medium break-words">{r.i.name}</span><input class={`${inputCls} !w-20 text-right`} type="number" min="0" max={r.left} aria-label={`Pieces of ${r.i.name}`} value={qty[r.i.name] ?? String(r.now)} onInput={(e) => setQty({ ...qty, [r.i.name]: val(e) })} /><span class="num t-meta w-12">of {r.left}</span></li>)}</ul>
        <div class="grid grid-cols-2 gap-3">
          <Field label="Sent by"><select class={inputCls} value={courier} onChange={set("courier")}><option>{BY_HAND}</option>{COURIERS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          {!hand && <Field label="Tracking no. (optional)"><input class={inputCls} value={g("trk")} onInput={set("trk")} /></Field>}
          {!hand && <><Field label="Freight paid ₹"><input class={inputCls} type="number" min="0" value={g("freight")} onInput={set("freight")} /></Field><Field label="Charged to client ₹"><input class={inputCls} type="number" min="0" value={g("rec")} onInput={set("rec")} /></Field></>}
          <Field label="Packing used (optional)"><select class={inputCls} value={g("pm")} onChange={set("pm")}><option value="">None</option>{packs.map((p) => <option key={p.id} value={p.name}>{p.name} ({p.qty})</option>)}</select></Field>
          {g("pm") && <Field label="How many"><input class={inputCls} type="number" min="1" value={g("pq", "1")} onInput={set("pq")} /></Field>}
        </div>
        {(!invoiced || !o.paid) && orderTotal(o) > 0 && <div class="xl:col-span-2 rounded-lg bg-amb-bg text-amb px-3 py-2 text-body flex flex-wrap items-center gap-x-4 gap-y-1">
          <span class="flex-1 min-w-[9rem] font-medium">{[!invoiced && "No invoice yet", !o.paid && `Unpaid, ${inr(owedOn(o).due)} due`].filter(Boolean).join(" · ")}</span>
          {!invoiced && <button type="button" class="underline font-semibold cursor-pointer !min-h-0" onClick={() => setPay("invoiced")}>Raise invoice</button>}
          {!o.paid && <button type="button" class="underline font-semibold cursor-pointer !min-h-0" onClick={() => setPay("paid")}>Record payment</button>}</div>}
        {err && <p role="alert" class="text-body font-semibold text-red">{err}</p>}
      </div>
    </Sheet>
  );
}
