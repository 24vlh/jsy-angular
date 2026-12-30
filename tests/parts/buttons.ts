import {
  JsyButton,
  type JsyButtonColour,
  type JsyButtonGround,
  type JsyDisplaySettings,
  JsyMainButtons,
  JsySecondButtons,
  JsySurface,
} from "@24vlh/jsy-angular";
import { JsyShortForm } from "@24vlh/jsy-angular/people";
import { Component, signal } from "@angular/core";

/** Main buttons in a section with colours of its own, and everything that stands beside them. */
@Component({
  selector: "parts-buttons",
  imports: [JsyButton, JsyMainButtons, JsySecondButtons, JsyShortForm, JsySurface],
  template: `
    <h1>Buttons</h1>
    <div class="jsy-stack" [jsySurface]="{ appearance: look() }">
      <section id="outside" aria-label="Outside"><button jsyButton type="button" variant="primary">Outside</button></section>
      <section id="place" class="jsy-box jsy-stack" aria-label="With its own colour" [jsySurface]="{ theme: 'custom' }"
        style="--jsy-theme-action:#c2185b;--jsy-theme-on-action:#ffe0ec" [jsyMainButtons]="place()">
        <div class="jsy-cluster" data-main>
          <button jsyButton type="button" variant="primary" id="main">Open the gallery</button>
          <a jsyButton variant="primary" href="#place">See the pier</a>
          <button jsyButton type="button" variant="primary" busy>Opening</button>
          <button jsyButton type="button" variant="primary" disabled>Full</button>
          <button jsyButton type="button" variant="primary" softDisabled>Not yet</button>
        </div>
        <jsy-short-form data-main label="The harbour letter" [send]="join"/>
        <div class="jsy-cluster" id="beside">
          <a class="jsy-link" href="#place">The programme</a>
          <button jsyButton type="button">Details</button>
          <button jsyButton type="button" variant="quiet">Help</button>
          <button jsyButton type="button" variant="negative" colour="neutral">Leave</button>
          <button jsyButton type="button" variant="primary" colour="app">In the colour</button>
          <span jsyMainButtons="app"><button jsyButton type="button" variant="primary">In its own place</button></span>
        </div>
      </section>
      <section id="own" aria-label="Alone"><button jsyButton type="button" variant="primary" colour="neutral">Alone</button></section>
      <section id="ground" class="jsy-cluster" aria-label="On a picture" [jsySecondButtons]="ground()">
        <button jsyButton type="button">Keep</button>
        <a jsyButton href="#ground">Look</a>
        <button jsyButton type="button" ground="line">Alone</button>
        <button jsyButton type="button" variant="primary">Join</button>
        <button jsyButton type="button" variant="primary" colour="neutral">Buy</button>
        <button jsyButton type="button" variant="negative">Delete</button>
        <button jsyButton type="button" variant="quiet">Help</button>
      </section>
    </div>
    @for (name of grounds; track name) {
      <button type="button" [id]="'ground-' + name" (click)="ground.set(name)">{{ name }}</button>
    }
    <button type="button" id="turn" (click)="place.set(place() ? undefined : 'neutral')">Turn</button>
    @for (name of looks; track name) {
      <button type="button" [id]="name" (click)="look.set(name)">{{ name }}</button>
    }
  `,
})
export class Buttons {
  readonly place = signal<JsyButtonColour | undefined>(undefined);
  readonly grounds: readonly JsyButtonGround[] = ["solid", "glass", "soft", "line"];
  readonly ground = signal<JsyButtonGround | undefined>(undefined);
  readonly looks = ["light", "dark", "contrast"] as const;
  readonly look = signal<JsyDisplaySettings["appearance"]>("light");
  readonly join = async () => "done" as const;
}
