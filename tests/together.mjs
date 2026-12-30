import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** The checks of the controls and those of the guide. */
const TESTS = ["parts", "guide"];

/**
 * A test divided among several computers is complete only when every check ran in exactly one part. Each part leaves
 * its list in checks.json, see tests/runner.mjs. This compares all of them and counts what they found.
 */
export function together(lists, browsers) {
  const faults = [];
  const says = [];
  for (const browser of browsers)
    for (const test of TESTS) {
      const here = lists.filter((list) => list.browser === browser && list.test === test);
      const what = `${browser}, ${test}`;
      if (!here.length) {
        faults.push(`${what}: no part left a list`);
        continue;
      }
      const parts = Number(here[0].share.split("/")[1]);
      for (let part = 0; part < parts; part += 1) {
        const count = here.filter(({ share }) => share === `${part}/${parts}`).length;
        if (count !== 1) faults.push(`${what}: part ${part + 1} of ${parts} left ${count} lists`);
      }
      // Parts that know other checks have divided different lists, and then nobody knows what is missing.
      if (new Set(here.map(({ all }) => JSON.stringify(all))).size !== 1)
        faults.push(`${what}: the parts know different checks`);
      const { all } = here[0];
      if (new Set(all).size !== all.length) faults.push(`${what}: two checks have the same name`);
      const ran = here.flatMap(({ results }) => Object.keys(results));
      for (const name of new Set([...all, ...ran])) {
        const count = ran.filter((one) => one === name).length;
        if (!all.includes(name)) faults.push(`${what}: "${name}" stands in no list`);
        else if (count !== 1) faults.push(`${what}: "${name}" ran ${count} times`);
      }
      for (const list of here)
        for (const error of list.outside ?? [])
          faults.push(`${what}: an error outside a check: ${error.split("\n")[0]}`);
      const results = here.flatMap((list) => Object.entries(list.results));
      const left = results.filter(([, result]) => result.startsWith("left out"));
      const failed = results.filter(
        ([, result]) => result !== "passed" && !result.startsWith("left out"),
      );
      says.push(
        `${what}: ${results.length - left.length - failed.length} of ${all.length} passed, ${left.length} left out, ${failed.length} failed`,
        ...left.map(([name]) => `  left out: ${name}`),
        ...failed.map(([name]) => `  failed: ${name}`),
      );
    }
  return { faults, says };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [folder, browsers] = process.argv.slice(2);
  const files = (await readdir(folder, { recursive: true })).filter((name) =>
    /(^|[\\/])checks\.json$/.test(name),
  );
  const { faults, says } = together(
    await Promise.all(
      files.map(async (name) => JSON.parse(await readFile(join(folder, name), "utf8"))),
    ),
    JSON.parse(browsers),
  );
  for (const line of [...says, ...faults]) console.log(line);
  console.log(faults.length ? `${faults.length} faults` : "Every check ran in exactly one part.");
  process.exitCode = faults.length ? 1 : 0;
}
