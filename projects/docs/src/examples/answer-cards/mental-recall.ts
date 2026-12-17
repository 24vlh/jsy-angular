import { JsyRecall } from "@24vlh/jsy-angular/content";
import { Component } from "@angular/core";

@Component({
  selector: "mental-recall",
  imports: [JsyRecall],
  template: `<jsy-recall [card]="card" [labels]="labels"/>`,
})
export class MentalRecall {
  readonly card = {
    id: "range",
    prompt: "What is the difference in height between high and low tide called?",
    answer: "Tidal range.",
    explanation: "Subtract the low water height from the high water height.",
  };
  readonly labels = {
    caption: "Answer in your head",
    reveal: "Reveal the answer",
    hide: "Back to the question",
  };
}
