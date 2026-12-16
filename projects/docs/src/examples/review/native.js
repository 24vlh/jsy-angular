import { labels, Schedule } from "./schedule.js";

// Mount once after inserting the HTML. Dispose when leaving the page.
export function mount(root) {
  const schedule = new Schedule();
  const find = (selector) => root.querySelector(selector);
  const trigger = find("[data-open]");
  const dialog = find("dialog");
  const scenario = find("[data-scenario]");
  const context = find("[data-context]");
  const field = find("input");
  const submit = find('[type="submit"]');
  let opened = null;

  function update() {
    const { snapshot, attempt, message } = schedule.view();
    find("[data-title]").textContent = `${snapshot.target} reports`;
    find("[data-current]").textContent = snapshot.changes[0].current;
    find("[data-proposed]").textContent = snapshot.changes[0].proposed;
    scenario.disabled = !!attempt;
    context.value = schedule.context;
    trigger.textContent = attempt ? labels.inspect : labels.open;
    if (attempt) trigger.removeAttribute("aria-haspopup");
    else trigger.setAttribute("aria-haspopup", "dialog");
    if (attempt && attempt.kind !== "unknown") trigger.setAttribute("aria-disabled", "true");
    else trigger.removeAttribute("aria-disabled");
    find("[data-progress]").textContent = attempt?.message ?? "";
    find("[data-result]").textContent = message;
    if (!opened) return;
    const stale = snapshot.reviewId !== opened.reviewId;
    const reason = stale ? labels.stale : opened.blockers.join(" ");
    const notice = find("[role=alert]");
    const replacingFocus = field === root.ownerDocument.activeElement;
    notice.hidden = !reason;
    find("[data-reason]").textContent = reason;
    find("[data-challenge]").hidden = field.disabled = !!reason;
    if (reason) field.value = "";
    if (reason && replacingFocus) notice.focus();
    submit.disabled = !!reason || field.value !== opened.phrase;
  }

  trigger.onclick = () => {
    const { snapshot, attempt } = schedule.view();
    if (attempt) {
      if (attempt.kind === "unknown") schedule.inspect(attempt.attemptId);
      return;
    }
    if (opened) return;
    opened = snapshot;
    find("[data-scope]").textContent = `${opened.target} · ${opened.scope}`;
    find("[data-actor]").textContent = `${opened.actor} · ${opened.revision}`;
    find("[data-before]").textContent = opened.changes[0].current;
    find("[data-after]").textContent = opened.changes[0].proposed;
    find("[data-prompt]").textContent = labels.type(opened.phrase);
    find("[data-effects]").replaceChildren(
      ...opened.consequences.map((line) => {
        const row = root.ownerDocument.createElement("li");
        row.textContent = line;
        return row;
      }),
    );
    update();
    dialog.showModal();
    find(".jsy-dialog__title").focus();
  };
  function close() {
    opened = null;
    field.value = "";
    dialog.close();
    trigger.focus();
  }
  function cancel(event) {
    event.preventDefault();
    close();
    schedule.cancel();
  }

  field.oninput = update;
  scenario.onchange = () => schedule.simulate(scenario.value);
  context.onchange = () => schedule.change(context.value);
  dialog.oncancel = find("[data-cancel]").onclick = cancel;
  find("form").onsubmit = (event) => {
    event.preventDefault();
    update();
    if (!opened || submit.disabled) return;
    const id = opened.reviewId;
    close();
    schedule.confirm(id);
  };
  schedule.changed = update;
  find("[data-simulation]").hidden = find("[data-actions]").hidden = false;
  update();
  return () => {
    schedule.dispose();
    if (dialog.open) dialog.close();
  };
}
