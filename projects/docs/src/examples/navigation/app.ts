import { JsyConnectionStatus } from "@24vlh/jsy-angular";
import { JsyPages, JsyRouteProgress } from "@24vlh/jsy-angular/site";
import { Component } from "@angular/core";
import { RouterLink, RouterOutlet } from "@angular/router";

@Component({
  selector: "app-root",
  imports: [JsyConnectionStatus, JsyPages, JsyRouteProgress, RouterLink, RouterOutlet],
  template: `
    <jsy-route-progress/>
    <div class="jsy-shell jsy-shell--page">
      <jsy-connection class="jsy-shell__banner"/>
      <header class="jsy-shell__header">
        <nav class="jsy-cluster" aria-label="Main"><a class="jsy-link" routerLink="/reports/north">North basin</a></nav>
      </header>
      <main class="jsy-shell__content"><router-outlet jsyPages/></main>
    </div>
  `,
})
export class App {}
