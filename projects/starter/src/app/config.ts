import { provideJsyLabels, provideJsyPreferences } from "@24vlh/jsy-angular";
import { JSY_SITE, jsyViewTransitions, provideJsyNavigation } from "@24vlh/jsy-angular/site";
import { type ApplicationConfig, provideZonelessChangeDetection } from "@angular/core";
import { provideClientHydration } from "@angular/platform-browser";
import {
  provideRouter,
  type Routes,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from "@angular/router";
import type { VisitForm } from "./visit-form";
import { controlWords } from "./words";

const visitForm = {
  loadComponent: () => import("./visit-form").then((file) => file.VisitForm),
  // Asks before unsaved changes are lost.
  canDeactivate: [(page: VisitForm) => page.session.canLeave()],
};

export const routes: Routes = [
  { path: "", pathMatch: "full", redirectTo: "visits" },
  {
    path: "visits",
    loadComponent: () => import("./visit-list").then((file) => file.VisitList),
  },
  { path: "visits/new", ...visitForm },
  { path: "visits/:id", ...visitForm },
  {
    path: "display",
    loadComponent: () => import("./display").then((file) => file.Display),
  },
  { path: "**", loadComponent: () => import("./not-found").then((file) => file.NotFound) },
];

export const config: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: "enabled" }),
      withViewTransitions(jsyViewTransitions),
    ),
    provideJsyNavigation(),
    provideJsyLabels(controlWords),
    // index.html reads the same key before the first picture.
    provideJsyPreferences({ key: "starter-display", defaults: { theme: "teal" } }),
    { provide: JSY_SITE, useValue: { name: "Harbour visits", address: "https://example.org" } },
  ],
};
