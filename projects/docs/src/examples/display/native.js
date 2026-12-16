// Call mount(container) after inserting the HTML.
export function mount(root) {
  const preview = root.querySelector("article");
  const more = preview.querySelector("button");
  const paragraph = preview.querySelector("p[hidden]");
  const form = root.querySelector("form");
  const confirm = form.querySelector('[type="checkbox"]');
  const message = form.querySelector('[role="status"]');
  const panel = message.parentElement;
  const [apply, cancel] = panel.querySelectorAll("button");
  const defaults = Object.fromEntries(new FormData(form));
  let accepted = defaults;
  let pending;

  function restore() {
    for (const [name, value] of Object.entries(accepted)) {
      form.elements.namedItem(name).value = value;
    }
  }

  function discard() {
    panel.hidden = true;
    pending = null;
  }

  function decide(next) {
    accepted = next;
    for (const [name, value] of Object.entries(next)) {
      preview.setAttribute(`data-jsy-${name}`, value);
    }
    restore();
    discard();
  }

  more.onclick = () => {
    paragraph.hidden = !paragraph.hidden;
    more.setAttribute("aria-expanded", String(!paragraph.hidden));
    more.textContent = paragraph.hidden ? "Read more" : "Show less";
  };
  form.onchange = (event) => {
    if (event.target === confirm) return discard();
    const next = Object.fromEntries(new FormData(form));
    if (!confirm.checked) return decide(next);
    pending = next;
    restore();
    message.textContent = `Apply ${next.appearance}, ${next.theme}, ${next.density}, ${next.scale}%?`;
    panel.hidden = false;
  };
  form.onreset = (event) => {
    event.preventDefault();
    decide(defaults);
  };
  apply.onclick = () => {
    decide(pending);
    confirm.focus();
  };
  cancel.onclick = () => {
    discard();
    confirm.focus();
  };
}
