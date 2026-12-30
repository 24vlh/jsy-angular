import type { JsyFormats } from "@24vlh/jsy-angular";
import { computed, Injectable, signal } from "@angular/core";

@Injectable()
export class Place {
  readonly timeZone = signal("Europe/Helsinki");
  readonly temperature = signal<"celsius" | "fahrenheit">("celsius");
  readonly formats = computed<JsyFormats>(() => ({
    timeZone: this.timeZone(),
    temperature: this.temperature(),
  }));
}
