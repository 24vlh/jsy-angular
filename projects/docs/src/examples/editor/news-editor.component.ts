import { JsyButton } from "@24vlh/jsy-angular";
import { JsyEditor, JsyMarkdown } from "@24vlh/jsy-angular/editor";
import { formSession } from "@24vlh/jsy-angular/forms";
import { Component, inject, linkedSignal } from "@angular/core";
import { FormField, form, maxLength, required } from "@angular/forms/signals";
import { HarbourNews } from "./harbour-news.service";

@Component({
  selector: "news-editor",
  imports: [FormField, JsyButton, JsyEditor, JsyMarkdown],
  templateUrl: "./news-editor.component.html",
  providers: [HarbourNews],
})
export class NewsEditor {
  readonly news = inject(HarbourNews);
  readonly draft = linkedSignal(() => this.news.published());
  readonly fields = form(this.draft, (path) => {
    required(path.text);
    maxLength(path.text, 600);
  });
  readonly session = formSession({
    draft: this.draft,
    // The words stay on this device until they are saved, also when the page is closed.
    keepAs: "harbour-news",
    save: (news) => this.news.publish(news),
  });
}
