/* LOVE RECORD V24 · chat UX v13
   Long-press actions, compact WeChat-like quote preview, per-chat character tools,
   IndexedDB-backed CSS presets and custom CSS persistence. */
(function(){
'use strict';
if(window.__lrChatUxV13)return;window.__lrChatUxV13=true;
const $=id=>document.getElementById(id);
const DB='love-record-extra-v1',STORE='assets';
let dbp;
function db(){if(dbp)return dbp;dbp=new Promise((resolve,reject)=>{const r=indexedDB.open(DB);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'key'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});return dbp}
async function put(key,value){const d=await db();return new Promise((res,rej)=>{const t=d.transaction(STORE,'readwrite');t.objectStore(STORE).put({key,value});t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
async function get(key){const d=await db();return new Promise((res,rej)=>{const r=d.transaction(STORE).objectStore(STORE).get(key);r.onsuccess=()=>res(r.result?.value??null);r.onerror=()=>rej(r.error)})}
async function del(key){const d=await db();return new Promise((res,rej)=>{const t=d.transaction(STORE,'readwrite');t.objectStore(STORE).delete(key);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})}
const cssKey=id=>'css:'+id,refKey=id=>'ref:'+id,promptKey=id=>'prompt:'+id,localPromptKey=id=>'lr-chat-image-prompt-v1:'+id;
async function readSavedPrompt(id){if(!id)return null;
 // The dedicated prompt record is the source of truth. Contact metadata can be stale when another settings handler saves an older snapshot.
 try{const v=await get(promptKey(id));if(typeof v==='string')return v}catch(e){console.warn('[LOVE RECORD] dedicated IndexedDB prompt read failed',e)}
 try{const v=localStorage.getItem(localPromptKey(id));if(v!==null)return v}catch(e){console.warn('[LOVE RECORD] local prompt mirror read failed',e)}
 try{const v=window.chatMeta?.(String(id))?.imagePrompt;if(typeof v==='string')return v}catch(e){console.warn('[LOVE RECORD] contact metadata prompt read failed',e)}
 return null}
async function writeSavedPrompt(id,value){if(!id)throw new Error('没有选择联系人');const text=String(value??'');
 // Save to a dedicated IndexedDB key and verify it independently of the contact metadata cache.
 await put(promptKey(id),text);const check=await get(promptKey(id));if(check!==text)throw new Error('提示词写入后校验不一致，请重试');
 try{localStorage.setItem(localPromptKey(id),text)}catch(e){console.warn('[LOVE RECORD] local prompt mirror unavailable; IndexedDB is saved',e)}
 return text}
async function readSavedReference(id){return id?await get(refKey(id)):null}
async function writeSavedReference(id,value){if(!id)throw new Error('没有选择联系人');if(value==null||value===''){await del(refKey(id));return null}await put(refKey(id),String(value));return get(refKey(id))}
window.LRChatImageAssets={readPrompt:readSavedPrompt,savePrompt:writeSavedPrompt,readReference:readSavedReference,saveReference:writeSavedReference,clearReference:async id=>del(refKey(id))};
function active(){try{const fromHost=typeof window.__lrGetActiveChatContactId==='function'?window.__lrGetActiveChatContactId():'';if(fromHost)return String(fromHost)}catch(e){}try{if(typeof activeChatContactId!=='undefined'&&activeChatContactId)return String(activeChatContactId)}catch(e){}return String(window.activeChatContactId||window.currentChatContactId||window.__lrActiveChatContactId||'')}
function meta(id=active()){return id&&typeof window.chatMeta==='function'?window.chatMeta(String(id)):{}}
function saveMetaFor(id,v){if(!id)throw new Error('没有选择联系人');if(typeof window.saveChatMetaSafely==='function')return window.saveChatMetaSafely(String(id),v);window.writeChatMeta(String(id),v);return Promise.resolve()}
function escape(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toast(s){if(typeof window.toast==='function')window.toast(s);else alert(s)}
function quoteText(row,message){
 if(message?.kind==='image'||row.querySelector('.lr-chat-image'))return '【引用图片：请结合这张聊天图片理解】';
 if(message?.kind==='sticker')return '[表情包]';
 return String(message?.text??row.querySelector('.chat-bubble')?.innerText??'').trim().slice(0,240)||'[消息]';
}
function ensureSingleQuotePreview(){
 let bar=$('lrSingleQuotePreview');if(bar)return bar;
 const composer=document.querySelector('#chat .chat-compose');if(!composer)return null;
 bar=document.createElement('div');bar.id='lrSingleQuotePreview';bar.className='lr-single-quote-preview';bar.hidden=true;
 bar.innerHTML='<div class="lr-single-quote-copy"><strong>引用消息</strong><span></span></div><button type="button" aria-label="取消引用">×</button>';
 composer.parentNode.insertBefore(bar,composer);
 bar.querySelector('button').addEventListener('click',clearSingleQuoteDraft);
 return bar;
}
const quoteDraftStorageKey=id=>'lr-single-quote-draft-v2:'+String(id||'');
function readQuoteDraftState(id=active()){
 const target=String(id||'');
 const current=window.__LR_SINGLE_QUOTE_DRAFT_V2;
 if(current&&(!current.contactId||!target||String(current.contactId)===target)&&Array.isArray(current.items)&&current.items.length)return current.items.slice(0,8);
 const input=$('chatInput');if(input?.dataset.lrQuoteDraft&&(!input.dataset.lrQuoteDraftContactId||!target||String(input.dataset.lrQuoteDraftContactId)===target)){try{const v=JSON.parse(input.dataset.lrQuoteDraft);if(Array.isArray(v)&&v.length)return v.slice(0,8)}catch(_){}}
 const preview=$('lrSingleQuotePreview');if(preview&&!preview.hidden&&preview.dataset.lrQuoteDraft&&(!preview.dataset.lrQuoteDraftContactId||!target||String(preview.dataset.lrQuoteDraftContactId)===target)){try{const v=JSON.parse(preview.dataset.lrQuoteDraft);if(Array.isArray(v)&&v.length)return v.slice(0,8)}catch(_){}}
 try{const v=JSON.parse(sessionStorage.getItem(quoteDraftStorageKey(target))||'[]');return Array.isArray(v)?v.slice(0,8):[]}catch(_){return []}
}
function getQuoteDraftForSend(contactId=active(),input=$('chatInput')){
 const target=String(contactId||active()||'');
 const normalize=value=>(Array.isArray(value)?value:[]).slice(0,8).map(q=>{const role=String(q?.role||(q?.senderType==='user'?'user':'assistant'));const raw=String(q?.senderName||'').trim();const senderName=role==='user'?'我':(!raw||['角色','引用消息','CHAR','联系人','未命名联系人'].includes(raw)?contactNameForQuote(target):raw);return {messageId:String(q?.messageId||''),senderName:String(senderName||'CHAR').slice(0,40),text:String(q?.text||'[消息]').replace(/\s+/g,' ').slice(0,240),kind:String(q?.kind||'text'),role};});
 const current=window.__LR_SINGLE_QUOTE_DRAFT_V2;
 const previewNode=$('lrSingleQuotePreview');
 const draftContact=String(input?.dataset?.lrQuoteDraftContactId||previewNode?.dataset?.lrQuoteDraftContactId||current?.contactId||'');
 if(draftContact&&target&&draftContact!==target)return [];
 if(current&&(!current.contactId||!target||String(current.contactId)===target)&&Array.isArray(current.items)&&current.items.length)return normalize(current.items);
 for(const source of [input?.dataset?.lrQuoteDraft,previewNode&&!previewNode.hidden?previewNode.dataset.lrQuoteDraft:null]){
  if(!source)continue;
  try{const parsed=JSON.parse(source);if(Array.isArray(parsed)&&parsed.length)return normalize(parsed)}catch(_){}
 }
 try{const parsed=JSON.parse(sessionStorage.getItem(quoteDraftStorageKey(target))||'[]');if(Array.isArray(parsed)&&parsed.length)return normalize(parsed)}catch(_){}
 return [];
}
function getSingleQuoteDraft(contactId=active()){return readQuoteDraftState(contactId)}
function setSingleQuoteDraft(items,contactIdOverride=active()){
 const input=$('chatInput');if(!input)return;
 const contactName=contactNameForQuote(contactIdOverride);
 const clean=(Array.isArray(items)?items:[]).slice(0,8).map(x=>{const role=String(x.role||'assistant');const rawName=String(x.senderName||'').trim();const senderName=role==='user'?'我':(!rawName||['角色','引用消息','CHAR','联系人'].includes(rawName)?contactName:rawName);return {messageId:String(x.messageId||''),senderName:senderName.slice(0,40),text:String(x.text||'[消息]').replace(/\s+/g,' ').slice(0,240),kind:String(x.kind||'text'),role};});
 if(!clean.length)return clearSingleQuoteDraft();
 const contactId=String(contactIdOverride||active());window.__LR_SINGLE_QUOTE_DRAFT_V2={contactId,items:clean,createdAt:Date.now()};
 const serialized=JSON.stringify(clean);input.dataset.lrQuoteDraft=serialized;input.dataset.lrQuoteDraftContactId=String(contactId);try{sessionStorage.setItem(quoteDraftStorageKey(contactId),serialized)}catch(_){}input.focus();
 const bar=ensureSingleQuotePreview();if(bar){bar.hidden=false;bar.dataset.lrQuoteDraft=serialized;bar.dataset.lrQuoteDraftContactId=String(contactId);[['display','inline-flex'],['width','min(190px, calc(100vw - 48px))'],['max-width','190px'],['min-width','0'],['height','30px'],['max-height','30px'],['overflow','hidden'],['align-self','flex-start'],['flex','0 0 auto'],['box-sizing','border-box']].forEach(([k,v])=>bar.style.setProperty(k,v,'important'));bar.querySelector('strong').textContent=clean.length>1?`引用 ${clean.length} 条`:`回复 ${clean[0].senderName}`;const previewText=clean.length>1?clean.map(x=>`${x.senderName}：${x.text}`).slice(0,2).join(' / ')+(clean.length>2?` 等 ${clean.length} 条`: ''):`${clean[0].text}`;bar.querySelector('span').textContent=previewText.slice(0,32)+(previewText.length>32?'…':'');}
}
function clearSingleQuoteDraft(contactId=active()){
 const input=$('chatInput');if(input&&(!input.dataset.lrQuoteDraftContactId||String(input.dataset.lrQuoteDraftContactId)===String(contactId||''))){delete input.dataset.lrQuoteDraft;delete input.dataset.lrQuoteDraftContactId;}
 if(window.__LR_SINGLE_QUOTE_DRAFT_V2&&String(window.__LR_SINGLE_QUOTE_DRAFT_V2.contactId||'')===String(contactId||''))delete window.__LR_SINGLE_QUOTE_DRAFT_V2;
 try{sessionStorage.removeItem(quoteDraftStorageKey(contactId))}catch(_){}
 const bar=$('lrSingleQuotePreview');if(bar){bar.hidden=true;delete bar.dataset.lrQuoteDraft;delete bar.dataset.lrQuoteDraftContactId;const copy=bar.querySelector('span');if(copy)copy.textContent=''}
}
function takeSingleQuoteDraft(contactId=active()){
 const items=readQuoteDraftState(contactId);clearSingleQuoteDraft(contactId);return items;
}
window.LRSingleQuoteDraft={set:setSingleQuoteDraft,get:getSingleQuoteDraft,forSend:getQuoteDraftForSend,take:takeSingleQuoteDraft,clear:clearSingleQuoteDraft};
function clearMenu(){document.querySelector('.lr-message-menu')?.remove()}
function contactNameForQuote(id){
 const target=String(id||active()||'');
 const invalid=new Set(['角色','联系人','CHAR','引用消息','未命名联系人']);
 try{
  const host=window.LRGroupChatHost;
  // Match the visible chat title first: it already includes the user's remark nickname.
  const displayName=String(host?.contactName?.(target)||'').trim();
  if(displayName&&!invalid.has(displayName)&&displayName!=='已删除联系人')return displayName;
  const person=host?.getPerson?.(target)||window.__LOVE_RECORD_GET_PEOPLE?.().find(item=>String(item?.id||'')===target)||null;
  const name=String(person?.name||'').trim();
  if(name&&!invalid.has(name))return name;
  const title=String($('systemAppTitle')?.textContent||'').trim();
  if(target===active()&&title&&!invalid.has(title))return title;
 }catch(_){}
 return 'CHAR';
}
function showMenu(row){
 clearMenu();const menu=document.createElement('div');menu.className='lr-message-menu';
 menu.innerHTML='<button type="button" data-do="quote">引用</button><button type="button" data-do="delete">删除消息</button>';
 document.body.appendChild(menu);
 const r=row.getBoundingClientRect(),w=Math.min(190,window.innerWidth-24);
 menu.style.cssText='position:fixed;z-index:99999;left:'+Math.max(12,Math.min(window.innerWidth-w-12,r.left))+'px;top:'+Math.max(12,Math.min(window.innerHeight-60,r.top-54))+'px;width:'+w+'px';
 menu.onclick=async e=>{const act=e.target.closest('button')?.dataset.do;if(!act)return;clearMenu();
  const contactId=active(),threads=window.readChatThreads(),list=threads[contactId]||[];
  const messageId=String(row.dataset.lrMessageId||'');
  let index=messageId?list.findIndex(item=>String(item?.id||'')===messageId):-1;
  if(index<0){const fallback=Number(row.dataset.lrMessageIndex??row.dataset.messageIndex);if(Number.isInteger(fallback)&&fallback>=0)index=fallback;}
  const message=Number.isInteger(index)&&index>=0?list[index]:null;
  if(act==='quote'){
   if(!message){toast('这条消息暂时无法引用，请刷新后重试');return;}
   setSingleQuoteDraft([{messageId:String(message.id||''),senderName:message.role==='user'?'我':String(message.name&& !['角色','引用消息','CHAR','联系人'].includes(String(message.name))?message.name:contactNameForQuote(contactId)),text:quoteText(row,message),kind:String(message.kind||'text'),role:String(message.role||'assistant')}],contactId);
  }
  if(act==='delete'){if(!confirm('确定删除这条消息吗？'))return;if(message){list.splice(index,1);threads[contactId]=list;await window.writeChatThreads(threads);window.renderChat?.();}}
 };
}
let pressTimer=null,pressedRow=null,moved=false;
function bindLongPress(){
 const host=$('chatMessages');if(!host||host.dataset.lrLongpress==='1')return;host.dataset.lrLongpress='1';
 host.addEventListener('contextmenu',e=>{const row=e.target.closest('.chat-message-row');if(row){e.preventDefault();showMenu(row)}});
 host.addEventListener('touchstart',e=>{const row=e.target.closest('.chat-message-row');if(!row)return;pressedRow=row;moved=false;pressTimer=setTimeout(()=>{if(!moved&&pressedRow)showMenu(pressedRow)},520)},{passive:true});
 host.addEventListener('touchmove',()=>{moved=true;clearTimeout(pressTimer)},{passive:true});
 ['touchend','touchcancel'].forEach(n=>host.addEventListener(n,()=>{clearTimeout(pressTimer);pressedRow=null}));
 host.addEventListener('click',e=>{if(!e.target.closest('.lr-message-menu'))clearMenu()});
}
function decorateRows(){
 const host=$('chatMessages');if(!host)return;
 host.querySelectorAll('.chat-message-row').forEach((row)=>{row.dataset.messageIndex=String(row.dataset.lrMessageIndex??row.dataset.messageIndex??'');const bubble=row.querySelector('.chat-bubble');if(!bubble||bubble.dataset.lrQuoteDecorated)return;bubble.dataset.lrQuoteDecorated='1';
  const raw=bubble.textContent||'';const imageQuote=raw.match(/^\[\[LRQUOTE_IMAGE\]\]([\s\S]*?)\[\[\/LRQUOTE_IMAGE\]\]\n?([\s\S]*)$/);const m=raw.match(/^\[\[LRQUOTE\]\]([\s\S]*?)\[\[\/LRQUOTE\]\]\n?([\s\S]*)$/);
  if(imageQuote){bubble.innerHTML='<div class="lr-quote-preview">▧ '+escape(imageQuote[1]||'引用了一张图片')+'</div><div class="lr-message-body">'+escape(imageQuote[2])+'</div>';}else if(m){bubble.innerHTML='<div class="lr-quote-preview">'+escape(m[1])+'</div><div class="lr-message-body">'+escape(m[2])+'</div>';}
 });
}
function injectSettings(){ /* Character image-generation fields now live in the People contact editor. */ }
async function loadSettings(){
 // Keep per-chat CSS restoration, but no longer render or save the per-contact image prompt here.
 const css=await get(cssKey(active()));const cssBox=$('lrChatCustomCss');if(cssBox&&css!==null)cssBox.value=css;
}
function bindSettings(){ /* Legacy prompt/reference controls intentionally removed from Chat Settings. */ }
function patchRender(){
 if(typeof window.renderChat!=='function'||window.renderChat.__lrV13)return;
 const old=window.renderChat;const fn=function(){const out=old.apply(this,arguments);decorateRows();bindLongPress();return out};fn.__lrV13=true;window.renderChat=fn;
}
function patchSend(){
 const input=$('chatInput'),send=$('chatSend');if(!input||!send)return;
 if(input.dataset.lrQuoteLegacyBound!=='1'){input.dataset.lrQuoteLegacyBound='1';input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&input.dataset.quoteText){setSingleQuoteDraft([{senderName:'引用消息',text:String(input.dataset.quoteText||'').slice(0,240),kind:'text'}]);delete input.dataset.quoteText;delete input.dataset.quoteIndex;}},true)}
 if(send.dataset.lrQuoteBound)return;send.dataset.lrQuoteBound='1';
 send.addEventListener('click',()=>{if(!getSingleQuoteDraft().length&&input.dataset.quoteText){setSingleQuoteDraft([{senderName:'引用消息',text:String(input.dataset.quoteText||'').slice(0,240),kind:'text'}]);delete input.dataset.quoteText;delete input.dataset.quoteIndex;}},{capture:true});
 if(input.dataset.lrQuoteDraft) setSingleQuoteDraft(getSingleQuoteDraft());
}
async function initCssPresets(){
 const area=$('lrCssPresetManager');if(!area||area.dataset.lrIdb==='1')return;area.dataset.lrIdb='1';
 const save=area.querySelector('#lrCssPresetSave'),apply=area.querySelector('#lrCssPresetApply'),delBtn=area.querySelector('#lrCssPresetDelete'),sel=area.querySelector('#lrCssPresetSelect');
 if(!area.dataset.lrCapture){area.dataset.lrCapture='1';area.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!['lrCssPresetSave','lrCssPresetApply','lrCssPresetDelete'].includes(b.id))return;e.preventDefault();e.stopImmediatePropagation();const sel=area.querySelector('#lrCssPresetSelect');try{const a=(await get('css-presets'))||[];if(b.id==='lrCssPresetSave'){const name=area.querySelector('#lrCssPresetName').value.trim(),value=$('lrChatCustomCss')?.value||'';if(!name||!value.trim())return toast('请填写预设名称和 CSS 内容');const i=a.findIndex(x=>x.name.toLowerCase()===name.toLowerCase());if(i>=0){if(!confirm('覆盖同名主题？'))return;a[i]={name,css:value,updatedAt:Date.now()}}else a.push({name,css:value,updatedAt:Date.now()});await put('css-presets',a);await refresh();toast('CSS 主题已保存 ♡')}else if(b.id==='lrCssPresetApply'){const v=a[Number(sel.value)];if(!v)return toast('请先选择主题');const box=$('lrChatCustomCss');if(box)box.value=v.css;toast('主题已载入，请点击保存设置')}else{const i=Number(sel.value);if(!a[i])return toast('请先选择预设');if(!confirm('删除这个主题？'))return;a.splice(i,1);await put('css-presets',a);await refresh()}}catch(err){toast('操作失败：'+err.message)}},true)}
 async function all(){return (await get('css-presets'))||[]}
 async function refresh(){const a=await all();sel.innerHTML='<option value="">选择已保存的主题</option>';a.forEach((v,i)=>{const o=document.createElement('option');o.value=i;o.textContent=v.name;sel.append(o)})}
 if(save)save.onclick=async()=>{const name=area.querySelector('#lrCssPresetName').value.trim(),value=$('lrChatCustomCss')?.value||'';if(!name||!value.trim()){toast('请填写预设名称和 CSS 内容');return}try{const a=await all(),i=a.findIndex(x=>x.name.toLowerCase()===name.toLowerCase()),item={name,css:value,updatedAt:Date.now()};if(i>=0){if(!confirm('覆盖同名主题？'))return;a[i]=item}else a.push(item);await put('css-presets',a);await refresh();toast('CSS 主题已保存 ♡')}catch(e){toast('保存失败：'+e.message)}};
 if(apply)apply.onclick=async()=>{const a=await all(),v=a[Number(sel.value)];if(!v)return toast('请先选择主题');const box=$('lrChatCustomCss');if(box){box.value=v.css;box.dispatchEvent(new Event('input',{bubbles:true}))}toast('主题已载入，请点击保存设置')};
 if(delBtn)delBtn.onclick=async()=>{const a=await all(),i=Number(sel.value);if(!a[i])return toast('请先选择预设');if(!confirm('删除这个主题？'))return;a.splice(i,1);await put('css-presets',a);refresh()};
 await refresh();
}
function installStyle(){
 const st=document.createElement('style');st.textContent=`
.lr-message-menu{display:flex;gap:0;padding:6px;background:#fff;border:1px solid #eadfee;border-radius:14px;box-shadow:0 8px 28px #49395722;overflow:hidden}
.lr-message-menu button{border:0;background:transparent;color:#66546e;padding:9px 15px;font:inherit;font-size:13px;white-space:nowrap}
.lr-message-menu button+button{border-left:1px solid #eee5f0;color:#a05c69}
.lr-quote-preview{padding:7px 10px;margin-bottom:7px;border-left:3px solid #b99ac8;background:rgba(120,90,140,.09);border-radius:0 8px 8px 0;color:#8d7b96;font-size:12px;line-height:1.5;white-space:pre-wrap}
.lr-single-message-quote{display:grid;gap:3px;box-sizing:border-box;width:100%;max-width:100%;min-width:0;max-height:66px;overflow:hidden;margin:0 0 8px;padding:7px 9px;border-left:3px solid #b99ac8;border-radius:0 9px 9px 0;background:rgba(120,90,140,.10);color:#8d7b96;font-size:10px;line-height:1.35}.lr-single-message-quote-item{display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px;min-width:0;align-items:baseline}.lr-single-message-quote-item strong{font-weight:600;white-space:nowrap}.lr-single-message-quote-item span{display:-webkit-box;min-width:0;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.lr-single-message-quote>small{font-size:9px;opacity:.75}.lr-single-quote-preview{display:flex;align-items:center;gap:6px;margin:0 0 6px 2px;padding:4px 7px;border:1px solid rgba(185,155,200,.28);border-left:3px solid #b99ac8;border-radius:10px;background:rgba(255,255,255,.82);color:#8d7b96;font-size:10px;width:min(190px,calc(100vw - 48px));max-width:190px;min-width:0;height:30px;max-height:30px;overflow:hidden;box-sizing:border-box;flex:none}.lr-single-quote-preview[hidden]{display:none!important}.lr-single-quote-copy{display:grid;gap:1px;min-width:0;flex:1;overflow:hidden;line-height:1.15}.lr-single-quote-copy strong{font-weight:600}.lr-single-quote-copy span{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;overflow-wrap:anywhere}.lr-single-quote-preview button{flex:none;width:26px;height:26px;border:0;border-radius:50%;background:rgba(185,155,200,.15);color:#8d7b96;font-size:18px}
.lr-message-body{white-space:pre-wrap}.lr-narration-label{display:flex!important;align-items:center;gap:9px;margin-top:15px}

`;document.head.appendChild(st);
}
function start(){installStyle();patchRender();decorateRows();bindLongPress();patchSend();const screen=$('chatSettingsScreen');if(screen){new MutationObserver(()=>{if(screen.classList.contains('show')){loadSettings();bindSettings();}}).observe(screen,{attributes:true,attributeFilter:['class']});}document.addEventListener('click',()=>{patchRender();patchSend();const section=document.querySelector('#chatSettingsScreen');if(section?.classList.contains('show')){bindSettings();initCssPresets();}},true);setTimeout(()=>{patchRender();patchSend();},500);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

(function(){const s=document.createElement('style');s.textContent='.lr-narration-card{display:flex;align-items:center;justify-content:space-between;gap:14px;border:1px solid rgba(183,150,197,.25)!important;border-radius:24px!important;padding:18px 19px!important;box-shadow:0 10px 28px rgba(110,82,125,.07);background:linear-gradient(135deg,#fff,#f8f1fb)!important}.lr-narration-copy h3{margin:0 0 6px;font-size:17px;font-weight:500;color:#594b61}.lr-narration-copy .sub{font-size:12px;line-height:1.6;color:#988b9e}.lr-switch{display:flex!important;align-items:center;gap:8px;padding:7px 10px;border-radius:99px;background:#f1eaf4;color:#8b7396;font-size:11px;white-space:nowrap}.lr-switch input{position:absolute;opacity:0;width:1px;height:1px}.lr-switch-track{width:46px;height:26px;border-radius:30px;background:#d8d0dc;position:relative;transition:.2s}.lr-switch-track:after{content:"";position:absolute;width:20px;height:20px;left:3px;top:3px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0002;transition:.2s}.lr-switch input:checked+.lr-switch-track{background:#b796c5}.lr-switch input:checked+.lr-switch-track:after{transform:translateX(20px)}.lr-narration-card.is-off{background:#fbf9fc!important}';document.head.appendChild(s)})();
