// Local utility for the computer that runs ComfyUI. Never bundled in the PWA.
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { access, mkdir, stat, statfs, link, unlink } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

const repo =
  "Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/5df3a4a3ed0628002308022198249dbbbd045d09/split_files";
const files = [
  [
    "image",
    "checkpoints/sd_xl_base_1.0.safetensors",
    6938078334,
    "31e35c80fc4829d14f90153f4c74cd59c90b779f6afe05a74cd6120b893f7e5b",
    "stabilityai/stable-diffusion-xl-base-1.0/resolve/462165984030d82259a11f4367a4eed129e94a7b/sd_xl_base_1.0.safetensors",
  ],
  [
    "video",
    "diffusion_models/wan2.2_ti2v_5B_fp16.safetensors",
    9999658848,
    "456f901338bd9eadbded3828b819109a9b68e8a525ca5cf8d0049a69fcfeca1e",
  ],
  [
    "video",
    "text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors",
    6735906897,
    "c3355d30191f1f066b26d93fba017ae9809dce6c627dda5f6a66eaa651204f68",
  ],
  [
    "video",
    "vae/wan2.2_vae.safetensors",
    1409400960,
    "e40321bd36b9709991dae2530eb4ac303dd168276980d3e9bc4b6e2b75fed156",
  ],
];
async function verify(path, size, sha) {
  if ((await stat(path)).size !== size)
    throw Error("Unexpected file size at " + path);
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  if (hash.digest("hex") !== sha) throw Error("Checksum mismatch at " + path);
}
async function run() {
  const [root, mode = "all", flag] = process.argv.slice(2);
  if (
    !root ||
    !["all", "video", "image"].includes(mode) ||
    (flag && flag !== "--download")
  )
    throw Error(
      "Usage: npm run models -- /path/to/ComfyUI [all|image|video] [--download]",
    );
  await access(resolve(root, "main.py"));
  const dir = resolve(root, "models");
  const selected = files.filter(([kind]) => mode === "all" || mode === kind);
  const missing = [];
  for (const file of selected) {
    const [, relative, size, sha] = file,
      path = resolve(dir, relative);
    try {
      await verify(path, size, sha);
      console.log("Verified", relative);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      missing.push(file);
      console.log("Missing", relative);
    }
  }
  const bytes = missing.reduce((sum, item) => sum + item[2], 0);
  console.log("Required downloads", (bytes / 1e9).toFixed(2), "GB");
  if (!missing.length) return;
  if (!flag) {
    process.exitCode = 1;
    return;
  }
  const disk = await statfs(dir);
  if (disk.bavail * disk.bsize < bytes) throw Error("Insufficient disk space");
  for (const [, relative, size, sha, url] of missing) {
    const path = resolve(dir, relative),
      temp = path + "." + process.pid + ".part";
    await mkdir(dirname(path), { recursive: true });
    console.log("Downloading", relative);
    const res = await fetch(
      "https://huggingface.co/" + (url || repo + "/" + relative),
    );
    if (!res.ok || !res.body)
      throw Error("Model download failed with HTTP " + res.status);
    const output = createWriteStream(temp, { flags: "wx" });
    let created = false;
    output.once("open", () => {
      created = true;
    });
    try {
      await pipeline(Readable.fromWeb(res.body), output);
      await verify(temp, size, sha);
      await link(temp, path);
      console.log("Installed", relative);
    } finally {
      if (created) await unlink(temp);
    }
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
