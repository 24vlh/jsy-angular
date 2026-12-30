import type { ElementRef } from "@angular/core";

/** Somebody began a date or a time and did not finish it. The browser gives no value for it. */
export const halfTyped = (field: ElementRef<HTMLInputElement>) =>
  field.nativeElement.validity.badInput;

/** Safari leaves a half typed date in its field when an empty value is written over it. */
export function writeTyped(
  { nativeElement: field }: ElementRef<HTMLInputElement>,
  value?: string | null,
) {
  field.value = value ?? "";
  if (!value && field.validity.badInput) field.valueAsDate = null;
}

const FOCUS = ["focusin", "focus", "focusout", "blur"];

/**
 * Enter sends a form while the field still has the focus. Firefox looks at a half typed date only
 * when the focus leaves, so it leaves and comes back here. Nobody else hears about it.
 */
export function lookAtTyped({ target }: Event) {
  const field = target as HTMLInputElement;
  const view = field.ownerDocument.defaultView;
  if (!view || field.value || field.validity.badInput) return;
  const quiet = (event: Event) => event.stopImmediatePropagation();
  for (const type of FOCUS) view.addEventListener(type, quiet, true);
  field.blur();
  field.focus({ preventScroll: true });
  for (const type of FOCUS) view.removeEventListener(type, quiet, true);
}
