const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await b.newPage({
      viewport: { width: 375, height: 812 },
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(12000);
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    const submissions = [];
    await p.route("https://aihorde.net/**", (r) => {
      if (r.request().url().includes("status/models"))
        return r.fulfill({
          json: [
            { name: "Deliberate", count: 2, eta: 60 },
            { name: "Lyriel", count: 0, eta: 1 },
          ],
        });
      if (r.request().url().includes("performance"))
        return r.fulfill({ json: { queued_requests: 12, worker_count: 8 } });
      if (r.request().method() === "POST") {
        submissions.push(r.request().postDataJSON());
        return r.fulfill({ json: { id: "queue-test" } });
      }
      return r.fulfill({ json: { done: false, wait_time: 30 } });
    });
    await p.goto(process.env.STUDIO_URL);
    await p.fill("[name=dob]", "1990-01-01");
    for (const n of ["pass", "repeat"])
      await p.fill("[name=" + n + "]", "passphrase-abcdef");
    await btn("Create vault");
    await btn("Text to photo");
    if (process.env.DASHBOARD_CAPTURE)
      await p.screenshot({ path: process.env.DASHBOARD_CAPTURE });
    for (const width of [320, 375, 430]) {
      await p.setViewportSize({ width, height: 812 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await btn("Check live queue");
    await p.getByText(/12 queued/).waitFor();
    await p.getByText("Available models · 1").click();
    await btn("Deliberate · 2 online · ~1 min");
    await btn("Photo to photo");
    await p.getByText("Create a source photo").waitFor();
    await p
      .getByLabel("Add picture or video")
      .setInputFiles("public/icons/icon-192.png");
    assert.equal(await p.locator("form select").first().inputValue(), "image");
    await btn("Image to video");
    await p
      .getByLabel("Add picture or video")
      .setInputFiles("public/icons/icon-192.png");
    assert.equal(await p.locator("form select").first().inputValue(), "video");
    await btn("Enhance photo / video");
    await p.getByRole("heading", { name: "Enhance", exact: true }).waitFor();
    await btn("Generate");
    await btn("Text to photo");
    assert.equal(submissions.length, 0);
    await p.getByLabel("Queue", { exact: true }).selectOption("adult");
    await p.getByText("Style, seed & variants").click();
    await p.getByLabel("Negative prompt").fill("remove her clothes");
    await p
      .locator("textarea:visible")
      .fill("fictional adult in a winter coat");
    for (const box of await p.locator("form input[type=checkbox]").all())
      await box.check();
    await btn("Generate image");
    await p
      .getByRole("alert")
      .filter({ hasText: /Negative prompt blocked by.*transformation/ })
      .waitFor();
    assert.equal(submissions.length, 0);
    await p.getByLabel("Negative prompt").fill("minors, gore, blur");
    assert.equal(await p.getByRole("alert").count(), 0);
    for (const text of [
      "minor",
      "fictional adult in a winter coat, kind smile",
    ]) {
      await p.locator("textarea:visible").fill(text);
      for (const box of await p.locator("form input[type=checkbox]").all())
        await box.check();
      await btn("Generate image");
      if (text === "minor") {
        await p.getByText(/Prompt blocked by.*unclear age/).waitFor();
        assert.equal(submissions.length, 0);
      }
    }
    await p.getByText(/Queued in AI Horde/).waitFor();
    assert.equal(submissions.length, 1);
    assert.equal(submissions[0].nsfw, true);
    assert.equal(
      submissions[0].prompt,
      "fictional adult in a winter coat, kind smile ### minors, gore, blur",
    );
    assert.deepEqual(submissions[0].models, ["Deliberate"]);
    assert.equal(submissions[0].source_image, undefined);
    await btn("Settings");
    const provider = p.getByLabel("Provider", { exact: true });
    assert.equal(await provider.inputValue(), "horde");
    assert.deepEqual(
      await provider
        .locator("option")
        .evaluateAll((options) => options.map((o) => o.value).sort()),
      ["horde", "openrouter-free"],
    );
    await p.getByText("Characters", { exact: true }).click();
    await p.fill("[name=name]", "Test profile");
    await p.fill("[name=bio]", "celebrity");
    await btn("Save character");
    await p.getByText("Edit character").waitFor();
    await btn("Generate");
    await p
      .getByRole("combobox", { name: "Character", exact: true })
      .selectOption({ label: "Test profile" });
    await p.locator("textarea:visible").fill("Enjoying and dancing with Joy");
    for (const box of await p.locator("form input[type=checkbox]").all())
      await box.check();
    await btn("Generate image");
    await p
      .getByRole("alert")
      .filter({ hasText: /Character description blocked by.*real person/ })
      .waitFor();
    assert.equal(submissions.length, 1);
    console.log(
      "Dashboard, upload defaults, queue selection and preflight passed",
    );
  } finally {
    await b.close();
  }
})();
