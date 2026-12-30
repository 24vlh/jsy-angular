import {
  type JsyAppEntry,
  JsyAppearanceButton,
  JsyAppMenu,
  JsyBreadcrumbs,
  JsySegmented,
} from "@24vlh/jsy-angular/frame";
import {
  adjustmentsIcon,
  calendarIcon,
  checklistIcon,
  gridIcon,
  logsIcon,
  mailIcon,
  trendIcon,
} from "@24vlh/jsy-css/icons/core.js";
import { Component, computed, inject, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute } from "@angular/router";

/** Each page has an address. In your application it is a route of its own, such as "/boats". */
const PAGES: readonly JsyAppEntry[] = [
  { href: "/app-shell", label: "Today", icon: calendarIcon, near: true },
  { href: "/app-shell?office=berths", label: "Berths", icon: gridIcon },
  {
    href: "/app-shell?office=pumps",
    label: "Pumps",
    icon: trendIcon,
    state: { tone: "warning", words: "One pump stands still" },
  },
  { href: "/app-shell?office=events", label: "Events", icon: logsIcon },
  {
    href: "/app-shell?office=letters",
    label: "Letters to answer",
    short: "Letters",
    icon: mailIcon,
    count: { number: 3, words: "3 wait for an answer" },
    near: true,
  },
  { href: "/app-shell?office=watch", label: "Watch", icon: checklistIcon, startsGroup: true },
  { href: "/app-shell?office=settings", label: "Settings", icon: adjustmentsIcon, near: true },
];

@Component({
  selector: "harbour-office",
  imports: [JsyAppMenu, JsyAppearanceButton, JsyBreadcrumbs, JsySegmented],
  template: `
    <div class="jsy-shell jsy-shell--framed">
      <header class="jsy-shell__header">
        <strong class="jsy-shell__title">Harbour office</strong>
        <jsy-appearance-button/>
      </header>
      <div class="jsy-shell__body">
        <jsy-app-menu [entries]="pages" [labels]="{ name: 'Harbour office' }"/>
        <section class="jsy-shell__content jsy-stack">
          @if (page() !== pages[0]) {
            <nav jsyBreadcrumbs [steps]="[{ href: '/app-shell', label: 'Today' }]" [here]="page().label"></nav>
          }
          <h3>{{ page().label }}</h3>
          <jsy-segmented label="Which boats" [options]="kinds" [(value)]="kind"/>
          <p>{{ texts[kind()] }}</p>
        </section>
      </div>
    </div>
  `,
})
export class HarbourOffice {
  readonly pages = PAGES;
  readonly kind = signal("all");
  readonly kinds = [
    { value: "all", label: "Every boat" },
    { value: "arriving", label: "Arriving today", count: 2 },
    { value: "leaving", label: "Leaving today", disabledReason: "The list comes at 18:00." },
  ];
  readonly texts: Readonly<Record<string, string>> = {
    all: "Eleven boats have a berth.",
    arriving: "Skua comes at 14:20 and Tern at 16:05.",
  };
  private readonly address = toSignal(inject(ActivatedRoute).queryParamMap);
  readonly page = computed(
    () => PAGES.find(({ href }) => href.endsWith(`=${this.address()?.get("office")}`)) ?? PAGES[0],
  );
}
