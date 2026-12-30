import { JsyPicture } from "@24vlh/jsy-angular/media";
import { Component } from "@angular/core";

@Component({
  selector: "pier-picture",
  imports: [JsyPicture],
  template: `
    <jsy-picture src="/films/outer-pier.png" alt="The hut on the outer pier at sunset, below the tide curve of the day"
      [width]="960" [height]="540"/>
  `,
})
export class PierPicture {}
