const shown = (part) => part.locator('.jsy-preview[data-jsy-state="shown"]').waitFor();

export const checks = {
  async "a film starts under the pointer and stops with Escape"({ page, example }) {
    const card = example("film-card");
    if (await card.locator("video[src]").count()) throw new Error("The film loaded too early");
    await card.getByRole("article").hover();
    await shown(card);
    await card.getByRole("link").focus();
    await page.keyboard.press("Escape");
    await card.locator(".jsy-preview:not([data-jsy-state])").waitFor();
  },
};

export const phone = {
  async "a press on the button shows the film"({ example }) {
    const card = example("film-card");
    await card.getByRole("button", { name: "Preview of First light" }).tap();
    await shown(card);
  },
  async "one preview ends the one before"({ page, example }) {
    const films = example("station-films");
    await films.getByRole("button", { name: "Preview of First light" }).tap();
    await films.locator('[aria-pressed="true"]').waitFor();
    await films.getByRole("button", { name: "Second picture of Two cranes, one wind" }).tap();
    await page.waitForFunction(() => {
      const pressed = document.querySelectorAll('station-films [aria-pressed="true"]');
      return pressed.length === 1 && pressed[0].ariaLabel.startsWith("Second picture");
    });
  },
};
