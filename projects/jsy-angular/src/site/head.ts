import { DOCUMENT } from "@angular/common";
import { DestroyRef, effect, Injectable, InjectionToken, inject } from "@angular/core";
import { documentTitle, headElements, type JsyPage, type JsySite } from "./head-state";

const MARK = "data-jsy-head";

export const JSY_SITE = new InjectionToken<JsySite | null>("JSY site", {
  providedIn: "root",
  factory: () => null,
});

@Injectable({ providedIn: "root" })
class Head {
  private readonly document = inject(DOCUMENT);
  private readonly site = inject(JSY_SITE);
  private owner: object | null = null;

  write(owner: object, page: JsyPage) {
    this.owner = owner;
    this.document.title = documentTitle(page, this.site);
    // Also what the server wrote for this page and what the page before left behind.
    this.clear();
    const { head } = this.document;
    // Tags in index.html may describe the same thing. The page knows better.
    for (const { tag, attributes, text } of headElements(page, this.site)) {
      const element = this.document.createElement(tag);
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
      element.setAttribute(MARK, "");
      if (text !== undefined) element.textContent = text;
      const key = attributes.name ?? attributes.property;
      const attribute = attributes.name ? "name" : "property";
      if (tag === "meta" && key) {
        for (const old of head.querySelectorAll(`meta[${attribute}="${key}"]`)) old.remove();
      }
      if (attributes.rel === "canonical")
        for (const old of head.querySelectorAll('link[rel="canonical"]')) old.remove();
      // The page on the server knows only the older name.
      head.appendChild(element);
    }
  }

  // The next page may have written its own head before this one is destroyed.
  release(owner: object) {
    if (this.owner !== owner) return;
    this.owner = null;
    this.clear();
  }

  private clear() {
    for (const element of this.document.head.querySelectorAll(`[${MARK}]`)) element.remove();
  }
}

/**
 * Describe the page of a component: title, address, sharing picture and structured data.
 * The function may read signals. Null keeps the head as it is, for example while a record loads.
 */
export function pageHead(page: () => JsyPage | null) {
  const head = inject(Head);
  const owner = {};
  effect(() => {
    const current = page();
    if (current) head.write(owner, current);
  });
  inject(DestroyRef).onDestroy(() => head.release(owner));
}
