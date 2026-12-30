/**
 * The words of the application for a failure, from new Error("The list is full.").
 * What a browser or a library throws is not written for people, so it gives null.
 */
export function reasonOf(error: unknown) {
  return error instanceof Error && error.name === "Error" && error.message ? error.message : null;
}
