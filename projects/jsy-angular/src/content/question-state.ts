import { usableRows } from "../rows";

export interface JsyQuestionOption {
  readonly id: string;
  readonly label: string;
}

export interface JsyQuestionItem {
  readonly id: string;
  readonly prompt: string;
  readonly options: readonly JsyQuestionOption[];
  readonly multiple?: boolean;
}

export type JsyAnswerMark = "correct" | "incorrect" | "missed";

export interface JsyAnswerResult {
  readonly message: string;
  readonly marks: readonly { readonly id: string; readonly state: JsyAnswerMark }[];
}

export interface JsyAnswerRequest {
  readonly questionId: string;
  readonly values: readonly string[];
  readonly complete: (result: JsyAnswerResult | null) => void;
}

export function questionOptions(question: JsyQuestionItem): readonly JsyQuestionOption[] {
  return usableRows("question", question.options ?? []);
}

/** The same question from a second request keeps the answer. Another one clears it. */
export function questionKey(question: JsyQuestionItem) {
  const options = questionOptions(question).map((option) => option.id);
  return JSON.stringify([question.id, !!question.multiple, ...options]);
}

// Reject the whole reply if even one mark belongs to another question.
export function answerFeedback(ids: readonly string[], result: JsyAnswerResult | null) {
  if (!result?.message?.trim()) return null;
  const marks = new Map<string, JsyAnswerMark>();
  for (const { id, state } of result.marks ?? []) {
    if (!ids.includes(id) || marks.has(id) || !["correct", "incorrect", "missed"].includes(state))
      return null;
    marks.set(id, state);
  }
  return { message: result.message, marks };
}
