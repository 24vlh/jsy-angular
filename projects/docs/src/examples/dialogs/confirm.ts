import { JsyButton, JsyDialog, JsyDialogTitle } from "@24vlh/jsy-angular";
import { afterNextRender, Component, Injector, inject, signal } from "@angular/core";

@Component({
  selector: "clear-queue",
  imports: [JsyButton, JsyDialog, JsyDialogTitle],
  template: `
    <div class="jsy-cluster">
      <button #clear jsyButton type="button" variant="negative"
        aria-haspopup="dialog" [disabled]="empty()" (click)="open.set(true)">
        Clear queue
      </button>
      <span role="status">{{empty() ? "Queue cleared" : "3 pending uploads"}}</span>
      <button #restore jsyButton type="button" [hidden]="!empty()"
        (click)="undo(clear)">Undo</button>
    </div>
    <dialog jsyDialog [(opened)]="open" [initialFocus]="keep" [returnTarget]="restore">
      <header class="jsy-dialog__header">
        <h2 jsyDialogTitle>Clear 3 uploads?</h2>
      </header>
      <div class="jsy-dialog__body">Your local files will stay on this device.</div>
      <footer class="jsy-dialog__footer">
        <button #keep jsyButton type="button"
          (click)="open.set(false)">Keep uploads</button>
        <button jsyButton type="button" variant="negative"
          (click)="empty.set(true); open.set(false)">Clear uploads</button>
      </footer>
    </dialog>
  `,
})
export class ClearQueue {
  readonly empty = signal(false);
  readonly open = signal(false);
  private readonly injector = inject(Injector);

  undo(opener: HTMLButtonElement) {
    this.empty.set(false);
    // Wait until Clear queue is enabled again before moving focus off Undo.
    afterNextRender(() => opener.focus(), { injector: this.injector });
  }
}
