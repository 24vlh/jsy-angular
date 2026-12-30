import type { JsyLabelSet } from "@24vlh/jsy-angular";
import { computed, Injectable, signal } from "@angular/core";

/** What stays out keeps its English words. */
const german: JsyLabelSet = {
  results: {
    range: ({ first, last, total }) => `${first} bis ${last} von ${total}`,
    navigation: "Seiten",
    page: (number) => `Seite ${number}`,
    previous: "Zurück",
    next: "Weiter",
    pageSize: "Zeilen",
  },
  copy: { copied: "Kopiert", manual: "Markiert. Mit Strg+C kopieren." },
  confirm: { cancel: "Abbrechen", confirm: "Weiter" },
};

@Injectable({ providedIn: "root" })
export class Language {
  readonly code = signal<"en" | "de">("en");
  readonly words = computed<JsyLabelSet>(() => (this.code() === "de" ? german : {}));
}
