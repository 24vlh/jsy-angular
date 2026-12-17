import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyCodeBlock, JsyDeveloper } from "@24vlh/jsy-angular/operations";
import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { KitHandbookService, type Page } from "./kit-handbook.service";

@Component({
  selector: "kit-handbook",
  imports: [JsyButton, JsyDialog, JsyField, JsyFieldControl, JsyDeveloper, JsyCodeBlock],
  providers: [KitHandbookService],
  templateUrl: "./kit-handbook.component.html",
})
export class KitHandbook {
  readonly kit = inject(KitHandbookService);
  readonly help = signal(false);
  readonly labels = computed(() => ({
    views: "Project views",
    navigation: `${this.kit.selected()?.label} index`,
    browse: `Browse ${this.kit.selected()?.label.toLowerCase()}`,
  }));
  readonly codeLabels = { wrap: "Wrap lines", copy: "Copy" };
  readonly result = signal("");
  readonly inspect = "gauge inspect --inputs";
  private readonly opener = viewChild<ElementRef<HTMLButtonElement>>("reference");
  private returning = false;
  private attempt = 0;

  constructor() {
    afterRenderEffect(() => {
      const current = this.kit.current();
      if (current === "import") this.kit.source();
      this.attempt++;
      this.result.set("");
      if (this.returning && current === "details") this.opener()?.nativeElement.focus();
      this.returning = false;
    });
  }

  back(id: Page) {
    this.returning = true;
    this.kit.go(id);
  }

  async copy(text: string) {
    const attempt = ++this.attempt;
    this.result.set("");
    try {
      await navigator.clipboard.writeText(text);
      if (attempt === this.attempt) this.result.set("Copied");
    } catch {
      if (attempt === this.attempt)
        this.result.set("Select the text and use your device’s Copy command.");
    }
  }
}
