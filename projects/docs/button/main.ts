import { JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";

@Component({
  selector: "guide-button",
  imports: [JsyButton],
  template: `
    <button jsyButton type="button" variant="primary" [disabled]="count() >= 2"
      (click)="add()">Count {{ count() }}</button>
  `,
})
class ButtonConsumer {
  readonly count = signal(0);
  add() {
    this.count.update((value) => value + 1);
  }
}
bootstrapApplication(ButtonConsumer);
