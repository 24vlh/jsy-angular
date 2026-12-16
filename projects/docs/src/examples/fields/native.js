// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  function bind(form) {
    const field = form.querySelector("input");
    const error = form.querySelector('[role="alert"]');
    const status = form.querySelector('[role="status"]');
    const button = form.querySelector('[type="submit"]');
    function show(message = "", result = "", busy = false) {
      error.textContent = message;
      error.hidden = !message;
      if (message) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
      field.setAttribute("aria-describedby", `${field.id}-hint${message ? ` ${error.id}` : ""}`);
      button.disabled = busy;
      if (busy) button.setAttribute("aria-busy", "true");
      else button.removeAttribute("aria-busy");
      status.textContent = result;
    }
    return { field, show, button };
  }

  const [titleForm, codeForm] = root.querySelectorAll("form");
  const title = bind(titleForm);
  title.field.oninput = titleForm.onreset = () => title.show();
  titleForm.onsubmit = (event) => {
    event.preventDefault();
    if (title.field.value.trim().length >= 3) return title.show("", "Title accepted.");
    title.show("Enter at least 3 characters.");
    title.field.focus();
  };

  const code = bind(codeForm);
  const timers = new Set();
  let revision = 0;
  code.field.oninput = codeForm.onreset = () => {
    revision++;
    code.show();
  };
  codeForm.onsubmit = (event) => {
    event.preventDefault();
    if (code.button.disabled) return;
    const value = code.field.value.trim().toUpperCase();
    if (!value) {
      code.show("Enter a report code.");
      code.field.focus();
      return;
    }
    const submitted = ++revision;
    const taken = value === "BAY-01";
    code.show("", "Checking…", true);
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        if (submitted !== revision) return;
        if (taken) code.show("This code is already in use.");
        else code.show("", "Code available.");
      },
      taken ? 1800 : 400,
    );
    timers.add(timer);
  };
  return () => {
    for (const timer of timers) clearTimeout(timer);
  };
}
