import { injectFormats, JsyTime } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";

@Component({
  selector: "station-health",
  imports: [JsyTime],
  template: `
    <dl class="jsy-facts">
      <div><dt>Last backup</dt><dd><time show="calendar" [jsyTime]="backup"></time></dd></div>
      <div><dt>Kept</dt><dd>{{ formats.count(3, { one: "copy", other: "copies" }) }}</dd></div>
      <div><dt>Free space</dt><dd>{{ formats.size(42_100_000_000) }}</dd></div>
      <div><dt>Running for</dt><dd>{{ formats.duration(273_600) }}</dd></div>
      <div><dt>Humidity</dt><dd>{{ formats.percent(null) }}</dd></div>
    </dl>
  `,
})
export class StationHealth {
  readonly formats = injectFormats();
  readonly backup = Date.now() - 60_000;
}
