import { useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { Card, Empty, Icon, Page, Pick, Section, Waterfall } from "../ui";
import { StageStrip } from "../ui/stage-strip";
import { InOut } from "../charts";
import { navigate } from "../router";
import { addDays } from "../data/store";
import { attention, batchesSig, can, inr, log, machineLive, machineWork, me, openOrderSig, orderProgress, packSig, printersSig, segmentOf, SEGMENT_HREF, shortDate, spoolsSig, STAGE_LABEL, tasksSig, today, uid, unpaidTotal, vMoney, vOrders, type Printer } from "../data";
import { Check } from "./Todo";

/** Open an order on its production page. */
const goOrder = (no?: string) => { const o = vOrders().find((x) => x.no === no); if (!o) return navigate("/work/production"); openOrderSig.value = o.no; navigate(SEGMENT_HREF[segmentOf(o)]); };
const All = ({ href, children = "See all" }: { href: string; children?: ComponentChildren }) => <a href={href} class="inline-flex items-center pointer-coarse:min-h-10 gap-0.5 text-body font-semibold text-acc hover:underline">{children}<Icon name="right" size={13} /></a>;

/** The studio right now: what is printing, where orders stand, what needs a person. */
export default function Dashboard() {
  const t = today(), money = can("mauny");
  const open = vOrders().filter((o) => o.stage !== "archived");
  const machines = printersSig.value.filter((p) => p.active !== false).sort((a, b) => ["printing", "idle", "down"].indexOf(machineLive(a)) - ["printing", "idle", "down"].indexOf(machineLive(b)));
  const busy = machines.filter((p) => machineLive(p) === "printing").length;
  const due = open.filter((o) => o.due).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  return (
    <Page title={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}>
      <Section title="Orders in progress" note={String(open.length)} action={<All href="/work/orders">Open board</All>}><StageStrip orders={vOrders()} showValue={money} /></Section>
      {/* fixed weights: a card never changes column (and loses focus) while you work in it */}
      <Waterfall min={290} max={4} items={[
        [3, <NeedsYou />],
        [4, <Today />],
        [4, <Section title="Due next" action={<All href="/work/orders" />}>
          <div class="listbox">{due.map((o) => { const late = o.due < t; return (
            <button key={o.id} onClick={() => goOrder(o.no)} class="w-full flex items-center gap-3 px-3.5 py-2 pointer-fine:py-1.5 text-left cursor-pointer hover:bg-c1/60">
              <span class="flex-1 min-w-0"><span class="block font-semibold text-body">{o.customer || o.items[0]?.name}</span><span class="t-meta">{STAGE_LABEL[o.stage]}</span></span>
              <span class={`num text-meta whitespace-nowrap ${late ? "text-late" : "text-c3"}`}>{late ? `${shortDate(o.due)}, late` : o.due === t ? "Today" : shortDate(o.due)}</span>
            </button>); })}{!due.length && <Empty title="Nothing due" />}</div>
        </Section>],
        [3, <Section title="Printers" note={`${busy} of ${machines.length} printing`} action={<All href="/workshop/printers" />}>
          <div class="listbox">{machines.map((p) => <Machine key={p.id} p={p} />)}{!machines.length && <Empty title="No printers yet" action={<All href="/workshop/printers">Add a printer</All>} />}</div>
        </Section>],
        ...(money ? [[4, <Money />] as [number, ComponentChildren]] : []),
      ]} />
    </Page>
  );
}

function Machine({ p }: { p: Printer }) {
  const live = machineLive(p), { job, run } = machineWork(p), no = job?.orderNo ?? run?.orderNo;
  const order = vOrders().find((o) => o.no === no), pr = order && orderProgress(order), pct = pr?.qty ? Math.round((pr.printed / pr.qty) * 100) : 0;
  const on = live === "printing";
  return (
    <button onClick={() => (on && no ? goOrder(no) : navigate(live === "idle" ? "/work/production" : "/workshop/printers"))} class="w-full text-left px-3.5 py-2 pointer-fine:py-1.5 min-w-0 cursor-pointer hover:bg-c1/60">
      <span class="flex items-baseline justify-between gap-3"><span class="text-body font-semibold">{p.name}</span><span class={`num text-meta whitespace-nowrap ${on ? "text-acc" : live === "down" ? "text-late" : "text-c2"}`}>{on ? (pr ? `${pr.printed}/${pr.qty} · ${pct}%` : "Printing") : live === "down" ? "Out of service" : "Free"}</span></span>
      <span class="block t-meta">{on ? [job?.item ?? run?.name ?? p.job, order?.customer].filter(Boolean).join(" · ") || p.model : p.model}</span>
      {on && pr && <span role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} class="block h-1 mt-1 rounded-full bg-c1 overflow-hidden"><span class="block h-full bg-acc" style={{ width: `${pct}%` }} /></span>}
    </button>
  );
}

function NeedsYou() {
  const all = Object.values(attention(vOrders(), spoolsSig.value, packSig.value, batchesSig.value)).flat();
  const now = all.filter((a) => a.t === "danger"), soon = all.filter((a) => a.t !== "danger");
  const [tab, setTab] = useState<"now" | "soon">(now.length ? "now" : "soon");
  const list = tab === "now" ? now : soon;
  return (
    <Section title="Needs you" action={<Pick value={tab} on={setTab} items={["now", "soon"]} label={(k) => (k === "now" ? `Now ${now.length}` : `Soon ${soon.length}`)} />}>
      <div class="listbox">
        {list.slice(0, 5).map((a, i) => (
          <a key={i} href={a.href} class="flex items-center gap-3 px-3.5 min-h-11 pointer-fine:min-h-9 py-1.5 hover:bg-c1/60">
            <span class={`shrink-0 ${a.t === "danger" ? "text-late" : a.t === "warn" ? "text-warn" : "text-c2"}`}><Icon name={a.t === "info" ? "info" : "alert"} size={15} /></span>
            <span class="flex-1 min-w-0 text-body leading-snug">{a.text}</span><span class="text-c2"><Icon name="right" size={13} /></span>
          </a>))}
        {!list.length && <Empty title="All clear" />}
        {list.length > 5 && <div class="px-3.5 h-11 pointer-fine:h-9 flex items-center"><All href="/alerts">{`${list.length - 5} more`}</All></div>}
      </div>
    </Section>
  );
}

function Today() {
  const [v, setV] = useState(""), t = today();
  const open = tasksSig.value.filter((x) => !x.done).sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
  const add = (e: Event) => { e.preventDefault(); const title = v.trim(); if (!title) return; tasksSig.value = [{ id: uid(), title, due: t, done: false, who: me.value?.name ?? "You", priority: "Normal", notes: "", created: t, myDay: t }, ...tasksSig.value]; log("Added task", title); setV(""); };
  return (
    <Section title="To-do" note={String(open.length)} action={<All href="/todo" />}>
      <div class="listbox">
        {open.slice(0, 5).map((x) => <div key={x.id} class="flex items-center gap-1 pl-1 pr-3.5 min-h-11 pointer-fine:min-h-9"><span class="w-10 h-10 pointer-fine:h-9 grid place-items-center shrink-0"><Check t={x} /></span><span class="flex-1 min-w-0 text-body leading-snug py-1.5">{x.title}</span>{x.due && <span class={`num text-meta whitespace-nowrap ${x.due < t ? "text-late" : "text-c2"}`}>{x.due === t ? "Today" : shortDate(x.due)}</span>}</div>)}
        <form onSubmit={add} class="flex items-center gap-3 px-3.5 h-12 pointer-fine:h-9 text-c2 focus-within:text-acc"><Icon name="plus" size={15} /><input value={v} onInput={(e) => setV((e.target as HTMLInputElement).value)} aria-label="Add a task" placeholder="Add a task" class="flex-1 min-w-0 bg-transparent !outline-none text-body text-c4 placeholder:text-c2" /></form>
      </div>
    </Section>
  );
}

function Money() {
  const cash = vMoney().filter((x) => !x.kind.startsWith("transfer"));
  const days = Array.from({ length: 14 }, (_, i) => { const d = addDays(today(), i - 13), m = cash.filter((x) => x.date === d); return { label: shortDate(d), in: m.reduce((s, x) => s + Math.max(0, x.amount), 0), out: m.reduce((s, x) => s + Math.max(0, -x.amount), 0) }; });
  const Fig = ({ l, v, href }: { l: string; v: number; href: string }) => <a href={href} class="block rounded-lg -mx-2 px-2 py-1 hover:bg-c1"><span class="block text-meta text-c3">{l}</span><span class={`num text-fig leading-tight font-semibold ${v < 0 ? "text-late" : ""}`}>{inr(v)}</span></a>;
  return (
    <Section title="Money" note="14 days" action={<All href="/mauny">Mauny</All>}>
      <Card class="grid gap-3">
        <div class="grid grid-cols-2 gap-x-6"><Fig l="Net this month" v={cash.filter((x) => x.date.slice(0, 7) === today().slice(0, 7)).reduce((s, x) => s + x.amount, 0)} href="/mauny" /><Fig l="Unpaid invoices" v={unpaidTotal.value} href="/work/invoice" /></div>
        <InOut days={days} fmt={inr} />
      </Card>
    </Section>
  );
}
