import { attachments, initialSelection } from "./attachments.js";

// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const find = (selector) => root.querySelector(selector);
  const picker = find('[type="file"]');
  const zone = find(".jsy-file-drop");
  const hint = find(".jsy-field__hint");
  const error = find('[role="alert"]');
  const status = find('[role="status"]');
  const list = find("ul");
  const [multiple, lock] = root.querySelectorAll('[type="checkbox"]');
  const [samples, empty, clear] = root.querySelectorAll("[data-actions] button");
  const selection = attachments(render);
  let rows;

  function row(item, index) {
    const li = document.createElement("li");
    li.className = "jsy-file-list__item";
    const details = document.createElement("div");
    details.className = "jsy-file-list__details";
    const name = document.createElement("bdi");
    name.textContent = item.name;
    const size = document.createElement("span");
    size.className = "jsy-file-list__size";
    size.textContent = item.sizeLabel;
    details.append(name, size);
    const remove = document.createElement("button");
    remove.className = "jsy-button jsy-button--quiet";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${item.name} (${index + 1})`);
    remove.onclick = () => {
      selection.remove(item.id);
      const buttons = list.querySelectorAll("button");
      (buttons[index] ?? buttons[index - 1] ?? picker).focus();
    };
    li.append(details, remove);
    return li;
  }

  function render(state) {
    multiple.checked = picker.multiple = state.multiple;
    lock.checked = state.locked;
    multiple.disabled = picker.disabled = samples.disabled = empty.disabled = state.locked;
    if (state.locked) zone.removeAttribute("data-dragging");
    clear.disabled = state.locked || (!state.files.length && !state.pending);
    samples.textContent = state.multiple ? "Try two files" : "Try one file";
    zone.querySelector("strong").textContent = state.multiple
      ? "Choose or drop files"
      : "Choose or drop one file";
    hint.textContent = state.multiple
      ? "Up to three non-empty PDF, CSV or TXT files."
      : "One non-empty PDF, CSV or TXT file.";
    status.textContent = state.status;
    error.hidden = !state.error;
    error.textContent = state.error ?? "";
    if (state.error) picker.setAttribute("aria-invalid", "true");
    else picker.removeAttribute("aria-invalid");
    picker.setAttribute(
      "aria-describedby",
      `${status.id} ${hint.id}${state.error ? ` ${error.id}` : ""}`,
    );
    if (rows !== state.files) {
      rows = state.files;
      list.hidden = !rows.length;
      list.replaceChildren(...rows.map(row));
    }
    for (const button of list.querySelectorAll("button")) button.disabled = state.locked;
  }

  picker.onchange = () => {
    const files = Array.from(picker.files);
    picker.value = "";
    zone.removeAttribute("data-dragging");
    if (files.length) selection.propose(files);
    else selection.cancelled();
  };
  picker.oncancel = () => {
    zone.removeAttribute("data-dragging");
    selection.cancelled();
  };
  zone.ondragenter = zone.ondragover = (event) => {
    event.preventDefault();
    const accepts = !picker.disabled && event.dataTransfer.types.includes("Files");
    zone.toggleAttribute("data-dragging", accepts);
    event.dataTransfer.dropEffect = accepts ? "copy" : "none";
  };
  zone.ondragleave = (event) => {
    if (!zone.contains(event.relatedTarget)) zone.removeAttribute("data-dragging");
  };
  zone.ondragend = () => zone.removeAttribute("data-dragging");
  zone.ondrop = (event) => {
    event.preventDefault();
    zone.removeAttribute("data-dragging");
    selection.propose(Array.from(event.dataTransfer.files));
  };
  multiple.onchange = () => selection.multiple(multiple.checked);
  lock.onchange = () => selection.lock(lock.checked);
  samples.onclick = selection.samples;
  empty.onclick = selection.empty;
  clear.onclick = () => {
    selection.clear();
    picker.focus();
  };

  picker.classList.remove("jsy-file");
  zone.append(picker);
  render(initialSelection());
  zone.hidden =
    find("[data-options]").hidden =
    find("[data-actions]").hidden =
    find("[data-preview]").hidden =
      false;
  return () => selection.dispose();
}
