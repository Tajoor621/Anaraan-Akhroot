import { create } from "zustand";
import { getSettings, saveSettings, type Settings } from "../lib/db";

interface SettingsState extends Settings {
  loaded: boolean;
  sessionKey: CryptoKey | null;
  load: () => Promise<void>;
  setSpicyMode: (on: boolean) => Promise<void>;
  setSessionKey: (key: CryptoKey | null) => void;
}

export const useSettings = create<SettingsState>((set) => ({
  id: "app",
  zeroCost: true,
  spicyMode: true,
  theme: "dark",
  loaded: false,
  sessionKey: null,
  load: async () => {
    const s = await getSettings();
    set({ ...s, loaded: true });
  },
  setSpicyMode: async (on: boolean) => {
    const next = await saveSettings({ spicyMode: on });
    set({ ...next });
  },
  setSessionKey: (key) => set({ sessionKey: key }),
}));
