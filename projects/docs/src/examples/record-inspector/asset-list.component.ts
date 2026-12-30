import { JsySelection } from "@24vlh/jsy-angular";
import { JsyScopedSelection } from "@24vlh/jsy-angular/data";
import { Component, signal } from "@angular/core";

@Component({
  selector: "asset-list",
  imports: [JsyScopedSelection],
  templateUrl: "./asset-list.component.html",
})
export class AssetList {
  readonly items = ["Cover", "Trailer", "Poster"].map((id) => ({ id, label: id }));
  readonly selection = signal(JsySelection.none);
  readonly open = signal<string | null>("Cover");
}
