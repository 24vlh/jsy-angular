import {
  JSY_DISPLAY_OPTIONS,
  JsyButton,
  JsyDisplayControls,
  JsyPreferences,
} from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { pageHead } from "@24vlh/jsy-angular/site";
import { Component, inject } from "@angular/core";
import { words } from "./words";

const LABELS: Readonly<Record<string, string>> = {
  appearance: "Light or dark",
  theme: "Colour",
  density: "Spacing",
  scale: "Text size",
  motion: "Movement",
  system: "Like this device",
  contrast: "High contrast",
  reduce: "Less",
};

/** Colours and text size. The browser of the reader keeps the choice. */
@Component({
  selector: "app-display",
  imports: [JsyButton, JsyDisplayControls, JsyField, JsyFieldControl],
  host: { class: "jsy-stack" },
  template: `
    <h1>{{ words.display }}</h1>
    <form class="jsy-stack jsy-measure" [jsyDisplayControls]="preferences.settings"
      (changeRequested)="preferences.change($event)" (resetRequested)="preferences.reset()">
      @for (setting of settings; track setting.name) {
        <jsy-field [label]="setting.label">
          <select jsyFieldControl class="jsy-select" [name]="setting.name">
            @for (option of setting.options; track option.value) {
              <option [value]="option.value">{{ option.label }}</option>
            }
          </select>
        </jsy-field>
      }
      <div><button jsyButton type="reset">As it was</button></div>
    </form>
  `,
})
export class Display {
  protected readonly words = words;
  protected readonly preferences = inject(JsyPreferences);
  protected readonly settings = Object.entries(JSY_DISPLAY_OPTIONS).map(([name, options]) => ({
    name,
    label: LABELS[name],
    // "custom" needs a pair of colours of your own.
    options: options
      .filter((value) => value !== "custom")
      .map((value) => ({ value, label: labelOf(name, value) })),
  }));

  constructor() {
    pageHead(() => ({ title: words.display, hidden: true }));
  }
}

function labelOf(name: string, value: string) {
  if (name === "scale") return `${value} %`;
  return LABELS[value] ?? value[0].toUpperCase() + value.slice(1);
}
