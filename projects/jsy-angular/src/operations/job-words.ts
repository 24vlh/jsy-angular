import { injectLabels, type JsyJobLabels } from "../labels";

/** The words of a job in JSY Desktop, so both families say the same. */
const JOB_WORDS: JsyJobLabels = {
  waiting: "Waiting",
  running: "In progress",
  noAnswer: "No answer yet",
  stopping: "Stopping",
  done: "Done",
  stopped: "Stopped",
  partly: "Partly done",
  failed: "Failed",
  unknown: "Result unknown",
  unfinished: "Not finished",
  notReached: "Not reached",
  quiet: "No answer yet. The work goes on.",
  lost: "No connection. The work goes on without this page.",
  after: (title) => `Starts after: ${title}`,
  of: (done, total) => `${done} of ${total}`,
  left: (time) => `about ${time} left`,
  soon: "a few seconds left",
  soFar: (time) => `${time} so far`,
  took: (time) => `Took ${time}`,
  step: (number, total, title) => `Step ${number} of ${total}: ${title}`,
  retry: "Try again",
  restart: "Start again",
  continue: "Continue",
  takeBack: "Don't start",
  stop: "Stop",
  refused: "That did not work. Try again.",
  list: "Running work",
  count: (running) => `${running} running`,
};

export const injectJobWords = (own?: () => Partial<JsyJobLabels>) =>
  injectLabels("job", JOB_WORDS, own);
