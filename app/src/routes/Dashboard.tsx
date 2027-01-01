import { useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { Card, Empty, Icon, Page, Pick, Section } from "../ui";
import { Initials, StageStrip } from "../ui/stage-strip";
import { InOut, Ring } from "../charts";
import { navigate } from "../router";
import { addDays } from "../data/store";
import { attention, batchesSig, can, inr, log, machineLive, machineWork, me, openOrderSig, orderProgress, packSig, printersSig, segmentOf, SEGMENT_HREF, shortDate, spoolsSig, STAGE_LABEL, tasksSig, today, uid, unpaidTotal, vMoney, vOrders, type Printer } from "../data";
import { Check } from "./Todo";

/** Open an order on its production page. */
const goOrder = (no?: string) => { const o = vOrders().find((x) => x.no === no); if (!o) return navigate("/work/production"); openOrderSig.value = o.no; navigate(SEGMENT_HREF[segmentOf(o)]); };
const All = ({ href, children = "See all" }: { href: string; children?: ComponentChildren }) => <a href={href} class="inline-flex items-center gap-0.5 text-[13px] font-semibold text-acc hover:underline">{children}<Icon name="right" size={13} /></a>;

/** The studio right now: what is printing, where orders stand, what needs a person. */
export default function Dashboard() {
  const t = today(), money = can("mauny");
  const open = vOrders().filter((o) => o.stage !== "archived");
  const machines = printersSig.value.filter((p) => p.active !== false).sort((a, b) => ["printing", "idle", "down"].indexOf(machineLive(a)) - ["printing", "idle", "down"].indexOf(machineLive(b)));
  const busy = machines.filter((p) => machineLive(p) === "printing").length;
  const due = open.filter((o) => o.due).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  return (
    <Page title={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}>
      <div class="grid gap-x-6 gap-y-7 xl:grid-cols-[minmax(0,1fr)_372px] items-start pb-4">
        <div class="grid gap-7 min-w-0">
          <Section title="On the machines" note={`${busy} of ${machines.length} printing`} action={<All href="/workshop/printers">Printers</All>}>
            {machines.length ? <div class="grid gap-3 md:grid-cols-2 min-[1700px]:grid-cols-4 max-md:-mx-3 max-md:px-3 max-md:scroll-px-3 max-md:grid-flow-col max-md:auto-cols-[78%] max-md:overflow-x-auto max-md:snap-x hide-scroll [&>*]:snap-start">{machines.map((p) => <Machine key={p.id} p={p} />)}</div>
              : <Card><Empty title="No printers yet" action={<All href="/workshop/printers">Add a printer</All>} /></Card>}
          </Section>
          <Section title="Orders in progress" note={String(open.length)} action={<All href="/work/orders">Open board</All>}><StageStrip orders={vOrders()} showValue={money} /></Section>
          {money && <Money />}
        </div>
        <div class="grid gap-7 min-w-0 md:max-xl:grid-cols-2 items-start">
          <NeedsYou />
          <Today />
          <Section title="Due next" action={<All href="/work/orders" />}>
            <div class="listbox">{due.map((o) => { const late = o.due < t; return (
              <button key={o.id} onClick={() => goOrder(o.no)} class="w-full flex items-center gap-3 px-3.5 py-2.5 text-left cursor-pointer hover:bg-c1/60">
                <Initials name={o.customer} /><span class="flex-1 min-w-0"><span class="block font-semibold text-[14px]">{o.customer || o.items[0]?.name}</span><span class="t-meta">{STAGE_LABEL[o.stage]}</span></span>
                <span class={`num text-[13px] whitespace-nowrap ${late ? "text-late" : "text-c3"}`}>{late ? `${shortDate(o.due)}, late` : o.due === t ? "Today" : shortDate(o.due)}</span>
              </button>); })}{!due.length && <Empty title="Nothing due" />}</div>
          </Section>
        </div>
      </div>
    </Page>
  );
}

function Machine({ p }: { p: Printer }) {
  const live = machineLive(p), { job, run } = machineWork(p), no = job?.orderNo ?? run?.orderNo;
  const order = vOrders().find((o) => o.no === no), pr = order && orderProgress(order), pct = pr?.qty ? Math.round((pr.printed / pr.qty) * 100) : 0;
  const on = live === "printing";
  return (
    <button onClick={() => (on && no ? goOrder(no) : navigate(live === "idle" ? "/work/production" : "/workshop/printers"))} class="text-left rounded-[var(--radius-card)] border border-line bg-c0 p-4 min-w-0 cursor-pointer hover:border-c2 flex items-center gap-4">
      <Ring value={on ? pct : 0} size={60}>{on ? <span class="num text-[14px] font-semibold">{pct}%</span> : <span class={live === "down" ? "text-late" : "text-c2"}><Icon name={live === "down" ? "wrench" : "printer"} size={20} /></span>}</Ring>
      <span class="min-w-0 flex-1">
        <span class="flex items-center gap-2 text-[15px] font-semibold">{p.name}{on && <span aria-hidden="true" class="w-2 h-2 rounded-full bg-acc animate-pulse" />}</span>
        <span class={`block text-[13px] mt-0.5 ${on ? "text-c3" : live === "down" ? "text-late" : "text-c2"}`}>{on ? job?.item ?? run?.name ?? p.job ?? "Printing" : live === "down" ? "Out of service" : "Free"}</span>
        <span class="block t-meta num mt-0.5">{on ? [order?.customer, pr && `${pr.printed}/${pr.qty}`].filter(Boolean).join(" · ") || p.model : p.model}</span>
      </span>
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
          <a key={i} href={a.href} class="flex items-center gap-3 px-3.5 min-h-12 py-2 hover:bg-c1/60">
            <span class={`shrink-0 ${a.t === "danger" ? "text-late" : a.t === "warn" ? "text-warn" : "text-c2"}`}><Icon name={a.t === "info" ? "info" : "alert"} size={18} /></span>
            <span class="flex-1 min-w-0 text-[14px] leading-snug">{a.text}</span><span class="text-c2"><Icon name="right" size={13} /></span>
          </a>))}
        {!list.length && <Empty title="All clear" />}
        {list.length > 5 && <div class="px-3.5 h-11 flex items-center"><All href="/alerts">{`${list.length - 5} more`}</All></div>}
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
        {open.slice(0, 5).map((x) => <div key={x.id} class="flex items-center gap-1 pl-1.5 pr-3.5 min-h-11"><span class="w-10 h-10 grid place-items-center shrink-0"><Check t={x} /></span><span class="flex-1 min-w-0 text-[14px] leading-snug py-1.5">{x.title}</span>{x.due && <span class={`num text-[12.5px] whitespace-nowrap ${x.due < t ? "text-late" : "text-c2"}`}>{x.due === t ? "Today" : shortDate(x.due)}</span>}</div>)}
        <form onSubmit={add} class="flex items-center gap-3 px-4 h-12 text-c2 focus-within:text-acc"><Icon name="plus" size={18} /><input value={v} onInput={(e) => setV((e.target as HTMLInputElement).value)} aria-label="Add a task" placeholder="Add a task" class="flex-1 min-w-0 bg-transparent !outline-none text-[14px] text-c4 placeholder:text-c2" /></form>
      </div>
    </Section>
  );
}

function Money() {
  const cash = vMoney().filter((x) => !x.kind.startsWith("transfer"));
  const days = Array.from({ length: 14 }, (_, i) => { const d = addDays(today(), i - 13), m = cash.filter((x) => x.date === d); return { label: shortDate(d), in: m.reduce((s, x) => s + Math.max(0, x.amount), 0), out: m.reduce((s, x) => s + Math.max(0, -x.amount), 0) }; });
  const Fig = ({ l, v, href }: { l: string; v: number; href: string }) => <a href={href} class="block rounded-lg -mx-2 px-2 py-1 hover:bg-c1"><span class="block text-[13px] text-c3">{l}</span><span class={`num text-[22px] leading-tight font-semibold ${v < 0 ? "text-late" : ""}`}>{inr(v)}</span></a>;
  return (
    <Section title="Money" note="14 days" action={<All href="/mauny">Mauny</All>}>
      <Card class="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)] !p-5">
        <div class="grid grid-cols-2 lg:grid-cols-1 gap-x-6 gap-y-2 content-between"><Fig l="Net this month" v={cash.filter((x) => x.date.slice(0, 7) === today().slice(0, 7)).reduce((s, x) => s + x.amount, 0)} href="/mauny" /><Fig l="Unpaid invoices" v={unpaidTotal.value} href="/work/invoice" /></div>
        <InOut days={days} fmt={inr} />
      </Card>
    </Section>
  );
}
