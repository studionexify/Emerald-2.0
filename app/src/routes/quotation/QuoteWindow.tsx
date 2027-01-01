/**
 * Create / edit a quotation. A quote is the start of an order: saving makes (or updates) the order and its quote together.
 * Left: client and items (each with its product image; click or hover + Ctrl+V). Right: Nexcal, to price the item you pick.
 * Images and print details stay on the order's lines (internal): they are not printed on the client's PDF, and they carry over when the quote is approved.
 */
import { useMemo, useRef, useState } from "preact/hooks";
import { Button, Field, Icon, inputCls, Sheet } from "../../ui";
import { lazy } from "../../router";
import { B2B_TYPES, clientsSig, inr, ordersSig, shrinkImage, spoolsSig, storeMedia, type Order, type Quote } from "../../data";
import { b2bFor } from "../../data/inventory";
import { recall } from "../../data/memory";
import { canSwitchMode, PAY_LABEL } from "../../data/mode";
import { rate } from "../../data/rates";
import { sortAbc } from "../../mock/types";
import { blankDraft, draftOf, saveQuotation, type QuoteDraft } from "../../data/quoting";
import type { Use, WorkbenchProps } from "../nexcal/Workbench";
import { quotePdf } from "./pdf-lazy";

const Workbench = lazy<WorkbenchProps>(() => import("../nexcal/Workbench").then((m) => m.Workbench));
const r2 = (n: number) => Math.round(n * 100) / 100;
const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`);
type Item = Order["items"][number];
/** How this customer usually comes and orders: filled from their last order. */
function customerMemory(name: string): Partial<QuoteDraft> {
  const o = recall(ordersSig.value.filter((x) => x.type !== "inhouse"), { customer: name }), known = b2bFor(name);
  return { ...(o ? { medium: o.medium, pay: o.pay ?? "alpha", kind: o.size === "b2b" ? "b2b" : o.type === "bulk" ? "bulk" : "client", b2b: o.b2b } : {}), ...(known ? { kind: "b2b", b2b: known.b2b } : {}) };
}

/** The product image spot. Click to pick, drop a file, or hover and press Ctrl+V (works even while a text box has the focus: see ui/paste.ts). */
function ImageSlot({ item, label, onPut }: { item: Item; label: string; onPut: (p: Partial<Item>) => void }) {
  const [drag, setDrag] = useState(false);
  const take = async (f?: File | null) => {
    if (!f || !f.type.startsWith("image/")) return;
    const [full, thumb] = await Promise.all([shrinkImage(f, 1920, 0.72), shrinkImage(f, 160, 0.6)]);
    onPut({ img: storeMedia(full, label), thumb });
  };
  const src = item.thumb || item.img;
  return (
    <div class="shrink-0 w-[88px]">
      <label tabIndex={0} title="Click to choose a picture, drop one here, or hover and press Ctrl+V to paste"
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer?.files?.[0]); }}
        class={`block w-[88px] h-[88px] rounded-xl border border-dashed overflow-hidden cursor-pointer relative ${drag ? "border-acc bg-acc-bg" : "border-c3/60 bg-c1/60"}`}>
        {src ? <img src={src} alt={label} class="w-full h-full object-cover" />
          : <span class="absolute inset-0 grid place-items-center text-center text-meta leading-tight text-c3 px-1.5"><span><Icon name="image" size={18} /><br />Add picture<br />or paste</span></span>}
        <input type="file" accept="image/*" class="sr-only" onChange={(e) => { take((e.target as HTMLInputElement).files?.[0]); (e.target as HTMLInputElement).value = ""; }} />
      </label>
      {src && <button type="button" class="mt-1 text-meta underline text-c3 cursor-pointer !min-h-0" onClick={() => onPut({ img: undefined, thumb: undefined })}>Remove picture</button>}
    </div>
  );
}

export function QuoteWindow({ order, quote, seed, onClose, onSaved }: { order?: Order; quote?: Quote; seed?: QuoteDraft; onClose: () => void; onSaved: (o: Order, q: Quote, /** a new quote: the next step is sending it */ isNew: boolean) => void }) {
  const [d, setD] = useState<QuoteDraft>(() => (order && quote ? draftOf(order, quote) : seed ?? blankDraft()));
  const [cur, setCur] = useState(0);                       // the item Nexcal is pricing
  const [feed, setFeed] = useState<{ n: number; files: File[] } | undefined>();
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const fileIn = useRef<HTMLInputElement>(null);
  const gst = quote?.gstRate ?? rate("gst");
  const put = (p: Partial<QuoteDraft>) => setD((x) => ({ ...x, ...p }));
  const putItem = (k: number, p: Partial<Item>) => setD((x) => ({ ...x, items: x.items.map((i, j) => (j === k ? { ...i, ...p } : i)) }));
  const sub = d.items.reduce((s, i) => s + i.qty * i.price, 0), tax = r2(sub * gst / 100), total = r2(sub + tax);
  const mats = useMemo(() => [...new Set(["PLA", "PETG", "ABS", "ASA", "TPU", ...spoolsSig.value.filter((s) => s.active !== false).map((s) => s.material)])].sort(), [spoolsSig.value]);
  const cols = useMemo(() => [...new Set(spoolsSig.value.filter((s) => s.active !== false).map((s) => s.colour))].sort(), [spoolsSig.value]);
  const named = d.items.filter((i) => i.name.trim()), ok = !!d.customer.trim() && named.length > 0 && named.every((i) => i.qty > 0);
  const target = d.items[cur] ?? d.items[0];

  const use = (u: Use) => {
    if (!target) return;
    if (u.kind === "price") { putItem(cur, { price: r2(u.price / (1 + gst / 100)) }); setMsg(`Price set on “${target.name || `item ${cur + 1}`}”: ${inr(u.price)} incl. GST is ${inr(r2(u.price / (1 + gst / 100)))} before GST.`); }
    else { putItem(cur, { roughG: u.grams, roughMin: u.minutes, heightMm: u.sizeMm }); setMsg(`Weight and print time saved on “${target.name || `item ${cur + 1}`}” (internal only).`); }
  };
  const addItem = () => { setD((x) => { const last = x.items[x.items.length - 1]; return { ...x, items: [...x.items, { name: "", material: last?.material || "PLA", colour: last?.colour || "", qty: 1, price: 0, cost: 0 }] }; }); setCur(d.items.length); };
  const dropItem = (k: number) => { setD((x) => ({ ...x, items: x.items.length > 1 ? x.items.filter((_, j) => j !== k) : x.items })); setCur((c) => Math.max(0, Math.min(c, d.items.length - 2))); };

  const save = () => { const r = saveQuotation(d, order); onSaved(r.order, r.quote, !order); return r; };
  const saveAndPdf = async () => {
    setBusy(true); setMsg("");
    try { const r = save(); await quotePdf(r.quote, r.order.customer); } catch (e) { setMsg(`Could not make the PDF: ${(e as Error).message}`); }
    setBusy(false);
  };
  const t = "grid grid-cols-1 min-[340px]:grid-cols-2 gap-2.5";

  return (
    <Sheet flush guard onClose={onClose} title={<span>{order && quote ? `Edit quotation · ${quote.no}` : "New quotation"}</span>}
      footer={<>
        <p class="text-body font-medium min-w-0 mr-auto max-md:!basis-full break-words" role="status">{msg || `Total ${inr(total)} incl. ${gst}% GST`}</p>
        <Button variant="outline" class="max-[339px]:hidden" onClick={onClose}>Cancel</Button>
        <Button variant="outline" disabled={!ok || busy} onClick={saveAndPdf}>{busy ? "Making PDF…" : "Save & download PDF"}</Button>
        <Button icon="check" disabled={!ok} onClick={save}>{order ? "Save changes" : "Create quotation"}</Button>
      </>}>
      <div class="h-full min-h-0 xl:grid xl:grid-cols-[minmax(420px,1fr)_minmax(0,1fr)]">
        <div class="h-full min-h-0 overflow-y-auto overscroll-contain p-4 grid gap-4 content-start xl:border-r xl:border-line">
          <section class="grid gap-2.5">
            <h3 class="text-body font-semibold">Quotation for</h3>
            <div class="flex gap-1.5 flex-wrap" role="group" aria-label="Type">
              {([["client", "Client"], ["bulk", "Bulk"], ["b2b", "B2B"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={d.kind === k} onClick={() => put({ kind: k, b2b: k === "b2b" ? d.b2b ?? B2B_TYPES[0] : undefined })}
                class={`h-8 !min-h-0 px-3.5 rounded-full text-body font-semibold cursor-pointer ${d.kind === k ? "bg-acc text-on-acc" : "bg-c1"}`}>{l}</button>)}
            </div>
            <Field label="Client name"><input class={inputCls} list="qw-clients" value={d.customer} placeholder="Client or company" onInput={(e) => {
              const v = (e.target as HTMLInputElement).value, c = clientsSig.value.find((x) => x.name.trim().toLowerCase() === v.trim().toLowerCase());
              put({ customer: v, ...(c ? { phone: d.phone || c.phone || "", email: d.email || c.email || "", address: d.address || c.address || "" } : {}), ...(order ? {} : customerMemory(v)) });
            }} /></Field>
            <datalist id="qw-clients">{[...new Set([...clientsSig.value.map((c) => c.name), ...ordersSig.value.filter((o) => o.type !== "inhouse").map((o) => o.customer)])].sort((a, b) => a.localeCompare(b)).map((n) => <option key={n} value={n} />)}</datalist>
            <div class={t}>
              <Field label="Phone"><input class={inputCls} inputMode="tel" value={d.phone} onInput={(e) => put({ phone: (e.target as HTMLInputElement).value })} /></Field>
              <Field label="Email"><input class={inputCls} type="email" value={d.email} onInput={(e) => put({ email: (e.target as HTMLInputElement).value })} /></Field>
            </div>
            <Field label="Address on the quotation (optional)"><textarea class="w-full rounded-xl border border-line bg-c0 px-3 py-2 text-body outline-none focus:border-acc" rows={2} value={d.address} onInput={(e) => put({ address: (e.target as HTMLTextAreaElement).value })} /></Field>
            <div class={t}>
              <Field label="Needed by (optional)"><input class={inputCls} type="date" value={d.due} onInput={(e) => put({ due: (e.target as HTMLInputElement).value })} /></Field>
              <Field label="Valid until"><input class={inputCls} type="date" value={d.valid} onInput={(e) => put({ valid: (e.target as HTMLInputElement).value })} /></Field>
              <Field label="Came via"><select class={inputCls} value={d.medium} onChange={(e) => put({ medium: (e.target as HTMLSelectElement).value })}>{sortAbc([...new Set([d.medium, "Instagram", "WhatsApp", "Website", "Referral", "Word of mouth", "Exhibition", "Phone", "Email"])]).map((m) => <option key={m}>{m}</option>)}</select></Field>
              {d.kind === "b2b" && <Field label="B2B type"><select class={inputCls} value={d.b2b ?? B2B_TYPES[0]} onChange={(e) => put({ b2b: (e.target as HTMLSelectElement).value })}>{B2B_TYPES.map((x) => <option key={x}>{x}</option>)}</select></Field>}
              {canSwitchMode() && <Field label="Payment mode"><select class={inputCls} value={d.pay} onChange={(e) => put({ pay: (e.target as HTMLSelectElement).value as "alpha" | "beta" })}>{(["alpha", "beta"] as const).map((m) => <option key={m} value={m}>{PAY_LABEL[m]}</option>)}</select></Field>}
            </div>
          </section>

          <section class="grid gap-2.5">
            <div class="flex items-center gap-2"><h3 class="text-body font-semibold flex-1">Items · {d.items.length}</h3><Button variant="outline" icon="plus" onClick={addItem}>Add item</Button></div>
            <p class="t-meta">Pictures and print details are internal: they are not printed on the client's PDF, and they become the order's line pictures when the quote is approved. Prices here are before GST.</p>
            {d.items.map((i, k) => (
              <div key={k} class={`rounded-2xl border p-2.5 flex max-[399px]:flex-col gap-3 ${k === cur ? "border-acc" : "border-line"}`} onFocusIn={() => setCur(k)}>
                <ImageSlot item={i} label={`${i.name || `Item ${k + 1}`}`} onPut={(p) => putItem(k, p)} />
                <div class="min-w-0 flex-1 grid gap-2">
                  <input class={inputCls} placeholder="Item name" aria-label="Item name" value={i.name} onInput={(e) => putItem(k, { name: (e.target as HTMLInputElement).value })} />
                  <div class="grid grid-cols-2 gap-2">
                    <select class={inputCls} aria-label="Material" value={i.material} onChange={(e) => putItem(k, { material: (e.target as HTMLSelectElement).value })}>{mats.map((m) => <option key={m}>{m}</option>)}</select>
                    <input class={inputCls} list="qw-cols" placeholder="Colour" aria-label="Colour" value={i.colour} onInput={(e) => putItem(k, { colour: (e.target as HTMLInputElement).value })} />
                  </div>
                  <div class="grid grid-cols-[4rem_minmax(0,1fr)] sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] gap-2 items-center">
                    <input class={`${inputCls} num`} type="number" min={1} aria-label="Quantity" value={i.qty} onInput={(e) => putItem(k, { qty: Math.max(0, Number((e.target as HTMLInputElement).value) || 0) })} />
                    <input class={`${inputCls} num`} type="number" min={0} step="any" aria-label="Price each before GST" placeholder="Price ex-GST" value={i.price || ""} onInput={(e) => putItem(k, { price: Math.max(0, Number((e.target as HTMLInputElement).value) || 0) })} />
                    <b class="num text-body max-sm:col-span-2 sm:w-24 text-right">{inr(i.qty * i.price)}</b>
                  </div>
                  <div class="flex items-center gap-2 text-meta text-c3">
                    <button type="button" class={`underline cursor-pointer !min-h-0 ${k === cur ? "font-semibold text-c4" : ""}`} onClick={() => setCur(k)}>{k === cur ? "Nexcal is pricing this item" : "Price with Nexcal"}</button>
                    {i.roughG ? <span class="num">· internal {i.roughG} g{i.roughMin ? ` · ${hm(i.roughMin)}` : ""}</span> : null}
                    <button type="button" class="ml-auto underline cursor-pointer !min-h-0" disabled={d.items.length < 2} onClick={() => dropItem(k)}>Remove item</button>
                  </div>
                </div>
              </div>))}
            <datalist id="qw-cols">{cols.map((c) => <option key={c} value={c} />)}</datalist>
          </section>

          <section class="grid gap-2">
            <Field label="Notes on the quotation (optional, one per line)"><textarea class="w-full rounded-xl border border-line bg-c0 px-3 py-2 text-body outline-none focus:border-acc" rows={2} value={d.tech} onInput={(e) => put({ tech: (e.target as HTMLTextAreaElement).value })} /></Field>
            <div class="rounded-xl bg-c1/60 p-3 grid gap-1 text-body">
              <div class="flex justify-between"><span class="text-c3">Sub-total</span><span class="num">{inr(sub)}</span></div>
              <div class="flex justify-between"><span class="text-c3">GST {gst}%</span><span class="num">{inr(tax)}</span></div>
              <div class="flex justify-between font-bold border-t border-line pt-1"><span>Total</span><span class="num">{inr(total)}</span></div>
            </div>
            {!ok && <p class="t-meta">Add the client's name and at least one item with a quantity to save.</p>}
          </section>
        </div>

        <div class="h-full min-h-0 overflow-y-auto overscroll-contain bg-canvas p-4 max-xl:hidden">
          <div class="flex items-center gap-2 flex-wrap mb-3">
            <h3 class="text-body font-semibold flex-1 min-w-0 truncate">Nexcal · pricing “{target?.name || `item ${cur + 1}`}”</h3>
            <input ref={fileIn} type="file" multiple accept=".stl,.obj,.step,.stp,.3mf" class="sr-only" onChange={(e) => { const fs = [...((e.target as HTMLInputElement).files ?? [])]; if (fs.length) setFeed({ n: (feed?.n ?? 0) + 1, files: fs }); (e.target as HTMLInputElement).value = ""; }} />
            <Button variant="outline" icon="in" onClick={() => fileIn.current?.click()}>Upload 3D files</Button>
          </div>
          <Workbench mode="embed" onUse={use} feed={feed} />
        </div>
      </div>
    </Sheet>
  );
}
