import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
const dir = "public/runtime/";
mkdirSync(dir, { recursive: true });
const src = "node_modules/@ffmpeg/core/dist/esm/ffmpeg-core";
copyFileSync(src + ".js", dir + "ffmpeg-core.js");
const bytes = readFileSync(src + ".wasm");
for (let i = 0; i < 2; i++)
  writeFileSync(
    dir + "part" + i + ".bin",
    bytes.subarray(i * 20000000, i === 0 ? 20000000 : undefined),
  );
