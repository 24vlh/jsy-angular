import { dateText } from "../time-state";

/** The shape of an error in Angular Signal Forms. "message" wins over the words of the library. */
export interface JsyFieldError {
  readonly kind?: string;
  readonly message?: string;
}

/** The part of a Signal Forms field that a label, a hint and an error need. */
export interface JsyFieldState {
  readonly errors: () => readonly JsyFieldError[];
  readonly touched: () => boolean;
}
export type JsyFieldTree = () => JsyFieldState;

export interface ErrorWords {
  readonly required: string;
  readonly min: (limit: string) => string;
  readonly max: (limit: string) => string;
  readonly minLength: (limit: number) => string;
  readonly maxLength: (limit: number) => string;
  readonly email: string;
  readonly number: string;
  readonly whole: string;
  readonly step: string;
  readonly invalid: string;
}

function limitOf(error: JsyFieldError, name: string) {
  return (error as Readonly<Record<string, unknown>>)[name];
}

function spoken(limit: unknown, locale: string) {
  if (limit instanceof Date)
    return dateText(new Intl.DateTimeFormat(locale, { dateStyle: "medium" }), limit);
  if (typeof limit === "number") return new Intl.NumberFormat(locale).format(limit);
  return String(limit ?? "");
}

export function errorText(error: JsyFieldError, words: ErrorWords, locale: string) {
  if (error.message) return error.message;
  switch (error.kind) {
    case "required":
      return words.required;
    case "min":
      return words.min(spoken(limitOf(error, "min"), locale));
    case "minDate":
      return words.min(spoken(limitOf(error, "minDate"), locale));
    case "max":
      return words.max(spoken(limitOf(error, "max"), locale));
    case "maxDate":
      return words.max(spoken(limitOf(error, "maxDate"), locale));
    case "minLength":
      return words.minLength(Number(limitOf(error, "minLength")));
    case "maxLength":
      return words.maxLength(Number(limitOf(error, "maxLength")));
    case "email":
      return words.email;
    case "number":
      return words.number;
    case "whole":
      return words.whole;
    case "step":
      return words.step;
    default:
      return words.invalid;
  }
}

/** Each sentence once, in the order of the rules. */
export function errorTexts(errors: readonly JsyFieldError[], words: ErrorWords, locale: string) {
  return [...new Set(errors.map((error) => errorText(error, words, locale)))];
}
