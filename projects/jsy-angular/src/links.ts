import { InjectionToken, inject } from "@angular/core";

/** Opens an address inside the application. Return false to let the browser load it. */
export type JsyFollowLink = (address: string) => boolean;

/** The browser follows links by default. provideJsyNavigation() in the site entry uses the router. */
export const JSY_FOLLOW_LINK = new InjectionToken<JsyFollowLink>("JSY follow link", {
  providedIn: "root",
  factory: () => () => false,
});

/** A press without a key or a button that asks the browser for a new tab, a window or a download. */
export function plainPress(event: MouseEvent) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  );
}

/** A link stays a link: a new tab, a download and another site belong to the browser. */
export function plainActivation(event: MouseEvent, link: HTMLAnchorElement) {
  return (
    plainPress(event) &&
    (!link.target || link.target === "_self") &&
    !link.hasAttribute("download") &&
    link.origin === link.ownerDocument.location.origin
  );
}

export function injectLinkFollower() {
  const follow = inject(JSY_FOLLOW_LINK);
  return (event: MouseEvent) => {
    const link = event.currentTarget as HTMLAnchorElement;
    if (!plainActivation(event, link)) return;
    if (follow(link.pathname + link.search + link.hash)) event.preventDefault();
  };
}
