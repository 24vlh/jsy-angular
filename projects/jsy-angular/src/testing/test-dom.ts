const OPEN_DIALOG = "data-test-modal";
const OPEN_POPOVER = "data-test-popover";

/** Element and Document share these. */
type Queries = Pick<Element, "querySelector" | "querySelectorAll"> &
  Partial<Pick<Element, "matches" | "closest">>;

/** Lets every selector understand a state that the test page keeps in an attribute. */
function teach(view: Window & typeof globalThis, state: string, attribute: string) {
  const known = (selector: string) => String(selector).replaceAll(state, `[${attribute}]`);
  for (const type of [view.Element, view.Document]) {
    const queries = type.prototype as Queries;
    for (const name of ["querySelector", "querySelectorAll", "matches", "closest"] as const) {
      const original = queries[name] as ((selector: string) => unknown) | undefined;
      if (!original) continue;
      Object.defineProperty(queries, name, {
        configurable: true,
        writable: true,
        value(this: Element, selector: string) {
          return original.call(this, known(selector));
        },
      });
    }
  }
}

function add(target: object, members: Readonly<Record<string, unknown>>) {
  for (const [name, value] of Object.entries(members))
    Object.defineProperty(target, name, { configurable: true, writable: true, value });
}

function addDialogs(view: Window & typeof globalThis) {
  teach(view, ":modal", OPEN_DIALOG);
  add(view.HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
      this.setAttribute(OPEN_DIALOG, "");
      const first = "button, input, select, textarea, a[href], [tabindex]";
      (this.querySelector<HTMLElement>(first) ?? this).focus();
    },
    close(this: HTMLDialogElement) {
      if (!this.hasAttribute("open")) return;
      this.removeAttribute("open");
      this.removeAttribute(OPEN_DIALOG);
      // A browser sends this event after the current work, too.
      queueMicrotask(() => this.dispatchEvent(new view.Event("close")));
    },
  });
}

function addPopovers(view: Window & typeof globalThis) {
  teach(view, ":popover-open", OPEN_POPOVER);
  const change = (element: HTMLElement, open: boolean) => {
    if (element.hasAttribute(OPEN_POPOVER) === open) return;
    const states = open
      ? { oldState: "closed", newState: "open" }
      : { oldState: "open", newState: "closed" };
    element.dispatchEvent(Object.assign(new view.Event("beforetoggle"), states));
    element.toggleAttribute(OPEN_POPOVER, open);
    queueMicrotask(() => element.dispatchEvent(Object.assign(new view.Event("toggle"), states)));
  };
  add(view.HTMLElement.prototype, {
    showPopover(this: HTMLElement) {
      change(this, true);
    },
    hidePopover(this: HTMLElement) {
      change(this, false);
    },
    togglePopover(this: HTMLElement) {
      change(this, !this.hasAttribute(OPEN_POPOVER));
    },
  });
  view.document.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button, input");
    const popover =
      button?.popoverTargetElement ??
      view.document.getElementById(button?.getAttribute("popovertarget") ?? "");
    if (popover && !event.defaultPrevented) (popover as HTMLElement).togglePopover();
  });
}

/**
 * Prepare a test page without a browser, such as jsdom. It has no dialogs, popovers and layout,
 * so the controls get a small stand-in for each. Call it once before the first test.
 * A real browser stays as it is. Messages stay until the test closes them.
 */
export function prepareTestDom(view: Window & typeof globalThis = window) {
  if (!("showModal" in view.HTMLDialogElement.prototype)) addDialogs(view);
  if (!("showPopover" in view.HTMLElement.prototype)) addPopovers(view);
  if (!("scrollIntoView" in view.Element.prototype))
    add(view.Element.prototype, { scrollIntoView() {} });
  // Without a layout only the markup says what nobody can see.
  if (!("checkVisibility" in view.Element.prototype))
    add(view.Element.prototype, {
      checkVisibility(this: Element) {
        const closed = `[hidden], dialog:not([open]), [popover]:not([${OPEN_POPOVER}])`;
        return this.isConnected && !this.closest(closed);
      },
    });
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  for (const name of ["IntersectionObserver", "MutationObserver", "ResizeObserver"])
    if (!(name in view)) add(view, { [name]: Observer });
}
