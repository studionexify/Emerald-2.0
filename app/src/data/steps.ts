/** The four steps an order is shown in (plus "Quote" before the client says yes). Orders keep their stored stage; this only groups it. */
import type { Batch, Order, Stage } from "../mock/types";
import { stepFrom, type Step } from "./flows";
import { batchesSig, orderProgress } from "./index";

export type { Step };
export const STEP_LABEL: Record<Step, string> = { quote: "Quote", print: "To print", printing: "Printing", ready: "Ready", done: "Done" };
export const STEPS = Object.keys(STEP_LABEL) as Step[];
/** The stage an order gets when a person moves it to a step. "Printing" is never set by hand: it starts with the first print. */
export const STEP_STAGE: Record<Step, Stage> = { quote: "quotation", print: "production", printing: "production", ready: "packing", done: "archived" };

export const isRunning = (o: Order, batches: Batch[] = batchesSig.value) => batches.some((b) => b.running && b.orderNo === o.no);
export function stepOf(o: Order, batches: Batch[] = batchesSig.value): Step {
  const p = orderProgress(o, batches);
  return stepFrom(o.stage, !!p.printed || !!p.failed || isRunning(o, batches));
}
export const stepLabel = (o: Order) => STEP_LABEL[stepOf(o)];
