import { type JsyCodeCopyRequest, JsyCodeFiles } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "sample-pair",
  imports: [JsyCodeFiles],
  templateUrl: "./sample-pair.component.html",
})
export class SamplePair {
  readonly files = [
    {
      id: "data",
      name: "reading.json",
      revision: "1",
      source: '{ "site": "Quay", "depth": 2.4, "unit": "m" }',
    },
    {
      id: "type",
      name: "reading.ts",
      revision: "1",
      source: `export interface Reading {
  site: string;
  depth: number;
  unit: "m" | "ft";
}`,
    },
  ];
  readonly labels = {
    wrap: "Wrap lines",
    copy: "Copy",
    copyName: (name: string) => `Copy ${name}`,
    empty: "No files available.",
    copying: "Copying…",
    copied: (name: string) => `Copied ${name}`,
    manual: "Use your device’s Copy command on the source text.",
  };

  async copy(request: JsyCodeCopyRequest) {
    try {
      await navigator.clipboard.writeText(request.source);
      request.complete("copied");
    } catch {
      request.complete("denied");
    }
  }
}
