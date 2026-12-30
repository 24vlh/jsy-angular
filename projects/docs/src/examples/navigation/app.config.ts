import {
  JSY_SITE,
  type JsySite,
  jsyViewTransitions,
  provideJsyNavigation,
} from "@24vlh/jsy-angular/site";
import type { ApplicationConfig } from "@angular/core";
import { provideClientHydration } from "@angular/platform-browser";
import { provideRouter, withInMemoryScrolling, withViewTransitions } from "@angular/router";
import { routes } from "./app.routes";

const site: JsySite = { name: "Harbour", address: "https://example.org", locale: "en-GB" };

export const appConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: "enabled", anchorScrolling: "enabled" }),
      withViewTransitions(jsyViewTransitions),
    ),
    provideJsyNavigation(),
    { provide: JSY_SITE, useValue: site },
  ],
};
