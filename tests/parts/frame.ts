import { JsyDisplayControls, JsyPreferences } from "@24vlh/jsy-angular";
import {
  injectRoom,
  type JsyAppEntry,
  JsyAppearanceButton,
  JsyAppMenu,
  JsyBreadcrumbs,
  type JsySegment,
  JsySegmented,
} from "@24vlh/jsy-angular/frame";
import { Component, inject, signal } from "@angular/core";

const boats = ["Skua", "Tern", "Gull", "Auk", "Fulmar"];
const MANY: readonly JsyAppEntry[] = [
  { href: "/frame", label: "Overview of the harbour", short: "Overview", near: true },
  ...boats.map((boat) => ({
    href: `/frame?boat=${boat}`,
    label: boat,
    state: boat === "Gull" ? { tone: "warning" as const, words: "Late" } : undefined,
    count: boat === "Tern" ? { number: 3, words: "3 new messages" } : undefined,
  })),
  { href: "/frame?page=crew", label: "Crew", near: true, startsGroup: true },
  { href: "/far", label: "Far away", short: "Far", near: true },
];

/** The frame of an application with more pages than a phone has room for below it. */
@Component({
  selector: "parts-frame",
  imports: [JsyAppMenu, JsyAppearanceButton, JsyBreadcrumbs, JsyDisplayControls, JsySegmented],
  template: `
    <div class="jsy-shell">
      <header class="jsy-shell__header"><strong class="jsy-shell__title">Harbour</strong><jsy-appearance-button/></header>
      <div class="jsy-shell__body">
        <jsy-app-menu [entries]="few() ? some : many"/>
        <main class="jsy-shell__content jsy-stack">
          <nav jsyBreadcrumbs [steps]="steps" here="Papers"></nav>
          <h1>Papers</h1>
          <input id="note" aria-label="Note">
          <div><jsy-segmented label="Boat" name="boat" [options]="fleet" [(value)]="boat"/></div>
          <div><jsy-segmented label="Side" [options]="sides" value="port"/></div>
          <div><jsy-segmented label="Harbour" [options]="twelve" value="Pier 3"/></div>
          <div><jsy-segmented label="Season" [options]="[{ value: 'winter', label: 'Winter' }]" value="winter"/></div>
          <p id="boat">{{ boat() }}</p>
          <p id="room">{{ beside() ? "wide" : "narrow" }}</p>
          <button type="button" id="few" (click)="few.set(true)">Fewer pages</button>
          <form [jsyDisplayControls]="preferences.settings" (changeRequested)="preferences.change($event)">
            <label>Appearance <select name="appearance"><option value="system">Device</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
            <label>Text <select name="scale"><option value="100">Usual</option><option value="200">Double</option></select></label>
          </form>
        </main>
      </div>
    </div>
  `,
})
export class Frame {
  readonly preferences = inject(JsyPreferences);
  readonly many = MANY;
  readonly some = MANY.slice(-3);
  readonly few = signal(false);
  readonly steps = [
    { href: "/", label: "Harbour" },
    { href: "/far", label: "Fleet" },
  ];
  readonly boat = signal<string | null>("tern");
  readonly fleet: readonly JsySegment[] = [
    { value: "skua", label: "Skua under repair", count: 4 },
    { value: "tern", label: "Tern on her way" },
    { value: "gull", label: "Gull in the harbour", disabledReason: "She has no papers yet." },
  ];
  readonly sides = [
    { value: "port", label: "Port" },
    { value: "starboard", label: "Starboard" },
  ];
  readonly twelve = Array.from({ length: 12 }, (_, index) => ({
    value: `Pier ${index + 1}`,
    label: `Pier ${index + 1}`,
  }));
  protected readonly beside = injectRoom().atLeast(30);
}
