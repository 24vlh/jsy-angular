import { JsyButton, JsyConfirm } from "@24vlh/jsy-angular";
import { Component, inject, signal } from "@angular/core";

@Component({
  selector: "delete-draft",
  imports: [JsyButton],
  template: `
    <div class="jsy-cluster">
      <button jsyButton type="button" [disabled]="!drafts()" (click)="remove()">Delete a draft</button>
      <output>{{ drafts() }} drafts</output>
    </div>
  `,
})
export class DeleteDraft {
  private readonly confirm = inject(JsyConfirm);
  readonly drafts = signal(3);

  async remove() {
    const yes = await this.confirm.ask({
      title: "Delete this draft?",
      tone: "negative",
      labels: { confirm: "Delete" },
    });
    if (yes) this.drafts.update((count) => count - 1);
  }
}
