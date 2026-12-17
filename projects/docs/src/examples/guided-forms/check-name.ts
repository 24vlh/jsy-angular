import { JsyButton } from "@24vlh/jsy-angular";
import { JsyFormStep, JsyGuidedForm } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "check-name",
  imports: [JsyButton, JsyGuidedForm, JsyFormStep],
  template: `
    <form jsyGuidedForm #flow="jsyGuidedForm" progressLabel="Profile" [compactSteps]="true"
      [currentId]="step()" [revision]="revision()" [allowedSteps]="name() ? ['edit','check'] : ['edit']"
      (stepRequested)="step.set($event)" (submit)="$event.preventDefault()">
      <section jsyFormStep="edit" stepLabel="Name" class="jsy-stack">
        <h3 tabindex="-1">Name your workspace</h3>
        <label>Name <input #field class="jsy-text-input" (input)="edit(field.value)"></label>
        <button jsyButton type="button" [disabled]="!name()" (click)="flow.requestStep('check')">Continue</button>
      </section>
      <section jsyFormStep="check" stepLabel="Review" class="jsy-stack">
        <h3 tabindex="-1">Workspace · {{name()}}</h3>
        <button jsyButton type="button" (click)="flow.requestStep('edit')">Edit name</button>
      </section>
    </form>
  `,
})
export class CheckName {
  readonly step = signal("edit");
  readonly name = signal("");
  readonly revision = signal(0);
  edit(value: string) {
    this.name.set(value.trim());
    this.revision.update((n) => n + 1);
  }
}
