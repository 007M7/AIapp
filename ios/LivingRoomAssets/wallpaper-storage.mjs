// Store full-resolution cropped images as blobs, not base64 in localStorage.
const DB='xiaojing-wallpaper',STORE='images',KEY='chat';
function open(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function run(mode,action){const db=await open();return new Promise((resolve,reject)=>{let result;const tx=db.transaction(STORE,mode);const req=action(tx.objectStore(STORE));req.onsuccess=()=>{result=req.result};tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=()=>{db.close();reject(tx.error)};tx.onabort=()=>{db.close();reject(tx.error)}})}
export const loadWallpaper=()=>run('readonly',store=>store.get(KEY));
export const saveWallpaper=blob=>run('readwrite',store=>store.put(blob,KEY));
export const deleteWallpaper=()=>run('readwrite',store=>store.delete(KEY));

// Independent of the chat wallpaper. Keep the original photo and its framing together.
const FRAME = 'frame:bookshelf:01';
export const loadFrame = () => run('readonly',store=>store.get(FRAME));
export const saveFrame = record => run('readwrite',store=>store.put(record,FRAME));
export const deleteFrame = () => run('readwrite',store=>store.delete(FRAME));

// The old, unscoped photo belongs to a legacy installation. Never display it to a later login.
const paperKey=scope=>'chat:paper:v2:'+scope;
export const readChatPaper=scope=>run('readonly',store=>store.get(paperKey(scope)));
export const writeChatPaper=(scope,record)=>run('readwrite',store=>store.put(record,paperKey(scope)));

// A profile portrait belongs to the signed-in user, independently of every figure and wallpaper.
// Only the flattened crop is retained. The source file stays in the system picker.
export function portraitKey(accountId){
  if(typeof accountId!=='string'||!accountId.trim()||accountId==='local')throw new Error('Missing avatar owner');
  return 'profile:portrait:v1:'+accountId;
}
export function readPortrait(accountId){
  const key=portraitKey(accountId);
  return run('readonly',store=>store.get(key));
}
export function writePortrait(accountId,blob){
  const key=portraitKey(accountId);
  if(blob!==null&&(!(blob instanceof Blob)||blob.type!=='image/jpeg'||!blob.size))throw new Error('Invalid avatar');
  return run('readwrite',store=>blob===null?store.delete(key):store.put(blob,key));
}
