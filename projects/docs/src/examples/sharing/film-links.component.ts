import { JsySharing } from "@24vlh/jsy-angular/content";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, inject } from "@angular/core";
import { FilmLinksService } from "./film-links.service";

@Component({
  selector: "film-links",
  imports: [JsySharing, JsyField, JsyFieldControl],
  providers: [FilmLinksService],
  templateUrl: "./film-links.component.html",
})
export class FilmLinks {
  readonly film = inject(FilmLinksService);
  readonly labels = {
    scope: "Link to",
    address: "Public address",
    unavailable: "This link is unavailable.",
    copy: "Copy link",
    copying: "Copying…",
    copied: "Link copied.",
    manual: "Select the address and use your device’s Copy command.",
    share: "Share",
    sharing: "Waiting for your device…",
    handedOff: "Your device accepted the request.",
    failed: "Sharing is unavailable. Try Copy link.",
  };
}
