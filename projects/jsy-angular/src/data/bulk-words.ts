import { counted } from "../amounts";
import type { JsyBulkLabels } from "../labels";

export const BULK_WORDS: JsyBulkLabels = {
  row: (name) => `Select ${name}`,
  shown: "Select all shown",
  count: (selected) => `${counted(selected)} selected`,
  elsewhere: (count) => `${counted(count)} not shown here`,
  every: (matches) => `Select all ${counted(matches)}`,
  clear: "Clear",
  none: "Nothing selected",
  remove: (name) => `Remove ${name}`,
  room: (places) => (places === 1 ? "Room for one more" : `Room for ${counted(places)} more`),
};
