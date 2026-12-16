// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const region = root.querySelector(".jsy-toast-region");
  const notices = Array.from(region.querySelectorAll("[data-id]"));
  const run = root.querySelector("[data-check]");
  const pause = root.querySelector("input");
  const reading = region.querySelector('[data-id="reading"]');
  const current = () => notices.filter((node) => !node.hidden);
  let remaining = 8000;
  let visible = false;
  let start;
  let timer;

  function updateTimer() {
    if (timer !== undefined) {
      clearTimeout(timer);
      remaining -= performance.now() - start;
      timer = undefined;
    }
    if (
      !visible ||
      reading.hidden ||
      document.hidden ||
      !document.hasFocus() ||
      pause.checked ||
      region.matches(":hover, :focus-within")
    )
      return;
    start = performance.now();
    timer = setTimeout(() => dismiss(reading), remaining);
  }

  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.75;
      updateTimer();
    },
    { threshold: 0.75 },
  );
  observer.observe(reading);

  function show(ids) {
    const previous = current();
    const focused = previous.findIndex((node) => node.contains(document.activeElement));
    for (const node of notices) node.hidden = !ids.includes(node.dataset.id);
    const next = current();
    const added = next.filter((node) => !previous.includes(node));
    const describe = (node) =>
      `${node.querySelector("strong").textContent}. ${node.querySelector("p").textContent}`;
    region.querySelector('[role="status"]').textContent = added
      .filter((node) => node.dataset.id !== "export")
      .map(describe)
      .join(" ");
    region.querySelector('[role="alert"]').textContent = added
      .filter((node) => node.dataset.id === "export")
      .map(describe)
      .join(" ");
    root.querySelector("[data-empty]").hidden = next.length > 0;
    if (focused >= 0 && previous[focused].hidden) {
      const neighbour = next[focused] ?? next.at(-1);
      (neighbour?.querySelector("[data-dismiss]") ?? run).focus();
    }
    if (added.includes(reading)) remaining = 8000;
    updateTimer();
  }

  function dismiss(node) {
    show(
      current()
        .filter((item) => item !== node)
        .map((item) => item.dataset.id),
    );
  }
  for (const node of notices) node.querySelector("[data-dismiss]").onclick = () => dismiss(node);
  run.onclick = () => show(["save", "export", "save"]);
  root.querySelector("[data-reading]").onclick = () =>
    show(["reading", ...current().map((node) => node.dataset.id)]);
  root.querySelector("[data-retry]").onclick = () =>
    show(current().map((node) => (node.dataset.id === "export" ? "ready" : node.dataset.id)));

  const scope = new AbortController();
  const options = { signal: scope.signal };
  for (const name of ["mouseenter", "mouseleave", "focusin", "focusout"])
    region.addEventListener(name, updateTimer, options);
  for (const name of ["focus", "blur"]) window.addEventListener(name, updateTimer, options);
  document.addEventListener("visibilitychange", updateTimer, options);
  pause.addEventListener("change", updateTimer, options);
  return () => {
    scope.abort();
    observer.disconnect();
    clearTimeout(timer);
  };
}
