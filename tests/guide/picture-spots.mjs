import assert from "node:assert/strict";
import { is } from "../runner.mjs";

const number = (scope, name) => scope.getByRole("button", { name, exact: true });
/** The numbers on the picture that cover each other, and those that leave it. */
const wrong = (scope) =>
  scope.locator("[jsySpots]").evaluate((picture) => {
    const frame = picture.getBoundingClientRect();
    const boxes = [...picture.querySelectorAll(".jsy-spot--number")].map((node) => ({
      name: node.textContent.trim(),
      box: node.getBoundingClientRect(),
    }));
    const found = [];
    for (const [index, { name, box }] of boxes.entries()) {
      if (box.left < frame.left - 1 || box.right > frame.right + 1) found.push(`${name} outside`);
      for (const other of boxes.slice(index + 1))
        if (
          Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left) > 2 &&
          Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top) > 2
        )
          found.push(`${name} covers ${other.name}`);
    }
    return found;
  });

export const checks = {
  async "every number stands free, also after the picture gets another size"({ page, example }) {
    const notes = example("station-notes");
    const size = page.viewportSize();
    for (const width of [size.width, 700, 360]) {
      await page.setViewportSize({ width, height: size.height });
      await is(() => wrong(notes), []);
      await is(() => wrong(example("station-steps")), []);
    }
    await page.setViewportSize(size);
    // The place itself stays. Only the second of the two moves.
    const shift = (name) =>
      number(notes, name).evaluate((node) => node.style.getPropertyValue("--jsy-spot-shift"));
    await is(() => shift("Note 3"), "");
    await is(() => shift("Note 4"), "1");
  },
  async "a number opens its note, marks its area and is hollow when it is settled"({
    page,
    example,
  }) {
    const notes = example("station-notes");
    await number(notes, "Note 4").press("Enter");
    const card = notes.getByRole("dialog", { name: "Note 4" });
    await card.getByText("Say what Discard gives back.").waitFor();
    const area = await notes.locator(".jsy-spot--area").boundingBox();
    const picture = await notes.locator("[jsySpots]").boundingBox();
    assert.ok(Math.abs((area.x - picture.x) / picture.width - 0.2625) < 0.01);
    assert.ok(Math.abs(area.width / picture.width - 0.345) < 0.01);
    // The panel leaves free what it speaks about.
    await is(async () => {
      const [mine, marked] = [
        await card.boundingBox(),
        await notes.locator(".jsy-spot--area").boundingBox(),
      ];
      return (
        mine.x + mine.width <= marked.x + 1 ||
        marked.x + marked.width <= mine.x + 1 ||
        mine.y + mine.height <= marked.y + 1 ||
        marked.y + marked.height <= mine.y + 1
      );
    }, true);
    await number(card, "Settled").click();
    // The open panel follows its record.
    await number(card, "Open again").waitFor();
    await notes.getByText("3 of 5 notes are open.").waitFor();
    await is(
      () => number(notes, "Note 4, settled").evaluate((node) => node.dataset.jsyTone),
      "positive",
    );
    await page.keyboard.press("Escape");
    await is(() => notes.locator(".jsy-spot--area").count(), 0);
    await is(
      () => number(notes, "Note 4, settled").evaluate((node) => node === document.activeElement),
      true,
    );
  },
};
