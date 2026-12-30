import { InjectionToken, inject, type Provider, type Signal } from "@angular/core";

/** What one application decides about its times and numbers. The language is LOCALE_ID of Angular. */
export interface JsyFormats {
  /** The zone in which times are shown, such as Europe/Helsinki. Without it the zone of the reader. */
  readonly timeZone?: string;
  /** Temperatures always arrive in degrees Celsius. This decides how they are read. */
  readonly temperature?: "celsius" | "fahrenheit";
}

/** @internal */
export const FORMATS = new InjectionToken<() => JsyFormats>("JSY formats", {
  providedIn: "root",
  factory: () => () => ({}),
});

/**
 * Zone and units for the whole application, or for one component and everything inside it.
 * A function may read signals, so a zone that arrives later counts at once. It runs where inject() works.
 */
export function provideJsyFormats(formats: JsyFormats | (() => Signal<JsyFormats>)): Provider {
  return {
    provide: FORMATS,
    useFactory: () => (typeof formats === "function" ? formats() : () => formats),
  };
}

/** @internal */
export const injectZone = () => {
  const formats = inject(FORMATS);
  return () => formats().timeZone;
};
