/** Shop Retail: our products kept in shops on sale-or-return. Each month we count what is left; the rest is worked out. */
import { signal } from "@preact/signals";
import { nowStamp, persisted, today, uid } from "./store";

/** `shop`: the shop this design belongs to (stock is per shop). Older designs have none and show in every shop that holds them. */
export type RtProduct = { id: string; shop?: string; name: string; cat?: string; mrp: number; /** price in a given shop (shop id → ₹); absent = mrp */ px?: Record<string, number>; cost?: number; hsn?: string; gst?: number; photo?: string; off?: boolean; note?: string; /** library: pieces to give this shop at a visit */ qty?: number; /** copied from this shared design when first edited in its shop */ from?: string };
/** One design at one visit. `mrp` is the shop's price on that day, so past visits keep their numbers. */
export type RtRow = { p: string; was: number; left: number; dmg: number; back: number; add: number; mrp: number };
/** st: 0 shop to check · 1 shop said OK · 2 slip signed */
export type RtVisit = { id: string; d: string; st: 0 | 1 | 2; rows: RtRow[]; note?: string; signedBy?: string };
/** `moneyId`: its entry in Mauny. `todo`: saved by someone without Mauny, so the owner still has to add it there. */
export type RtPay = { id: string; d: string; a: number; m: string; moneyId?: string; todo?: boolean };
export type RtReg = "Regular" | "Composition" | "Unregistered";
export type RtShop = {
  id: string; name: string; area: string; margin: number; owner?: string; phone?: string; email?: string; addr?: string; notes?: string; logo?: string;
  reg: RtReg; gst?: string; legal?: string; /** two-digit GST state code */ stc?: string; since: string;
  /** on the shelf now: product id → pieces */ shelf: Record<string, number>; visits: RtVisit[]; pays: RtPay[];
};

export const rtProductsSig = persisted<RtProduct[]>("retailProducts", []);
export const rtShopsSig = persisted<RtShop[]>("retailShops", []);
export const rtCatsSig = persisted<string[]>("retailCats", []);
/** Written by the shop login (shop_log, shop_sold, request_password in the database), except `reset`, written here when the owner sets a new password.
    `sold`: n pieces of design p since the visit named in `visit`; n is −1 when the shop takes a tap back. */
export type RtLog = { id: string; shop: string; ev: "opened" | "ok" | "problem" | "sold" | "password" | "reset"; visit?: string; p?: string; n?: number; note?: string; by: string; at: string };
export const rtLogSig = persisted<RtLog[]>("retailLog", []);

export const OUR_STATE = "24";
export const rtProduct = (id: string) => rtProductsSig.value.find((p) => p.id === id);
/** The price this shop sells the design at today. Applies to everything on its shelf, old pieces too. */
export const priceIn = (s: RtShop, id: string) => { const p = rtProduct(id); return p ? p.px?.[s.id] ?? p.mrp : 0; };
export const soldOf = (r: RtRow) => Math.max(0, r.was - r.left - r.dmg - r.back);
export const soldValue = (v: RtVisit) => v.rows.reduce((t, r) => t + soldOf(r) * r.mrp, 0);
export const addValue = (v: RtVisit) => v.rows.reduce((t, r) => t + r.add * r.mrp, 0);
export const shelfPieces = (s: RtShop) => Object.values(s.shelf).reduce((a, b) => a + b, 0);
export const shelfValue = (s: RtShop) => Object.entries(s.shelf).reduce((t, [p, q]) => t + q * priceIn(s, p), 0);
/** Our part of what the shop sold: the shop keeps its margin. */
export const ourShare = (s: RtShop, v: RtVisit) => soldValue(v) * (1 - s.margin / 100);
export const toCollect = (s: RtShop) => s.visits.reduce((t, v) => t + ourShare(s, v), 0) - s.pays.reduce((t, p) => t + p.a, 0);
export const totals = (s: RtShop) => s.visits.reduce((t, v) => { for (const r of v.rows) { t.sold += soldOf(r); t.dmg += r.dmg; t.back += r.back; } return t; }, { sold: 0, dmg: 0, back: 0 });

const GC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** GSTIN: 15 characters with a base-36 check digit at the end. */
export function gstinOk(g: string) {
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return false;
  let t = 0; for (let i = 0; i < 14; i++) { const p = GC.indexOf(g[i]) * (i % 2 ? 2 : 1); t += Math.floor(p / 36) + (p % 36); }
  return GC[(36 - (t % 36)) % 36] === g[14];
}

/** This shop's designs: its own, plus older shared ones it holds or held. */
export const shopProducts = (s: RtShop) => {
  const held = new Set([...Object.keys(s.shelf), ...s.visits.flatMap((v) => v.rows.map((r) => r.p))]);
  const copied = new Set(rtProductsSig.value.filter((p) => p.shop === s.id && p.from).map((p) => p.from));
  return rtProductsSig.value.filter((p) => p.shop === s.id || (!p.shop && held.has(p.id) && !copied.has(p.id)));
};
/** Edit a design's name, price or photo in one shop only. An older design shared between shops is first copied into
    this shop (its shelf count moves to the copy), so no other shop and no past visit changes. Returns the id to use. */
export function editInShop(s: RtShop, id: string, x: { name: string; mrp: number; photo?: string; qty?: number; off?: boolean }): string {
  const p = rtProduct(id);
  if (!p) { putProduct({ id, shop: s.id, gst: 18, ...x }); return id; }
  if (p.shop === s.id) { putProduct({ ...p, ...x }); return id; }
  const n: RtProduct = { ...p, ...x, id: uid(), shop: s.id, from: p.id, px: undefined };
  putProduct(n);
  const cur = rtShopsSig.value.find((y) => y.id === s.id) ?? s;
  if (id in cur.shelf) { const { [id]: q, ...rest } = cur.shelf; putShop({ ...cur, shelf: { ...rest, [n.id]: q } }); }
  return n.id;
}

export const putShop = (s: RtShop) => (rtShopsSig.value = rtShopsSig.value.some((x) => x.id === s.id) ? rtShopsSig.value.map((x) => (x.id === s.id ? s : x)) : [s, ...rtShopsSig.value]);
export const putProduct = (p: RtProduct) => (rtProductsSig.value = rtProductsSig.value.some((x) => x.id === p.id) ? rtProductsSig.value.map((x) => (x.id === p.id ? p : x)) : [p, ...rtProductsSig.value]);
export const newShop = (): RtShop => ({ id: uid(), name: "", area: "", margin: 30, reg: "Regular", stc: OUR_STATE, since: today(), shelf: {}, visits: [], pays: [] });

/** Save a visit: the shelf becomes left + added. A new shop just gets its first pieces (was = 0).
 * `id` = correct the latest visit in place (its date and note stay; the shop has to check it again). */
export function saveVisit(s: RtShop, rows: (Omit<RtRow, "mrp"> & { mrp?: number })[], d = today(), id?: string): RtShop {
  const priced = rows.filter((r) => r.was || r.add).map((r) => ({ ...r, mrp: r.mrp ?? priceIn(s, r.p) }));
  const shelf: Record<string, number> = {};
  for (const r of priced) { const q = r.left + r.add; if (q > 0) shelf[r.p] = q; }
  const visits = id ? s.visits.map((x) => (x.id === id ? { ...x, rows: priced, st: 0 as const, signedBy: undefined } : x)) : [{ id: uid(), d, st: 0 as const, rows: priced }, ...s.visits];
  const n = { ...s, shelf, visits };
  putShop(n); return n;
}

/* ── Between visits: what the shop itself says it sold. Only a visit count changes the shelf and the money. ── */
export const addRtLog = (x: Omit<RtLog, "id" | "at">) => { rtLogSig.value = [{ ...x, id: uid(), at: `${nowStamp()}:${String(new Date().getSeconds()).padStart(2, "0")}` }, ...rtLogSig.value]; };
/** Pieces the shop marked sold since the latest visit: design id → pieces, never more than were on the shelf. */
export function reportedOf(s: RtShop, log: RtLog[]): Record<string, number> {
  const since = s.visits[0]?.id, r: Record<string, number> = {};
  if (since) for (const l of log) if (l.ev === "sold" && l.shop === s.id && l.visit === since && l.p) r[l.p] = (r[l.p] ?? 0) + (l.n ?? 1);
  for (const p in r) r[p] = Math.min(Math.max(0, r[p]), s.shelf[p] ?? 0);
  return r;
}
export type StockRow = { p: string; /** at the last visit */ q: number; /** marked sold since */ told: number; now: number; state: "ok" | "low" | "out"; /** last time new pieces came */ came?: string };
/** Today's shelf: last count minus what the shop marked sold. Designs that had sold out by the last visit stay listed as out. */
export function stockNow(s: RtShop, log: RtLog[]): StockRow[] {
  const told = reportedOf(s, log), last = s.visits[0]?.rows ?? [];
  const gone = last.filter((r) => soldOf(r) > 0 && !r.back && !(s.shelf[r.p] > 0)).map((r) => r.p);
  return [...new Set([...Object.keys(s.shelf), ...gone])].map((p) => {
    const q = s.shelf[p] ?? 0, t = told[p] ?? 0, now = q - t;
    return { p, q, told: t, now, state: now <= 0 ? "out" as const : now * 4 <= q ? "low" as const : "ok" as const, came: s.visits.find((v) => v.rows.some((r) => r.p === p && r.add > 0))?.d };
  });
}
/** The shop asked for a new password and the owner has not set one since. */
export const wantsPassword = (shop: string, log: RtLog[]) => {
  const at = (ev: RtLog["ev"]) => log.reduce((m, l) => (l.shop === shop && l.ev === ev && l.at > m ? l.at : m), "");
  return at("password") > at("reset");
};
/** The shop says the latest count is wrong, and nobody has settled it. */
export const disputed = (s: RtShop, log: RtLog[]) => {
  const v = s.visits[0]; if (!v || v.st > 0) return undefined;
  const a = log.filter((l) => l.shop === s.id && l.visit === v.id && (l.ev === "ok" || l.ev === "problem")).sort((x, y) => y.at.localeCompare(x.at))[0];
  return a?.ev === "problem" ? a : undefined;
};
/** Opens this shop, on this tab, when Shop Retail shows (from an alert). */
export type ShopTab = "stock" | "visits" | "money" | "log";
export const openShopSig = signal<{ id: string; tab?: ShopTab } | null>(null);
/** What needs a person in the shops. Hidden designs are not for refilling. */
export function shopAlerts(owner: boolean, money: boolean): { t: "danger" | "warn" | "info"; text: string; href: string; shop: { id: string; tab?: ShopTab } }[] {
  const log = rtLogSig.value;
  return rtShopsSig.value.flatMap((s) => {
    const rows = stockNow(s, log).filter((r) => !rtProduct(r.p)?.off), out = rows.filter((r) => r.state === "out").length, told = rows.reduce((t, r) => t + r.told, 0);
    const bad = disputed(s, log), todo = s.pays.filter((p) => p.todo).reduce((t, p) => t + p.a, 0), at = (tab?: ShopTab) => ({ href: "/retail", shop: { id: s.id, tab } });
    return [
      owner && wantsPassword(s.id, log) && { t: "danger" as const, text: `${s.name} asked for a new password`, ...at("log") },
      bad && { t: "danger" as const, text: `${s.name} says the count is wrong: ${bad.note ?? ""}`, ...at("visits") },
      out > 0 && { t: "warn" as const, text: `${s.name}: ${out} design${out > 1 ? "s" : ""} sold out`, ...at() },
      money && todo > 0 && { t: "warn" as const, text: `${s.name}: ₹${todo.toLocaleString("en-IN")} received, not in Mauny yet`, ...at("money") },
      told > 0 && { t: "info" as const, text: `${s.name} marked ${told} pcs sold`, ...at() },
    ].filter((x) => !!x);
  });
}
