import { JsyTabs } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "chapter-tabs",
  imports: [JsyTabs],
  template: `
    <jsy-tabs idPrefix="chapter" label="Audio chapters" activation="manual"
      [items]="chapters" [activeId]="chapter()" (selectionRequested)="chapter.set($event)">
      <ng-template let-tab>
        <strong>{{tab.label}}</strong>
        <p>{{tab.id === 'one' ? '01:30 · Walking the pier' : '04:15 · Beyond the breakwater'}}</p>
      </ng-template>
    </jsy-tabs>
  `,
})
export class ChapterTabs {
  readonly chapter = signal("one");
  readonly chapters = [
    { id: "one", label: "Pier" },
    { id: "two", label: "Reef" },
  ];
}
