import { inr, orderTotal, type Order } from "../data";
import { STEP_LABEL, STEPS, stepOf } from "../data/steps";

/** Open orders as one flow: each step points at the next and opens Production on that step. Value shows only when the viewer can see money. */
export function StepStrip({ orders, showValue }: { orders: Order[]; showValue: boolean }) {
  const steps = STEPS.filter((s) => s !== "done").map((key) => ({ key, in: orders.filter((o) => stepOf(o) === key) }));
  return (
    <nav aria-label="Orders by step" class="grid grid-cols-2 md:grid-cols-4 rounded-[var(--radius-card)] border border-line bg-line gap-px md:gap-0 overflow-hidden">
      {steps.map((s, i) => {
        const n = s.in.length, v = s.in.filter((o) => o.type !== "inhouse").reduce((t, o) => t + orderTotal(o), 0), last = i === steps.length - 1;
        return (
          <a key={s.key} href={`/work/${s.key}`} aria-label={`${STEP_LABEL[s.key]}: ${n} order${n === 1 ? "" : "s"}`} class={`group relative min-w-0 py-2.5 pr-1 pl-3.5 bg-c0 hover:bg-c1 ${i ? "md:pl-7" : ""}`}>
            {!last && <><span aria-hidden="true" class="max-md:hidden absolute z-10 top-1/2 -right-[13px] w-[26px] h-[26px] -translate-y-1/2 rotate-45 border-t border-r border-line bg-c0 group-hover:bg-c1" style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%)" }} />
              <span aria-hidden="true" class="max-md:hidden absolute right-0 top-0 h-[calc(50%-18px)] w-px bg-line" /><span aria-hidden="true" class="max-md:hidden absolute right-0 bottom-0 h-[calc(50%-18px)] w-px bg-line" /></>}
            <span class="flex items-baseline gap-x-1.5"><span class="text-body font-medium text-c3">{STEP_LABEL[s.key]}</span><span class={`num text-head leading-tight font-semibold ${n ? "" : "text-c2"}`}>{n}</span></span>
            {showValue && <span class="num t-meta block h-4">{v > 0 ? inr(v) : ""}</span>}
          </a>
        );
      })}
    </nav>
  );
}
