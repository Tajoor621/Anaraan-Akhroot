const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 375, height: 812 },
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(16000);
    const graphs = [],
      external = [];
    let uploads = 0,
      ready = false,
      polls = 0;
    const info = Object.fromEntries(
      [
        "ModelSamplingSD3",
        "CLIPTextEncode",
        "LoadImage",
        "Wan22ImageToVideoLatent",
        "KSampler",
        "VAEDecode",
        "CreateVideo",
        "SaveVideo",
        "SaveImage",
      ].map((n) => [n, {}]),
    );
    for (const [node, field, file] of [
      ["UNETLoader", "unet_name", "wan2.2_ti2v_5B_fp16.safetensors"],
      ["VAELoader", "vae_name", "wan2.2_vae.safetensors"],
      ["CLIPLoader", "clip_name", "umt5_xxl_fp8_e4m3fn_scaled.safetensors"],
      [
        "CheckpointLoaderSimple",
        "ckpt_name",
        process.env.VITE_COMFY_CHECKPOINT || "sd_xl_base_1.0.safetensors",
      ],
    ])
      info[node] = { input: { required: { [field]: [[file]] } } };
    const gpu = process.env.VITE_COMFY_ORIGIN || "http://127.0.0.1:8188";
    p.on("request", (r) => {
      if (
        /^https?:/.test(r.url()) &&
        ![gpu, new URL(process.env.STUDIO_URL).origin].includes(
          new URL(r.url()).origin,
        )
      )
        external.push(r.url());
    });
    await p.route(gpu + "/**", (r) => {
      const url = new URL(r.request().url()),
        path = url.pathname;
      const json = (data) => r.fulfill({ json: data });
      if (path === "/object_info") return json(ready ? info : {});
      if (path === "/upload/image") {
        uploads++;
        return json({ name: "ref.png" });
      }
      if (path === "/prompt") {
        graphs.push(r.request().postDataJSON().prompt);
        return json({ prompt_id: "job" + graphs.length });
      }
      if (path.startsWith("/history/")) {
        const id = path.split("/").pop();
        if (id === "job3" && polls++ === 0) return json({});
        const video = !!graphs[Number(id.slice(3)) - 1][13];
        return json({
          [id]: {
            outputs: {
              [video ? "13" : "7"]: {
                images: [
                  {
                    filename: video ? "clip.webm" : "photo.png",
                    subfolder: "",
                    type: "output",
                  },
                ],
              },
            },
          },
        });
      }
      if (path === "/view")
        return url.searchParams.get("filename") === "clip.webm"
          ? r.fulfill({
              path: process.env.TEST_VIDEO,
              contentType: "video/webm",
            })
          : r.fulfill({
              path: "public/icons/icon-192.png",
              contentType: "image/png",
            });
      return r.abort();
    });
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    const select = (id) =>
      p
        .getByRole("combobox", { name: "Provider", exact: true })
        .selectOption(id);
    const render = async (name, text) => {
      await p.locator("textarea:visible").fill(text);
      for (const box of await p.locator("form input[type=checkbox]").all())
        await box.check();
      await btn(name);
    };
    await p.goto(process.env.STUDIO_URL);
    await p.fill("[name=dob]", "1990-01-01");
    for (const n of ["pass", "repeat"])
      await p.fill("[name=" + n + "]", "passphrase-abcdef");
    await btn("Create vault");
    await btn("Text → Video");
    await btn("AI video · GPU");
    await render("Generate GPU video", "flowers in the wind");
    await p.getByText(/Missing in ComfyUI/).waitFor();
    assert.equal(graphs.length + uploads, 0);
    ready = true;
    await btn("Text to photo");
    await select("comfy");
    await btn("Check engine");
    await p.getByText(/Required model files/).waitFor();
    await render("Generate image", "botanical landscape");
    await p.locator("article img").first().waitFor();
    await btn("Generate");
    await btn("Photo to photo");
    await p.getByLabel(/Synthetic reference/).selectOption({ index: 1 });
    await render("Restyle photo", "golden afternoon");
    await p.locator("article img").nth(1).waitFor();
    assert.equal(graphs[1][4].class_type, "VAEEncode");
    await btn("Generate");
    await btn("Text → Video");
    await btn("AI video · GPU");
    await p.getByLabel(/Clip length/).selectOption("5");
    await render("Generate GPU video", "clouds drifting");
    await p.getByText(/Queued in ComfyUI/).waitFor();
    await p.reload();
    await p.fill("[name=pass]", "passphrase-abcdef");
    await btn("Unlock");
    await btn("Check & save result");
    await p.locator("article video").first().waitFor();
    assert.equal(graphs.length, 3);
    assert.equal(graphs[2][9].inputs.start_image, undefined);
    assert.equal(graphs[2][9].inputs.length, 121);
    await btn("Generate");
    await btn("Image to video");
    await select("comfy-wan");
    await p.getByLabel(/Generated reference/).selectOption({ index: 2 });
    await render("Animate photo", "gentle breeze");
    await p.locator("article video").nth(1).waitFor();
    assert.equal(graphs[3][9].inputs.length, 49);
    assert.deepEqual(graphs[3][9].inputs.start_image, ["8", 0]);
    assert.equal(uploads, 2);
    assert.deepEqual(external, []);
    console.log(
      "GPU adapter fixtures passed for t2i, i2i, t2v, i2v, missing models and queue recovery",
    );
  } finally {
    await browser.close();
  }
})();
