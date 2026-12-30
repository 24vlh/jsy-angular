import { JsyIcon } from "@24vlh/jsy-angular";
import { calendarIcon, logsIcon, trendIcon } from "@24vlh/jsy-css/icons/core.js";
import { Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, RouterLink } from "@angular/router";

const pages = [
  { id: "today", title: "Today", icon: calendarIcon, text: "High water at 14:20." },
  { id: "readings", title: "Readings", icon: trendIcon, text: "Four of six stations reported." },
  { id: "events", title: "Events", icon: logsIcon, text: "The outer pier was closed at 09:10." },
];

@Component({
  selector: "watch-frame",
  imports: [JsyIcon, RouterLink],
  template: `
    <div class="jsy-shell jsy-shell--framed">
      <header class="jsy-shell__header"><strong class="jsy-shell__title">Harbour watch</strong></header>
      <nav class="jsy-navigation jsy-navigation--bottom" aria-label="Harbour watch">
        @for (entry of pages; track entry.id) {
          <a class="jsy-navigation__item" routerLink="." queryParamsHandling="merge" [queryParams]="{ watch: entry.id }"
            [attr.aria-current]="page() === entry ? 'page' : null"><svg [jsyIcon]="entry.icon"></svg>{{ entry.title }}</a>
        }
      </nav>
      <section class="jsy-shell__content jsy-stack">
        <h3>{{ page().title }}</h3>
        <p>{{ page().text }}</p>
      </section>
    </div>
  `,
})
export class WatchFrame {
  readonly pages = pages;
  /** The address decides. In your application each entry is a route of its own. */
  private readonly address = toSignal(inject(ActivatedRoute).queryParamMap);
  readonly page = computed(
    () => pages.find(({ id }) => id === this.address()?.get("watch")) ?? pages[0],
  );
}
