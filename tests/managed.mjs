import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const server = await preview({
  base: "/",
  build: { outDir: "dist-managed" },
  preview: { port: 4195, strictPort: true },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const p = await browser.newPage({
    serviceWorkers: "block",
    viewport: { width: 375, height: 812 },
  });
  p.setDefaultTimeout(12000);
  const calls = [],
    outside = [];
  p.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      !r.url().startsWith("http://localhost:4195/")
    )
      outside.push(r.url());
  });
  await p.route("**/studio/**", (r) => {
    const req = r.request();
    assert.equal(req.headers().authorization, "Bearer member-token");
    if (req.method() === "GET")
      return r.fulfill({
        json: {
          dateUTC: new Date().toISOString().slice(0, 10),
          horde: { used: 0 },
          cloudflare: { remaining: 2, total: 3 },
        },
      });
    const body = req.postDataJSON();
    calls.push(body);
    return r.fulfill({
      json: body.jobId
        ? {
            provider: "horde",
            mime: "image/webp",
            imageBase64: fs.readFileSync("public/icons/icon-192.png", "base64"),
          }
        : { jobId: "mock.adult.1.sig", provider: "horde" },
    });
  });
  const btn = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("http://localhost:4195/");
  for (const [name, value] of Object.entries({
    dob: "1990-01-01",
    pass: "1234567890xx",
    repeat: "1234567890xx",
  }))
    await p.locator("[name=" + name + "]").fill(value);
  await btn("Create vault");
  await p.getByText(/Today’s free capacity/).click();
  await p.getByLabel("Member ID").fill("alice");
  await p.getByLabel("Private invitation token").fill("member-token");
  await btn("Connect studio");
  await p.getByText(/2\/3 studio/).waitFor();
  const generate = async (prompt) => {
    await p.locator("textarea:visible").fill(prompt);
    for (const checkbox of await p.locator("form input[type=checkbox]").all())
      await checkbox.check();
    await btn("Generate image");
  };
  await generate("minor");
  await p.getByText(/blocked by/).waitFor();
  assert.equal(calls.length, 0);
  await generate("fictional adult at the beach");
  await p.locator("article img").first().waitFor();
  assert.equal(calls[0].tier, "adult");
  assert.equal(calls[0].userId, "alice");
  assert.equal(calls.length, 2);
  assert.deepEqual(outside, []);
  console.log(
    "Managed membership, capacity, preflight and queue delivery passed",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
