import { describeCounts, RecordDesk } from "./records.js";

// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const desk = new RecordDesk();
  const find = (selector) => root.querySelector(selector);
  const list = find(".jsy-collection");
  const search = find("[type=search]");
  const archive = find("select");
  const select = find("[data-select]");
  const clear = find("[data-clear]");
  const review = find("[data-review]");
  const refresh = find("[data-refresh]");
  const dialog = find("dialog");
  let displayed = [];
  let view;
  let eligible;
  let hidden;

  function makeRow(item) {
    const row = document.createElement("li");
    row.className = "jsy-collection__row";
    const label = document.createElement("label");
    label.className = "jsy-collection__mark";
    const mark = document.createElement("input");
    mark.className = "jsy-checkbox";
    mark.type = "checkbox";
    mark.setAttribute("aria-label", item.selectLabel);
    mark.disabled = item.disabled;
    mark.onchange = () => {
      mark.checked = view.snapshot.checkedIds.includes(item.id);
      desk.toggle({ revision: view.snapshot.revision, id: item.id });
    };
    label.append(mark);
    const inspect = document.createElement("button");
    inspect.type = "button";
    inspect.className = "jsy-button jsy-button--quiet jsy-collection__item";
    inspect.setAttribute("aria-controls", "plain-detail");
    inspect.setAttribute("aria-label", item.inspectLabel);
    const detail = document.createElement("small");
    detail.textContent = item.detail;
    inspect.append(item.label, detail);
    inspect.onclick = () => desk.inspect({ revision: view.snapshot.revision, id: item.id });
    row.append(label, inspect);
    return row;
  }

  function renderRows(items) {
    if (displayed.length === items.length && displayed.every((item, i) => item === items[i]))
      return;
    const active = list.ownerDocument.activeElement;
    const index = [...list.children].findIndex((row) => row.contains(active));
    const previous = displayed[index];
    displayed = items;
    list.replaceChildren(...items.map(makeRow));
    if (!previous) return;
    const current = items.findIndex((item) => item.id === previous.id);
    const row = list.children[current >= 0 ? current : Math.min(index, items.length - 1)];
    const mark = row?.querySelector("input");
    (active.matches("input") && mark && !mark.disabled
      ? mark
      : (row?.querySelector("button") ?? search)
    ).focus();
  }

  function render() {
    if (dialog.open) dialog.close();
    view = desk.view();
    archive.value = view.archive;
    if (search.value !== view.query) search.value = view.query;
    const { items, checkedIds, activeId } = view.snapshot;
    const visible = new Set(items.map((item) => item.id));
    eligible = items.filter((item) => !item.disabled).map((item) => item.id);
    hidden = checkedIds.filter((id) => !visible.has(id));
    renderRows(items);
    for (const [index, row] of [...list.children].entries()) {
      const item = items[index];
      row.querySelector("input").checked = checkedIds.includes(item.id);
      const inspect = row.querySelector("button");
      if (item.id === activeId) inspect.setAttribute("aria-current", "true");
      else inspect.removeAttribute("aria-current");
    }
    find("[data-empty]").hidden = !!items.length;
    select.setAttribute("aria-disabled", String(eligible.every((id) => checkedIds.includes(id))));
    clear.setAttribute("aria-disabled", String(!hidden.length));
    review.disabled = !checkedIds.length || view.pending;
    find("[data-counts]").textContent = describeCounts({
      visible: items.length,
      checked: checkedIds.length,
      hidden: hidden.length,
    });
    const item = view.inspected;
    find("[aria-live] strong").textContent = item
      ? `Inspecting ${item.label} · ${item.id}`
      : "Choose a record to inspect.";
    find("[aria-live] p").textContent = item?.reading ?? "";
    find("[aria-live] small").hidden = !item || visible.has(item.id);
    refresh.disabled = view.pending;
    if (view.pending) refresh.setAttribute("aria-busy", "true");
    else refresh.removeAttribute("aria-busy");
    find("small[role=status]").textContent =
      view.message || (view.pending ? "Refreshing. Selection paused." : "");
  }

  archive.onchange = () => desk.open(archive.value);
  search.oninput = () => desk.filter(search.value);
  refresh.onclick = () => desk.refresh();
  select.onclick = () => {
    if (select.getAttribute("aria-disabled") !== "true")
      desk.change("select", { revision: view.snapshot.revision, ids: eligible });
  };
  clear.onclick = () => {
    if (hidden.length) desk.change("clear", { revision: view.snapshot.revision, ids: hidden });
  };
  find("[data-return]").onclick = () =>
    (list.querySelector("[aria-current=true]") ?? search).focus();
  review.onclick = () => {
    dialog.querySelector("strong").textContent =
      `${view.archive} · ${view.selected.length} selected · ${hidden.length} hidden by filter`;
    dialog.querySelector("ul").replaceChildren(
      ...view.selected.map((item) => {
        const li = document.createElement("li");
        li.textContent = `${item.label} · ${item.id}`;
        if (hidden.includes(item.id)) {
          const note = document.createElement("strong");
          note.textContent = "Hidden by filter";
          li.append(" ", note);
        }
        return li;
      }),
    );
    dialog.showModal();
    dialog.querySelector("h3").focus();
  };
  dialog.querySelector("button").onclick = () => dialog.close();
  find("[data-fallback]").hidden = true;
  find("[data-desk]").hidden = false;
  desk.changed = render;
  render();
  return () => desk.dispose();
}
