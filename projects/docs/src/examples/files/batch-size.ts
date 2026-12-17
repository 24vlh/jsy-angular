import { JsyFileChooser } from "@24vlh/jsy-angular/forms";
import { Component, computed, signal } from "@angular/core";
@Component({
  selector: "batch-size",
  imports: [JsyFileChooser],
  template: `
    <jsy-file-chooser controlId="batch" label="Batch size" actionLabel="Choose or drop files"
      multiple removeLabel="Remove" [files]="rows()" [status]="total() + ' bytes in this batch'"
      (filesProposed)="choose($event)" (removeRequested)="remove($event)" />
  `,
})
export class BatchSize {
  readonly rows = signal<{ id: string; name: string; sizeLabel: string; size: number }[]>([]);
  readonly total = computed(() => this.rows().reduce((sum, row) => sum + row.size, 0));
  choose(files: readonly File[]) {
    this.rows.set(
      files.map((file, i) => ({
        id: String(i),
        name: file.name,
        size: file.size,
        sizeLabel: `${file.size} bytes`,
      })),
    );
  }
  remove(id: string) {
    this.rows.update((rows) => rows.filter((row) => row.id !== id));
  }
}
