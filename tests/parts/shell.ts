import { JsyButton, JsyConnectionStatus, JsyFolded } from "@24vlh/jsy-angular";
import { JsySearch, type JsySuggestion } from "@24vlh/jsy-angular/find";
import { Component, signal } from "@angular/core";

/** A menu and two searches that fold away: one of the library, and a form of the application. */
@Component({
  selector: "parts-shell",
  imports: [JsyButton, JsyConnectionStatus, JsyFolded, JsySearch],
  template: `
    <div class="jsy-shell jsy-shell--page">
      <jsy-connection class="jsy-shell__banner"/>
      <header class="jsy-shell__header">
        <h1 class="jsy-shell__title">Shell</h1>
        <search class="jsy-shell__search" id="shell-search" popover jsyFolded>
          <jsy-search label="Find a page" action="/shell" [options]="pages" (chosen)="said.set('chosen ' + $event.id)"
            (searched)="said.set('searched ' + $event)"/>
        </search>
        <div class="jsy-cluster">
          <button jsyButton class="jsy-shell__find" type="button" popovertarget="shell-search">Search</button>
          <button jsyButton class="jsy-shell__menu" type="button" popovertarget="shell-menu">Menu</button>
        </div>
      </header>
      <div class="jsy-shell__body">
        <div class="jsy-shell__sidebar" id="shell-menu" popover jsyFolded #menu="jsyFolded">
          <button jsyButton class="jsy-shell__close" type="button" popovertarget="shell-menu" popovertargetaction="hide">Close menu</button>
          <nav class="jsy-navigation" aria-label="Pages">
            @for (page of pages; track page.id) { <a class="jsy-navigation__item" href="/shell#{{ page.id }}">{{ page.label }}</a> }
          </nav>
          <form (submit)="$event.preventDefault(); said.set('sent'); menu.close()">
            <button jsyButton>Sign out</button>
          </form>
        </div>
        <main class="jsy-shell__content">
          <p id="said">{{ said() }}</p>
          <div id="late-menu" popover jsyFolded>
            <button jsyButton type="button" popovertarget="late-menu" popovertargetaction="hide">Close early</button>
          </div>
          <button jsyButton class="jsy-shell__menu" type="button" popovertarget="late-menu">Open late</button>
          <button jsyButton type="button">Stay here</button>
          <p id="folded">{{ menu.opened() ? "above the page" : "in its place" }}</p>
        </main>
      </div>
    </div>
  `,
})
export class Shell {
  readonly said = signal("");
  readonly pages: readonly JsySuggestion[] = [
    "Stations",
    "Trends",
    "Rounds",
    "Reports",
    "Alerts",
    "Log",
    "Checks",
  ].map((label) => ({ id: label.toLowerCase(), label }));
}
