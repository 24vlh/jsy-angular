export type JsyCommentAction = "reply" | "helpful" | "edit" | "delete" | "hide" | "report";

export interface CommentFacts {
  readonly own?: boolean;
  readonly state?: "published" | "waiting" | "removed" | "hidden";
  readonly actions?: readonly JsyCommentAction[];
}

const OWN: readonly JsyCommentAction[] = ["reply", "helpful", "edit", "delete"];
const OTHERS: readonly JsyCommentAction[] = ["reply", "helpful", "hide", "report"];

/** What someone can do with one comment. The server decides again when they do it. */
export function commentActions(
  { own, state, actions }: CommentFacts,
  offered: readonly JsyCommentAction[] | null,
): ReadonlySet<JsyCommentAction> {
  if (state === "removed" || state === "hidden") return new Set();
  const usual = actions ?? (own ? OWN : OTHERS);
  const open = usual.filter((action) => offered?.includes(action) ?? true);
  // Nobody else sees a comment that waits, so nobody can answer it.
  return new Set(
    state === "waiting" ? open.filter((name) => name === "edit" || name === "delete") : open,
  );
}

/** How many people can read, without those that were removed. */
export function readableComments<
  Comment extends CommentFacts & { readonly replies?: readonly Comment[] },
>(comments: readonly Comment[]): number {
  return comments.reduce(
    (sum, comment) =>
      sum + (comment.state === "removed" ? 0 : 1) + readableComments(comment.replies ?? []),
    0,
  );
}

/** A long comment starts with its first lines. */
export const isLong = (text: string) => text.length > 420 || text.split(/\n/).length > 8;
