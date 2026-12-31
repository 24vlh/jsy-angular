// Follows the README, word for word, in an application that Angular makes today. The other clean applications install
// from lock files that somebody reviewed, so they never show what a stranger meets on this day. The answer can change
// from one day to the next without a change here, so it runs with the complete test and not for every push.
//   node tests/new-app.mjs make FOLDER [README.md]  needs the network and the finished package in dist
//   node tests/new-app.mjs press FOLDER             needs a browser
// Give it a README with a wrong command to see it fail.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { is, launch, serve } from "./runner.mjs";

const NAME = "harbour";
const built = { "jsy-css": ".cache/jsy-css.tgz", "jsy-angular": "dist/jsy-angular.tgz" };

function run(command, cwd) {
  console.log(`$ ${command}`);
  const env = { ...process.env, NG_CLI_ANALYTICS: "false" };
  const { status } = spawnSync(command, { cwd, env, shell: true, stdio: "inherit" });
  assert.equal(status, 0, `This command failed: ${command}`);
}

/** The first piece of this kind in the README. */
function piece(readme, kind) {
  const [, rest] = readme.split(`\n\`\`\`${kind}\n`);
  assert.ok(rest, `The README has no ${kind}`);
  return rest.split("\n```")[0];
}

/** Downloads nothing: the files have the names of the README and the content of this build. */
async function download(readme, app) {
  const sums = [];
  for (const [, file] of piece(readme, "sh").matchAll(/\.\/(\S+\.tgz)/g)) {
    assert.ok(readme.includes(`/${file})`), `The README has no link to ${file}`);
    const from = Object.keys(built).find((name) => file.startsWith(`${name}-`));
    const bytes = await readFile(built[from]);
    await writeFile(join(app, file), bytes);
    sums.push(`${createHash("sha256").update(bytes).digest("hex")}  ${file}\n`);
  }
  assert.equal(sums.length, 2, "The README installs both packages");
  await writeFile(join(app, "SHA256SUMS.txt"), sums.join(""));
}

async function make(folder, page = "README.md") {
  const readme = await readFile(page, "utf8");
  run(`pnpm dlx @angular/cli@22 new ${NAME} --defaults --skip-git --package-manager=pnpm`, folder);
  const app = join(folder, NAME);
  await download(readme, app);
  for (const command of piece(readme, "sh").split("\n")) run(command, app);
  await writeFile(join(app, "src/styles.css"), piece(readme, "css"));
  await writeFile(join(app, "src/app/app.ts"), piece(readme, "ts"));
  const index = join(app, "src/index.html");
  const [before, rest] = (await readFile(index, "utf8")).split("<body>");
  const [, after] = rest.split("</body>");
  await writeFile(index, before + piece(readme, "html") + after);
  run("pnpm exec ng build", app);
}

async function press(folder) {
  const { origin, close } = await serve(join(folder, NAME, "dist", NAME, "browser"));
  const browser = await launch();
  for (const width of [1200, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    const said = [];
    page.on("console", (message) => said.push(message.text()));
    page.on("pageerror", (error) => said.push(String(error)));
    await page.goto(origin);
    const button = page.getByRole("button", { name: "Back up" });
    await button.click();
    await is(() => button.getAttribute("aria-busy"), "true");
    await is(() => button.evaluate((node) => node === document.activeElement), true);
    await page.locator("strong", { hasText: "Backed up" }).waitFor();
    // Without the styles of the README the button works too, so ask for the look and for its letters.
    const look = (node) => getComputedStyle(node).fontFamily.includes("JSY Plex");
    await is(() => button.evaluate(look), true);
    const letters = () => [...document.fonts].some(({ status }) => status === "loaded");
    await is(() => page.evaluate(letters), true);
    assert.deepEqual(said, []);
    console.log(`ok the button of the README works in a window ${width} pixels wide`);
  }
  await browser.close();
  close();
}

const [step, folder, ...rest] = process.argv.slice(2);
const steps = { make, press };
assert.ok(steps[step] && folder, `${basename(import.meta.url)} make|press FOLDER [README.md]`);
await steps[step](resolve(folder), ...rest);
