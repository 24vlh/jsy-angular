declare global {
  var recordsRead: number;
}
globalThis.recordsRead = 0;

/** Counts how often the library reads a record, for the checks that count the work. */
export const read = <Value>(value: Value) => {
  globalThis.recordsRead += 1;
  return value;
};
