import { JsyMarked, JsySearch } from "@24vlh/jsy-angular/find";
import { Component, computed, inject, linkedSignal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute } from "@angular/router";
import { Library } from "./library-search.service";

@Component({
  selector: "library-search",
  imports: [JsyMarked, JsySearch],
  templateUrl: "./library-search.component.html",
})
export class LibrarySearch {
  readonly library = inject(Library);
  private readonly address = toSignal(inject(ActivatedRoute).queryParamMap);
  /** The words of these results. */
  readonly query = computed(() => this.address()?.get("q")?.trim() ?? "");
  /** The words in the field. A new page of results brings its own. */
  readonly draft = linkedSignal(() => this.query());
  readonly results = computed(() => this.library.find(this.query()));
}
