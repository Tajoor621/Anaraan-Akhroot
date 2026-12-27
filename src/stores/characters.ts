import { create } from "zustand";
import { getDB, type Character } from "../lib/db";
import { v4 as uuid } from "uuid";

interface CharactersState {
  list: Character[];
  loaded: boolean;
  load: () => Promise<void>;
  create: (partial: Omit<Character, "id" | "createdAt">) => Promise<Character>;
  update: (id: string, partial: Partial<Character>) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const useCharacters = create<CharactersState>((set, get) => ({
  list: [],
  loaded: false,
  load: async () => {
    const db = await getDB();
    const list = await db.getAll("characters");
    list.sort((a, b) => b.createdAt - a.createdAt);
    set({ list, loaded: true });
  },
  create: async (partial) => {
    const db = await getDB();
    const character: Character = {
      ...partial,
      id: uuid(),
      createdAt: Date.now(),
      spicy: partial.spicy ?? true,
    };
    await db.put("characters", character);
    set({ list: [character, ...get().list] });
    return character;
  },
  update: async (id, partial) => {
    const db = await getDB();
    const existing = await db.get("characters", id);
    if (!existing) return;
    const next = { ...existing, ...partial };
    await db.put("characters", next);
    set({ list: get().list.map((c) => (c.id === id ? next : c)) });
  },
  remove: async (id) => {
    const db = await getDB();
    await db.delete("characters", id);
    set({ list: get().list.filter((c) => c.id !== id) });
  },
}));
