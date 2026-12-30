import { JsyFileChooser, type JsyStoredFile } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "stored-papers",
  imports: [JsyFileChooser],
  template: `
    <jsy-file-chooser label="Papers of the pier" multiple accept=".pdf,.txt" maxFiles="4"
      hint="Up to four PDF or TXT files." [stored]="stored()" (removeRequested)="remove($event)"
      [(value)]="added" />
  `,
})
export class StoredPapers {
  readonly stored = signal<readonly JsyStoredFile[]>([
    { id: "plan", name: "Plan of the pier.txt", size: 48_200, href: "reading" },
    { id: "permit", name: "Permit 2026.pdf", size: 312_000 },
  ]);
  readonly added = signal<readonly File[]>([]);

  // Ask your server here. The row stays until the file is out of the list.
  remove({ id }: JsyStoredFile) {
    this.stored.update((files) => files.filter((file) => file.id !== id));
  }
}
