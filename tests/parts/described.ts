import { JsyButton } from "@24vlh/jsy-angular";
import { describedForm, JsyDescribedFields, JsyDescribedKind } from "@24vlh/jsy-angular/described";
import { Component, computed, signal } from "@angular/core";

const BERTHS = [
  { id: "a1", label: "A1", detail: "At the pier" },
  { id: "b4", label: "B4" },
];

/** A form with every kind of field. The line below it says what could be sent now. */
@Component({
  selector: "parts-described",
  imports: [JsyButton, JsyDescribedFields, JsyDescribedKind],
  template: `
    <h1>Described form</h1>
    <form class="jsy-stack" novalidate (submit)="$event.preventDefault(); send()">
      <jsy-described-fields [form]="form">
        <div *jsyDescribedKind="'level' of form; let field; let level = value; let set = set; let leave = leave; let errors = errors; let id = controlId">
          <span>{{ field.label }} {{ level }}</span>
          <button type="button" [id]="id" (click)="set(level + 1)" (blur)="leave()">Higher</button>
          @for (error of errors; track error.message) { <p class="level-error">{{ error.message }}</p> }
        </div>
      </jsy-described-fields>
      <div><button jsyButton type="submit" id="send">Send</button></div>
    </form>
    <button type="button" id="berths" (click)="berths.set(all)">The berths arrive</button>
    <button type="button" id="other" (click)="boat.set(2)">Another boat</button>
    <output id="now">{{ now() }}</output>
    <output id="sent">{{ sent() }}</output>
  `,
})
export class Described {
  protected readonly all = BERTHS;
  readonly berths = signal<typeof BERTHS>([]);
  readonly boat = signal(1);
  readonly sent = signal("");

  readonly form = describedForm(
    () => [
      {
        kind: "choice",
        name: "way",
        label: "Way",
        options: [
          { id: "sail", label: "Under sail" },
          { id: "tow", label: "In tow", detail: "By another boat" },
          { id: "drift", label: "Adrift", disabled: true },
        ],
      },
      {
        kind: "number",
        name: "speed",
        label: "Speed",
        min: 1,
        max: 30,
        unit: "knots",
        when: { way: ["sail"] },
      },
      {
        kind: "text",
        name: "tug",
        label: "Tug",
        hint: "As it stands on the bow.",
        pattern: "[A-Z][a-z]+",
        wrong: "One word with a capital letter.",
        missing: "Name the boat that tows.",
        when: { way: ["tow"] },
      },
      {
        kind: "number",
        name: "draught",
        label: "Draught",
        step: "any",
        unit: "m",
        optional: true,
      },
      {
        kind: "choice",
        name: "berth",
        label: "Berth",
        options: this.berths(),
        none: "The berths are on their way.",
      },
      { kind: "own", own: "level", name: "level", label: "Level", empty: 0 },
      {
        kind: "box",
        name: "rules",
        label: "I know the rules",
        hint: "They hang at the pier.",
        check: (yes) => (yes ? null : "Read the rules first."),
      },
      {
        kind: "file",
        name: "papers",
        label: "Papers",
        accept: ".txt",
        maxSize: 20,
        optional: true,
      },
    ],
    {
      given: () => (this.boat() === 2 ? ({ way: "sail", speed: 4 } as const) : null),
      subject: this.boat,
    },
  );

  protected readonly now = computed(() => {
    const result = this.form.result();
    if (result) return this.words(result);
    return `missing: ${this.form
      .problems()
      .map(({ name }) => name)
      .join(" ")}`;
  });

  send() {
    const ready = this.form.check();
    const result = this.form.result();
    this.sent.set(ready && result ? this.words(result) : "not ready");
  }

  private words(values: object) {
    return Object.entries(values)
      .map(([name, value]) => {
        const text = Array.isArray(value) ? value.map((file: File) => file.name).join("+") : value;
        return `${name}=${text}`;
      })
      .join(" ");
  }
}
