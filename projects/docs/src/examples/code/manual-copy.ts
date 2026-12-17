import { JsyCodeFiles } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "manual-copy",
  imports: [JsyCodeFiles],
  template: `
    <jsy-code-files idPrefix="export" label="Export settings" [files]="files"
      [labels]="labels" (copyRequested)="$event.complete('denied')"/>
  `,
})
export class ManualCopy {
  readonly files = [
    {
      id: "export",
      name: "export.ini",
      revision: "1",
      source: `[export]
title = North pier – 18 °C

[columns]
include = station,time,temperature
`,
    },
  ];
  readonly labels = {
    wrap: "Wrap lines",
    copy: "Copy",
    copyName: (name: string) => `Copy ${name}`,
    empty: "No files available.",
    copying: "Copying…",
    copied: (name: string) => `Copied ${name}`,
    manual: "Clipboard unavailable. Use Ctrl+C, ⌘C or the device’s Copy command.",
  };
}
