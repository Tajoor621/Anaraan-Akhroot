const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  const p = await b.newPage({ viewport: { width: 375, height: 812 } });
  try {
    p.setDefaultTimeout(90000);
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 250));
    });
    p.on("pageerror", console.error);
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    await p.goto(process.env.STUDIO_URL);
    await p.fill("[name=dob]", "1990-01-01");
    for (const n of ["pass", "repeat"])
      await p.fill("[name=" + n + "]", "passphrase-12345");
    await btn("Create vault");
    await btn("Enhance");
    const data = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 20;
      c.height = 16;
      const x = c.getContext("2d");
      x.fillStyle = "red";
      x.fillRect(0, 0, 20, 16);
      return c.toDataURL().split(",")[1];
    });
    await p
      .locator("input[type=file]")
      .setInputFiles({
        name: "image.png",
        mimeType: "image/png",
        buffer: Buffer.from(data, "base64"),
      });
    await p.getByLabel(/I have permission/).check();
    for (const n of [2, 4, 8]) {
      await p.getByLabel("Photo preset").selectOption("Upscale " + n + "×");
      await btn("Enhance on device");
      await p.getByText("Preview ready.", { exact: false }).waitFor();
      const size = await p
        .locator("section img")
        .last()
        .evaluate(async (img) => {
          await img.decode();
          return img.naturalWidth;
        });
      assert.equal(size, n * 20);
      console.log(n + "x ONNX passed");
      await btn("Undo");
    }
    if (process.env.TEST_VIDEO) {
      await p.locator("input[type=file]").setInputFiles(process.env.TEST_VIDEO);
      await p.getByLabel(/I have permission/).check();
      await btn("Enhance on device");
      await p.getByText("Preview ready.", { exact: false }).waitFor();
      await btn("Save new asset");
      const size = await p
        .locator("article video")
        .first()
        .evaluate(async (el) => {
          el.muted = true;
          await el.play();
          return el.videoHeight;
        });
      assert.equal(size, 1080);
      console.log("Video 1080p passed");
    }
  } finally {
    console.log((await p.locator("body").innerText()).slice(-220));
    await b.close();
  }
})();
