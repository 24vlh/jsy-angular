import { JsyButton, JsyNotify } from "@24vlh/jsy-angular";
import {
  JsyDateTime,
  JsyField,
  JsyFieldControl,
  JsyFieldGroup,
  JsyFileChooser,
  JsyMultiSelect,
  JsyQuantity,
  type JsySearchOption,
  JsySearchSelect,
  JsyTagField,
} from "@24vlh/jsy-angular/forms";
import { JsyNewPassword, JsyOneTimeCode } from "@24vlh/jsy-angular/sign-in";
import { Component, inject, input, signal } from "@angular/core";
import { FormField, form, required } from "@angular/forms/signals";

const PIERS: readonly JsySearchOption[] = ["North pier", "South pier"].map((label) => ({
  id: label.slice(0, 5).toLowerCase(),
  label,
}));

type Kind =
  | "text"
  | "group"
  | "quantity"
  | "search"
  | "several"
  | "tags"
  | "date"
  | "file"
  | "password"
  | "code"
  | "warned"
  | "removed";

/** One field that has something to say when someone leaves it. The last one takes something back. */
@Component({
  selector: "press-field",
  imports: [
    FormField,
    JsyDateTime,
    JsyField,
    JsyFieldControl,
    JsyFieldGroup,
    JsyFileChooser,
    JsyMultiSelect,
    JsyNewPassword,
    JsyOneTimeCode,
    JsyQuantity,
    JsySearchSelect,
    JsyTagField,
  ],
  host: { class: "jsy-stack" },
  template: `
    @switch (kind()) {
      @case ("text") {
        <jsy-field label="Name"><input class="jsy-text-input" jsyFieldControl [formField]="visit.name"></jsy-field>
      }
      @case ("group") {
        <fieldset jsyFieldGroup label="Kind" [field]="visit.kind">
          <label class="jsy-choice"><input type="radio" value="tour" [formField]="visit.kind"> Tour</label>
          <label class="jsy-choice"><input type="radio" value="talk" [formField]="visit.kind"> Talk</label>
        </fieldset>
      }
      @case ("quantity") { <jsy-quantity label="Seats" required/> }
      @case ("search") { <jsy-search-select label="Pier" required [options]="piers"/> }
      @case ("several") { <jsy-multi-select label="Piers" required [options]="piers"/> }
      @case ("tags") { <jsy-tag-field label="Tags" required [options]="['tide']"/> }
      @case ("date") { <jsy-date-time label="Start" timeZone="Europe/Helsinki" required/> }
      @case ("file") { <jsy-file-chooser label="Papers" required/> }
      @case ("password") { <jsy-new-password label="New password" [formField]="visit.password"/> }
      @case ("code") {
        <jsy-one-time-code label="Code" [error]="left() ? 'The code is not complete.' : null" (touch)="left.set(true)"/>
      }
      @case ("warned") {
        <jsy-field label="Berth" [warning]="left() ? 'This berth is narrow.' : null">
          <input class="jsy-text-input" jsyFieldControl (blur)="left.set(true)">
        </jsy-field>
      }
      @case ("removed") {
        <jsy-field label="Call sign" [error]="left() ? null : 'This call sign is taken.'">
          <input class="jsy-text-input" jsyFieldControl (blur)="left.set(true)">
        </jsy-field>
      }
    }
  `,
})
export class PressField {
  readonly kind = input.required<Kind>();
  protected readonly piers = PIERS;
  protected readonly left = signal(false);
  protected readonly visit = form(signal({ name: "", kind: "", password: "" }), (path) => {
    required(path.name);
    required(path.kind);
    required(path.password);
  });
}

/** Every field with a button, a link and a second field below it. */
@Component({
  selector: "parts-press",
  imports: [JsyButton, JsySearchSelect, PressField],
  template: `
    <h1>Press</h1>
    <button jsyButton type="button" id="short" (click)="tell()">Show a short message</button>
    @for (kind of kinds; track kind) {
      <h2>{{ kind }}</h2>
      @for (target of targets; track target) {
        <section class="jsy-stack" [attr.data-case]="kind + ' ' + target">
          <press-field [kind]="kind"/>
          @switch (target) {
            @case ("button") {
              <button jsyButton type="button" data-target [attr.data-hits]="hits()[kind + target] ?? 0"
                (click)="hit($event, kind + target)">Save</button>
            }
            @case ("link") {
              <a class="jsy-link" href="/far" data-target [attr.data-hits]="hits()[kind + target] ?? 0"
                (click)="hit($event, kind + target)">Read more</a>
            }
            @default { <jsy-search-select label="Next pier" data-target [options]="piers"/> }
          }
        </section>
      }
    }
  `,
})
export class Press {
  readonly kinds: readonly Kind[] = [
    "text",
    "group",
    "quantity",
    "search",
    "several",
    "tags",
    "date",
    "file",
    "password",
    "code",
    "warned",
    "removed",
  ];
  readonly targets = ["button", "link", "field"] as const;
  protected readonly piers = PIERS;
  protected readonly hits = signal<Readonly<Record<string, number>>>({});
  private readonly notify = inject(JsyNotify);

  protected hit(event: Event, key: string) {
    event.preventDefault();
    this.hits.update((hits) => ({ ...hits, [key]: (hits[key] ?? 0) + 1 }));
  }

  protected tell() {
    this.notify.show({ title: "The pier is open", duration: 400 });
  }
}
