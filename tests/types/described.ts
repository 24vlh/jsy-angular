// Compiled, never run: a described form takes its names and types from the description.
import {
  describedForm,
  type JsyDescribedField,
  JsyDescribedFields,
  JsyDescribedKind,
} from "@24vlh/jsy-angular/described";
import { Component, input, output, signal } from "@angular/core";

const ways = [
  { id: "cable", label: "By cable" },
  { id: "radio", label: "By radio" },
] as const;

const form = describedForm([
  {
    kind: "text",
    name: "called",
    label: "Name",
    pattern: "[a-z]+",
    check: (value) => value.trim(),
  },
  { kind: "number", name: "port", label: "Port", min: 1, when: { way: ["cable"] } },
  { kind: "choice", name: "way", label: "Way", options: ways },
  { kind: "box", name: "open", label: "Open", when: { port: [80, null] } },
  { kind: "file", name: "key", label: "Key", optional: true },
  { kind: "own", own: "shelf", empty: 0, name: "place", label: "Place", when: { open: [true] } },
]);

export const called: string = form.values().called;
export const port: number | null = form.values().port;
export const way: "cable" | "radio" | null = form.values().way;
export const open: boolean | undefined = form.result()?.open;
export const key: readonly File[] = form.values().key;
export const place: number = form.values().place;
form.set("way", "radio");

// @ts-expect-error A name that is not described.
form.set("prot", 1);
// @ts-expect-error A value of another kind.
form.set("port", "80");
// @ts-expect-error An option that is not offered.
form.set("way", "smoke");
// @ts-expect-error A name that is not described.
form.values().prot;

describedForm([
  { kind: "box", name: "open", label: "Open" },
  // @ts-expect-error The condition names a field that is not described.
  { kind: "text", name: "host", label: "Host", when: { opne: [true] } },
]);
describedForm([
  { kind: "choice", name: "way", label: "Way", options: ways },
  // @ts-expect-error The condition waits for an option that is not offered.
  { kind: "text", name: "host", label: "Host", when: { way: ["cabel"] } },
]);
describedForm(
  [{ kind: "number", name: "port", label: "Port" }],
  // @ts-expect-error A known value of another kind.
  { given: () => ({ port: "80" }) },
);

// The list can follow a signal, also when a server gives it. Then nothing is known about its names.
const loud = signal(false);
const changing = describedForm(
  () => [
    { kind: "own", own: "level", empty: 0, name: "level", label: loud() ? "LEVEL" : "Level" },
    { kind: "box", name: "rules", label: "Rules", check: (yes) => (yes ? null : "Read them.") },
    { kind: "number", name: "port", label: "Port", when: { rules: [true] } },
  ],
  { given: () => ({ port: 80 }), subject: loud },
);
const known = [{ kind: "choice", name: "way", label: "Way", options: ways }] as const;
describedForm(known, { given: () => ({ way: "radio" }) });
describedForm(() => known, { given: () => (loud() ? { way: "radio" } : null) });
// @ts-expect-error An option that is not offered.
describedForm(() => known, { given: () => ({ way: "smoke" }) });
export const level: number = changing.values().level;
export const rules: boolean | undefined = changing.result()?.rules;
// @ts-expect-error A name that is not described.
changing.set("levle", 1);
// @ts-expect-error A condition names a field that is not described.
describedForm(() => [
  { kind: "box", name: "open", label: "Open" },
  { kind: "text", name: "host", label: "Host", when: { opne: [true] } },
]);
describedForm(() => [{ kind: "text", name: "host", label: loud() ? "HOST" : "Host" }]).set(
  "host",
  "a",
);
declare const served: () => readonly JsyDescribedField[];
describedForm(served, { given: () => ({ host: "north" }) }).set("host", "south");

@Component({ selector: "test-shelf", template: "" })
export class Shelf {
  readonly place = input.required<number>();
  readonly placeChange = output<number>();
}

@Component({
  selector: "test-described",
  imports: [JsyDescribedFields, JsyDescribedKind, Shelf],
  template: `
    <form novalidate (submit)="send()">
      <jsy-described-fields [form]="form">
        <test-shelf *jsyDescribedKind="'shelf' of form; let field; let place = value; let set = set; let id = controlId"
          [id]="id" [title]="field.label" [place]="place" (placeChange)="set($event)"/>
      </jsy-described-fields>
      <jsy-described-fields [form]="changing">
        <test-shelf *jsyDescribedKind="'level' of changing; let level = value; let set = set"
          [place]="level" (placeChange)="set($event)"/>
      </jsy-described-fields>
      <jsy-described-fields [form]="served" [labels]="{ none: 'Nothing here' }">
        <p *jsyDescribedKind="'shelf' of served; let field; let value = value; let set = set">
          {{ field.label }} {{ value }}<button type="button" (click)="set(null)">Clear</button>
        </p>
      </jsy-described-fields>
    </form>
  `,
})
export class DescribedForms {
  protected readonly form = form;
  protected readonly changing = changing;
  protected readonly served = describedForm(served);

  protected send() {
    return this.form.check() && this.form.result()?.called;
  }
}
