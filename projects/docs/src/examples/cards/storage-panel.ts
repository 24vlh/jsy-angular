import { JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "storage-panel",
  imports: [JsyButton],
  template: `
    <article class="jsy-card jsy-card--panel">
      <header class="jsy-card__header">
        <h3 class="jsy-card__title">Storage</h3>
        <div class="jsy-card__actions">
          <button jsyButton type="button" aria-controls="usage" [attr.aria-expanded]="expanded()"
            (click)="expanded.set(!expanded())">Details</button>
        </div>
      </header>
      <div class="jsy-card__body">
        <strong>18 GB used</strong>
        <p id="usage" [hidden]="!expanded()">Photos 12 GB · Clips 6 GB</p>
      </div>
    </article>
  `,
})
export class StoragePanel {
  readonly expanded = signal(false);
}
