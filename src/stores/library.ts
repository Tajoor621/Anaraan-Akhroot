import { create } from "zustand";
import {
  getDB,
  type Job,
  type Asset,
  type Session,
  type ProviderKey,
} from "../lib/db";
export const useLibrary = create<{
  jobs: Job[];
  assets: Asset[];
  sessions: Session[];
  providers: ProviderKey[];
  refreshJobs: () => Promise<void>;
  refresh: () => Promise<void>;
}>((set) => ({
  jobs: [],
  assets: [],
  sessions: [],
  providers: [],
  async refreshJobs() {
    const jobs = await (await getDB()).getAll("jobs");
    set({ jobs });
  },
  async refresh() {
    const db = await getDB();
    const [assets, sessions, providers, jobs] = await Promise.all([
      db.getAll("assets"),
      db.getAll("sessions"),
      db.getAll("providers"),
      db.getAll("jobs"),
    ]);
    set({
      assets: assets.sort((a, b) => b.ts - a.ts),
      sessions,
      providers,
      jobs,
    });
  },
}));
