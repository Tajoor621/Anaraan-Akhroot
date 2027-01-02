const { spawn } = require("node:child_process");
const fs = require("node:fs");
async function run() {
  const { preview, build } = await import("vite");
  const base = fs.readFileSync("dist/manifest.webmanifest", "utf8");
  const server = await preview({
    base: JSON.parse(base).scope,
    preview: { port: 4193, strictPort: true },
  });
  // Preserve optional funded-provider regression coverage outside the release artifact.
  const scope = JSON.parse(base).scope;
  process.env.VITE_ALLOW_PAID = "true";
  await build({ base: scope, build: { outDir: "dist-compat" } });
  const compat = await preview({
    base: scope,
    build: { outDir: "dist-compat" },
    preview: { port: 4194, strictPort: true },
  });
  const release = new URL(JSON.parse(base).scope, "http://localhost:4193").href;
  process.env.TEST_VIDEO ||= require("node:path").resolve("tests/sample.webm");
  try {
    for (const name of [
      "strict",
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
      process.env.STUDIO_URL = ["mobile", "prompt"].includes(name)
        ? new URL(scope, "http://localhost:4194").href
        : release;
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
    compat.httpServer.close();
    server.httpServer.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
