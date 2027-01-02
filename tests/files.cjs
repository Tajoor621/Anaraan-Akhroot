const { chromium } = require("playwright"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(20000);
    p.on("pageerror", console.error);
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    const fill = (name, value) => p.locator("[name=" + name + "]").fill(value);
    const pass = () => fill("pass", "1234567890xx");
    await p.goto(
      process.env.STUDIO_URL || "http://localhost:4173/Anaraan-Akhroot/",
    );
    await fill("dob", "1990-01-01");
    await pass();
    await fill("repeat", "1234567890xx");
    await btn("Create vault");
    const assert = require("node:assert");
    p.setDefaultTimeout(18000);
    let checks = 0;
    const calls = [];
    await p.route("https://aihorde.net/**", (r) => {
      const req = r.request();
      const url = req.url();
      if (url.endsWith("/async")) {
        calls.push(req);
        return r.fulfill({ json: { id: "mock" } });
      }
      if (url.includes("/check/"))
        return r.fulfill({ json: { done: checks++ > 0, wait_time: 60 } });
      return r.fulfill({
        json: { generations: [{ img: "https://test.r2.cloudflarestorage.com/image" }] },
      });
    });
    await p.route("https://test.r2.cloudflarestorage.com/image", (r) =>
      r.fulfill({
        body: fs.readFileSync("public/icons/icon-192.png"),
        contentType: "image/png",
      }),
    );
    await p.locator("textarea:visible").fill("mountain sunrise");
    await p.locator("form input[type=checkbox]").first().check();
    await p.locator("form input[type=checkbox]").last().check();
    await btn("Generate image");
    await p.getByText(/Queued in AI Horde/).waitFor();
    await p.reload();
    await pass();
    await btn("Unlock");
    await btn("Auto-save when ready");
    await btn("Stop auto-save");
    await btn("Auto-save when ready");
    await p.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await p.locator("article img").first().waitFor();
    await btn("Generate");
    await p.getByText("Today’s free capacity", { exact: false }).click();
    await p.getByText("horde-guest · 1 completed locally").waitFor();
    assert.equal(calls[0].headers().apikey, "0000000000");
    assert(!calls[0].postDataJSON().source_image);
    // Recheck an existing volunteer job without submitting it twice.
    checks = -1;
    await p.locator("textarea:visible").fill("botanical still life");
    await p.locator("form input[type=checkbox]").first().check();
    await p.locator("form input[type=checkbox]").last().check();
    await btn("Generate image");
    await p.getByText(/Queued in AI Horde/).waitFor();
    await btn("Watch queue · 2 minutes");
    await p.locator("article img").nth(1).waitFor();
    assert.equal(calls.length, 2);
    console.log("Queue watch collects result without another submission");

    await p.evaluate(() => {
      window.sent = [];
      Object.defineProperty(navigator, "canShare", { value: () => true });
      Object.defineProperty(navigator, "share", {
        value: async ({ files }) => window.sent.push(files[0].type),
      });
    });
    const picture = "public/icons/icon-192.png";
    for (const [file, kind] of [
      [picture, "picture"],
      [picture, "video"],
      ...(process.env.TEST_VIDEO
        ? [
            [process.env.TEST_VIDEO, "video"],
            [process.env.TEST_VIDEO, "picture"],
          ]
        : []),
    ]) {
      await btn("Generate");
      await p.getByLabel("Add picture or video").setInputFiles(file);
      await p
        .locator("form select")
        .selectOption(kind === "picture" ? "image" : "video");
      if (kind === "video" && file === picture) {
        await p.getByText(/Local animation ·/).click();
        await p.getByLabel("Camera motion").selectOption("pan");
        await p.getByLabel("Recording size").selectOption("540");
        await p.getByLabel("Recording length").selectOption("2");
      }
      await p.locator("textarea:visible").fill("warm sunset");
      await p.locator("form input[type=checkbox]").check();
      await btn("Generate " + kind);
      const card = p.locator("article").first();
      await card.locator(kind === "picture" ? "img" : "video").waitFor();
      const download = p.waitForEvent("download");
      await card.getByText("Download").click();
      assert(!(await (await download).failure()));
      await card.getByText("Share").click();
      assert(
        (await p.evaluate(() => window.sent.at(-1))).startsWith(
          kind === "picture" ? "image/" : "video/",
        ),
      );
      console.log(file, kind, "download and share OK");
    }
    assert.equal(calls.length, 2);
    await btn("Settings");
    await btn("Add free AI Horde key");
    await fill("secret", "test-horde");
    await p.locator("form input[type=checkbox]").check();
    await btn("Encrypt & save");
    await p.getByText(/Remove key/).waitFor();
    await btn("Generate");
    await p.getByLabel("Add picture or video").setInputFiles(picture);
    assert.equal(await p.locator("option[value=ai]").count(), 0);
    assert.equal(calls.length, 2);
    await btn("Photo to photo");
    await p.evaluate(() => {
      const original = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (cb, type, quality) {
        original.call(
          this,
          cb,
          type === "image/webp" ? "image/png" : type,
          quality,
        );
      };
    });
    await p.getByLabel(/Synthetic reference/).selectOption({ index: 1 });
    await p.locator("textarea:visible").fill("mountain sunset");
    for (const box of await p.locator("form input[type=checkbox]").all())
      await box.check();
    await btn("Restyle photo");
    await p.locator("article img").first().waitFor({ timeout: 45000 });
    assert.equal(calls.length, 3);
    const payload = calls[2].postDataJSON();
    assert.equal(payload.source_processing, "img2img");
    assert.equal(
      Buffer.from(payload.source_image, "base64").toString("ascii", 8, 12),
      "WEBP",
    );
    console.log("Synthetic WebP fallback passed");
    console.log("Guest queue recovery and upload isolation passed");
  } finally {
    await b.close();
  }
})();
