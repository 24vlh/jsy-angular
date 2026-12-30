import type { Routes } from "@angular/router";

export const routes: Routes = [
  { path: "reports/:id", loadComponent: () => import("./report-page").then((m) => m.ReportPage) },
];
