import { JsyButton } from "@24vlh/jsy-angular";
import { JsyProof, provideJsyProof } from "@24vlh/jsy-angular/sign-in";
import { Component, inject, signal } from "@angular/core";
import { DeskServer } from "./desk-server";

@Component({
  selector: "desk-backups",
  imports: [JsyButton],
  // Usually this stands once in the providers of the application.
  providers: [provideJsyProof(() => inject(DeskServer))],
  template: `
    <div class="jsy-cluster">
      @for (day of ["Monday", "Tuesday"]; track day) {
        <button jsyButton type="button" (click)="remove(day)">Delete the backup of {{ day }}</button>
      }
    </div>
    <p role="status">{{ said() }}</p>
  `,
})
export class DeskBackups {
  readonly said = signal("");
  private readonly proof = inject(JsyProof);
  private readonly server = inject(DeskServer);

  async remove(day: string) {
    const result = await this.proof.run(() => this.server.deleteBackup(day), {
      message: `Delete the backup of ${day}.`,
      labels: { confirm: "Delete" },
    });
    this.said.set(result ?? `The backup of ${day} is still there.`);
  }
}
