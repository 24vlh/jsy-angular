import { DOCUMENT } from "@angular/common";
import { DestroyRef, Injectable, inject } from "@angular/core";
import { Modals } from "./modals";

/** After this time the words are gone, so nobody meets them a second time while reading the page. */
const KEPT = 5000;

/**
 * Says something to a screen reader for a control that leaves the page while it has nothing to
 * say. It has one region of its own, because only what arrives in a known region is announced.
 */
@Injectable({ providedIn: "root" })
export class Voice {
  private readonly page = inject(DOCUMENT);
  private readonly modals = inject(Modals);
  private region?: HTMLElement;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      this.region?.remove();
    });
  }

  /** Call it in the browser, before there is anything to say. */
  ready() {
    if (this.region) return this.region;
    const region = this.page.createElement("span");
    region.className = "jsy-sr-only";
    region.setAttribute("role", "status");
    this.modals.carry(region);
    this.region = region;
    return region;
  }

  say(text: string) {
    const region = this.ready();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      region.textContent = "";
    }, KEPT);
    // Two parts may say the same. It is one piece of news.
    if (region.textContent !== text) region.textContent = text;
  }
}
