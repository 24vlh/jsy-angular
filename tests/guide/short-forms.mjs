export const checks = {
  async "a letter asks for a whole address and then for the mail"({ page, example }) {
    const letter = example("harbour-letter");
    const field = letter.getByLabel("Email address");
    await letter.getByRole("button", { name: "Subscribe" }).click();
    await letter.locator("[aria-invalid=true]").waitFor();
    await field.fill(["ines", "example.invalid"].join("@"));
    await page.keyboard.press("Enter");
    await letter.getByRole("heading", { name: "Check your mail" }).waitFor();
    await page.waitForFunction(() => document.activeElement?.matches(".jsy-short-form__answer"));
  },
  async "a wrong code and a lost request keep the entries"({ page, example }) {
    const invitation = example("watch-invitation");
    const code = invitation.getByLabel("Invitation code");
    await invitation.getByLabel("Your name").fill("Ines");
    await code.fill("LAMP");
    await page.keyboard.press("Enter");
    await invitation.getByText("Nobody knows this code.").first().waitFor();
    await code.fill("TIDE");
    await page.keyboard.press("Enter");
    await invitation.getByText("the server did not answer").first().waitFor();
    await page.keyboard.press("Enter");
    await invitation.getByRole("heading", { name: "Welcome, Ines" }).waitFor();
  },
};
