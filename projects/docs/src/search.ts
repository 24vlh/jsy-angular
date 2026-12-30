import { JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, computed, output, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { pages, sections } from "./catalogue";
import { otherWords } from "./search-words";

@Component({
  selector: "guide-search",
  imports: [JsyIcon, JsyDialog, RouterLink],
  templateUrl: "./search.html",
})
export class GuideSearch {
  readonly icons = core;
  readonly dismiss = output<void>();
  readonly sections = sections;
  readonly query = signal("");
  readonly section = signal("");
  readonly matches = computed(() => {
    const words = this.query().toLowerCase().trim().split(/\s+/);
    const section = this.section();
    const named = pages.map((page) => ({
      page,
      names: [page.label, page.path, page.section, page.api].join(" ").toLowerCase(),
    }));
    // A page whose own name fits comes before one that is also called like this.
    const fits = (text: string) => words.every((word) => text.includes(word));
    const found = named.filter(
      ({ page, names }) =>
        (!section || page.sectionId === section) && fits(`${names} ${otherWords[page.path]}`),
    );
    return [
      ...found.filter(({ names }) => fits(names)),
      ...found.filter(({ names }) => !fits(names)),
    ].map(({ page }) => page);
  });

  navigate(event: KeyboardEvent, field: HTMLInputElement, results: HTMLElement) {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (event.key === "Escape") {
      event.preventDefault();
      this.dismiss.emit();
      return;
    }
    if (event.key === "Enter" && event.target === field) {
      event.preventDefault();
      if (this.query().trim()) results.querySelector("a")?.click();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = Array.from(results.querySelectorAll("a"));
    const index = event.target instanceof HTMLAnchorElement ? links.indexOf(event.target) : -1;
    if (event.target !== field && index < 0) return;
    event.preventDefault();
    const next = event.key === "ArrowDown" ? index + 1 : (index < 0 ? links.length : index) - 1;
    (links[next] ?? field).focus();
  }
}
