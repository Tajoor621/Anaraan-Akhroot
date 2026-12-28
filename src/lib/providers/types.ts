export type Capability = "t2i" | "i2i" | "t2v" | "i2v" | "extend" | "chat";

export interface GenerationRequest {
  capability: Capability;
  prompt: string;
  negativePrompt?: string;
  refImageBlob?: Blob;
  seed?: number;
  width?: number;
  height?: number;
  durationSec?: number;
  motionStrength?: number;
  spicy: boolean;
  params?: Record<string, unknown>;
}

export interface JobStatus {
  message?: string;
  state: "queued" | "running" | "done" | "failed";
  progress?: number;
  assetUrl?: string;
  assetBlob?: Blob;
  error?: string;
  width?: number;
  height?: number;
}

export interface GenerationProvider {
  id: string;
  label: string;
  capabilities: Capability[];
  adultAllowed: boolean | "model-dependent";
  tosUrl: string;
  maxDurationSec?: number;
  submit(
    req: GenerationRequest,
    apiKey: string,
    proxyUrl?: string,
  ): Promise<{ jobId: string }>;
  poll(jobId: string, apiKey: string, proxyUrl?: string): Promise<JobStatus>;
  cancel?(jobId: string, apiKey: string): Promise<void>;
}
