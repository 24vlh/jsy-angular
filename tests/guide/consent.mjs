import { is } from "../runner.mjs";

export const checks = {
  async "a film loads only after its permission"({ page, example }) {
    const film = example("quay-film");
    const asked = [];
    page.on("request", (request) => asked.push(request.url()));
    await film.getByText("This film waits for your permission").waitFor();
    if ((await film.locator("video").count()) || asked.some((url) => url.endsWith(".webm")))
      throw new Error("The film loaded too early");
    await film.getByRole("button", { name: "Allow: Films" }).click();
    await film.locator("video").waitFor();
  },
  async "an answer can be changed later"({ page, example }) {
    const journal = example("harbour-journal");
    const question = page.getByRole("region", { name: "May we count visits and load films?" });
    await question.getByRole("button", { name: "Accept all" }).click();
    await journal.getByText("You are visitor 214 today.").waitFor();
    await question.waitFor({ state: "hidden" });
    // The film above is allowed as well. Once it arrives it moves what stands below it.
    const film = example("quay-film").locator("video");
    await is(() => film.evaluate((video) => video.readyState >= 1), true);
    await journal.getByRole("button", { name: "Privacy choices" }).click();
    await question.getByRole("switch", { name: "Counting visits" }).uncheck({ force: true });
    await question.getByRole("button", { name: "Save my choice" }).click();
    await journal.getByText("This visit is not counted.").waitFor();
    await journal.getByText("Allowed: 1 of 2").waitFor();
  },
};

export const phone = {
  async "both answers fit beside the page"({ page }) {
    const question = page.getByRole("region", { name: "May we count visits and load films?" });
    await question.getByRole("button", { name: "Refuse all" }).tap();
    await question.waitFor({ state: "hidden" });
  },
};
