import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "an empty name is refused at its field"({ example }) {
    const folder = example("folder-name");
    const name = folder.getByRole("textbox", { name: "Folder name" });
    await button(folder, "Create folder").click();
    await is(() => focused(name), true);
    await is(() => name.getAttribute("aria-invalid"), "true");
    await folder
      .getByRole("textbox", { name: "Folder name", description: /Enter a folder name/ })
      .waitFor();
    await name.fill("Notes");
    await name.press("Enter");
    await folder.getByText("Created Notes").waitFor();
    await is(() => name.getAttribute("aria-invalid"), null);
  },
  async "a caption counts its characters and may pass the limit"({ example }) {
    const caption = example("caption-limit");
    const text = caption.getByRole("textbox", { name: "Image caption" });
    await text.fill("Blue");
    await caption.getByText("4 of 80").first().waitFor();
    await text.fill("Blue ".repeat(17));
    await caption.getByText("85 of 80").first().waitFor();
  },
  async "a password can be read before it is sent"({ example }) {
    const account = example("account-password");
    const field = account.locator("input");
    const show = button(account, "Show password");
    await field.fill("salt marsh");
    await show.press("Enter");
    await is(() => field.getAttribute("type"), "text");
    await is(() => show.getAttribute("aria-pressed"), "true");
    await is(() => field.inputValue(), "salt marsh");
    await show.click();
    await is(() => field.getAttribute("type"), "password");
  },
  async "the answer for an older code does not count"({ page, example }) {
    const report = example("report-fields");
    const code = report.getByRole("textbox", { name: "Report code" });
    const status = report.getByRole("form", { name: "Code check" }).getByRole("status");
    await code.fill("BAY-01");
    await code.press("Enter");
    await is(() => status.textContent(), "Checking…");
    await code.fill("BAY-02");
    await is(() => status.textContent(), "");
    await code.press("Enter");
    await is(() => status.textContent(), "Code available.");
    await page.waitForTimeout(1900);
    await is(() => status.textContent(), "Code available.");
    // A late refusal shows at its field and leaves the focus where it is.
    const title = report.getByRole("textbox", { name: "Report title" });
    await code.fill("bay-01");
    await code.press("Enter");
    await title.focus();
    await report.getByText("This code is already in use.").waitFor();
    await is(() => focused(title), true);
    await button(report, "Clear code").click();
    await is(() => code.inputValue(), "");
    await is(() => code.getAttribute("aria-invalid"), null);
  },
  async "a booking names its problems and goes through without them"({ page, example }) {
    const booking = example("booking-form");
    const name = booking.getByRole("textbox", { name: "Name" });
    const seats = booking.getByRole("spinbutton", { name: "Seats" });
    await button(booking, "Book").click();
    await is(() => focused(name), true);
    await is(() => name.getAttribute("aria-invalid"), "true");
    await booking.getByText("Choose a day and a time.").waitFor();
    await name.fill("Ana");
    await seats.fill("9");
    await seats.blur();
    await booking.getByText("Use 8 or less.").waitFor();
    await booking.getByRole("button", { name: "Less: Seats" }).click();
    await is(() => seats.inputValue(), "8");
    await booking.getByLabel("Date", { exact: true }).fill("2027-05-01");
    await booking.getByLabel("Time", { exact: true }).fill("09:00");
    await booking.getByRole("combobox", { name: "Station" }).click();
    await page.keyboard.type("quay");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await is(() => booking.getByRole("combobox", { name: "Station" }).inputValue(), "South quay");
    await button(booking, "Book").click();
    await booking.getByText("Ana · 8 seats").waitFor();
  },
};
