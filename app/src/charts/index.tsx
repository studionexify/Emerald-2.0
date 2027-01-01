import { useState } from "preact/hooks";
import type { ComponentChildren } from "preact";

/** Small charts. One emerald series, a grey second one; text stays in ink; every mark answers to hover, touch and focus. */
const Key = ({ items }: { items: [string, string][] }) => <div class="flex gap-4 t-meta">{items.map(([c, l]) => <span key={l} class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-[3px]" style={{ background: c }} />{l}</span>)}</div>;
const Bubble = ({ at, children }: { at: number; children: ComponentChildren }) => <div class="absolute z-10 -top-1 pointer-events-none rounded-lg bg-c4 text-c0 text-[12px] px-2.5 py-1.5 whitespace-nowrap num shadow-lift" style={{ left: `${at}%`, transform: `translate(-${at}%, -100%)` }}>{children}</div>;
const GREY = "color-mix(in oklab, var(--c-2) 55%, var(--c-0))";

/** Named amounts, one line each: name, bar, figure. */
export function Bars({ data, labels }: { data: number[]; labels: string[]; height?: number }) {
  const max = Math.max(1, ...data.map(Math.abs));
  return (
    <ul class="grid gap-2.5">
      {data.map((d, i) => (
        <li key={i} class="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-3 text-[14px]">
          <span class="truncate">{labels[i]}</span>
          <span class="h-3 rounded-r-[4px] bg-acc min-w-0.5" style={{ width: `${(Math.abs(d) / max) * 100}%` }} />
          <span class="num text-right min-w-8">{d.toLocaleString("en-IN")}</span>
        </li>
      ))}
    </ul>
  );
}

export function Line({ a, b, labels, height = 130, names = ["", ""], fmt = (n) => n.toLocaleString("en-IN") }: { a: number[]; b?: number[]; labels: string[]; height?: number; names?: [string, string]; fmt?: (n: number) => string }) {
  const [at, setAt] = useState<number | null>(null);
  const all = [...a, ...(b ?? [])], max = Math.max(...all), min = Math.min(0, ...all);
  const x = (i: number) => (a.length < 2 ? 50 : (i / (a.length - 1)) * 100), y = (v: number) => height - 6 - ((v - min) / (max - min || 1)) * (height - 12);
  const pts = (s: number[]) => s.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const pick = (e: PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setAt(Math.max(0, Math.min(a.length - 1, Math.round(((e.clientX - r.left) / r.width) * (a.length - 1))))); };
  return (
    <div>
      {b && names[0] && <div class="mb-2"><Key items={[["var(--acc)", names[0]], [GREY, names[1]]]} /></div>}
      <div class="relative" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)}>
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" class="w-full block overflow-visible" style={{ height }} role="img" aria-label={labels.map((l, i) => `${l}: ${fmt(a[i])}${b ? ` / ${fmt(b[i])}` : ""}`).join(", ")}>
          <line x1="0" x2="100" y1={y(0)} y2={y(0)} stroke="var(--line)" vector-effect="non-scaling-stroke" />
          {at !== null && <line x1={x(at)} x2={x(at)} y1="0" y2={height} stroke="var(--c-2)" vector-effect="non-scaling-stroke" />}
          {b && <polyline points={pts(b)} fill="none" stroke={GREY} stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />}
          <polyline points={pts(a)} fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        </svg>
        {at !== null && <Bubble at={x(at)}><b>{labels[at]}</b> · {names[0]} {fmt(a[at])}{b && <> · {names[1]} {fmt(b[at])}</>}</Bubble>}
      </div>
      <div class="flex justify-between t-meta mt-1.5">{labels.map((l, i) => <span key={i}>{l}</span>)}</div>
    </div>
  );
}

/** Money in above the line, money out below it, one column a day. */
export function InOut({ days, fmt }: { days: { label: string; in: number; out: number }[]; fmt: (n: number) => string }) {
  const [at, setAt] = useState<number | null>(null);
  const hi = Math.max(0, ...days.map((d) => d.in)), lo = Math.max(0, ...days.map((d) => d.out)), all = hi + lo || 1;
  const zero = Math.min(90, Math.max(10, (hi / all) * 100)), h = (v: number, peak: number, room: number) => (v ? `max(3px, ${(v / peak) * room}%)` : "0px");
  return (
    <div class="min-w-0">
      <div class="relative flex h-40" onPointerLeave={() => setAt(null)}>
        <span aria-hidden="true" class="absolute inset-x-0 h-px bg-line" style={{ top: `${zero}%` }} />
        {days.map((d, i) => (
          <button key={i} type="button" aria-label={`${d.label}: in ${fmt(d.in)}, out ${fmt(d.out)}`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} class={`relative flex-1 min-w-0 rounded-md cursor-default active:!scale-100 ${at === i ? "bg-c1" : ""}`}>
            <span class="absolute inset-x-[22%] rounded-t-[4px] bg-acc" style={{ bottom: `${100 - zero}%`, height: h(d.in, hi, zero) }} />
            <span class="absolute inset-x-[22%] rounded-b-[4px]" style={{ top: `calc(${zero}% + 1px)`, height: h(d.out, lo, 100 - zero), background: GREY }} />
          </button>
        ))}
        {at !== null && <Bubble at={((at + 0.5) / days.length) * 100}><b>{days[at].label}</b> · in {fmt(days[at].in)} · out {fmt(days[at].out)}</Bubble>}
      </div>
      <div class="flex items-center justify-between mt-2"><Key items={[["var(--acc)", "In"], [GREY, "Out"]]} /><span class="t-meta">{days[0]?.label} – {days.at(-1)?.label}</span></div>
    </div>
  );
}

/** Progress ring with whatever belongs in its middle. */
export function Ring({ value, size = 56, children }: { value: number; size?: number; children?: ComponentChildren }) {
  const c = 2 * Math.PI * 44, v = Math.max(0, Math.min(value, 100));
  return (
    <div class="relative shrink-0" style={{ width: `${size}px`, height: `${size}px` }} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 100 100" width={size} height={size} class="-rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="none" stroke="var(--line)" stroke-width="9" />
        {v > 0 && <circle cx="50" cy="50" r="44" fill="none" stroke="var(--acc)" stroke-width="9" stroke-linecap="round" stroke-dasharray={`${(v / 100) * c} ${c}`} />}
      </svg>
      <div class="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
