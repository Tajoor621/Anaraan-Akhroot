const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 375, height: 812 },
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(15000);
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    const calls = [];
    let remaining = 3;
    let free = true;
    await p.route("https://openrouter.ai/**", (r) => {
      const req = r.request();
      calls.push(req.method());
      assert.equal(req.headers().authorization, "Bearer sample-key");
      if (req.method() === "GET")
        return r.fulfill({
          json: {
            data: {
              is_free_tier: free,
              free_model_daily_requests: { remaining, limit: 50 },
            },
          },
        });
      const body = req.postDataJSON();
      assert.equal(body.model, "openrouter/free");
      assert.deepEqual(body.provider.max_price, {
        prompt: 0,
        completion: 0,
        request: 0,
        image: 0,
      });
      assert.equal(body.messages[1].content, "sunrise");
      return r.fulfill({
        json: {
          choices: [
            { message: { content: "Golden sunrise over the mountains" } },
          ],
        },
      });
    });
    await p.goto(process.env.STUDIO_URL);
    const csp = await p
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute("content");
    assert.doesNotMatch(
      csp,
      /venice|replicate|fal\.run|gen\.pollinations|enter\.pollinations|pickleport/i,
    );
    await p.fill("[name=dob]", "1990-01-01");
    for (const n of ["pass", "repeat"])
      await p.fill("[name=" + n + "]", "passphrase-12345");
    await btn("Create vault");
    await btn("Settings");
    // Simulate a vault last used in an older credit-enabled build.
    await p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open("anaaar-akhroot-v1");
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction("settings", "readwrite");
            const store = tx.objectStore("settings");
            const row = store.get("app");
            row.onsuccess = () => store.put({ ...row.result, zeroCost: false });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onabort = () => reject(tx.error);
          };
        }),
    );
    await p.reload();
    await p.fill("[name=pass]", "passphrase-12345");
    await btn("Unlock");
    await btn("Settings");
    const mode = p.getByLabel("Zero-cost mode");
    assert((await mode.isDisabled()) && (await mode.isChecked()));
    await p
      .getByLabel("Provider", { exact: true })
      .selectOption("openrouter-free");
    await p.fill("[name=secret]", "sample-key");
    await p.locator("form input[type=checkbox]").check();
    await btn("Encrypt & save");
    await p.getByText(/Remove key/).waitFor();
    await btn("Generate");
    await p.getByText("Prompt helper · $0", { exact: true }).click();
    const field = p.locator("textarea:visible");
    await field.fill("minor");
    await btn("Send prompt for a draft");
    await p.getByText(/blocked by/).waitFor();
    assert.deepEqual(calls, []);
    await field.fill("sunrise");
    await btn("Send prompt for a draft");
    await p.getByText(/2\/50 free text/).waitFor();
    assert.equal(await field.inputValue(), "sunrise");
    await btn("Use this draft");
    assert.equal(await field.inputValue(), "Golden sunrise over the mountains");
    remaining = 0;
    await btn("Send prompt for a draft");
    await p.getByText(/No free requests left/).waitFor();
    free = false;
    await btn("Send prompt for a draft");
    await p.getByText(/verifiable daily balance/).waitFor();
    assert.deepEqual(calls, ["GET", "POST", "GET", "GET"]);
    await btn("Settings");
    await p.getByLabel("Provider", { exact: true }).selectOption("horde");
    await p.fill("[name=secret]", "sample-horde");
    await p.locator("form input[type=checkbox]").check();
    await btn("Encrypt & save");
    await p.getByText(/AI Horde.*Remove key/).waitFor();
    await p.route("https://aihorde.net/api/v2/find_user", (r) => {
      assert.equal(r.request().headers().apikey, "sample-horde");
      return r.fulfill({ json: { kudos: 125, concurrency: 2 } });
    });
    await btn("Generate");
    await p.getByText(/Today’s free capacity/).click();
    await btn("Check AI Horde balance");
    await p.getByText(/125 kudos.*2 concurrent/).waitFor();
    await p.getByText(/Text drafts · 1 completed locally/).waitFor();
    console.log(
      "Strict release, prompt safety, explicit approval, free balance and refusal passed",
    );
  } finally {
    await browser.close();
  }
})();
