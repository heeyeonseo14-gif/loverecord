/* LOVE RECORD · independent visual zones and global bubble CSS */
(()=>{'use strict';
const GLASS_KEY='lr-visual-zones-v1',BUBBLE_KEY='lr-global-chat-bubble-css-v1';
const areas={desktop:'#launcher .launcher-grid .launcher-app .app-icon',homeWidgets:'#launcher .lr-home-profile, #launcher .lr-home-music-widget, #launcher .lr-photo-slot, #launcher .lr-countdown-card, #launcher .lr-character-spotlight-card',appCards:'.card:not(.lrw-card):not(.settings-info-card)',widgets:'#lrWidgetShelf .lrw-card',settings:'#settings .settings-info-card, #settings .settings-subpage .card',chat:'#chatMessages .chat-message-row .chat-bubble:not(.lr-transfer-bubble)'};
const allowed=new Set(['background','background-color','color','border','border-color','border-width','border-style','border-radius','box-shadow','backdrop-filter','-webkit-backdrop-filter','padding','padding-top','padding-right','padding-bottom','padding-left','font-size','font-weight','font-family','font-style','letter-spacing','line-height','opacity']);
function read(key){try{return localStorage.getItem(key)}catch(e){return null}}
function rgb(hex){let s=String(hex||'#fff').replace('#','');if(s.length===3)s=s.split('').map(x=>x+x).join('');let n=parseInt(s,16);return Number.isFinite(n)?[(n>>16)&255,(n>>8)&255,n&255]:[255,255,255]}
function styleFor(c){const [r,g,b]=rgb(c.tint),a=Math.min(100,Math.max(0,Number(c.opacity)||0))/100,h=Math.min(100,Math.max(0,Number(c.highlight)||0))/100,gx=Math.min(100,Math.max(0,Number(c.intensity)||0))/100,blur=Math.min(40,Math.max(0,Number(c.blur)||0)),radius=Math.min(40,Math.max(0,Number(c.radius)||0)),shadow=Math.min(100,Math.max(0,Number(c.shadow)||0))/100;return `background:linear-gradient(145deg,rgba(${r},${g},${b},${a}),rgba(${r},${g},${b},${a*.72}))!important;border:1px solid rgba(255,255,255,${h*.92})!important;border-radius:${radius}px!important;backdrop-filter:blur(${blur}px) saturate(${1+gx*.85})!important;-webkit-backdrop-filter:blur(${blur}px) saturate(${1+gx*.85})!important;box-shadow:inset 0 1px 0 rgba(255,255,255,${h*.85}),0 8px 24px rgba(25,25,25,${shadow*.14})!important;`}
function compile(raw){
 const src=String(raw||'');
 if(src.length>12000||/<\/style|url\s*\(|expression\s*\(|javascript:|@import|@charset|behavior\s*:|position\s*:/i.test(src))throw new Error('unsafe CSS');
 const clean=src.replace(/\/\*[\s\S]*?\*\//g,'');
 if((clean.match(/{/g)||[]).length!==(clean.match(/}/g)||[]).length)throw new Error('unbalanced CSS');
 const blocks=clean.match(/[^{}]+\{[^{}]*\}/g)||[];
 const map={
  '.lr-bubble':{single:'#chatMessages .chat-message-row .chat-bubble:not(.lr-transfer-bubble)',group:'#lrGroupConversation .lr-group-message-bubble:where(:not(.lr-transfer-bubble))'},
  '.lr-bubble-ai':{single:'#chatMessages .chat-message-row.ai .chat-bubble:not(.lr-transfer-bubble)',group:'#lrGroupConversation :where(.lr-group-message-row.is-character) .lr-group-message-bubble:where(:not(.lr-transfer-bubble))'},
  '.lr-bubble-user':{single:'#chatMessages .chat-message-row.user .chat-bubble:not(.lr-transfer-bubble)',group:'#lrGroupConversation :where(.lr-group-message-row.is-user) .lr-group-message-bubble:where(:not(.lr-transfer-bubble))'}
 };
 const out=[];
 for(const block of blocks){
  const p=block.indexOf('{'),selectors=block.slice(0,p).split(',').map(x=>x.trim());
  if(!selectors.length||selectors.some(x=>!Object.prototype.hasOwnProperty.call(map,x)))throw new Error('unsupported selector');
  const declarations=[];
  for(const item of block.slice(p+1,-1).split(';')){
   const d=item.trim();if(!d)continue;const k=d.indexOf(':');if(k<1)throw new Error('invalid declaration');
   const prop=d.slice(0,k).trim().toLowerCase(),value=d.slice(k+1).trim();
   if(!allowed.has(prop)||!value||value.length>180||/[{}<>;\\]/.test(value)||/url\s*\(|expression\s*\(|javascript:|!important|@/i.test(value))throw new Error('unsafe declaration');
   declarations.push(prop+':'+value);
  }
  if(!declarations.length)continue;
  const singleTargets=selectors.map(x=>map[x].single).filter(Boolean);
  const groupTargets=selectors.map(x=>map[x].group).filter(Boolean);
  if(singleTargets.length)out.push(singleTargets.join(',')+'{'+declarations.map(x=>x+' !important').join(';')+';}');
  // Group CSS deliberately remains non-important. Its per-group stylesheet is injected
  // after this global layer, so users can still override it from Group Settings > Custom CSS.
  if(groupTargets.length)out.push(groupTargets.join(',')+'{'+declarations.join(';')+';}');
 }
 return out.join('\n');
}
function getStyle(id){let s=document.getElementById(id);if(!s){s=document.createElement('style');s.id=id;document.head.appendChild(s)}return s}
function apply(){
 let glass={};try{glass=JSON.parse(read(GLASS_KEY)||'{}')||{}}catch(e){}
 let css='';
 Object.entries(areas).forEach(([id,selector])=>{
  const c=glass[id];if(!c||!c.enabled)return;
  css+=selector+'{'+styleFor(c)+'}\n';
  if(id==='chat'){
   // Use the same chat-glass controls in group conversations, but keep the group
   // rule non-important so the active group's own custom CSS can override it.
   css+='#lrGroupConversation .lr-group-message-bubble:where(:not(.lr-transfer-bubble)){'+styleFor(c).replace(/\s*!important/g,'')+'}\n';
  }
  if(id==='desktop'){
   const alpha=Math.min(100,Math.max(0,Number(c.opacity)||0))/100;
   css+='#launcher .launcher-grid .launcher-app .app-icon.has-custom-icon>img{opacity:'+alpha.toFixed(2)+'!important;transition:opacity .16s ease}\n';
  }
 });
 getStyle('lr-visual-zone-overrides').textContent=css;
 let bubble='';try{bubble=compile(read(BUBBLE_KEY)||'')}catch(e){console.warn('[LOVE RECORD] global bubble CSS was ignored:',e.message)}getStyle('lr-global-bubble-css').textContent=bubble;
}
window.LRAppearanceEnhancementsApply=apply;
window.addEventListener('storage',e=>{if(e.key===GLASS_KEY||e.key===BUBBLE_KEY)apply()});
apply();
})();
