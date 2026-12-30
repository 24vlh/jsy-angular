import { Injectable } from "@angular/core";

const KEYWORDS = [
  "high tide",
  "low tide",
  "tide gauge",
  "tide table",
  "night",
  "night watch",
  "fog",
  "fog horn",
];

@Injectable()
export class FilmKeywordsService {
  /** Replace the wait with a request, such as fetch(`/api/keywords?like=${query}`, { signal }). */
  readonly find = async (query: string, signal: AbortSignal) => {
    const term = query.trim().toLowerCase();
    // The answer for "tide" is slow. A word that was confirmed meanwhile stays confirmed.
    await new Promise((done) => setTimeout(done, term === "tide" ? 1500 : 200));
    signal.throwIfAborted();
    return KEYWORDS.filter((keyword) => keyword.includes(term));
  };
}
