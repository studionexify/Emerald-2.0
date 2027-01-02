/* The shop owner's own page, in their language. Four things: what is on the shelf, what came, what sold, and the account with Nexify. */
import { signal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { inr } from "../data";
import { cloudSignIn, cloudSignOut, cloudEnabled, shopRpc } from "../data/sync";
import { login, logout, me, setShopDoor } from "../data/auth";
import { addValue, ourShare, soldOf, soldValue, stockNow, toCollect, type RtVisit } from "../data/retail";
import { answerCount, localPortal, logOpened, markSold, requestPassword, setShopPassword, type Portal } from "../data/shop";
import { navigate } from "../router";
import { Icon, Sheet } from "../ui";
import { Lightbox } from "../ui/media";
import { toast, ToastHost } from "../ui/toast";
import { LANGS, LOCALE, WORDS, type Lang, type Words } from "./shop-words";

/* Kept outside Emerald's own saved data, so signing out does not forget the language. */
const store = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k) ?? ""; localStorage.setItem(k, v); } catch {} return ""; };
const langSig = signal<Lang>((() => { const l = store("shopLang"); return l in LANGS ? (l as Lang) : "en"; })());
const w = (k: keyof Words, x: Record<string, string | number> = {}) => WORDS[langSig.value][k].replace(/\{(\w)\}/g, (_, n) => String(x[n] ?? ""));
const day = (d?: string) => (d ? new Date(d + "T00:00").toLocaleDateString(LOCALE[langSig.value], { day: "numeric", month: "short", year: Date.now() - +new Date(d) < 300 * 864e5 ? undefined : "numeric", numberingSystem: "latn" }) : "");
const month = (m: string) => new Date(m + "-01T00:00").toLocaleDateString(LOCALE[langSig.value], { month: "long", year: "numeric", numberingSystem: "latn" });

const btn = "min-h-12 px-4 rounded-xl text-head font-semibold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-50";
const main = `${btn} bg-acc text-on-acc`, plain = `${btn} border border-line bg-c0 text-c4`;
const box = "w-full h-12 px-3 rounded-xl border border-line bg-c0 text-c4 text-head outline-none focus:border-acc";
const card = "rounded-2xl border border-line bg-c0";

function Langs() {
  return <div role="group" aria-label={w("language")} class="grid grid-cols-3 gap-2">{(Object.keys(LANGS) as Lang[]).map((l) => <button key={l} type="button" lang={l} aria-pressed={langSig.value === l}
    onClick={() => { langSig.value = l; store("shopLang", l); }} class={`min-h-11 px-1 rounded-xl border text-body font-semibold cursor-pointer ${langSig.value === l ? "border-acc bg-acc-bg text-acc" : "border-line bg-c0 text-c3"}`}>{LANGS[l]}</button>)}</div>;
}
function Secret({ label, value, on, auto }: { label: string; value: string; on: (v: string) => void; auto: "current-password" | "new-password" }) {
  const [see, setSee] = useState(false);
  return <label class="grid gap-1"><span class="text-body text-c3">{label}</span><span class="relative block">
    <input class={`${box} pr-12`} {...({ type: see ? "text" : "password" } as object)} autocomplete={auto} autocapitalize="none" value={value} onInput={(e) => on(e.currentTarget.value)} required />
    <button type="button" aria-label={w("show")} aria-pressed={see} onClick={() => setSee(!see)} class={`absolute right-0 top-0 w-12 h-12 grid place-items-center cursor-pointer ${see ? "text-acc" : "text-c2"}`}><Icon name="eye" size={19} /></button></span></label>;
}
const Centre = ({ children }: { children: ComponentChildren }) => <main lang={langSig.value} class="min-h-dvh grid place-items-center bg-canvas px-5 py-8"><div class="w-full max-w-[360px] grid gap-4">{children}</div></main>;

/** The shop's sign-in page: language first, then name and password. */
export function ShopSignIn() {
  const [u, setU] = useState(""), [p, setP] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [lost, setLost] = useState(false);
  const submit = async (e: Event) => {
    e.preventDefault(); if (busy) return; setBusy(true); setMsg("");
    try {
      if (lost) { await requestPassword(u); setMsg(w("asked")); }
      else { const bad = cloudEnabled ? await cloudSignIn(u, p) : login(u, p); if (bad) setMsg(/fetch|network/i.test(bad) ? w("noNet") : w("badLogin")); else setShopDoor(true); }
    } catch { setMsg(w("noNet")); }
    setBusy(false);
  };
  return <Centre>
    <div class="text-center grid gap-1 justify-items-center"><span class="w-14 h-14 rounded-2xl bg-acc text-on-acc grid place-items-center"><Icon name="shop" size={28} /></span><h1 class="t-title">Studio Nexify</h1></div>
    <Langs />
    <form onSubmit={submit} class="grid gap-3">
      {lost && <p class="text-body text-c3">{w("forgotHow")}</p>}
      <label class="grid gap-1"><span class="text-body text-c3">{w("user")}</span><input class={box} autocomplete="username" autocapitalize="none" spellcheck={false} value={u} onInput={(e) => setU(e.currentTarget.value)} required /></label>
      {!lost && <Secret label={w("pw")} value={p} on={setP} auto="current-password" />}
      <button class={main} disabled={busy}>{lost ? w("ask") : w("signIn")}</button>
      <p role="status" class={`text-body text-center font-medium min-h-5 ${lost ? "text-grn" : "text-red"}`}>{msg}</p>
    </form>
    <button type="button" class="min-h-11 text-body font-semibold text-acc cursor-pointer" onClick={() => { setLost(!lost); setMsg(""); }}>{lost ? w("signIn") : w("forgot")}</button>
    <button type="button" class="min-h-11 text-meta text-c2 cursor-pointer" onClick={() => { setShopDoor(false); navigate("/"); }}>{w("staff")}</button>
  </Centre>;
}

function PasswordForm({ first, shop, done }: { first?: boolean; shop: string; done: () => void }) {
  const [old, setOld] = useState(""), [a, setA] = useState(""), [b, setB] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e: Event) => {
    e.preventDefault(); if (busy) return;
    if (a.length < 8) return setMsg(w("short"));
    if (a !== b) return setMsg(w("differ"));
    setBusy(true); const r = await setShopPassword(a, first ? undefined : old, shop).catch(() => "fail" as const); setBusy(false);
    if (r) return setMsg(r === "old" ? w("oldBad") : w("noNet"));
    toast(w("saved")); done();
  };
  return <form onSubmit={submit} class="grid gap-3">
    {!first && <Secret label={w("oldPw")} value={old} on={setOld} auto="current-password" />}
    <Secret label={w("newPw")} value={a} on={setA} auto="new-password" /><Secret label={w("again")} value={b} on={setB} auto="new-password" />
    {msg && <p role="alert" class="text-body font-medium text-red">{msg}</p>}
    <button class={main} disabled={busy}>{w("save")}</button>
  </form>;
}

type Tab = "stock" | "received" | "sold" | "account";
const TABS: [Tab, string][] = [["stock", "box"], ["received", "truck"], ["sold", "cash"], ["account", "wallet"]];

/** `look`: the owner looking at the page from Shop Retail. Nothing can be pressed for the shop there. */
export default function ShopPortal({ look, onClose }: { look?: string; onClose?: () => void }) {
  const mine = look ?? me.value?.shop_id ?? "", remote = cloudEnabled && !look;
  const [far, setFar] = useState<Portal | null | undefined>(undefined), [err, setErr] = useState(false), [tab, setTab] = useState<Tab>("stock"), [set, setSet] = useState(false);
  const d = remote ? far : localPortal(mine);
  const load = () => shopRpc<Portal | null>("shop_portal").then((x) => { setFar(x); setErr(false); }, () => setErr(true));
  useEffect(() => {
    if (!look) logOpened(mine);
    if (!remote) return;
    load(); const back = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", back); return () => document.removeEventListener("visibilitychange", back);
  }, []);
  const act = async (f: () => Promise<unknown> | unknown, then?: () => void) => { if (look) return toast("You are only looking. The shop presses this in its own login."); try { await f(); if (remote) await load(); then?.(); } catch { toast(w("noNet")); } };
  const leave = () => (look ? onClose?.() : cloudEnabled ? cloudSignOut() : logout());
  if (remote && err && !far) return <Centre><p class="text-head text-center">{w("noNet")}</p><button class={main} onClick={load}>{w("again2")}</button><button class={plain} onClick={leave}>{w("signOut")}</button></Centre>;
  if (d === undefined) return <Centre><div class="h-40 rounded-2xl bg-c1 animate-pulse" role="status" aria-label="…" /></Centre>;
  if (!d) return <Centre><p class="text-head text-center">{w("notReady")}</p><button class={main} onClick={leave}>{w("signOut")}</button></Centre>;
  if (d.must && !look) return <Centre><Langs /><div><h1 class="t-title">{w("choose")}</h1><p class="text-body text-c3 mt-1">{w("chooseWhy")}</p></div><PasswordForm first shop={mine} done={() => { if (remote) load(); }} /><ToastHost /></Centre>;
  const s = d.shop, due = Math.round(toCollect(s));
  return <div lang={langSig.value} class={`bg-canvas flex flex-col overflow-hidden ${look ? "fixed inset-0 z-40" : "h-dvh"}`}>
    {look && <div class="shrink-0 bg-amb-bg text-amb text-body font-medium px-3 py-1 flex items-center gap-2"><span class="flex-1 min-w-0">This is what {s.name} sees</span><button type="button" onClick={onClose} class="min-h-10 px-3 font-semibold underline cursor-pointer">Back to Emerald</button></div>}
    <header class="shrink-0 bg-c0 border-b border-line"><div class="w-full max-w-[560px] mx-auto px-4 pt-2 pb-3 grid gap-2">
      <div class="flex items-center gap-3">
        {s.logo ? <img src={s.logo} alt="" class="w-9 h-9 rounded-lg object-cover" /> : <span class="w-9 h-9 rounded-lg bg-acc-bg text-acc grid place-items-center"><Icon name="shop" size={19} /></span>}
        <h1 class="flex-1 min-w-0 text-fig font-semibold truncate">{s.name}</h1>
        <button type="button" aria-label={w("settings")} onClick={() => setSet(true)} class="w-11 h-11 -mr-2 grid place-items-center rounded-xl text-c3 cursor-pointer hover:bg-c1"><Icon name="settings" size={21} /></button>
      </div>
      <button type="button" onClick={() => setTab("account")} class={`flex items-center justify-between gap-3 min-h-12 px-4 rounded-xl cursor-pointer text-left ${due > 0 ? "bg-acc text-on-acc" : "bg-acc-bg text-acc"}`}>
        <span class="text-head font-medium">{due > 0 ? w("toPay") : due < 0 ? w("extra") : w("noPay")}</span>{due !== 0 && <b class="num text-big">{inr(Math.abs(due))}</b>}</button>
    </div></header>
    <main class="flex-1 min-h-0 overflow-y-auto overscroll-contain"><div key={tab} class="w-full max-w-[560px] mx-auto p-3 pb-6 grid gap-3 content-start">
      {tab === "stock" && <Stock d={d} undo={(p) => act(() => markSold(d, p, -1))} sell={(p, name) => act(() => markSold(d, p, 1), () => toast(w("soldMsg", { n: name }), () => act(() => markSold(d, p, -1)), w("undo")))} />}
      {tab === "received" && <Received d={d} answer={(v, ok, note) => act(() => answerCount(d, v, ok, note))} />}
      {tab === "sold" && <Sold d={d} />}
      {tab === "account" && <Account d={d} />}
    </div></main>
    <nav aria-label="Menu" class="shrink-0 bg-c0 border-t border-line pb-[env(safe-area-inset-bottom)]"><div class="w-full max-w-[560px] mx-auto grid grid-cols-4">
      {TABS.map(([k, ic]) => <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)} class={`min-h-16 px-0.5 py-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${tab === k ? "text-acc" : "text-c2"}`}>
        <span class={`px-4 py-1 rounded-full ${tab === k ? "bg-acc-bg" : ""}`}><Icon name={ic} size={22} /></span><span class={`text-meta leading-tight text-center ${tab === k ? "font-semibold" : ""}`}>{w(k)}</span></button>)}
    </div></nav>
    {set && <Settings d={d} look={!!look} leave={leave} close={() => setSet(false)} />}
    {!look && <ToastHost dock />}
  </div>;
}

function Settings({ d, look, leave, close }: { d: Portal; look: boolean; leave: () => void; close: () => void }) {
  const [pw, setPw] = useState(false);
  return <Sheet title={pw ? w("changePw") : w("settings")} onClose={close}>{pw ? <PasswordForm shop={d.shop.id} done={close} /> : <div class="grid gap-3">
    <Langs />
    {!look && <><button type="button" class={plain} onClick={() => setPw(true)}>{w("changePw")}</button><button type="button" class={plain} onClick={leave}>{w("signOut")}</button></>}
  </div>}</Sheet>;
}

const prodOf = (d: Portal, id: string) => d.products.find((p) => p.id === id);
const None = () => <p class="text-head text-c2 text-center py-12">{w("nothing")}</p>;
function Pic({ src, name, size }: { src?: string; name: string; size: number }) {
  const [big, setBig] = useState(false), st = { width: `${size}px`, height: `${size}px` };
  return src ? <><button type="button" aria-label={name} onClick={() => setBig(true)} class="shrink-0 !min-h-0 p-0 cursor-zoom-in"><img src={src} alt="" loading="lazy" class="rounded-xl object-cover" style={st} /></button>{big && <Lightbox v={src} alt={name} onClose={() => setBig(false)} />}</>
    : <span aria-hidden="true" class="shrink-0 rounded-xl bg-c1 text-c2 grid place-items-center text-fig font-semibold" style={st}>{name.slice(0, 1).toUpperCase()}</span>;
}
const Line = ({ l, v, strong, tone = "" }: { l: string; v: string; strong?: boolean; tone?: string }) => <div class={`flex items-baseline justify-between gap-3 py-2 ${strong ? "text-head font-semibold" : "text-body"} ${tone}`}><span>{l}</span><span class="num whitespace-nowrap">{v}</span></div>;

function Stock({ d, sell, undo }: { d: Portal; undo: (p: string) => void; sell: (p: string, name: string) => void }) {
  const [q, setQ] = useState("");
  const name = (p: string) => prodOf(d, p)?.name ?? "—";
  const all = stockNow(d.shop, d.log).sort((a, b) => Number(a.state === "out") - Number(b.state === "out") || name(a.p).localeCompare(name(b.p)));
  const rows = all.filter((r) => name(r.p).toLowerCase().includes(q.trim().toLowerCase()));
  if (!all.length) return <None />;
  return <>
    <div class="flex items-baseline justify-between gap-3 px-1 text-body text-c3"><b class="num text-c4">{all.reduce((t, r) => t + r.now, 0)} {w("pcs")}</b>{d.shop.visits[0] && <span>{w("counted", { d: day(d.shop.visits[0].d) })}</span>}</div>
    {all.length > 8 && <input type="search" class={box} placeholder={w("search")} aria-label={w("search")} value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
    <ul class={`${card} divide-y divide-line`}>{rows.map((r) => { const p = prodOf(d, r.p); return <li key={r.p} class={`flex items-center gap-3 p-3 ${r.state === "out" ? "bg-c1/60" : ""}`}>
      <Pic src={p?.photo} name={name(r.p)} size={innerWidth < 340 ? 44 : 60} />
      <div class="flex-1 min-w-0"><div class="text-head font-semibold leading-snug line-clamp-2">{name(r.p)}</div>
        <div class="text-body text-c3"><span class="num font-medium">{inr(p?.mrp ?? 0)}</span>{r.came && <> · {w("came", { d: day(r.came) })}</>}</div>
        {r.state === "low" && <div class="text-body font-medium text-amb">{w("low")}</div>}
        {r.told > 0 && <div class="flex flex-wrap items-center gap-x-3 text-body text-c3"><span>{w("youSold", { n: r.told })}</span><button type="button" aria-label={`${name(r.p)}: ${w("undo")}`} onClick={() => undo(r.p)} class="min-h-11 -my-1.5 font-semibold text-acc underline cursor-pointer">{w("undo")}</button></div>}</div>
      <div class="shrink-0 w-[76px] min-[340px]:w-[92px] grid gap-1.5 justify-items-center">
        {r.state === "out" ? <span class="text-body font-semibold text-red text-center">{w("out")}</span> : <>
          <span><b class="num text-big leading-none">{r.now}</b> <span class="text-meta text-c2">{w("pcs")}</span></span>
          <button type="button" aria-label={`${name(r.p)}: ${w("sell")}`} onClick={() => sell(r.p, name(r.p))} class="w-full min-h-11 px-1 rounded-xl bg-acc-bg text-acc text-body font-semibold cursor-pointer active:bg-acc active:text-on-acc">{w("sell")}</button></>}
      </div></li>; })}</ul>
    {!rows.length && <None />}
  </>;
}

function Received({ d, answer }: { d: Portal; answer: (v: string, ok: boolean, note?: string) => void }) {
  const [wrong, setWrong] = useState(false), [note, setNote] = useState("");
  const list = d.shop.visits.filter((v, i) => i === 0 || v.rows.some((r) => r.add || r.back || r.dmg));
  if (!list.length) return <None />;
  const slip = (v: RtVisit) => import("./Retail").then((m) => m.challan(d.shop, v, (id) => prodOf(d, id), d.biz));
  return <>{list.map((v) => {
    const sum = (k: "add" | "back" | "dmg") => v.rows.reduce((t, r) => t + r[k], 0), latest = v.id === d.shop.visits[0].id;
    const said = d.log.filter((l) => l.visit === v.id && (l.ev === "ok" || l.ev === "problem")).sort((a, b) => b.at.localeCompare(a.at))[0];
    return <details key={v.id} open={latest} class={`${card} px-4`}>
      <summary class="min-h-14 py-2 flex items-center gap-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden"><b class="flex-1 text-head">{day(v.d)}</b><span class="num text-head font-semibold">{sum("add") ? `+${sum("add")} ${w("pcs")}` : "—"}</span><span class="text-c2"><Icon name="down" size={17} /></span></summary>
      <div class="pb-3">
        <ul class="divide-y divide-line border-t border-line">{v.rows.filter((r) => r.add || r.back || r.dmg).map((r) => <li key={r.p} class="flex items-center gap-3 py-2">
          <Pic src={prodOf(d, r.p)?.photo} name={prodOf(d, r.p)?.name ?? "—"} size={44} />
          <div class="flex-1 min-w-0"><div class="text-body font-semibold line-clamp-2">{prodOf(d, r.p)?.name ?? "—"}</div><div class="num text-meta text-c3">{inr(r.mrp)}{r.back > 0 && ` · ${w("back")} ${r.back}`}{r.dmg > 0 && ` · ${w("broken")} ${r.dmg}`}</div></div>
          {r.add > 0 && <b class="num text-fig">+{r.add}</b>}</li>)}</ul>
        {addValue(v) > 0 && <div class="border-t border-line"><Line l={w("value")} v={inr(addValue(v))} strong /><button type="button" class={`${plain} w-full`} onClick={() => slip(v)}><Icon name="in" size={17} />{w("slip")}</button></div>}
        {said && <p class="text-body text-c3 mt-3">{said.ev === "ok" ? w("saidOk") : w("saidBad", { n: said.note ?? "" })}</p>}
        {latest && v.st === 0 && said?.ev !== "ok" && (wrong ? <form class="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); answer(v.id, false, note.trim()); setWrong(false); setNote(""); }}>
          <label class="grid gap-1 text-body text-c3">{w("what")}<textarea class={`${box} !h-20 py-2`} maxLength={500} required value={note} onInput={(e) => setNote(e.currentTarget.value)} /></label>
          <div class="grid grid-cols-2 gap-2"><button type="button" class={plain} onClick={() => setWrong(false)}>{w("close")}</button><button class={main}>{w("send")}</button></div></form>
          : <div class="grid grid-cols-2 gap-2 mt-3"><button type="button" class={`${main} !px-2 leading-tight`} onClick={() => answer(v.id, true)}>{w("right")}</button><button type="button" class={`${plain} !px-2 leading-tight`} onClick={() => setWrong(true)}>{w("wrong")}</button></div>)}
      </div>
    </details>;
  })}</>;
}

function Sold({ d }: { d: Portal }) {
  const told = stockNow(d.shop, d.log).filter((r) => r.told > 0);
  const by = new Map<string, Map<string, { n: number; v: number }>>();
  for (const v of d.shop.visits) for (const r of v.rows) { const n = soldOf(r); if (!n) continue;
    const m = by.get(v.d.slice(0, 7)) ?? new Map(), x = m.get(r.p) ?? { n: 0, v: 0 }; m.set(r.p, { n: x.n + n, v: x.v + n * r.mrp }); by.set(v.d.slice(0, 7), m); }
  if (!told.length && !by.size) return <None />;
  const Group = ({ title, rows, soft }: { title: string; rows: { p: string; n: number; v: number }[]; soft?: boolean }) => <section class={`${card} px-4 ${soft ? "!border-dashed" : ""}`}>
    <div class="min-h-14 py-2 flex items-center gap-3"><h2 class="flex-1 min-w-0 text-head font-semibold leading-snug">{title}</h2><span class="num text-right shrink-0"><b class="block text-head">{inr(rows.reduce((t, r) => t + r.v, 0))}</b><span class="text-meta text-c2">{rows.reduce((t, r) => t + r.n, 0)} {w("pcs")}</span></span></div>
    <ul class="divide-y divide-line border-t border-line">{rows.sort((a, b) => b.n - a.n).map((r) => <li key={r.p} class="flex items-center gap-3 py-2"><Pic src={prodOf(d, r.p)?.photo} name={prodOf(d, r.p)?.name ?? "—"} size={44} />
      <span class="flex-1 min-w-0 text-body font-semibold line-clamp-2">{prodOf(d, r.p)?.name ?? "—"}</span><span class="num text-right shrink-0"><b class="text-head">{r.n} {w("pcs")}</b><span class="block text-meta text-c2">{inr(r.v)}</span></span></li>)}</ul></section>;
  return <>
    {told.length > 0 && <Group soft title={w("waiting")} rows={told.map((r) => ({ p: r.p, n: r.told, v: r.told * (prodOf(d, r.p)?.mrp ?? 0) }))} />}
    {[...by].sort((a, b) => b[0].localeCompare(a[0])).map(([m, rows]) => <Group key={m} title={month(m)} rows={[...rows].map(([p, x]) => ({ p, ...x }))} />)}
  </>;
}

function Account({ d }: { d: Portal }) {
  const s = d.shop, sold = s.visits.reduce((t, v) => t + soldValue(v), 0), ours = s.visits.reduce((t, v) => t + ourShare(s, v), 0), paid = s.pays.reduce((t, p) => t + p.a, 0), due = Math.round(ours - paid);
  const rows = [...s.visits.filter((v) => soldValue(v) > 0).map((v) => ({ id: v.id, d: v.d, l: w("sale"), a: ourShare(s, v) })), ...s.pays.map((p) => ({ id: p.id, d: p.d, l: w("pay"), a: -p.a }))].sort((a, b) => b.d.localeCompare(a.d));
  return <>
    <section class={`${card} px-4 py-1 divide-y divide-line`}>
      <Line l={w("total")} v={inr(sold)} /><Line l={w("yours", { n: s.margin })} v={`− ${inr(sold - ours)}`} tone="text-grn" /><Line l={w("ours")} v={inr(ours)} /><Line l={w("paid")} v={`− ${inr(paid)}`} />
      <Line strong l={due < 0 ? w("extra") : due ? w("toPay") : w("noPay")} v={due ? inr(Math.abs(due)) : "✓"} />
    </section>
    {rows.length > 0 && <section class={`${card} px-4`}><h2 class="text-head font-semibold py-3">{w("entries")}</h2>
      <ul class="divide-y divide-line border-t border-line">{rows.map((r) => <li key={r.id} class="flex items-center gap-3 py-2.5"><span class={`w-9 h-9 rounded-full grid place-items-center shrink-0 ${r.a < 0 ? "bg-grn-bg text-grn" : "bg-c1 text-c3"}`}><Icon name={r.a < 0 ? "check" : "cash"} size={17} /></span>
        <span class="flex-1 min-w-0"><b class="block text-body">{r.l}</b><span class="text-meta text-c2">{day(r.d)}</span></span><b class={`num text-head whitespace-nowrap ${r.a < 0 ? "text-grn" : ""}`}>{r.a < 0 ? "− " : ""}{inr(Math.abs(r.a))}</b></li>)}</ul></section>}
  </>;
}
