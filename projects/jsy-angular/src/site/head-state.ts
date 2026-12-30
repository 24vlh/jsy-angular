import { safeJson } from "../safe-json";

export interface JsyPageImage {
  readonly url: string;
  readonly alt?: string;
  readonly width?: number;
  readonly height?: number;
}

export interface JsyPage {
  readonly title: string;
  readonly description?: string;
  /** The one address of this page. A path is completed with the address of the site. */
  readonly address?: string;
  readonly image?: JsyPageImage;
  readonly type?: "website" | "article" | "profile" | "video.other";
  /** Keep the page out of search engines. */
  readonly hidden?: boolean;
  /** The same page in other languages, by language code. "x-default" is the fallback. */
  readonly languages?: Readonly<Record<string, string>>;
  /** Structured data for search engines, as schema.org describes it. */
  readonly data?: object | readonly object[];
}

export interface JsySite {
  readonly name: string;
  /** Such as https://example.org, without a path. */
  readonly address: string;
  readonly locale?: string;
  /** Used when a page has no picture of its own. */
  readonly image?: JsyPageImage;
  readonly title?: (page: string, site: string) => string;
}

export interface HeadElement {
  readonly tag: "meta" | "link" | "script";
  readonly attributes: Readonly<Record<string, string>>;
  readonly text?: string;
}

export const documentTitle = (page: JsyPage, site: JsySite | null) => {
  if (!site) return page.title;
  if (site.title) return site.title(page.title, site.name);
  return page.title === site.name ? site.name : `${page.title} · ${site.name}`;
};

function absolute(address: string, site: JsySite | null) {
  // URL.parse() is younger than the oldest browsers that the README promises.
  if (!URL.canParse(address, site?.address)) return null;
  const url = new URL(address, site?.address);
  return /^https?:$/.test(url.protocol) ? url.href : null;
}

/** Everything a page says about itself, besides its title. */
export function headElements(page: JsyPage, site: JsySite | null): readonly HeadElement[] {
  const image = page.image ?? site?.image;
  const picture = image ? absolute(image.url, site) : null;
  const address = page.address ? absolute(page.address, site) : null;
  const meta = (name: string, content: string | number | null | undefined): HeadElement[] => {
    if (content === null || content === undefined || content === "") return [];
    const key = name.startsWith("og:") ? "property" : "name";
    return [{ tag: "meta", attributes: { [key]: name, content: String(content) } }];
  };
  const link = (attributes: Record<string, string>): HeadElement => ({ tag: "link", attributes });
  const languages = Object.entries(page.languages ?? {}).flatMap(([hreflang, target]) => {
    const href = absolute(target, site);
    return href ? [link({ rel: "alternate", hreflang, href })] : [];
  });
  const data = page.data ? [page.data].flat() : [];
  return [
    ...meta("description", page.description),
    ...meta("robots", page.hidden ? "noindex" : null),
    // A hidden page must not name itself as the one to index.
    ...(address && !page.hidden ? [link({ rel: "canonical", href: address })] : []),
    ...languages,
    ...meta("og:title", page.title),
    ...meta("og:description", page.description),
    ...meta("og:type", page.type ?? "website"),
    ...meta("og:url", address),
    ...meta("og:site_name", site?.name),
    ...meta("og:locale", site?.locale?.replace("-", "_")),
    ...meta("og:image", picture),
    ...(picture
      ? [
          ...meta("og:image:alt", image?.alt),
          ...meta("og:image:width", image?.width),
          ...meta("og:image:height", image?.height),
        ]
      : []),
    ...meta("twitter:card", picture ? "summary_large_image" : "summary"),
    ...data.map(
      (item): HeadElement => ({
        tag: "script",
        attributes: { type: "application/ld+json" },
        text: safeJson(item),
      }),
    ),
  ];
}
