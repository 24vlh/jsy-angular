import {
  JSY_DISPLAY_OPTIONS,
  JsyButton,
  JsyDisplayControls,
  type JsyDisplaySettings,
} from "@24vlh/jsy-angular";
import { Component, input, signal } from "@angular/core";

const defaults: JsyDisplaySettings = {
  appearance: "light",
  theme: "blue",
  density: "regular",
  scale: "100",
};

function restore(): JsyDisplaySettings {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("jsy-angular-guide") ?? "{}");
    if (saved && typeof saved === "object") {
      const values = { ...defaults };
      for (const key of Object.keys(defaults) as (keyof JsyDisplaySettings)[]) {
        const value: unknown = Reflect.get(saved, key);
        const choices: readonly string[] = JSY_DISPLAY_OPTIONS[key];
        if (typeof value === "string" && choices.includes(value)) {
          Object.assign(values, { [key]: value });
        }
      }
      return values;
    }
  } catch {
    /* Storage is optional in the guide. */
  }
  return defaults;
}

export class Preferences {
  readonly settings = signal(restore());
  change(next: JsyDisplaySettings) {
    this.settings.set(next);
    try {
      localStorage.setItem("jsy-angular-guide", JSON.stringify(next));
    } catch {
      /* Keep the active settings if storage is unavailable. */
    }
  }
}

@Component({
  selector: "guide-display",
  imports: [JsyButton, JsyDisplayControls],
  templateUrl: "./display.html",
})
export class Display {
  readonly preferences = input.required<Preferences>();
  readonly choices = JSY_DISPLAY_OPTIONS;
  readonly defaults = defaults;
}
