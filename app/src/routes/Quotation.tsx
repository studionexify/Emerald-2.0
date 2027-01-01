/** Quotation: every quote, from the first draft to the client's answer. A quote is the start of an order, and approving it sends that order to Production. */
import { SALES_TABS } from "../nav";
import { useEffect, useState } from "preact/hooks";
import { Button, Card, Icon, Pick, Sheet, Status, askText, toast } from "../ui";
import { WorkShell } from "./work/shared";
import { Table } from "../ui/table";
import { Menu } from "../ui/disclose";
import { lazy, navigate } from "../router";
import { inr, log, openOrderSig, ordersSig, quotesSig, shortDate, today, type Order, type Quote } from "../data";
import { segmentOf, SEGMENT_LABEL } from "../data/inventory";
import { declineQuote, draftFromQuote, duplicateDraft, openQuoteSig, putQuote, quoteOf, reopenQuote, type QuoteDraft } from "../data/quoting";
import { pdfName, quoteBlob, saveBlob } from "./quotation/pdf-lazy";

const QuoteWindow = lazy<{ order?: Order; quote?: Quote; seed?: QuoteDraft; onClose: () => void; onSaved: (o: Order, q: Quote, isNew: boolean) => void }>(() => import("./quotation/QuoteWindow").then((m) => m.QuoteWindow));
const QuoteFlow = lazy<{ order: Order; onClose: () => void; start?: "send" | "approve" }>(() => import("./work/ClientFlow").then((m) => m.QuoteFlow));

/** The quotation exactly as the client gets it: the real PDF, both pages side by side, each fitted to the window so nothing scrolls. */
function PdfView({ q }: { q: Quote }) {
  const [url, setUrl] = useState(""), [err, setErr] = useState("");
  useEffect(() => { let u = ""; let live = true; quoteBlob(q).then((b) => { if (live) { u = URL.createObjectURL(b); setUrl(u); } }, (e) => setErr((e as Error).message)); return () => { live = false; if (u) URL.revokeObjectURL(u); }; }, [q.id, JSON.stringify(q.lines), q.valid, q.address, q.tech, q.customer]);
  if (err) return <p class="p-4 text-body text-red">Could not show the PDF: {err}</p>;
  if (!url) return <p class="p-4 t-meta">Making the PDF…</p>;
  return <div class="h-full w-full flex gap-3 p-3 bg-c1 max-md:flex-col max-md:overflow-y-auto">{[1, 2].map((n) => <iframe key={n} src={`${url}#page=${n}&view=Fit&toolbar=0&navpanes=0&scrollbar=0`} title={`Quotation ${q.no} page ${n}`} class="flex-1 min-w-0 max-md:min-h-[90dvh] h-full border-0 rounded-lg bg-c0" />)}</div>;
}
const val = (q: Quote) => q.lines.reduce((s, l) => s + l.qty * l.rate, 0) * (1 + q.gstRate / 100);
const tone = (q: Quote) => (q.outcome === "approved" ? "done" : q.outcome === "lost" ? "blocked" : q.sent ? "active" : "waiting") as "done";
const label = (q: Quote) => (q.outcome === "open" && q.valid < today() ? "Expired" : q.outcome === "approved" ? "Approved" : q.outcome === "lost" ? "Rejected" : q.outcome === "unrecorded" ? "Unrecorded" : q.sent ? `Sent · ${shortDate(q.sent)}` : "Draft");
const FILTERS = ["all", "open", "approved", "lost", "unrecorded"];

export function Quotation() {
  const [f, setF] = useState("all"), [qs, setQs] = useState("");
  const [win, setWin] = useState<null | { order?: Order; quote?: Quote; seed?: QuoteDraft }>(null);
  const [view, setView] = useState<Quote | null>(null), [flow, setFlow] = useState<null | { order: Order; start?: "send" | "approve" }>(null);
  const [msg, setMsg] = useState("");
  /* Another page sent the person here for one quote: "new", a copy of an order, an order, or a quote. */
  const want = openQuoteSig.value;
  useEffect(() => {
    if (!want) return; openQuoteSig.value = null; setView(null); setFlow(null); setWin(null);
    if (want === "new") return setWin({});
    if (want.startsWith("copy:")) { const o = ordersSig.value.find((x) => x.id === want.slice(5)); if (o) setWin({ seed: duplicateDraft(o, quoteOf(o)) }); return; }
    const q = quotesSig.value.find((x) => x.id === want), o = ordersSig.value.find((x) => x.id === want) ?? (q && orderOf(q));
    if (o && (q ?? quoteOf(o))?.outcome !== "approved") setFlow({ order: o }); else if (q) setView(q);
  }, [want]);
  const orderOf = (q: Quote) => ordersSig.value.find((o) => o.no === q.orderNo);
  const all = quotesSig.value;
  const rows = [...all].filter((q) => f === "all" || q.outcome === f)
    .filter((q) => !qs.trim() || `${q.no} ${q.customer} ${q.orderNo ?? ""}`.toLowerCase().includes(qs.trim().toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no));
  const cnt = (s: string) => all.filter((q) => q.outcome === s).length;
  const typeOf = (q: Quote) => { const o = orderOf(q); return o ? (o.size === "b2b" ? "B2B" : SEGMENT_LABEL[segmentOf(o)] === "Bulk & B2B" ? "Bulk" : SEGMENT_LABEL[segmentOf(o)]) : "—"; };

  const download = async (q: Quote) => { setMsg(`Making the PDF for ${q.no}…`); try { saveBlob(await quoteBlob(q), pdfName(q, q.customer)); setMsg(`${q.no} saved to your downloads.`); } catch (e) { setMsg(`Could not make the PDF: ${(e as Error).message}`); } };
  const reject = async (q: Quote) => {
    const why = await askText(`Why was ${q.no} rejected? (optional)`, { ok: "Mark rejected" }); if (why === null) return;
    const o = orderOf(q); if (o) declineQuote(o, why); else { putQuote(q.id, { outcome: "lost", lostWhy: why.trim() || undefined }); log("Quotation declined", q.no); }
  };
  const reopen = (q: Quote) => { const o = orderOf(q); if (o) reopenQuote(o); else putQuote(q.id, { outcome: "open", lostWhy: undefined }); };
  const goOrder = (q: Quote) => { const o = orderOf(q); if (!o) return; openOrderSig.value = o.no; navigate("/work"); };
  const copy = (q: Quote) => { const o = orderOf(q); setWin({ seed: o ? duplicateDraft(o, q) : draftFromQuote(q) }); };
  /* A new quote goes straight on to sending it; an edited one returns to its next step too. */
  const saved = (o: Order, q: Quote, isNew: boolean) => { setWin(null); toast(`${q.no} saved`); if (isNew || !q.sent) setFlow({ order: o, start: "send" }); };

  const primary = (q: Quote) => {
    const o = orderOf(q);
    if (q.outcome === "approved") return o ? <Button variant="outline" onClick={() => goOrder(q)}>Open order</Button> : <Button variant="outline" onClick={() => copy(q)}>Use again</Button>;
    if (!o) return <Button variant="outline" onClick={() => copy(q)}>Use again</Button>; // its order is in the Bin or gone
    if (q.outcome === "lost") return <Button variant="outline" onClick={() => reopen(q)}>Reopen</Button>;
    return <Button onClick={() => setFlow({ order: o, start: q.sent ? "approve" : "send" })}>{q.sent ? "Record answer" : "Send"}</Button>;
  };
  const menu = (q: Quote) => { const o = orderOf(q); return <Menu label={`Actions for ${q.no}`} items={[
    { label: "View", on: () => setView(q) },
    { label: "Download PDF", on: () => download(q) },
    { label: "Edit", on: () => o && setWin({ order: o, quote: q }), hidden: !o || q.outcome === "approved" },
    { label: "Send again", on: () => o && setFlow({ order: o, start: "send" }), hidden: !o || !q.sent || q.outcome !== "open" },
    { label: "Client approved", on: () => o && setFlow({ order: o, start: "approve" }), hidden: !o || !!q.sent || q.outcome !== "open" },
    { label: "Reject", on: () => reject(q), hidden: q.outcome === "approved" || q.outcome === "lost", danger: true },
    { label: "Open order", on: () => goOrder(q), hidden: !o || q.outcome === "approved" },
    { label: "Duplicate", on: () => copy(q) },
  ]} />; };

  return (
    <WorkShell title="Quotation" tabs={SALES_TABS} sub="Every quote and its answer. Approving one sends its order to Production."
      actions={<Button icon="plus" onClick={() => setWin({})}>New quotation</Button>}
      toolbar={<div class="flex flex-wrap items-center gap-2">
        <Pick value={f} on={setF} items={FILTERS} label={(s) => (s === "all" ? "All" : s === "lost" ? "Rejected" : s[0].toUpperCase() + s.slice(1))} />
        <input type="search" value={qs} onInput={(e) => setQs((e.target as HTMLInputElement).value)} placeholder="Search quote, client or order" aria-label="Search quotations" class="h-9 px-3 rounded-lg border border-line bg-c0 text-body w-full md:w-64" />
      </div>}>
      {win && <QuoteWindow {...win} onClose={() => setWin(null)} onSaved={saved} />}
      {flow && <QuoteFlow order={flow.order} start={flow.start} onClose={() => setFlow(null)} />}
      {view && <Sheet flush onClose={() => setView(null)} title={`${view.no} · ${view.customer}`}
        footer={<><Button variant="outline" onClick={() => setView(null)}>Close</Button><Button icon="in" onClick={() => download(view)}>Download PDF</Button></>}>
        <div class="h-full min-h-0"><PdfView q={quotesSig.value.find((x) => x.id === view.id) ?? view} /></div>
      </Sheet>}
      <div class="strip grid grid-cols-2 md:grid-cols-4">
        {([["Open", cnt("open")], ["Approved", cnt("approved")], ["Rejected", cnt("lost")], ["Open value", inr(all.filter((q) => q.outcome === "open").reduce((s, q) => s + val(q), 0))]] as const).map(([l, v]) =>
          <div key={l} class="px-4 py-3"><div class="t-meta">{l}</div><div class="num text-fig font-semibold">{v}</div></div>)}
      </div>
      {msg && <p class="text-body mb-2" role="status">{msg}</p>}
      <Card class="tbl">
        {rows.length ? <Table rows={rows} rowKey={(q) => q.id} onRow={(q) => { const o = orderOf(q); if (o && q.outcome !== "approved") setFlow({ order: o }); else setView(q); }} act={(q) => <>{primary(q)}{menu(q)}</>} cols={[
          { key: "n", label: "Quote", render: (q) => <b class="whitespace-nowrap">{q.no}</b> },
          { key: "t", label: "Type", hideTablet: true, render: (q) => typeOf(q) },
          { key: "c", label: "Client", render: (q) => <span class="font-medium">{q.customer || "—"}</span> },
          { key: "o", label: "Order", hideTablet: true, render: (q) => q.orderNo ?? "—" },
          { key: "i", label: "Items", level: 2, render: (q) => String(q.lines.length) },
          { key: "d", label: "Date", render: (q) => shortDate(q.date) },
          { key: "v", label: "Valid till", render: (q) => <span class={`whitespace-nowrap ${q.outcome === "open" && q.valid < today() ? "text-red font-semibold" : ""}`}>{shortDate(q.valid)}</span> },
          { key: "s", label: "Status", card: "status", render: (q) => <Status tone={tone(q)}>{label(q)}</Status> },
          { key: "a", label: "Value", align: "right", render: (q) => inr(val(q)) },
        ]} /> : <p class="p-4 text-body text-c3 flex items-center gap-2"><Icon name="doc" size={16} />{all.length ? "No quotations match." : "No quotations yet. Press New quotation to make the first one."}</p>}
      </Card>
    </WorkShell>
  );
}
