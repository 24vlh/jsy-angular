import { counted } from "../amounts";
import type { JsyResultLabels } from "../labels";

export const RESULT_WORDS: JsyResultLabels = {
  range: ({ first, last, total }) =>
    total ? `${counted(first)} to ${counted(last)} of ${counted(total)}` : "No results",
  navigation: "Pages",
  page: (number) => `Page ${counted(number)}`,
  previous: "Previous",
  next: "Next",
  pageSize: "Rows",
  loading: "Loading",
  failed: "The list could not be loaded.",
  retry: "Try again",
  cancel: "Stop",
};
