import { create } from 'zustand';
import { getSettings, saveSettings, type Settings } from '../lib/db';

interface SettingsState extends Settings {
  loaded: boolean;
  sessionKey: CryptoKey | null;
  load: () => Promise<void>;
  attestAdult: () => Promise<void>;
  setSpicyMode: (on: boolean) => Promise<void>;
  setSessionKey: (key: CryptoKey | null) => void;
  setProxyUrl: (url: string) => Promise<void>;
}

export const useSettings = create<SettingsState>((set, get) => ({
  id: 'app',
  adultAttested: false,
  spicyMode: true,
  theme: 'dark',
  loaded: false,
  sessionKey: null,
  load: async () => {
    const s = await getSettings();
    set({ ...s, loaded: true });
  },
  attestAdult: async () => {
    const next = await saveSettings({ adultAttested: true, spicyMode: true });
    set({ ...next });
  },
  setSpicyMode: async (on: boolean) => {
    const next = await saveSettings({ spicyMode: on });
    set({ ...next });
  },
  setSessionKey: (key) => set({ sessionKey: key }),
  setProxyUrl: async (url: string) => {
    const next = await saveSettings({ proxyUrl: url || undefined });
    set({ ...next });
  },
}));
