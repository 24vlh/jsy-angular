import { contrastIcon, monitorIcon, moonIcon, sunIcon } from "@24vlh/jsy-css/icons/core.js";
import { Component, computed, inject, input } from "@angular/core";
import type { JsyDisplaySettings } from "../display-options";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyAppearanceLabels } from "../labels";
import { JsyMenuButton } from "../menu-button";
import { JsyPreferences } from "../preferences";

type Appearance = JsyDisplaySettings["appearance"];

const SIGNS: Readonly<Record<Appearance, JsyIconData>> = {
  system: monitorIcon,
  light: sunIcon,
  dark: moonIcon,
  contrast: contrastIcon,
};

/**
 * Light or dark from the header, with a sign that says what is on. It changes the same setting as
 * jsyDisplayControls, where the other choices are.
 */
@Component({
  selector: "jsy-appearance-button",
  imports: [JsyIcon, JsyMenuButton],
  template: `
    <jsy-menu-button iconOnly variant="quiet" [label]="words().label(words()[now()])" [commands]="choices()"
      (commandRequested)="choose($event)"><svg triggerIcon [jsyIcon]="signs[now()]"></svg></jsy-menu-button>
  `,
})
export class JsyAppearanceButton {
  /** What people choose from here. Add "contrast" when many of them need it at hand. */
  readonly offered = input<readonly Appearance[]>(["system", "light", "dark"]);
  readonly labels = input<Partial<JsyAppearanceLabels>>({});

  protected readonly words = injectLabels(
    "appearance",
    {
      label: (now: string) => `Appearance: ${now}`,
      system: "As on this device",
      light: "Light",
      dark: "Dark",
      contrast: "High contrast",
    },
    this.labels,
  );
  protected readonly signs = SIGNS;
  private readonly preferences = inject(JsyPreferences);
  protected readonly now = computed(() => this.preferences.settings().appearance);
  protected readonly choices = computed(() =>
    this.offered().map((id) => ({
      id,
      label: this.words()[id],
      icon: SIGNS[id],
      kind: "radio" as const,
      checked: id === this.now(),
    })),
  );

  protected choose(id: string) {
    this.preferences.change({ appearance: id as Appearance });
  }
}
