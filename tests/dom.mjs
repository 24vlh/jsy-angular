// A page in Node for tests with harnesses. Angular brings the document of its server. That document
// has no focus, no typing and no default actions, so this file adds the few that the tests touch.
// The same trials run in a real browser as tests/parts/checks/testing.mjs.
import "./built-package.mjs";
import "@angular/compiler";

// The document closes its methods against changes. While it loads, every method stays open.
const { create, defineProperty } = Object;
const open = (descriptor) => ({ ...descriptor, configurable: true });
Object.defineProperty = (target, name, descriptor) =>
  defineProperty(target, name, open(descriptor));
Object.create = (parent, members) =>
  members
    ? Object.defineProperties(
        create(parent),
        Object.fromEntries(Object.entries(members).map(([name, member]) => [name, open(member)])),
      )
    : create(parent);
const { ɵDominoAdapter: DominoAdapter } = await import("@angular/platform-server");
Object.assign(Object, { create, defineProperty });

DominoAdapter.makeCurrent();
const document = new DominoAdapter().createHtmlDocument();
const window = document.defaultView;
const { Element, HTMLElement, HTMLDialogElement, HTMLInputElement } = globalThis;
const { HTMLButtonElement, HTMLOptionElement, HTMLSelectElement, HTMLTextAreaElement } = globalThis;

const define = (target, members) => {
  for (const [name, member] of Object.entries(Object.getOwnPropertyDescriptors(members)))
    Object.defineProperty(target, name, { ...member, configurable: true });
};
const send = (target, type, init = {}) =>
  target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true, ...init }));

// The methods of this document that only throw. prepareTestDom() adds working ones.
for (const name of ["show", "showModal", "close"]) delete HTMLDialogElement.prototype[name];

// It has no films either. The media tests in the browser play real ones.
for (const name of ["load", "play", "pause", "replaceChildren"])
  define(document.createElement("video").constructor.prototype, { [name]: async () => {} });

// Selectors that need a state. The state is written into the page while the query runs.
let active = null;
const states = {
  ":scope": (root) => [root],
  ":focus-within": () => {
    const path = [];
    for (let node = active; node instanceof Element; node = node.parentNode) path.push(node);
    return path;
  },
  ":focus-visible": () => (active ? [active] : []),
};
for (const type of [Element, document.constructor]) {
  for (const name of ["querySelector", "querySelectorAll", "matches", "closest"]) {
    const original = type.prototype[name];
    if (!original) continue;
    define(type.prototype, {
      [name](selector) {
        let text = selector;
        const marked = [];
        for (const [state, find] of Object.entries(states)) {
          if (!text.includes(state)) continue;
          const mark = `data-dom-${state.slice(1)}`;
          text = text.replaceAll(state, `[${mark}]`);
          for (const element of find(this)) {
            if (!(element instanceof Element)) continue;
            element.setAttribute(mark, "");
            marked.push(() => element.removeAttribute(mark));
          }
        }
        try {
          const found = original.call(this, text);
          return name === "querySelectorAll" ? Array.from(found) : found;
        } finally {
          for (const clean of marked) clean();
        }
      },
    });
  }
}

// Focus and the events that belong to it.
const focusable = "button, input, select, textarea, a[href], [tabindex], dialog";
function moveFocus(next) {
  const last = active;
  if (last === next) return;
  active = next;
  const tell = (target, name, relatedTarget) => {
    if (!target) return;
    for (const [type, bubbles] of name)
      target.dispatchEvent(Object.assign(new Event(type, { bubbles }), { relatedTarget }));
  };
  tell(
    last,
    [
      ["blur", false],
      ["focusout", true],
    ],
    next,
  );
  tell(
    next,
    [
      ["focus", false],
      ["focusin", true],
    ],
    last,
  );
}
define(document, {
  get activeElement() {
    if (active && !active.isConnected) active = null;
    return active ?? document.body;
  },
  get hidden() {
    return false;
  },
  hasFocus: () => true,
  // Nobody marks words here.
  getSelection: () => null,
});
define(HTMLElement.prototype, {
  focus() {
    if (this.isConnected && !this.disabled && this.matches(focusable)) moveFocus(this);
  },
  blur() {
    if (active === this) moveFocus(null);
  },
  append(...nodes) {
    for (const node of nodes) this.appendChild(node);
  },
  replaceChildren(...nodes) {
    while (this.firstChild) this.firstChild.remove();
    this.append(...nodes);
  },
  getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
});

// Number fields, with the rules that JsyQuantity asks the browser for.
const limit = (field, name) => {
  const text = field.getAttribute(name);
  return text === null || text === "" ? null : Number(text);
};
define(HTMLInputElement.prototype, {
  // The browser keeps this message for the form around the field. No trial here sends one.
  setCustomValidity() {},
  select() {},
  get valueAsNumber() {
    return this.value === "" ? Number.NaN : Number(this.value);
  },
  get validity() {
    const number = this.type === "number" ? this.valueAsNumber : Number.NaN;
    const [min, max] = [limit(this, "min"), limit(this, "max")];
    const issues = {
      badInput: false,
      valueMissing: this.required && this.value === "",
      rangeUnderflow: min !== null && number < min,
      rangeOverflow: max !== null && number > max,
      stepMismatch: false,
    };
    return { ...issues, valid: !Object.values(issues).includes(true) };
  },
  stepUp() {
    this.value = String((this.valueAsNumber || 0) + 1);
  },
  stepDown() {
    this.value = String((this.valueAsNumber || 0) - 1);
  },
});

// The cursor of a text. Another value puts it behind the last sign, as in a browser.
const cursors = new WeakMap();
const cursor = (field) => {
  const { value } = field;
  const known = cursors.get(field);
  if (known?.value === value) return known;
  const fresh = { value, start: value.length, end: value.length };
  cursors.set(field, fresh);
  return fresh;
};
define(HTMLTextAreaElement.prototype, {
  get selectionStart() {
    return cursor(this).start;
  },
  get selectionEnd() {
    return cursor(this).end;
  },
  setSelectionRange(start, end) {
    const { value } = this;
    const last = Math.min(end, value.length);
    cursors.set(this, { value, start: Math.min(start, last), end: last });
  },
  setRangeText(words, start, end) {
    this.value = this.value.slice(0, start) + words + this.value.slice(end);
  },
});

// A page asks for this name before it offers a passkey.
define(globalThis, { PublicKeyCredential: class PublicKeyCredential {} });

for (const type of [HTMLButtonElement, HTMLInputElement, HTMLSelectElement, HTMLTextAreaElement])
  define(type.prototype, {
    get form() {
      const id = this.getAttribute("form");
      return id ? this.ownerDocument.getElementById(id) : this.closest("form");
    },
  });

// The choice of a select lives in one number.
const choices = new WeakMap();
define(HTMLSelectElement.prototype, {
  get type() {
    return this.multiple ? "select-multiple" : "select-one";
  },
  get validity() {
    const valueMissing = this.hasAttribute("required") && this.value === "";
    return { valueMissing, valid: !valueMissing };
  },
  get selectedIndex() {
    const count = this.querySelectorAll("option").length;
    return Math.min(choices.get(this) ?? 0, count - 1);
  },
  get value() {
    return this.querySelectorAll("option")[this.selectedIndex]?.value ?? "";
  },
  set value(value) {
    const options = this.querySelectorAll("option");
    choices.set(
      this,
      options.findIndex((option) => option.value === String(value)),
    );
  },
});
define(HTMLOptionElement.prototype, {
  get selected() {
    const select = this.closest("select");
    return !!select && select.querySelectorAll("option")[select.selectedIndex] === this;
  },
  set selected(on) {
    const select = this.closest("select");
    if (select && on) choices.set(select, select.querySelectorAll("option").indexOf(this));
  },
});

// A form can be sent without its button, for example after the last digit of a code.
define(document.createElement("form").constructor.prototype, {
  requestSubmit() {
    send(this, "submit");
  },
});

// What a browser does after a click that nobody prevented.
const { dispatchEvent } = Element.prototype;
define(Element.prototype, {
  dispatchEvent(event) {
    const box =
      event.type === "click" && this.matches('input[type="checkbox"], input[type="radio"]');
    const before = box && this.checked;
    if (box) this.checked = this.type === "radio" || !before;
    const go = dispatchEvent.call(this, event);
    if (event.type !== "click") return go;
    if (box && !go) this.checked = before;
    if (box && go && this.checked !== before) {
      send(this, "input");
      send(this, "change");
    }
    const button = this.closest("button");
    if (go && button?.getAttribute("type") === "submit" && button.form) send(button.form, "submit");
    const part = this.closest("summary")?.parentNode;
    if (go && part?.localName === "details") {
      part.toggleAttribute("open");
      // A browser tells it after the click.
      setTimeout(() => send(part, "toggle", { bubbles: false }));
    }
    return go;
  },
});

class Observer {
  observe() {}
  disconnect() {}
}
define(window, {
  navigator: { onLine: true, userAgent: "node" },
  matchMedia: () => ({ matches: false }),
  requestAnimationFrame: (run) => setTimeout(() => run(performance.now()), 0),
  cancelAnimationFrame: (id) => clearTimeout(id),
});
Object.assign(globalThis, {
  document,
  window,
  requestAnimationFrame: window.requestAnimationFrame,
  cancelAnimationFrame: window.cancelAnimationFrame,
  getComputedStyle: () => ({ getPropertyValue: () => "" }),
  IntersectionObserver: Observer,
  MutationObserver: Observer,
  ResizeObserver: Observer,
  CSS: { supports: () => false },
});
for (const name of ["Element", "HTMLElement", "HTMLDialogElement", "Event"])
  window[name] ??= globalThis[name];
window.Document ??= document.constructor;
