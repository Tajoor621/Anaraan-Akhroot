const { webkit, devices } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const { preview } = await import("vite");
  const base = JSON.parse(
    require("node:fs").readFileSync("dist/manifest.webmanifest", "utf8"),
  ).scope;
  const server = process.env.STUDIO_URL
    ? null
    : await preview({ base, preview: { port: 4198, strictPort: true } });
  const browser = await webkit.launch({
    executablePath: process.env.WEBKIT_PATH,
  });
  try {
    for (const [scale, failModel] of [
      [8, false],
      [1, true],
    ]) {
      const p = await browser.newPage({
        ...devices["iPhone 13"],
        serviceWorkers: "block",
      });
      p.setDefaultTimeout(25000);
      const missing = [];
      let opened = false;
      await p.route("**/*", (r) => {
        const path = new URL(r.request().url()).pathname;
        if (opened && /\.m?js$/.test(path)) {
          missing.push(path);
          return r.abort();
        }
        if (failModel && path.endsWith("/general.onnx"))
          return r.fulfill({ status: 404, body: "missing" });
        return r.continue();
      });
      p.on("pageerror", (e) => console.error(e.message));
      const btn = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      await p.goto(process.env.STUDIO_URL || "http://localhost:4198" + base);
      await p.fill("[name=dob]", "1990-01-01");
      for (const name of ["pass", "repeat"])
        await p.fill("[name=" + name + "]", "passphrase-12345");
      await btn("Create vault");
      await btn("Enhance");
      await p
        .locator("input[type=file]")
        .setInputFiles("public/icons/icon-192.png");
      await p
        .locator("select")
        .filter({ has: p.locator('option[value="8"]') })
        .selectOption(String(scale));
      await p.getByLabel(/Real-ESRGAN/).check();
      await p.getByLabel(/I have permission/).check();
      opened = true;
      await btn("Enhance on device");
      await p
        .locator("fieldset")
        .waitFor({ state: "hidden", timeout: 60000 })
        .catch(async (e) => {
          console.error(
            missing,
            await p.locator("[role=status]").allTextContents(),
          );
          throw e;
        });
      assert.deepEqual(missing, []);
      const message = await p.locator("section [role=status]").innerText();
      assert.match(
        message,
        failModel ? /without Real-ESRGAN/ : /Real-ESRGAN applied/,
      );
      assert.equal(
        await p
          .locator("section img")
          .last()
          .evaluate(async (el) => {
            await el.decode();
            return el.naturalWidth;
          }),
        192 * scale,
      );
      // An already-open release may still request these retired chunk names.
      opened = false;
      assert.deepEqual(
        await p.evaluate(async () => {
          const [photo, video, math] = await Promise.all([
            import("./assets/upscale-D2m2av3t.js"),
            import("./assets/film-jKjG5Kj8.js"),
            import("./assets/math-Co48D0Dg.js"),
          ]);
          return [
            typeof photo.enhancePhoto,
            typeof video.film,
            typeof math.tiles,
          ];
        }),
        ["function", "function", "function"],
      );
      if (!failModel) {
        assert.deepEqual(
          await p.evaluate(async () => {
            const { encodeWebP } = await import("./assets/film-jKjG5Kj8.js");
            const png = await (await fetch("./icons/icon-192.png")).blob();
            const webp = await encodeWebP(png);
            const image = await createImageBitmap(webp);
            const result = [webp.type, image.width];
            image.close();
            return result;
          }),
          ["image/webp", 192],
        );
      }
      await btn("Save new asset");
      await p.locator("article img").first().waitFor();
      console.log("WebKit", scale, message);
      if (!failModel) {
        // Exercise the iOS WebView path even when the test browser has MediaRecorder.
        await p.evaluate(() =>
          Object.defineProperty(window, "MediaRecorder", { value: undefined }),
        );
        await btn("Generate");
        await btn("Image to video");
        await p
          .getByLabel("Add picture or video")
          .setInputFiles("public/icons/icon-192.png");
        await p.getByText(/Local animation ·/).click();
        await p.getByLabel("Camera motion").selectOption("pan");
        await p.getByLabel("Recording size").selectOption("540");
        await p.getByLabel("Recording length").selectOption("2");
        await p.locator("textarea:visible").fill("warm sunset");
        await p.locator("form input[type=checkbox]").check();
        await btn("Generate video");
        const clip = p.locator("article video").first();
        await clip.waitFor({ timeout: 60000 });
        assert.deepEqual(
          await clip.evaluate(async (video) => {
            const blob = await (await fetch(video.src)).blob();
            const header = await blob.slice(4, 8).text();
            return [blob.type, header, blob.size > 1000];
          }),
          ["video/mp4", "ftyp", true],
        );
        console.log("WebKit MP4 export without MediaRecorder passed");
      }
      await p.close();
    }
  } finally {
    await browser.close();
    server?.httpServer.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
