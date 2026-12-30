import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "check-name",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm],
  template: `
    <form jsyGuidedForm #flow="jsyGuidedForm" progressLabel="Profile" compactSteps
      [allowedSteps]="name() ? ['edit', 'check'] : ['edit']" [(currentId)]="step"
      (submit)="$event.preventDefault(); flow.requestStep('check')">
      <section jsyFormStep="edit" stepLabel="Name" class="jsy-stack">
        <h3>Name your workspace</h3>
        <jsy-field label="Name">
          <input jsyFieldControl #field class="jsy-text-input" (input)="name.set(field.value.trim())">
        </jsy-field>
        <button jsyButton type="submit" [disabled]="!name()">Continue</button>
      </section>
      <section jsyFormStep="check" stepLabel="Review" class="jsy-stack">
        <h3>Workspace · {{name()}}</h3>
        <button jsyButton type="button" (click)="flow.requestStep('edit')">Edit name</button>
      </section>
    </form>
  `,
})
export class CheckName {
  readonly step = signal("edit");
  readonly name = signal("");
}
