import { readPlan, sample, snapshot } from "./plan.js";

// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const find = (selector) => root.querySelector(selector);
  const form = find("form");
  const { title, destination, folder, extras } = form.elements;
  const source = find("textarea");
  const sections = form.querySelectorAll("[data-step]");
  const progress = form.querySelectorAll("li");
  const advance = find("[type=submit]");
  const status = find("[role=status]");
  const timers = new Set();
  let step = "details";
  let revision = 0;
  let pending;
  let reviewed;
  let saved;

  function draft() {
    return {
      name: title.value,
      destination: destination.value,
      folder: folder.value,
      extras: [...extras].filter((item) => item.checked).map((item) => item.value),
    };
  }

  function report(field, text = "") {
    const error = field.parentElement.querySelector("[role=alert]");
    error.hidden = !text;
    error.textContent = text;
    if (text) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    const ids = [field === source && "plain-plan-hint", text && error.id].filter(Boolean);
    if (ids.length) field.setAttribute("aria-describedby", ids.join(" "));
    else field.removeAttribute("aria-describedby");
  }

  function render(note = "") {
    const plan = draft();
    const team = plan.destination === "Team folder";
    const done = step === "saved";
    const index = step === "details" ? 0 : step === "folder" ? 1 : 2;
    progress[1].hidden = !team;
    progress[2].firstElementChild.textContent = team ? "3" : "2";
    progress[2].lastElementChild.textContent = done ? "Saved" : "Review";
    for (const [i, item] of progress.entries()) {
      if (i === index) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    }
    for (const section of sections) section.hidden = section.dataset.step !== step;
    folder.disabled = !team;
    folder.required = team;
    find("[data-preview]").textContent = `${plan.name} · ${plan.extras.join(", ") || "No extras"}`;
    find("[data-review]").textContent = reviewed?.summary ?? "";
    find("[data-receipt]").textContent = saved?.summary ?? "";
    find("[data-last]").hidden = !saved || done;
    find("[data-last] span").textContent = saved?.summary ?? "";
    find("[data-folder]").hidden = !team;
    find("[data-back]").hidden = step !== "folder";
    find("[data-reopen]").hidden = !done;
    find("[data-cancel]").hidden = !pending;
    advance.hidden = done;
    advance.disabled = !!pending;
    if (pending) advance.setAttribute("aria-busy", "true");
    else advance.removeAttribute("aria-busy");
    advance.textContent =
      step === "review" ? "Save plan" : team && step === "details" ? "Continue" : "Review plan";
    status.textContent = pending ? "Checking name…" : note;
  }

  function move(next, errorField, review) {
    const doc = form.ownerDocument;
    const focus = doc.activeElement === doc.body || form.contains(doc.activeElement);
    pending = undefined;
    reviewed = review;
    step = next;
    render();
    if (focus) (errorField ?? find(`[data-step="${next}"] h3`)).focus();
  }

  function reject(field, message) {
    report(field, message);
    move(field === title ? "details" : "folder", field);
  }

  function edited() {
    revision++;
    pending = reviewed = undefined;
    report(title);
    report(folder);
    render();
  }

  form.oninput = edited;
  form.onsubmit = (event) => {
    event.preventDefault();
    if (pending || step === "saved") return;
    if (step === "review") {
      if (reviewed?.revision !== revision) return;
      saved = reviewed;
      write(saved.plan);
      return move("saved");
    }
    const plan = draft();
    if (!plan.name.trim()) return reject(title, "Enter a report name.");
    if (plan.destination === "Team folder") {
      if (step === "details") return move("folder");
      if (!plan.folder) return reject(folder, "Choose a team folder.");
    }
    const request = { revision };
    pending = request;
    render();
    const taken = plan.name.trim().toLowerCase() === "tide log";
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        if (pending !== request || request.revision !== revision) return;
        if (taken) return reject(title, "Tide log is in use. Choose another name.");
        move("review", undefined, { revision, ...snapshot(plan) });
      },
      taken ? 2200 : 1000,
    );
    timers.add(timer);
  };
  find("[data-back]").onclick =
    find("[data-edit]").onclick =
    find("[data-reopen]").onclick =
      () => move("details");
  find("[data-folder]").onclick = () => move("folder");
  find("[data-cancel]").onclick = () => {
    pending = undefined;
    render("Check cancelled. Your draft is here.");
    advance.focus();
  };

  function write(plan) {
    title.value = plan.name;
    destination.value = plan.destination;
    folder.value = plan.folder;
    for (const item of extras) item.checked = plan.extras.includes(item.value);
  }

  find("[data-restore]").onclick = () => {
    write(saved.plan);
    edited();
    move("saved");
  };

  source.value = sample;
  source.oninput = () => report(source);
  find("[data-import]").onclick = () => {
    let plan;
    try {
      plan = readPlan(source.value);
    } catch (error) {
      if (!pending) status.textContent = "";
      source.focus();
      report(source, `${error.message} Your plan is unchanged.`);
      return;
    }
    report(source);
    write(plan);
    step = "details";
    edited();
    find("details").open = false;
    title.focus();
    render("Plan imported. Check the details before saving.");
  };

  render();
  for (const item of root.querySelectorAll("ol, [data-actions], [data-preview], details"))
    item.hidden = false;
  return () => {
    for (const timer of timers) clearTimeout(timer);
  };
}
