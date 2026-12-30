import { JsyLoadMore } from "@24vlh/jsy-angular/find";
import { Component, signal } from "@angular/core";

const WORDS = ["Anchor", "Ballast", "Current", "Datum", "Ebb", "Fathom", "Gauge", "Harbour"];

@Component({
  selector: "word-list",
  imports: [JsyLoadMore],
  template: `
    <div class="jsy-stack">
      <ul #list>
        @for (word of words(); track word) { <li>{{ word }}</li> }
      </ul>
      <jsy-load-more [list]="list" [shown]="words().length" [total]="8" (requested)="more()"/>
    </div>
  `,
})
export class WordList {
  readonly words = signal(WORDS.slice(0, 3));

  more() {
    this.words.update((words) => WORDS.slice(0, words.length + 3));
  }
}
