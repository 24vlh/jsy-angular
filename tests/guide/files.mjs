import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const picker = (scope) => scope.locator('input[type="file"]');
const names = (scope) => scope.locator(".jsy-file-list bdi").allTextContents();
const file = (name, mimeType = "text/plain") => ({ name, mimeType, buffer: Buffer.from("Text") });

export const checks = {
  async "one picture replaces another, and removing it leads back to the field"({ example }) {
    const cover = example("cover-picker");
    await picker(cover).setInputFiles(file("cover.png", "image/png"));
    await is(() => names(cover), ["cover.png"]);
    await picker(cover).setInputFiles(file("other.png", "image/png"));
    await is(() => names(cover), ["other.png"]);
    await button(cover, "Remove other.png").click();
    await is(() => names(cover), []);
    await is(() => focused(picker(cover)), true);
  },
  async "a file that does not fit leaves the good one in its place"({ example }) {
    const cover = example("cover-picker");
    const says = (words) => is(() => cover.getByRole("status").innerText(), words);
    await picker(cover).setInputFiles(file("cover.png", "image/png"));
    await says("1 file, 4\u00a0bytes");
    await picker(cover).setInputFiles(file("notes.txt"));
    await cover.getByText("notes.txt stays out: This type does not fit").waitFor();
    await is(() => names(cover), ["cover.png"]);
    await is(() => picker(cover).evaluate((node) => node.checkValidity()), true);
    await picker(cover).setInputFiles(file("other.png", "image/png"));
    await is(() => names(cover), ["other.png"]);
    await says("1 file, 4\u00a0bytes");
  },
  async "stored files and new ones stand in one list"({ example }) {
    const papers = example("stored-papers");
    await is(() => names(papers), ["Plan of the pier.txt", "Permit 2026.pdf"]);
    await is(() => papers.getByRole("status").innerText(), "2 files, 360\u00a0kB");
    const plan = papers.getByRole("link", { name: "Plan of the pier.txt" });
    await is(() => plan.getAttribute("href"), "reading");
    await picker(papers).setInputFiles([file("a.txt"), file("b.txt"), file("c.txt")]);
    const all = ["Plan of the pier.txt", "Permit 2026.pdf", "a.txt", "b.txt", "c.txt"];
    await is(() => names(papers), all);
    // The stored ones count, so the third new file is one too many.
    await is(() => papers.locator(".jsy-file-list__error").allTextContents(), ["Only 4 files fit"]);
    await button(papers, "Remove Plan of the pier.txt").press("Enter");
    await is(() => names(papers), all.slice(1));
    await is(() => focused(button(papers, "Remove Permit 2026.pdf")), true);
    await is(() => papers.locator(".jsy-file-list__error").count(), 0);
    await button(papers, "Remove a.txt").press("Enter");
    await is(() => focused(button(papers, "Remove b.txt")), true);
  },
  async "a batch adds files and tells how many still fit"({ example }) {
    const batch = example("batch-size");
    await picker(batch).setInputFiles([file("a.txt"), file("b.txt")]);
    await batch.getByText("Room for 2 more.").waitFor();
    await picker(batch).setInputFiles([file("c.txt"), file("d.txt"), file("e.txt")]);
    await batch.getByText("Remove the files that do not fit.").waitFor();
    await batch.getByText("Only 4 files fit").first().waitFor();
    await button(batch, "Remove a.txt").click();
    await batch.getByText("The batch is full.").waitFor();
    await is(() => focused(button(batch, "Remove b.txt")), true);
  },
  async "files can be dropped, and a wrong type says why"({ page, example }) {
    const report = example("report-attachments");
    const drop = async (type, list) =>
      report.locator(".jsy-drop-area").dispatchEvent(type, {
        dataTransfer: await page.evaluateHandle((items) => {
          const transfer = new DataTransfer();
          for (const name of items) transfer.items.add(new File(["Text"], name));
          return transfer;
        }, list),
      });
    await drop("dragenter", ["log.csv"]);
    await is(() => report.locator("[data-dragging]").count(), 1);
    await drop("drop", ["log.csv", "tool.bin"]);
    await is(() => report.locator("[data-dragging]").count(), 0);
    await is(() => names(report), ["log.csv", "tool.bin"]);
    await report
      .getByRole("button", { name: "Remove tool.bin", description: "This type does not fit" })
      .waitFor();
  },
  async "a report goes only with files that fit"({ example }) {
    const report = example("report-attachments");
    const send = button(report, "Send the report");
    await send.click();
    await report.getByText("Choose at least one file.").waitFor();
    await is(() => focused(picker(report)), true);
    await button(report, "Add two samples").click();
    await button(report, "Add an empty file").click();
    await report.getByText("This file is empty").first().waitFor();
    await send.click();
    await report.getByText("Remove the files that do not fit.").waitFor();
    await button(report, "Remove Empty notes.txt").click();
    await send.click();
    await report.getByText("2 files sent.").waitFor();
    await is(() => names(report), []);
  },
};
