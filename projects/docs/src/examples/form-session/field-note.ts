import { formSession, JsyField, JsyFieldControl, JsySaveStatus } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "field-note",
  imports: [JsyField, JsyFieldControl, JsySaveStatus],
  template: `
    <div class="jsy-stack">
      <jsy-field label="Note">
        <textarea #note jsyFieldControl class="jsy-textarea" rows="3" [value]="draft()"
          (input)="draft.set(note.value)"></textarea>
      </jsy-field>
      <jsy-save-status [session]="session"/>
      <label class="jsy-choice">
        <input #fails type="checkbox" class="jsy-checkbox" (change)="refuse.set(fails.checked)">
        <span>The server refuses</span>
      </label>
    </div>
  `,
})
export class FieldNote {
  readonly refuse = signal(false);
  readonly draft = signal("");
  readonly session = formSession({
    draft: this.draft,
    autosave: 1500,
    keepAs: "field-note",
    save: async () => {
      await new Promise((done) => setTimeout(done, 600));
      if (this.refuse()) throw new Error("The server is full. Your note stays on this device.");
    },
  });
}
