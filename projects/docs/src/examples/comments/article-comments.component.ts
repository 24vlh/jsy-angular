import { JsyNotify } from "@24vlh/jsy-angular";
import {
  type JsyCommentDraft,
  type JsyCommentReport,
  JsyComments,
} from "@24vlh/jsy-angular/people";
import { Component, computed, inject } from "@angular/core";
import { CommentService } from "./article-comments.service";

@Component({
  selector: "article-comments",
  imports: [JsyComments],
  providers: [CommentService],
  templateUrl: "./article-comments.component.html",
})
export class ArticleComments {
  private readonly notify = inject(JsyNotify);
  readonly server = inject(CommentService);
  readonly send = (draft: JsyCommentDraft) => this.server.write(draft);
  /** Null when everything is here. The button then leaves. */
  readonly more = computed(() => (this.server.complete() ? null : () => this.server.loadOlder()));
  readonly address = (id: string) => `comments#comment-${id}`;

  helpful({ id, helpful }: { readonly id: string; readonly helpful: boolean }) {
    this.server.change(id, (comment) => ({
      ...comment,
      foundHelpful: helpful,
      helpful: (comment.helpful ?? 0) + (helpful ? 1 : -1),
    }));
  }

  hide({ id, hidden }: { readonly id: string; readonly hidden: boolean }) {
    this.server.change(id, (comment) => ({ ...comment, state: hidden ? "hidden" : "published" }));
  }

  remove(id: string) {
    const before = this.server.comments();
    this.server.change(id, () => null);
    this.notify.show({
      title: "Comment deleted",
      action: { label: "Undo", run: () => this.server.comments.set(before) },
    });
  }

  report({ id }: JsyCommentReport) {
    this.server.change(id, (comment) => ({ ...comment, reported: true }));
  }
}
