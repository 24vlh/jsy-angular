import {
  creationAnswer,
  creationOptions,
  failureOf,
  type JsyPasskeyFailure,
  requestOptions,
  signInAnswer,
} from "./passkey-state";

/** Why there is no passkey. "cancelled" also covers a time that ran out. */
export class JsyPasskeyError extends Error {
  constructor(
    readonly reason: JsyPasskeyFailure,
    options?: ErrorOptions,
  ) {
    super(`No passkey: ${reason}`, options);
    this.name = "JsyPasskeyError";
  }
}

export interface JsyPasskeySupport {
  /** This page can ask for a passkey. It needs HTTPS. */
  readonly available: boolean;
  /** This device can make one with a finger, a face or its screen lock. */
  readonly device: boolean;
  /** The browser can offer passkeys inside the field for the address. */
  readonly autofill: boolean;
}

const NONE: JsyPasskeySupport = { available: false, device: false, autofill: false };

export const passkeysPossible = () => typeof PublicKeyCredential === "function";

export async function passkeySupport(): Promise<JsyPasskeySupport> {
  if (!passkeysPossible()) return NONE;
  const ask = async (question: (() => Promise<boolean>) | undefined) => {
    try {
      return (await question?.call(PublicKeyCredential)) ?? false;
    } catch {
      return false;
    }
  };
  const [device, autofill] = await Promise.all([
    ask(PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable),
    ask(PublicKeyCredential.isConditionalMediationAvailable),
  ]);
  return { available: true, device, autofill };
}

// A browser answers one question at a time. An offer inside a field gives way to a button.
let offer: AbortController | null = null;

async function ask(
  run: (signal: AbortSignal) => Promise<Credential | null>,
  { signal, autofill }: { signal?: AbortSignal; autofill?: boolean },
) {
  if (!passkeysPossible()) throw new JsyPasskeyError("unsupported");
  offer?.abort();
  const own = new AbortController();
  offer = autofill ? own : null;
  try {
    const credential = await run(signal ? AbortSignal.any([signal, own.signal]) : own.signal);
    if (!credential) throw new JsyPasskeyError("cancelled");
    return credential as PublicKeyCredential;
  } catch (error) {
    if (error instanceof JsyPasskeyError) throw error;
    throw new JsyPasskeyError(failureOf(error), { cause: error });
  } finally {
    if (offer === own) offer = null;
  }
}

export interface JsyPasskeyRequest {
  readonly signal?: AbortSignal;
  /**
   * Offer passkeys inside the field with autocomplete="username webauthn" instead of a window.
   * The promise then waits until someone picks one.
   */
  readonly autofill?: boolean;
}

/**
 * Ask the device to sign in, with the options that the server sent for this one attempt.
 * The result proves nothing here. Send it to the server, which checks it and starts the session.
 */
export async function signInWithPasskey(
  options: PublicKeyCredentialRequestOptionsJSON,
  { signal, autofill }: JsyPasskeyRequest = {},
): Promise<AuthenticationResponseJSON> {
  const credential = await ask(
    (stop) =>
      navigator.credentials.get({
        publicKey: requestOptions(options),
        signal: stop,
        mediation: autofill ? "conditional" : undefined,
      }),
    { signal, autofill },
  );
  return signInAnswer(credential);
}

/** Ask the device for a new passkey. The server checks the result and keeps the public key. */
export async function createPasskey(
  options: PublicKeyCredentialCreationOptionsJSON,
  { signal }: Pick<JsyPasskeyRequest, "signal"> = {},
): Promise<RegistrationResponseJSON> {
  const credential = await ask(
    (stop) => navigator.credentials.create({ publicKey: creationOptions(options), signal: stop }),
    { signal },
  );
  return creationAnswer(credential);
}
