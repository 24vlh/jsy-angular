const BACKSLASH = String.fromCharCode(92);

/** JSON for a script element. Text from a database must not end the element. */
export const safeJson = (data: unknown) =>
  JSON.stringify(data).replace(
    /[<>&]/g,
    (sign) => `${BACKSLASH}u${sign.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
