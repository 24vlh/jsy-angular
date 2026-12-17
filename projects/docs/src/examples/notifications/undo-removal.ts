import { JsyAnnouncements, JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "undo-removal",
  imports: [JsyAnnouncements, JsyButton],
  template: `
    <div class="jsy-stack">
      <button #remove jsyButton type="button" (click)="removed.set(!removed())">{{removed() ? "Restore map" : "Remove map from queue"}}</button>
      <jsy-announcements label="Queue changes" [returnTarget]="remove"
        [entries]="removed() ? [{id:'map', title:'Map removed', actionLabel:'Undo'}] : []"
        (actionRequested)="removed.set(false); remove.focus()" />
    </div>
  `,
})
export class UndoRemoval {
  readonly removed = signal(false);
}
