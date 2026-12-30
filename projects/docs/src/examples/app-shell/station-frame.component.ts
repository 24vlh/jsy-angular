import { JsyButton, JsyFolded, JsyIcon } from "@24vlh/jsy-angular";
import { JsySearch, type JsySuggestion } from "@24vlh/jsy-angular/find";
import {
  adjustmentsIcon,
  certificateIcon,
  checklistIcon,
  closeIcon,
  logsIcon,
  menuIcon,
  notificationsIcon,
  reportIcon,
  searchIcon,
  serverIcon,
  trendIcon,
} from "@24vlh/jsy-css/icons/core.js";
import { Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";

const pages = [
  { id: "stations", title: "Stations", icon: serverIcon, text: "Six stations, all on time." },
  { id: "trends", title: "Trends", icon: trendIcon, text: "The level rose by 1.2 m." },
  { id: "rounds", title: "Rounds", icon: checklistIcon, text: "The next round begins at 16:00." },
  { id: "reports", title: "Reports", icon: reportIcon, text: "Three reports wait for a reader." },
  { id: "alerts", title: "Alerts", icon: notificationsIcon, text: "No alert is open." },
  { id: "log", title: "Log", icon: logsIcon, text: "The last entry is from 13:48." },
  { id: "checks", title: "Checks", icon: certificateIcon, text: "All gauges are approved." },
  { id: "settings", title: "Settings", icon: adjustmentsIcon, text: "A reading every 15 minutes." },
];

@Component({
  selector: "station-frame",
  imports: [JsyButton, JsyFolded, JsyIcon, JsySearch, RouterLink],
  templateUrl: "./station-frame.component.html",
})
export class StationFrame {
  readonly pages = pages;
  readonly icons = { close: closeIcon, menu: menuIcon, search: searchIcon };
  /** The search leads to the same pages as the menu. */
  readonly found: readonly JsySuggestion[] = pages.map(({ id, title, icon, text }) => ({
    id,
    label: title,
    detail: text,
    icon,
  }));

  private readonly router = inject(Router);
  private readonly address = toSignal(inject(ActivatedRoute).queryParamMap);
  readonly page = computed(
    () => pages.find(({ id }) => id === this.address()?.get("station")) ?? pages[0],
  );

  open(id: string) {
    this.router.navigate([], { queryParams: { station: id }, queryParamsHandling: "merge" });
  }
}
