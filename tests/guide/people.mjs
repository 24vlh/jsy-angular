import { is } from "../runner.mjs";

export const checks = {
  async "initials stand in for a picture and the stack counts the rest"({ example }) {
    await is(
      async () =>
        (await example("harbour-lead").locator(".jsy-avatar").textContent()).trim().length,
      2,
    );
    const stack = example("round-team").getByRole("list", { name: "Six people on this round" });
    await is(() => stack.getByRole("listitem").count(), 5);
    await stack.getByText("+2").waitFor();
  },
};
