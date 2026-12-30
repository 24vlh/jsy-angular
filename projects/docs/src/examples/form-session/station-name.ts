import { JsyButton } from "@24vlh/jsy-angular";
import { formSession, JsyField, JsyFieldControl, JsySaveStatus } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "station-name",
  imports: [JsyButton, JsyField, JsyFieldControl, JsySaveStatus],
  template: `
    <form class="jsy-stack" (submit)="$event.preventDefault(); session.save()">
      <jsy-field label="Station name">
        <input #name jsyFieldControl class="jsy-text-input" [value]="draft()" (input)="draft.set(name.value)">
      </jsy-field>
      <div class="jsy-cluster">
        <button jsyButton type="submit" variant="primary">Save</button>
        <jsy-save-status [session]="session"/>
      </div>
    </form>
  `,
})
export class StationName {
  readonly draft = signal("North basin");
  readonly session = formSession({ draft: this.draft, save: (name) => sendName(name) });
}

/** Stands for your request. Throw an error to refuse. */
async function sendName(name: string) {
  await new Promise((done) => setTimeout(done, 800));
  if (!name.trim()) throw new Error("A station needs a name.");
}
