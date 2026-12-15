import { execFile } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { promisify } from "node:util";

// Inspect files Git can deliver, including new files before a developer stages them.
export async function projectFiles() {
  const { stdout } = await promisify(execFile)(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  return stdout.split("\0").filter(Boolean);
}

const privatePath =
  /(^|\/)(?:\.tmp|\.codex-work|\.git|private|channel-identity|assets\/identity|\.npmrc|\.env(?!\.example$)(?:\.[^/]*)?)(\/|$)|\.(?:pem|pfx|p12|key|tgz|zip)$/i;
const machinePath =
  /(?:\b[a-z]:[\\/]|\\\\[\w.-]+\\|\/(?:home|Users|mnt|public_html)\/|file:\/\/\/)/i;
const email = /\b[\w.+-]+@[\w-]+(?:\.[a-z][\w-]*)+\b/i;
const credential =
  /-----BEGIN (?:[\w ]+ )?PRIVATE KEY-----|\b(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{35,}|npm_[\w]{32,}|AKIA[A-Z0-9]{16})\b|(?:_authToken|api[_-]?key|password)\s*[:=]\s*["']?[\w./+-]{12,}/i;

export function assertPublicFile(name, bytes) {
  // Avoid echoing rejected content or potentially identifying filenames in CI.
  if (privatePath.test(name.replaceAll("\\", "/"))) throw new Error("Restricted file path");
  if (bytes.includes(0) || /\.(?:svg|webp|png|jpe?g|gif|avif|woff2?|ttf|otf)$/i.test(name)) {
    throw new Error("Unreviewed asset or binary");
  }
  const text = `${name}\n${new TextDecoder("utf-8", { fatal: true }).decode(bytes)}`;
  if (machinePath.test(text)) throw new Error("Machine-specific path");
  if (email.test(text)) throw new Error("Email address");
  if (credential.test(text)) throw new Error("Possible credential");
}

if (import.meta.main) {
  for (const name of await projectFiles()) {
    const stat = lstatSync(name, { throwIfNoEntry: false });
    if (!stat) continue;
    if (!stat.isFile()) throw new Error("Only regular files are supported");
    assertPublicFile(name, readFileSync(name));
  }
  console.log("Public file checks passed.");
}
