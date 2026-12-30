const { spawn } = require("node:child_process");
const fs = require("node:fs");
async function run() {
  const { preview } = await import("vite");
  const base = fs.readFileSync("dist/manifest.webmanifest", "utf8");
  const server = await preview({
    base: JSON.parse(base).scope,
    preview: { port: 4193, strictPort: true },
  });
  process.env.STUDIO_URL = new URL(
    JSON.parse(base).scope,
    "http://localhost:4193",
  ).href;
  process.env.TEST_VIDEO ||= require("node:path").resolve("tests/sample.webm");
  try {
    for (const name of [
      "vault",
      "gpu",
      "dashboard",
      "mobile",
      "files",
      "pollinations",
      "prompt",
      "portrait",
      "remix",
      "enhance",
      "templates",
    ]) {
      console.log("Running", name);
      await new Promise((ok, fail) =>
        spawn(process.execPath, ["tests/" + name + ".cjs"], {
          stdio: "inherit",
        }).once("exit", (code) =>
          code === 0 ? ok() : fail(Error(name + " failed")),
        ),
      );
    }
  } finally {
    server.httpServer.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
