const { chromium } = require("playwright"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(6000);
    p.on("pageerror", console.error);
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    const fill = (name, value) => p.locator("[name=" + name + "]").fill(value);
    const pass = () => fill("pass", "1234567890xx");
    await p.goto(process.env.STUDIO_URL || "http://localhost:4173/spicyforge/");
    await p.locator("input[type=checkbox]").check();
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
        json: { generations: [{ img: "https://media.example/image" }] },
      });
    });
    await p.route("https://media.example/image", (r) =>
      r.fulfill({
        body: fs.readFileSync("public/icons/icon-192.png"),
        contentType: "image/png",
      }),
    );
    await p.locator("textarea").fill("mountain sunrise");
    await p.locator("form input[type=checkbox]").first().check();
    await p.locator("form input[type=checkbox]").last().check();
    await btn("Generate image");
    await p.getByText(/Queued in AI Horde/).waitFor();
    await p.reload();
    await pass();
    await btn("Unlock");
    await btn("Check & save result");
    await p.locator("article img").first().waitFor();
    assert.equal(calls[0].headers().apikey, "0000000000");
    assert(!calls[0].postDataJSON().source_image);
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
      await p.locator("textarea").fill("warm sunset");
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
    assert.equal(calls.length, 1);
    await btn("Settings");
    await btn("Add free AI Horde key");
    await fill("secret", "test-horde");
    await p.locator("form input[type=checkbox]").check();
    await btn("Encrypt & save");
    await p.getByText(/Remove key/).waitFor();
    await btn("Generate");
    await p.getByLabel("Add picture or video").setInputFiles(picture);
    await p.locator("form select").selectOption("ai");
    await p.locator("form input[type=checkbox]").first().check();
    await p.locator("form input[type=checkbox]").last().check();
    await btn("Generate picture");
    await p.locator("article").first().waitFor();
    assert.equal(calls[1].headers().apikey, "test-horde");
    assert(calls[1].postDataJSON().source_image);
    console.log("Private key route passed");
  } finally {
    await b.close();
  }
})();
