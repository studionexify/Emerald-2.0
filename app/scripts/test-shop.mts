import assert from "node:assert/strict";
import { register } from "node:module";
// the app's own files import each other without ".ts"
register("data:text/javascript," + encodeURIComponent(`export const resolve = (s, c, n) => n(s, c).catch((e) => s.startsWith(".") ? n(s + ".ts", c) : Promise.reject(e));`));
Object.assign(globalThis, { addEventListener() {}, location: { hash: "" }, document: { addEventListener() {} } });
const R = await import("../src/data/retail.ts"), { disputed, reportedOf, stockNow, toCollect, wantsPassword, gstinOk, newShop, soldOf, soldValue, ourShare } = R;
import type { RtShop, RtVisit } from "../src/data/retail.ts";
const v = { id: "v", d: "2027-01-01", st: 0, rows: [{ p: "a", was: 5, left: 2, dmg: 0, back: 0, add: 2, mrp: 100 }, { p: "b", was: 3, left: 0, dmg: 0, back: 0, add: 0, mrp: 50 }] };
const s: any = { id: "s", name: "S", margin: 30, shelf: { a: 4 }, visits: [v], pays: [] };
const L = (ev: string, x = {}) => ({ id: "", shop: "s", ev, by: "", at: "2027-01-02 10:00:00", ...x }) as any;
const sold = (n: number, visit = "v", p = "a") => L("sold", { n, visit, p });
// taps add up, can be taken back, and stop counting once the next visit is saved
assert.equal(reportedOf(s, [sold(1), sold(1), sold(-1), sold(3, "older")]).a, 1);
// never more than the shelf holds, never below zero, and only this shop's
assert.equal(reportedOf(s, [sold(9)]).a, 4);
assert.equal(reportedOf(s, [sold(-2)]).a, 0);
assert.equal(reportedOf(s, [{ ...sold(1), shop: "other" }]).a, undefined);
// what the shop marks never changes the money
const due = toCollect(s); stockNow(s, [sold(4)]); assert.equal(toCollect(s), due);
assert.deepEqual(stockNow(s, [sold(3)]).map((r) => [r.p, r.now, r.state]), [["a", 1, "low"], ["b", 0, "out"]]);
// a request stays open until the owner gives a password; a later one opens it again
const ask = L("password"), reset = L("reset", { at: "2027-01-02 10:05:00" });
assert.deepEqual([wantsPassword("s", [ask]), wantsPassword("s", [ask, reset]), wantsPassword("s", [ask, reset, L("password", { at: "2027-01-02 10:06:00" })])], [true, false, true]);
// "count is wrong" ends when the shop later says it is right
assert.ok(disputed(s, [L("problem", { visit: "v" })]));
assert.equal(disputed(s, [L("problem", { visit: "v" }), L("ok", { visit: "v", at: "2027-01-02 11:00:00" })]), undefined);
/* sums, moved here from the app, which ran them at every start */
{
  const s = { ...newShop(), id: "t", margin: 25 }, v: RtVisit = { id: "v", d: "", st: 0, rows: [{ p: "x", was: 10, left: 4, dmg: 1, back: 2, add: 5, mrp: 100 }] };
  assert.ok(soldOf(v.rows[0]) === 3 && soldValue(v) === 300 && ourShare(s, v) === 225, "retail sums");
  const st: RtShop = { ...s, shelf: { x: 9 }, visits: [v] }, L = (n: number, visit = "v") => ({ id: "", shop: "t", ev: "sold" as const, visit, p: "x", n, by: "", at: "" });
  assert.ok(reportedOf(st, [L(1), L(1), L(-1), L(5, "old")]).x === 1 && reportedOf(st, [L(1), L(20)]).x === 9 && !reportedOf(st, [L(-1)]).x, "marked sold");
  assert.ok(stockNow({ ...st, shelf: {}, visits: [{ ...v, rows: [{ ...v.rows[0], left: 0, back: 0, add: 0 }] }] }, [])[0].state === "out", "sold out");
  assert.ok(gstinOk("27AAPFU0939F1ZV") && !gstinOk("27AAPFU0939F1ZX"), "gstin check");
}
console.log("ok shop portal");
process.exit(0); // the store keeps a channel open
