import { type JsyCommentData, JsyComments } from "@24vlh/jsy-angular/people";
import { Component, signal } from "@angular/core";

@Component({
  selector: "tide-comments",
  imports: [JsyComments],
  template: `<section headingLevel="3" [jsyComments]="comments()"></section>`,
})
export class TideComments {
  readonly comments = signal<readonly JsyCommentData[]>([
    {
      id: "gap",
      author: { name: "Oona Kask" },
      time: "2026-05-16T11:05:00Z",
      text: "Why does the chart stop for ten minutes every morning?",
      replies: [
        {
          id: "gap-1",
          author: { name: "Nadia Berg" },
          role: "Harbour team",
          time: "2026-05-16T11:20:00Z",
          text: "Somebody cleans the pipe. From June on the gap carries a note.",
        },
      ],
    },
  ]);
}
