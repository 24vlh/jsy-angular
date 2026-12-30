import { JsyFileChooser } from "@24vlh/jsy-angular/forms";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "batch-size",
  imports: [JsyFileChooser],
  template: `
    <jsy-file-chooser label="Batch" multiple maxFiles="4" [(value)]="files"/>
    <p>{{ room() }}</p>
  `,
})
export class BatchSize {
  readonly files = signal<readonly File[]>([]);
  readonly room = computed(() => {
    const left = 4 - this.files().length;
    if (left < 0) return "Remove the files that do not fit.";
    return left ? `Room for ${left} more.` : "The batch is full.";
  });
}
