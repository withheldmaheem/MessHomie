export type DraftKind = "feed" | "notice" | "message" | "bazar";
export type OfflineDraft = { id: string; kind: DraftKind; title: string; body: string; updatedAt: number };
const DB_NAME = "messhub-local-drafts";
const STORE = "drafts";
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("Offline drafts are unavailable in this browser"));
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:"id"});};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
export async function saveOfflineDraft(draft: OfflineDraft): Promise<void> {
  if (!draft.id || draft.title.length>160 || draft.body.length>10000) throw new TypeError("Draft is invalid or too long");
  const db=await openDatabase();
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(draft);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
}
export async function listOfflineDrafts(): Promise<OfflineDraft[]> {
  const db=await openDatabase();
  const records=await new Promise<OfflineDraft[]>((resolve,reject)=>{const tx=db.transaction(STORE,"readonly");const req=tx.objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result as OfflineDraft[]);req.onerror=()=>reject(req.error);});
  db.close();
  const valid=records.filter((draft)=>Date.now()-draft.updatedAt<=MAX_AGE);
  const stale=records.filter((draft)=>Date.now()-draft.updatedAt>MAX_AGE);
  if(stale.length){const cleanup=await openDatabase();const tx=cleanup.transaction(STORE,"readwrite");stale.forEach((draft)=>tx.objectStore(STORE).delete(draft.id));cleanup.close();}
  return valid.sort((a,b)=>b.updatedAt-a.updatedAt);
}
export async function deleteOfflineDraft(id:string):Promise<void>{
  const db=await openDatabase();
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  db.close();
}
