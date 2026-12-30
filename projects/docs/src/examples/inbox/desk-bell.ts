import { JsyBell, type JsyInboxEntry, type JsyInboxRead } from "@24vlh/jsy-angular/people";
import { notificationsIcon } from "@24vlh/jsy-css/icons/social.js";
import { Component, signal } from "@angular/core";

@Component({
  selector: "desk-bell",
  imports: [JsyBell],
  template: `<jsy-bell [icon]="icon" [entries]="entries()" (readChange)="read($event)"/>`,
})
export class DeskBell {
  readonly icon = notificationsIcon;
  readonly entries = signal<readonly JsyInboxEntry[]>([
    { id: "reply", title: "Tomas Lind replied to you", time: Date.now() - 300_000, unread: true },
    { id: "copy", title: "The weekly copy is complete", time: Date.now() - 86_400_000 },
  ]);

  read({ ids, read }: JsyInboxRead) {
    this.entries.update((entries) =>
      entries.map((entry) => (ids.includes(entry.id) ? { ...entry, unread: !read } : entry)),
    );
  }
}
