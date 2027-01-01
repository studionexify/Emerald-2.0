/** The one button an order shows: always its next step. `actOf` says which, `ActHost` opens it (rendered by the page, so no card or scroll area can crop it). */
import { useState } from "preact/hooks";
import { lazy } from "../../router";
import { Button, Field, inputCls, Pick, Sheet, toast } from "../../ui";
import { sortAbc } from "../../mock/types";
import { addDays } from "../../data/store";
import { consSig, consume, inr, invoicesSig, lineProgress, log, me, moveTo, orderProgress, orderTotal, packRecSig, packSig, patchOrder, qcSig, shipmentsSig, today, uid, vOrders, type Order, type Stage } from "../../data";
import { quoteOf } from "../../data/quoting";
import { isRunning, stepOf, stepLabel } from "../../data/steps";
import { RecordSheet } from "./RecordForms";

const QuoteFlow = lazy<{ order: Order; onClose: () => void }>(() => import("./ClientFlow").then((m) => m.QuoteFlow));
const Floor = lazy<{ order: Order; onClose: () => void }>(() => import("./Floor").then((m) => m.Floor));

export type ActKind = "quote" | "floor" | "check" | "send";
export type Act = { kind: ActKind; label: string; /** waiting on someone else, or not the main thing to press */ quiet?: boolean };
export function actOf(o: Order): Act | null {
  const s = stepOf(o);
  if (s === "done") return null;
  if (s === "quote") { const q = quoteOf(o); return { kind: "quote", label: !q ? "Create quote" : q.outcome === "lost" ? "Declined" : q.sent ? "Record answer" : "Send quote", quiet: q?.outcome === "lost" }; }
  if (s === "ready") return o.type === "inhouse" ? { kind: "check", label: "Mark done" } : { kind: "send", label: "Dispatch" };
  if (isRunning(o)) return { kind: "floor", label: "Print done" };
  if (orderProgress(o).pending === 0) return { kind: "check", label: o.type === "inhouse" ? "Mark done" : "Mark ready" };
  return { kind: "floor", label: s === "print" ? "Start print" : "Print more" };
}

/** Move an order and offer the way back: the undo is itself a move, so stage history stays complete. */
export function moveWithUndo(o: Order, to: Stage, /** also undone with the move */ alsoUndo?: (now: Order) => Order): Order {
  if (o.stage === to) return o;
  const from = o.stage, moved = moveTo(o, to);
  toast(`${o.customer || o.no} moved to ${stepLabel(moved)}`, () => { const now = vOrders().find((x) => x.id === o.id); if (now?.stage === to) moveTo(alsoUndo ? alsoUndo(now) : now, from, "undo"); });
  return moved;
}

export function ActHost({ order, kind, onClose }: { order: Order; kind: ActKind; onClose: () => void }) {
  const o = vOrders().find((x) => x.id === order.id) ?? order;
  return kind === "quote" ? <QuoteFlow order={o} onClose={onClose} /> : kind === "floor" ? <Floor order={o} onClose={onClose} /> : kind === "check" ? <CheckSheet o={o} onClose={onClose} /> : <DispatchSheet o={o} onClose={onClose} />;
}

const val = (e: Event) => (e.target as HTMLInputElement | HTMLSelectElement).value;
const num = (s: string) => Math.max(0, Math.floor(Number(s) || 0));
const DEFECTS = sortAbc(["Warping", "Layer shift", "Stringing", "Dimension off", "Surface defect", "Broken / weak"]);
const body = "w-full md:w-[min(460px,86vw)] flex flex-col gap-3";

/** Quality check: pass moves the order on; failed pieces go back to be printed again. */
function CheckSheet({ o, onClose }: { o: Order; onClose: () => void }) {
  const own = o.type === "inhouse";
  const [res, setRes] = useState<"pass" | "fail">("pass"), [item, setItem] = useState(o.items[0]?.name ?? ""), [n, setN] = useState("1"), [defect, setDefect] = useState(DEFECTS[0]), [err, setErr] = useState("");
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
    <Sheet open onClose={onClose} title={`${own ? "Mark done" : "Mark ready"} · ${o.no}`} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>{res === "fail" ? "Send back to print" : own ? "Mark done" : "Mark ready"}</Button></>}>
      <div class={body}>
        <Pick title="Quality check" value={res} on={(v) => { setRes(v); setErr(""); }} items={["pass", "fail"] as const} label={(v) => (v === "pass" ? "All good" : "Some failed")} />
        {res === "fail" && <>
          {o.items.length > 1 && <Field label="Item"><select class={inputCls} value={item} onChange={(e) => setItem(val(e))}>{o.items.map((i) => <option key={i.name}>{i.name}</option>)}</select></Field>}
          <div class="grid grid-cols-2 gap-2"><Field label="Failed pieces"><input class={inputCls} type="number" min="1" max={got?.printed} value={n} onInput={(e) => setN(val(e))} /></Field>
            <Field label="What went wrong"><select class={inputCls} value={defect} onChange={(e) => setDefect(val(e))}>{DEFECTS.map((d) => <option key={d}>{d}</option>)}</select></Field></div></>}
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
    if (all) moveWithUndo(next, "archived", (now) => {
      shipmentsSig.value = shipmentsSig.value.filter((x) => x.id !== sid); consSig.value = consSig.value.filter((x) => !used.includes(x.id)); packRecSig.value = packRecSig.value.filter((x) => x.id !== pid);
      if (pm) packSig.value = packSig.value.map((p) => (p.name === pm ? { ...p, qty: p.qty + Math.min(pq, had) } : p));
      return patchOrder(now, { packed: o.packed, tracking: o.tracking });
    }); else toast(`${pcs} sent, order stays open`);
    onClose();
  };
  if (pay) return <RecordSheet order={o} field={pay} onClose={() => setPay("")} onDone={() => setPay("")} />;
  return (
    <Sheet open onClose={onClose} title={`Dispatch · ${o.no}`} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>{all ? "Dispatch" : `Dispatch ${pcs} now`}</Button></>}>
      <div class={body}>
        <ul class="rounded-lg border border-line">{rows.map((r) => <li key={r.i.name} class="flex items-center gap-3 px-3 py-2 border-t border-line first:border-0 text-body">
          <span class="flex-1 min-w-0 font-medium break-words">{r.i.name}</span><input class={`${inputCls} !w-20 text-right`} type="number" min="0" max={r.left} aria-label={`Pieces of ${r.i.name}`} value={qty[r.i.name] ?? String(r.now)} onInput={(e) => setQty({ ...qty, [r.i.name]: val(e) })} /><span class="num t-meta w-12">of {r.left}</span></li>)}</ul>
        <div class="grid grid-cols-2 gap-2">
          <Field label="Sent by"><select class={inputCls} value={courier} onChange={set("courier")}><option>{BY_HAND}</option>{COURIERS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          {!hand && <Field label="Tracking no. (optional)"><input class={inputCls} value={g("trk")} onInput={set("trk")} /></Field>}
          {!hand && <><Field label="Freight paid ₹"><input class={inputCls} type="number" min="0" value={g("freight")} onInput={set("freight")} /></Field><Field label="Charged to client ₹"><input class={inputCls} type="number" min="0" value={g("rec")} onInput={set("rec")} /></Field></>}
          <Field label="Packing used (optional)"><select class={inputCls} value={g("pm")} onChange={set("pm")}><option value="">None</option>{packs.map((p) => <option key={p.id} value={p.name}>{p.name} ({p.qty})</option>)}</select></Field>
          {g("pm") && <Field label="How many"><input class={inputCls} type="number" min="1" value={g("pq", "1")} onInput={set("pq")} /></Field>}
        </div>
        {(!invoiced || !o.paid) && orderTotal(o) > 0 && <div class="rounded-lg bg-amb-bg text-amb px-3 py-2 text-body flex flex-wrap items-center gap-x-4 gap-y-1">
          <span class="flex-1 min-w-[9rem] font-medium">{[!invoiced && "No invoice yet", !o.paid && `Unpaid, ${inr(orderTotal(o))} order`].filter(Boolean).join(" · ")}</span>
          {!invoiced && <button type="button" class="underline font-semibold cursor-pointer !min-h-0" onClick={() => setPay("invoiced")}>Raise invoice</button>}
          {!o.paid && <button type="button" class="underline font-semibold cursor-pointer !min-h-0" onClick={() => setPay("paid")}>Record payment</button>}</div>}
        {err && <p role="alert" class="text-body font-semibold text-red">{err}</p>}
      </div>
    </Sheet>
  );
}
