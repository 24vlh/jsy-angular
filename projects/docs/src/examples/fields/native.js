// Call mount(container) after inserting the HTML.
export function mount(root) {
  const form = root.querySelector("form");
  const field = form.querySelector("input");
  const error = form.querySelector('[role="alert"]');
  const status = form.querySelector('[role="status"]');
  function clear() {
    field.removeAttribute("aria-invalid");
    field.setAttribute("aria-describedby", "native-hint");
    error.hidden = true;
    status.textContent = "";
  }
  field.oninput = form.onreset = clear;
  form.onsubmit = (event) => {
    event.preventDefault();
    clear();
    if (field.value.trim().length >= 3) {
      status.textContent = "Title accepted.";
      return;
    }
    error.hidden = false;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", "native-hint native-error");
    field.focus();
  };
}
