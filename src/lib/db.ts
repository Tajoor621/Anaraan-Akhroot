import { openDB,deleteDB,type IDBPDatabase } from "idb";

export interface Character {
  history?:string[];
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
  provenance?:{model:string;version:string;settings:Record<string,unknown>}; synthetic?:boolean;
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
  adultVerified?:true;verifiedAt?:number;method?:"dob-self-declared";migrationComplete?:boolean;zeroCost?:boolean;
  salt?: string;
  verifier?: string;
  spicyMode: boolean;
  theme: "dark" | "light" | "system";
  passphraseHint?: string;
}

import {encrypt,decrypt} from "./crypto"
const legacy="spicyforge-v1",name="anaaar-akhroot-v1"
type Rows={assets:Asset;characters:Character;sessions:Session;jobs:Job;providers:ProviderKey;audit:{id:string;type:string;ts:number}}
type Store=keyof Rows
const stores:Store[]=["assets","characters","sessions","jobs","providers","audit"]
let session:CryptoKey|undefined
let current:IDBPDatabase|undefined
const ttl=30*86400000
const defaults:Settings={id:"app",spicyMode:true,zeroCost:true,theme:"dark"}
async function existing(n:string){
 if(indexedDB.databases&&!(await indexedDB.databases()).some(d=>d.name===n))return
 let absent=false
 try{return await openDB(n,undefined,{upgrade(_db,_v,_next,tx){absent=true;tx.abort()}})}
 catch(e){if(!absent)throw e}
}
async function inspect(n:string):Promise<Settings|undefined>{
 const db=await existing(n)
 if(!db)return
 try{return await db.get("settings","app")}finally{db.close()}
}
export async function getSettings():Promise<Settings>{
 return {...defaults,...((await inspect(name))??(await inspect(legacy)))}
}
export async function saveSettings(change:Partial<Settings>){
 if(!current||!session)throw Error("Locked")
 const tx=current.transaction("settings","readwrite")
 const next:Settings={...await tx.store.get("app"),...change,id:"app"}
 await tx.store.put(next);await tx.done;return next
}
function key(){if(!session)throw Error("Vault locked");return session}
async function seal(store:Store,row:Rows[Store],k=key()){
 const {blob,...rest}=row as Asset
 const id=row.id
 const metadata=await encrypt(JSON.stringify({store,value:rest}),k)
 if(!blob)return {id,metadata}
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const body=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(metadata)},k,await blob.arrayBuffer())
 return {id,metadata,body,iv}
}
async function read<S extends Store>(store:S,row:Awaited<ReturnType<typeof seal>>,k=key()):Promise<Rows[S]>{
 const {store:original,value}=JSON.parse(await decrypt(row.metadata,k))
 if(original!==store||row.id!==value.id)throw Error("Invalid record")
 if(store==="assets"){
 if(!row.body||!row.iv)throw Error("Missing media")
 value.blob=new Blob([await crypto.subtle.decrypt({name:"AES-GCM",iv:row.iv,additionalData:new TextEncoder().encode(row.metadata)},k,row.body)],{type:value.mime})
 }
 return value
}
export async function getDB(){
 const db=current
 if(!db||!session)throw Error("Locked")
 return {
 async get<S extends Store>(s:S,id:string){const r=await db.get(s,id);return r?read(s,r):undefined},
 async getAll<S extends Store>(s:S){
 const result:Rows[S][]=[]
 for(const id of await db.getAllKeys(s)){const r=await db.get(s,id);if(r)result.push(await read(s,r))}
 return result
 },
 async put<S extends Store>(s:S,v:Rows[S]){return db.put(s,await seal(s,v))},
 async add<S extends Store>(s:S,v:Rows[S]){return db.add(s,await seal(s,v))},
 delete:(s:Store,id:string)=>db.delete(s,id),
 async collect(id:string,asset:Asset){
 const record=await seal("assets",asset)
 const tx=db.transaction(["jobs","assets"],"readwrite")
 if(!await tx.objectStore("jobs").get(id))throw Error("Job already collected or removed")
 await tx.objectStore("assets").add(record);await tx.objectStore("jobs").delete(id);await tx.done
 }
 }
}
export function verified(s:Settings){return s.adultVerified===true&&s.method==="dob-self-declared"&&!!s.verifiedAt&&s.verifiedAt<=Date.now()}
export async function unlock(k:CryptoKey,salt:string,declared:boolean){
 const settings=await getSettings()
 if(!verified(settings)&&!declared)throw Error("Verification required")
 const label="Anaaar Akhroot"
 if(settings.verifier&&await decrypt(settings.verifier,k)!==(settings.migrationComplete?label:"SpicyForge"))throw Error("Wrong passphrase")
 const db=await openDB(name,1,{upgrade(d){for(const s of [...stores,"settings"])d.createObjectStore(s,{keyPath:"id"})},blocking(){db.close()}})
 const old=await existing(legacy)
 try{
 if(!settings.migrationComplete){
 if(old)for(const s of stores){
 if(!old.objectStoreNames.contains(s))continue
 for(const id of await old.getAllKeys(s)){
 let value=await old.get(s,id)
 if(s==="audit"){
 if(value.ts<Date.now()-ttl)continue
 value={id:String(value.ts),ts:value.ts,type:"blocked"}
 }
 if(s==="assets")value.mime=value.blob.type||value.mime
 await db.put(s,await seal(s,value,k))
 await read(s,await db.get(s,value.id),k)
 }
 }
 const verifier=await encrypt(label,k)
 const tx=db.transaction("settings","readwrite")
 if(await tx.store.get("app"))throw Error("Reload vault")
 await tx.store.put({...defaults,salt,verifier,spicyMode:settings.spicyMode,migrationComplete:true,adultVerified:true,verifiedAt:Date.now(),method:"dob-self-declared"})
 await tx.done
 }else if(!verified(settings))throw Error("Invalid age verification")
 current=db;session=k
 await prune()
 }finally{old?.close()}
 if(old)void deleteDB(legacy).catch(()=>{})
}
async function prune(){
 const db=await getDB()
 for(const event of await db.getAll("audit"))if(event.ts<Date.now()-ttl)await db.delete("audit",event.id)
}
export async function logAudit(type:string){
 await prune()
 await (await getDB()).add("audit",{id:crypto.randomUUID(),ts:Date.now(),type})
}
export async function erase(){
 session=undefined;current?.close();current=undefined
 await Promise.all([name,legacy].map(n=>deleteDB(n)))
 sessionStorage.removeItem("anaaar-akhroot.oauth")
 const scope=new URL(import.meta.env.BASE_URL,location.origin).href
 if("caches" in window)for(const id of await caches.keys())if(id.startsWith("anaaar-akhroot")||id==="spicyforge-inbox"||id.endsWith(scope))await caches.delete(id)
 if("serviceWorker" in navigator)for(const reg of await navigator.serviceWorker.getRegistrations())if(reg.scope===scope)await reg.unregister()
}
