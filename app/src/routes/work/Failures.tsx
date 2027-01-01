/** Failure report: every run with failed pieces, grouped by reason, machine, spool and design. Read only. */
import { useState } from "preact/hooks";
import { Card, Empty, Icon, Pick, Section, Waterfall } from "../../ui";
import { batchesSig, shortDate, type Batch } from "../../data";
import { spoolsSig } from "../../data/inventory";
import { WorkShell } from "./shared";
import { WORKSHOP_TABS } from "../../nav";

const RANGES: Record<string, string> = { "7": "7 days", "30": "30 days", "90": "90 days", "": "All time" };
const NO_REASON = "No reason given";
const spoolText = (id: string, b: Batch, j: number) => { const s = spoolsSig.value.find((x) => x.id === id); return s ? `${s.material} · ${s.colour} · #${s.slot ?? s.spoolNo}` : b.spool?.split(" + ")[j] ?? "Removed spool"; };

type Row = { key: string; runs: number; pcs: number; failed: number };
function group(runs: Batch[], keys: (b: Batch) => string[]) {
  const m = new Map<string, Row>();
  for (const b of runs) for (const key of keys(b)) { const r = m.get(key) ?? { key, runs: 0, pcs: 0, failed: 0 }; r.runs++; r.pcs += b.units; r.failed += b.failed ?? 0; m.set(key, r); }
  return [...m.values()].sort((a, b) => b.failed - a.failed || b.pcs - a.pcs);
}

function Table({ title, rows, label, total }: { title: string; rows: Row[]; label: string; total: number }) {
  const shown = rows.filter((r) => r.failed > 0);
  return <Section title={title} note={String(shown.length)}>
    <div class="tbl rounded-[var(--radius-card)] border border-line bg-c0 md:overflow-x-auto"><table class="cards-t w-full border-collapse text-body num">
      <thead><tr class="text-meta text-c2"><th class="text-left px-2 py-2">{label}</th><th class="px-2">Failed pcs</th><th class="px-2">Share</th><th class="px-2">Printed pcs</th><th class="px-2">Failure rate</th><th class="px-2">Runs</th></tr></thead>
      <tbody>{shown.map((r) => { const rate = r.pcs ? Math.round((r.failed / r.pcs) * 1000) / 10 : 0, share = total ? Math.round((r.failed / total) * 100) : 0; return <tr key={r.key} data-row="1" class="border-t border-line">
        <td data-w="3" class="px-2 py-2 font-sans font-medium">{r.key}</td>
        <td data-l="Failed pcs" class="px-2 text-center text-red font-semibold">{r.failed}</td>
        <td data-l="Share" data-w="2" class="px-2"><div class="flex items-center gap-2"><div class="h-2 flex-1 min-w-[60px] rounded bg-c1 overflow-hidden"><div class="h-full bg-red" style={{ width: `${share}%` }} /></div><span class="w-9 text-right">{share}%</span></div></td>
        <td data-l="Printed pcs" class="px-2 text-center">{r.pcs}</td>
        <td data-l="Failure rate" class={`px-2 text-center font-semibold ${rate >= 10 ? "text-red" : ""}`}>{rate}%</td>
        <td data-l="Runs" class="px-2 text-center">{r.runs}</td></tr>; })}</tbody></table></div>
  </Section>;
}

export default function Failures() {
  const [days, setDays] = useState<string>("30");
  const since = days ? new Date(Date.now() - Number(days) * 864e5).toISOString() : "";
  const runs = batchesSig.value.filter((b) => !b.running && (b.endAt ?? b.at ?? "") >= since);
  const bad = runs.filter((b) => (b.failed ?? 0) > 0);
  const failed = bad.reduce((a, b) => a + (b.failed ?? 0), 0), pcs = runs.reduce((a, b) => a + b.units, 0);
  const kpi = (l: string, v: string | number, c = "") => <div><div class="text-meta text-c2">{l}</div><div class={`num text-fig font-semibold leading-tight ${c}`}>{v}</div></div>;
  return <WorkShell tabs={WORKSHOP_TABS} title="Failure report" sub="Failed pieces by reason, machine, spool and design, from Complete print" toolbar={<Pick title="Period" value={days} on={setDays} items={["7", "30", "90", ""]} label={(d) => RANGES[d]} />}>
    <div class="strip grid grid-cols-2 md:grid-cols-4 [&>*]:px-3.5 [&>*]:py-2.5">{kpi("Printed pcs", pcs)}{kpi("Failed pcs", failed, failed ? "text-red" : "")}{kpi("Failure rate", `${pcs ? Math.round((failed / pcs) * 1000) / 10 : 0}%`)}{kpi("Runs with failures", `${bad.length}/${runs.length}`)}</div>
    {!bad.length ? <Card><Empty title="No failed prints in this period" /></Card> : <>
      <Waterfall min={440} max={2} items={[[3, <Table title="By reason" label="Reason" total={failed} rows={group(runs, (b) => [b.reason?.trim() || NO_REASON])} />], [3, <Table title="By machine" label="Machine" total={failed} rows={group(runs, (b) => (b.printer ? b.printer.split(" + ") : ["No machine"]))} />], [3, <Table title="By spool" label="Spool" total={failed} rows={group(runs, (b) => (b.spoolIds?.length ? b.spoolIds.map((id, j) => spoolText(id, b, j)) : ["No spool logged"]))} />], [3, <Table title="By design" label="Order · design" total={failed} rows={group(runs, (b) => [`${b.orderNo} · ${b.name}`])} />]]} />
      <Section title="Failed runs" note={String(bad.length)}>
      <div class="listbox">{[...bad].sort((a, b) => (b.endAt ?? b.at ?? "").localeCompare(a.endAt ?? a.at ?? "")).map((b) =>
        <div key={b.id} class="px-3 py-2 text-body flex flex-wrap gap-x-3 gap-y-0.5 items-center">
          <span class="num t-meta w-16">{shortDate((b.endAt ?? b.at ?? "").slice(0, 10))}</span>
          <b class="font-mono text-meta">{b.orderNo}</b><span class="font-medium">{b.name}{b.part ? ` · ${b.part}` : ""}</span>
          <span class="text-red font-semibold num">{b.failed}/{b.units} failed</span>
          <span class="text-c3">{b.reason || NO_REASON}</span>
          <span class="ml-auto t-meta inline-flex items-center gap-1"><Icon name="printer" size={12} /> {b.printer || "—"}{b.spoolIds?.length ? ` · ${b.spoolIds.map((id, j) => spoolText(id, b, j)).join(" + ")}` : ""}{b.by ? ` · ${b.by}` : ""}</span></div>)}</div>
    </Section>
    </>}
  </WorkShell>;
}
