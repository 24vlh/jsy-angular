import { JsyNewPassword } from "@24vlh/jsy-angular/sign-in";
import { Component, signal } from "@angular/core";

@Component({
  selector: "first-password",
  imports: [JsyNewPassword],
  template: `
    <jsy-new-password label="New password" suggest [avoid]="['Ines Roy']" [(value)]="password"/>
  `,
})
export class FirstPassword {
  readonly password = signal("");
}
