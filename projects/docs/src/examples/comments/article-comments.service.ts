import type { JsyCommentData, JsyCommentDraft } from "@24vlh/jsy-angular/people";
import { Injectable, signal } from "@angular/core";

const me = { id: "sami", name: "Sami Aho" };

const first: readonly JsyCommentData[] = [
  {
    id: "c1",
    author: { id: "oona", name: "Oona Kask" },
    time: "2026-05-16T11:05:00Z",
    text: "The lamp on the outer pier goes on before it is dark. Is that a mistake?",
    helpful: 18,
    replies: [
      {
        id: "c2",
        author: { id: "tomas", name: "Tomas Lind" },
        role: "Harbour team",
        time: "2026-05-16T11:20:00Z",
        text: "It follows the clouds and not the clock.",
        helpful: 9,
      },
    ],
  },
  {
    id: "c3",
    own: true,
    author: me,
    time: "2026-05-16T10:48:00Z",
    text: "At the South quay I measured 1.6 m with a stick. The gauge said 1.5 m.",
    edited: true,
    helpful: 7,
  },
  {
    id: "c4",
    author: { id: "guest", name: "A visitor" },
    time: "2026-05-15T18:00:00Z",
    text: "",
    state: "removed",
    note: "The team removed this comment, because it was advertising.",
  },
];

const older: readonly JsyCommentData[] = [
  {
    id: "c5",
    author: { id: "ola", name: "Ola Winter" },
    time: "2026-05-12T08:30:00Z",
    text: "I read this on the ferry and looked up at the right moment.",
    helpful: 3,
  },
];

/** Stands for your server. It decides who may do what, also when the page shows a button. */
@Injectable()
export class CommentService {
  /** What happens to the next words: "published", "waiting" or "lost". */
  readonly next = signal("published");
  readonly comments = signal(first);
  readonly complete = signal(false);

  async write({ kind, id, text }: JsyCommentDraft) {
    await this.wait();
    if (this.next() === "lost") throw new Error("The server did not answer. Your words are here.");
    if (kind === "edit") return this.change(id, (comment) => ({ ...comment, text, edited: true }));
    const state = this.next() === "waiting" ? "waiting" : "published";
    const comment: JsyCommentData = {
      id: crypto.randomUUID(),
      own: true,
      author: me,
      time: Date.now(),
      text,
      state,
    };
    // A reply to a reply goes into the same list.
    const answers = (entry: JsyCommentData) =>
      entry.id === id || entry.replies?.some((reply) => reply.id === id);
    this.comments.update((comments) =>
      kind === "comment"
        ? [comment, ...comments]
        : comments.map((entry) =>
            answers(entry) ? { ...entry, replies: [...(entry.replies ?? []), comment] } : entry,
          ),
    );
    return state;
  }

  async loadOlder() {
    await this.wait();
    this.comments.update((comments) => [...comments, ...older]);
    this.complete.set(true);
  }

  change(id: string | undefined, by: (comment: JsyCommentData) => JsyCommentData | null) {
    const visit = (list: readonly JsyCommentData[]): readonly JsyCommentData[] =>
      list.flatMap((comment) => {
        const next = comment.id === id ? by(comment) : comment;
        if (!next) return [];
        return next.replies ? { ...next, replies: visit(next.replies) } : next;
      });
    this.comments.update(visit);
  }

  private wait() {
    return new Promise((done) => setTimeout(done, 600));
  }
}
