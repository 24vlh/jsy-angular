import type { JsyInboxEntry, JsyInboxRead } from "@24vlh/jsy-angular/people";
import { activityIcon, archiveIcon } from "@24vlh/jsy-css/icons/core.js";
import { Injectable, signal } from "@angular/core";

const hoursAgo = (hours: number) => Date.now() - hours * 3_600_000;

/** Stands for your server. It keeps what was read for each person. */
@Injectable()
export class MessageService {
  private readonly list = signal<readonly JsyInboxEntry[]>([
    {
      id: "invite",
      title: "Nadia Berg invites you to the night watch",
      detail: "Friday, 22:00 to 06:00",
      time: hoursAgo(1),
      unread: true,
      href: "live-events",
      person: { name: "Nadia Berg" },
      action: { label: "Accept" },
    },
    {
      id: "late",
      title: "East channel is silent",
      detail: "Two readings are missing",
      time: hoursAgo(2),
      unread: true,
      href: "metrics",
      icon: activityIcon,
      action: { label: "Show the station", href: "metrics" },
    },
    {
      id: "copy",
      title: "The weekly copy is complete",
      detail: "1,344 readings from six stations",
      time: hoursAgo(26),
      icon: archiveIcon,
    },
  ]);
  readonly entries = this.list.asReadonly();
  private arrived = 0;

  read({ ids, read }: JsyInboxRead) {
    this.change((entry) => (ids.includes(entry.id) ? { ...entry, unread: !read } : entry));
  }

  accept(id: string) {
    this.change((entry) =>
      entry.id === id ? { ...entry, detail: "You are on the list", action: undefined } : entry,
    );
  }

  arrive() {
    this.arrived += 1;
    const entry: JsyInboxEntry = {
      id: `tide-${this.arrived}`,
      title: "High water in 30 minutes",
      time: Date.now(),
      unread: true,
      icon: activityIcon,
    };
    this.list.update((entries) => [entry, ...entries]);
  }

  private change(by: (entry: JsyInboxEntry) => JsyInboxEntry) {
    this.list.update((entries) => entries.map(by));
  }
}
