/** Binary values travel as base64url in JSON. The browser wants and gives bytes. */
export function fromBase64Url(text: string) {
  const plain = text.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(plain), (letter) => letter.charCodeAt(0));
}

export function toBase64Url(value: ArrayBuffer | ArrayBufferView) {
  const bytes = ArrayBuffer.isView(value)
    ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    : new Uint8Array(value);
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

const described = (list: readonly PublicKeyCredentialDescriptorJSON[] | undefined) =>
  list?.map((item) => ({
    ...item,
    type: "public-key" as const,
    id: fromBase64Url(item.id),
    transports: item.transports as AuthenticatorTransport[] | undefined,
  }));

/**
 * The options of the server in the form that navigator.credentials.get() takes.
 * Extensions pass as they are, so one that carries bytes needs its own conversion.
 */
export function requestOptions(
  options: PublicKeyCredentialRequestOptionsJSON,
): PublicKeyCredentialRequestOptions {
  const { challenge, allowCredentials, ...rest } = options;
  return {
    ...rest,
    extensions: rest.extensions as AuthenticationExtensionsClientInputs | undefined,
    userVerification: rest.userVerification as UserVerificationRequirement | undefined,
    challenge: fromBase64Url(challenge),
    allowCredentials: described(allowCredentials),
  };
}

/** The same for navigator.credentials.create(). */
export function creationOptions(
  options: PublicKeyCredentialCreationOptionsJSON,
): PublicKeyCredentialCreationOptions {
  const { challenge, user, excludeCredentials, ...rest } = options;
  return {
    ...rest,
    extensions: rest.extensions as AuthenticationExtensionsClientInputs | undefined,
    attestation: rest.attestation as AttestationConveyancePreference | undefined,
    challenge: fromBase64Url(challenge),
    user: { ...user, id: fromBase64Url(user.id) },
    pubKeyCredParams: rest.pubKeyCredParams.map((item) => ({ ...item, type: "public-key" })),
    excludeCredentials: described(excludeCredentials),
  };
}

const outcome = (credential: PublicKeyCredential) => ({
  id: credential.id,
  rawId: toBase64Url(credential.rawId),
  type: credential.type,
  authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
  clientExtensionResults:
    credential.getClientExtensionResults() as AuthenticationExtensionsClientOutputsJSON,
});

/** What the server checks when someone signs in. */
export function signInAnswer(credential: PublicKeyCredential): AuthenticationResponseJSON {
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    ...outcome(credential),
    response: {
      authenticatorData: toBase64Url(response.authenticatorData),
      clientDataJSON: toBase64Url(response.clientDataJSON),
      signature: toBase64Url(response.signature),
      userHandle: response.userHandle ? toBase64Url(response.userHandle) : undefined,
    },
  };
}

/** What the server checks and keeps when someone creates a passkey. */
export function creationAnswer(credential: PublicKeyCredential): RegistrationResponseJSON {
  const response = credential.response as AuthenticatorAttestationResponse;
  const key = response.getPublicKey();
  return {
    ...outcome(credential),
    response: {
      attestationObject: toBase64Url(response.attestationObject),
      clientDataJSON: toBase64Url(response.clientDataJSON),
      authenticatorData: toBase64Url(response.getAuthenticatorData()),
      publicKey: key ? toBase64Url(key) : undefined,
      publicKeyAlgorithm: response.getPublicKeyAlgorithm(),
      transports: response.getTransports(),
    },
  };
}

export type JsyPasskeyFailure = "cancelled" | "unsupported" | "exists" | "failed";

/** Browsers give the same reason for a refusal and for a time that ran out. Neither is an error. */
export function failureOf(error: unknown): JsyPasskeyFailure {
  switch ((error as { name?: unknown } | null)?.name) {
    case "NotAllowedError":
    case "AbortError":
      return "cancelled";
    case "InvalidStateError":
      return "exists";
    case "NotSupportedError":
      return "unsupported";
    default:
      return "failed";
  }
}
