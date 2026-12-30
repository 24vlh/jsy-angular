import { captionsOn, playsAfter, stoppedAt, toggle } from "../films.mjs";
import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "a time in the transcript moves the film, its caption and the marked line"({
    page,
    example,
  }) {
    const lesson = example("basin-lesson");
    await captionsOn(lesson.locator("video"));
    for (const second of [3, 9]) {
      const time = button(lesson, `Go to 0:0${second}`);
      await time.press("Enter");
      await is(() => stoppedAt(lesson, second), true);
      await is(() => focused(time), true);
      // The marked line is the one whose time was pressed.
      const marked = lesson.locator('li[aria-current="true"]');
      await is(() => marked.filter({ has: button(page, `Go to 0:0${second}`) }).count(), 1);
      const line = await marked.locator("span").innerText();
      await is(
        () =>
          lesson
            .locator("video")
            .evaluate((video) => Array.from(video.textTracks[0].activeCues, (cue) => cue.text)),
        [line],
      );
    }
    await toggle(lesson.locator("video"));
    await is(() => playsAfter(lesson, 9), true);
    await lesson.getByText("Playing", { exact: true }).waitFor();
  },
  async "a press on the picture loads the film and plays it from the chosen second"({ example }) {
    const gate = example("preview-gate");
    await is(() => gate.locator("video").count(), 0);
    await gate.getByRole("button", { name: /^Play Uneven peaks/ }).press("Enter");
    await is(() => playsAfter(gate, 4), true);
    await is(() => focused(gate.locator("video")), true);
    // The caption file is damaged on purpose. The words stay in the transcript.
    await captionsOn(gate.locator("video"));
    await gate.getByText("This film has no captions.").waitFor();
    await is(() => gate.getByRole("listitem").count(), 5);
    await button(gate, "Close the preview").press("Enter");
    await is(() => focused(gate.getByRole("button", { name: /^Play Uneven peaks/ })), true);
    await is(() => gate.locator("video").count(), 0);
  },
  async "a title on the picture moves below the film when it starts"({ example }) {
    const evening = example("evening-crest");
    const title = evening.locator(".jsy-scene").getByRole("heading", { name: /^2 crests/ });
    await title.waitFor();
    await is(() => evening.locator("video").count(), 0);
    await button(evening, "Play 2 crests in one evening, 12 seconds").press("Enter");
    await is(() => playsAfter(evening, 0), true);
    await is(() => focused(evening.locator("video")), true);
    await is(() => title.count(), 0);
    await is(() => evening.getByRole("heading", { name: /^2 crests/ }).count(), 1);
  },
  async "a film comes back to the same picture after an interruption"({ example }) {
    const studio = example("tide-studio");
    await button(studio, "Go to 0:07").click();
    await is(() => stoppedAt(studio, 7), true);
    await button(studio, "Interrupt stream").press("Enter");
    await studio.getByRole("alert").getByText("This film could not be played.").waitFor();
    await studio.getByText(/return to 7\.0 seconds/).waitFor();
    const retry = button(studio, "Try again");
    await is(() => focused(retry), true);
    await retry.press("Enter");
    await is(() => stoppedAt(studio, 7), true);
    await is(() => focused(studio.locator("video")), true);
    await button(studio, "Play from here").click();
    await is(() => playsAfter(studio, 7), true);
    await studio.getByRole("combobox").selectOption("quay");
    await is(() => stoppedAt(studio, 0), true);
    await studio.getByRole("heading", { name: "Uneven peaks" }).waitFor();
    await is(() => studio.getByRole("listitem").count(), 5);
  },
  async "a second film stops the first"({ example }) {
    const lesson = example("basin-lesson");
    const studio = example("tide-studio");
    await toggle(lesson.locator("video"));
    await is(() => playsAfter(lesson, 0), true);
    await button(studio, "Play from here").click();
    await is(() => playsAfter(studio, 0), true);
    await is(() => lesson.locator("video").evaluate((video) => video.paused), true);
    await lesson.getByText("Paused", { exact: true }).waitFor();
    await toggle(lesson.locator("video"));
    await is(() => studio.locator("video").evaluate((video) => video.paused), true);
  },
};

export const phone = {
  async "a finger starts a film and moves it"({ example }) {
    const gate = example("preview-gate");
    await gate.getByRole("button", { name: /^Play Uneven peaks/ }).tap();
    await is(() => playsAfter(gate, 4), true);
    await button(gate, "Go to 0:11").tap();
    await is(() => playsAfter(gate, 11), true);
    await button(gate, "Close the preview").tap();
    await is(() => gate.locator("video").count(), 0);
  },
};
