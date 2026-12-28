const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(25000);
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    await p.goto(process.env.STUDIO_URL || "http://localhost:4193/");
    await p.locator("[name=dob]").fill("1990-01-01");
    await p.locator("[name=pass]").fill("1234567890xx");
    await p.locator("[name=repeat]").fill("1234567890xx");
    await btn("Create vault");
    await btn("Templates");
    await p.locator(".template-grid button").last().waitFor();
    assert.equal(await p.locator(".template-grid button").count(), 18);
    await p.locator("form img").waitFor();
    await p.getByLabel("Caption / design text").fill("Original botanical");
    await btn("Save PNG picture to Gallery");
    await p.locator("article img").first().waitFor();
    const dl = p.waitForEvent("download");
    await p.locator("article").first().getByText("Download").click();
    assert.equal(await (await dl).failure(), null);
    await btn("Templates");
    await btn("Image");
    await p.getByRole("button", { name: /Clean photo edit/ }).click();
    await p
      .getByLabel("Source photo (optional)")
      .setInputFiles("public/icons/icon-192.png");
    await p.getByRole("button", { name: "Rotate 90°" }).click();
    await p.getByRole("button", { name: "Flip", exact: true }).click();
    await p.getByLabel(/I have consent/).check();
    await btn("Save PNG picture to Gallery");
    await p.locator("article img").nth(1).waitFor();
    await btn("Templates");
    await btn("Morph");
    await p.getByRole("button", { name: /Two-photo morph/ }).click();
    await p
      .getByLabel("First photo", { exact: true })
      .setInputFiles("public/icons/icon-192.png");
    await p
      .getByLabel("Second photo", { exact: true })
      .setInputFiles("public/icons/maskable-192.png");
    await p.getByLabel("Clip length").selectOption("2");
    await p.locator("form img").waitFor();
    await p.getByLabel(/I have consent/).check();
    await btn("Save silent video to Gallery");
    await p.locator("article video").first().waitFor();
    assert(
      await p
        .locator("article")
        .first()
        .innerText()
        .then((x) => x.includes("Two-photo morph")),
    );
    await btn("Templates");
    await btn("Motion");
    await p.getByRole("button", { name: /Comic motion/ }).click();
    await p
      .getByLabel("Source photo or video (optional)")
      .setInputFiles(process.env.TEST_VIDEO || "tests/sample.webm");
    await p.getByLabel("Clip length").selectOption("2");
    await p.getByLabel("Output width", { exact: true }).selectOption("432");
    await p.locator("form img").waitFor();
    await p.getByLabel(/I have consent/).check();
    await btn("Save silent video to Gallery");
    await p.locator("article video").nth(1).waitFor();
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.context().setOffline(true);
    await p.reload();
    await p.locator("[name=pass]").fill("1234567890xx");
    await btn("Unlock");
    await btn("Templates");
    await p.getByRole("button", { name: /Minimal poster/ }).click();
    await btn("Save PNG picture to Gallery");
    await p.locator("article img").nth(2).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "18 templates, PNG download, local edit, real morph/clip recording, video style and offline save passed.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
