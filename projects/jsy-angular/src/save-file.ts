/** A file that the browser saves. */
export interface JsyFile {
  /** With its ending. The browser replaces signs that a file name may not have. */
  readonly name: string;
  readonly content: string | Blob;
  /** The type of a text. A Blob has its own. */
  readonly type?: string;
}

/**
 * Hand a file to the browser, which saves it or asks where. Nobody learns whether it was saved, so
 * say where to look and not that it is done. Call it from a press of a button.
 */
export function saveFile({ name, content, type = "text/plain;charset=utf-8" }: JsyFile) {
  const file = typeof content === "string" ? new Blob([content], { type }) : content;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Some browsers read the file only a moment after the press.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
