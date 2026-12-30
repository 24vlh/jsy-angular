import { afterRenderEffect, computed, type Signal, signal } from "@angular/core";
import { injectZone } from "../format-options";
import { dayIn, untilQuarter } from "../time-state";

/** The day that is today in the zone of the application. A page that stays open moves on at midnight. */
export function injectToday(): Signal<string> {
  const zone = injectZone();
  const now = signal(Date.now());
  afterRenderEffect((cleanup) => {
    now();
    const timer = setTimeout(() => now.set(Date.now()), untilQuarter(Date.now()));
    cleanup(() => clearTimeout(timer));
  });
  return computed(() => dayIn(zone())(now()));
}
