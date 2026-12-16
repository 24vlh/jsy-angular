import { StationResults } from "./stations.js";

// Mount after inserting the HTML and dispose of pending timers when removing it.
export function mount(root) {
  const source = new StationResults();
  const find = (selector) => root.querySelector(selector);
  const form = find("form");
  const input = find("input");
  const reply = find("select");
  const status = find("[role=status]");
  const respond = find("[data-feedback] button");
  const scroll = find(".jsy-table-scroll");
  const body = find("tbody");
  const rows = new Map(Array.from(body.rows, (row) => [row.cells[0].textContent, row]));
  const pager = find("nav");
  const previous = find("[data-previous]");
  const next = find("[data-next]");
  let displayed;

  const headers = Array.from(root.querySelectorAll("th[data-field]"));
  for (const header of headers) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "jsy-table__sort";
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    button.append(header.textContent, icon);
    button.onclick = () => source.sort(header.dataset.field);
    header.replaceChildren(button);
  }

  function showRows({ snapshot, rows: pageRows }) {
    const { sort, pages, page, total } = snapshot;
    status.querySelector("strong").textContent = snapshot.summary;
    for (const header of headers) {
      const current = header.dataset.field === sort.field;
      if (current) header.setAttribute("aria-sort", sort.direction);
      else header.removeAttribute("aria-sort");
      header.querySelector("span").textContent = current
        ? sort.direction === "ascending"
          ? "↑"
          : "↓"
        : "↕";
    }
    scroll.hidden = !total;
    body.replaceChildren(...pageRows.map((row) => rows.get(row.station)));
    previous.setAttribute("aria-disabled", String(snapshot.previous === null));
    next.setAttribute("aria-disabled", String(snapshot.next === null));
    pager.hidden = pages.length < 2;
    const numbers = pages.map((number) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "jsy-pagination__page";
      button.textContent = String(number);
      button.setAttribute("aria-label", `Page ${number}`);
      if (number === page) button.setAttribute("aria-current", "page");
      button.onclick = () => source.page(number);
      return button;
    });
    pager.replaceChildren(previous, ...numbers, next);
  }

  function render() {
    const view = source.view();
    const { state, snapshot } = view;
    const focus = root.ownerDocument.activeElement;
    const paging = pager.contains(focus);
    const changed = snapshot !== displayed;
    if (changed) {
      showRows(view);
      displayed = snapshot;
    }
    if (input.value !== view.draft) input.value = view.draft;
    reply.value = view.reply;
    const message = state.kind === "ready" ? snapshot.description : state.message;
    const note = status.querySelector("small");
    if (note.textContent !== message) note.textContent = message;
    scroll.setAttribute("aria-busy", String(state.kind === "loading"));
    respond.hidden = state.kind === "ready";
    respond.textContent = state.kind === "loading" ? "Cancel" : "Retry";
    if (changed && paging)
      (pager.hidden ? status : pager.querySelector("[aria-current=page]")).focus();
    else if (respond.hidden && focus === respond) status.focus();
  }

  form.onsubmit = (event) => {
    event.preventDefault();
    source.search(input.value);
  };
  input.oninput = () => source.edit(input.value);
  reply.onchange = () => source.chooseReply(reply.value);
  find("[data-clear]").onclick = () => source.search("");
  previous.onclick = () => source.page(displayed.previous);
  next.onclick = () => source.page(displayed.next);
  respond.onclick = () => {
    const state = source.state;
    if (state.kind === "loading") source.cancel(state.request);
    if (state.kind === "failed") source.retry(state.request);
  };
  source.changed = render;
  render();
  form.hidden = find("[data-feedback]").hidden = find("[data-simulation]").hidden = false;
  return () => source.dispose();
}
