/* Shop Retail: shops that hold our products on sale-or-return. Count what is left, the rest is worked out. Plain words for shop staff. */
import { useState } from "preact/hooks";
import { navigate } from "../router";
import { bizSig } from "../data/biz";
import { can, inr, me, shortDate, shrinkImage, today, uid } from "../data";
import {
  gstinOk, newShop, rtLogSig, ourShare, OUR_STATE, priceIn, putShop, rtProduct, rtProductsSig, rtShopsSig, saveVisit, shelfPieces, shelfValue, soldOf, soldValue, addValue, toCollect, totals,
  type RtProduct, type RtReg, type RtRow, type RtShop, type RtVisit,
} from "../data/retail";
import { ask, Button, Empty, Field, inputCls, KV, Page, Section, Sheet, SubTabs } from "../ui";
import { Lightbox } from "../ui/media";
import { Editor } from "./RetailProducts";

const ST = ["Shop to check", "Shop said OK", "Slip signed"];
const byName = (a: string, b: string) => (rtProduct(a)?.name ?? "").localeCompare(rtProduct(b)?.name ?? "");
const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

/** Photo tap → full screen. `zoom={false}` inside a row that is itself a button. */
function Thumb({ src, name, size = 40, zoom = true }: { src?: string; name: string; size?: number; zoom?: boolean }) {
  const [big, setBig] = useState(false);
  const img = <img src={src} alt="" width={size} height={size} class="rounded-lg object-cover shrink-0" style={{ width: size, height: size }} />;
  return src ? (zoom ? <><button type="button" aria-label={`View ${name}`} class="shrink-0 cursor-zoom-in !min-h-0 p-0" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBig(true); }}>{img}</button>
    {big && <Lightbox v={src} alt={name} onClose={() => setBig(false)} />}</> : img)
    : <span aria-hidden="true" class="rounded-lg bg-c1 grid place-items-center text-c3 font-semibold shrink-0" style={{ width: size, height: size }}>{name.slice(0, 1).toUpperCase()}</span>;
}

export default function Retail() {
  const [tab, setTab] = useState<"shops" | "designs">("shops");
  const [openId, setOpenId] = useState<string | null>(null);
  const [edit, setEdit] = useState<RtShop | null>(null);
  const [q, setQ] = useState("");
  const write = can("retail", "full");
  const shops = rtShopsSig.value.filter((s) => (s.name + " " + s.area).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  const open = rtShopsSig.value.find((s) => s.id === openId);
  if (open) return <ShopPage s={open} back={() => setOpenId(null)} onEdit={() => setEdit(open)} write={write} editing={edit} closeEdit={() => setEdit(null)} />;
  return (
    <Page narrow title="Shop Retail" sub="Our products kept in shops. At each visit, count what is left; sold and money are worked out."
      actions={write && <>{me.value?.role === "owner" && <Button variant="outline" onClick={() => navigate("/nexder/shops")}>Products</Button>}<Button onClick={() => setEdit(newShop())}>Add shop</Button></>}>
      <SubTabs value={tab} onChange={setTab} items={[["shops", "Shops"], ["designs", "Where designs are"]]} />
      {tab === "shops" ? <>
        <input class={inputCls + " h-10"} placeholder="Search shops" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        {!shops.length ? <Empty title="No shops yet" action={write && <Button onClick={() => setEdit(newShop())}>Add shop</Button>} /> :
          <div class="listbox flex flex-col">
            {shops.map((s) => { const due = toCollect(s); return (
              <button key={s.id} class="flex items-center gap-3 p-3 text-left border-t border-line first:border-0 cursor-pointer" onClick={() => setOpenId(s.id)}>
                <Thumb src={s.logo} name={s.name} zoom={false} />
                <span class="min-w-0 flex-1"><b class="block truncate">{s.name}</b><span class="t-meta">{s.area} · {shelfPieces(s)} pieces · {inr(shelfValue(s))}</span></span>
                {due > 0.5 && <span class="text-[12px] font-semibold num">{inr(due)}</span>}
              </button>); })}
          </div>}
      </> : <Where />}
      {edit && <ProfileSheet s={edit} close={() => setEdit(null)} />}
    </Page>
  );
}

/** Owner view: which shop holds which design, to plan rotation. */
function Where() {
  const shops = rtShopsSig.value;
  const ids = [...new Set(shops.flatMap((s) => Object.keys(s.shelf)))].sort(byName);
  if (!ids.length) return <Empty title="No pieces in any shop yet" />;
  return <div class="listbox flex flex-col">{ids.map((id) => { const p = rtProduct(id); const at = shops.filter((s) => s.shelf[id]); return (
    <details key={id} class="border-t border-line first:border-0">
      <summary class="flex items-center gap-3 p-3 cursor-pointer"><Thumb src={p?.photo} name={p?.name ?? "?"} size={32} /><span class="flex-1 min-w-0 truncate">{p?.name ?? "Removed design"}</span><span class="t-meta num">{at.reduce((t, s) => t + s.shelf[id], 0)} in {at.length} shop{at.length > 1 ? "s" : ""}</span></summary>
      <div class="px-3 pb-3">{at.map((s) => <KV key={s.id} label={s.name} value={`${s.shelf[id]} pcs`} />)}</div>
    </details>); })}</div>;
}

function ShopPage({ s, back, onEdit, write, editing, closeEdit }: { s: RtShop; back: () => void; onEdit: () => void; write: boolean; editing: RtShop | null; closeEdit: () => void }) {
  const [tab, setTab] = useState<"shelf" | "visits" | "money" | "log">("shelf");
  const [visit, setVisit] = useState<RtVisit | "new" | null>(null);
  const [pay, setPay] = useState(false), [q, setQ] = useState("");
  const t = totals(s), ids = Object.keys(s.shelf).filter((id) => (rtProduct(id)?.name ?? "").toLowerCase().includes(q.toLowerCase())).sort(byName);
  return (
    <Page narrow title={s.name} sub={`${s.area} · shop keeps ${s.margin}%`}
      actions={<><Button variant="ghost" onClick={back}>All shops</Button>{write && <><Button variant="outline" onClick={onEdit}>Profile</Button><Button onClick={() => setVisit("new")}>New visit</Button></>}</>}>
      <div class="grid grid-cols-2 gap-2">
        <KV label="On shelf" value={`${shelfPieces(s)} pcs`} /><KV label="Shelf value" value={inr(shelfValue(s))} strong />
        <KV label="Sold" value={`${t.sold} pcs`} /><KV label="Damaged" value={`${t.dmg} pcs`} />
      </div>
      <SubTabs value={tab} onChange={setTab} items={[["shelf", "On shelf"], ["visits", "Visits"], ["money", "Money"], ["log", "Shop activity"]]} />
      {tab === "shelf" && shelfPieces(s) > 0 && <input type="search" class={inputCls + " h-11"} placeholder="Search design" value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
      {tab === "shelf" && (ids.length ? <div class="listbox flex flex-col">{ids.map((id) => { const p = rtProduct(id); return (
        <div key={id} class="flex items-center gap-3 p-3 border-t border-line first:border-0"><Thumb src={p?.photo} name={p?.name ?? "?"} />
          <span class="flex-1 min-w-0"><b class="block truncate">{p?.name ?? "Removed design"}</b><span class="t-meta">{inr(priceIn(s, id))} each</span></span>
          <span class="num text-right"><b>{s.shelf[id]}</b><span class="t-meta block">{inr(s.shelf[id] * priceIn(s, id))}</span></span></div>); })}</div>
        : <Empty title={q ? "No design matches" : "Nothing on the shelf yet"} action={write && !q && <Button onClick={() => setVisit("new")}>First visit</Button>} />)}
      {tab === "visits" && (s.visits.length ? s.visits.map((v, i) => <VisitCard key={v.id} s={s} v={v} write={write} latest={i === 0} onEdit={() => setVisit(v)} />) : <Empty title="No visits yet" />)}
      {tab === "money" && <Money s={s} write={write} onPay={() => setPay(true)} />}
      {tab === "log" && <ShopLog s={s} />}
      {visit && <VisitSheet s={s} edit={visit === "new" ? undefined : visit} close={(saved) => { setVisit(null); if (saved) setTab("visits"); }} />}
      {pay && <PaySheet s={s} close={() => setPay(false)} />}
      {editing && <ProfileSheet s={editing} close={closeEdit} />}
    </Page>
  );
}

function VisitCard({ s, v, write, latest, onEdit }: { s: RtShop; v: RtVisit; write: boolean; latest: boolean; onEdit: () => void }) {
  const set = (p: Partial<RtVisit>) => putShop({ ...s, visits: s.visits.map((x) => (x.id === v.id ? { ...x, ...p } : x)) });
  // the shop's own answer from its login; a later OK after a problem counts
  const said = rtLogSig.value.filter((l) => l.shop === s.id && l.visit === v.id && l.ev !== "opened").sort((a, b) => b.at.localeCompare(a.at))[0];
  const st = v.st === 0 && said?.ev === "ok" ? 1 : v.st;
  return (
    <details class="listbox p-3" open={latest}>
      <summary class="flex items-center gap-2 cursor-pointer"><b class="flex-1">{shortDate(v.d)}</b><span class="t-meta">{ST[st]}</span><span class="num font-semibold">{inr(soldValue(v))}</span></summary>
      <div class="mt-2 flex flex-col">
        {[...v.rows].sort((a, b) => byName(a.p, b.p)).map((r) => (
          <div key={r.p} class="py-2 border-t border-line text-[13px]">
            <div class="flex items-center gap-2"><Thumb src={rtProduct(r.p)?.photo} name={rtProduct(r.p)?.name ?? "?"} size={32} /><span class="min-w-0"><b>{rtProduct(r.p)?.name ?? "Removed design"}</b> <span class="t-meta">{inr(r.mrp)}</span>
            <span class="t-meta num block">Was {r.was} · counted {r.left + r.dmg + r.back} · sold {soldOf(r)}{r.dmg ? ` · damaged ${r.dmg}` : ""}{r.back ? ` · taken back ${r.back}` : ""}{r.add ? ` · new ${r.add}` : ""} · now {r.left + r.add}</span></span></div>
          </div>))}
        <KV label="Sold value" value={inr(soldValue(v))} /><KV label="New stock value" value={inr(addValue(v))} />
        {v.note && <p class="t-meta">Shop's note: {v.note}</p>}
        {said && <p class="t-meta">{said.at} · shop login: {said.ev === "ok" ? "count is OK" : `problem — ${said.note ?? ""}`}</p>}
        <div class="flex flex-wrap gap-2 mt-2">
          <Button variant="outline" onClick={() => stockPdf(s, v)}>Stock statement PDF</Button>
          {addValue(v) > 0 && <Button variant="outline" onClick={() => challan(s, v)}>Delivery slip PDF</Button>}
          {write && latest && <Button variant="outline" onClick={onEdit}>Correct numbers</Button>}
          {write && st === 0 && <Button variant="outline" onClick={async () => { if (await ask("Has the shop checked the count and agreed?", { ok: "Shop said OK" })) set({ st: 1 }); }}>Shop said OK</Button>}
          {write && st === 1 && <Button onClick={() => { const who = prompt("Who signed for the shop?"); if (who) set({ st: 2, signedBy: who }); }}>Slip signed</Button>}
          {write && st < 2 && <Button variant="ghost" onClick={() => { const n = prompt("What does the shop say is wrong?", v.note ?? ""); if (n !== null) set({ note: n, st: 0 }); }}>Shop flagged a problem</Button>}
        </div>
        {v.signedBy && <p class="t-meta mt-1">Signed by {v.signedBy}</p>}
      </div>
    </details>
  );
}

/** What the shop did in its own login. */
function ShopLog({ s }: { s: RtShop }) {
  const l = rtLogSig.value.filter((x) => x.shop === s.id).sort((a, b) => b.at.localeCompare(a.at));
  const what = (x: (typeof l)[number]) => x.ev === "opened" ? "Opened their page" : x.ev === "ok" ? "Said the count is OK" : `Flagged a problem: ${x.note ?? ""}`;
  return l.length ? <div class="listbox p-3">{l.slice(0, 100).map((x) => <KV key={x.id} label={what(x)} value={<span class="t-meta">{x.at}</span>} />)}</div> : <Empty title="The shop has not used its login yet" hint="Create one in Settings → Team & users → Logins, role Shop." />;
}

function Money({ s, write, onPay }: { s: RtShop; write: boolean; onPay: () => void }) {
  const ours = s.visits.reduce((t, v) => t + ourShare(s, v), 0), paid = s.pays.reduce((t, p) => t + p.a, 0);
  return <>
    <div class="listbox p-3">
      <KV label="Sold, all visits" value={inr(s.visits.reduce((t, v) => t + soldValue(v), 0))} />
      <KV label={`Shop keeps ${s.margin}%`} value={inr(s.visits.reduce((t, v) => t + soldValue(v), 0) - ours)} />
      <KV label="Our amount" value={inr(ours)} /><KV label="Received" value={inr(paid)} />
      <KV label="To collect" value={inr(ours - paid)} strong />
    </div>
    <div class="flex flex-wrap gap-2">{write && <Button onClick={onPay}>Payment received</Button>}<Button variant="outline" onClick={() => settlePdf(s)}>Account statement PDF</Button></div>
    <Section title="Payments" note={String(s.pays.length)}>
      {s.pays.length ? <div class="listbox p-3">{s.pays.map((p) => <KV key={p.id} label={`${shortDate(p.d)} · ${p.m}`} value={inr(p.a)} />)}</div> : <p class="t-meta px-1">None yet</p>}
    </Section>
  </>;
}

function PaySheet({ s, close }: { s: RtShop; close: () => void }) {
  const due = Math.max(0, Math.round(toCollect(s)));
  const [a, setA] = useState(due ? String(due) : ""), [m, setM] = useState("UPI"), [d, setD] = useState(today());
  const ok = num(a) > 0;
  return <Sheet onClose={close} title="Payment received" footer={<Button disabled={!ok} onClick={() => { putShop({ ...s, pays: [{ id: uid(), d, a: num(a), m }, ...s.pays] }); close(); }}>Save</Button>}>
    <div class="flex flex-col gap-3">
      <Field label="Amount (₹)"><input class={inputCls} inputMode="numeric" value={a} onInput={(e) => setA(e.currentTarget.value)} /></Field>
      <Field label="How"><select class={inputCls} value={m} onChange={(e) => setM(e.currentTarget.value)}>{["UPI", "Cash", "Bank", "Cheque"].map((x) => <option key={x}>{x}</option>)}</select></Field>
      <Field label="Date"><input type="date" class={inputCls} value={d} onInput={(e) => setD(e.currentTarget.value)} /></Field>
    </div>
  </Sheet>;
}

/** `c` = pieces counted on the shelf (damaged and taken-back pieces included); what stays = c − damaged − taken back. */
type Row = Omit<RtRow, "mrp" | "left"> & { c: number; mrp?: number };
const stays = (r: Row) => r.c - r.dmg - r.back;
/** Count → add pieces → check and save. With `edit`, corrects the latest visit. */
function VisitSheet({ s, edit, close }: { s: RtShop; edit?: RtVisit; close: (saved?: boolean) => void }) {
  const [step, setStep] = useState(0), [q, setQ] = useState(""), [np, setNp] = useState<RtProduct | null>(null);
  const [rows, setRows] = useState<Row[]>(() => edit ? edit.rows.map(({ left, ...r }) => ({ ...r, c: left + r.dmg + r.back }))
    : Object.keys(s.shelf).sort(byName).map((p) => ({ p, was: s.shelf[p], c: s.shelf[p], dmg: 0, back: 0, add: 0 })));
  const set = (p: string, k: keyof Row, v: number) => setRows((rs) => rs.some((r) => r.p === p) ? rs.map((r) => (r.p === p ? { ...r, [k]: v } : r)) : [...rs, { p, was: 0, c: 0, dmg: 0, back: 0, add: 0, [k]: v }]);
  const err = (r: Row) => r.c > r.was ? `Only ${r.was} were there` : r.dmg + r.back > r.c ? `Damaged + taking back is more than the ${r.c} counted` : "";
  const bad = rows.find((r) => err(r));
  const match = (id: string) => (rtProduct(id)?.name ?? "").toLowerCase().includes(q.toLowerCase());
  const cell = (r: Row, k: keyof Row, label: string) => <Field label={label}><input class={inputCls + " h-12 text-center text-[17px]"} inputMode="numeric" value={r[k] as number} onFocus={(e) => e.currentTarget.select()} onInput={(e) => set(r.p, k, num(e.currentTarget.value))} /></Field>;
  const out = rows.map(({ c, ...r }) => ({ ...r, left: c - r.dmg - r.back }));
  const priced = out.map((r) => ({ ...r, mrp: r.mrp ?? priceIn(s, r.p) }));
  const sum = { id: "", d: today(), st: 0 as const, rows: priced };
  const after = priced.reduce((t, r) => t + r.left + r.add, 0), afterVal = priced.reduce((t, r) => t + (r.left + r.add) * r.mrp, 0);
  const shelfFirst = (id: string) => (rows.find((r) => r.p === id)?.was ? 0 : 1);
  const foot = <div class="flex gap-2 w-full">{step > 0 && <Button variant="outline" onClick={() => setStep(step - 1)}>Back</Button>}<span class="flex-1" />
    {step < 2 ? <Button disabled={!!bad} onClick={() => { setQ(""); setStep(step + 1); }}>Next</Button> : <Button onClick={() => { saveVisit(s, out, today(), edit?.id); close(true); }}>{edit ? "Save correction" : "Save visit"}</Button>}</div>;
  return (
    <Sheet full onClose={() => close()} title={(edit ? "Correct visit · " : "") + ["1. Count the shelf", "2. Add pieces", "3. Check and save"][step]} footer={foot}>
      {step < 2 && <div class="sticky top-0 z-10 bg-c0 pb-2 flex gap-2">
        <input type="search" class={inputCls + " h-11 flex-1"} placeholder="Search design" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        {step === 1 && can("nexder", "full") && <Button variant="outline" onClick={() => setNp({ id: uid(), name: q.trim(), mrp: 0, gst: 18 })}>+ New product</Button>}
      </div>}
      {step === 0 && (rows.filter((r) => r.was).length ? rows.filter((r) => r.was && match(r.p)).map((r) => (
        <div key={r.p} class="py-3 border-t border-line">
          <div class="flex items-center gap-2"><Thumb src={rtProduct(r.p)?.photo} name={rtProduct(r.p)?.name ?? "?"} size={44} /><b class="flex-1 min-w-0 break-words">{rtProduct(r.p)?.name ?? "Removed design"}</b><span class="t-meta shrink-0">was {r.was}</span></div>
          <div class="grid grid-cols-3 gap-2 mt-2">{cell(r, "c", "Counted on shelf")}{cell(r, "dmg", "Damaged")}{cell(r, "back", "Taking back")}</div>
          {err(r) ? <p class="text-red text-[12px] mt-1">{err(r)}</p> : <p class="t-meta mt-1 num">Sold {r.was - r.c} · stays on shelf <b>{stays(r)}</b></p>}
        </div>)) : <p class="t-meta">Nothing on the shelf: go to the next step to add pieces.</p>)}
      {step === 1 && rtProductsSig.value.filter((p) => !p.off && match(p.id)).sort((a, b) => shelfFirst(a.id) - shelfFirst(b.id) || a.name.localeCompare(b.name)).map((p) => { const r = rows.find((x) => x.p === p.id); return (
        <div key={p.id} class="flex items-center gap-3 py-2 border-t border-line"><Thumb src={p.photo} name={p.name} size={44} />
          <span class="flex-1 min-w-0"><b class="block break-words">{p.name}</b><span class="t-meta">{inr(priceIn(s, p.id))}{r?.was ? ` · ${stays(r)} on shelf` : ""}</span></span>
          <div class="w-24 shrink-0"><input aria-label={`New pieces of ${p.name}`} class={inputCls + " h-12 text-center text-[17px]"} inputMode="numeric" placeholder="0" value={r?.add || ""} onFocus={(e) => e.currentTarget.select()} onInput={(e) => set(p.id, "add", num(e.currentTarget.value))} /></div></div>); })}
      {step === 1 && !rtProductsSig.value.some((p) => !p.off && match(p.id)) && <p class="t-meta py-3">No design called “{q}”.{can("nexder", "full") ? " Tap + New product to add it." : " Ask the owner to add it in Products."}</p>}
      {step === 2 && <div class="flex flex-col">
        <KV label="Sold" value={`${priced.reduce((t, r) => t + soldOf(r), 0)} pcs`} /><KV label="Sold value" value={inr(soldValue(sum))} strong />
        <KV label="Damaged (back to office)" value={`${rows.reduce((t, r) => t + r.dmg, 0)} pcs`} /><KV label="Taken back" value={`${rows.reduce((t, r) => t + r.back, 0)} pcs`} />
        <KV label="New pieces" value={`${rows.reduce((t, r) => t + r.add, 0)} pcs`} /><KV label="New stock value" value={inr(addValue(sum))} />
        <KV label="On shelf after" value={`${after} pcs`} /><KV label="Shelf value after" value={inr(afterVal)} strong />
        <p class="t-meta mt-2">{edit ? "The shop has to check the corrected count again." : "Then ask the shop to check the count. The slip can be signed once they say OK."} Numbers can be corrected later from the visit.</p>
      </div>}
      {np && <Editor p={np} close={() => setNp(null)} onSave={(p) => setQ(p.name)} />}
    </Sheet>
  );
}

const STATES: [string, string][] = [["24", "Gujarat"], ["27", "Maharashtra"], ["08", "Rajasthan"], ["23", "Madhya Pradesh"], ["07", "Delhi"], ["29", "Karnataka"], ["33", "Tamil Nadu"], ["36", "Telangana"], ["09", "Uttar Pradesh"], ["19", "West Bengal"], ["30", "Goa"], ["06", "Haryana"], ["03", "Punjab"], ["32", "Kerala"]];
function ProfileSheet({ s, close }: { s: RtShop; close: () => void }) {
  const [f, setF] = useState(s);
  const up = (p: Partial<RtShop>) => setF({ ...f, ...p });
  const g = (f.gst ?? "").toUpperCase();
  const err = !f.name.trim() ? "Enter the shop name" : f.margin < 0 || f.margin >= 100 ? "Margin must be 0–99%" : f.reg !== "Unregistered" && g && !gstinOk(g) ? "This GSTIN is not valid" : f.reg !== "Unregistered" && g && g.slice(0, 2) !== f.stc ? "GSTIN state does not match the state chosen" : "";
  const inp = (k: keyof RtShop, label: string, extra = {}) => <Field label={label}><input class={inputCls + " h-10"} value={(f[k] as string) ?? ""} onInput={(e) => up({ [k]: e.currentTarget.value })} {...extra} /></Field>;
  return <Sheet full onClose={close} title={s.name ? "Shop profile" : "Add shop"} footer={<div class="flex gap-2 items-center w-full"><span class="text-red text-[12px] flex-1">{err}</span><Button disabled={!!err} onClick={() => { putShop({ ...f, name: f.name.trim(), gst: f.reg === "Unregistered" ? "" : g }); close(); }}>Save</Button></div>}>
    <div class="flex flex-col gap-3">
      <div class="flex items-center gap-3"><Thumb src={f.logo} name={f.name || "?"} size={56} />
        <label class="underline cursor-pointer text-[13px]">Change logo<input type="file" accept="image/*" class="hidden" onChange={async (e) => { const file = e.currentTarget.files?.[0]; if (file) up({ logo: await shrinkImage(file, 256, 0.8) }); }} /></label></div>
      {inp("name", "Shop name")}{inp("area", "Area / city")}
      <Field label="Shop keeps (margin %)"><input class={inputCls + " h-10"} inputMode="numeric" value={f.margin} onInput={(e) => up({ margin: Number(e.currentTarget.value) || 0 })} /></Field>
      {inp("owner", "Owner name")}{inp("phone", "Phone", { inputMode: "tel" })}{inp("email", "Email", { type: "email" })}{inp("addr", "Address")}
      <Field label="GST registration"><select class={inputCls + " h-10"} value={f.reg} onChange={(e) => up({ reg: e.currentTarget.value as RtReg })}>{["Regular", "Composition", "Unregistered"].map((x) => <option key={x}>{x}</option>)}</select></Field>
      {f.reg !== "Unregistered" && <><Field label="GSTIN"><input class={inputCls + " h-10 uppercase"} maxLength={15} value={f.gst ?? ""} onInput={(e) => up({ gst: e.currentTarget.value.toUpperCase() })} /></Field>{inp("legal", "Legal name (as on GST)")}</>}
      <Field label="State"><select class={inputCls + " h-10"} value={f.stc} onChange={(e) => up({ stc: e.currentTarget.value })}>{STATES.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}</select></Field>
      <p class="t-meta">Tax: {f.stc === OUR_STATE ? "CGST + SGST (same state)" : "IGST (other state)"}</p>
      <Field label="Notes"><textarea class={inputCls + " h-20 py-2"} value={f.notes ?? ""} onInput={(e) => up({ notes: e.currentTarget.value })} /></Field>
    </div>
  </Sheet>;
}

/** Delivery challan (CGST Rule 55): only the new pieces, with signature lines. Not an invoice. */
export async function challan(s: RtShop, v: RtVisit, prod: (id: string) => { name: string; hsn?: string } | undefined = rtProduct, b: { name: string; gstin?: string; address?: string } = bizSig.value) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" }), rs = (n: number) => "Rs. " + Math.round(n).toLocaleString("en-IN");
  let y = 16; const T = (t: string, x: number, al: "left" | "right" = "left") => pdf.text(t, x, y, { align: al });
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(16); T("DELIVERY CHALLAN", 14); pdf.setFontSize(9); T(`No. DC-${v.d.replaceAll("-", "")}-${s.id.slice(0, 4).toUpperCase()}`, 196, "right");
  y += 6; pdf.setFont("helvetica", "normal"); T(`${b.name}${b.gstin ? " · GSTIN " + b.gstin : ""}`, 14); T(`Date ${v.d}`, 196, "right");
  y += 5; T(b.address ?? "", 14); y += 8;
  pdf.setFont("helvetica", "bold"); T("To", 14); pdf.setFont("helvetica", "normal"); y += 5; T(s.legal || s.name, 14); y += 5;
  for (const t of [s.addr, s.gst ? "GSTIN " + s.gst : "", "Reason: goods sent for sale on approval (sale or return), not a sale"].filter(Boolean) as string[]) { T(t, 14); y += 5; }
  y += 3; pdf.setFont("helvetica", "bold"); T("Design", 14); T("HSN", 120); T("Pieces", 145, "right"); T("Price", 170, "right"); T("Value", 196, "right"); pdf.line(14, y + 2, 196, y + 2); y += 7; pdf.setFont("helvetica", "normal");
  const lines = v.rows.filter((r) => r.add).sort((a, c) => (prod(a.p)?.name ?? "").localeCompare(prod(c.p)?.name ?? ""));
  for (const r of lines) { if (y > 260) { pdf.addPage(); y = 16; } const p = prod(r.p); T((p?.name ?? "").slice(0, 60), 14); T(p?.hsn ?? "", 120); T(String(r.add), 145, "right"); T(rs(r.mrp), 170, "right"); T(rs(r.add * r.mrp), 196, "right"); y += 6; }
  pdf.line(14, y - 2, 196, y - 2); y += 3; pdf.setFont("helvetica", "bold"); T(`${lines.reduce((t, r) => t + r.add, 0)} pieces`, 145, "right"); T(rs(addValue(v)), 196, "right");
  y += 30; pdf.setFont("helvetica", "normal"); pdf.line(14, y, 80, y); pdf.line(130, y, 196, y); y += 5; T(`For ${b.name}`, 14); T("Received by (shop sign & stamp)", 130);
  pdf.save(`Challan ${s.name} ${v.d}.pdf`);
}

/** Product photo → small square JPEG for the PDF (jsPDF takes JPEG/PNG only; stored photos can be WebP). */
const jpeg = (src?: string) => new Promise<string | null>((done) => {
  if (!src) return done(null);
  const i = new Image(); i.onerror = () => done(null);
  i.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 160; const g = c.getContext("2d")!, k = Math.max(160 / i.width, 160 / i.height);
    g.fillStyle = "white"; g.fillRect(0, 0, 160, 160); g.drawImage(i, (160 - i.width * k) / 2, (160 - i.height * k) / 2, i.width * k, i.height * k); done(c.toDataURL("image/jpeg", 0.8)); };
  i.src = src;
});
const rs = (n: number) => "Rs. " + Math.round(n).toLocaleString("en-IN");

/** A4 page with our name, the shop and the title; returns the pdf and a cursor. */
async function doc(title: string, s: RtShop, d: string) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" }), b = bizSig.value;
  const c = { y: 16, T: (t: string, x: number, al: "left" | "right" = "left") => pdf.text(t, x, c.y, { align: al }) };
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(15); c.T(title, 14); pdf.setFontSize(9); c.T(`Date ${d}`, 196, "right");
  c.y += 6; pdf.setFont("helvetica", "normal"); c.T(`${b.name}${b.gstin ? " · GSTIN " + b.gstin : ""}`, 14); c.y += 5; if (b.address) { c.T(b.address, 14); c.y += 5; }
  c.y += 2; pdf.setFont("helvetica", "bold"); c.T(`Shop: ${s.legal || s.name}`, 14); pdf.setFont("helvetica", "normal"); c.y += 5;
  if (s.addr) { c.T(s.addr, 14); c.y += 5; }
  c.y += 3; return { pdf, c };
}
const signs = (pdf: import("jspdf").jsPDF, c: { y: number; T: (t: string, x: number, al?: "left" | "right") => unknown }, s: RtShop) => {
  if (c.y > 255) { pdf.addPage(); c.y = 20; }
  c.y += 22; pdf.line(14, c.y, 80, c.y); pdf.line(130, c.y, 196, c.y); c.y += 5; c.T(`For ${bizSig.value.name}`, 14); c.T(`For ${s.name} (sign & stamp)`, 130);
};

/** Handed to the shop at every visit: per design what was there, sold, damaged, taken back, delivered, and what they hold now, with photos and value. */
export async function stockPdf(s: RtShop, v: RtVisit) {
  const { pdf, c } = await doc("STOCK STATEMENT", s, v.d);
  const lines = [...v.rows].sort((a, b) => byName(a.p, b.p)), pics = await Promise.all(lines.map((r) => jpeg(rtProduct(r.p)?.photo)));
  const head = () => { pdf.setFont("helvetica", "bold"); pdf.setFontSize(8);
    ([["Design", 30, "left"], ["Price", 104], ["Was", 116], ["Sold", 127], ["Dmg", 138], ["Back", 149], ["New", 160], ["Now", 172], ["Value", 196]] as [string, number, ("left" | "right")?][]).forEach(([t, x, al]) => c.T(t, x, al ?? "right"));
    pdf.line(14, c.y + 2, 196, c.y + 2); c.y += 4; pdf.setFont("helvetica", "normal"); };
  head();
  lines.forEach((r, i) => {
    if (c.y > 268) { pdf.addPage(); c.y = 16; head(); }
    const now = r.left + r.add, top = c.y; c.y += 8;
    if (pics[i]) pdf.addImage(pics[i]!, "JPEG", 14, top + 1, 12, 12);
    pdf.text(pdf.splitTextToSize(rtProduct(r.p)?.name ?? "Removed design", 66).slice(0, 2), 30, c.y);
    c.T(rs(r.mrp), 104, "right"); [r.was, soldOf(r), r.dmg, r.back, r.add].forEach((n, k) => c.T(n ? String(n) : "-", [116, 127, 138, 149, 160][k], "right"));
    pdf.setFont("helvetica", "bold"); c.T(String(now), 172, "right"); c.T(rs(now * r.mrp), 196, "right"); pdf.setFont("helvetica", "normal");
    c.y = top + 14; pdf.setDrawColor(220); pdf.line(14, c.y, 196, c.y); pdf.setDrawColor(0);
  });
  const t = (f: (r: RtRow) => number) => lines.reduce((a, r) => a + f(r), 0);
  c.y += 7; pdf.setFontSize(9);
  for (const [k, val] of [["Sold since last visit", `${t(soldOf)} pcs · ${rs(soldValue(v))}`], ["Damaged, back to us", `${t((r) => r.dmg)} pcs`], ["Taken back by us", `${t((r) => r.back)} pcs`], ["Delivered today", `${t((r) => r.add)} pcs · ${rs(addValue(v))}`]] as const) { c.T(k, 14); c.T(val, 196, "right"); c.y += 5; }
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(11); c.y += 1; c.T("Stock with the shop now", 14); c.T(`${t((r) => r.left + r.add)} pcs · ${rs(t((r) => (r.left + r.add) * r.mrp))}`, 196, "right");
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8); c.y += 6; c.T("Goods on sale or return. Was = on shelf after our last visit; Now = on shelf after this visit. Prices are the shop selling price.", 14);
  signs(pdf, c, s); pdf.save(`Stock ${s.name} ${v.d}.pdf`);
}

/** What the shop owes: every visit's sales, the shop's margin, payments, balance. */
export async function settlePdf(s: RtShop) {
  const { pdf, c } = await doc("ACCOUNT STATEMENT", s, today());
  const row = (cells: [string, number, ("left" | "right")?][], bold = false) => { if (c.y > 275) { pdf.addPage(); c.y = 16; } pdf.setFont("helvetica", bold ? "bold" : "normal"); cells.forEach(([t, x, al]) => c.T(t, x, al ?? "right")); c.y += 5; };
  pdf.setFontSize(9); row([["Visit", 14, "left"], ["Design", 36, "left"], ["Sold", 140], ["Price", 166], ["Value", 196]], true); pdf.line(14, c.y - 3, 196, c.y - 3);
  for (const v of [...s.visits].reverse()) {
    const sold = v.rows.filter((r) => soldOf(r) > 0).sort((a, b) => byName(a.p, b.p)); if (!sold.length) continue;
    sold.forEach((r, i) => row([[i ? "" : v.d, 14, "left"], [(rtProduct(r.p)?.name ?? "Removed design").slice(0, 55), 36, "left"], [String(soldOf(r)), 140], [rs(r.mrp), 166], [rs(soldOf(r) * r.mrp), 196]]));
    row([["", 14, "left"], [`Our amount for this visit (after ${s.margin}% shop margin)`, 36, "left"], [rs(ourShare(s, v)), 196]], true); c.y += 1;
  }
  const sold = s.visits.reduce((t, v) => t + soldValue(v), 0), ours = s.visits.reduce((t, v) => t + ourShare(s, v), 0), paid = s.pays.reduce((t, p) => t + p.a, 0);
  c.y += 3; pdf.line(14, c.y - 3, 196, c.y - 3);
  row([["Total sold", 14, "left"], [rs(sold), 196]]); row([[`Shop margin ${s.margin}%`, 14, "left"], ["- " + rs(sold - ours), 196]]); row([["Our amount", 14, "left"], [rs(ours), 196]], true);
  if (s.pays.length) { c.y += 2; row([["Payments received", 14, "left"]], true); s.pays.forEach((p) => row([[`${p.d} · ${p.m}`, 20, "left"], ["- " + rs(p.a), 196]])); }
  c.y += 2; pdf.setFontSize(12); row([[ours - paid >= 0 ? "Balance to pay" : "Paid in advance", 14, "left"], [rs(Math.abs(ours - paid)), 196]], true);
  pdf.setFontSize(9); signs(pdf, c, s); pdf.save(`Account ${s.name} ${today()}.pdf`);
}
