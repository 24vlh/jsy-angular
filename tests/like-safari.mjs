/**
 * Safari on a Mac, an iPhone or an iPad gives no focus to a button, a box or a link that somebody
 * presses. It takes the focus from the field before and gives it to nothing (WebKit bugs 22261 and
 * 229895). Its engine on Linux behaves like the other browsers. This script for every page makes it
 * behave like Safari.
 */
export function likeSafari() {
  const boxes = ["checkbox", "radio", "button", "submit", "reset", "file", "range", "color"];
  const inputs = boxes.map((type) => `input[type="${type}"]`).join();
  const pressable = `:is(button, a[href], ${inputs}):not([tabindex])`;
  const places = `[tabindex], textarea, select, input:not(${inputs}), [contenteditable]`;
  const element = ({ target }) => (target instanceof Element ? target : target?.parentElement);
  // Only Safari has this event, so a page can tell it apart.
  globalThis.GestureEvent ??= class GestureEvent extends UIEvent {};
  const press = (event) => {
    const pressed = element(event)?.closest(`${pressable}, ${places}, label`);
    if (event.defaultPrevented || !pressed?.matches(pressable)) return;
    event.preventDefault();
    const place = pressed.parentElement?.closest(places);
    if (place) place.focus({ preventScroll: true });
    else document.activeElement?.blur();
  };
  // Safari does this when the page has heard the press, so it comes after every other listener.
  const last = () => addEventListener("mousedown", press, { once: true });
  addEventListener("mousedown", last, { capture: true });
  // A press on the words of a box ticks it, also without the focus.
  addEventListener("click", (event) => {
    const label = element(event)?.closest(`label, ${pressable}, ${places}`);
    if (event.defaultPrevented || !label?.matches("label") || !label.control) return;
    if (!label.control.matches(pressable)) return;
    event.preventDefault();
    label.control.click();
  });
}
