import { JsyPicture } from "@24vlh/jsy-angular/media";
import { Component, computed, signal } from "@angular/core";

/** An address that never gives a picture. */
const DOWN = "data:image/png,none";

@Component({
  selector: "coast-pictures",
  imports: [JsyPicture],
  templateUrl: "./coast-pictures.component.html",
})
export class CoastPictures {
  readonly mirror = signal(true);
  readonly failed = signal(0);
  readonly others = computed(() => (this.mirror() ? ["/films/south-quay.png"] : []));
  readonly down = DOWN;

  use(mirror: boolean) {
    this.failed.set(0);
    this.mirror.set(mirror);
  }
}
