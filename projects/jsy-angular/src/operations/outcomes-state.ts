import type { JsyStatusTone } from "./status";

export interface JsyOutcomeItem {
  readonly id: string;
  /** The step this result belongs to. It comes back with a request. */
  readonly stageId?: string;
  readonly label: string;
  readonly status: string;
  readonly tone?: JsyStatusTone;
  readonly detail?: string;
  /** Opens below the name. */
  readonly evidence?: string;
  /** Omit value while the amount of completed work is unknown. */
  readonly progress?: { readonly label: string; readonly max: number; readonly value?: number };
  readonly action?: "inspect" | "retry" | "acknowledge";
}

/** The first item with each ID, and the ID that came twice. */
export function uniqueOutcomes(items: readonly JsyOutcomeItem[]) {
  const seen = new Set<string>();
  let twice: string | null = null;
  const unique = items.filter(({ id }) => {
    if (seen.has(id)) twice = id;
    return !seen.has(id) && seen.add(id);
  });
  return { items: unique, twice: twice as string | null };
}

/** Ticks survive other reports, but not the end of the offer. */
export function offeredRetries(items: readonly JsyOutcomeItem[], ticked: ReadonlySet<string>) {
  return items.filter((item) => item.action === "retry" && ticked.has(item.id)).map(({ id }) => id);
}
