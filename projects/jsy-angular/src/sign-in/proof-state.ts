/**
 * With what somebody can prove that it is them, as the server names it. Where it names a password
 * and a code, both are needed. A passkey stands for both.
 */
export interface JsyProofWays {
  readonly password?: boolean;
  /** The number of digits, or true for six. */
  readonly code?: boolean | number;
  readonly passkey?: boolean;
}

export interface JsyProofAnswer {
  readonly password?: string;
  readonly code?: string;
}

export interface OpenWays {
  readonly password: boolean;
  /** The number of digits. 0 when no code is needed. */
  readonly code: number;
  readonly passkey: boolean;
}

/** What this page can ask for. Null when nothing is left. */
export function openWays(ways: JsyProofWays, passkeys: boolean): OpenWays | null {
  const open = {
    password: !!ways.password,
    code: ways.code === true ? 6 : ways.code || 0,
    passkey: !!ways.passkey && passkeys,
  };
  return open.password || open.code || open.passkey ? open : null;
}

/** What the server receives. A field that nobody was asked for is left out. */
export function proofAnswer(ways: OpenWays, password: string, code: string): JsyProofAnswer {
  return { ...(ways.password && { password }), ...(ways.code && { code }) };
}

/** The first field that is still open. */
export function missingField(ways: OpenWays, password: string, code: string) {
  if (ways.password && !password) return "password";
  return code.length < ways.code ? "code" : null;
}
