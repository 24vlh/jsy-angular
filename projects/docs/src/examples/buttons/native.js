// Call mount(container) after inserting the HTML. Run the returned cleanup on removal.
export function mount(root) {
  const button = root.querySelector("button");
  const lock = root.querySelector("input");
  const status = root.querySelector('[role="status"]');
  let saved = false;
  let timer;

  lock.onchange = () => {
    button.disabled = lock.checked || button.hasAttribute("aria-busy");
  };
  root.querySelector("form").onsubmit = (event) => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    status.textContent = "Updating list…";
    timer = setTimeout(() => {
      saved = !saved;
      button.removeAttribute("aria-busy");
      button.disabled = lock.checked;
      button.classList.toggle("jsy-button--primary", !saved);
      button.textContent = saved ? "Remove from list" : "Save for later";
      status.textContent = saved ? "Saved to reading list" : "6 min read";
    }, 850);
  };
  return () => clearTimeout(timer);
}
