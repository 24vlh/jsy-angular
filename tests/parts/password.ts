import { JsyButton } from "@24vlh/jsy-angular";
import { JsyNewPassword, JsyPassword } from "@24vlh/jsy-angular/sign-in";
import { Component, signal } from "@angular/core";
import { FormField, form, required } from "@angular/forms/signals";

@Component({
  selector: "parts-password",
  imports: [FormField, JsyButton, JsyNewPassword, JsyPassword],
  template: `
    <h1>Passwords</h1>
    <div class="jsy-stack jsy-measure">
      <form id="enter" (submit)="send($event, word.value())" novalidate>
        <jsy-password #word label="Password" hint="The one for this harbour." [formField]="entry.word"/>
        <button jsyButton type="submit" id="send">Enter</button>
      </form>
      <p id="sent">{{ sent() }}</p>
      <jsy-password label="Key of the store" autocomplete="off" [error]="key.accepted() && key.value().length > 3 ? null : 'Copy it once more.'" #key/>
      <form id="choose" (submit)="send($event, chosen())">
        <jsy-new-password label="New password" name="chosen" suggest hint="Write it down." [avoid]="['Ines Roy']" [minLength]="least()" [(value)]="chosen"/>
        <button jsyButton type="submit" id="save">Save</button>
      </form>
      <p id="chosen">{{ chosen() }}</p>
      <button jsyButton type="button" id="longer" (click)="least.set(40)">Ask for 40</button>
      <button jsyButton type="button" id="clear" (click)="chosen.set('')">Start again</button>
      <jsy-new-password label="Gate" [suggest]="own" [rules]="rules" [disabled]="closed()"/>
      <button jsyButton type="button" id="close" (click)="closed.set(true)">Close the gate</button>
      <jsy-new-password label="Plain"/>
    </div>
  `,
})
export class Password {
  readonly entry = form(signal({ word: "" }), (path) => {
    required(path.word, { message: "Enter your password." });
  });
  readonly sent = signal("");
  readonly chosen = signal("");
  readonly least = signal(12);
  readonly closed = signal(false);
  readonly own = () => "harbour!7";
  readonly rules = [
    { label: "A sign", met: (word: string) => word.includes("!") },
    { label: "Ten signs", met: (word: string) => word.length > 9 },
  ];

  send(event: Event, word: string) {
    event.preventDefault();
    this.sent.set(word);
  }
}
