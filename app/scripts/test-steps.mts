import assert from "node:assert/strict";
import { STAGE_ORDER, stepFrom } from "../src/data/flows.ts";
// every stored stage lands in exactly one step, so no order can disappear from Production
assert.deepEqual(STAGE_ORDER.map((s) => stepFrom(s, false)), ["quote", "print", "ready", "ready", "ready", "ready", "done"]);
assert.equal(stepFrom("po", false), "quote");
// prints only matter while the order is in production
assert.deepEqual([stepFrom("production", true), stepFrom("packing", true), stepFrom("archived", true)], ["printing", "ready", "done"]);
console.log("ok order steps");
