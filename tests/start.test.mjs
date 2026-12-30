// The first steps name files to download. A wrong number there ends the first try of a stranger.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import library from "../projects/jsy-angular/package.json" with { type: "json" };
import { cssVersion } from "../scripts/css.mjs";

const texts = ["README.md", "projects/docs/src/start.html", "projects/starter/README.md"];
/** The tag names the candidate and not the build. */
const tagOf = (version) => `v${version.replace(/\.build\.\d+$/, "")}`;
const readme = await readFile("README.md", "utf8");
const [, version] = /jsy-angular-(\d[\w.-]*?)\.tgz/.exec(readme);

for (const file of texts)
  test(`${file} installs the two packages that belong together`, async () => {
    const text = await readFile(file, "utf8");
    const named = [...text.matchAll(/jsy-(css|angular)-(\d[\w.-]*?)\.tgz/g)];
    assert.ok(named.length >= 2, "It names no packages");
    for (const [, name, found] of named)
      assert.equal(found, name === "css" ? cssVersion : version, `jsy-${name}`);
  });

test("the README links to the release of each package and names the build", () => {
  assert.ok(version.startsWith(library.version), version);
  const links = [
    ...readme.matchAll(/github\.com\/24vlh\/jsy-(css|angular)\/releases\/download\/([^/)]+)\//g),
  ];
  assert.equal(links.length, 3);
  for (const [, name, tag] of links)
    assert.equal(tag, tagOf(name === "css" ? cssVersion : version), `jsy-${name}`);
  assert.ok(readme.includes(`the build that was tested, \`${version}\``) || !version.includes("-"));
});

test("the changelog begins with this version", async () => {
  const [, first] = /^## (\S+)$/m.exec(await readFile("CHANGELOG.md", "utf8"));
  assert.equal(`v${first}`, tagOf(version));
});
