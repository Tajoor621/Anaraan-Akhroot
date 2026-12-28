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
    const assert = require("node:assert");
    p.setDefaultTimeout(18000);
    const calls = [];
    await p.route("https://gen.pollinations.ai/**", (r) => {
      const req = r.request();
      calls.push(req);
      if (calls.length === 1) return r.fulfill({ status: 401 });
      if (req.url().includes("/video/"))
        return r.fulfill({
          path: process.env.TEST_VIDEO,
          contentType: "video/webm",
        });
      return r.fulfill({
        body: fs.readFileSync("public/icons/icon-192.png"),
        contentType: "image/png",
      });
    });
    await p.route("https://enter.pollinations.ai/authorize**", (r) => {
      const q = new URL(r.request().url()).searchParams;
      assert.equal(q.get("scope"), "generate");
      assert(q.get("code_challenge"));
      return r.fulfill({
        status: 302,
        headers: {
          location:
            q.get("redirect_uri") + "?code=test&state=" + q.get("state"),
        },
      });
    });
    await p.route("https://enter.pollinations.ai/api/oauth/token", (r) => {
      assert(r.request().postData().includes("code_verifier="));
      return r.fulfill({ json: { access_token: "sk_test-only-key" } });
    });
    await btn("Settings");
    await p.getByLabel("Zero-cost mode").click();
    await btn("Generate");
    await p.locator("textarea:visible").fill("pink sunset");
    await btn("Connect Pollinations · API key →");
    assert.equal(
      await p.getByLabel("Provider", { exact: true }).inputValue(),
      "pollinations",
    );

    await p.locator("form input[type=checkbox]").check();
    await btn("Connect Pollinations");
    await pass();
    await btn("Unlock");
    await p.getByText(/Pollinations connected/).waitFor();
    assert.equal(
      await p.locator("textarea:visible").inputValue(),
      "pink sunset",
    );
    const consent = p.locator("form input[type=checkbox]").last();
    await consent.check();
    await btn("Generate image");
    await p.getByText(/rejected the key/).waitFor();
    await consent.check();
    await btn("Generate image");
    await p.locator("article img").first().waitFor();
    await btn("Generate");
    await btn("Text → Video");
    await consent.check();
    await btn("Create animated clip");
    await p.locator("article video").first().waitFor();
    assert.equal(calls.length, 3);
    if (process.env.TEST_VIDEO) {
      await btn("Generate");
      await btn("AI video · Paid");
      await consent.check();
      await btn("Generate paid video");
      assert.equal(calls.length, 3);
      await p.locator("form input[type=checkbox]").first().check();
      await btn("Generate paid video");
      await p.locator("article video").nth(1).waitFor();
      assert(calls[3].url().includes("/video/"));
    }
    for (const req of calls) {
      assert.equal(req.headers().authorization, "Bearer sk_test-only-key");
      assert(!req.url().includes("test-only-key"));
    }
    console.log("Key setup, image, animation and credit controls passed");
  } finally {
    await b.close();
  }
})();
