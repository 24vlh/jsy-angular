import type { OutputEmitterRef, Signal } from "@angular/core";
import type { JsySortState } from "./pagination-state";

/** @internal A part around a table that knows its order. A sorted heading asks it. */
export abstract class SortedTable {
  abstract readonly sort: Signal<JsySortState | null>;
  abstract readonly sortChange: OutputEmitterRef<JsySortState>;
}

/** @internal A part around a table that knows all its rows, also those that are not in the page. */
export abstract class WholeTable {
  /** The IDs of all rows that can be chosen, in their order. */
  abstract readonly choices: Signal<readonly string[]>;
  /** Brings a row into view and calls back once it is in the page. */
  abstract bring(id: string, ready: () => void): void;
}
