import { JsyButton, JsySurface } from "@24vlh/jsy-angular";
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
import {
  Buttons,
  Cards,
  DateTime,
  Dialogs,
  Fields,
  Files,
  GuidedForms,
  LiveActivity,
  Menus,
  Notifications,
  Outcomes,
  Quantities,
  RecordInspector,
  Records,
  Reorder,
  Review,
  SearchableSelection,
  Start,
  Surfaces,
  Tabs,
  Workspace,
} from "./pages";

const pages = [
  {
    path: "start",
    label: "Getting started",
    component: Start,
    icon: "M4 3h12l4 4v14H4zM15 3v6h5M8 13h8M8 17h5",
  },
  {
    path: "display",
    label: "Display settings",
    component: Surfaces,
    icon: "M3 4h18v13H3zM8 21h8M12 17v4M7 8v5M10 10h7",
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
  {
    path: "notifications",
    label: "Result announcements",
    component: Notifications,
    icon: "M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM10 20a2 2 0 0 0 4 0",
  },
  {
    path: "tabs",
    label: "Tabs",
    component: Tabs,
    icon: "M3 9h18v11H3zM3 9V4h6v5M9 5h6v4M15 5h6v4",
  },
  {
    path: "menus",
    label: "Command menus",
    component: Menus,
    icon: "M3 4h18v16H3zM7 8h10M7 12h10M7 16h6",
  },
  {
    path: "searchable-selection",
    label: "Searchable selection",
    component: SearchableSelection,
    icon: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10l2 2 4-4",
  },
  {
    path: "quantities",
    label: "Quantity input",
    component: Quantities,
    icon: "M2 12h5m10 0h5m-2.5-2.5v5M10 5h4v14h-4z",
  },
  {
    path: "date-time",
    label: "Date and time",
    component: DateTime,
    icon: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-14 5h3m4 0h3",
  },
  {
    path: "guided-forms",
    label: "Guided forms",
    component: GuidedForms,
    icon: "M9 5h12M9 12h12M9 19h12M2 5l1 1 3-3M2 12l1 1 3-3M2 19h3",
  },
  {
    path: "files",
    label: "File chooser",
    component: Files,
    icon: "M2 7V5a1 1 0 0 1 1-1h6l2 2h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7ZM2 9h20M12 17v-5m-2 2 2-2 2 2",
  },
  {
    path: "record-inspector",
    label: "Selection and inspection",
    component: RecordInspector,
    icon: "M3 4h7v7H3zM4 7l2 2 3-4M14 5h7m-7 4h5M3 15h7m-7 4h5m12-2a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm-1 3 3 3",
  },
  {
    path: "workspace",
    label: "Resizable workspace",
    component: Workspace,
    icon: "M3 4h18v16H3zM11 4v16M7 10l-2 2 2 2m9-4 2 2-2 2",
  },
  {
    path: "records",
    label: "Sortable results",
    component: Records,
    icon: "M3 4h18v16H3zM3 9h18M3 14h9M10 9v11M16 12v5m-2-2 2 2 2-2",
  },
  {
    path: "cards",
    label: "Application panels",
    component: Cards,
    icon: "M3 4h18v16H3zM3 10h18M6 7h3m8 0h1M6 17l4-4 4 3 4-4",
  },
  {
    path: "reorder",
    label: "Reorderable lists",
    component: Reorder,
    icon: "M7 4v16M3 8l4-4 4 4M3 16l4 4 4-4M14 5h7m-7 7h7m-7 7h7",
  },
  {
    path: "review",
    label: "Review and confirmation",
    component: Review,
    icon: "M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6",
  },
  {
    path: "outcomes",
    label: "Outcomes and recovery",
    component: Outcomes,
    icon: "M3 6l2 2 4-5M13 6h8M3 15l2 2 4-5M13 15h8M13 20h5",
  },
  {
    path: "live-logs",
    label: "Live activity",
    component: LiveActivity,
    icon: "M3 5h18M3 19h18M2 12h5l3-4 4 8 3-4h5",
  },
];
const routes: Routes = [
  ...pages.map(({ path, label, component }) => ({
    path,
    component,
    title: `${label} · JSY Angular`,
  })),
  { path: "", pathMatch: "full", redirectTo: "start" },
  { path: "**", redirectTo: "start" },
];

@Component({
  selector: "guide-app",
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Display, JsyButton, JsySurface],
  templateUrl: "./app.html",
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
