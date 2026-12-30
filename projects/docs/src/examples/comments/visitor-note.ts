import { JsyComposer } from "@24vlh/jsy-angular/people";
import { Component, signal } from "@angular/core";

@Component({
  selector: "visitor-note",
  imports: [JsyComposer],
  template: `
    <form jsyComposer label="Write into the visitors’ book" [limit]="80" [send]="write"></form>
    <p>{{ last() }}</p>
  `,
})
export class VisitorNote {
  readonly last = signal("The lamp was lit at half past four.");
  readonly write = async (text: string) => {
    await new Promise((done) => setTimeout(done, 500));
    this.last.set(text);
  };
}
