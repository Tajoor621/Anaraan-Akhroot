import type { GenerationProvider, JobStatus } from "./providers/types";
export const managed = import.meta.env.VITE_STUDIO === "true";
let session: { userId: string; token: string } | undefined;
export function identify(userId: string, token: string) {
  session = { userId, token };
}
export const signedIn = () => !!session;
export function disconnect() {
  session = undefined;
}
export async function studioCall(body?: object) {
  if (!managed || !session)
    throw Error("Connect your studio membership first.");
  const { userId, token } = session;
  const response = await fetch(
    body
      ? "/studio/generate"
      : "/studio/quota?userId=" + encodeURIComponent(userId),
    {
      signal: AbortSignal.timeout(body ? 90000 : 12000),
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      ...(body
        ? {
            method: "POST",
            body: JSON.stringify({
              ...body,
              userId,
              adultVerified: true,
              consent: true,
            }),
          }
        : {}),
    },
  );
  if (session?.token !== token || session.userId !== userId)
    throw Error("Studio session changed.");
  const data = await response.json();
  if (!response.ok)
    throw Error(
      data.error === "quota_exhausted"
        ? "Daily studio capacity exhausted. Try local tools or check after 00:00 UTC."
        : data.error || "Studio unavailable",
    );
  return data;
}
const ready = new Map<string, JobStatus>();
function result(data: any): JobStatus {
  if (data.jobId)
    return {
      state: "queued",
      message:
        "AI Horde queue · " +
        Math.ceil((data.wait || 0) / 60) +
        " min estimated",
    };
  if (!data.imageBase64 || !/^image\/(jpeg|webp)$/.test(data.mime))
    throw Error("Invalid studio result");
  const bytes = Uint8Array.from(atob(data.imageBase64), (c) => c.charCodeAt(0));
  return {
    state: "done",
    assetBlob: new Blob([bytes], { type: data.mime }),
    provider: data.provider,
  };
}
export function studioProvider(route: string): GenerationProvider {
  return {
    id: "studio-" + route,
    label:
      route === "auto"
        ? "Studio · Free automatic"
        : route === "cloudflare"
          ? "Cloudflare · Normal"
          : "AI Horde · Studio queue",
    capabilities: ["t2i"],
    adultAllowed: route !== "cloudflare",
    tosUrl: "https://aihorde.net/terms",
    async submit(req) {
      if (req.refImageBlob || req.capability !== "t2i")
        throw Error("Uploads stay on device.");
      const data = await studioCall({
        task: "text2img",
        tier: req.spicy ? "adult" : "normal",
        prompt: req.prompt,
        provider: route,
        seed: req.seed,
        size: req.width,
        model: req.params?.model,
      });
      window.dispatchEvent(new Event("studio-usage"));
      if (data.jobId) return { jobId: data.jobId };
      const jobId = crypto.randomUUID();
      ready.set(jobId, result(data));
      setTimeout(() => ready.delete(jobId), 60000);
      return { jobId };
    },
    async poll(jobId) {
      const immediate = ready.get(jobId);
      if (immediate) {
        ready.delete(jobId);
        return immediate;
      }
      return result(
        await studioCall({ jobId, task: "text2img", tier: "normal" }),
      );
    },
  };
}
export const routes = ["auto", "horde", "cloudflare"].map(studioProvider);
