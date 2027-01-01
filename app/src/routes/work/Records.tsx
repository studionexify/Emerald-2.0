import { FitA4 } from "./pdf";
import {vOrders, vQuotes} from "../../data";
import { useEffect, useState } from "preact/hooks";
import { Pick, Button, Card, DetailHead, Empty, inputCls } from "../../ui";
import { Table } from "../../ui/table";
import {inr, invoicesSig, invTax, shipmentsSig, shortDate, uid } from "../../data";
import { PaneSection, useRecord, type FDef } from "../../ui/record";
import {clientsSig, type Client} from "../../data";
import { DocSheet, fromInvoice, fromQuote, type DocData } from "./Doc";
import { WorkShell } from "./shared";
import { OTHERS_TABS, SALES_TABS } from "../../nav";
import { openRecSig, orderValue, RETURNED } from "../../data";

/* ======================================================= Documents */
export function Documents() {
  const [sel, setSel] = useState<DocData | null>(null);
  const [kind, setKind] = useState("all");
  const docs = [
    ...vQuotes().map((q) => ({ id: q.id, kind: "Quotation", no: q.no, party: q.customer, date: q.date, d: () => fromQuote(q) })),
    ...invoicesSig.value.map((i) => ({ id: i.id, kind: i.kind === "credit" ? "Credit note" : "Tax invoice", no: i.no, party: i.customer, date: i.date, d: () => fromInvoice(i) })),
    ...shipmentsSig.value.filter((s) => s.courier !== RETURNED).map((s) => ({ id: s.id, kind: "Delivery challan", no: `DC-${s.id.slice(0, 4).toUpperCase()}`, party: vOrders().find((o) => o.no === s.orderNo)?.customer ?? s.orderNo, date: s.date,
      d: (): DocData => ({ kind: "challan", title: "Delivery challan", no: `DC-${s.id.slice(0, 4).toUpperCase()}`, date: s.date, party: vOrders().find((o) => o.no === s.orderNo)?.customer ?? "", lines: s.lines.map((l) => ({ desc: l.name, hsn: "491199", qty: l.qty, rate: 0 })), gstRate: 0, interstate: false, extra: [["Order", s.orderNo], ["Courier", `${s.courier} ${s.tracking}`]], note: "Not a tax invoice — goods sent for delivery." }) })),
  ].filter((d) => kind === "all" || d.kind === kind).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <WorkShell tabs={OTHERS_TABS} title="Documents" sub="The generator — every quotation, invoice, credit note and challan, printable"
      toolbar={<div class="flex flex-wrap gap-2"><Pick value={kind} on={setKind} items={["all", "Quotation", "Tax invoice", "Credit note", "Delivery challan"]} label={(k) => k === "all" ? "All" : k} /></div>}
      detail={sel && <div><DetailHead title={`${sel.title} · ${sel.no}`} onClose={() => setSel(null)} /><FitA4><div class="print-area"><DocSheet d={sel} /></div></FitA4><div class="win-foot"><Button onClick={() => window.print()}>Print / save PDF</Button></div></div>}>
      <Card class="tbl">
        {docs.length ? <Table rows={docs} rowKey={(d) => d.id} onRow={(d) => setSel(d.d())} cols={[
          { key: "n", label: "Number", render: (d) => <b>{d.no}</b> }, { key: "k", label: "Kind", render: (d) => d.kind },
          { key: "p", label: "Party", render: (d) => d.party }, { key: "d", label: "Date", render: (d) => shortDate(d.date) },
        ]} /> : <Empty title="No documents" />}
      </Card>
    </WorkShell>
  );
}

/* ======================================================= Clients (records + figures derived from orders) */
const cFields: FDef<Client>[] = [
  { k: "name", label: "Name", wide: true }, { k: "kind", label: "Kind", type: "select", options: ["Individual", "Business", "Reseller"] },
  { k: "medium", label: "Came via", type: "select", options: ["Instagram", "WhatsApp", "Website", "Referral", "Phone", "Email", "Walk-in", "Shopify"] },
  { k: "phone", label: "Phone" }, { k: "email", label: "Email" }, { k: "city", label: "City" }, { k: "gstin", label: "GSTIN" },
  { k: "address", label: "Billing address", type: "textarea" }, { k: "notes", label: "Notes", type: "textarea" },
];
export function Clients() {
  const [q, setQ] = useState("");
  const known = new Set(clientsSig.value.map((c) => c.name));
  const extra: Client[] = [...new Set(vOrders().filter((o) => o.type !== "inhouse" && !known.has(o.customer)).map((o) => o.customer))].map((n) => ({ id: `o:${n}`, name: n, kind: "Individual", phone: "", city: "", gstin: "", medium: vOrders().find((o) => o.customer === n)?.medium ?? "", active: true }));
  const stats = (n: string) => { const os = vOrders().filter((o) => o.customer === n); const inv = invoicesSig.value.filter((i) => i.customer === n && i.status === "issued");
    return { os, orders: os.length, value: os.reduce((s, o) => s + orderValue(o), 0), owed: inv.filter((i) => !i.paidOn && i.kind === "invoice").reduce((s, i) => s + invTax(i).total, 0), inv }; };
  const r = useRecord<Client>({ sig: clientsSig, kind: "Client", title: (c) => c.name, fields: cFields, logKind: "order",
    blank: () => ({ id: uid(), name: "", kind: "Individual", phone: "", email: "", city: "", gstin: "", medium: "Instagram", address: "", notes: "", active: true }),
    facts: (c) => { const x = stats(c.name); return [["Orders", x.orders], ["Lifetime value", inr(x.value)], ["Owes", x.owed ? inr(x.owed) : "Nothing"], ["Invoices", x.inv.length]]; },
    extra: (c) => { const x = stats(c.name); return <PaneSection title="Orders">{x.os.length ? x.os.map((o) => <div key={o.id} class="flex justify-between gap-2 text-body py-1 border-t border-line first:border-0"><span class="min-w-0"><b>{o.no}</b> · {o.items.map((i) => i.name).join(", ")}</span><span class="text-c3 whitespace-nowrap">{o.stage}</span></div>) : <p class="text-body text-c3">No orders yet.</p>}</PaneSection>; } });
  const open = (c: Client) => { if (c.id.startsWith("o:")) { const n = { ...c, id: uid() }; clientsSig.value = [n, ...clientsSig.value]; r.open(n); } else r.open(c); };
  const want = openRecSig.value; // an order's "Edit client", or a search result
  useEffect(() => { if (!want) return; openRecSig.value = null; const c = [...clientsSig.value, ...extra].find((x) => x.name.trim().toLowerCase() === want.trim().toLowerCase()); if (c) open(c); }, [want]);
  const rows = [...clientsSig.value.filter((c) => c.active !== false), ...extra].filter((c) => !q || `${c.name} ${c.city} ${c.phone} ${c.gstin}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <WorkShell tabs={SALES_TABS} title="Clients" sub="Every customer — contact, GSTIN, orders, value and what they owe" detail={r.detail} actions={<Button icon="plus" onClick={() => r.add()}>Add client</Button>}
      toolbar={<input class={`${inputCls} md:!w-72`} placeholder="Search name, city, phone, GSTIN" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Search clients" />}>
      <Card class="tbl">
        <Table rows={rows} rowKey={(c) => c.id} onRow={open} cols={[
          { key: "n", label: "Client", render: (c) => c.name },
          { key: "k", label: "Kind", render: (c) => c.kind },
          { key: "p", label: "Phone", render: (c) => c.phone || "—" },
          { key: "c", label: "City", render: (c) => c.city || "—", hideTablet: true },
          { key: "g", label: "GSTIN", render: (c) => c.gstin || "—", hideTablet: true },
          { key: "m", label: "Came via", render: (c) => c.medium || "—" },
          { key: "o", label: "Orders", align: "right", render: (c) => stats(c.name).orders },
          { key: "v", label: "Lifetime", align: "right", render: (c) => inr(stats(c.name).value) },
          { key: "w", label: "Owes", align: "right", render: (c) => { const o = stats(c.name).owed; return o ? inr(o) : "—"; } },
        ]} />
      </Card>
    </WorkShell>
  );
}
