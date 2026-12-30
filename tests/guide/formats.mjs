import assert from "node:assert/strict";
import { is, plain } from "../runner.mjs";

// Before AM and PM some browsers write a narrow space.
const values = (place) => async () =>
  (await place.locator("dd").allTextContents()).map((text) => text.replaceAll("\u202f", " "));

export const checks = {
  async "every value reads as people say it"({ example }) {
    const facts = example("station-health");
    const said = values(facts);
    await is(
      async () => (await said()).slice(1),
      ["3\u00a0copies", "42.1\u00a0GB", "3\u00a0days 4\u00a0hours", "unknown"],
    );
    // A minute ago is yesterday only in the first minute of a day.
    assert.match(plain((await said())[0]), /^(today|yesterday) at \d{1,2}:\d{2} [AP]M$/);
  },
  async "one zone and one unit reach everything inside"({ example }) {
    const place = example("two-places");
    const said = async () => plain(await values(place)());
    await is(said, ["Dec 24, 2026, 8:40 PM", "8°C"]);
    await place.getByText("Auckland").click();
    await is(said, ["Dec 25, 2026, 7:40 AM", "8°C"]);
    await place.getByText("°F", { exact: true }).click();
    await is(said, ["Dec 25, 2026, 7:40 AM", "47°F"]);
  },
};
