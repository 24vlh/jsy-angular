import { JsyShortForm } from "@24vlh/jsy-angular/people";
import { Component } from "@angular/core";

@Component({
  selector: "harbour-letter",
  imports: [JsyShortForm],
  template: `
    <jsy-short-form label="The harbour letter" action="Subscribe"
      note="Only for the letter. Every letter has a link to stop it." [send]="subscribe"/>
  `,
})
export class HarbourLetter {
  /** Stands for your server. */
  readonly subscribe = async () => {
    await new Promise((done) => setTimeout(done, 700));
    return "sent" as const;
  };
}
