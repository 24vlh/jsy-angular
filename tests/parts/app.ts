import { JsyConnectionStatus, JsyPreferences, provideJsyPreferences } from "@24vlh/jsy-angular";
import { provideJsyConsent } from "@24vlh/jsy-angular/consent";
import {
  JSY_SITE,
  JsyPages,
  JsyRouteProgress,
  jsyViewTransitions,
  pageHead,
  provideJsyNavigation,
} from "@24vlh/jsy-angular/site";
import {
  type ApplicationConfig,
  Component,
  inject,
  provideZonelessChangeDetection,
} from "@angular/core";
import { provideClientHydration } from "@angular/platform-browser";
import {
  provideRouter,
  RouterLink,
  RouterOutlet,
  type Routes,
  withInMemoryScrolling,
  withViewTransitions,
} from "@angular/router";
import { Actions } from "./actions";
import { Activities } from "./activity";
import { Buttons } from "./buttons";
import { Calendars } from "./calendar";
import { Charts } from "./charts";
import { CodeApp } from "./code-app";
import { Compared } from "./compared";
import { Data } from "./data";
import { Described } from "./described";
import { Editor } from "./editor";
import { Find, Header, Rows } from "./find";
import { Forms } from "./forms";
import { Frame } from "./frame";
import { Logs } from "./log";
import { Long } from "./long";
import { Many } from "./many";
import { Operations } from "./operations";
import { Proof } from "./proof";
import type { Recovery } from "./recovery";
import { Removed } from "./removed";
import { Settings } from "./settings";
import { Tags } from "./tags";
import { Times } from "./times";
import { Widths } from "./widths";

@Component({
  selector: "parts-home",
  imports: [RouterLink],
  template: `
    <h1>Home</h1>
    <div class="jsy-stack">
      @for (row of rows; track row) { <p>Line {{ row }}</p> }
      <a routerLink="/far" id="far">To the far page</a>
      @for (row of rows; track row) { <p>Line {{ row }}</p> }
    </div>
  `,
})
export class Home {
  readonly rows = Array.from({ length: 40 }, (_, index) => index);
  constructor() {
    pageHead(() => ({
      title: "Home",
      description: "Where the parts start",
      address: "/",
      data: { "@type": "WebSite" },
    }));
  }
}

@Component({
  selector: "parts-far",
  template: `<h1>Far</h1><p>Nothing else.</p>`,
})
export class Far {
  constructor() {
    pageHead(() => ({ title: "Far", address: "/far" }));
  }
}

const wait = () => new Promise<boolean>((done) => setTimeout(() => done(true), 700));

export const routes: Routes = [
  { path: "", pathMatch: "full", component: Home },
  { path: "actions", component: Actions },
  { path: "activity", component: Activities },
  { path: "charts", component: Charts },
  { path: "buttons", component: Buttons },
  {
    path: "forms",
    component: Forms,
    canDeactivate: [(page: Forms) => page.session.canLeave()],
  },
  { path: "calendar", component: Calendars },
  { path: "code-app", component: CodeApp },
  { path: "frame", component: Frame },
  { path: "log", component: Logs },
  { path: "long", component: Long },
  { path: "many", component: Many, data: { count: 2000 } },
  { path: "some", component: Many, data: { count: 300 } },
  { path: "compared", component: Compared },
  { path: "proof", component: Proof },
  { path: "data", component: Data },
  { path: "editor", component: Editor },
  { path: "find", component: Find },
  { path: "rows", component: Rows },
  { path: "header", component: Header },
  { path: "people", loadComponent: () => import("./people").then((file) => file.People) },
  {
    path: "harnesses",
    loadComponent: () => import("./harnesses").then((file) => file.Harnesses),
  },
  { path: "operations", component: Operations },
  { path: "tags", component: Tags },
  { path: "times", component: Times },
  { path: "removed", component: Removed },
  { path: "settings", component: Settings },
  { path: "described", component: Described },
  { path: "media", loadComponent: () => import("./media").then((file) => file.Media) },
  { path: "jobs", loadComponent: () => import("./jobs").then((file) => file.Jobs) },
  { path: "shell", loadComponent: () => import("./shell").then((file) => file.Shell) },
  {
    path: "password",
    loadComponent: () => import("./password").then((file) => file.Password),
  },
  {
    path: "recovery",
    loadComponent: () => import("./recovery").then((file) => file.Recovery),
    canDeactivate: [(page: Recovery) => page.canLeave()],
  },
  { path: "press", loadComponent: () => import("./press").then((file) => file.Press) },
  { path: "widths", component: Widths },
  {
    path: "on-picture",
    loadComponent: () => import("./on-picture").then((file) => file.OnPicture),
  },
  { path: "far", component: Far, canActivate: [() => wait()] },
];

@Component({
  selector: "parts-app",
  imports: [JsyConnectionStatus, JsyPages, JsyRouteProgress, RouterLink, RouterOutlet],
  template: `
    <jsy-route-progress/>
    <header class="jsy-cluster">
      <nav class="jsy-cluster" aria-label="Pages">
        <a routerLink="/">Home</a>
        <a routerLink="/actions">Actions</a>
        <a routerLink="/forms">Forms</a>
        <a routerLink="/data">Data</a>
        <a routerLink="/find">Find</a>
        <a routerLink="/rows">Rows</a>
        <a routerLink="/header">Header</a>
        <a routerLink="/people">People</a>
        <a routerLink="/operations">Operations</a>
        <a routerLink="/media">Media</a>
      </nav>
      <button type="button" id="teal" (click)="preferences.change({ theme: 'teal', density: 'compact' })">Teal</button>
      <button type="button" id="reset-display" (click)="preferences.reset()">As it was</button>
    </header>
    <jsy-connection/>
    <main><router-outlet jsyPages/></main>
  `,
})
export class App {
  readonly preferences = inject(JsyPreferences);
}

export const config: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: "enabled" }),
      withViewTransitions(jsyViewTransitions),
    ),
    provideJsyNavigation(),
    provideJsyPreferences({ key: "parts-display" }),
    provideJsyConsent({
      key: "parts-consent",
      purposes: [
        { id: "films", label: "Films", detail: "Harbour Films learns which film you open." },
        { id: "visits", label: "Counting visits" },
      ],
    }),
    { provide: JSY_SITE, useValue: { name: "Parts", address: "https://example.org" } },
  ],
};
