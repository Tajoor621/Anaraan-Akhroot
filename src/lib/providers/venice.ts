import type { GenerationProvider, GenerationRequest, JobStatus } from './types';

export const veniceProvider: GenerationProvider = {
  id: 'venice',
  label: 'Venice.ai (adult models)',
  capabilities: ['t2i', 'i2i'],
  adultAllowed: true,
  tosUrl: 'https://venice.ai/terms',

  async submit(req: GenerationRequest, apiKey: string, proxyUrl?: string) {
    const target = 'https://api.venice.ai/api/v1/image/generate';
    const url = proxyUrl || target;

    const body = {
      model: req.spicy ? 'lustify-v1' : 'default',
      prompt: req.prompt,
      negative_prompt: req.negativePrompt || '',
      width: req.width || 1024,
      height: req.height || 1024,
      seed: req.seed,
      safe_mode: false,
    };

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (proxyUrl) {
      headers['X-Target-URL'] = target;
      headers['X-Provider-Key'] = apiKey;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Provider error ${res.status}: ${text.slice(0, 200)}`);
    }

    const data = await res.json();
    const jobId = data.id || data.job_id || crypto.randomUUID();
    if (data.images?.[0] || data.url) {
      const img = data.images?.[0] || data.url;
      sessionStorage.setItem(`job:${jobId}`, JSON.stringify({ state: 'done', assetUrl: img }));
    }
    return { jobId };
  },

  async poll(jobId: string): Promise<JobStatus> {
    const cached = sessionStorage.getItem(`job:${jobId}`);
    if (cached) return JSON.parse(cached);
    return { state: 'running', progress: 0.5 };
  },
};
