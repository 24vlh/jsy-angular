import { is } from "../runner.mjs";
export const checks = {
  async "focus goes on at the first new word"({ page, example }) {
    const words = example("word-list");
    await words.getByRole("button", { name: "Show more" }).focus();
    await page.keyboard.press("Enter");
    await words.getByText("6 of 8").waitFor();
    await is(async () => page.evaluate(() => document.activeElement.textContent.trim()), "Datum");
    await words.getByRole("button", { name: "Show more" }).click();
    await words.getByText("8 of 8").waitFor();
    await is(async () => words.getByRole("button").count(), 0);
  },
  async "a server that does not answer can be asked again"({ example }) {
    const log = example("harbour-log");
    await log.getByRole("checkbox", { name: "The server does not answer" }).check();
    await log.getByRole("button", { name: "Show two earlier days" }).click();
    await log.getByText("The days above are complete.").first().waitFor();
    await log.getByRole("checkbox", { name: "The server does not answer" }).uncheck();
    await log.getByRole("button", { name: "Try again" }).click();
    await log.getByText("4 of 6 days").waitFor();
  },
};
