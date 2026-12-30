import { inject, LOCALE_ID, numberAttribute } from "@angular/core";

/** Numbers as people of this language write them, without the noise of a computer. */
export function injectNumbers() {
  const numbers = new Intl.NumberFormat(inject(LOCALE_ID));
  return (value: number) => numbers.format(value);
}

/** A number that may also come from an attribute, or none. */
export function optionalNumber(value: unknown) {
  return value === null || value === undefined || value === "" ? undefined : numberAttribute(value);
}
