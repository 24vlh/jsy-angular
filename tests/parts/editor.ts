import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyEditor,
  JsyEditorPreview,
  type JsyEditorTarget,
  type JsyEditorTool,
} from "@24vlh/jsy-angular/editor";
import { formSession } from "@24vlh/jsy-angular/forms";
import { Component, computed, signal } from "@angular/core";

const NOTICE = "The pier is closed on Friday.";
/** What someone can type who means no good. */
const HOSTILE = [
  "<script>window.hit = 1</script>",
  '<img src="x" onerror="window.hit = 2">',
  "[press me](javascript:window.hit=3)",
  "[press me](java\nscript:window.hit=4)",
  "![seen](data:text/html,<script>window.hit=5</script>)",
  '<a href="javascript:window.hit=6">press me</a>',
].join("\n\n");
const PARAGRAPH =
  "The **north pier** opens at six. Bring a [ticket](https://tides.test/tickets) and a coat, " +
  "because the wind on the outer wall is *stronger* than it looks from the town.\n\n";
/** 20,007 words. */
const BOOK = PARAGRAPH.repeat(741);

/** A page of the web with a script, and what a word processor puts beside its words. */
const FOREIGN = `<h2 style="color: red">Tides <b>to\u00adday</b></h2><p onclick="window.hit = 7">High at
<a href="https://tides.test/high">nine</a>.</p><script>window.hit = 8</script>`;

@Component({
  selector: "parts-editor",
  imports: [JsyButton, JsyEditor, JsyEditorPreview],
  template: `
    <h1>Editor</h1>
    <form class="jsy-stack" (submit)="sent.set(sent() + 1); $event.preventDefault()">
      <jsy-editor id="notice" label="Notice" hint="Everyone at the harbour reads it." name="notice" maxLength="120"
        [session]="session" [value]="draft().text" (valueChange)="draft.set({ text: $event })"/>
      <div class="jsy-cluster">
        <button jsyButton type="button" id="refuse" (click)="works.set(false)">Refuse</button>
        <button jsyButton type="button" id="accept" (click)="works.set(true)">Accept</button>
        <output id="stored">{{ stored() }}</output>
        <output id="sent">{{ sent() }}</output>
      </div>

      <jsy-editor id="report" label="Report" required [previewLevel]="4" [(value)]="report" [(previewShown)]="previewed"/>
      <div class="jsy-cluster">
        <button jsyButton type="button" id="book" (click)="report.set(book)">A book</button>
        <button jsyButton type="button" id="hostile" (click)="report.set(hostile)">A hostile text</button>
        <button jsyButton type="button" id="other" (click)="report.set('Another text.')">Another text</button>
        <output id="length">{{ report().length }}</output>
      </div>

      <jsy-editor id="card" label="Card" [tools]="few" [choosePicture]="choose" [(value)]="card">
        <ng-template jsyEditorPreview let-text><p id="own">As a postcard: {{ text }}</p></ng-template>
      </jsy-editor>
    </form>
    <section id="foreign" [innerHTML]="foreign"></section>
    <output id="shown">{{ shown() }}</output>
  `,
})
export class Editor {
  readonly book = BOOK;
  readonly hostile = HOSTILE;
  readonly foreign = FOREIGN;
  readonly few: readonly JsyEditorTool[] = ["bold", "picture"];
  readonly works = signal(true);
  readonly stored = signal("");
  readonly sent = signal(0);
  readonly draft = signal({ text: NOTICE });
  readonly session = formSession({
    draft: this.draft,
    keepAs: "parts-notice",
    save: async ({ text }) => {
      await new Promise((done) => setTimeout(done, 100));
      if (!this.works()) throw new Error("The server is full.");
      this.stored.set(text);
    },
  });
  readonly report = signal("");
  readonly previewed = signal(false);
  readonly card = signal("Greetings");
  /** The first question is answered, and whoever asks again leaves. */
  private answers: (JsyEditorTarget | null)[] = [
    { address: "/pictures/pier.jpg", words: "The pier at noon" },
  ];
  readonly choose = async () => this.answers.shift() ?? null;
  readonly shown = computed(() => (this.previewed() ? "The preview is on" : "Only the text"));
}
