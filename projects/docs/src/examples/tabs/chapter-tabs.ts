import { JsyTabs } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

@Component({
  selector: "chapter-tabs",
  imports: [JsyTabs],
  template: `
    <jsy-tabs label="Audio chapters" activation="manual" [items]="chapters" [(activeId)]="chapter">
      <ng-template let-tab>
        <strong>{{tab.label}}</strong>
        <p>{{notes[tab.id]}}</p>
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
  readonly notes: Record<string, string> = {
    one: "01:30 · Walking the pier",
    two: "04:15 · Beyond the breakwater",
  };
}
