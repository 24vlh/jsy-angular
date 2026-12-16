// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const form = root.querySelector("form");
  const field = form.querySelector("input");
  const [down, up, save, , refresh] = form.querySelectorAll("button");
  const hint = form.querySelector(".jsy-field__hint");
  const error = form.querySelector('[role="alert"]');
  const announcement = form.querySelector(".jsy-sr-only");
  const [saved, waiting] = form.querySelectorAll('div[role="status"] span');
  let timer;
  let frame = 0;

  function message() {
    const issue = field.validity;
    if (issue.badInput) return "Finish entering a number.";
    if (issue.valueMissing) return "Enter a depth.";
    if (issue.rangeUnderflow) return "Enter zero or a positive depth.";
    if (issue.rangeOverflow) return `Enter a depth of ${field.max} m or less.`;
    if (issue.stepMismatch) return "Use steps of 0.25 m.";
    return "";
  }

  function canStep(direction) {
    if (!field.validity.valid && (field.value || field.validity.badInput)) return false;
    const probe = field.cloneNode();
    if (direction > 0) probe.stepUp();
    else probe.stepDown();
    return (
      probe.value !== "" && probe.valueAsNumber !== field.valueAsNumber && probe.validity.valid
    );
  }

  function render(stepped = false) {
    const text = message();
    error.textContent = text;
    error.hidden = !text;
    if (text) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    field.setAttribute("aria-describedby", text ? `${hint.id} ${error.id}` : hint.id);
    down.setAttribute("aria-disabled", String(!canStep(-1)));
    up.setAttribute("aria-disabled", String(!canStep(1)));
    announcement.textContent = stepped ? `Water depth (m) ${field.value}` : "";
  }

  function adjust(direction) {
    if (!canStep(direction)) return;
    if (direction > 0) field.stepUp();
    else field.stepDown();
    render(true);
  }

  down.onclick = () => adjust(-1);
  up.onclick = () => adjust(1);
  field.oninput = () => render();
  form.onreset = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => render());
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    render();
    if (!field.validity.valid) return field.focus();
    field.defaultValue = field.value;
    saved.textContent = `${field.valueAsNumber} m`;
  };

  function setLimit(max) {
    field.max = max;
    hint.textContent = `Enter 0 to ${max} m in steps of 0.25 m.`;
    refresh.textContent = max === "1" ? "Restore limit" : "Refresh limit";
    refresh.disabled = false;
    refresh.removeAttribute("aria-busy");
    waiting.textContent = "";
    render();
  }

  refresh.onclick = () => {
    if (field.max === "1") return setLimit("2");
    refresh.disabled = true;
    refresh.setAttribute("aria-busy", "true");
    waiting.textContent = "Checking limit…";
    timer = setTimeout(() => setLimit("1"), 1200);
  };
  render();
  for (const button of [down, up, save, refresh]) button.hidden = false;
  return () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
}
