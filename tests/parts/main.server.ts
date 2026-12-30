import { mergeApplicationConfig } from "@angular/core";
import { type BootstrapContext, bootstrapApplication } from "@angular/platform-browser";
import { provideServerRendering } from "@angular/ssr";
import { App, config } from "./app";

const server = mergeApplicationConfig(config, { providers: [provideServerRendering()] });

export default (context: BootstrapContext) => bootstrapApplication(App, server, context);
