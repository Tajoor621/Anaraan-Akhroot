import { wan } from "./wan";
import { comfy } from "./comfy";
import { routes } from "../studio";
import { guest, horde } from "./horde";
import { pollinationsKeyProvider, pollinationsProvider } from "./pollinations";
import { remote } from "./remote";
import type { GenerationProvider } from "./types";
import { veniceProvider } from "./venice";

const localWebGPU: GenerationProvider = {
  id: "local-webgpu",
  label: "Coming soon · Device WebGPU",
  capabilities: ["t2i"],
  adultAllowed: true,
  tosUrl: "https://huggingface.co/docs/transformers.js",
  async submit() {
    throw new Error(
      "Local WebGPU path coming in next phase. Use a BYOK provider for now.",
    );
  },
  async poll() {
    return { state: "failed", error: "Local path not yet implemented" };
  },
};

const providers: Record<string, GenerationProvider> = {
  ...Object.fromEntries(routes.map((p) => [p.id, p])),
  [wan.id]: wan,
  comfy,
  [guest.id]: guest,
  horde: horde(true),
  [pollinationsProvider.id]: pollinationsProvider,
  [pollinationsKeyProvider.id]: pollinationsKeyProvider,
  venice: veniceProvider,
  fal: remote(true),
  replicate: remote(false),
  "local-webgpu": localWebGPU,
};

export function getProvider(id: string): GenerationProvider | undefined {
  return providers[id];
}

export function listProviders(): GenerationProvider[] {
  return Object.values(providers);
}
