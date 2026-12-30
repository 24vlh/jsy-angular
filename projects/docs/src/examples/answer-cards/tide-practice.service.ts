import type { JsyAnswerRequest, JsyQuestionItem } from "@24vlh/jsy-angular/content";
import { Injectable } from "@angular/core";

interface Diagram {
  question: JsyQuestionItem;
  curve: string;
  a: [number, number];
  b: [number, number];
  correct: string;
  explanation: string;
}

@Injectable()
export class TidePracticeService {
  readonly charts: readonly Diagram[] = [
    {
      question: {
        id: "crest",
        prompt: "Which point is the crest?",
        options: [
          { id: "a", label: "A · Low point" },
          { id: "b", label: "B · High point" },
        ],
      },
      curve: "M4 56C34 76 58 92 92 92C156 92 204 20 268 20C302 20 326 36 356 56",
      a: [92, 92],
      b: [268, 20],
      correct: "b",
      explanation: "B is the crest.",
    },
    {
      question: {
        id: "rise",
        prompt: "Which tide is rising?",
        options: [
          { id: "a", label: "A · 1 m to 3 m" },
          { id: "b", label: "B · 3 m to 1 m" },
        ],
      },
      curve: "M4 92C92 92 104 20 180 20S268 92 356 92",
      a: [96.5, 56],
      b: [263.5, 56],
      correct: "a",
      explanation: "A rises by 2 m.",
    },
  ];

  check(request: JsyAnswerRequest) {
    const chart = this.charts.find((item) => item.question.id === request.questionId);
    if (!chart) return request.complete(null);
    const right = request.values[0] === chart.correct;
    request.complete({
      message: `${right ? "Correct" : "Incorrect"}. ${chart.explanation}`,
      marks: chart.question.options
        .filter((option) => option.id === chart.correct || request.values.includes(option.id))
        .map(({ id }) => ({ id, state: id === chart.correct ? "correct" : "incorrect" })),
    });
  }
}
