/* LOVE RECORD · 备份中心 v3
   轻量：全部同源应用用户数据；全量：全部同源应用用户数据 + CacheStorage。
   不会自动上传任何数据。导入前先下载当前现场备份。 */
(function(){
'use strict';
if(window.__lrFullBackupV2Installed)return;window.__lrFullBackupV2Installed=true;
const FORMAT='LOVE_RECORD_FULL_BACKUP',VERSION=7,$=id=>document.getElementById(id);
const KNOWN_DBS=['love-record-long-chat-v1','love-record-chat-meta-db-v1','love-record-chat-index-v1','love-record-contact-db-v1','love-record-extra-v1','love-record-kv-v1','love-record-chat-files-v1','lr-minimax-voice-config-v1','love-record-group-chat-v1','love-record-call-v1','yanyan-love-v5','love-record-community-db','love-record-appearance-assets-v2','love-record-home-widgets-db','love-record-space-history-v1','love-record-space-cities-v1','love-record-life-apps-v1','love-record-music-v1','lr-music-accounts-v1','lr-user-scene-music-v1','love-record-scrapbook-v1','LIVE_LOCAL_DB','lr-farm-save-db-v5','lr-farm-save-db','lr-store-db-v1','love-record-album-room-v1','LOVE_RECORD_ETERNAL_VOWS','lr-moments-db-v1','love-record-space-story-engine-v1'];
const toast=m=>{if(typeof window.toast==='function')window.toast(m);else alert(m)};
const b64=b=>{const u=new Uint8Array(b);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,Math.min(i+32768,u.length)));return btoa(s)};
const unb64=s=>{const x=atob(s),u=new Uint8Array(x.length);for(let i=0;i<x.length;i++)u[i]=x.charCodeAt(i);return u.buffer};
async function pack(v,seen=new WeakSet()){
 if(v===undefined)return {$lrType:'Undefined'};if(typeof v==='bigint')return {$lrType:'BigInt',value:String(v)};
 if(v===null||typeof v!=='object')return v;if(seen.has(v))throw Error('数据包含循环引用，已停止备份，原数据未修改。');seen.add(v);
 try{
  if(v instanceof Date)return {$lrType:'Date',value:v.toISOString()};
  if(v instanceof Blob)return {$lrType:v instanceof File?'File':'Blob',mime:v.type||'',name:v.name||'',lastModified:v.lastModified||0,data:b64(await v.arrayBuffer())};
  if(v instanceof ArrayBuffer)return {$lrType:'ArrayBuffer',data:b64(v)};
  if(ArrayBuffer.isView(v))return {$lrType:'TypedArray',name:v.constructor.name,data:b64(v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength))};
  if(v instanceof Map){let a=[];for(const [k,x] of v)a.push([await pack(k,seen),await pack(x,seen)]);return {$lrType:'Map',entries:a}}
  if(v instanceof Set){let a=[];for(const x of v)a.push(await pack(x,seen));return {$lrType:'Set',values:a}}
  if(Array.isArray(v)){let a=[];for(const x of v)a.push(await pack(x,seen));return a}
  let o={};for(const k of Object.keys(v))o[k]=await pack(v[k],seen);return o;
 }finally{seen.delete(v)}
}
async function unpack(v){
 if(!v||typeof v!=='object')return v;if(Array.isArray(v)){let a=[];for(const x of v)a.push(await unpack(x));return a}
 switch(v.$lrType){
 case'Undefined':return undefined;case'BigInt':return BigInt(v.value);case'Date':return new Date(v.value);
 case'Blob':case'File':{let b=new Blob([unb64(v.data)],{type:v.mime||''});return v.$lrType==='File'?new File([b],v.name||'backup-file',{type:v.mime||'',lastModified:v.lastModified||Date.now()}):b}
 case'ArrayBuffer':return unb64(v.data);case'TypedArray':{let C=globalThis[v.name];if(typeof C!=='function')throw Error('不支持的数据类型：'+v.name);return new C(unb64(v.data))}
 case'Map':{let m=new Map();for(const [k,x] of v.entries)m.set(await unpack(k),await unpack(x));return m}
 case'Set':{let s=new Set();for(const x of v.values)s.add(await unpack(x));return s}
 default:{let o={};for(const k of Object.keys(v))o[k]=await unpack(v[k]);return o}
 }
}
async function readBackupFile(file){
 if(!file)throw Error('没有选择备份文件');
 const buf=await file.arrayBuffer();const bytes=new Uint8Array(buf);
 const isGzip=bytes.length>=2&&bytes[0]===0x1f&&bytes[1]===0x8b;
 if(isGzip){
  if(typeof DecompressionStream==='undefined')throw Error('当前浏览器不支持解压 .gz 备份，请使用较新的 Chrome / Edge / Safari，或在电脑上解压后导入 JSON。');
  const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
 }
 return new TextDecoder('utf-8').decode(buf);
}
const reqP=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error||Error('IndexedDB 读取失败'))});
function openDB(n){return new Promise((ok,no)=>{let r=indexedDB.open(n);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error||Error('无法打开数据库 '+n));r.onblocked=()=>no(Error('数据库被其他 LOVE RECORD 页面占用：'+n))})}
async function dbNames(warnings=[]){
 if(typeof indexedDB.databases==='function'){
  try{const rows=await indexedDB.databases();const names=rows.filter(x=>x&&x.name).map(x=>x.name);if(names.length)return [...new Set(names)];warnings.push('IndexedDB 原生数据库清单为空，已回退到内置名称清单；若应用创建了未列入清单的数据库，可能无法发现。')}
  catch(e){console.warn('[LR backup] IndexedDB enumeration unavailable; using known database list',e);warnings.push('IndexedDB 原生枚举失败，已改用内置数据库名称清单；未列入清单的数据库可能无法发现。')}
 }else{warnings.push('当前浏览器不支持 IndexedDB 原生数据库枚举，已改用内置数据库名称清单；未列入清单的数据库可能无法发现。')}

 const found=[];
 for(const name of KNOWN_DBS){
  let db=null;
  try{
   db=await openDB(name);const stores=[...db.objectStoreNames];db.close();db=null;
   if(stores.length)found.push(name);
   else await new Promise(resolve=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=r.onerror=r.onblocked=()=>resolve()});
  }catch(e){if(db)try{db.close()}catch(_){};warnings.push('内置数据库清单扫描失败 '+name+'：'+(e.message||e.name));console.warn('[LR backup] skipped database during fallback scan',name,e)}
 }
 return [...new Set(found)];
}
async function exportDB(name){
 const db=await openDB(name),stores=[];
 try{for(const sn of [...db.objectStoreNames]){
  const tx=db.transaction(sn,'readonly'),st=tx.objectStore(sn),[keys,vals]=await Promise.all([reqP(st.getAllKeys()),reqP(st.getAll())]);
  const indexes=[...st.indexNames].map(n=>{let x=st.index(n);return {name:n,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}});
  let records=[];for(let i=0;i<vals.length;i++)records.push({key:await pack(keys[i]),value:await pack(vals[i])});
  stores.push({name:sn,keyPath:st.keyPath,autoIncrement:st.autoIncrement,indexes,records,digest:await digest(JSON.stringify(records))});
 }}finally{db.close()}
 return {name:db.name,version:db.version,stores};
}
async function exportCaches(warnings=[]){
 if(!('caches'in window))return [];
 let out=[],names=[];
 try{names=await caches.keys()}catch(e){warnings.push('CacheStorage 清单无法读取：'+(e.message||e.name));return out}
 for(const name of names){
  const items=[];
  try{
   const c=await caches.open(name),requests=await c.keys();
   for(const req of requests){
    try{
     if(req.method!=='GET'){warnings.push('非 GET 缓存项目未纳入备份：'+req.url);continue}
     const requestUrl=new URL(req.url,location.href);
     if(requestUrl.origin!==location.origin){warnings.push('跨来源缓存项目未纳入备份：'+req.url);continue}
     const requestHeaders=[...req.headers.entries()];
     if(requestHeaders.some(([key])=>isSensitiveHeader(key))){warnings.push('包含授权请求头的缓存项目未纳入备份：'+req.url);continue}
     if([...requestUrl.searchParams.keys()].some(isSensitiveField)){warnings.push('包含敏感 URL 参数的缓存项目未纳入备份：'+req.url);continue}
     const res=await c.match(req);if(!res)continue;
     if(res.type==='opaque'||res.type==='opaqueredirect'||res.status===0){warnings.push('不透明跨域缓存无法安全导出，已跳过：'+req.url);continue}
     const headers=[...res.headers.entries()];
     items.push({url:req.url,method:'GET',requestHeaders,headers,status:res.status,statusText:res.statusText,body:b64(await res.arrayBuffer())});
    }catch(e){warnings.push('缓存项目读取失败 '+req.url+'：'+(e.message||e.name))}
   }
   out.push({name,items});
  }catch(e){warnings.push('缓存桶读取失败 '+name+'：'+(e.message||e.name))}
 }
 return out;
}
function isSensitiveHeader(name){return /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|x-auth-token|x-access-token|x-refresh-token)$/i.test(String(name||''))}
function scrubCacheStorage(cacheStorage,counter){
 for(const bucket of cacheStorage||[]){
  const safeItems=[];
  for(const item of bucket.items||[]){
   let skip=false;
   try{
    const u=new URL(item.url,location.href);
    if(u.origin!==location.origin)skip=true;
    for(const key of [...u.searchParams.keys()])if(isSensitiveField(key)){counter.count++;skip=true}
    item.url=u.href;
   }catch{skip=true}
   const requestHeaders=item.requestHeaders||[];
   if(requestHeaders.some(([key])=>isSensitiveHeader(key))){counter.count+=requestHeaders.filter(([key])=>isSensitiveHeader(key)).length;skip=true}
   item.requestHeaders=requestHeaders.filter(([key])=>!isSensitiveHeader(key));
   item.headers=(item.headers||[]).filter(([key])=>{
    if(isSensitiveHeader(key)){counter.count++;return false}
    return true;
   });
   // Never rewrite a credential-bearing cache key to a different URL; omit it instead.
   if(!skip)safeItems.push(item);
  }
  bucket.items=safeItems;
 }
 return cacheStorage;
}
function storageDump(s){let o={};for(let i=0;i<s.length;i++){let k=s.key(i);o[k]=s.getItem(k)}return o}
function isSensitiveField(key){
 const k=String(key||'').replace(/[^a-z0-9]/gi,'').toLowerCase();
 return /(?:apikey|apiaccesskey|apitoken|clientsecret|secret|password|passwd|authorization|bearer|accesstoken|refreshtoken|oauthtoken|privatekey|serviceaccount|credential|fcmtoken|pushtoken|webpushtoken|vapidprivatekey|sessionid|idtoken|^token$|^auth$|^key$|^signature$|^sig$)/.test(k);
}
function scrubDeep(value,counter={count:0}){
 if(typeof value==='string')return scrubSerialized(value,counter);
 if(Array.isArray(value))return value.map(x=>scrubDeep(x,counter));
 if(!value||typeof value!=='object')return value;
 const out={};
 for(const [key,val] of Object.entries(value)){
  if(isSensitiveField(key)){counter.count++;out[key]='';}
  else out[key]=scrubDeep(val,counter);
 }
 return out;
}
function scrubSerialized(value,counter){
 if(typeof value!=='string')return value;
 const trimmed=value.trim();if(!(trimmed.startsWith('{')||trimmed.startsWith('[')))return value;
 try{return JSON.stringify(scrubDeep(JSON.parse(value),counter))}catch(_){return value}
}
function redactApiSecrets(local,session,databases,counter={count:0}){
 for(const bag of [local||{},session||{}])for(const key of Object.keys(bag)){
  if(isSensitiveField(key)){counter.count++;bag[key]='';continue;}
  bag[key]=scrubSerialized(bag[key],counter);
 }
 // Also cover IndexedDB values and keys; packed Blob/File bytes remain unchanged.
 for(const db of databases||[])for(const store of db.stores||[])for(const record of store.records||[]){
  if(typeof record.key==='string'&&isSensitiveField(record.key)){counter.count++;record.value='';}
  else record.value=scrubDeep(record.value,counter);
 }
 return {local,session,databases,redactedCount:counter.count};
}
async function makeBackup({includeCaches=true,backupMode="full"}={}){
 const local={},session={},databases=[],warnings=[];
 try{Object.assign(local,storageDump(localStorage))}catch(e){warnings.push('LocalStorage 无法完整读取：'+(e.message||e.name))}
 try{Object.assign(session,storageDump(sessionStorage))}catch(e){warnings.push('SessionStorage 无法完整读取：'+(e.message||e.name))}
 const names=await dbNames(warnings);if(!names.length)warnings.push('没有发现可读取的 IndexedDB 数据库。请检查浏览器是否允许网站使用 IndexedDB。');
 for(const n of (names||[])){try{const d=await exportDB(n);if(d.stores.length)databases.push(d)}catch(e){warnings.push(n+': '+e.message)}}
 const redaction=redactApiSecrets(local,session,databases);
 // Store digests must describe the sanitized records, not their pre-redaction values.
 for(const db of databases)for(const store of db.stores)store.digest=await digest(JSON.stringify(store.records));
 const cacheStorage=includeCaches?await exportCaches(warnings):[];
 const cacheRedaction={count:redaction.redactedCount||0};scrubCacheStorage(cacheStorage,cacheRedaction);redaction.redactedCount=cacheRedaction.count;
 if(!globalThis.crypto?.subtle)warnings.push('当前浏览器不支持 Web Crypto SHA-256；备份仍可导出，但完整性校验标记为 unavailable。');
 const dbRecordCount=name=>databases.filter(d=>d.name===name).reduce((a,d)=>a+d.stores.reduce((x,s)=>x+s.records.length,0),0);
 const localKeys=Object.keys(local);
 const dbCount=re=>databases.filter(d=>re.test(d.name)).reduce((a,d)=>a+d.stores.reduce((x,s)=>x+s.records.length,0),0);
 const moduleCoverage={
  chat:{localStorageKeys:localKeys.filter(k=>/chat|thread|sticker|message/i.test(k)).length,databaseRecords:dbCount(/chat|thread|contact|group/i)},
  contacts:{localStorageKeys:localKeys.filter(k=>/contact|persona|worldbook/i.test(k)).length,databaseRecords:dbCount(/contact|persona|worldbook/i)},
  space:{localStorageKeys:localKeys.filter(k=>/space/i.test(k)).length,databaseRecords:dbCount(/space/i)},
  community:{localStorageKeys:localKeys.filter(k=>/community|moment/i.test(k)).length,databaseRecords:dbCount(/community|moment/i)},
  farm:{localStorageKeys:localKeys.filter(k=>/farm/i.test(k)).length,databaseRecords:dbCount(/farm/i)},
  albumRoom:{localStorageKeys:localKeys.filter(k=>/album/i.test(k)).length,databaseRecords:dbCount(/album/i)},
  music:{localStorageKeys:localKeys.filter(k=>/music|playlist/i.test(k)).length,databaseRecords:dbCount(/music|playlist/i)},
  checkin:{localStorageKeys:localKeys.filter(k=>k.startsWith('love-record-checkin-v1:')).length,databaseRecords:0},
  mail:{localStorageKeys:localKeys.filter(k=>/mail|email/i.test(k)).length,databaseRecords:dbCount(/mail|email/i)},
  memories:{localStorageKeys:localKeys.filter(k=>/memory|shiyi|scrapbook/i.test(k)).length,databaseRecords:dbCount(/memory|shiyi|scrapbook/i)},
  wedding:{localStorageKeys:localKeys.filter(k=>/vow|wedding|marriage/i.test(k)).length,databaseRecords:dbCount(/vow|wedding|marriage/i)},
  settingsAndOther:{localStorageKeys:localKeys.filter(k=>!/chat|thread|sticker|message|contact|persona|worldbook|space|community|moment|farm|album|music|playlist|mail|email|memory|shiyi|scrapbook|vow|wedding|marriage/i.test(k)).length,databaseRecords:dbCount(/extra|kv|appearance|voice|life|call|store/i)}
 };
 const databaseManifest=databases.map(d=>({name:d.name,version:d.version,stores:d.stores.map(st=>({name:st.name,records:st.records.length}))}));
 const payload={format:FORMAT,version:VERSION,backupMode,createdAt:new Date().toISOString(),origin:location.origin,app:'LOVE RECORD',coverage:{localStorageKeys:localKeys.length,sessionStorageKeys:Object.keys(session).length,indexedDBs:databases.length,objectStores:databases.reduce((n,d)=>n+d.stores.length,0),indexedDBRecords:databases.reduce((n,d)=>n+d.stores.reduce((a,s)=>a+s.records.length,0),0),cacheBuckets:cacheStorage.length,cacheEntries:cacheStorage.reduce((n,c)=>n+c.items.length,0),cacheIncluded:!!includeCaches,sensitiveFieldsRedacted:redaction.redactedCount,databaseManifest},moduleCoverage,localStorage:local,sessionStorage:session,databases,cacheStorage,warnings};
 payload.integrity={algorithm:'SHA-256',sha256:await digest(JSON.stringify(payload))};return payload;
}
async function digest(s){if(!globalThis.crypto?.subtle)return 'unavailable';let h=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function download(blob,name){let u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
function dateName(){return new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)}
async function compressBackup(json){
 if(typeof CompressionStream==='undefined')return {blob:new Blob([json],{type:'application/json'}),extension:'.json',compressed:false};
 try{const stream=new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));const blob=await new Response(stream).blob();return {blob,extension:'.json.gz',compressed:true}}
 catch(e){return {blob:new Blob([json],{type:'application/json'}),extension:'.json',compressed:false}}
}
async function exportBackup(mode){
 const isFull=mode==='full',button=$(isFull?'lrBackupExportFull':'lrBackupExportLight');if(button)button.disabled=true;
 try{
  toast(isFull?'正在生成全量备份（包含离线缓存）……':'正在生成轻量备份（包含全部应用数据）……');
  const d=await makeBackup({includeCaches:isFull,backupMode:isFull?'full':'light'}),json=JSON.stringify(d),packed=await compressBackup(json);
  const prefix=isFull?'LOVE_RECORD_FULL_BACKUP_':'LOVE_RECORD_LIGHT_BACKUP_';
  download(packed.blob,prefix+dateName()+packed.extension);
  const c=d.coverage,m=d.moduleCoverage||{};
  let msg=(isFull?'全量备份已导出：':'轻量备份已导出：')+`${c.indexedDBs} 个数据库、${c.objectStores} 个数据表、${c.indexedDBRecords} 条数据库记录、${c.localStorageKeys} 项本机设置；`+(packed.compressed?'已 gzip 压缩。':'当前浏览器不支持 gzip，已使用 JSON。');
  msg+=isFull?`包含 ${c.cacheBuckets} 个离线缓存桶 / ${c.cacheEntries} 个缓存项目。`:'未包含可重新下载的离线缓存；所有已读取的本机应用用户数据仍纳入。';
  msg+=`已脱敏 ${c.sensitiveFieldsRedacted||0} 个敏感字段。`;
  if(d.warnings.length)msg='备份文件已生成，但属于部分备份：'+msg+' 有 '+d.warnings.length+' 个读取警告；请查看报告，未解决前不要删除旧设备数据。';
  toast(msg);$('lrBackupReport').textContent=msg+(d.warnings.length?'\n未能读取：\n'+d.warnings.join('\n'):'')+'\n\n模块读取摘要：\n'+Object.entries(m).map(([k,v])=>k+'：LocalStorage '+v.localStorageKeys+' 项 / IndexedDB '+v.databaseRecords+' 条').join('\n')+'\n\n数据库明细：\n'+(d.coverage.databaseManifest||[]).map(x=>x.name+' · '+x.stores.map(y=>y.name+': '+y.records).join(', ')).join('\n')+'\n\n提示：备份只覆盖当前网址、当前浏览器能读取的本地数据；Firebase / Firestore 等远端服务、第三方账户云端资料和其他设备的数据不在本地备份范围。API Key、密码和设备推送令牌等可识别字段会从备份中移除，恢复后请重新配置 API Key。请确认文件已出现在下载目录。';
 }catch(e){console.error('[LR backup]',e);toast('备份失败：'+e.message);$('lrBackupReport').textContent='备份未完成：'+e.message}
 finally{if(button)button.disabled=false}
}
async function exportAll(){return exportBackup('full')}
async function exportLight(){return exportBackup('light')}
async function verifyFile(d){
 if(d.format!==FORMAT||![1,2,3,4,5,6,7].includes(d.version)||!d.localStorage||typeof d.localStorage!=='object'||Array.isArray(d.localStorage)||!Array.isArray(d.databases))throw Error('文件格式不正确或不是 LOVE RECORD 完整备份。');
 if(d.origin&&d.origin!==location.origin&&!confirm('这份备份来自另一个网址：'+d.origin+'。当前网址是：'+location.origin+'。不同网址的浏览器数据彼此独立，仍要尝试恢复吗？'))throw Error('已取消跨网址恢复。');
 if(d.version>=6&&(!d.integrity||d.integrity.algorithm!=='SHA-256'||typeof d.integrity.sha256!=='string'))throw Error('新版备份缺少 SHA-256 完整性信息。');
 if(d.version>=2&&d.integrity?.sha256&&d.integrity.sha256!=='unavailable'){
  const copy={...d};delete copy.integrity;const actual=await digest(JSON.stringify(copy));if(actual!==d.integrity.sha256)throw Error('备份完整性校验失败，文件可能损坏或被修改。');
 }
 for(const db of d.databases){if(!db.name||!Array.isArray(db.stores))throw Error('数据库清单不完整。');for(const st of db.stores){if(!st.name||!Array.isArray(st.records))throw Error('数据表清单不完整。');if(d.version>=6&&typeof st.digest!=='string')throw Error('新版备份缺少数据表摘要：'+db.name+'/'+st.name)}}
 if(d.sessionStorage!=null&&(typeof d.sessionStorage!=='object'||Array.isArray(d.sessionStorage)))throw Error('SessionStorage 备份结构不正确。');
 if(d.cacheStorage!=null&&!Array.isArray(d.cacheStorage))throw Error('CacheStorage 备份结构不正确。');
}
function validateExistingStoreSchema(db,meta){
 for(const s of meta.stores){
  if(!db.objectStoreNames.contains(s.name))continue;
  const st=db.transaction(s.name,'readonly').objectStore(s.name);
  if(Object.prototype.hasOwnProperty.call(s,'keyPath')&&JSON.stringify(st.keyPath)!==JSON.stringify(s.keyPath))throw Error('数据库结构不匹配：'+meta.name+'/'+s.name+'（主键路径不同）');
  if(Object.prototype.hasOwnProperty.call(s,'autoIncrement')&&st.autoIncrement!==!!s.autoIncrement)throw Error('数据库结构不匹配：'+meta.name+'/'+s.name+'（自增设置不同）');
  for(const ix of s.indexes||[]){
   if(!st.indexNames.contains(ix.name))continue;
   const current=st.index(ix.name);
   if(JSON.stringify(current.keyPath)!==JSON.stringify(ix.keyPath)||current.unique!==!!ix.unique||current.multiEntry!==!!ix.multiEntry)throw Error('索引结构不匹配：'+meta.name+'/'+s.name+'/'+ix.name);
  }
 }
}
async function preflightRestoreSchemas(metas){
 if(typeof indexedDB.databases!=='function')return ['当前浏览器无法预先枚举全部 IndexedDB；恢复时仍会逐数据库检查结构，若中途发现不兼容会停止后续写入。'];
 let rows=[];const warnings=[];try{rows=await indexedDB.databases()}catch(e){warnings.push('IndexedDB 枚举失败，恢复时会逐数据库校验结构：'+(e.message||e.name));return warnings}
 const existing=new Set(rows.map(x=>x&&x.name).filter(Boolean));
 for(const meta of metas){
  if(!existing.has(meta.name))continue;
  const db=await openDB(meta.name);
  try{validateExistingStoreSchema(db,meta)}catch(e){throw Error('恢复预检查未通过，尚未修改任何应用数据：'+e.message)}finally{db.close()}
 }
 return warnings;
}
async function createStores(meta){
 let db=await openDB(meta.name);
 const missing=meta.stores.filter(s=>!db.objectStoreNames.contains(s.name));
 const missingIndexes=[];
 // Refuse a destructive restore if an existing store has a different key schema.
 // Creating missing stores/indexes is safe; rewriting a conflicting keyPath is not.
 try{validateExistingStoreSchema(db,meta)}catch(e){db.close();throw Error('数据库结构不匹配，已停止覆盖以保护原数据：'+e.message)}
 for(const s of meta.stores){
  if(!db.objectStoreNames.contains(s.name))continue;
  const st=db.transaction(s.name,'readonly').objectStore(s.name);
  for(const ix of s.indexes||[])if(!st.indexNames.contains(ix.name))missingIndexes.push({store:s.name,index:ix});
 }
 if(!missing.length&&!missingIndexes.length){db.close();return}
 const ver=db.version+1;db.close();
 await new Promise((ok,no)=>{
  const r=indexedDB.open(meta.name,ver);
  r.onupgradeneeded=()=>{
   const d=r.result,tx=r.transaction;
   for(const s of missing){
    const st=d.createObjectStore(s.name,{keyPath:s.keyPath===null?undefined:s.keyPath,autoIncrement:!!s.autoIncrement});
    for(const ix of s.indexes||[])st.createIndex(ix.name,ix.keyPath,{unique:!!ix.unique,multiEntry:!!ix.multiEntry});
   }
   for(const item of missingIndexes){
    const st=tx.objectStore(item.store),ix=item.index;
    if(!st.indexNames.contains(ix.name))st.createIndex(ix.name,ix.keyPath,{unique:!!ix.unique,multiEntry:!!ix.multiEntry});
   }
  };
  r.onsuccess=()=>{r.result.close();ok()};
  r.onerror=()=>no(r.error||Error('数据库结构升级失败：'+meta.name));
  r.onblocked=()=>no(Error('升级数据库被其他 LOVE RECORD 页面占用：'+meta.name));
 });
}
async function restoreDB(meta){
 await createStores(meta);
 // Decode everything before opening the transaction so async Blob/File unpacking
 // cannot let IndexedDB auto-commit midway through a restore.
 const prepared=[];
 for(const s of meta.stores){
  const records=[];
  for(const r of s.records)records.push({key:await unpack(r.key),value:await unpack(r.value)});
  prepared.push({name:s.name,records});
 }
 if(!prepared.length)return;
 const db=await openDB(meta.name);
 try{
  const names=prepared.map(x=>x.name);
  await new Promise((ok,no)=>{
   let tx;
   try{tx=db.transaction(names,'readwrite')}catch(e){no(e);return}
   for(const item of prepared){
    const st=tx.objectStore(item.name);st.clear();
    for(const r of item.records){if(st.keyPath===null)st.put(r.value,r.key);else st.put(r.value)}
   }
   tx.oncomplete=ok;
   tx.onerror=()=>no(tx.error||Error('恢复事务失败：'+meta.name));
   tx.onabort=()=>no(tx.error||Error('恢复事务中止：'+meta.name));
  });
 }finally{db.close()}
}
async function copyCacheEntries(from,to,warnings,label){
 const requests=await from.keys();let copied=0;
 for(const req of requests){
  try{const res=await from.match(req);if(!res)continue;await to.put(new Request(req.url,{method:req.method,headers:req.headers}),res.clone());copied++}
  catch(e){warnings.push(label+'：'+req.url+'（'+(e.message||e.name)+'）');throw e}
 }
 return copied;
}
async function restoreCaches(list){
 const warnings=[];if(!Array.isArray(list))return warnings;if(!('caches'in window)){if(list.length)warnings.push('当前浏览器不支持 CacheStorage，备份中的离线缓存未恢复。');return warnings;}
 for(const item of list){
  const originalName=String(item.name||'');if(!originalName){warnings.push('发现没有名称的缓存桶，已跳过。');continue}
  const tag='__lr_stage_'+Date.now()+'_'+Math.random().toString(36).slice(2,7),stageName=originalName+tag,rollbackName=originalName+'__lr_rollback_'+tag;
  let hadOriginal=false,rollbackReady=false,rollbackRestored=false;
  try{
   // Build the replacement cache completely before touching the current one.
   await caches.delete(stageName);const stage=await caches.open(stageName);let staged=0;
   for(const x of item.items||[]){
    try{
     const target=new URL(x.url,location.href);if(target.origin!==location.origin){warnings.push('跨来源缓存未恢复：'+x.url);throw Error('跨来源缓存不能写入当前站点')}
     if(x.method&&x.method!=='GET'){warnings.push('不支持恢复非 GET 缓存：'+x.url);throw Error('不支持的缓存请求方法')}
     const cacheStatus=x.status||200,cacheBody=[204,205,304].includes(cacheStatus)?null:unb64(x.body);const res=new Response(cacheBody,{status:cacheStatus,statusText:x.statusText||'',headers:(x.headers||[]).filter(([k])=>!isSensitiveHeader(k))});
     const request=new Request(target.href,{method:'GET',headers:(x.requestHeaders||[]).filter(([k])=>!isSensitiveHeader(k))});
     await stage.put(request,res);staged++;
    }catch(e){throw Error('暂存缓存项目失败 '+x.url+'：'+(e.message||e.name))}
   }
   const names=await caches.keys();hadOriginal=names.includes(originalName);
   if(hadOriginal){
    const old=await caches.open(originalName),rollback=await caches.open(rollbackName);
    const oldCount=await copyCacheEntries(old,rollback,warnings,'原缓存安全副本失败');
    const rollbackCount=await rollback.keys();if(rollbackCount.length!==oldCount)throw Error('原缓存安全副本数量核对失败');
    rollbackReady=true;
   }
   await caches.delete(originalName);const replacement=await caches.open(originalName);
   await copyCacheEntries(stage,replacement,warnings,'新缓存写入失败');
   const restoredCount=(await replacement.keys()).length;
   if(restoredCount!==staged)throw Error('新缓存写入数量核对失败');
   await caches.delete(stageName);if(rollbackReady)await caches.delete(rollbackName);
  }catch(e){
   warnings.push('缓存桶未能完整替换 '+originalName+'：'+(e.message||e.name));
   if(rollbackReady){
    try{
     await caches.delete(originalName);const original=await caches.open(originalName),rollback=await caches.open(rollbackName);
     await copyCacheEntries(rollback,original,warnings,'回滚原缓存失败');
     rollbackRestored=true;
    }catch(rollbackError){warnings.push('原缓存回滚也失败；为保留恢复机会，临时安全副本 '+rollbackName+' 未删除。请勿清理站点缓存，并重新加载网站资源：'+(rollbackError.message||rollbackError.name))}
   }else if(!hadOriginal){await caches.delete(originalName)}
   await caches.delete(stageName);if(rollbackReady&&rollbackRestored)await caches.delete(rollbackName);
  }
 }
 return warnings;
}
async function importAll(file){
 const b=$('lrBackupImport');if(b)b.disabled=true;
 try{
  toast('正在检查备份文件……');const d=JSON.parse(await readBackupFile(file));await verifyFile(d);
  // Sanitize imported backup data BEFORE any database or browser storage is overwritten.
  // Recompute table digests afterwards because older backups may contain credentials.
  const restoreRedaction=redactApiSecrets(d.localStorage,d.sessionStorage||{},d.databases);
  for(const db of d.databases||[])for(const store of db.stores||[])store.digest=await digest(JSON.stringify(store.records));
  const importedCacheRedaction={count:0};scrubCacheStorage(d.cacheStorage||[],importedCacheRedaction);
  const totalImportRedactions=(restoreRedaction.redactedCount||0)+(importedCacheRedaction.count||0);
  const schemaWarnings=await preflightRestoreSchemas(d.databases);
  const c=d.coverage||{},summary=`备份日期：${d.createdAt||'未知'}\n数据库：${d.databases.length} 个\n数据表：${d.databases.reduce((n,x)=>n+x.stores.length,0)} 个\n数据库记录：${c.indexedDBRecords??'旧版备份'} 条\n本机设置：${Object.keys(d.localStorage).length} 项\n本次恢复前脱敏：${totalImportRedactions} 项\n来源：${d.origin||'未知'}`;
  $('lrBackupReport').textContent='已通过文件完整性和数据库结构预检查。\n'+summary+(schemaWarnings.length?'\n\n预检查提示：\n'+schemaWarnings.join('\n'):'')+'\n\n恢复会覆盖备份中同名的数据表和本机同名设置。其他未包含的设置会保留。';
  if(!confirm(summary+'\n\n恢复前会先自动下载当前浏览器的现场备份。请确认下载成功后再继续。\n确定恢复吗？'))return;
  toast('先备份当前浏览器现场……');const safety=await makeBackup();const safetyPacked=await compressBackup(JSON.stringify(safety));download(safetyPacked.blob,'LOVE_RECORD_PRE_RESTORE_SAFETY_'+dateName()+safetyPacked.extension);
  const safetyNote=safety.warnings.length?'现场安全备份有 '+safety.warnings.length+' 项读取警告；请查看下方报告，确认可以接受后再继续。\n':'现场安全备份没有读取警告。\n';
  $('lrBackupReport').textContent+='\n\n恢复前现场安全备份：'+(safetyPacked.compressed?'已 gzip 压缩':'使用 JSON')+'。'+(safety.warnings.length?'\n现场读取警告：\n'+safety.warnings.join('\n'):'\n没有读取警告。')+'\n已触发下载，请确认文件已进入下载目录。';
  if(!confirm(safetyNote+'请确认刚刚的 PRE_RESTORE_SAFETY 文件已成功下载。若没有下载，请取消恢复。'))return;
  toast('正在恢复数据库，请不要关闭页面……');
  const restoredStats=[];
  for(const meta of d.databases){
   await restoreDB(meta);
   const check=await exportDB(meta.name);
   for(const expected of meta.stores){
    const actual=check.stores.find(x=>x.name===expected.name);
    if(!actual||actual.records.length!==expected.records.length)throw Error('恢复后校验失败：'+meta.name+'/'+expected.name+'（记录数量不一致）');
    if(expected.digest&&expected.digest!=='unavailable'&&actual.digest&&actual.digest!==expected.digest)throw Error('恢复后校验失败：'+meta.name+'/'+expected.name+'（数据摘要不一致）');
   }
   restoredStats.push(meta.name+'：'+meta.stores.reduce((a,s)=>a+s.records.length,0)+' 条');
  }
  const restoreWarnings=[];
  if(totalImportRedactions)restoreWarnings.push('导入文件中 '+totalImportRedactions+' 个敏感字段/缓存认证信息已在写入前脱敏；恢复后请重新配置 API Key。');
  for(const [k,v] of Object.entries(d.localStorage)){try{localStorage.setItem(k,String(v))}catch(e){restoreWarnings.push('本机设置未能写入 '+k+'：'+e.name)}}
  // sessionStorage 是临时会话数据，不清空当前未包含的键。
  for(const [k,v] of Object.entries(d.sessionStorage||{})){try{sessionStorage.setItem(k,String(v))}catch(e){restoreWarnings.push('临时会话设置未能写入 '+k+'：'+e.name)}}
  const cacheWarnings=await restoreCaches(d.cacheStorage||[]);restoreWarnings.push(...cacheWarnings);
  toast(restoreWarnings.length?'恢复已结束，但有 '+restoreWarnings.length+' 项数据或缓存未能完整写入，详情见报告。':'恢复完成，即将重新加载。');$('lrBackupReport').textContent+='\\n数据库恢复完成。\\n'+restoredStats.join('\\n')+(restoreWarnings.length?'\\n未能写入的设置：\\n'+restoreWarnings.join('\\n'):'');setTimeout(()=>location.reload(),1500);
 }catch(e){console.error('[LR backup] import failed',e);toast('恢复未完成：'+e.message);$('lrBackupReport').textContent='恢复中止：'+e.message+'\n请保留现场安全备份文件。'}
 finally{if(b)b.disabled=false;const f=$('lrBackupFile');if(f)f.value=''}
}
async function inspectBackupScope(){
 const button=$('lrBackupCheckScope'),report=$('lrBackupReport');if(button)button.disabled=true;
 try{
  toast('正在扫描当前浏览器可读取的数据范围……');
  const rows=[],warnings=[];const names=await dbNames(warnings);let totalRecords=0,totalStores=0;
  for(const name of names){
   let db;
   try{
    db=await openDB(name);const storeRows=[];
    for(const storeName of [...db.objectStoreNames]){
     const tx=db.transaction(storeName,'readonly'),store=tx.objectStore(storeName),count=await reqP(store.count());
     storeRows.push(storeName+': '+count+' 条');totalRecords+=count;totalStores++;
    }
    rows.push(name+'（v'+db.version+'）\n  '+storeRows.join(' · '));
   }catch(e){warnings.push(name+'：'+(e.message||e.name))}
   finally{if(db)try{db.close()}catch(_){}}
  }
  let cacheSummary='CacheStorage：浏览器不支持';
  if('caches'in window){try{const cacheNames=await caches.keys();let count=0;for(const name of cacheNames){const c=await caches.open(name);count+=(await c.keys()).length}cacheSummary=`CacheStorage：${cacheNames.length} 个缓存桶、${count} 个缓存项目`}catch(e){warnings.push('CacheStorage：'+(e.message||e.name))}}
  let localCount=0,sessionCount=0,checkinKeys=0;
  try{localCount=localStorage.length;checkinKeys=Object.keys(storageDump(localStorage)).filter(k=>k.startsWith('love-record-checkin-v1:')).length}catch(e){warnings.push('LocalStorage 范围读取失败：'+(e.message||e.name))}
  try{sessionCount=sessionStorage.length}catch(e){warnings.push('SessionStorage 范围读取失败：'+(e.message||e.name))}
  const lines=['备份范围检查完成（只读扫描，没有修改数据）。',`LocalStorage：${localCount} 项（其中查岗模拟手机：${checkinKeys} 个 CHAR 数据项）`,`SessionStorage：${sessionCount} 项`,`IndexedDB：${names.length} 个数据库、${totalStores} 个数据表、${totalRecords} 条记录`,cacheSummary,'','数据库明细：',...(rows.length?rows:['未发现可读取的数据库。'])];
  if(warnings.length)lines.push('','读取警告（这些项目可能无法备份完整）：',...warnings);
  lines.push('','说明：本地扫描不能读取 Firebase / Firestore 远端数据、其他设备/浏览器数据或第三方账号云端资料；源码文件也不包含在用户数据备份中。API Key 等敏感字段会从备份中移除。');
  report.textContent=lines.join('\n');
  toast(warnings.length?'扫描完成，有 '+warnings.length+' 项读取警告。':'扫描完成，未发现读取错误。');
 }catch(e){report.textContent='备份范围检查失败：'+(e.message||e.name);toast('扫描失败：'+(e.message||e.name))}
 finally{if(button)button.disabled=false}
}

function addPanel(){
 const app=$('settingsDataBackupSlot')||$('settingsData');if(!app||$('lrBackupCard'))return;
 const card=document.createElement('section');card.id='lrBackupCard';card.className='lr-storage-card';
 card.style.cssText='margin-top:14px;padding:12px 16px;border:1px solid var(--line,rgba(120,100,150,.18));border-radius:18px;background:var(--card,rgba(255,255,255,.55))';
 card.innerHTML=`<details class="lr-backup-fold"><summary class="lr-backup-summary"><span><strong>备份与恢复操作</strong><small>全量备份 · 轻量备份 · 恢复与安全说明</small></span><span class="lr-backup-fold-mark" aria-hidden="true">＋</span></summary><div class="lr-backup-body"><div class="eyebrow">BACKUP &amp; RESTORE · SAFETY CENTER</div><h3 style="margin:6px 0">LOVE RECORD 备份与恢复中心</h3><p class="sub">两种备份都会包含当前浏览器中所有可读取的 LOVE RECORD 应用用户资料：聊天、联系人、自设、世界书、日记、动态、SPACE、农场、查岗模拟手机、音乐、小游戏、ALBUM ROOM、婚姻档案、壁纸、上传图片与 MP3 等当前浏览器可读取的 IndexedDB / LocalStorage / SessionStorage 数据。</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:14px"><button class="btn primary" id="lrBackupExportFull" type="button">导出全量备份</button><button class="btn" id="lrBackupImport" type="button">从备份恢复</button><button class="btn" id="lrBackupExportLight" type="button" style="grid-column:1/-1">导出轻量备份 · 不含离线缓存</button><button class="btn" id="lrBackupCheckScope" type="button" style="grid-column:1/-1">先检查当前备份范围</button></div><div class="sub" style="margin-top:9px;line-height:1.7">全量备份：本机应用数据 + 可读取的同源 CacheStorage 离线缓存。<br>轻量备份：同样包含本机应用数据，只省略离线缓存。两种格式都会尽可能使用 gzip 压缩；导出报告会列出无法读取的项目。</div><input id="lrBackupFile" type="file" accept=".json,.gz,.json.gz,application/json,application/gzip" hidden><div id="lrBackupReport" class="sub" style="white-space:pre-wrap;overflow-wrap:anywhere;margin-top:12px;padding:11px;border-radius:12px;background:rgba(120,100,150,.07)">尚未执行备份。每次导出后，请确认文件确实出现在下载目录。</div><p class="sub" style="margin-top:10px;line-height:1.7">安全说明：备份文件可能包含聊天内容、角色资料、私人照片及上传音乐，请妥善保存。API Key、密码、授权令牌、私钥、服务账号凭据和设备推送令牌等可识别字段会被脱敏；CacheStorage 的认证请求头和敏感 URL 参数会移除，恢复后请重新配置 API Key。当前本地备份不包含 Firebase / Firestore 远端数据、第三方账号云端资料、其他浏览器/设备数据或项目源码。导入前会先下载当前现场安全备份。</p></div></details>`;
 const style=document.createElement('style');style.textContent='.lr-backup-fold{width:100%}.lr-backup-summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;padding:7px 2px;min-height:48px}.lr-backup-summary::-webkit-details-marker{display:none}.lr-backup-summary>span:first-child{display:grid;gap:4px}.lr-backup-summary strong{font-size:15px;color:var(--text,#3f3747)}.lr-backup-summary small{font-size:11px;color:var(--muted,#8b8190)}.lr-backup-fold-mark{width:31px;height:31px;flex:0 0 31px;display:grid;place-items:center;border-radius:50%;background:rgba(185,154,199,.14);color:var(--accent,#a98abc);font-size:18px}.lr-backup-fold[open] .lr-backup-fold-mark{transform:rotate(45deg)}.lr-backup-body{padding:12px 0 4px;border-top:1px solid var(--line,rgba(120,100,150,.16));margin-top:5px}';document.head.appendChild(style);
 app.append(card);
 $('lrBackupExportFull').addEventListener('click',exportAll);
 $('lrBackupExportLight').addEventListener('click',exportLight);
 $('lrBackupCheckScope').addEventListener('click',inspectBackupScope);
 $('lrBackupImport').addEventListener('click',()=>$('lrBackupFile').click());
 $('lrBackupFile').addEventListener('change',e=>{if(e.target.files?.[0])importAll(e.target.files[0])});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addPanel);else addPanel();
})();
