import { JsyEditor, JsyEditorPreview, type JsyEditorTool } from "@24vlh/jsy-angular/editor";
import { Component, signal } from "@angular/core";

const PICTURES = [
  { address: "/films/outer-pier.png", words: "The outer pier" },
  { address: "/films/north-basin.png", words: "The north basin" },
];

@Component({
  selector: "postcard-writer",
  imports: [JsyEditor, JsyEditorPreview],
  template: `
    <jsy-editor label="Postcard" maxLength="280" [tools]="tools" [choosePicture]="choose" [(value)]="words">
      <ng-template jsyEditorPreview let-text>
        <p><strong>Greetings from the harbour</strong></p>
        <p>{{ text }}</p>
        <p>{{ stamps(text) }}</p>
      </ng-template>
    </jsy-editor>
  `,
})
export class PostcardWriter {
  readonly tools: readonly JsyEditorTool[] = ["bold", "italic", "picture"];
  readonly words = signal("The water is *still* cold.");
  private next = 0;

  /** Open your own window with pictures here and wait for the answer. Null means none. */
  readonly choose = async () => PICTURES[this.next++ % PICTURES.length] ?? null;

  stamps(text: string) {
    return text.length > 140 ? "Two stamps" : "One stamp";
  }
}
