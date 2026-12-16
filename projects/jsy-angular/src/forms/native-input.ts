/** Native constraints, before application validation. */
export type JsyInputIssue =
  "badInput" | "valueMissing" | "rangeUnderflow" | "rangeOverflow" | "stepMismatch" | null;

export function issueOf(input: HTMLInputElement): JsyInputIssue {
  const valid = input.validity;
  if (valid.badInput) return "badInput";
  if (valid.valueMissing) return "valueMissing";
  if (valid.rangeUnderflow) return "rangeUnderflow";
  if (valid.rangeOverflow) return "rangeOverflow";
  if (valid.stepMismatch) return "stepMismatch";
  return null;
}
