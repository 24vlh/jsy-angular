import type { JsySiteSection } from "@24vlh/jsy-angular/site";
import { Injectable } from "@angular/core";

/** The sections come from one place, so the header and the footer always agree. */
@Injectable({ providedIn: "root" })
export class SiteMap {
  readonly sections: readonly JsySiteSection[] = [
    {
      label: "Find",
      groups: [
        {
          label: "With words",
          links: [
            {
              label: "Search and commands",
              href: "/search-and-commands",
              detail: "Suggestions while you type.",
            },
          ],
        },
        {
          label: "With choices",
          links: [
            { label: "Filters", href: "/filters", detail: "Narrow a list step by step." },
            { label: "Tick rows", href: "/table-selection", detail: "Work on many at once." },
          ],
        },
      ],
      feature: {
        picture: "films/north-basin.png",
        label: "North basin at noon",
        detail: "Twelve seconds of calm water.",
        href: "/video",
      },
    },
    {
      label: "Pages",
      groups: [
        {
          links: [
            { label: "Site header", href: "/site-header" },
            { label: "Load more", href: "/load-more" },
          ],
        },
      ],
    },
    { label: "Start", href: "/start" },
  ];
}
