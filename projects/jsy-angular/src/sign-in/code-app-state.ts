/** Four signs at a time can be read and typed. The app does not mind the spaces. */
export function keyGroups(key: string): readonly string[] {
  return key.replace(/\s+/g, "").match(/.{1,4}/g) ?? [];
}

/** Only a link for an app for codes. Anything else would lead the person away from here. */
export function appLink(link: string | null): string | null {
  return link && /^otpauth:\/\//i.test(link) ? link : null;
}
