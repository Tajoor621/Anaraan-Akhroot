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
  refresh: () => Promise<void>;
}>((set) => ({
  jobs: [],
  assets: [],
  sessions: [],
  providers: [],
  async refresh() {
    const db = await getDB();
    const [assets, sessions, providers, jobs] = await Promise.all([
      db.getAllFromIndex("assets", "by-ts"),
      db.getAll("sessions"),
      db.getAll("providers"),
      db.getAll("jobs"),
    ]);
    set({ assets: assets.reverse(), sessions, providers, jobs });
  },
}));
