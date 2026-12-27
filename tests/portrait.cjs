const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(16000);
    p.on("pageerror", console.error);
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    const fill = (name, value) => p.locator("[name=" + name + "]").fill(value);
    const pass = () => fill("pass", "1234567890xx");
    await p.goto(process.env.STUDIO_URL || "http://localhost:4173/spicyforge/");
    await p.locator("input[type=checkbox]").check();
    await pass();
    await fill("repeat", "1234567890xx");
    await btn("Create vault");
    await btn("Remix · $0");
    await p.context().setOffline(true);
    const picture = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 2048;
      c.height = 1280;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#45789a";
      ctx.fillRect(0, 0, c.width, c.height);
      return c.toDataURL().split(",")[1];
    });
    const file = p.locator("input[type=file]");
    await file.setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(picture, "base64"),
    });
    await btn("Velvet dusk");
    await p.locator("[name=limit]").selectOption("3840");
    await p.locator("form input[type=checkbox]").check();
    await btn("Save to Gallery");
    const img = p.locator("article img").first();
    await img.waitFor();
    const [w, h, center, corner] = await img.evaluate(async (el) => {
      await el.decode();
      const c = document.createElement("canvas");
      c.width = el.naturalWidth;
      c.height = el.naturalHeight;
      const ctx = c.getContext("2d");
      ctx.drawImage(el, 0, 0);
      return [
        c.width,
        c.height,
        ...[
          [1024, 448],
          [0, 0],
        ].map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data)),
      ];
    });
    assert.deepEqual([w, h], [2048, 1280]);
    assert.deepEqual(center, [69, 120, 154, 255]);
    assert.notDeepEqual(center, corner);
    await p.getByLabel("Project", { exact: true }).fill("Night");
    await p.getByLabel("Project", { exact: true }).blur();
    await p.getByLabel("Filter projects").selectOption({ label: "Night" });
    console.log("Original framing, protected pixels, tint and projects passed");
    if (process.env.TEST_VIDEO) {
      await btn("Generate");
      await file.setInputFiles(process.env.TEST_VIDEO);
      await p.locator("form input[type=checkbox]").check();
      await btn("Save to Gallery");
      const video = p.locator("article video").first();
      await video.waitFor();
      await video.evaluate(async (v) => {
        v.muted = true;
        await v.play();
      });
      console.log("Video playback passed");
    }
  } finally {
    await b.close();
  }
})();
