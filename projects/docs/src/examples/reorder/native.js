import { accept, initialOrder, labels, refresh } from "./tools.js";

// Mount after inserting the example. Release an active pointer when the page closes.
export function mount(root) {
  const find = (selector) => root.querySelector(selector);
  const links = find(".jsy-launcher");
  const tiles = new Map(Array.from(links.children, (tile) => [tile.dataset.tool, tile]));
  const editor = find("[data-editor]");
  const list = find(".jsy-reorder");
  const rowTemplate = list.firstElementChild;
  rowTemplate.remove();
  const handles = find("input");
  const arrange = find("[data-arrange]");
  const save = find("[data-save]");
  const cancel = find("[data-cancel]");
  const status = editor.querySelector("[role=status]");
  const message = find("[data-message]");
  const rows = new Map();
  let order = initialOrder();
  let draft;
  let drag;

  function update() {
    save.disabled = !!drag || draft.every((id, i) => id === order.orderedIds[i]);
    draft.forEach((id, i) => {
      const row = rows.get(id);
      const movable = order.movableIds.includes(id);
      row.querySelector(".jsy-reorder__position").textContent = String(i + 1);
      row.querySelector(".jsy-reorder__handle").hidden = !movable || !handles.checked;
      row.querySelector(".jsy-reorder__actions").hidden = !movable;
      row.querySelector("small").hidden = movable;
      row.querySelector('[data-move="up"]').disabled = i === 0 || !movable;
      row.querySelector('[data-move="down"]').disabled =
        !movable || !order.movableIds.includes(draft[i + 1]);
    });
  }
  function focus(id, direction, preventScroll = false) {
    const row = rows.get(id);
    const button =
      row.querySelector(`[data-move="${direction}"]:enabled`) ??
      row.querySelector("button:enabled");
    (button ?? cancel).focus({ preventScroll });
  }
  function move(id, to) {
    const from = draft.indexOf(id);
    if (
      drag ||
      editor.hidden ||
      from === to ||
      !order.movableIds.includes(id) ||
      !order.movableIds.includes(draft[to])
    )
      return;
    const target = rows.get(draft[to]);
    const row = rows.get(id);
    if (from < to) target.after(row);
    else target.before(row);
    draft.splice(from, 1);
    draft.splice(to, 0, id);
    update();
    focus(id, from < to ? "down" : "up");
    status.textContent = labels.position(id, to + 1, draft.length);
  }
  function step(id, direction) {
    move(id, draft.indexOf(id) + (direction === "up" ? -1 : 1));
  }

  function preview(event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    drag.target?.classList.remove("jsy-reorder__before", "jsy-reorder__after");
    const row = root.ownerDocument.elementFromPoint(event.clientX, event.clientY)?.closest("li");
    drag.target = null;
    if (
      row?.parentElement !== list ||
      !order.movableIds.includes(row.dataset.id) ||
      row === drag.row
    )
      return;
    drag.target = row;
    const down = draft.indexOf(row.dataset.id) > draft.indexOf(drag.row.dataset.id);
    row.classList.add(down ? "jsy-reorder__after" : "jsy-reorder__before");
  }
  function stop(event) {
    if (!drag || (event && event.pointerId !== drag.pointer)) return;
    const { row, target, handle, pointer } = drag;
    drag = null;
    row.classList.remove("jsy-reorder__moving");
    target?.classList.remove("jsy-reorder__before", "jsy-reorder__after");
    if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
    update();
  }
  for (const id of tiles.keys()) {
    const row = rowTemplate.cloneNode(true);
    row.dataset.id = id;
    rows.set(id, row);
    row.querySelector("strong").textContent = labels.item(id);
    for (const action of row.querySelectorAll("button")) {
      const direction = action.dataset.move;
      action.setAttribute("aria-label", labels.move(id, direction));
      action.onclick = () => step(id, direction);
      action.onkeydown = (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        step(id, event.key === "ArrowUp" ? "up" : "down");
      };
    }
    const handle = row.querySelector(".jsy-reorder__handle");
    // Keep the browser from treating the next tap after a fast drag as a scroll stop.
    handle.addEventListener(
      "touchstart",
      (event) => {
        if (event.cancelable && event.touches.length === 1) event.preventDefault();
      },
      { passive: false },
    );
    handle.onpointerdown = (event) => {
      if (!event.isPrimary || event.button !== 0 || drag) return;
      event.preventDefault();
      focus(id, "up", true);
      handle.setPointerCapture(event.pointerId);
      drag = { row, handle, pointer: event.pointerId, revision: order.revision };
      row.classList.add("jsy-reorder__moving");
      save.disabled = true;
    };
    handle.onpointermove = preview;
    handle.onpointerup = (event) => {
      if (drag?.pointer !== event.pointerId) return;
      preview(event);
      const { target, revision } = drag;
      stop(event);
      if (target && revision === order.revision) move(id, draft.indexOf(target.dataset.id));
    };
    handle.onpointercancel = handle.onlostpointercapture = stop;
  }
  function reset() {
    draft = [...order.orderedIds];
    status.textContent = "";
    list.replaceChildren(...draft.map((id) => rows.get(id)));
    update();
  }
  function close(text) {
    stop();
    links.replaceChildren(...order.orderedIds.map((id) => tiles.get(id)));
    editor.hidden = true;
    arrange.hidden = links.hidden = false;
    message.textContent = text;
    arrange.focus();
  }
  arrange.hidden = false;
  arrange.onclick = () => {
    arrange.hidden = links.hidden = true;
    editor.hidden = false;
    message.textContent = "";
    reset();
    focus(draft[0], "up");
  };
  save.onclick = () => {
    if (save.disabled) return;
    const next = accept(order, { revision: order.revision, orderedIds: draft });
    if (!next) return;
    order = next;
    close("Order saved for this page.");
  };
  cancel.onclick = () => close("Draft discarded. The saved order is unchanged.");
  editor.onkeydown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    if (drag) stop();
    else cancel.click();
  };
  handles.onchange = () => {
    stop();
    update();
  };
  find("[data-refresh]").onclick = () => {
    stop();
    order = refresh(order);
    reset();
    message.textContent = order.orderedIds.includes("files")
      ? "Files restored. Draft reset."
      : "Files removed. Draft reset.";
  };
  const blur = () => stop();
  window.addEventListener("blur", blur);
  return () => {
    window.removeEventListener("blur", blur);
    stop();
  };
}
