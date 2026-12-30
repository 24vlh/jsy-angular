import {
  JSY_DISPLAY_OPTIONS,
  JsyButton,
  JsyDisplayControls,
  JsyPreferences,
} from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { TitleCasePipe } from "@angular/common";
import { Component, inject } from "@angular/core";

@Component({
  selector: "reader-settings",
  imports: [JsyButton, JsyDisplayControls, JsyField, JsyFieldControl, TitleCasePipe],
  templateUrl: "./reader-settings.component.html",
})
export class ReaderSettings {
  readonly preferences = inject(JsyPreferences);
  readonly choices = JSY_DISPLAY_OPTIONS;
  readonly colours = JSY_DISPLAY_OPTIONS.theme.filter((theme) => theme !== "custom");
}
