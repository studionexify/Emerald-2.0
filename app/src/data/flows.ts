/** Stored stages. Pages show them grouped into steps (steps.ts); every move is logged in stage history. */
import type { Stage } from "../mock/types";

export const STAGE_ORDER: Stage[] = ["quotation", "production", "qc", "packing", "invoice", "shipping", "archived"];
export const STAGE_LABEL: Record<Stage, string> = {
  quotation: "Quotation", po: "PO", production: "Production", qc: "QC & Logging",
  packing: "Packing", invoice: "Invoice", shipping: "Shipping", archived: "Archive",
};

/** The steps a person sees, each covering one or more stored stages. */
export type Step = "quote" | "print" | "printing" | "ready" | "done";
/** `started`: something was printed, failed or is on a printer now. */
export const stepFrom = (stage: Stage, started: boolean): Step =>
  stage === "quotation" || stage === "po" ? "quote" : stage === "archived" ? "done" : stage !== "production" ? "ready" : started ? "printing" : "print";

/** A cancelled order stays on record (step Done, reason kept) but counts for no money. */
export const isCancelled = (o: { blocked?: string }) => !!o.blocked?.startsWith("Cancelled");
/** A shipment row for pieces that came back: its quantities are negative, so they can be sent again. */
export const RETURNED = "Returned";
