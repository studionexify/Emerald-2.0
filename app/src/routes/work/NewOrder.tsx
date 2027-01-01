import { useState } from "preact/hooks";
import { pastValues, recall } from "../../data/memory";
import { sortAbc } from "../../mock/types";
import { Button, DetailHead, Field, inputCls } from "../../ui";
import { b2bFor } from "../../data/inventory";
import { canSwitchMode, PAY_LABEL } from "../../data/mode";
import { B2B_TYPES, clientsSig, createOrder, ordersSig, SIZE_LABEL, TYPE_LABEL, type Order, type OrderSize, type OrderType } from "../../data";

export const PURPOSES = sortAbc(["Jig / tool", "Sample", "R&D", "Display", "Own use"]);
/** Everyone who has ordered or is a saved client — offered while typing a customer. */
const customerNames = () => [...new Set([...pastValues(clientsSig.value, "name"), ...pastValues(ordersSig.value, "customer")])].sort((a, b) => a.localeCompare(b));
/** How this customer usually comes and orders: filled from their last order. */
function customerMemory(name: string) {
  const o = recall(ordersSig.value.filter((x) => x.type !== "inhouse"), { customer: name }); if (!o) return {};
  return { medium: o.medium, ...(o.size ? { size: o.size } : {}), ...(o.b2b ? { b2b: o.b2b } : {}), ...(o.pay ? { pay: o.pay } : {}) };
}
export function NewOrder({ onDone, onInHouse }: { onDone: (o: Order | null) => void; /** in-house goes straight to picking filament */ onInHouse: () => void }) {
  const [t, setT] = useState<OrderType>("client");
  const [d, setD] = useState({ customer: "", item: "", qty: 1, price: 0, medium: "Instagram", due: "", purpose: "Jig / tool", size: "small" as OrderSize, b2b: B2B_TYPES[0], pay: "alpha" as "alpha" | "beta" });
  const [err, setErr] = useState("");
  const f = (k: keyof typeof d) => ({ value: d[k], class: inputCls, onInput: (e: Event) => { const v = (e.target as HTMLInputElement).value; setD({ ...d, [k]: typeof d[k] === "number" ? Number(v) || 0 : v }); } });
  return (
    <div>
      <DetailHead title="New order" onClose={() => onDone(null)} />
      <div class="grid grid-cols-3 gap-2 mb-2">
        {(["inhouse", "client", "bulk"] as OrderType[]).map((k) => (
          <button key={k} onClick={() => (k === "inhouse" ? onInHouse() : setT(k))} class={`h-10 rounded-lg text-body font-medium cursor-pointer ${t === k ? "bg-acc text-on-acc" : "bg-c1"}`}>{TYPE_LABEL[k]}</button>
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
      {err && <p class="mt-2 text-body text-warn" role="alert">{err}</p>}
      <Button class="mt-3" onClick={() => {
        const miss = [t !== "inhouse" && !d.customer.trim() && "customer", !d.item.trim() && "item", !(d.qty > 0) && "quantity", t !== "inhouse" && !(d.price > 0) && "unit price"].filter(Boolean);
        if (miss.length) { setErr(`Fill in: ${miss.join(", ")}.`); return; }
        onDone(createOrder({ type: t, ...d }));
      }}>{t === "inhouse" ? "Start in Production" : "Create quotation"}</Button>
    </div>
  );
}
