// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const select = root.querySelector("select");
  const box = root.querySelector(".jsy-combobox");
  const input = box.querySelector("input");
  const toggle = box.querySelector("button");
  const list = box.querySelector('[role="listbox"]');
  const status = root.querySelector('[role="status"]');
  const clear = root.querySelector("[data-clear]");
  const options = Array.from(select.options);
  const timers = new Set();
  let active;
  let revision = 0;
  let editing = false;
  let busy = false;
  let edge;

  if (
    typeof list.showPopover === "function" &&
    CSS.supports("anchor-scope: --picker") &&
    CSS.supports("position-area: block-end") &&
    CSS.supports("position-try-fallbacks: flip-block")
  ) {
    list.popover = "manual";
  }

  function expand(open) {
    if (!open && list.popover && list.matches(":popover-open")) list.hidePopover();
    list.hidden = !open;
    if (open && list.popover && !list.matches(":popover-open")) list.showPopover();
    for (const node of [input, toggle]) node.setAttribute("aria-expanded", String(open));
  }

  function highlight(item) {
    active?.setAttribute("aria-selected", "false");
    active = item;
    if (item) {
      item.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", item.id);
      item.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }

  function close() {
    revision++;
    editing = busy = false;
    highlight();
    expand(false);
    list.replaceChildren();
    input.value = select.selectedOptions[0]?.label ?? "";
    root.querySelector("h3").textContent = input.value || "None";
    clear.disabled = !select.value;
    status.textContent = "";
  }

  const enabled = () => Array.from(list.querySelectorAll('[aria-disabled="false"]'));
  function search(query, firstOrLast) {
    editing = busy = true;
    edge = firstOrLast;
    highlight();
    const requested = ++revision;
    const term = query.trim().toLowerCase();
    list.setAttribute("aria-busy", "true");
    for (const row of list.children) row.setAttribute("aria-disabled", "true");
    status.textContent = "Finding stations…";
    function deliver() {
      if (requested !== revision) return;
      busy = false;
      list.setAttribute("aria-busy", "false");
      const matches = options.filter((option) => option.label.toLowerCase().includes(term));
      list.replaceChildren();
      for (const option of matches) {
        const item = document.createElement("div");
        item.id = `plain-option-${option.index}`;
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", "false");
        item.setAttribute("aria-disabled", String(option.disabled));
        item.textContent = option.label;
        item.onclick = () => {
          if (requested !== revision || busy || option.disabled) return;
          select.value = option.value;
          close();
          input.focus();
        };
        list.append(item);
      }
      expand(!!matches.length);
      const available = enabled();
      if (edge !== undefined) highlight(available.at(edge));
      status.textContent = available.length
        ? `${matches.length} found`
        : matches.length
          ? "No available stations."
          : "No stations found.";
    }
    if (!term) return deliver();
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        deliver();
      },
      term === "pier" ? 1800 : 300,
    );
    timers.add(timer);
  }

  input.onfocus = () => input.select();
  input.onblur = close;
  input.oninput = () => search(input.value);
  input.onkeydown = (event) => {
    if (event.isComposing || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey)
      return;
    const key = event.key;
    if (key === "Escape" && editing) {
      event.stopPropagation();
      close();
    } else if (key === "Enter" && editing) {
      const items = enabled();
      if (active || items.length === 1) (active ?? items[0]).click();
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      const down = key === "ArrowDown";
      const items = enabled();
      edge = down ? 0 : -1;
      if (!editing) {
        input.value = "";
        search("", edge);
      } else if (!busy) {
        const i = items.indexOf(active);
        highlight(i < 0 ? items.at(edge) : down ? items[(i + 1) % items.length] : items.at(i - 1));
      }
    } else return;
    event.preventDefault();
  };
  list.onpointerdown = toggle.onmousedown = (event) => event.preventDefault();
  toggle.onclick = () => {
    input.focus();
    if (editing) return close();
    input.value = "";
    search("");
  };
  clear.onclick = () => {
    select.selectedIndex = -1;
    close();
    input.focus();
  };
  root.querySelector("[data-restore]").onclick = () => {
    select.selectedIndex = 0;
    close();
  };
  select.hidden = true;
  root.querySelector("label").htmlFor = input.id;
  box.hidden =
    root.querySelector("#plain-hint").hidden =
    clear.parentElement.hidden =
    root.querySelector("[data-current]").hidden =
      false;
  close();
  return () => {
    for (const timer of timers) clearTimeout(timer);
  };
}
