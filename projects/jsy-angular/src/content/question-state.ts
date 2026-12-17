export interface JsyQuestionItem {
  readonly id: string;
  readonly prompt: string;
  readonly options: readonly { readonly id: string; readonly label: string }[];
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

export function optionIds(question: JsyQuestionItem) {
  const ids = question.options.map((option) => option.id);
  if (
    !question.id.trim() ||
    !ids.length ||
    ids.some((id) => !id.trim()) ||
    new Set(ids).size !== ids.length
  )
    throw new Error("Provide a question ID and distinct, non-empty option IDs.");
  return ids;
}

// Reject the whole reply if even one mark belongs to another question.
export function answerFeedback(ids: readonly string[], result: JsyAnswerResult | null) {
  if (!result?.message.trim()) return null;
  const marks = new Map<string, JsyAnswerMark>();
  for (const { id, state } of result.marks) {
    if (!ids.includes(id) || marks.has(id) || !["correct", "incorrect", "missed"].includes(state))
      return null;
    marks.set(id, state);
  }
  return { message: result.message, marks };
}
