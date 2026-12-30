import { clipboard, copying, is } from "../runner.mjs";

export const checks = {
  "an address and a command are copied whole": copying(async ({ page, example }) => {
    await example("station-address").getByRole("button", { name: "Copy the address" }).click();
    await is(() => clipboard(page), "https://station.example/readings");
    const command = example("command-sample");
    await command.getByRole("button", { name: "Wrap lines" }).click();
    await command.getByRole("button", { name: "Copy Export the readings" }).click();
    await command.getByText("Export the readings copied").waitFor();
    await is(async () => (await clipboard(page)).split("\n").length, 2);
    await is(async () => (await clipboard(page)).endsWith("--include-missing"), true);
  }),
  "no line ends inside an option": copying(async ({ page, example }) => {
    const command = example("command-sample");
    await page.setViewportSize({ width: 420, height: 800 });
    const torn = () =>
      command.locator(".jsy-whole").evaluateAll((words) =>
        words
          .filter((word) => {
            const text = document.createRange();
            text.selectNodeContents(word);
            const lines = new Set([...text.getClientRects()].map(({ top }) => Math.round(top)));
            // Only a word that is longer than a line may break.
            return lines.size > 1 && word.offsetWidth < word.closest("pre").clientWidth * 0.8;
          })
          .map((word) => word.textContent),
      );
    await is(() => command.locator(".jsy-whole", { hasText: "--include-missing" }).count(), 1);
    await is(torn, []);
    // What a person selects by hand has the same spaces and lines as the source.
    const selected = await command.locator("pre code").evaluate((code) => {
      getSelection().selectAllChildren(code);
      const text = getSelection().toString();
      getSelection().removeAllRanges();
      return text;
    });
    await command.getByRole("button", { name: "Copy Export the readings" }).click();
    await is(() => clipboard(page), selected);
  }),
  "the arrow keys change the file": copying(async ({ page, example }) => {
    const files = example("sample-pair");
    await files.getByRole("tab", { name: "reading.json" }).focus();
    await page.keyboard.press("ArrowRight");
    await files.getByRole("tab", { name: "reading.ts", selected: true }).waitFor();
    await files.locator(".jsy-code__comment", { hasText: "The unit is part" }).waitFor();
    await files.getByRole("button", { name: "Copy reading.ts" }).click();
    await is(async () => (await clipboard(page)).endsWith("}\n"), true);
  }),
  async "without a clipboard the text is selected"({ page, example }) {
    const settings = example("manual-copy");
    const copy = settings.getByRole("button", { name: "Copy export.ini" });
    await copy.click();
    await settings.getByText("Selected. Press Ctrl+C to copy.").waitFor();
    await is(
      () => page.evaluate(() => getSelection().toString()),
      "[export]\ntitle = North pier\n\n[columns]\ninclude = station,time,temperature\n",
    );
    await is(() => copy.evaluate((node) => node === document.activeElement), true);
  },
};
