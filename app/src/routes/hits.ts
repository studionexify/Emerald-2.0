import { sortAbc } from "../mock/types";
import { billsSig, clientsSig, expensesSig, invoicesSig, itemsSig, openOrderSig, openRecSig, packSig, quotesSig, segmentOf, SEGMENT_LABEL, spoolsSig, vOrders } from "../data";
import { openQuoteSig } from "../data/quoting";
import { stepLabel } from "../data/steps";
import { OTHERS_TABS, MAUNY_TABS, NAV, SALES_TABS, SETTINGS_TABS, WORKSHOP_TABS, YOURS } from "../nav";

/** One search result. `on` runs just before the link is followed (an order opens itself on its page). */
export type Hit = { k: string; t: string; d: string; href: string; icon: string; on?: () => void };
const group = (tabs: { href: string; label: string }[], d: string): Hit[] => tabs.map((p) => ({ k: p.href, t: p.label, d, href: p.href, icon: "arrow" }));
const PAGES: Hit[] = [...new Map([...[...NAV, ...YOURS, { href: "/alerts", label: "Attention", icon: "bell" }].map((n) => ({ k: n.href, t: n.label, d: "", href: n.href, icon: n.icon })), ...group(SALES_TABS, "Sales"), ...group(MAUNY_TABS, "Mauny"), ...group(WORKSHOP_TABS, "Store"), ...group(OTHERS_TABS.slice(1), "Nexcal"), ...group(SETTINGS_TABS, "Settings")].reverse().map((p) => [p.href, p])).values()].reverse();

/** Everything that matches the typed words, grouped. Used by the ⌘K palette and the Search page. */
export function searchGroups(typed: string): [string, Hit[]][] {
  const q = typed.trim().toLowerCase(); if (!q) return [];
  const hit = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(q));
  const spools = new Map<string, Hit & { n: number; g: number }>();
  for (const x of spoolsSig.value) if (x.active !== false && hit(x.material, x.colour, x.brand, x.spoolNo, `${x.material} ${x.colour}`)) {
    const k = `${x.material}|${x.colour}|${x.brand}`, r = spools.get(k) ?? { k, t: `${x.material} ${x.colour} · ${x.brand}`, d: "", href: "/workshop", icon: "spool", n: 0, g: 0 };
    r.n++; r.g += x.grams; r.d = `${r.n} spool${r.n === 1 ? "" : "s"} · ${(r.g / 1000).toFixed(1)} kg`; spools.set(k, r);
  }
  const groups: [string, Hit[]][] = [
    ["Orders", vOrders().filter((o) => hit(o.no, o.customer, ...o.items.map((i) => i.name))).map((o) => ({ k: o.id, t: `${o.customer || SEGMENT_LABEL[segmentOf(o)]} · ${o.items[0]?.name ?? ""}`, d: `${o.no} · ${stepLabel(o)}`, href: "/work", icon: "work", on: () => { openOrderSig.value = o.no; } }))],
    ["Pages", PAGES.filter((p) => hit(p.t))],
    ["Clients", sortAbc([...new Set(vOrders().map((o) => o.customer).concat(clientsSig.value.map((c) => c.name)))].filter((c) => hit(c))).map((c) => ({ k: c, t: c, d: "", href: "/work/clients", icon: "user", on: () => { openRecSig.value = c; } }))],
    ["Invoices", invoicesSig.value.filter((i) => hit(i.no, i.customer, i.orderNo)).map((i) => ({ k: i.id, t: `${i.no} · ${i.customer}`, d: i.kind, href: "/work/invoice", icon: "receipt", on: () => { openRecSig.value = i.id; } }))],
    ["Quotations", quotesSig.value.filter((x) => hit(x.no, x.customer)).map((x) => ({ k: x.id, t: `${x.no} · ${x.customer}`, d: x.outcome, href: "/quotation", icon: "doc", on: () => { openQuoteSig.value = x.id; } }))],
    ["Filament", [...spools.values()]],
    ["Store items", [...packSig.value, ...itemsSig.value].filter((x) => hit(x.name, x.vendor)).map((x) => ({ k: x.id, t: x.name, d: `${x.qty} ${x.unit}`, href: x.cat ? "/workshop/parts" : "/workshop/packing", icon: "box" }))],
    ["Bills and expenses", [...billsSig.value.filter((b) => hit(b.vendor, b.no)).map((b) => ({ k: b.id, t: `${b.vendor} ${b.no}`, d: "Bill", href: "/mauny/purchases", icon: "money" })), ...expensesSig.value.filter((e) => hit(e.vendor, e.head)).map((e) => ({ k: e.id, t: `${e.vendor} · ${e.head}`, d: "Expense", href: "/mauny/finance", icon: "wallet" }))]],
  ];
  return groups.filter(([, l]) => l.length);
}
export const pages = PAGES;
