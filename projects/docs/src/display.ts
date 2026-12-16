import { JsyButton } from "@24vlh/jsy-angular";
import { Component, input, signal } from "@angular/core";

const defaults = { appearance: "light", theme: "blue", density: "regular", scale: "100" };
const choices = {
  appearance: ["light", "dark", "contrast", "system"],
  theme: ["rust", "blue", "green", "teal", "indigo", "violet"],
  density: ["regular", "compact"],
  scale: ["100", "125", "150", "200"],
};
type Option = keyof typeof defaults;

function restore() {
  const values = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem("jsy-angular-guide") ?? "{}");
    for (const key of Object.keys(defaults) as Option[]) {
      if (choices[key].includes(saved[key])) values[key] = saved[key];
    }
  } catch {
    /* Storage is optional in the guide. */
  }
  return values;
}

export class Preferences {
  readonly settings = signal(restore());
  change(values: Partial<typeof defaults>) {
    this.settings.update((current) => ({ ...current, ...values }));
    try {
      localStorage.setItem("jsy-angular-guide", JSON.stringify(this.settings()));
    } catch {
      /* Retain the current session when persistence is unavailable. */
    }
  }
}

@Component({
  selector: "guide-display",
  imports: [JsyButton],
  templateUrl: "./display.html",
})
export class Display {
  readonly preferences = input.required<Preferences>();
  readonly choices = choices;
  readonly defaults = defaults;
}
