export const dayUTC = (time = Date.now()) =>
  new Date(time).toISOString().slice(0, 10);
export type Usage = {
  id: string;
  provider: string;
  dateUTC: string;
  count: number;
  lastUsed: number;
};
export function nextUsage(
  provider: string,
  previous?: Usage,
  time = Date.now(),
): Usage {
  const dateUTC = dayUTC(time),
    id = provider + ":" + dateUTC;
  return {
    id,
    provider,
    dateUTC,
    count: (previous?.id === id ? previous.count : 0) + 1,
    lastUsed: time,
  };
}
export const auditEvent = (
  provider: string,
  task: string,
  result: "allowed" | "blocked",
) => ({ id: crypto.randomUUID(), provider, task, result, ts: Date.now() });
