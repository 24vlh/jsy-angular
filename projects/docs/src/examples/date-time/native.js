// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const form = root.querySelector("form");
  const [day, clock] = form.querySelectorAll("input");
  const hint = form.querySelector(".jsy-field__hint");
  const save = form.querySelector('[type="submit"]');
  const status = form.querySelector('span[role="status"]');
  const saved = form.querySelector('div[role="status"] span');
  const timers = new Set();
  let revision = 0;

  function report(field, text = "") {
    const error = field.nextElementSibling;
    error.hidden = !text;
    error.textContent = text;
    if (text) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    field.setAttribute("aria-describedby", text ? `${hint.id} ${error.id}` : hint.id);
  }

  function checking(pending) {
    save.disabled = pending;
    if (pending) save.setAttribute("aria-busy", "true");
    else save.removeAttribute("aria-busy");
    status.textContent = pending ? "Checking availability…" : "";
  }

  function edited() {
    revision++;
    checking(false);
    report(day);
    report(clock);
  }

  form.oninput = form.onreset = edited;
  form.onsubmit = (event) => {
    event.preventDefault();
    if (save.disabled) return;
    edited();
    if (!day.validity.valid) report(day, "Enter a complete date in June 2027.");
    if (!clock.validity.valid) report(clock, "Finish the time or clear it.");
    if (!day.validity.valid) return day.focus();
    if (!clock.validity.valid) return clock.focus();

    const submitted = revision;
    const date = day.value;
    const time = clock.value;
    const full = date === "2027-06-12";
    checking(true);
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        if (submitted !== revision) return;
        checking(false);
        if (
          day.value !== date ||
          clock.value !== time ||
          !day.validity.valid ||
          !clock.validity.valid
        )
          return;
        if (full) return report(day, "12 June is full. Choose another day.");
        day.defaultValue = date;
        clock.defaultValue = time;
        saved.textContent = `${date} · ${time || "Time not set"}`;
      },
      full ? 1800 : 400,
    );
    timers.add(timer);
  };
  save.hidden = false;
  return () => {
    for (const timer of timers) clearTimeout(timer);
  };
}
