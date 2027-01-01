import { Icon } from "./icon";
import { isPhone } from "./sheet";
import { inr, orderTotal, STAGES, type Order, type Stage } from "../data";

/** Stage glyphs, shared by the strip, stage pills and order rows. */
export const STAGE_ICON: Record<Stage, string> = {
  quotation: "doc", po: "stamp", production: "printer", qc: "shield",
  packing: "box", invoice: "receipt", shipping: "truck", archived: "archive",
};

/** Where each stage card leads. */
export const STAGE_HREF: Record<Stage, string> = {
  quotation: "/work/orders", po: "/work/orders", production: "/work/production", qc: "/work/qc",
  packing: "/work/packing", invoice: "/work/invoice", shipping: "/work/shipping", archived: "/work/archive",
};

/**
 * The pipeline as one continuous flow: each stage points at the next and opens its own page.
 * Archived is left off: it is a growing pile, not a queue. Value shows only when the viewer can see money.
 */
export function StageStrip({ orders, showValue, active }: { orders: Order[]; showValue: boolean; active?: Stage }) {
  const stages = STAGES.filter((s) => s.key !== "archived").map((s) => ({ ...s, in: orders.filter((o) => o.stage === s.key) }));
  if (isPhone.value) return (
    <nav aria-label="Orders by stage" class="-mx-3 px-3 flex gap-1.5 overflow-x-auto hide-scroll snap-x scroll-px-3 [&>*]:shrink-0">
      {stages.map((s) => <a key={s.key} href={STAGE_HREF[s.key]} aria-current={active === s.key ? "page" : undefined} aria-label={`${s.label}: ${s.in.length} orders`} class={`snap-start h-10 px-3 rounded-[10px] border inline-flex items-center gap-1.5 text-[14px] whitespace-nowrap ${active === s.key ? "bg-acc text-on-acc border-transparent font-semibold" : "bg-c0 border-line text-c3 font-medium"}`}>{s.label}<span class="num">{s.in.length}</span></a>)}
    </nav>
  );
  return (
    <nav aria-label="Orders by stage" class="grid rounded-[var(--radius-card)] border border-line bg-c0 overflow-hidden" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}>
      {stages.map((s, i) => {
        const on = active === s.key, n = s.in.length, v = s.in.filter((o) => o.type !== "inhouse").reduce((t, o) => t + orderTotal(o), 0);
        return (
          <a key={s.key} href={STAGE_HREF[s.key]} aria-current={on ? "page" : undefined} aria-label={`${s.label}: ${n} order${n === 1 ? "" : "s"}`}
            class={`group relative min-w-0 py-3.5 pr-2 ${i ? "pl-6" : "pl-4"} ${on ? "bg-acc-bg" : "bg-c0 hover:bg-c1"}`}>
            {i < stages.length - 1 && <span aria-hidden="true" class={`absolute z-10 top-1/2 -right-[13px] w-[26px] h-[26px] -translate-y-1/2 rotate-45 border-t border-r border-line transition-colors ${on ? "bg-acc-bg" : "bg-c0 group-hover:bg-c1"}`} style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%)" }} />}
            {i < stages.length - 1 && <span aria-hidden="true" class="absolute right-0 top-0 h-[calc(50%-18px)] w-px bg-line" />}
            {i < stages.length - 1 && <span aria-hidden="true" class="absolute right-0 bottom-0 h-[calc(50%-18px)] w-px bg-line" />}
            <span class="block text-[13px] font-medium text-c3">{s.label.split(" &")[0]}</span>
            <span class={`num block text-[26px] leading-tight font-semibold ${n ? "" : "text-c2"}`}>{n}</span>
            {showValue && <span class="num t-meta block h-4">{v > 0 ? inr(v) : ""}</span>}
          </a>
        );
      })}
    </nav>
  );
}

/** Up to two initials in a warm circle: the customer's mark in a row. */
export function Initials({ name }: { name: string }) {
  const letters = name.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "·";
  return <span aria-hidden="true" class="w-8 h-8 shrink-0 rounded-full bg-avatar text-c3 flex items-center justify-center text-[12px] font-semibold">{letters}</span>;
}

/** A stage as a pill: glyph + name. */
export function StagePill({ stage, label }: { stage: Stage; label: string }) {
  return (
    <span class="inline-flex max-w-full items-center gap-1.5 rounded-md bg-c1 px-2 py-0.5 text-[12px] font-semibold text-c3">
      <Icon name={STAGE_ICON[stage]} size={12} /><span class="truncate">{label}</span>
    </span>
  );
}
