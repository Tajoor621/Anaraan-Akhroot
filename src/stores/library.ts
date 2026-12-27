import { create } from "zustand";
import { getDB, type Asset, type Session, type ProviderKey } from "../lib/db";
export const useLibrary = create<{
  assets: Asset[];
  sessions: Session[];
  providers: ProviderKey[];
  refresh: () => Promise<void>;
}>((set) => ({
  assets: [],
  sessions: [],
  providers: [],
  async refresh() {
    const db = await getDB();
    const [assets, sessions, providers] = await Promise.all([
      db.getAllFromIndex("assets", "by-ts"),
      db.getAll("sessions"),
      db.getAll("providers"),
    ]);
    set({ assets: assets.reverse(), sessions, providers });
  },
}));
