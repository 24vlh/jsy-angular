import { JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, computed, output, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { pages, sections } from "./catalogue";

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
    return pages.filter((page) => {
      if (this.section() && page.sectionId !== this.section()) return false;
      const text = [page.label, page.path, page.section, page.api].join(" ").toLowerCase();
      return words.every((word) => text.includes(word));
    });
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
