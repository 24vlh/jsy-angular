import { mergeApplicationConfig } from "@angular/core";
import { type BootstrapContext, bootstrapApplication } from "@angular/platform-browser";
import { provideServerRendering, RenderMode, withRoutes } from "@angular/ssr";
import { App } from "./app/app";
import { config } from "./app/config";

const server = mergeApplicationConfig(config, {
  providers: [
    provideServerRendering(
      withRoutes([
        { path: "visits/new", renderMode: RenderMode.Prerender },
        // The records are not known while the application is built.
        { path: "visits/:id", renderMode: RenderMode.Client },
        { path: "**", renderMode: RenderMode.Prerender },
      ]),
    ),
  ],
});

export default (context: BootstrapContext) => bootstrapApplication(App, server, context);
