import { JsyButton } from "@24vlh/jsy-angular";
import { JsyCodeFiles } from "@24vlh/jsy-angular/operations";
import { Component, inject } from "@angular/core";
import { BadgeSourceService } from "./badge-source.service";

@Component({
  selector: "badge-source",
  imports: [JsyCodeFiles, JsyButton],
  providers: [BadgeSourceService],
  templateUrl: "./badge-source.component.html",
})
export class BadgeSource {
  readonly badge = inject(BadgeSourceService);
  readonly labels = {
    wrap: "Wrap lines",
    copy: "Copy",
    copyName: (name: string) => `Copy ${name}`,
    empty: "No files available.",
    copying: "Copying…",
    copied: (name: string) => `Copied ${name}`,
    manual: "Use your device’s Copy command on the source text.",
  };

  changeVersion() {
    this.badge.version.update((version) => (version === 1 ? 2 : 1));
  }
}
