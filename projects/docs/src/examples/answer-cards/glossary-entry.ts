import { JsyRecall } from "@24vlh/jsy-angular/content";
import { Component } from "@angular/core";

@Component({
  selector: "glossary-entry",
  imports: [JsyRecall],
  host: { class: "jsy-stack" },
  template: `
    @for (term of terms; track term.id) {
      <jsy-recall mode="compact" [card]="term" [labels]="labels"/>
    }
  `,
})
export class GlossaryEntry {
  readonly terms = [
    {
      id: "trough",
      prompt: "What is a trough?",
      answer: "The low point between two crests.",
    },
    { id: "crest", prompt: "What is a crest?", answer: "The highest point of a wave." },
    {
      id: "height",
      prompt: "What is wave height?",
      answer: "The vertical distance from a trough to the next crest.",
    },
    {
      id: "period",
      prompt: "What is a wave period?",
      answer: "The time between two successive crests passing the same point.",
    },
  ];
  readonly labels = { reveal: "Show definition", hide: "Hide definition" };
}
