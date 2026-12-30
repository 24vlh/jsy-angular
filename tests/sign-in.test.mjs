import assert from "node:assert/strict";
import test from "node:test";
import { reasonOf } from "../projects/jsy-angular/src/reason.ts";
import { appLink, keyGroups } from "../projects/jsy-angular/src/sign-in/code-app-state.ts";
import { codeDigits } from "../projects/jsy-angular/src/sign-in/code-state.ts";
import {
  creationOptions,
  failureOf,
  fromBase64Url,
  requestOptions,
  signInAnswer,
  toBase64Url,
} from "../projects/jsy-angular/src/sign-in/passkey-state.ts";
import {
  commonPassword,
  containsWord,
  openRules,
  suggestPassword,
} from "../projects/jsy-angular/src/sign-in/password-state.ts";
import {
  missingField,
  openWays,
  proofAnswer,
} from "../projects/jsy-angular/src/sign-in/proof-state.ts";

test("a key for an app stands in groups of four, however it arrives", () => {
  assert.deepEqual(keyGroups("ANCHORABCD"), ["ANCH", "ORAB", "CD"]);
  assert.deepEqual(keyGroups(" anc hora bcd "), ["anch", "orab", "cd"]);
  assert.deepEqual(keyGroups(""), []);
});

test("only a link for an app with codes leads out of the page", () => {
  assert.equal(appLink("otpauth://totp/Harbour?secret=ANCH"), "otpauth://totp/Harbour?secret=ANCH");
  for (const link of ["javascript:alert(1)", "https://harbour.example", "", null])
    assert.equal(appLink(link), null, String(link));
});

test("a proof asks for what the server names and this page can do", () => {
  assert.deepEqual(openWays({ password: true, code: true, passkey: true }, false), {
    password: true,
    code: 6,
    passkey: false,
  });
  assert.equal(openWays({ code: 8 }, true)?.code, 8);
  assert.equal(openWays({ passkey: true }, false), null);
  assert.equal(openWays({}, true), null);
});

test("a proof leads to the first field that is still open", () => {
  const both = openWays({ password: true, code: true }, true);
  assert.equal(missingField(both, "", "246810"), "password");
  assert.equal(missingField(both, "anchor", "2468"), "code");
  assert.equal(missingField(both, "anchor", "246810"), null);
  assert.equal(missingField(openWays({ code: 4 }, true), "", "2468"), null);
});

test("the server receives only what somebody was asked for", () => {
  const answer = (ways) => proofAnswer(openWays(ways, true), "anchor", "246810");
  assert.deepEqual(answer({ password: true, code: true }), { password: "anchor", code: "246810" });
  assert.deepEqual(answer({ password: true }), { password: "anchor" });
  assert.deepEqual(answer({ code: true, passkey: true }), { code: "246810" });
});

test("a code from a message loses what stands around its digits", () => {
  assert.equal(codeDigits("246 810", 6), "246810");
  assert.equal(codeDigits("Your code:\n2 4-6 8 1 0.", 6), "246810");
  assert.equal(codeDigits("2468101", 6), "246810");
  assert.equal(codeDigits("abc", 6), "");
  assert.equal(codeDigits("٢٤٦ ٨١٠", 6), "246810");
  assert.equal(codeDigits("２４６８１０", 6), "246810");
  assert.equal(codeDigits("०९", 6), "09");
});

test("a common password stays common in disguise", () => {
  for (const easy of [
    "Password123456",
    "qwertz12345678",
    "aaaaaaaaaaaa",
    "abcabcabcabc",
    "letmein1234567890",
  ])
    assert.equal(commonPassword(easy), true, easy);
  for (const good of ["badminton on sundays", "low tide at the pier", "kind-otter-73-lantern"])
    assert.equal(commonPassword(good), false, good);
});

test("a name is found in any case and in parts", () => {
  assert.equal(containsWord("IlovemyINESboat", ["Ines Roy"]), true);
  assert.equal(containsWord("a quiet harbour", ["Ines Roy"]), false);
  assert.equal(containsWord("anything", ["", "Al"]), false);
});

test("an empty field has every rule open", () => {
  const rules = [
    { label: "long", met: (text) => text.length > 3 },
    { label: "no x", met: (text) => !text.includes("x") },
  ];
  assert.equal(openRules("", rules).length, 2);
  assert.deepEqual(
    openRules("xx", rules).map((rule) => rule.label),
    ["long", "no x"],
  );
  assert.deepEqual(openRules("fine", rules), []);
});

test("bytes survive the way through JSON", () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);
  const text = toBase64Url(bytes);
  assert.match(text, /^[\w-]+$/);
  assert.deepEqual(fromBase64Url(text), bytes);
  assert.equal(toBase64Url(bytes.subarray(1, 3)), "AQI");
  assert.equal(toBase64Url(new ArrayBuffer(0)), "");
});

test("options of the server become options of the browser", () => {
  const request = requestOptions({
    challenge: "AQI",
    rpId: "example.org",
    allowCredentials: [{ id: "AQI", type: "public-key", transports: ["internal"] }],
  });
  assert.deepEqual(request.challenge, Uint8Array.of(1, 2));
  assert.deepEqual(request.allowCredentials[0].id, Uint8Array.of(1, 2));
  assert.equal(request.rpId, "example.org");
  assert.equal(requestOptions({ challenge: "AQI" }).allowCredentials, undefined);
  const creation = creationOptions({
    challenge: "AQI",
    rp: { name: "Harbour" },
    user: { id: "Aw", name: "ines", displayName: "Ines" },
    pubKeyCredParams: [{ alg: -7, type: "public-key" }],
  });
  assert.deepEqual(creation.user.id, Uint8Array.of(3));
  assert.equal(creation.pubKeyCredParams[0].alg, -7);
});

test("the answer of the device can be sent as JSON", () => {
  const bytes = Uint8Array.of(1, 2).buffer;
  const answer = signInAnswer({
    id: "AQI",
    rawId: bytes,
    type: "public-key",
    authenticatorAttachment: null,
    getClientExtensionResults: () => ({}),
    response: {
      authenticatorData: bytes,
      clientDataJSON: bytes,
      signature: bytes,
      userHandle: null,
    },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(answer)), {
    id: "AQI",
    rawId: "AQI",
    type: "public-key",
    clientExtensionResults: {},
    response: { authenticatorData: "AQI", clientDataJSON: "AQI", signature: "AQI" },
  });
});

test("stopping the device is no error", () => {
  assert.equal(failureOf(new DOMException("", "NotAllowedError")), "cancelled");
  assert.equal(failureOf(new DOMException("", "AbortError")), "cancelled");
  assert.equal(failureOf(new DOMException("", "InvalidStateError")), "exists");
  assert.equal(failureOf(new DOMException("", "SecurityError")), "failed");
  assert.equal(failureOf(null), "failed");
});

test("only words of the application reach people", () => {
  assert.equal(reasonOf(new Error("The list is full.")), "The list is full.");
  assert.equal(reasonOf(new TypeError("Failed to fetch")), null);
  assert.equal(reasonOf(new DOMException("aborted", "AbortError")), null);
  assert.equal(reasonOf({ message: "Http failure response" }), null);
  assert.equal(reasonOf(new Error("")), null);
});

test("a suggestion is strong, easy to read out and never the same", () => {
  const all = Array.from({ length: 2000 }, () => suggestPassword());
  assert.equal(new Set(all).size, all.length);
  for (const one of all) {
    assert.match(one, /^[a-zA-Z2-9]{5}(-[a-zA-Z2-9]{5}){3}$/);
    assert.doesNotMatch(one, /[iloIO01]/);
    assert.ok(/[a-z]/.test(one) && /[A-Z]/.test(one) && /\d/.test(one), one);
    assert.equal(commonPassword(one), false, one);
  }
  assert.equal(new Set(all.join("").replaceAll("-", "")).size, 55);
});

test("no sign of a suggestion is more likely than another", (t) => {
  let next = 0;
  t.mock.method(crypto, "getRandomValues", (numbers) => {
    numbers[0] = next++ % 256;
    return numbers;
  });
  // 256 numbers hold the 55 signs four times. The 36 that are left over are drawn again.
  const rounds = Array.from({ length: 5 }, () => suggestPassword(65));
  assert.equal(new Set(rounds[0].replaceAll("-", "")).size, 55);
  assert.deepEqual(rounds, Array(5).fill(rounds[0]));
});

test("a suggestion grows with the length that is asked for", () => {
  const lengths = (least) => suggestPassword(least).length;
  assert.deepEqual([0, 12, 23, 24, 63, Number.NaN].map(lengths), [23, 23, 23, 29, 65, 23]);
});
