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
    for (const name of [
      "Floral sticker",
      "Fashion collage",
      "Comic video",
      "Live photo",
    ]) {
      if (name !== "Floral sticker") {
        await btn("Generate");
        await btn("Remix · $0");
      }
      await p
        .locator("input[type=file]")
        .setInputFiles("public/icons/icon-192.png");
      await btn(name);
      const consent = p.locator("form input[type=checkbox]");
      assert(!(await consent.isChecked()));
      if (name === "Floral sticker") {
        await btn("Save to Gallery");
        await p.getByText("Confirm consent to continue.").waitFor();
        await consent.check();
        await fill("caption", "minor");
        await btn("Save to Gallery");
        await p.getByText(/blocked by/).waitFor();
      }
      await consent.check();
      await fill("caption", name);
      await btn("Save to Gallery");
      await p.getByRole("heading", { name: "Gallery" }).waitFor();
      const card = p.locator("article").first();
      const media = card.locator("img,video");
      await media.waitFor();
      const dimensions = await media.evaluate(async (el) => {
        if (el.tagName === "IMG") {
          await el.decode();
          return [el.naturalWidth, el.naturalHeight];
        }
        el.muted = true;
        await el.play();
        el.pause();
        return [el.videoWidth, el.videoHeight];
      });
      assert.deepEqual(dimensions, [
        720,
        name === "Floral sticker" ? 720 : 1280,
      ]);
      const downloading = p.waitForEvent("download");
      await card.getByText("Download").click();
      assert(!(await (await downloading).failure()));
      console.log(name, dimensions);
    }
  } finally {
    await b.close();
  }
})();
