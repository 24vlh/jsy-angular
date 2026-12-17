import { type JsyAnswerRequest, JsyQuestion } from "@24vlh/jsy-angular/content";
import { Component } from "@angular/core";

@Component({
  selector: "unit-choice",
  imports: [JsyQuestion],
  templateUrl: "./unit-choice.component.html",
})
export class UnitChoice {
  readonly question = {
    id: "height",
    prompt: "Which unit measures height?",
    options: [
      { id: "m", label: "A · Metres" },
      { id: "s", label: "B · Seconds" },
    ],
  };
  readonly labels = {
    instruction: "Choose A or B.",
    correct: "Correct",
    incorrect: "Incorrect",
    missed: "Missed",
    check: "Check answers",
    checking: "Checking…",
    reset: "Try again",
    unavailable: "Unable to check. Try again.",
  };

  check(request: JsyAnswerRequest) {
    const right = request.values[0] === "m";
    request.complete({
      message: right ? "Correct. Metres measure height." : "Incorrect. Seconds measure time.",
      marks: right
        ? [{ id: "m", state: "correct" }]
        : [
            { id: "m", state: "correct" },
            { id: "s", state: "incorrect" },
          ],
    });
  }
}
