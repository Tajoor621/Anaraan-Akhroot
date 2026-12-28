import type { GenerationProvider, GenerationRequest, JobStatus } from "./types";
export function dataURL(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Cannot read media"));
    reader.readAsDataURL(blob);
  });
}
export async function api(url: string, authorization: string, body?: unknown) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(60000),
    redirect: "error",
    cache: "no-store",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
    },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
  if (!response.ok)
    throw Error(
      "Provider returned HTTP " +
        response.status +
        ". Check key, model, policy and credits.",
    );
  return response.json();
}
const falBase = "https://queue.fal.run/";
const replicateBase = "https://api.replicate.com/v1/";
const falModels = ["fal-ai/flux/dev", "fal-ai/wan/v2.2-5b/image-to-video"];
const replicateModels = [
  "black-forest-labs/flux-schnell",
  "wan-video/wan-2.2-i2v-fast",
];
export function remote(fal: boolean): GenerationProvider {
  return {
    id: fal ? "fal" : "replicate",
    label: fal ? "fal.ai" : "Replicate",
    capabilities: ["t2i", "i2v"],
    adultAllowed: "model-dependent",
    tosUrl: fal ? "https://fal.ai/terms" : "https://replicate.com/terms",
    async submit(req: GenerationRequest, key) {
      const video = req.capability === "i2v";
      const model = (fal ? falModels : replicateModels)[Number(video)];
      const input = {
        prompt: req.prompt,
        seed: req.seed,
        ...(fal
          ? video
            ? { negative_prompt: req.negativePrompt }
            : {
                image_size: { width: req.width, height: req.height },
                enable_safety_checker: true,
              }
          : { disable_safety_checker: false }),
        ...(req.refImageBlob
          ? { [fal ? "image_url" : "image"]: await dataURL(req.refImageBlob) }
          : {}),
      };
      const result = fal
        ? await api(falBase + model, "Key " + key, input)
        : await api(
            replicateBase + "models/" + model + "/predictions",
            "Bearer " + key,
            { input },
          );
      const id = fal ? result.request_id : result.id;
      if (!id) throw Error("Missing job ID");
      return { jobId: JSON.stringify([model, id]) };
    },
    async poll(job, key): Promise<JobStatus> {
      const [model, id] = JSON.parse(job);
      const url =
        falBase +
        model.split("/").slice(0, 2).join("/") +
        "/requests/" +
        encodeURIComponent(id);
      const status = fal
        ? await api(url + "/status", "Key " + key)
        : await api(
            replicateBase + "predictions/" + encodeURIComponent(id),
            "Bearer " + key,
          );
      if (["failed", "canceled", "FAILED", "aborted"].includes(status.status))
        return { state: "failed" };
      if (!["COMPLETED", "succeeded"].includes(status.status))
        return { state: "running" };
      const result = fal ? await api(url, "Key " + key) : status;
      const assetUrl = fal
        ? (result.video?.url ?? result.images?.[0]?.url)
        : Array.isArray(result.output)
          ? result.output[0]
          : result.output;
      return assetUrl ? { state: "done", assetUrl } : { state: "failed" };
    },
  };
}
