import { type JsyAnnouncement, JsyAnnouncements } from "@24vlh/jsy-angular";
import { JsySharing } from "@24vlh/jsy-angular/content";
import { JsyCodeFiles } from "@24vlh/jsy-angular/developer";
import { Component, computed, signal } from "@angular/core";

const files = [
  { id: "type", name: "reading.ts", source: "interface Reading { level: number }" },
  { id: "value", name: "reading.json", source: '{ "level": 3 }' },
];
const places = [
  { id: "page", label: "The page", title: "The pier", address: "https://example.org/pier" },
  { id: "part", label: "This part", title: "The lamp", address: "https://example.org/pier#lamp" },
];

/** What has the focus goes away, and nobody pressed anything. */
@Component({
  selector: "parts-removed",
  imports: [JsyAnnouncements, JsyCodeFiles, JsySharing],
  template: `
    <h1>Removed</h1>
    <button type="button" id="less" (click)="less.set(true)">Less</button>
    <jsy-code-files label="Reading" [files]="shownFiles()" [(activeId)]="file"/>
    <jsy-sharing [destinations]="shownPlaces()" [(scope)]="scope"/>
    <jsy-announcements label="Messages" [entries]="messages()" (actionRequested)="undo()" (dismissRequested)="messages.set([])"/>
  `,
})
export class Removed {
  readonly less = signal(false);
  readonly file = signal<string | null>("value");
  readonly scope = signal<string | null>("part");
  readonly shownFiles = computed(() => (this.less() ? files.slice(0, 1) : files));
  readonly shownPlaces = computed(() => (this.less() ? places.slice(0, 1) : places));
  readonly messages = signal<readonly JsyAnnouncement[]>([
    { id: "deleted", title: "Report deleted", actionLabel: "Undo", duration: 1500 },
  ]);

  /** The message stays and says something else. Its button is gone. */
  undo() {
    this.messages.set([{ id: "deleted", title: "Report is back", duration: 1500 }]);
  }
}
