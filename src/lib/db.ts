import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export interface Character {
  id: string;
  name: string;
  avatarBlobId?: string;
  systemPrompt: string;
  seed?: number;
  loraRef?: string;
  stylePreset?: string;
  createdAt: number;
  spicy: boolean;
}

export interface Message {
  role: "user" | "assistant" | "system";
  text: string;
  assetId?: string;
  ts: number;
}

export interface Session {
  id: string;
  characterId: string;
  messages: Message[];
  updatedAt: number;
}

export interface Asset {
  project?: string;
  id: string;
  blob: Blob;
  kind: "image" | "video";
  mime: string;
  width?: number;
  height?: number;
  durationMs?: number;
  provider: string;
  model: string;
  prompt: string;
  seed?: number;
  ts: number;
  tags: string[];
  favorite?: boolean;
  spicy: boolean;
}

export interface ProviderKey {
  id: string;
  label: string;
  capability: string[];
  tosUrl: string;
  adultAllowed: boolean;
  endpoint: string;
  keyCiphertext: string;
}

export interface Job {
  pending?: { prompt: string; spicy: boolean; clip: boolean; model: string };
  id: string;
  state: "queued" | "running" | "done" | "failed";
  providerId: string;
  requestHash: string;
  assetId?: string;
  progress: number;
  error?: string;
  createdAt: number;
}

export interface Settings {
  id: "app";
  adultAttested: boolean;
  salt?: string;
  verifier?: string;
  spicyMode: boolean;
  proxyUrl?: string;
  theme: "dark" | "light" | "system";
  passphraseHint?: string;
}

export interface AuditEntry {
  ts: number;
  reason: string;
  promptSnippet: string;
}

interface SpicyForgeDB extends DBSchema {
  characters: { key: string; value: Character; indexes: { "by-name": string } };
  sessions: {
    key: string;
    value: Session;
    indexes: { "by-character": string };
  };
  assets: {
    key: string;
    value: Asset;
    indexes: { "by-kind": string; "by-provider": string; "by-ts": number };
  };
  providers: { key: string; value: ProviderKey };
  jobs: { key: string; value: Job };
  settings: { key: string; value: Settings };
  audit: { key: number; value: AuditEntry };
}

const DB_NAME = "spicyforge-v1";
const DB_VERSION = 1;
let dbPromise: Promise<IDBPDatabase<SpicyForgeDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<SpicyForgeDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SpicyForgeDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("characters")) {
          const chars = db.createObjectStore("characters", { keyPath: "id" });
          chars.createIndex("by-name", "name");
        }
        if (!db.objectStoreNames.contains("sessions")) {
          const sess = db.createObjectStore("sessions", { keyPath: "id" });
          sess.createIndex("by-character", "characterId");
        }
        if (!db.objectStoreNames.contains("assets")) {
          const assets = db.createObjectStore("assets", { keyPath: "id" });
          assets.createIndex("by-kind", "kind");
          assets.createIndex("by-provider", "provider");
          assets.createIndex("by-ts", "ts");
        }
        if (!db.objectStoreNames.contains("providers")) {
          db.createObjectStore("providers", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("jobs")) {
          db.createObjectStore("jobs", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("audit")) {
          db.createObjectStore("audit", { keyPath: "ts" });
        }
      },
    });
  }
  return dbPromise;
}

export async function getSettings(): Promise<Settings> {
  const db = await getDB();
  const s = await db.get("settings", "app");
  return (
    s || { id: "app", adultAttested: false, spicyMode: true, theme: "dark" }
  );
}

export async function saveSettings(
  partial: Partial<Settings>,
): Promise<Settings> {
  const db = await getDB();
  const current = await getSettings();
  const next = { ...current, ...partial, id: "app" as const };
  await db.put("settings", next);
  return next;
}

export async function logAudit(reason: string, promptSnippet: string) {
  const db = await getDB();
  const tx = db.transaction("audit", "readwrite");
  const last = await tx.store.openCursor(null, "prev");
  await tx.store.add({
    ts: Math.max(Date.now(), (last?.key ?? 0) + 1),
    reason,
    promptSnippet: promptSnippet.slice(0, 200),
  });
  await tx.done;
}
