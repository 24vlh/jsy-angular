import { JsyTagField } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "film-tags",
  imports: [JsyTagField],
  template: `
    <div class="jsy-stack">
      <jsy-tag-field label="Tags" hint="Press Enter or a comma after each tag. A pasted list works too."
        maxLength="5" [options]="known" [(value)]="tags"/>
      <p>The film has these tags: <output>{{ tags().join(", ") || "none" }}</output></p>
    </div>
  `,
})
export class FilmTags {
  readonly known = [
    "tide",
    "spring tide",
    "storm",
    "harbour",
    "lock",
    "lights",
    "pilots",
    "repair",
  ];
  readonly tags = signal<readonly string[]>(["tide", "harbour"]);
}
