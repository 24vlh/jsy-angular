import { type JsyLinkCopyRequest, JsySharing } from "@24vlh/jsy-angular/content";
import { Component } from "@angular/core";

@Component({
  selector: "article-link",
  imports: [JsySharing],
  templateUrl: "./article-link.component.html",
})
export class ArticleLink {
  readonly links = [
    {
      id: "article",
      label: "Article",
      title: "How to read a tide chart",
      address: "https://example.org/notes/tides",
    },
  ];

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

  async copy(request: JsyLinkCopyRequest) {
    try {
      await navigator.clipboard.writeText(request.address);
      request.complete("copied");
    } catch {
      request.complete("denied");
    }
  }
}
