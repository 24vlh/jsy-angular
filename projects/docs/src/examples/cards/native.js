// Call mount after inserting the example. Values stay in the current page.
export function mount(root) {
  const find = (selector) => root.querySelector(selector);
  const [editor, drawer] = root.querySelectorAll("dialog");
  const [status, tableStatus] = root.querySelectorAll("[role=status]");
  const [title, area, notes] = editor.querySelectorAll("input,textarea");
  const form = editor.querySelector("form");
  const edit = find("[data-edit]");
  const copyId = find("[data-copy]");
  const copyTable = find("[data-table]");
  edit.hidden = copyId.hidden = copyTable.hidden = false;
  edit.onclick = () => {
    editor.showModal();
    title.focus();
  };
  editor.oncancel = () => {
    status.textContent = "Draft kept until you leave this page.";
  };
  find("[data-discard]").onclick = () => {
    form.reset();
    editor.close();
    status.textContent = "Edits discarded.";
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    title.value = title.value.trim();
    area.value = area.value.trim();
    for (const field of [title, area, notes]) field.defaultValue = field.value;
    find(".jsy-card__title").textContent = title.value;
    find("[data-area]").textContent = area.value;
    find("[data-notes]").textContent = notes.value;
    editor.close();
    status.textContent = "Report saved in this example.";
  };

  async function copy(destination, text, label) {
    destination.textContent = "";
    try {
      await navigator.clipboard.writeText(text);
      destination.textContent = `${label} copied.`;
    } catch {
      destination.textContent = "Select the text and copy it manually.";
    }
  }
  copyId.onclick = () => copy(status, find(".jsy-facts__value").textContent, "Report ID");
  const open = find("[commandfor]");
  open.removeAttribute("commandfor");
  open.removeAttribute("command");
  open.onclick = () => {
    tableStatus.textContent = "";
    drawer.showModal();
  };
  copyTable.onclick = () => {
    const lines = Array.from(drawer.querySelector("table").rows, (row) =>
      Array.from(row.cells, (cell) => cell.textContent).join("\t"),
    );
    copy(tableStatus, lines.join("\n"), "Table");
  };
}
