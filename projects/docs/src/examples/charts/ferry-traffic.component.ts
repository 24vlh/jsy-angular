import { JsyButton } from "@24vlh/jsy-angular";
import { JsyChart, type JsyChartKind } from "@24vlh/jsy-angular/charts";
import { JsySegmented } from "@24vlh/jsy-angular/frame";
import { Component, computed, inject, signal } from "@angular/core";
import { FerryTraffic } from "./ferry-traffic.service";

@Component({
  selector: "ferry-traffic",
  imports: [JsyButton, JsyChart, JsySegmented],
  providers: [FerryTraffic],
  templateUrl: "./ferry-traffic.component.html",
})
export class FerryTrafficView {
  readonly traffic = inject(FerryTraffic);
  readonly kinds = [
    { value: "lines", label: "Lines" },
    { value: "columns", label: "Columns" },
    { value: "stacked", label: "Stacked" },
  ];
  readonly chosen = signal<string | null>("lines");
  readonly kind = computed(() => this.chosen() as JsyChartKind);
  /** Null means the first ones. Keep this value if people should find their choice again. */
  readonly drawn = signal<readonly string[] | null>(null);
}
