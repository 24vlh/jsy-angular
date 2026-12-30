import type { JsySuggestionSource } from "@24vlh/jsy-angular/find";
import { Injectable } from "@angular/core";

const ENTRIES = [
  { group: "Stations", label: "North basin", detail: "The tide arrives here twenty minutes late." },
  {
    group: "Stations",
    label: "South quay",
    detail: "Stone steps show the height without a gauge.",
  },
  { group: "Stations", label: "Outer pier", detail: "The first station to feel a storm." },
  {
    group: "Articles",
    label: "How to read a tide chart",
    detail: "Find the peaks and the time between them.",
  },
  {
    group: "Articles",
    label: "Draw your own tide curve",
    detail: "Six readings are enough for a first one.",
  },
  {
    group: "Articles",
    label: "How big is the bay?",
    detail: "A walk at low tide, a boat trip at high tide.",
  },
  {
    group: "Films",
    label: "Spring tide at South quay",
    detail: "Twelve seconds show a whole day.",
  },
].map((entry, index) => ({ ...entry, id: `entry-${index}`, href: "/search-and-commands" }));

/** Stands in for a search on your server. */
@Injectable({ providedIn: "root" })
export class Library {
  find(query: string) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return ENTRIES.filter(({ label, detail }) =>
      words.every((word) => `${label} ${detail}`.toLowerCase().includes(word)),
    );
  }

  /** With a server: fetch(address, { signal }) and return its entries. */
  readonly suggest: JsySuggestionSource = async (query, signal) => {
    await new Promise((done) => setTimeout(done, 250));
    signal.throwIfAborted();
    return this.find(query);
  };
}
