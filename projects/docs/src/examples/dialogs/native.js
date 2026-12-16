// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const title = root.querySelector("h3");
  const status = root.querySelector('[role="status"]');
  const dialog = root.querySelector("dialog");
  const field = dialog.querySelector("input");
  const [edit, discard, cancel, save] = root.querySelectorAll("button");
  const [confirmation, error] = dialog.querySelectorAll('[role="alert"]');
  const pending = dialog.querySelector('[role="status"]');
  let timer;
  let attempts;

  function update() {
    confirmation.hidden = discard.hidden = error.hidden = true;
    cancel.textContent = "Cancel";
    save.textContent = "Save title";
    save.disabled = !field.value.trim() || field.value.trim() === title.textContent;
  }

  function close() {
    dialog.close();
    if (!edit.isConnected || edit.disabled) title.focus();
    else if (document.activeElement !== edit) edit.focus();
  }

  function request(event) {
    event.preventDefault();
    if (field.readOnly) return;
    if (field.value === title.textContent) return close();
    confirmation.hidden = discard.hidden = false;
    cancel.textContent = "Keep editing";
    field.focus();
  }

  edit.onclick = () => {
    attempts = 0;
    status.textContent = "Station 04 · Daily report";
    field.value = title.textContent;
    update();
    dialog.showModal();
  };
  field.oninput = update;
  dialog.oncancel = request;
  cancel.onclick = (event) => {
    if (confirmation.hidden) return request(event);
    confirmation.hidden = discard.hidden = true;
    cancel.textContent = "Cancel";
    field.focus();
  };
  discard.onclick = close;
  dialog.querySelector("form").onsubmit = (event) => {
    event.preventDefault();
    if (save.disabled) return;
    const value = field.value.trim();
    update();
    field.readOnly = cancel.disabled = save.disabled = true;
    save.setAttribute("aria-busy", "true");
    pending.hidden = false;
    field.focus();
    timer = setTimeout(() => {
      field.readOnly = cancel.disabled = save.disabled = false;
      save.removeAttribute("aria-busy");
      pending.hidden = true;
      if (++attempts === 1) {
        error.hidden = false;
        save.textContent = "Retry";
        return;
      }
      title.textContent = value;
      status.textContent = "Title saved in this example.";
      close();
    }, 850);
  };
  return () => {
    clearTimeout(timer);
    dialog.close();
  };
}
