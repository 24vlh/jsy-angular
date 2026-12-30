import { LOCALE_ID } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { PilotApp } from "./app";

bootstrapApplication(PilotApp, { providers: [{ provide: LOCALE_ID, useValue: "en-GB" }] });
