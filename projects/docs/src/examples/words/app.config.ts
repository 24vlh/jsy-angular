import { provideJsyLabels } from "@24vlh/jsy-angular";
import { type ApplicationConfig, inject } from "@angular/core";
import { Language } from "./language";

export const appConfig: ApplicationConfig = {
  providers: [provideJsyLabels(() => inject(Language).words)],
};
