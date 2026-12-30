import {
  JSY_DISPLAY_OPTIONS,
  JsyDisplayControls,
  JsyIcon,
  JsyPreferences,
} from "@24vlh/jsy-angular";
import core from "@24vlh/jsy-css/icons/core.json";
import { TitleCasePipe } from "@angular/common";
import { Component, inject, model, output } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "nav[guide-display]",
  imports: [JsyIcon, JsyDisplayControls, RouterLink, TitleCasePipe],
  templateUrl: "./display.html",
})
export class Display {
  readonly icons = core;
  readonly panel = model<"display" | "navigation" | null>(null);
  readonly search = output<void>();
  readonly preferences = inject(JsyPreferences);
  // The guide has no pair of colours of its own.
  readonly choices = {
    ...JSY_DISPLAY_OPTIONS,
    theme: JSY_DISPLAY_OPTIONS.theme.filter((theme) => theme !== "custom"),
  };
}
