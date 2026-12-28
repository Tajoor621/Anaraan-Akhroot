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
    await p.goto(process.env.STUDIO_URL || "http://localhost:4173/spicyforge/");
    await fill("dob", "1990-01-01");
    await pass();
    await fill("repeat", "1234567890xx");
    await btn("Create vault");
    const assert = require("node:assert");
    await p
      .locator("select")
      .filter({ has: p.locator("option[value=pollinations-free]") })
      .selectOption("pollinations-free");
    const requests = [];
    await p.route("https://image.pollinations.ai/**", (r) => {
      requests.push(r.request());
      return requests.length === 1
        ? r.fulfill({ status: 503, body: "busy" })
        : r.fulfill({
            body: fs.readFileSync("public/icons/icon-192.png"),
            contentType: "image/png",
          });
    });
    const generate = async (prompt) => {
      await p.locator("textarea:visible").fill(prompt);
      await p.locator("form input[type=checkbox]").first().check();
      await p.locator("form input[type=checkbox]").last().check();
      await btn("Generate image");
    };
    await generate("minor");
    await p.getByText(/blocked by/).waitFor();
    assert.equal(requests.length, 0);
    const prompt = "white flowers / blue & gold? #1";
    await generate(prompt);
    await p.getByText(/at capacity/).waitFor();
    await generate(prompt);
    await p.locator("article img").waitFor();
    assert.equal(requests.length, 2);
    const url = new URL(requests[1].url());
    assert.equal(decodeURIComponent(url.pathname), "/prompt/" + prompt);
    assert.equal(url.searchParams.get("width"), "768");
    assert.equal(url.searchParams.get("height"), "768");
    assert(!requests[1].headers().authorization);
    assert(
      !(await p.evaluate(() =>
        JSON.stringify(sessionStorage).includes("pollinations.ai"),
      )),
    );
    console.log("Pollinations safety, capacity, URL and Gallery passed");
  } finally {
    await b.close();
  }
})();
