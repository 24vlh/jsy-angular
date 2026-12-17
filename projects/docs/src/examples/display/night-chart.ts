import { JsyButton, JsySurface } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "night-chart",
  imports: [JsySurface, JsyButton],
  template: `
    <section class="jsy-card" [jsySurface]="{appearance: night() ? 'dark' : 'light'}">
      <div class="jsy-card__body jsy-stack">
        <strong>Beacon 04 · 23:45</strong>
        <p>Visibility 12 km · Calm</p>
        <button jsyButton type="button" [attr.aria-pressed]="night()" (click)="night.set(!night())">Night display</button>
      </div>
    </section>
  `,
})
export class NightChart {
  readonly night = signal(true);
}
