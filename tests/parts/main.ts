import { provideJsyMainButtons } from "@24vlh/jsy-angular";
import { mergeApplicationConfig } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { App, config } from "./app";

// "?main=neutral" is an application that wants all its main buttons black or white.
const neutral = new URLSearchParams(location.search).get("main") === "neutral";
const providers = neutral ? [provideJsyMainButtons("neutral")] : [];
const page = document.documentElement;
// How far the start came, for a check that waits for its end in vain.
page.setAttribute("data-start", "code");
const app = await bootstrapApplication(App, mergeApplicationConfig(config, { providers }));
page.setAttribute("data-start", "application");
await app.whenStable();
page.setAttribute("data-start", "rest");
// The checks wait for this before they use the page.
page.setAttribute("data-ready", "");
