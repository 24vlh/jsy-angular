import { JsyButton, type JsyButtonColour, JsyMainButtons, JsySurface } from "@24vlh/jsy-angular";
import { JsyShortForm } from "@24vlh/jsy-angular/people";
import { Component, signal } from "@angular/core";

@Component({
  selector: "evening-at-the-pier",
  imports: [JsyButton, JsyMainButtons, JsyShortForm, JsySurface],
  template: `
    <div class="jsy-stack">
      <fieldset class="jsy-segmented">
        <legend class="jsy-sr-only">Main button</legend>
        <label><input type="radio" name="main-button" [checked]="colour() === 'neutral'"
          (change)="colour.set('neutral')">Black or white</label>
        <label><input type="radio" name="main-button" [checked]="colour() === 'app'"
          (change)="colour.set('app')">Colour of the section</label>
      </fieldset>
      <section class="jsy-box jsy-stack" [jsySurface]="{ theme: 'rust' }" [jsyMainButtons]="colour()"
        aria-labelledby="evening-heading">
        <div class="jsy-media">
          <img src="/films/outer-pier.png" width="960" height="540"
            alt="The hut on the outer pier at sunset, below the tide curve of the day">
        </div>
        <h3 id="evening-heading">Evening at the outer pier</h3>
        <p>A walk with a photographer on Friday at 18:40. <a class="jsy-link" href="live-events">See the programme</a></p>
        <jsy-short-form label="Join the walk" action="Join the walk" headingLevel="4"
          note="You get one message with the meeting point." [send]="join"/>
        <div>
          <button jsyButton type="button" [attr.aria-pressed]="reminded()" (click)="remind()">Remind me</button>
        </div>
      </section>
    </div>
  `,
})
export class EveningAtThePier {
  readonly colour = signal<JsyButtonColour>("neutral");
  readonly reminded = signal(false);

  readonly join = async () => {
    await new Promise((done) => setTimeout(done, 600));
    return { state: "done", title: "You are on the list", message: "See you on Friday." } as const;
  };

  remind() {
    this.reminded.update((value) => !value);
  }
}
