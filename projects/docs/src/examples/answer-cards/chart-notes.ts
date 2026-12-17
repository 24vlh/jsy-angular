import { JsyButton } from "@24vlh/jsy-angular";
import { type JsyAnswerRequest, JsyQuestion } from "@24vlh/jsy-angular/content";
import { Component, signal } from "@angular/core";

@Component({
  selector: "chart-notes",
  imports: [JsyQuestion, JsyButton],
  template: `
   <div class="jsy-stack">
     <jsy-question name="notes" [question]="question" [labels]="labels"
       (answerRequested)="pending.set($event)"/>
     <div class="jsy-cluster">
       <button type="button" jsyButton [disabled]="!pending()" (click)="reply(true)">Return result</button>
       <button type="button" jsyButton [disabled]="!pending()" (click)="reply(false)">Simulate failure</button>
     </div>
   </div>
 `,
})
export class ChartNotes {
  readonly pending = signal<JsyAnswerRequest | null>(null);
  readonly question = {
    id: "notes",
    prompt: "Which two readings locate a point on a tide chart?",
    multiple: true,
    options: [
      { id: "time", label: "Time" },
      { id: "wind", label: "Wind speed" },
      { id: "level", label: "Water height" },
      { id: "air", label: "Air temperature" },
    ],
  };
  readonly labels = {
    instruction: "Choose two readings.",
    correct: "Correct",
    incorrect: "Incorrect",
    missed: "Missed",
    check: "Check answers",
    checking: "Waiting for a result…",
    reset: "Try again",
    unavailable: "Unable to check. Try again.",
  };

  reply(available: boolean) {
    const request = this.pending();
    if (!request) return;
    this.pending.set(null);
    if (!available) return request.complete(null);
    const key = ["time", "level"];
    const chosen = request.values;
    const correct = chosen.length === key.length && key.every((id) => chosen.includes(id));
    request.complete({
      message: correct
        ? "Correct. Time and height give the two coordinates."
        : "Check the axes. Read time across and water height up.",
      marks: this.question.options
        .filter(({ id }) => chosen.includes(id) || key.includes(id))
        .map(({ id }) => ({
          id,
          state: !key.includes(id) ? "incorrect" : chosen.includes(id) ? "correct" : "missed",
        })),
    });
  }
}
