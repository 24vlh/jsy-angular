// The guide checks names, counts and sizes only. A real app decides how to process a file.
/** @typedef {{id:string, name:string, sizeLabel:string}} Preview */
/** @typedef {{files: Preview[], multiple:boolean, pending:boolean, locked:boolean, status:string, error:string|null}} Selection */

export function initialSelection() {
  /** @type {Selection} */
  const initial = {
    files: [],
    multiple: true,
    pending: false,
    locked: false,
    status: "No files selected.",
    error: null,
  };
  return initial;
}

/** @param {readonly File[]} files @param {boolean} multiple */
function issue(files, multiple) {
  if (!multiple && files.length > 1) return "Choose just one file, or enable multiple files.";
  if (files.length > 3) return "Choose up to three files together.";
  for (const [i, file] of files.entries()) {
    const candidate = files.length === 1 ? "The new file" : `File ${i + 1} in the new selection`;
    if (!/\.(pdf|csv|txt)$/i.test(file.name))
      return `${candidate} needs a PDF, CSV or TXT extension.`;
    if (!file.size) return `${candidate} is empty. Choose a file with content.`;
  }
  return null;
}

/** @param {(state:Selection) => void} publish */
export function attachments(publish) {
  let state = initialSelection();
  let nextId = 0;
  let revision = 0;
  const timers = new Set();

  function show(note = "", error = null, pending = false) {
    const n = state.files.length;
    const count =
      n === 0 ? "No files selected." : n === 1 ? "1 file selected." : `${n} files selected.`;
    state = { ...state, pending, status: note ? `${note} ${count}` : count, error };
    publish(state);
  }

  // No File object survives this synchronous metadata preview.
  function propose(files) {
    if (state.locked || !files.length) return;
    const error = issue(files, state.multiple);
    const previews = error
      ? []
      : files.map((file) => ({
          id: String(++nextId),
          name: file.name,
          sizeLabel: file.size.toLocaleString("en") + (file.size === 1 ? " byte" : " bytes"),
        }));
    check(previews, error);
  }

  function check(previews, error) {
    const request = ++revision;
    show("Checking selection…", null, true);
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        if (request !== revision) return;
        if (error) return show("Selection unchanged.", error);
        state = { ...state, files: previews };
        show();
      },
      error ? 1800 : 450,
    );
    timers.add(timer);
  }

  return {
    propose,
    samples() {
      const files = [new File(["station,depth\nPier,1.25\n"], "Tide log.csv")];
      if (state.multiple) files.push(new File(["Clear sky at the pier.\n"], "Field notes.txt"));
      propose(files);
    },
    empty() {
      propose([new File([], "Empty notes.txt")]);
    },
    cancelled() {
      if (state.locked) return;
      revision++;
      show("Picker cancelled.");
    },
    remove(id) {
      if (state.locked || !state.files.some((item) => item.id === id)) return;
      revision++;
      state = { ...state, files: state.files.filter((item) => item.id !== id) };
      show();
    },
    clear() {
      if (state.locked) return;
      revision++;
      state = { ...state, files: [] };
      show();
    },
    multiple(enabled) {
      if (state.locked) return;
      revision++;
      state = { ...state, multiple: enabled };
      show();
    },
    lock(locked) {
      revision++;
      state = { ...state, locked };
      show(locked ? "Selection locked." : "");
    },
    dispose() {
      revision++;
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      state = initialSelection();
    },
  };
}
