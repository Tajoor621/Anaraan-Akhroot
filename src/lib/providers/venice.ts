import type { GenerationProvider, GenerationRequest } from "./types";
import { api } from "./remote";
const endpoint = "https://api.venice.ai/api/v1/image/generate";
const payload = (req: GenerationRequest) => ({
  model: req.spicy ? "lustify-v1" : "z-image-turbo",
  prompt: req.prompt,
  width: 1024,
  height: 1024,
  safe_mode: !req.spicy,
  format: "png",
});
const results = new Map<string, string>();
export const veniceProvider: GenerationProvider = {
  id: "venice",
  label: "Venice",
  capabilities: ["t2i"],
  adultAllowed: "model-dependent",
  tosUrl: "https://venice.ai/terms",
  async submit(req, key) {
    const data = await api(endpoint, "Bearer " + key, payload(req));
    const image = data.images?.[0] ?? data.url;
    if (!image) throw Error("No image returned");
    const jobId = crypto.randomUUID();
    results.set(
      jobId,
      /^(https:|data:)/.test(image) ? image : "data:image/png;base64," + image,
    );
    return { jobId };
  },
  async poll(jobId) {
    const assetUrl = results.get(jobId);
    results.delete(jobId);
    return assetUrl ? { state: "done", assetUrl } : { state: "failed" };
  },
};
