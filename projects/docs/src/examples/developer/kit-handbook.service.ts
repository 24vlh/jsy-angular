import type { JsyDeveloperLink, JsyDeveloperView } from "@24vlh/jsy-angular/developer";
import { contentsIcon, maintenanceIcon, revisionIcon } from "@24vlh/jsy-css/icons/core.js";
import { Location } from "@angular/common";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

type Page = "start" | "first" | "gaps" | "settings" | "changes";

const pages: readonly Page[] = ["start", "first", "gaps", "settings", "changes"];

/** The open page lives in the address, so a link, the browser and a new tab find it. */
@Injectable()
export class KitHandbookService {
  private readonly location = inject(Location);
  readonly query = signal("");
  readonly page = signal<Page>(this.read());

  readonly views = computed<readonly JsyDeveloperView<Page>[]>(() => {
    const words = this.query().trim().toLowerCase();
    const guide = [
      this.link("start", "Overview"),
      this.link("first", "The first reading"),
      this.link("gaps", "Missing readings"),
    ];
    // The open page stays in the list, or the list would close under the search.
    const links = guide.filter(
      ({ id, label }) => id === this.page() || label.toLowerCase().includes(words),
    );
    return [
      {
        ...this.link("start", "Handbook"),
        icon: contentsIcon,
        groups: [{ id: "guide", label: "Getting started", links }],
      },
      { ...this.link("settings", "Settings"), icon: maintenanceIcon },
      { ...this.link("changes", "What is new"), icon: revisionIcon, badge: "2" },
    ];
  });

  constructor() {
    const stop = this.location.onUrlChange(() => this.page.set(this.read()));
    inject(DestroyRef).onDestroy(stop);
  }

  open(page: Page) {
    if (page !== this.page()) this.location.go(this.address(page));
  }

  private read(): Page {
    const name = this.location.path(true).split("#kit-")[1];
    return pages.find((page) => page === name) ?? "start";
  }

  private address(page: Page) {
    return `${this.location.path() || "/"}#kit-${page}`;
  }

  private link(id: Page, label: string): JsyDeveloperLink<Page> {
    return { id, label, href: this.location.prepareExternalUrl(this.address(id)) };
  }
}
