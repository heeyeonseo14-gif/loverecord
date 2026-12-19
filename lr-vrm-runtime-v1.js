/* LOVE RECORD · Local VRM runtime
   VRM files remain in this browser's private IndexedDB. No avatar bytes are uploaded. */
(async function(){
 'use strict';
 const DB='lr-local-avatar-models-v1', STORE='models';
 const META_PREFIX='lr-local-avatar-meta-v1::';
 const DEFAULTS={you:{url:'./assets/lr-default-women.vrm',name:'lr-default-women.vrm',title:'Char.women',size:10468312},xu:{url:'./assets/lr-default-men.vrm',name:'lr-default-men.vrm',title:'Char.Men',size:12985364}};
 const $id=(owner,person)=>`${String(owner||'solo')}::${person==='xu'?'xu':'you'}`;
 const metaKey=(owner,person)=>META_PREFIX+encodeURIComponent(String(owner||'solo'))+'::'+(person==='xu'?'xu':'you');
 function readMeta(owner,person){try{const v=JSON.parse(localStorage.getItem(metaKey(owner,person))||'null');return v&&typeof v==='object'?v:null}catch(_){return null}}
 function writeMeta(owner,person,value){try{localStorage.setItem(metaKey(owner,person),JSON.stringify(value));return true}catch(_){return false}}
 let dbPromise=null;
 function openDB(){
  if(!('indexedDB' in window))return Promise.reject(new Error('此浏览器不支持本机模型存储'));
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
   const req=indexedDB.open(DB,1);
   req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'})};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('打开模型存储失败'));
   req.onblocked=()=>reject(new Error('模型存储正被其他页面占用，请先关闭其他 LOVE RECORD 页面'));
  }).catch(e=>{dbPromise=null;throw e});
  return dbPromise;
 }
 async function put(owner,person,blob,info){
  const id=$id(owner,person),db=await openDB(),storedName=blob.name||info?.name||'avatar.vrm';
  await new Promise((resolve,reject)=>{let tx;try{tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put({id,blob,name:storedName,size:blob.size||0,savedAt:Date.now()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('写入模型失败'));tx.onabort=()=>reject(tx.error||new Error('模型保存被中断'))}catch(e){reject(e)}});
  const meta={name:storedName,size:Number(blob.size)||0,savedAt:Date.now(),title:info?.title||'',author:info?.author||'',expression:'neutral',format:info?.format||'VRM',source:info?.source||'local-import'};
  if(!writeMeta(owner,person,meta))throw new Error('模型已保存，但本机状态写入失败；请检查浏览器存储空间');
  return meta;
 }
 async function get(owner,person){const db=await openDB(),id=$id(owner,person);return new Promise((resolve,reject)=>{try{const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(id);req.onsuccess=()=>resolve(req.result?.blob||null);req.onerror=()=>reject(req.error||new Error('读取本机模型失败'))}catch(e){reject(e)}})}
 async function getOrCreateDefault(owner,person){
  const kind=person==='xu'?'xu':'you';
  const saved=await get(owner,kind);if(saved)return saved;
  const def=DEFAULTS[kind];
  const response=await fetch(def.url,{cache:'force-cache'});
  if(!response.ok)throw new Error(`无法读取小屋默认人物模型（${response.status}）`);
  const blob=await response.blob();
  if(blob.size<1024*1024)throw new Error('小屋默认人物模型下载不完整，请刷新页面后重试');
  const data=readGLB(await blob.arrayBuffer());
  const humanoid=data.json.extensions?.VRM?.humanoid?.humanBones||[];
  if(!Array.isArray(humanoid)||humanoid.length<15)throw new Error('小屋默认人物模型骨骼数据不完整');
  return blob;
 }
 async function remove(owner,person){const db=await openDB(),id=$id(owner,person);await new Promise((resolve,reject)=>{try{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('删除本机模型失败'))}catch(e){reject(e)}});try{localStorage.removeItem(metaKey(owner,person))}catch(_){}}
 async function updateMeta(owner,person,patch){const kind=person==='xu'?'xu':'you';const d=DEFAULTS[kind];const current=readMeta(owner,kind)||{name:d.name,size:d.size,title:d.title,author:'Heeyeonn',expression:'neutral',format:'VRM 0.x',source:'bundled-default'};const next={...current,...patch};if(!writeMeta(owner,kind,next))throw new Error('无法更新本机模型设置');return next}
 function readGLB(buffer){
  if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<20)throw new Error('文件太小，不是有效的 VRM 文件');
  const view=new DataView(buffer);if(view.getUint32(0,true)!==0x46546c67)throw new Error('文件格式不正确：请选择 .vrm 文件');
  const version=view.getUint32(4,true);if(version!==2)throw new Error('只支持基于 GLB 2.0 的 VRM 文件');
  let offset=12,json=null;while(offset+8<=buffer.byteLength){const length=view.getUint32(offset,true),type=view.getUint32(offset+4,true);offset+=8;if(length<0||offset+length>buffer.byteLength)throw new Error('VRM 文件结构损坏');if(type===0x4e4f534a){const bytes=new Uint8Array(buffer,offset,length);json=JSON.parse(new TextDecoder().decode(bytes).replace(/[\u0000\u0020]+$/g,''));break}offset+=length}
  if(!json)throw new Error('VRM 文件缺少模型数据');
  const ext=json.extensions||{},vrm0=ext.VRM,vrm1=ext.VRMC_vrm;if(!vrm0&&!vrm1)throw new Error('这个文件不是 VRM（没有 VRM 模型信息）');
  const meta=vrm0?.meta||vrm1?.meta||{};
  const bones=vrm0?.humanoid?.humanBones||Object.values(vrm1?.humanoid?.humanBones||{});
  const groups=vrm0?.blendShapeMaster?.blendShapeGroups||[];
  return {json,meta,boneCount:Array.isArray(bones)?bones.length:0,expressions:groups.map(x=>x.presetName||x.name).filter(Boolean),format:vrm0?'VRM 0.x':'VRM 1.x'};
 }
 async function parseVRM(buffer){
  if(!window.LRVRM?.loader)throw new Error('VRM 加载模块尚未准备好');
  return new Promise((resolve,reject)=>{try{window.LRVRM.loader.parse(buffer,'',resolve,reject)}catch(e){reject(e)}});
 }
 const storage={getMeta:readMeta,put,get,getOrCreateDefault,remove,updateMeta};window.LRAvatarStorage=storage;
 let THREE=null,GLTFLoader=null,loader=null;
 try{
  THREE=await import('three');
  const m=await import('three/addons/loaders/GLTFLoader.js');GLTFLoader=m.GLTFLoader;
  loader=new GLTFLoader();window.THREE=THREE;
  function disposeParsed(gltf){try{gltf?.scene?.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}})}catch(_){}}
  window.LRVRM={ready:true,loader,validate:async buffer=>{const data=readGLB(buffer);if(data.boneCount<15)throw new Error('这个 VRM 缺少完整的人体骨骼，暂时不能作为农场人物');const probe=await parseVRM(buffer.slice(0));if(!probe?.scene)throw new Error('VRM 加载器无法读取这个模型');disposeParsed(probe);return {title:data.meta.title||'未命名角色',author:data.meta.author||'',format:data.format,boneCount:data.boneCount,expressions:data.expressions,license:data.meta.licenseName||'',allowedUserName:data.meta.allowedUserName||'',commercialUsageName:data.meta.commercialUsageName||data.meta.commercialUssageName||''}},load:async blob=>{const buffer=await blob.arrayBuffer();const info=readGLB(buffer);const gltf=await parseVRM(buffer);gltf.userData.lrVrmInfo=info;return gltf}};
 }catch(error){
  console.warn('[LR VRM] module loader unavailable; keeping legacy Three.js scene:',error);
  // Retain the existing farm scene even when module loading is blocked by a CDN/network restriction.
  if(!window.THREE){try{await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';s.onload=resolve;s.onerror=()=>reject(new Error('Three.js CDN unavailable'));document.head.appendChild(s)})}catch(e){console.warn('[LR 3D] Three.js unavailable:',e)}}
 }
 const farmScript=document.createElement('script');farmScript.src='./farm-home-3d.js?v=36';farmScript.async=false;farmScript.onerror=()=>console.error('[LR 3D] farm-home-3d.js failed to load');document.head.appendChild(farmScript);
})();
