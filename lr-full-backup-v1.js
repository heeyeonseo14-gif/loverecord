/* LOVE RECORD · 备份中心 v3
   轻量：全部同源应用用户数据；全量：全部同源应用用户数据 + CacheStorage。
   不会自动上传任何数据。导入前先下载当前现场备份。 */
(function(){
'use strict';
if(window.__lrFullBackupV2Installed)return;window.__lrFullBackupV2Installed=true;
const FORMAT='LOVE_RECORD_FULL_BACKUP',VERSION=4,$=id=>document.getElementById(id);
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
async function dbNames(){
 if(typeof indexedDB.databases==='function'){
  const names=[];for(const x of await indexedDB.databases())if(x.name)names.push(x.name);
  if(names.length)return [...new Set(names)];
 }
 const found=[];
 for(const name of KNOWN_DBS){
  let db;
  try{db=await openDB(name);const stores=[...db.objectStoreNames];db.close();db=null;
   if(stores.length)found.push(name);
   else await new Promise(resolve=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=r.onerror=r.onblocked=()=>resolve()});
  }catch(e){if(db)try{db.close()}catch(_){}}
 }
 return found;
}
async function exportDB(name){
 const db=await openDB(name),stores=[];
 try{for(const sn of [...db.objectStoreNames]){
  const tx=db.transaction(sn,'readonly'),st=tx.objectStore(sn),[keys,vals]=await Promise.all([reqP(st.getAllKeys()),reqP(st.getAll())]);
  const indexes=[...st.indexNames].map(n=>{let x=st.index(n);return {name:n,keyPath:x.keyPath,unique:x.unique,multiEntry:x.multiEntry}});
  let records=[];for(let i=0;i<vals.length;i++)records.push({key:await pack(keys[i]),value:await pack(vals[i])});
  stores.push({name:sn,keyPath:st.keyPath,autoIncrement:st.autoIncrement,indexes,records});
 }}finally{db.close()}
 return {name:db.name,version:db.version,stores};
}
async function exportCaches(){
 if(!('caches'in window))return [];
 let out=[];for(const name of await caches.keys()){const c=await caches.open(name),items=[];
  for(const req of await c.keys()){const res=await c.match(req);if(!res)continue;items.push({url:req.url,method:req.method,headers:[...res.headers.entries()],status:res.status,statusText:res.statusText,body:b64(await res.arrayBuffer())})}
  out.push({name,items});
 }return out;
}
function storageDump(s){let o={};for(let i=0;i<s.length;i++){let k=s.key(i);o[k]=s.getItem(k)}return o}
function redactApiSecrets(local,session,databases){
 const secretKeys=new Set(['love-record-api-settings-v1','love-record-api-active-v1','lr-moments-settings-v1','lr-minimax-voice-config-v1:fallback']);
 for(const key of Object.keys(local||{})){
  try{
   const parsed=JSON.parse(local[key]);
   if((key==='yanyan-love-settings-v5'||key==='lr-minimax-voice-config-v1:fallback')&&parsed&&typeof parsed==='object'&&'apiKey'in parsed){parsed.apiKey='';local[key]=JSON.stringify(parsed)}
   else if(key==='love-record-api-presets-v1'&&Array.isArray(parsed)){local[key]=JSON.stringify(parsed.map(p=>({...p,apiKey:''})))}
   else if(key==='lr-moments-settings-v1'&&parsed&&typeof parsed==='object'&&'imageApiKey'in parsed){parsed.imageApiKey='';local[key]=JSON.stringify(parsed)}
   else if(secretKeys.has(key)&&parsed&&typeof parsed==='object'&&'apiKey'in parsed){parsed.apiKey='';local[key]=JSON.stringify(parsed)}
  }catch(e){if(secretKeys.has(key))delete local[key]}
 }
 // API presets are stored as a value in the generic LOVE RECORD key-value database.
 for(const db of databases||[]){
  if(db.name==='lr-minimax-voice-config-v1'){
   for(const store of db.stores||[]){
    if(store.name!=='config')continue;
    for(const record of store.records||[]){
     if(record.key==='minimax'&&record.value&&typeof record.value==='object')record.value.apiKey='';
    }
   }
  }
  if(db.name==='lr-moments-db-v1'){
   for(const store of db.stores||[]){
    if(store.name!=='meta')continue;
    for(const record of store.records||[]){
     const key=record.key?.$lrType==='Undefined'?undefined:record.key;
     if(key==='profile'&&record.value&&typeof record.value==='object')record.value.imageApiKey='';
    }
   }
  }
  if(db.name!=='love-record-kv-v1')continue;
  for(const store of db.stores||[]){
   for(const record of store.records||[]){
    const key=record.key?.$lrType==='Undefined'?undefined:record.key;
    if(key==='api-presets-v1'&&Array.isArray(record.value))record.value=record.value.map(p=>({...p,apiKey:''}));
   }
  }
 }
 return {local,session,databases};
}
async function makeBackup({includeCaches=true,backupMode="full"}={}){
 const local=storageDump(localStorage),session=storageDump(sessionStorage),databases=[],warnings=[];
 const names=await dbNames();if(!names.length)warnings.push('没有发现可读取的 IndexedDB 数据库。请检查浏览器是否允许网站使用 IndexedDB。');
 for(const n of (names||[])){try{const d=await exportDB(n);if(d.stores.length)databases.push(d)}catch(e){warnings.push(n+': '+e.message)}}
 redactApiSecrets(local,session,databases);
 const cacheStorage=includeCaches?await exportCaches():[];
 const dbRecordCount=name=>databases.filter(d=>d.name===name).reduce((a,d)=>a+d.stores.reduce((x,s)=>x+s.records.length,0),0);
 const localKeys=Object.keys(local);
 const moduleCoverage={
  chat:{localStorageKeys:localKeys.filter(k=>/chat|thread|sticker|message/i.test(k)).length,databaseRecords:databases.filter(d=>/chat|thread|contact/i.test(d.name)).reduce((a,d)=>a+d.stores.reduce((x,s)=>x+s.records.length,0),0)},
  space:{localStorageKeys:localKeys.filter(k=>/space/i.test(k)).length,databaseRecords:databases.filter(d=>/space/i.test(d.name)).reduce((a,d)=>a+d.stores.reduce((x,s)=>x+s.records.length,0),0)},
  farm:{localStorageKeys:localKeys.filter(k=>/farm/i.test(k)).length,databaseRecords:databases.filter(d=>/farm/i.test(d.name)).reduce((a,d)=>a+d.stores.reduce((x,s)=>x+s.records.length,0),0)},
  albumRoom:{localStorageKeys:localKeys.filter(k=>/album/i.test(k)).length,databaseRecords:databases.filter(d=>d.name==='love-record-album-room-v1').reduce((a,d)=>a+d.stores.reduce((x,s)=>x+s.records.length,0),0)}
 };
 const payload={format:FORMAT,version:VERSION,backupMode,createdAt:new Date().toISOString(),origin:location.origin,app:'LOVE RECORD',coverage:{localStorageKeys:localKeys.length,sessionStorageKeys:Object.keys(session).length,indexedDBs:databases.length,objectStores:databases.reduce((n,d)=>n+d.stores.length,0),indexedDBRecords:databases.reduce((n,d)=>n+d.stores.reduce((a,s)=>a+s.records.length,0),0),cacheBuckets:cacheStorage.length,cacheEntries:cacheStorage.reduce((n,c)=>n+c.items.length,0),cacheIncluded:!!includeCaches},moduleCoverage,localStorage:local,sessionStorage:session,databases,cacheStorage,warnings};
 payload.integrity={algorithm:'SHA-256',sha256:await digest(JSON.stringify(payload))};return payload;
}
async function digest(s){if(!crypto?.subtle)return 'unavailable';let h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}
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
  msg+=isFull?`包含 ${c.cacheBuckets} 个离线缓存桶 / ${c.cacheEntries} 个缓存项目。`:'未包含可重新下载的离线缓存；所有应用的 IndexedDB、图片、音乐、聊天和设置仍全部纳入。';
  if(d.warnings.length)msg+=' 有 '+d.warnings.length+' 个数据库读取失败，请查看备份报告。';
  toast(msg);$('lrBackupReport').textContent=msg+(d.warnings.length?'\n未能读取：\n'+d.warnings.join('\n'):'')+'\n\n提示：备份只覆盖当前网址、当前浏览器能读取的本地数据；Firebase / Firestore 等远端服务数据、第三方 API 账户数据及其他设备的数据不在本地备份范围。API Key 会从备份中移除。请确认文件已出现在下载目录。';
 }catch(e){console.error('[LR backup]',e);toast('备份失败：'+e.message);$('lrBackupReport').textContent='备份未完成：'+e.message}
 finally{if(button)button.disabled=false}
}
async function exportAll(){return exportBackup('full')}
async function exportLight(){return exportBackup('light')}
async function verifyFile(d){
 if(d.format!==FORMAT||![1,2,3,4].includes(d.version)||!d.localStorage||typeof d.localStorage!=='object'||!Array.isArray(d.databases))throw Error('文件格式不正确或不是 LOVE RECORD 完整备份。');
 if(d.origin&&d.origin!==location.origin&&!confirm('这份备份来自另一个网址：'+d.origin+'。当前网址是：'+location.origin+'。不同网址的浏览器数据彼此独立，仍要尝试恢复吗？'))throw Error('已取消跨网址恢复。');
 if(d.version>=2&&d.integrity?.sha256&&d.integrity.sha256!=='unavailable'){
  const copy={...d};delete copy.integrity;const actual=await digest(JSON.stringify(copy));if(actual!==d.integrity.sha256)throw Error('备份完整性校验失败，文件可能损坏或被修改。');
 }
 for(const db of d.databases){if(!db.name||!Array.isArray(db.stores))throw Error('数据库清单不完整。');for(const st of db.stores)if(!st.name||!Array.isArray(st.records))throw Error('数据表清单不完整。')}
}
async function createStores(meta){
 let db=await openDB(meta.name);
 const missing=meta.stores.filter(s=>!db.objectStoreNames.contains(s.name));
 const missingIndexes=[];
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
 await createStores(meta);const db=await openDB(meta.name);
 try{for(const s of meta.stores){if(!db.objectStoreNames.contains(s.name))throw Error('缺少数据表：'+s.name);
  const prepared=[];for(const r of s.records)prepared.push({key:await unpack(r.key),value:await unpack(r.value)});
  await new Promise((ok,no)=>{let tx=db.transaction(s.name,'readwrite'),st=tx.objectStore(s.name);st.clear();for(const r of prepared){if(st.keyPath===null)st.put(r.value,r.key);else st.put(r.value)}tx.oncomplete=ok;tx.onerror=()=>no(tx.error||Error('恢复失败 '+meta.name+'/'+s.name));tx.onabort=()=>no(tx.error||Error('恢复中断 '+meta.name+'/'+s.name))})
 }}finally{db.close()}
}
async function restoreCaches(list){
 if(!('caches'in window)||!Array.isArray(list))return;
 for(const item of list){const c=await caches.open(item.name);for(const x of item.items||[]){const res=new Response(unb64(x.body),{status:x.status||200,statusText:x.statusText||'',headers:x.headers||[]});await c.put(new Request(x.url,{method:'GET'}),res)}}
}
async function importAll(file){
 const b=$('lrBackupImport');if(b)b.disabled=true;
 try{
  toast('正在检查备份文件……');const d=JSON.parse(await readBackupFile(file));await verifyFile(d);
  const c=d.coverage||{},summary=`备份日期：${d.createdAt||'未知'}\n数据库：${d.databases.length} 个\n数据表：${d.databases.reduce((n,x)=>n+x.stores.length,0)} 个\n数据库记录：${c.indexedDBRecords??'旧版备份'} 条\n本机设置：${Object.keys(d.localStorage).length} 项\n来源：${d.origin||'未知'}`;
  $('lrBackupReport').textContent='已通过文件结构检查。\n'+summary+'\n\n恢复会覆盖备份中同名的数据表和本机同名设置。其他未包含的设置会保留。';
  if(!confirm(summary+'\n\n恢复前会先自动下载当前浏览器的现场备份。请确认下载成功后再继续。\n确定恢复吗？'))return;
  toast('先备份当前浏览器现场……');const safety=await makeBackup();download(new Blob([JSON.stringify(safety)],{type:'application/json'}),'LOVE_RECORD_PRE_RESTORE_SAFETY_'+dateName()+'.json');
  if(!confirm('请确认刚刚的 PRE_RESTORE_SAFETY 文件已成功下载。若没有下载，请取消恢复。'))return;
  toast('正在恢复数据库，请不要关闭页面……');
  const restoredStats=[];
  for(const meta of d.databases){
   await restoreDB(meta);
   const check=await exportDB(meta.name);
   for(const expected of meta.stores){
    const actual=check.stores.find(x=>x.name===expected.name);
    if(!actual||actual.records.length!==expected.records.length)throw Error('恢复后校验失败：'+meta.name+'/'+expected.name+'（记录数量不一致）');
   }
   restoredStats.push(meta.name+'：'+meta.stores.reduce((a,s)=>a+s.records.length,0)+' 条');
  }
  const restoreWarnings=[];for(const [k,v] of Object.entries(d.localStorage)){try{localStorage.setItem(k,String(v))}catch(e){restoreWarnings.push('本机设置未能写入 '+k+'：'+e.name)}}
  // sessionStorage 是临时会话数据，不清空当前未包含的键
  for(const [k,v] of Object.entries(d.sessionStorage||{}))sessionStorage.setItem(k,String(v));
  await restoreCaches(d.cacheStorage||[]);
  toast(restoreWarnings.length?'数据库已恢复，但有 '+restoreWarnings.length+' 项 localStorage 设置受浏览器容量限制，详情见报告。':'恢复完成，即将重新加载。');$('lrBackupReport').textContent+='\\n数据库恢复完成。\\n'+restoredStats.join('\\n')+(restoreWarnings.length?'\\n未能写入的设置：\\n'+restoreWarnings.join('\\n'):'');setTimeout(()=>location.reload(),1500);
 }catch(e){console.error('[LR backup] import failed',e);toast('恢复未完成：'+e.message);$('lrBackupReport').textContent='恢复中止：'+e.message+'\n请保留现场安全备份文件。'}
 finally{if(b)b.disabled=false;const f=$('lrBackupFile');if(f)f.value=''}
}
function addPanel(){
 const app=$('settingsDataBackupSlot')||$('settingsData');if(!app||$('lrBackupCard'))return;
 const card=document.createElement('section');card.id='lrBackupCard';card.className='lr-storage-card';
 card.style.cssText='margin-top:14px;padding:12px 16px;border:1px solid var(--line,rgba(120,100,150,.18));border-radius:18px;background:var(--card,rgba(255,255,255,.55))';
 card.innerHTML=`<details class="lr-backup-fold"><summary class="lr-backup-summary"><span><strong>备份与恢复操作</strong><small>全量备份 · 轻量备份 · 恢复与安全说明</small></span><span class="lr-backup-fold-mark" aria-hidden="true">＋</span></summary><div class="lr-backup-body"><div class="eyebrow">BACKUP &amp; RESTORE · SAFETY CENTER</div><h3 style="margin:6px 0">LOVE RECORD 备份与恢复中心</h3><p class="sub">两种备份都会包含当前浏览器中所有可读取的 LOVE RECORD 应用用户资料：聊天、联系人、自设、世界书、日记、动态、SPACE、农场、音乐、小游戏、婚姻档案、壁纸、上传图片与 MP3 等 IndexedDB / 本机设置。</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:14px"><button class="btn primary" id="lrBackupExportFull" type="button">导出全量备份</button><button class="btn" id="lrBackupImport" type="button">从备份恢复</button><button class="btn" id="lrBackupExportLight" type="button" style="grid-column:1/-1">导出轻量备份 · 不含离线缓存</button></div><div class="sub" style="margin-top:9px;line-height:1.7">全量备份：应用数据 + CacheStorage 离线缓存。<br>轻量备份：仍包含全部应用用户数据，只省略可重新下载的离线缓存。两种格式都会尽可能使用 gzip 压缩。</div><input id="lrBackupFile" type="file" accept=".json,.gz,.json.gz,application/json,application/gzip" hidden><div id="lrBackupReport" class="sub" style="white-space:pre-wrap;overflow-wrap:anywhere;margin-top:12px;padding:11px;border-radius:12px;background:rgba(120,100,150,.07)">尚未执行备份。每次导出后，请确认文件确实出现在下载目录。</div><p class="sub" style="margin-top:10px;line-height:1.7">安全说明：备份文件可能包含聊天内容、角色资料、私人照片及上传音乐，请妥善保存。API Key 不会写入备份。当前本地备份不包含 Firebase / Firestore 等远端服务端数据、第三方账号云端资料或其他浏览器 / 设备数据。导入前会先下载当前现场安全备份。</p></div></details>`;
 const style=document.createElement('style');style.textContent='.lr-backup-fold{width:100%}.lr-backup-summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;padding:7px 2px;min-height:48px}.lr-backup-summary::-webkit-details-marker{display:none}.lr-backup-summary>span:first-child{display:grid;gap:4px}.lr-backup-summary strong{font-size:15px;color:var(--text,#3f3747)}.lr-backup-summary small{font-size:11px;color:var(--muted,#8b8190)}.lr-backup-fold-mark{width:31px;height:31px;flex:0 0 31px;display:grid;place-items:center;border-radius:50%;background:rgba(185,154,199,.14);color:var(--accent,#a98abc);font-size:18px}.lr-backup-fold[open] .lr-backup-fold-mark{transform:rotate(45deg)}.lr-backup-body{padding:12px 0 4px;border-top:1px solid var(--line,rgba(120,100,150,.16));margin-top:5px}';document.head.appendChild(style);
 app.append(card);
 $('lrBackupExportFull').addEventListener('click',exportAll);
 $('lrBackupExportLight').addEventListener('click',exportLight);
 $('lrBackupImport').addEventListener('click',()=>$('lrBackupFile').click());
 $('lrBackupFile').addEventListener('change',e=>{if(e.target.files?.[0])importAll(e.target.files[0])});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addPanel);else addPanel();
})();
