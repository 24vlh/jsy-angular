import { JsyConnectionStatus, JsyIcon, type JsyIconData } from "@24vlh/jsy-angular";
import { JsyPages, JsyRouteProgress } from "@24vlh/jsy-angular/site";
import { adjustmentsIcon, checklistIcon } from "@24vlh/jsy-css/icons/core.js";
import { Component } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { words } from "./words";

/** The frame around every page. */
@Component({
  selector: "app-root",
  imports: [
    JsyConnectionStatus,
    JsyIcon,
    JsyPages,
    JsyRouteProgress,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  template: `
    <jsy-route-progress/>
    <div class="jsy-shell jsy-shell--page">
      <jsy-connection class="jsy-shell__banner"/>
      <header class="jsy-shell__header"><strong class="jsy-text-heading">{{ words.title }}</strong></header>
      <div class="jsy-shell__body">
        <details class="jsy-shell__sidebar" open>
          <summary>Menu</summary>
          <nav class="jsy-navigation" aria-label="Main">
            @for (page of pages; track page.path) {
              <a class="jsy-navigation__item" routerLinkActive ariaCurrentWhenActive="page" [routerLink]="page.path">
                <svg [jsyIcon]="page.icon"></svg>{{ page.label }}
              </a>
            }
          </nav>
        </details>
        <main class="jsy-shell__content">
          <router-outlet jsyPages/>
        </main>
      </div>
    </div>
  `,
})
export class App {
  protected readonly words = words;
  protected readonly pages: readonly { path: string; label: string; icon: JsyIconData }[] = [
    { path: "/visits", label: words.visits, icon: checklistIcon },
    { path: "/display", label: words.display, icon: adjustmentsIcon },
  ];
}
