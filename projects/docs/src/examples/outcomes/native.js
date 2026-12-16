import { Archive, labels, review } from "./archive.js";

// Mount after inserting the HTML. The static list also works without scripting.
export function mount(root) {
  const app = new Archive();
  const find = (selector) => root.querySelector(selector);
  const list = find(".jsy-outcomes");
  const template = list.firstElementChild.cloneNode(true);
  const change = find(".jsy-comparison__row");
  const select = find("select");
  const toggle = find("[data-toggle]");
  const panel = find("#html-outcomes");
  const wrong = find("[data-simulation] input");
  const reviewButton = find("[data-retry] button");
  const dialog = find("dialog");
  let attempt;
  let proposal;

  function selected() {
    return Array.from(list.querySelectorAll("input:checked"), (mark) => mark.value);
  }
  function focus(id) {
    const row = Array.from(list.children).find((row) => row.dataset.id === id);
    row?.querySelector("summary").focus();
  }
  function action(row, item, scope) {
    const area = row.querySelector(".jsy-outcomes__progress");
    area.querySelector("label,button")?.remove();
    if (item.action === "retry") {
      const label = document.createElement("label");
      label.className = "jsy-choice";
      const mark = document.createElement("input");
      mark.type = "checkbox";
      mark.className = "jsy-checkbox";
      mark.value = item.id;
      mark.setAttribute("aria-label", `Retry ${item.label}`);
      mark.onchange = () => {
        reviewButton.parentElement.hidden = !selected().length;
      };
      label.append(mark, "Retry");
      area.append(label);
    } else if (item.action) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "jsy-button";
      button.textContent = labels[item.action];
      button.setAttribute("aria-label", `${button.textContent} ${item.label}`);
      button.onclick = () => {
        focus(item.id);
        const request = { ...scope, itemId: item.id, stageId: item.stageId };
        if (item.action === "inspect") app.inspect(request);
        else app.acknowledge(request);
      };
      area.append(button);
    }
  }

  function render() {
    const { snapshot, history, summary, canInspect, unrelated } = app.view();
    const { items, ...scope } = snapshot;
    if (proposal) close();
    if (attempt !== scope.attemptId) {
      attempt = scope.attemptId;
      list.replaceChildren(...items.map(() => template.cloneNode(true)));
    }
    find("[data-history]").hidden = history.length === 1;
    select.replaceChildren(...history.map((entry) => new Option(entry.label, entry.id)));
    select.value = attempt;
    find("[role=status]").textContent = `Attempt ${attempt} · ${summary}`;
    list.setAttribute("aria-label", labels.list(snapshot));
    items.forEach((item, index) => {
      const row = list.children[index];
      row.dataset.id = item.id;
      row.querySelector("summary strong").textContent = item.label;
      row.querySelector("details small").textContent = item.evidence;
      const badge = row.querySelector(".jsy-status");
      badge.textContent = item.status;
      badge.className = item.tone ? `jsy-status jsy-status--${item.tone}` : "jsy-status";
      row.querySelector(".jsy-cluster small").textContent = item.detail;
      const bar = row.querySelector("progress");
      bar.setAttribute("aria-label", `${item.label} · ${item.progress.label}`);
      if (item.progress.value === undefined) bar.removeAttribute("value");
      else bar.value = item.progress.value;
      bar.nextElementSibling.textContent = item.progress.label;
      action(row, item, scope);
    });
    reviewButton.parentElement.hidden = true;
    find("[data-simulation]").hidden = !canInspect;
    wrong.checked = unrelated;
  }

  reviewButton.onclick = () => {
    if (proposal || !selected().length) return;
    const { attemptId, target, revision } = app.view().snapshot;
    proposal = { attemptId, target, revision, ids: selected() };
    const plan = review.plan(proposal);
    find("[data-scope]").textContent = `${target} · ${plan.scope}`;
    find("[data-actor]").textContent = `${plan.actor} · ${plan.revision}`;
    find(".jsy-comparison").replaceChildren(
      ...plan.changes.map((item) => {
        const row = change.cloneNode(true);
        row.querySelector("strong").textContent = item.label;
        row.querySelector("dl").setAttribute("aria-label", item.label);
        return row;
      }),
    );
    dialog.showModal();
    find("#retry-heading").focus();
  };
  function close() {
    const request = proposal;
    proposal = null;
    dialog.close();
    if (request) focus(request.ids[0]);
    return request;
  }
  dialog.oncancel = find("[data-cancel]").onclick = (event) => {
    event.preventDefault();
    close();
  };
  find("form").onsubmit = (event) => {
    event.preventDefault();
    const request = close();
    if (!request) return;
    app.retry(request);
    focus(request.ids[0]);
  };
  select.onchange = () => app.show(select.value);
  wrong.onchange = () => {
    app.unrelated = wrong.checked;
  };
  toggle.hidden = false;
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    toggle.textContent = panel.hidden ? "Show results" : "Hide results";
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
  };
  app.changed = render;
  render();
  return () => {
    app.dispose();
    if (dialog.open) dialog.close();
  };
}
