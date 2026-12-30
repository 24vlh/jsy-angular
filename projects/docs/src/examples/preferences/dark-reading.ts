import { JsyButton, JsyPreferences } from "@24vlh/jsy-angular";
import { Component, inject } from "@angular/core";

@Component({
  selector: "dark-reading",
  imports: [JsyButton],
  template: `
    <section class="jsy-box jsy-stack">
      <p>Choose dark and load this page again. It stays dark.</p>
      <div class="jsy-cluster">
        <button jsyButton type="button" (click)="preferences.change({ appearance: 'dark' })">Dark</button>
        <button jsyButton type="button" variant="quiet" (click)="preferences.reset()">As before</button>
      </div>
    </section>
  `,
})
export class DarkReading {
  readonly preferences = inject(JsyPreferences);
}
