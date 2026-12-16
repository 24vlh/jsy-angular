// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const list = root.querySelector('[role="tablist"]');
  const tabs = Array.from(list.children);
  const [overview, activity, archive, notes] = tabs;
  const panel = (tab) => root.querySelector(`#${tab.getAttribute("aria-controls")}`);
  const [vertical, manual, locked] = root.querySelectorAll("input");
  const feedback = root.querySelector("[data-actions] span");
  const readings = panel(activity).querySelector("p");
  const timers = new Set();
  let active;
  let revision = 0;

  function stop(next) {
    for (const tab of tabs) tab.tabIndex = tab === next ? 0 : -1;
  }

  function select(next) {
    if (next === active) return;
    if (locked.checked && active?.isConnected) {
      feedback.textContent = "Selection kept. Turn off Keep current tab to switch.";
      return;
    }
    feedback.textContent = "";
    active = next;
    stop(active);
    for (const tab of list.children) {
      tab.setAttribute("aria-selected", String(tab === active));
      panel(tab).hidden = tab !== active;
    }
    const requested = ++revision;
    if (next !== activity) return;
    readings.textContent = "Loading readings…";
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (requested === revision && active === activity) {
        readings.textContent = "Three readings arrived between 10:00 and 10:30.";
      }
    }, 2400);
    timers.add(timer);
  }

  for (const tab of tabs) {
    const view = panel(tab);
    view.setAttribute("role", "tabpanel");
    view.setAttribute("aria-labelledby", tab.id);
    view.tabIndex = 0;
    tab.onfocus = () => stop(tab);
    tab.onclick = () => select(tab);
  }
  list.onkeydown = (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const enabled = tabs.filter((tab) => !tab.disabled && list.contains(tab));
    const i = enabled.indexOf(event.target);
    if (i < 0) return;
    const rtl = list.matches(":dir(rtl)");
    const forward = vertical.checked ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
    const backward = vertical.checked ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
    let next;
    if (event.key === "Home") next = enabled[0];
    else if (event.key === "End") next = enabled.at(-1);
    else if (event.key === forward) next = enabled[(i + 1) % enabled.length];
    else if (event.key === backward) next = enabled.at(i - 1);
    else return;
    event.preventDefault();
    next.focus();
    if (!manual.checked) select(next);
  };
  list.addEventListener("focusout", (event) => {
    if (!list.contains(event.relatedTarget)) stop(active);
  });
  const activityPanel = panel(activity);
  const close = root.querySelector("[data-close]");
  close.onclick = () => {
    activity.remove();
    activityPanel.remove();
    select(notes);
    notes.focus();
  };
  const orient = () =>
    list.setAttribute("aria-orientation", vertical.checked ? "vertical" : "horizontal");
  vertical.onchange = orient;
  locked.onchange = () => {
    feedback.textContent = "";
  };
  root.querySelector("[data-actions] button").onclick = () => {
    vertical.checked = manual.checked = locked.checked = false;
    feedback.textContent = "";
    if (!list.contains(activity)) {
      archive.before(activity);
      panel(archive).before(activityPanel);
    }
    orient();
    select(overview);
  };
  root.querySelector("nav").hidden = true;
  list.hidden =
    close.hidden =
    root.querySelector("[data-options]").hidden =
    root.querySelector("[data-actions]").hidden =
      false;
  orient();
  select(overview);
  return () => {
    for (const timer of timers) clearTimeout(timer);
  };
}
