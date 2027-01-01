/**
 * The client journey in one place: make the quotation, record that it was sent, then the client's answer.
 * Every entry point (the client tab, the order panel, the checklist, the quotation register) uses these same functions,
 * so a quote, the order and the later invoice always agree.
 */
import { signal } from "@preact/signals";
import { addDays, today, uid } from "./store";
import { clientsSig } from "./inventory";
import { navigate } from "../router";
import { advancesOf, invDue, invoicesSig, invTax, moneySig, nextNo, quotesSig, type Quote } from "./ledger";
import { rate } from "./rates";
import { createOrder, log, moveTo, ordersSig, orderTotal, patchOrder, type Order } from "./index";

/** What the Quotation tab opens next: an order id or quote id (its quotation), "copy:" + an order id (a new quote from that order), or "new" (a blank one). Every button elsewhere that is about a quote goes there. */
export const openQuoteSig = signal<string | null>(null);

const r2 = (n: number) => Math.round(n * 100) / 100;
export const isPlaceholderName = (n: string) => !n.trim() || /^new client$/i.test(n.trim());
export const quoteOf = (o: Order) => quotesSig.value.filter((q) => q.orderNo === o.no).sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no))[0];

/** What the client owes for an order, GST included: its invoices once they cover it, the quoted amount until then. */
export function owedOn(o: Order) {
  const q = quoteOf(o), invs = invoicesSig.value.filter((i) => i.orderNo === o.no && i.kind === "invoice" && i.status === "issued"), sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
  const quoted = r2(orderTotal(o) * ((q || invs.length) && !q?.inclGst ? 1 + (q?.gstRate ?? rate("gst")) / 100 : 1)), billed = sum(invs.map((i) => invTax(i).total)), all = invs.length > 0 && billed >= quoted - 1;
  const nos = invs.map((i) => i.no), got = Math.max(sum([...advancesOf(o.no), ...moneySig.value.filter((m) => m.kind === "receipt" && m.amount > 0 && m.ref && nos.includes(m.ref))].map((m) => m.amount)), sum(invs.filter((i) => i.paidOn).map((i) => invTax(i).total)));
  return { total: all ? billed : quoted, got, due: r2(all ? sum(invs.map(invDue)) : Math.max(0, quoted - got)) };
}

/** Lines of the quote from the order. Prices that include GST are split so the quote total equals what the order says. */
export const quoteLines = (o: Order, inclGst: boolean, gst = rate("gst")): Quote["lines"] =>
  o.items.map((i) => ({ desc: [i.name, [i.material, i.colour].filter(Boolean).join(" ")].filter(Boolean).join(" · "), hsn: "491199", qty: i.qty, rate: inclGst ? r2(i.price / (1 + gst / 100)) : i.price }));

/** Press "Create quotation": one open quote per order; an existing open or approved one is reused, never duplicated. */
export function ensureQuote(o: Order): Quote {
  const have = quotesSig.value.find((q) => q.orderNo === o.no && (q.outcome === "open" || q.outcome === "approved" || q.outcome === "unrecorded"));
  if (have) return have;
  const c = clientsSig.value.find((x) => x.name.trim().toLowerCase() === o.customer.trim().toLowerCase());
  const q: Quote = { id: uid(), no: nextNo("quote"), date: today(), customer: o.customer, orderNo: o.no, address: c?.address || undefined, lines: quoteLines(o, true), gstRate: rate("gst"), valid: addDays(today(), rate("quoteValid")), outcome: "open", pay: o.pay, inclGst: true };
  quotesSig.value = [...quotesSig.value, q]; log("Created quotation", `${q.no} · ${o.no}`); return q;
}
/** Go to Sales › Quotation with this quote open. */
export const goQuote = (what: string) => { openQuoteSig.value = what; navigate("/quotation"); };
export const putQuote = (id: string, p: Partial<Quote>) => { quotesSig.value = quotesSig.value.map((x) => (x.id === id ? { ...x, ...p } : x)); };
export const markSent = (q: Quote, via: string) => { putQuote(q.id, { sent: today(), via }); log("Quotation sent", `${q.no} · ${via}`); };

/** Set or change the client's name and contact details on the order and the client list. */
export function saveClient(o: Order, d: { name?: string; phone?: string; email?: string; address?: string }): Order {
  const name = (d.name ?? o.customer).trim() || o.customer, prev = clientsSig.value.find((x) => x.name.trim().toLowerCase() === o.customer.trim().toLowerCase()) ?? clientsSig.value.find((x) => x.name.trim().toLowerCase() === name.toLowerCase());
  const next = { ...(prev ?? { id: uid(), kind: "Individual", phone: "", city: "", gstin: "", medium: o.medium }), name, ...(d.phone !== undefined ? { phone: d.phone.trim() } : {}), ...(d.email !== undefined ? { email: d.email.trim() || undefined } : {}), ...(d.address !== undefined ? { address: d.address.trim() || undefined } : {}) };
  clientsSig.value = prev ? clientsSig.value.map((x) => (x.id === prev.id ? next : x)) : [...clientsSig.value, next];
  const n = name === o.customer ? o : patchOrder(o, { customer: name });
  const q = quoteOf(o); if (q && name !== q.customer) putQuote(q.id, { customer: name });
  return n;
}

/**
 * The client said yes. One function for every path: the quote becomes approved, its prices become the order's prices (so the panel, the quote and the
 * invoice agree), the order is marked approved and moves to Production. No money is booked here.
 */
export function approveOrder(o: Order, d: { note?: string; po?: string; items?: Order["items"] } = {}): Order {
  const q = quoteOf(o);
  let items = d.items ?? o.items;
  if (q && q.outcome !== "lost") {
    putQuote(q.id, { outcome: "approved" });
    if (q.lines.length === items.length) items = items.map((i, k) => ({ ...i, price: q.lines[k].rate, qty: q.lines[k].qty || i.qty })); // the approved quote is the price the client agreed to; images and print details stay on the items
  }
  const n = patchOrder(o, { approved: true, blocked: undefined, items, ...(d.po?.trim() ? { po: d.po.trim() } : {}) });
  log(`Approved${d.note?.trim() ? ` (${d.note.trim()})` : ""}`, o.no);
  return n.stage === "quotation" ? moveTo(n, "production", "client approved") : n;
}

/** The client said no: the quote is marked lost with the reason; the order stays where it is, flagged, until you delete or reopen it. */
export function declineQuote(o: Order, why: string): Order {
  const q = quoteOf(o); if (q) putQuote(q.id, { outcome: "lost", lostWhy: why.trim() || undefined });
  log("Quotation declined", `${o.no}${why.trim() ? ` · ${why.trim()}` : ""}`);
  return patchOrder(o, { blocked: `Quotation declined${why.trim() ? `: ${why.trim()}` : ""}` });
}
/** An order goes back to the quote step: its approval is taken back, so the quote can be edited and sent again. */
export function unapprove(o: Order): Order { const q = quoteOf(o); if (q?.outcome === "approved") putQuote(q.id, { outcome: "open" }); return patchOrder(o, { approved: false }); }
export const reopenQuote = (o: Order): Order => { const q = quoteOf(o); if (q) putQuote(q.id, { outcome: "open", lostWhy: undefined }); return patchOrder(o, { blocked: undefined }); };
export const orderById = (id: string) => ordersSig.value.find((x) => x.id === id);

/* ------------------------------------------------------------------ the Quotation tab: a quote is the start of an order */
export type QuoteDraft = {
  kind: "client" | "bulk" | "b2b"; customer: string; phone: string; email: string; address: string; due: string; valid: string; tech: string; medium: string; pay: "alpha" | "beta"; b2b?: string;
  /** the order's lines: images, material, colour, qty and ex-GST price live here and become the order's lines on approval */ items: Order["items"];
};
export const blankDraft = (): QuoteDraft => ({ kind: "client", customer: "", phone: "", email: "", address: "", due: "", valid: addDays(today(), rate("quoteValid")), tech: "", medium: "Instagram", pay: "alpha",
  items: [{ name: "", material: "PLA", colour: "", qty: 1, price: 0, cost: 0 }] });
export const draftOf = (o: Order, q?: Quote): QuoteDraft => {
  const c = clientsSig.value.find((x) => x.name.trim().toLowerCase() === o.customer.trim().toLowerCase());
  return { kind: o.size === "b2b" ? "b2b" : o.type === "bulk" || o.size === "bulk" ? "bulk" : "client", customer: isPlaceholderName(o.customer) ? "" : o.customer, phone: c?.phone ?? "", email: c?.email ?? "", address: q?.address ?? c?.address ?? "",
    due: o.due, valid: q?.valid ?? addDays(today(), rate("quoteValid")), tech: q?.tech ?? "", medium: o.medium, pay: o.pay ?? "alpha", b2b: o.b2b, items: o.items.map((i) => ({ ...i })) };
};
/** Save the draft: the order and its quote are made (or updated) together, and the quote's lines always mirror the order's items one to one. */
export function saveQuotation(d: QuoteDraft, existing?: Order): { order: Order; quote: Quote } {
  const items = d.items.filter((i) => i.name.trim()).map((i) => ({ ...i, name: i.name.trim() }));
  let o = existing;
  if (!o) {
    o = createOrder({ type: d.kind === "client" ? "client" : "bulk", size: d.kind === "client" ? undefined : d.kind, customer: d.customer.trim() || "New client", item: items[0]?.name ?? "Item", qty: 1, price: 0, medium: d.medium, due: d.due });
  }
  const dueP = d.due ? { due: d.due } : {};
  const kindP = { type: d.kind === "client" ? "client" : "bulk", size: d.kind !== "client" ? d.kind : o.size === "b2b" || o.size === "bulk" ? "small" : o.size, b2b: d.kind === "b2b" ? d.b2b : undefined, medium: d.medium, pay: d.pay } as Partial<Order>;
  o = patchOrder(o, { customer: d.customer.trim() || o.customer, ...dueP, ...kindP, items: items.length ? items : o.items });
  o = saveClient(o, { name: d.customer, phone: d.phone, email: d.email, address: d.address });
  let q = quoteOf(o);
  const lines = quoteLines(o, false);
  if (!q) { q = ensureQuote(o); }
  const changed = !!q.sent && JSON.stringify(q.lines) !== JSON.stringify(lines); // the client holds an older version: it has to be sent again
  putQuote(q.id, { lines, ...(changed ? { sent: undefined, via: undefined } : {}), inclGst: false, valid: d.valid, address: d.address.trim() || undefined, tech: d.tech.trim() || undefined, customer: o.customer });
  log(existing ? "Edited quotation" : "Created quotation", `${q.no} · ${o.no}`);
  return { order: o, quote: quotesSig.value.find((x) => x.id === q!.id)! };
}
/** Duplicate a quote as a fresh open order + quote (never touches the original). */
export const duplicateDraft = (o: Order, q?: Quote): QuoteDraft => ({ ...draftOf(o, q), due: "", items: o.items.map((i) => ({ ...i, printed: undefined, failed: undefined })), valid: addDays(today(), rate("quoteValid")) });
/** A quote whose order is gone starts a new quotation with the same client and lines. */
export const draftFromQuote = (q: Quote): QuoteDraft => { const c = clientsSig.value.find((x) => x.name.trim().toLowerCase() === q.customer.trim().toLowerCase());
  return { ...blankDraft(), customer: q.customer, phone: c?.phone ?? "", email: c?.email ?? "", address: q.address ?? c?.address ?? "", tech: q.tech ?? "", items: q.lines.map((l) => ({ name: l.desc, material: "PLA", colour: "", qty: l.qty, price: q.inclGst ? Math.round((l.rate / (1 + q.gstRate / 100)) * 100) / 100 : l.rate, cost: 0 })) }; };
/** The order's lines were edited while its quote is still open: the quote follows, or approving it would bring the old lines back. */
export function followOrder(o: Order) {
  const q = quoteOf(o); if (!q || q.outcome !== "open") return;
  const lines = quoteLines(o, !!q.inclGst, q.gstRate); if (JSON.stringify(lines) === JSON.stringify(q.lines) && q.customer === o.customer) return;
  putQuote(q.id, { lines, customer: o.customer, ...(q.sent ? { sent: undefined, via: undefined } : {}) });
}
