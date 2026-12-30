import { JsyButton } from "@24vlh/jsy-angular";
import { JsyBell, JsyInbox } from "@24vlh/jsy-angular/people";
import { notificationsIcon } from "@24vlh/jsy-css/icons/social.js";
import { Component, inject } from "@angular/core";
import { MessageService } from "./watch-inbox.service";

@Component({
  selector: "watch-inbox",
  imports: [JsyBell, JsyButton, JsyInbox],
  providers: [MessageService],
  templateUrl: "./watch-inbox.component.html",
})
export class WatchInbox {
  readonly messages = inject(MessageService);
  readonly icon = notificationsIcon;
}
