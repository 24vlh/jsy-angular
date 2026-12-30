import { type JsyCodeFile, JsyCodeFiles } from "@24vlh/jsy-angular/developer";
import { Component } from "@angular/core";

@Component({
  selector: "sample-pair",
  imports: [JsyCodeFiles],
  template: `<jsy-code-files label="A reading and its type" [files]="files"/>`,
})
export class SamplePair {
  readonly files: readonly JsyCodeFile[] = [
    {
      id: "data",
      name: "reading.json",
      source: '{ "site": "Quay", "depth": 2.4, "unit": "m" }\n',
    },
    {
      id: "type",
      name: "reading.ts",
      source: `// The unit is part of the reading.
export interface Reading {
  site: string;
  depth: number;
  unit: "m" | "ft";
}
`,
    },
  ];
}
