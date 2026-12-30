import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { promisify } from "node:util";
import pictures from "./pictures.json" with { type: "json" };

// What a build leaves behind. Git ignores the same folders.
const generated = new Set(["node_modules", "dist", ".cache", ".angular"]);

// Inspect the files Git can deliver, including new ones. A copy without Git holds only the project.
export async function projectFiles() {
  if (existsSync(".git")) {
    const { stdout } = await promisify(execFile)(
      "git",
      ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
      { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
    );
    return stdout.split("\0").filter(Boolean);
  }
  const files = [];
  const walk = (folder) => {
    for (const entry of readdirSync(folder || ".", { withFileTypes: true })) {
      if (generated.has(entry.name)) continue;
      const name = `${folder}${entry.name}`;
      if (entry.isDirectory()) walk(`${name}/`);
      else files.push(name);
    }
  };
  walk("");
  return files.sort();
}

const privatePath =
  /(^|\/)(?:\.[^/]+-work|\.tmp|\.data|\.git|\.?private|channel-identity|assets\/identity|\.npmrc|\.netrc|\.git-credentials|\.ssh|(?:id_(?:rsa|ed25519|ecdsa)|known_hosts|authorized_keys)[^/]*|(?!\.env\.example$)[^/]*\.(?:env|local)(?:\.[^/]*)?)(\/|$)|\.(?:pem|ppk|pfx|p12|key|tgz|zip|tar(?:\.[^/]*)?|sha256|sqlite[^/]*|db|bak|tmp|log)$/i;
const machinePath =
  /(?:\b[a-z]:[\\/]|\\\\[\w.-]+\\|\/(?:home|Users|mnt|public_html)\/|file:\/\/\/)/i;
const email = /\b[\w.+-]+@[\w-]+(?:\.[a-z][\w-]*)+\b/i;
const credential =
  /-----BEGIN (?:[\w ]+ )?PRIVATE KEY-----|\b(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{35,}|npm_[\w]{32,}|(?:AKIA|ASIA)[A-Z0-9]{16})\b|(?:_authToken|api[_-]?key|password|client[_-]?secret|access[_-]?token)["']?\s*[:=]\s*["']?[\w./+-]{12,}|https?:\/\/[^\s/]+:[^\s/]+@/i;

export function assertPublicFile(name, bytes) {
  // Avoid echoing rejected content or potentially identifying filenames in CI.
  if (privatePath.test(name.replaceAll("\\", "/"))) throw new Error("Restricted file path");
  // The pictures of the README. Somebody has looked at each one.
  if (Object.hasOwn(pictures, name)) {
    if (createHash("sha256").update(bytes).digest("hex") !== pictures[name])
      throw new Error("Unreviewed picture");
    return;
  }
  if (bytes.includes(0) || /\.(?:svg|webp|png|jpe?g|gif|avif|webm|woff2?|ttf|otf)$/i.test(name)) {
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
