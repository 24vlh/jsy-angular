import { provideJsyPreferences } from "@24vlh/jsy-angular";
import type { ApplicationConfig } from "@angular/core";

export const appConfig: ApplicationConfig = {
  providers: [provideJsyPreferences({ defaults: { theme: "teal", density: "compact" } })],
};
