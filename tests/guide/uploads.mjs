import { is } from "../runner.mjs";

export const checks = {
  async "a picture arrives and another file is refused"({ example }) {
    const upload = example("picture-upload");
    const file = (name, mimeType) => ({ name, mimeType, buffer: Buffer.from("harbour") });
    await upload
      .locator("input[type=file]")
      .setInputFiles([file("pier.png", "image/png"), file("notes.txt", "text/plain")]);
    await upload.getByText("This type does not fit").waitFor();
    await upload.getByText("1 of 2 uploaded").waitFor();
  },
  async "a broken connection is no end"({ example }) {
    const library = example("library-upload");
    const row = library.getByRole("listitem").filter({ hasText: "north-basin.csv" });
    await library.getByLabel("Connection").selectOption("breaks");
    await library.getByRole("button", { name: "Add four samples" }).click();
    await library.getByText("This file is empty").waitFor();
    await row.getByText("The connection broke at 41%").waitFor();
    await library.getByText("0 of 4 uploaded").waitFor();
    await library.getByRole("button", { name: "Try failed files again" }).click();
    await is(() => library.evaluate((part) => part.contains(document.activeElement)), true);
    await library.getByText("3 of 4 uploaded").waitFor();
    // Nothing travels any more, so no bar says that everything is there.
    await is(() => library.getByRole("progressbar", { name: "All files" }).count(), 0);
    await library.getByText("1 file needs you").waitFor();
  },
};
