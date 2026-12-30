import { is } from "../runner.mjs";

export const checks = {
  async "the first control counts to five and back"({ example }) {
    const copies = example("print-copies");
    const add = copies.getByRole("button", { name: "Add copy" });
    for (let press = 0; press < 4; press += 1) await add.click();
    await is(() => copies.getByRole("status").textContent(), "5 of 5");
    await is(() => add.isDisabled(), true);
    await copies.getByRole("button", { name: "Reset" }).click();
    await is(() => copies.getByRole("status").textContent(), "1 of 5");
  },
};
