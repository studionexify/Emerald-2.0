/** Shop logins and what a shop's login can do. With the cloud, every read and write goes through the database's own shop functions; without it (the artifact), the same things happen on this device. */
import { bizSig } from "./biz";
import { addMoney, moneySig } from "./ledger";
import { changePassword, localShopLogin, usersSig } from "./auth";
import { adminUsers, cloudEnabled, shopPassword, shopRpc } from "./sync";
import { addRtLog, priceIn, putShop, reportedOf, rtLogSig, rtProduct, rtShopsSig, wantsPassword, type RtLog, type RtPay, type RtShop } from "./retail";

export type PortalProduct = { id: string; name: string; photo?: string; hsn?: string; mrp: number };
export type Portal = { shop: RtShop; biz: { name: string; gstin?: string; address?: string }; products: PortalProduct[]; log: RtLog[]; must?: boolean };

export const shopLogin = (shop: string) => usersSig.value.find((u) => u.role === "shop" && u.shop_id === shop);

/** What the shop's login shows, built from this device's records: the artifact, and the owner's own look at the page. */
export function localPortal(id: string): Portal | null {
  const shop = rtShopsSig.value.find((s) => s.id === id); if (!shop) return null;
  const ids = new Set([...Object.keys(shop.shelf), ...shop.visits.flatMap((v) => v.rows.map((r) => r.p))]);
  const products = [...ids].flatMap((p) => { const x = rtProduct(p); return x ? [{ id: p, name: x.name, photo: x.photo, hsn: x.hsn, mrp: priceIn(shop, p) }] : []; });
  return { shop, biz: bizSig.value, products, log: rtLogSig.value.filter((l) => l.shop === id), must: shopLogin(id)?.must };
}

export const markSold = async (d: Portal, p: string, n: 1 | -1) => {
  if (cloudEnabled) return shopRpc<void>("shop_sold", { p, n });
  const told = reportedOf(d.shop, rtLogSig.value)[p] ?? 0;
  if (told + n < 0 || told + n > (d.shop.shelf[p] ?? 0)) return;
  addRtLog({ shop: d.shop.id, ev: "sold", visit: d.shop.visits[0]?.id, p, n, by: shopLogin(d.shop.id)?.email ?? "" });
};
export const answerCount = async (d: Portal, visit: string, ok: boolean, note?: string) =>
  cloudEnabled ? shopRpc<void>("shop_log", { ev: ok ? "ok" : "problem", visit, note }) : addRtLog({ shop: d.shop.id, ev: ok ? "ok" : "problem", visit, note, by: shopLogin(d.shop.id)?.email ?? "" });
export const logOpened = (shop?: string) => { if (cloudEnabled) shopRpc("shop_log", { ev: "opened" }).catch(() => {}); else if (shop) addRtLog({ shop, ev: "opened", by: shopLogin(shop)?.email ?? "" }); };

/** "old" = the current password is wrong. */
export async function setShopPassword(next: string, cur?: string, shop?: string): Promise<"old" | "fail" | null> {
  if (cloudEnabled) return shopPassword(next, cur);
  if (cur !== undefined) return changePassword(cur, next) ? "old" : null;
  const u = shopLogin(shop!)!; localShopLogin(u.shop_id!, u.name, u.email, next);
  usersSig.value = usersSig.value.map((x) => (x.id === u.id ? { ...x, must: undefined } : x)); return null;
}
/** Says nothing about whether the username exists. */
export async function requestPassword(username: string) {
  if (cloudEnabled) return shopRpc<void>("request_password", { username });
  const u = usersSig.value.find((x) => x.role === "shop" && x.active && x.email.toLowerCase() === username.trim().toLowerCase());
  if (u?.shop_id && !wantsPassword(u.shop_id, rtLogSig.value)) addRtLog({ shop: u.shop_id, ev: "password", by: u.email });
}

/* ── owner side ── */
const WORDS = "mango lotus tiger river kite peacock sugar coconut marigold neem jasmine copper silver camel parrot rocket window garden pepper almond banana ginger honey lemon maple ocean planet rabbit saffron turtle velvet walnut".split(" ");
/** Easy to read out on the phone; works once, then the shop must choose its own. */
export const oneTimePassword = () => { const r = crypto.getRandomValues(new Uint32Array(2)); return `${WORDS[r[0] % WORDS.length]}-${1000 + (r[1] % 9000)}`; };
export const suggestUsername = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20).padEnd(3, "1");
/** Creates the shop's login, or puts a new one-time password on it. Returns an error text, or null. */
export async function giveLogin(s: RtShop, username: string, password: string): Promise<string | null> {
  const had = shopLogin(s.id);
  const e = !cloudEnabled ? localShopLogin(s.id, s.owner || s.name, username, password)
    : had ? await adminUsers({ action: "reset_password", user_id: had.id, password })
      : await adminUsers({ action: "create", name: s.owner || s.name, username, email: s.email ?? "", password, role: "shop", shop_id: s.id });
  if (!e) addRtLog({ shop: s.id, ev: "reset", by: "owner" });
  return e;
}

/** A shop's payment goes into a Mauny wallet once, and remembers its entry there. */
export function payToMauny(s: RtShop, pay: RtPay, account: string) {
  if (moneySig.value.some((m) => m.id === pay.moneyId)) return;
  const m = addMoney({ date: pay.d, account, kind: "receipt", amount: pay.a, note: `Shop · ${s.name}`, cat: "Customer payment", source: "shop_retail" });
  const done = { ...pay, moneyId: m.id, todo: undefined };
  putShop({ ...s, pays: s.pays.some((p) => p.id === pay.id) ? s.pays.map((p) => (p.id === pay.id ? done : p)) : [done, ...s.pays] });
}
