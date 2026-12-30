import { JsyButton } from "@24vlh/jsy-angular";
import { JsyMultiSelect, JsySearchSelect, JsyTagField } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

const HARBOURS = ["Bergen", "Brest", "Bristol", "Calais"];
const PIERS = ["North pier", "South pier"].map((label) => ({ id: label.slice(0, 5), label }));
const KEYWORDS = ["high tide", "low tide", "fog", "fog horn"];

/** Thirty numbers as somebody copies them from a table. Two are wrong and one is there twice. */
const COPIED = Array.from({ length: 30 }, (_, at) => `A-${String(at + 1).padStart(2, "0")}`);
COPIED[6] = "A7";
COPIED[11] = "a-03";
COPIED[20] = "?";

@Component({
  selector: "parts-tags",
  imports: [JsyButton, JsyMultiSelect, JsySearchSelect, JsyTagField],
  template: `
    <h1>Tags</h1>
    <form class="jsy-stack" (submit)="$event.preventDefault(); send($event)">
      <label for="copied">A column of a table</label>
      <textarea id="copied" class="jsy-text-input" rows="3" [value]="copied"></textarea>
      <jsy-tag-field label="Numbers" maxLength="28" [check]="check" [(value)]="numbers"/>
      <output id="numbers">{{ numbers().join("|") }}</output>

      <jsy-tag-field label="Keywords" [source]="find" [(value)]="keywords"/>
      <output id="keywords">{{ keywords().join("|") }}</output>
      <button jsyButton type="button" id="answer" (click)="answer()">Answer the oldest question</button>
      <output id="asked">{{ asked() }}</output>

      <jsy-tag-field label="Harbours" name="harbour" [options]="harbours" [readonly]="fixed()" [(value)]="chosen"/>
      <output id="chosen">{{ chosen().join("|") }}</output>
      <div class="jsy-cluster">
        <button jsyButton type="submit" id="send">Send</button>
        <button jsyButton type="button" id="fix" (click)="fixed.set(!fixed())">Fix</button>
        <output id="sent">{{ sent() }}</output>
      </div>
      <jsy-multi-select label="Piers" name="pier" [options]="piers"/>
      <jsy-search-select label="Berth" name="berth" [options]="piers"/>
    </form>
  `,
})
export class Tags {
  readonly copied = COPIED.join("\n");
  readonly harbours = HARBOURS;
  readonly piers = PIERS;
  readonly numbers = signal<readonly string[]>([]);
  readonly keywords = signal<readonly string[]>([]);
  readonly chosen = signal<readonly string[]>(["Brest"]);
  readonly fixed = signal(false);
  readonly sent = signal("");
  readonly asked = signal("");
  private readonly waiting: (() => void)[] = [];

  readonly check = (tag: string) => (/^a-\d\d$/i.test(tag) ? null : "A number looks like A-07.");

  /** The answer comes when the test says so, and also for a question that nobody has any more. */
  readonly find = (query: string) =>
    new Promise<readonly string[]>((done) => {
      this.waiting.push(() => done(KEYWORDS.filter((word) => word.includes(query))));
      this.asked.update((asked) => `${asked}[${query}]`);
    });

  answer() {
    this.waiting.shift()?.();
  }

  send(event: Event) {
    const form = event.target as HTMLFormElement;
    this.sent.set(new FormData(form).getAll("harbour").join("|") || "nothing");
  }
}
