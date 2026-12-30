export type JsyDataState =
  | "loading"
  | "refreshing"
  | "ready"
  | "stale"
  | "empty"
  | "no-match"
  | "failed"
  | "offline"
  | "no-access";

export interface DataFacts {
  readonly loading: boolean;
  readonly failed: boolean;
  readonly refused?: boolean;
  /** Something from an earlier answer is here. */
  readonly known: boolean;
  readonly empty: boolean;
  /** A search or a filter is set. */
  readonly filtered?: boolean;
  readonly online: boolean;
}

/** What to show. Content that is already here stays readable whatever happens next. */
export function dataState(facts: DataFacts): JsyDataState {
  if (facts.refused) return "no-access";
  if (facts.loading) return facts.known ? "refreshing" : "loading";
  if (facts.failed || (!facts.known && !facts.online)) {
    if (facts.known) return "stale";
    return facts.online ? "failed" : "offline";
  }
  if (!facts.empty) return "ready";
  return facts.filtered ? "no-match" : "empty";
}
