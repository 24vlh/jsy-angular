import { JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import {
  provideRouter,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
  type Routes,
  withInMemoryScrolling,
} from "@angular/router";
import { Display, Preferences } from "./display";
import { Buttons, Dialogs, Fields, Start } from "./pages";

const pages = [
  {
    path: "start",
    label: "Getting started",
    component: Start,
    icon: "M4 3h12l4 4v14H4zM15 3v6h5M8 13h8M8 17h5",
  },
  { path: "buttons", label: "Buttons", component: Buttons, icon: "M2 5h20v13H2zM7 11h10" },
  {
    path: "fields",
    label: "Labelled fields",
    component: Fields,
    icon: "M3 9h18v10H3zM3 5h8M7 12v4",
  },
  {
    path: "dialogs",
    label: "Dialogs",
    component: Dialogs,
    icon: "M3 3h18v18H3zM3 9h18M16 6h1M13 17h4",
  },
];
const routes: Routes = [
  ...pages.map(({ path, label, component }) => ({
    path,
    component,
    title: `${label} · JSY Angular`,
  })),
  { path: "", pathMatch: "full", redirectTo: "dialogs" },
  { path: "**", redirectTo: "start" },
];

@Component({
  selector: "guide-app",
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Display, JsyButton],
  templateUrl: "./app.html",
  host: {
    class: "jsy guide",
    "[attr.data-jsy-appearance]": "display.settings().appearance",
    "[attr.data-jsy-theme]": "display.settings().theme",
    "[attr.data-jsy-density]": "display.settings().density",
    "[attr.data-jsy-scale]": "display.settings().scale",
  },
})
class Guide {
  readonly display = new Preferences();
  readonly pages = pages;
  readonly panel = signal<"display" | "navigation" | null>(null);
  toggle(panel: "display" | "navigation") {
    this.panel.update((current) => (current === panel ? null : panel));
    if (this.panel() === "navigation") window.scrollTo(0, 0);
  }
}

bootstrapApplication(Guide, {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: "enabled" })),
  ],
});
