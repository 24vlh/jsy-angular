import type { JsyLabelSet } from "@24vlh/jsy-angular";

/**
 * Words of the JSY controls that this application says in its own way. All others stay English.
 * For another language, pass a function that returns a signal to provideJsyLabels().
 */
export const controlWords: JsyLabelSet = {
  results: { pageSize: "Visits per page" },
  state: { noMatch: "No visit fits this search" },
  sidePanel: { back: "Back to the visits" },
};

/** The words of the application itself. */
export const words = {
  title: "Harbour visits",
  visits: "Visits",
  display: "Display",
  newVisit: "New visit",
  group: "Group",
  place: "Place",
  start: "Start",
  people: "People",
  note: "Note",
};
