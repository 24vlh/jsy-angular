// Mount after inserting the HTML and call the returned cleanup before removal.
export function mount(root) {
  const find = (selector) => root.querySelector(selector);
  const panes = find(".jsy-workspace__panes");
  const divider = find(".jsy-workspace__divider");
  const list = find(".jsy-workspace__list");
  const details = find(".jsy-workspace__detail");
  const sizing = find(".jsy-workspace__sizing");
  const range = find("input");
  const toggle = find("[data-toggle]");
  const back = find("[data-return]");
  const initial = Number(range.defaultValue);
  const min = Number(range.min);
  const max = Number(range.max);
  const links = Array.from(list.querySelectorAll("a"));
  let current = links[0];
  let width = initial;
  let drag;

  const heading = () => find(current.hash).querySelector("h3");
  function inspect(link) {
    current = link;
    for (const item of links) {
      find(item.hash).hidden = item !== link;
      if (item === link) item.setAttribute("aria-current", "true");
      else item.removeAttribute("aria-current");
    }
  }
  for (const link of links) {
    link.onclick = (event) => {
      event.preventDefault();
      inspect(link);
      heading().focus();
    };
  }
  back.querySelector("button").onclick = () => {
    if (list.hidden) toggle.click();
    current.focus();
  };

  function resize(value) {
    width = Math.min(max, Math.max(min, Math.round(value)));
    range.value = String(width);
    range.setAttribute("aria-valuetext", `${width}%`);
    sizing.querySelector("span").textContent = `${width}%`;
    divider.setAttribute("aria-valuenow", String(width));
    divider.setAttribute("aria-valuetext", `${width}%`);
    panes.style.setProperty("--jsy-workspace-list", `${width}%`);
  }
  range.oninput = () => resize(range.valueAsNumber);
  find("[data-reset]").onclick = divider.ondblclick = () => {
    cancel();
    resize(initial);
  };
  toggle.onclick = () => {
    cancel();
    const hide = !list.hidden;
    toggle.querySelector("span").textContent = hide ? "Show list" : "Hide list";
    toggle.setAttribute("aria-expanded", String(!hide));
    list.hidden = divider.hidden = sizing.hidden = hide;
    panes.classList.toggle("jsy-workspace__panes", !hide);
    details.classList.toggle("jsy-workspace__detail", !hide);
    if (hide) panes.style.removeProperty("--jsy-workspace-list");
    else resize(width);
  };
  function recover(event) {
    if (!event.relatedTarget && !event.target.getClientRects().length)
      (list.hidden ? toggle : heading()).focus();
  }
  root.addEventListener("focusout", recover);

  const direction = () => (divider.matches(":dir(rtl)") ? -1 : 1);
  divider.onkeydown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (drag) {
      if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      }
      return;
    }
    const step = direction() * 2;
    const values = {
      Home: min,
      End: max,
      ArrowLeft: width - step,
      ArrowRight: width + step,
      Enter: initial,
    };
    if (!Object.hasOwn(values, event.key)) return;
    event.preventDefault();
    resize(values[event.key]);
  };

  function cancel(event) {
    if (!drag || (event && drag.id !== event.pointerId)) return;
    const { id, start } = drag;
    drag = undefined;
    if (divider.hasPointerCapture(id)) divider.releasePointerCapture(id);
    resize(start);
  }
  const span = () => panes.getBoundingClientRect().width;
  function checkDrag() {
    if (
      drag &&
      (!divider.getClientRects().length || drag.span !== span() || drag.direction !== direction())
    )
      cancel();
  }
  const observer = new ResizeObserver(checkDrag);
  observer.observe(panes);
  observer.observe(divider);
  divider.onpointerdown = (event) => {
    if (drag || !event.isPrimary || event.button !== 0 || !span()) return;
    event.preventDefault();
    divider.focus({ preventScroll: true });
    divider.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      start: width,
      x: event.clientX,
      span: span(),
      direction: direction(),
    };
  };
  function dragTo(event) {
    checkDrag();
    if (drag?.id !== event.pointerId) return;
    resize(drag.start + (drag.direction * (event.clientX - drag.x) * 100) / drag.span);
    if (event.type === "pointerup") drag = undefined;
  }
  divider.onpointermove = divider.onpointerup = dragTo;
  divider.onpointercancel = divider.onlostpointercapture = cancel;

  inspect(current);
  divider.setAttribute("role", "separator");
  divider.setAttribute("aria-orientation", "vertical");
  divider.setAttribute("aria-label", range.getAttribute("aria-label"));
  divider.setAttribute("aria-controls", list.id);
  divider.tabIndex = 0;
  divider.setAttribute("aria-valuemin", range.min);
  divider.setAttribute("aria-valuemax", range.max);
  resize(initial);
  find("[data-tools]").hidden = divider.hidden = back.hidden = false;
  return () => {
    observer.disconnect();
    root.removeEventListener("focusout", recover);
    cancel();
  };
}
