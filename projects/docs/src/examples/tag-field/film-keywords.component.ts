import { JsyButton } from "@24vlh/jsy-angular";
import { JsyTagField } from "@24vlh/jsy-angular/forms";
import { Component, inject, signal } from "@angular/core";
import { FormField, form, maxLength, minLength, submit } from "@angular/forms/signals";
import { FilmKeywordsService } from "./film-keywords.service";

@Component({
  selector: "film-keywords",
  imports: [FormField, JsyButton, JsyTagField],
  providers: [FilmKeywordsService],
  templateUrl: "./film-keywords.component.html",
})
export class FilmKeywords {
  readonly library = inject(FilmKeywordsService);
  readonly saved = signal("");
  readonly film = form(
    signal({ keywords: ["night"] as readonly string[], people: [] as readonly string[] }),
    (path) => {
      minLength(path.keywords, 2);
      maxLength(path.keywords, 8);
    },
  );

  async save() {
    await submit(this.film, async (film) => {
      const { keywords, people } = film().value();
      this.saved.set(`Saved with ${keywords.length} keywords and ${people.length} people.`);
      return undefined;
    });
  }
}
