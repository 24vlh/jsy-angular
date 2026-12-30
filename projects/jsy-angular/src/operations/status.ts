/** Each tone has one sign, drawn by JSY CSS. Words without a tone have none. */
export type JsyStatusTone =
  | "positive"
  | "warning"
  | "negative"
  | "running"
  /** It goes on only after an answer. */
  | "asked"
  | "waiting"
  | "none";

export const statusClass = (tone?: JsyStatusTone) =>
  tone ? `jsy-status jsy-status--${tone}` : "jsy-status";
