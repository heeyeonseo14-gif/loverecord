(()=>{'use strict';
const DB='love-record-appearance-assets-v2',STORE='assets',KEY='yanyan-love-appearance-v1';
const FONT_ONLY=document.currentScript?.dataset?.fontOnly==='true';
const SYSTEM='-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif';
let activeFace=null,activeUrl='',activeBlobKey='';
let fontChannel=null;
try{if('BroadcastChannel' in window){fontChannel=new BroadcastChannel('lr-global-font-settings-v1');fontChannel.addEventListener('message',event=>{const data=event.data||{};if(data.type==='LR_GLOBAL_FONT_UPDATED')loadAndApply(data.appearance||null,false).catch(()=>{});});}}catch(_){fontChannel=null;}

function openDB(){return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error('字体数据库无法打开'));
});}
async function getAsset(key){const db=await openDB();return new Promise((resolve,reject)=>{
  const request=db.transaction(STORE,'readonly').objectStore(STORE).get(key);
  request.onsuccess=()=>{db.close();resolve(request.result||null);};
  request.onerror=()=>{db.close();reject(request.error||new Error('字体读取失败'));};
});}
async function readConfig(){
  try{const stored=await getAsset('settings');if(stored&&typeof stored==='object')return stored;}catch(_){}
  try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(_){return {};}
}
function applyStack(stack){
  document.documentElement.style.setProperty('--lr-global-font',stack);
  let style=document.getElementById('lr-global-font-style');
  if(!style){style=document.createElement('style');style.id='lr-global-font-style';(document.body||document.head||document.documentElement).appendChild(style);}
  else if(document.body&&style.parentNode!==document.body)document.body.appendChild(style);
  style.textContent=`
    html,body,body *{font-family:var(--lr-global-font)!important}
    html::before,html::after,body::before,body::after,body *::before,body *::after{font-family:var(--lr-global-font)!important}
  `;
  if(document.body&&!style.__lrObserver){
    const observer=new MutationObserver(records=>{
      const laterStyle=records.some(record=>[...record.addedNodes].some(node=>node!==style&&node.nodeType===1&&(node.tagName==='STYLE'||node.querySelector?.('style'))));
      if(laterStyle&&style.parentNode===document.body&&document.body.lastElementChild!==style)document.body.appendChild(style);
    });
    observer.observe(document.body,{childList:true,subtree:false});
    style.__lrObserver=observer;
  }
  document.documentElement.dataset.lrGlobalFontReady='true';
}
function removeActiveFace(){
  try{if(activeFace)document.fonts.delete(activeFace);}catch(_){}
  try{if(activeUrl)URL.revokeObjectURL(activeUrl);}catch(_){}
  activeFace=null;activeUrl='';activeBlobKey='';
}
function blobKey(blob){
  return [blob?.name||'',blob?.size||0,blob?.lastModified||0,blob?.type||''].join('|');
}
async function applyTheme(cfg){
  if(FONT_ONLY)return;
  const preset=cfg?.preset||'purple';
  const ios=preset==='ios'||!!cfg?.ios;
  const liquid=preset==='liquid'||!!cfg?.liquid;
  document.body?.classList.toggle('lr-theme-ios',ios);
  document.body?.classList.toggle('lr-theme-liquid',liquid);
  if(ios){
    document.documentElement.style.setProperty('--accent','#007aff');
    document.documentElement.style.setProperty('--purple','#007aff');
  }else if(liquid){
    document.documentElement.style.setProperty('--accent','#85878b');
    document.documentElement.style.setProperty('--purple','#85878b');
  }
  let theme=document.getElementById('lr-global-theme-skins-shared');
  if(!theme){theme=document.createElement('style');theme.id='lr-global-theme-skins-shared';document.head.appendChild(theme);}
  theme.textContent=`
    body.lr-theme-ios{background:#f2f2f7!important;color:#1c1c1e!important;--accent:#007aff;--purple:#007aff;--bg:#f2f2f7;--ink:#1c1c1e;--muted:#73737a;--line:rgba(60,60,67,.16)}
    body.lr-theme-ios .app-icon,body.lr-theme-ios .panel,body.lr-theme-ios .card,body.lr-theme-ios .dock,body.lr-theme-ios .bottom-nav,body.lr-theme-ios .nav-bar{background:rgba(250,250,252,.76)!important;border-color:rgba(255,255,255,.9)!important;box-shadow:0 12px 34px rgba(25,35,55,.08),inset 0 1px 0 rgba(255,255,255,.95)!important;backdrop-filter:blur(26px) saturate(1.3)!important;-webkit-backdrop-filter:blur(26px) saturate(1.3)!important}
    body.lr-theme-ios .app-icon{border-radius:22px!important}
    body.lr-theme-liquid{background:linear-gradient(135deg,#d7d8da,#ececee)!important;color:#343538!important;--accent:#85878b;--purple:#85878b;--bg:#d7d8da;--ink:#343538;--muted:#737579;--line:rgba(255,255,255,.68)}
    body.lr-theme-liquid .app-icon,body.lr-theme-liquid .panel,body.lr-theme-liquid .card,body.lr-theme-liquid .dock,body.lr-theme-liquid .bottom-nav,body.lr-theme-liquid .nav-bar{background:linear-gradient(135deg,rgba(255,255,255,.64),rgba(210,211,214,.42))!important;border:1px solid rgba(255,255,255,.76)!important;box-shadow:0 18px 48px rgba(53,54,58,.1),inset 0 1px 0 rgba(255,255,255,.86)!important;backdrop-filter:blur(30px) saturate(.5)!important;-webkit-backdrop-filter:blur(30px) saturate(.5)!important}
    body.lr-theme-liquid img{filter:grayscale(.65) saturate(.45)}
    body.lr-theme-liquid .app-icon{border-radius:25px!important}
  `;
}
async function loadAndApply(forcedConfig=null,broadcast=false){
  const cfg=forcedConfig&&typeof forcedConfig==='object'?forcedConfig:await readConfig();
  // Homepage typography follows the Appearance > Font Size slider (13–19px).
  // Values are semantic and interpolate smoothly; layout, icons and tap targets stay fixed.
  const configuredSize=Number(cfg?.fontSize);
  const homeBaseSize=Number.isFinite(configuredSize)?Math.min(19,Math.max(13,configuredSize)):15;
  const progress=(homeBaseSize-13)/6;
  const size=(min,max)=>`${(min+(max-min)*progress).toFixed(2)}px`;
  const root=document.documentElement;
  const homeTypography={
    '--lr-home-profile-kicker-size':size(10.5,13),
    '--lr-home-profile-name-size':size(21,25),
    '--lr-home-profile-id-size':size(13.5,17),
    '--lr-home-profile-bio-size':size(14.5,18),
    '--lr-home-profile-phrase-size':size(12.5,16),
    '--lr-home-music-label-size':size(10,12.5),
    '--lr-home-music-title-size':size(14,18.5),
    '--lr-home-music-artist-size':size(12,15.5),
    '--lr-home-music-time-size':size(10,12),
    '--lr-home-char-kicker-size':size(10,12.5),
    '--lr-home-char-name-size':size(20,25),
    '--lr-home-char-description-size':size(14.5,18),
    '--lr-home-app-label-size':size(12.5,16),
    '--lr-home-countdown-title-size':size(17,22),
    '--lr-home-countdown-number-size':size(26,38)
  };
  root.style.setProperty('--lr-home-font-scale',String(homeBaseSize/15));
  root.style.setProperty('--lr-home-font-size',`${homeBaseSize}px`);
  Object.entries(homeTypography).forEach(([name,value])=>root.style.setProperty(name,value));
  let stack=SYSTEM;
  if(cfg?.font==='serif')stack='Georgia,"Times New Roman",serif';
  if(cfg?.font==='custom'&&cfg.customFontName){
    try{
      const blob=await getAsset('custom-font');
      if(blob){
        const key=blobKey(blob);
        if(!activeFace||activeBlobKey!==key){
          removeActiveFace();
          activeUrl=URL.createObjectURL(blob);
          activeFace=new FontFace('LRCustomFont',`url("${activeUrl}")`,{display:'swap'});
          await activeFace.load();
          document.fonts.add(activeFace);
          activeBlobKey=key;
        }
        stack='"LRCustomFont",sans-serif';
      }
    }catch(error){console.warn('[LOVE RECORD] global custom font could not be loaded',error);}
  }
  if(cfg?.font!=='custom')removeActiveFace();
  applyStack(stack);
  await applyTheme(cfg||{});
  if(broadcast&&fontChannel){
    try{fontChannel.postMessage({type:'LR_GLOBAL_FONT_UPDATED',appearance:cfg||{}});}catch(_){}
  }
  return {font:cfg?.font||'system',customFontName:cfg?.customFontName||'',stack};
}
window.LRGlobalFontBroadcastAvailable=!!fontChannel;
window.LRReloadGlobalFont=(config)=>loadAndApply(config,true);
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||!event.data)return;
  if(event.data.type==='LR_GLOBAL_FONT_UPDATED')loadAndApply(event.data.appearance||null,false).catch(()=>{});
});
window.addEventListener('pageshow',()=>loadAndApply(null,false).catch(()=>{}));
loadAndApply(null,false).catch(error=>{console.warn('[LOVE RECORD] global font load failed',error);applyStack(SYSTEM);});
})();