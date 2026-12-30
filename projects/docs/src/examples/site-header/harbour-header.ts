import { JsySiteHeader, type JsySiteSection } from "@24vlh/jsy-angular/site";
import { Component } from "@angular/core";

@Component({
  selector: "harbour-header",
  imports: [JsySiteHeader],
  template: `
    <header jsySiteHeader [sections]="sections">
      <a class="jsy-identity" href="/start">Harbour notes</a>
    </header>
  `,
})
export class HarbourHeader {
  readonly sections: readonly JsySiteSection[] = [
    { label: "Header", href: "/site-header" },
    { label: "Search", href: "/search-and-commands" },
    { label: "Filters", href: "/filters" },
  ];
}
