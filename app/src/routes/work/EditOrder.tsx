import { useState } from "preact/hooks";
import { Button, Icon, Sheet } from "../../ui";
import { Thumb } from "../../ui/media";
import { b2bFor } from "../../data/inventory";
import { canSwitchMode, PAY_LABEL } from "../../data/mode";
import { followOrder } from "../../data/quoting";
import { B2B_TYPES, inr, invoicesSig, lineProgress, log, renameLine, ordersSig, orderProgress, orderTotal, shrinkImage, SIZE_LABEL, storeMedia, TYPE_LABEL, type Order, type OrderSize } from "../../data";

/** Quick edit of the order header and line quantities. */
export function EditOrder({ order, onDone }: { order: Order; onDone: (o: Order | null) => void }) {
  const [o, setO] = useState<Order>({ ...order, items: order.items.map((i) => ({ ...i })) });
  const [was, setWas] = useState<(string | undefined)[]>(order.items.map((i) => i.name)); // the name each line had, so its prints follow a rename
  const seen = (k: number) => ({ ...o.items[k], name: was[k] ?? o.items[k].name });
  const bill = invoicesSig.value.find((i) => i.orderNo === order.no && i.kind === "invoice" && i.status === "issued");
  const named = o.items.filter((i) => i.name.trim()), dup = o.items.find((i, k) => i.name.trim() && i.name !== was[k] && o.items.some((x, j) => j !== k && x.name.trim() === i.name.trim()));
  const err = !o.customer.trim() ? "Enter the client's name." : !named.length ? "Keep at least one item." : named.some((i) => !(i.qty > 0)) ? "Every item needs a quantity." : dup ? `Two items are called “${dup.name.trim()}”. Give each its own name.` : "";
  const f = "h-9 px-2 rounded-lg border border-line bg-c1 text-body w-full min-w-0";
  const put = (k: number, patch: Partial<Order["items"][number]>) => setO((cur) => ({ ...cur, items: cur.items.map((x, j) => (j === k ? { ...x, ...patch } : x)) }));
  const attach = async (k: number, file?: File | null) => {
    if (!file || !file.type.startsWith("image/")) return;
    const [full, thumb] = await Promise.all([shrinkImage(file, 1920, 0.72), shrinkImage(file, 160, 0.6)]);
    put(k, { img: storeMedia(full, `${o.no} ${o.items[k]?.name ?? file.name}`), thumb });
  };
  const addLine = () => setO((cur) => { const last = cur.items[cur.items.length - 1]; return { ...cur, items: [...cur.items, { name: "", material: last?.material || "PLA", colour: last?.colour || "", qty: 1, price: 0, cost: 0 }] }; });
  const save = () => { const items = o.items.filter((i) => i.name.trim()); const next = { ...o, customer: o.customer.trim(), items: items.map((i) => ({ ...i, name: i.name.trim() })) }; o.items.forEach((i, k) => was[k] && i.name.trim() && renameLine(o, was[k]!, i.name.trim())); ordersSig.value = ordersSig.value.map((x) => (x.id === next.id ? next : x)); log("Edited order", next.no); followOrder(next); onDone(next); };
  const num = (v: string) => Math.max(0, Number(v) || 0);
  const tot = orderProgress({ ...o, items: o.items.map((_, k) => seen(k)) });
  const th = "text-left text-meta font-semibold tracking-wide text-c3 px-1.5 py-2 whitespace-nowrap";
  return (
    <Sheet open onClose={() => onDone(null)} guard title={`Edit order · ${order.no}`}
      footer={<>{err && <p role="alert" class="mr-auto text-body font-medium text-red">{err}</p>}<Button variant="outline" onClick={() => onDone(null)}>Cancel</Button><Button disabled={!!err} onClick={save}>Save changes</Button></>}>
      {bill && <p class="rounded-lg bg-amb-bg text-amb px-3 py-2 text-body mb-4">Invoice {bill.no} is already issued and does not change. For a new quantity or price, cancel it or make a credit note on the Invoice tab.</p>}
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-meta">
        <label class="col-span-2">Client<input class={f} value={o.customer} onInput={(e) => { const v = (e.target as HTMLInputElement).value; setO({ ...o, customer: v, ...(b2bFor(v) ?? {}) }); }} /></label>
        <label>Type<select class={f} value={o.type} onChange={(e) => setO({ ...o, type: (e.target as HTMLSelectElement).value as Order["type"] })}>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Order type<select class={f} value={o.size ?? ""} onChange={(e) => { const v = (e.target as HTMLSelectElement).value as OrderSize; setO({ ...o, size: v || undefined, b2b: v === "b2b" ? o.b2b ?? B2B_TYPES[0] : undefined }); }}><option value="">—</option>{Object.entries(SIZE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {canSwitchMode() && <label>Payment mode<select class={f} value={o.pay ?? "alpha"} onChange={(e) => setO({ ...o, pay: (e.target as HTMLSelectElement).value as "alpha" | "beta" })}><option value="alpha">{PAY_LABEL.alpha}</option><option value="beta">{PAY_LABEL.beta}</option></select></label>}
        {o.size === "b2b" && <label>B2B type<select class={f} value={o.b2b} onChange={(e) => setO({ ...o, b2b: (e.target as HTMLSelectElement).value })}>{B2B_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>}
        <label>Deadline<input type="date" class={f} value={o.due} onInput={(e) => setO({ ...o, due: (e.target as HTMLInputElement).value })} /></label>
        <label>Medium<input class={f} value={o.medium} onInput={(e) => setO({ ...o, medium: (e.target as HTMLInputElement).value })} /></label>
      </div>
      <div class="flex flex-wrap items-center gap-x-5 gap-y-1 mt-5 mb-2">
        <h3 class="font-semibold text-body mr-auto">Items · {o.items.length}</h3>
        <span class="text-meta">Ordered <b class="num">{tot.qty}</b></span>
        <span class="text-meta text-grn">Printed <b class="num">{tot.printed}</b></span>
        <span class="text-meta text-red">Wasted <b class="num">{tot.failed}</b></span>
        <span class="text-meta">Pending <b class="num">{tot.pending}</b></span>
        <span class="text-body font-semibold num">Total {inr(orderTotal(o))}</span>
      </div>
      <div class="md:overflow-x-auto rounded-xl border border-line">
        <table class="cards-t w-full min-w-[920px] border-collapse">
          <thead class="bg-c1/60"><tr>
            <th class={th}>Image</th><th class={`${th} w-[30%]`}>Item</th><th class={th}>Material</th><th class={th}>Colour</th>
            <th class={th}>Qty</th><th class={th}>₹ each</th><th class={th}>Printed</th><th class={th}>Wasted</th><th class={th}>Pending</th><th class={th}>Amount</th><th class={th} />
          </tr></thead>
          <tbody>
            {o.items.map((i, k) => { const p = lineProgress(o, seen(k), undefined, true); return (
              <tr key={k} class="border-t border-line align-middle"
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); attach(k, e.dataTransfer?.files?.[0]); }}
                onPaste={(e) => { const fl = [...(e.clipboardData?.files ?? [])][0]; if (fl) { e.preventDefault(); attach(k, fl); } }}>
                <td data-w="2" class="px-1.5 py-1.5"><div class="flex items-center gap-1.5">
                  <Thumb thumb={i.thumb} full={i.img} alt={i.name || "Item"} onAdd={(fl) => attach(k, fl)} />
                  <div class="flex flex-col text-meta leading-tight">
                    <label class="underline cursor-pointer whitespace-nowrap">{i.img || i.thumb ? "Replace" : "Upload"}<input type="file" accept="image/*" class="sr-only" onChange={(e) => { attach(k, (e.target as HTMLInputElement).files?.[0]); (e.target as HTMLInputElement).value = ""; }} /></label>
                    {(i.img || i.thumb) && <button type="button" class="underline text-red cursor-pointer !min-h-0 text-left" onClick={() => put(k, { img: undefined, thumb: undefined })}>Remove</button>}
                  </div></div></td>
                <td data-l="Item" data-w="3" class="px-1.5"><input class={f} placeholder="Item name" title={i.name} value={i.name} onInput={(e) => put(k, { name: (e.target as HTMLInputElement).value })} /></td>
                <td data-l="Material" class="px-1.5 w-[110px]"><input class={f} value={i.material} onInput={(e) => put(k, { material: (e.target as HTMLInputElement).value })} /></td>
                <td data-l="Colour" data-w="2" class="px-1.5 w-[110px]"><input class={f} value={i.colour} onInput={(e) => put(k, { colour: (e.target as HTMLInputElement).value })} /></td>
                <td data-l="Qty" class="px-1.5 w-[80px]"><input class={f} type="number" min={0} value={i.qty} onInput={(e) => put(k, { qty: num((e.target as HTMLInputElement).value) })} /></td>
                <td data-l="₹ each" data-w="2" class="px-1.5 w-[90px]"><input class={f} type="number" min={0} value={i.price} onInput={(e) => put(k, { price: num((e.target as HTMLInputElement).value) })} /></td>
                <td data-l="Printed" class="px-1.5 w-[80px]"><input class={f} type="number" min={0} value={p.printed} onInput={(e) => put(k, { printed: num((e.target as HTMLInputElement).value) })} /></td>
                <td data-l="Wasted" class="px-1.5 w-[80px]"><input class={f} type="number" min={0} value={p.failed} onInput={(e) => put(k, { failed: num((e.target as HTMLInputElement).value) })} /></td>
                <td data-l="Pending" class="px-1.5 w-[70px] num text-body font-semibold">{p.pending}</td>
                <td data-l="Amount" data-w="2" class="px-1.5 w-[90px] num text-body whitespace-nowrap">{inr(i.qty * i.price)}</td>
                <td class="px-1.5 w-[40px]"><button type="button" aria-label="Remove line" class="h-9 w-9 !min-h-0 rounded-lg hover:bg-c1 grid place-items-center cursor-pointer" onClick={() => { setWas(was.filter((_, j) => j !== k)); setO({ ...o, items: o.items.filter((_, j) => j !== k) }); }}><Icon name="close" size={14} /></button></td>
              </tr>); })}
          </tbody>
        </table>
      </div>
      <div class="flex items-center justify-between gap-3 mt-2">
        <span class="t-meta">Drop or paste an image onto any row. Lines without a name are dropped on save.</span>
        <Button variant="outline" onClick={addLine}>+ Add item</Button>
      </div>
    </Sheet>
  );
}

