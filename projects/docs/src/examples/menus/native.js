// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const trigger = root.querySelector("[popovertarget]");
  const popup = trigger.popoverTargetElement;
  if (!popup?.showPopover) return;
  const [main, sub] = popup.querySelectorAll('[role="menu"]');
  const parent = main.querySelector("[aria-haspopup]");
  const refresh = root.querySelector("[data-refresh]");
  const stations = Array.from(root.querySelectorAll("[data-status]"));
  let timer;
  let last = false;
  let prefix = "";
  let typed = 0;

  function disable(id, disabled) {
    const item = main.querySelector(`[data-command="${id}"]`);
    const reason = item.querySelector("[id]");
    reason.hidden = !disabled;
    if (disabled) {
      item.setAttribute("aria-disabled", "true");
      item.setAttribute("aria-describedby", reason.id);
    } else {
      item.removeAttribute("aria-disabled");
      item.removeAttribute("aria-describedby");
    }
  }

  function count() {
    const total = stations.filter((box) => box.checked).length;
    root.querySelector("output").textContent = `${total} of ${stations.length} selected`;
    disable("clear", total === 0);
  }

  function apply(command) {
    for (const box of stations) {
      if (command === "clear") box.checked = false;
      else if (
        command === "all" ||
        box.dataset.status === command ||
        (command === "latest" && box.value === "north")
      )
        box.checked = true;
    }
    count();
  }

  function level(nested, focus) {
    prefix = "";
    main.hidden = nested;
    sub.hidden = !nested;
    focus?.focus();
  }

  function close() {
    popup.hidePopover();
    trigger.focus();
  }

  popup.addEventListener("beforetoggle", (event) => {
    const open = event.newState === "open";
    trigger.setAttribute("aria-expanded", String(open));
    clearTimeout(timer);
    disable("latest", false);
    if (open) {
      level(false);
      if (refresh.checked) timer = setTimeout(() => disable("latest", true), 1800);
    } else last = false;
  });
  popup.addEventListener("toggle", () => {
    if (popup.matches(":popover-open"))
      (last ? main.lastElementChild : main.firstElementChild).focus();
  });
  trigger.onkeydown = (event) => {
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    last = event.key === "ArrowUp";
    trigger.click();
  };
  popup.addEventListener("focusout", (event) => {
    if (
      event.relatedTarget &&
      !popup.contains(event.relatedTarget) &&
      event.relatedTarget !== trigger
    )
      popup.hidePopover();
  });
  popup.onkeydown = (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
    const { key, target } = event;
    const rtl = target.matches(":dir(rtl)");
    const items = Array.from(target.parentElement.children);
    const i = items.indexOf(target);
    if (key === "Tab") return close();
    if (key === "Escape" || (main.hidden && key === (rtl ? "ArrowRight" : "ArrowLeft"))) {
      event.stopPropagation();
      if (main.hidden) level(false, parent);
      else close();
    } else if (target === parent && key === (rtl ? "ArrowLeft" : "ArrowRight")) {
      level(true, sub.children[1]);
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
      prefix = "";
      if (key === "ArrowDown") items[(i + 1) % items.length].focus();
      if (key === "ArrowUp") items.at(i - 1).focus();
      if (key === "End") items.at(-1).focus();
      if (key === "Home") items[0].focus();
    } else if (key.length === 1 && key.trim()) {
      const now = performance.now();
      const letter = key.toLowerCase();
      prefix = now - typed < 650 && letter !== prefix ? prefix + letter : letter;
      typed = now;
      const ordered = [...items.slice(i + 1), ...items.slice(0, i + 1)];
      ordered.find((item) => item.textContent.trim().toLowerCase().startsWith(prefix))?.focus();
    } else return;
    event.preventDefault();
  };
  popup.onclick = (event) => {
    const item = event.target.closest("button");
    if (!item || item.matches('[aria-disabled="true"]')) return;
    if (item === parent) return level(true, sub.children[1]);
    if (item.hasAttribute("data-back")) return level(false, parent);
    close();
    apply(item.dataset.command);
  };
  root.querySelector("[data-all]").onclick = () => apply("all");
  for (const station of stations) station.onchange = count;
  count();
  trigger.parentElement.hidden = refresh.parentElement.hidden = false;
  return () => clearTimeout(timer);
}
