import { type JsyDataState, JsyState } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "every-state",
  imports: [JsyField, JsyFieldControl, JsyState],
  template: `
    <div class="jsy-stack">
      <jsy-field label="State">
        <select #choice jsyFieldControl class="jsy-select" (change)="show(choice.value)">
          @for (name of states; track name) { <option>{{ name }}</option> }
        </select>
      </jsy-field>
      <jsy-state height="13rem" [state]="state()" (actionRequested)="state.set('refreshing')">
        <ng-template><p>06:00 West, 4 m/s</p></ng-template>
      </jsy-state>
    </div>
  `,
})
export class EveryState {
  readonly states: readonly JsyDataState[] = [
    "ready",
    "loading",
    "refreshing",
    "stale",
    "empty",
    "no-match",
    "failed",
    "offline",
    "no-access",
  ];
  readonly state = signal<JsyDataState>("ready");

  show(name: string) {
    const state = this.states.find((item) => item === name);
    if (state) this.state.set(state);
  }
}
