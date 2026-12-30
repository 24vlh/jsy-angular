import assert from "node:assert/strict";

export const checks = {
  // tests/harnesses.mjs runs the same trials in Node, where a small file stands in for the browser.
  async "every harness drives its control in a real browser"({ page, open }) {
    await open("/harnesses");
    await page.locator("#run").click();
    // Every trial builds the whole page anew. A busy computer needs minutes for all of them together, so
    // each one has its own time to answer. The number appears together with the last one.
    const trials = page.locator("parts-harnesses > ol > li");
    const finished = page.locator("#finished");
    const took = [];
    let from = Date.now();
    for (let next = 0; (await finished.textContent()) === "0"; next += 1) {
      await trials.nth(next).waitFor({ timeout: 30_000 });
      took.push(Date.now() - from);
      from = Date.now();
    }
    const results = await trials.allTextContents();
    // A slow one shall not hide behind this time.
    const slowest = took.indexOf(Math.max(...took));
    console.log(`   the slowest of ${results.length}, ${took[slowest]} ms:`, results[slowest]);
    assert.equal(await finished.textContent(), `${results.length}`);
    assert.ok(results.length > 10, `Only ${results.length} trials ran`);
    assert.deepEqual(
      results.filter((result) => !result.endsWith(": passed")),
      [],
    );
  },
};
