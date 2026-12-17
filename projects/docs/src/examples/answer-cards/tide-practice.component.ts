import { JsyButton } from "@24vlh/jsy-angular";
import { JsyQuestion } from "@24vlh/jsy-angular/content";
import { Component, inject, signal } from "@angular/core";
import { TidePracticeService } from "./tide-practice.service";

@Component({
  selector: "tide-practice",
  imports: [JsyQuestion, JsyButton],
  providers: [TidePracticeService],
  templateUrl: "./tide-practice.component.html",
})
export class TidePractice {
  readonly practice = inject(TidePracticeService);
  readonly modes = ["instant", "flip"] as const;
  readonly swapped = signal(false);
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
}
