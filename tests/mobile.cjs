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
    await p.goto(process.env.STUDIO_URL || "http://localhost:4173/Anaraan-Akhroot/");
    await fill("dob", "1990-01-01");
    await pass();
    await fill("repeat", "1234567890xx");
    await btn("Create vault");
    await btn("Settings");
    await p.getByLabel("Zero-cost mode").click();
    await fill("secret", "mock-token");
    await p.locator("form input[type=checkbox]").check();
    await btn("Encrypt & save");
    await p.getByText(/Remove key/).waitFor();
    let calls = 0;
    await p.route("https://api.venice.ai/**", (r) => {
      calls++;
      return r.fulfill({
        json: {
          images: [
            fs.readFileSync("public/icons/icon-192.png").toString("base64"),
          ],
        },
      });
    });
    await btn("Generate");
    const gen = async (text) => {
      await p.locator("textarea:visible").fill(text);
      await p.locator("input[type=checkbox]").check();
      await btn("Generate image");
    };
    await gen("minor");
    await p.getByText(/blocked by/).waitFor();
    if (calls) throw Error("unsafe request");
    await gen("sunset");
    await p.locator("article img").waitFor();
    console.log("generation and safety", calls);
    await btn("Settings");
    await p.getByText("Characters", { exact: true }).click();
    await fill("name", "A");
    await fill("bio", "adult");
    await btn("Save character");
    await p.getByText("Edit character").waitFor();
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.context().setOffline(true);
    await p.reload();
    await fill("pass", "wrong");
    await btn("Unlock");
    await p.locator("[role=alert]").waitFor();
    await pass();
    await btn("Unlock");
    await btn("Gallery");
    await p.locator("article img").waitFor();
    console.log("offline OK");
    if (!process.env.TEST_VIDEO) return;
    await p.context().setOffline(false);
    await btn("Settings");
    await p.getByLabel("Provider", { exact: true }).selectOption("fal");
    await fill("secret", "test-key");
    await p.locator("form input[type=checkbox]").check();
    await btn("Encrypt & save");
    await p.getByText(/fal.ai · Remove/).waitFor();
    await p.route("https://queue.fal.run/**", (r) =>
      r.fulfill({
        json:
          r.request().method() === "POST"
            ? { request_id: "test" }
            : r.request().url().endsWith("status")
              ? { status: "COMPLETED" }
              : { video: { url: "https://test.fal.media/video" } },
      }),
    );
    await p.route("https://test.fal.media/video", (r) =>
      r.fulfill({ path: process.env.TEST_VIDEO, contentType: "video/webm" }),
    );
    await btn("Gallery");
    await btn("Animate");
    const animate = async (name) => {
      await p.locator("textarea:visible").fill("slow pan");
      await p.locator("input[type=checkbox]").check();
      await btn(name);
    };
    await animate("Animate photo");
    await p.locator("article video").waitFor();
    await btn("Extend");
    await animate("Extend video");
    await p.locator("article video").nth(2).waitFor({ timeout: 12000 });
    console.log("Video and extension OK");
  } finally {
    console.log(
      (await b.contexts()[0].pages()[0].locator("body").innerText()).slice(
        0,
        220,
      ),
    );
    await b.close();
  }
})();
