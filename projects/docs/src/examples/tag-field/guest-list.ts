import { JsyButton } from "@24vlh/jsy-angular";
import { JsyTagField } from "@24vlh/jsy-angular/forms";
import { Component, signal, viewChild } from "@angular/core";

@Component({
  selector: "guest-list",
  imports: [JsyButton, JsyTagField],
  template: `
    <form class="jsy-stack" novalidate (submit)="$event.preventDefault(); invite()">
      <jsy-tag-field label="Email addresses" hint="Paste a column of your table, or separate the addresses with commas."
        required [touched]="checked()" [check]="address" [(value)]="guests"/>
      <div class="jsy-cluster">
        <button jsyButton type="submit" variant="primary">Invite</button>
        <output>{{ sent() }}</output>
      </div>
    </form>
  `,
})
export class GuestList {
  private readonly field = viewChild.required(JsyTagField);
  readonly guests = signal<readonly string[]>([]);
  readonly checked = signal(false);
  readonly sent = signal("");
  /** The answer stands below the field, and the wrong address stays in it. */
  readonly address = (guest: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest) ? null : "This is no whole email address.";

  invite() {
    this.checked.set(true);
    if (!this.field().accepted()) return this.field().focus();
    this.sent.set(`${this.guests().length} invitations are ready to send.`);
  }
}
