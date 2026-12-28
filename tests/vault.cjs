const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(30000);
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    const fill = (name, v) => p.locator("[name=" + name + "]").fill(v);
    await p.goto(process.env.STUDIO_URL);
    await fill("dob", "2020-01-01");
    await fill("pass", "new-password-test");
    await fill("repeat", "new-password-test");
    await btn("Create vault");
    await p.getByText("Adults only", { exact: true }).waitFor();
    assert(
      !(await p.evaluate(() => indexedDB.databases())).some(
        (x) => x.name === "anaaar-akhroot-v1",
      ),
    );
    await p.evaluate(async () => {
      const enc = new TextEncoder();
      const material = await crypto.subtle.importKey(
        "raw",
        enc.encode("legacy-key"),
        "PBKDF2",
        false,
        ["deriveKey"],
      );
      const key = await crypto.subtle.deriveKey(
        {
          name: "PBKDF2",
          iterations: 310000,
          salt: enc.encode("random-salt"),
          hash: "SHA-256",
        },
        material,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt"],
      );
      const iv = crypto.getRandomValues(new Uint8Array(12)),
        cipher = await crypto.subtle.encrypt(
          { name: "AES-GCM", iv },
          key,
          enc.encode("SpicyForge"),
        );
      const verifier = btoa(
        String.fromCharCode(...iv, ...new Uint8Array(cipher)),
      );
      const blob = await (await fetch("./icons/icon-192.png")).blob();
      await new Promise((ok, fail) => {
        const req = indexedDB.open("spicyforge-v1", 1);
        req.onupgradeneeded = () => {
          const row = (s, v) =>
            req.result
              .createObjectStore(s, { keyPath: s === "audit" ? "ts" : "id" })
              .add(v);
          row("settings", {
            id: "app",
            verifier,
            salt: "random-salt",
            adultAttested: true,
            spicyMode: false,
          });
          row("assets", {
            id: "legacy",
            blob,
            prompt: "private caption",
            ts: 1,
            tags: [],
            kind: "image",
            mime: "image/png",
          });
          row("audit", {
            ts: Date.now(),
            promptSnippet: "sensitive",
            reason: "never persist",
          });
          row("characters", {
            id: "a",
            name: "private name",
            systemPrompt: "private profile",
          });
        };
        req.onsuccess = () => {
          req.result.close();
          ok();
        };
        req.onerror = fail;
      });
    });
    await p.reload();
    await fill("dob", "1985-06-02");
    await fill("pass", "legacy-key");
    await btn("Unlock");
    await btn("Gallery");
    await p.getByText("private caption", { exact: true }).waitFor();
    const stored = await p.evaluate(async () => {
      const request = (r) =>
        new Promise((ok, fail) => {
          r.onsuccess = () => ok(r.result);
          r.onerror = fail;
        });
      const db = await request(indexedDB.open("anaaar-akhroot-v1"));
      return JSON.stringify(
        await Promise.all(
          [...db.objectStoreNames].map((s) =>
            request(db.transaction(s).objectStore(s).getAll()),
          ),
        ),
      );
    });
    for (const x of [
      "private caption",
      "private name",
      "sensitive",
      "1985-06",
      "private profile",
    ])
      assert(!stored.includes(x));
    assert(stored.includes("dob-self-declared"));
    await p.reload();
    await fill("pass", "legacy-key");
    await btn("Unlock");
    await btn("Gallery");
    await p.getByText("private caption", { exact: true }).waitFor();
    await btn("Settings");
    const downloading = p.waitForEvent("download");
    await btn("Export encrypted vault");
    const path = await (await downloading).path();
    const q = await browser.newPage();
    await q.goto(process.env.STUDIO_URL);
    await q.getByText("Restore encrypted backup").click();
    await q.fill("[name=birthday]", "1985-06-02");
    await q.locator("[name=backup]").setInputFiles(path);
    await q.fill("[name=password]", "legacy-key");
    await q.getByRole("button", { name: "Restore vault" }).click();
    await q.getByRole("button", { name: "Unlock", exact: true }).waitFor();
    await q.fill("[name=pass]", "legacy-key");
    await q.getByRole("button", { name: "Unlock", exact: true }).click();
    await q.getByRole("button", { name: "Gallery", exact: true }).click();
    await q.getByText("private caption", { exact: true }).waitFor();
    console.log("Encrypted transfer passed");
    console.log("DOB block, migration, encryption, legacy unlock OK");
  } finally {
    await browser.close();
  }
})();
