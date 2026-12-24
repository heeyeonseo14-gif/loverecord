/* LOVE RECORD · Group Chat 1.0
   Isolated group data, natural multi-character turn scheduler and group management.
   Does not write to the existing private-chat thread store. */
(function(){
'use strict';
if(window.__LRGroupChatV1)return;window.__LRGroupChatV1=true;
const DB_NAME='love-record-group-chat-v1',DB_VERSION=1;
const STORE_GROUPS='groups',STORE_MESSAGES='messages',STORE_TURNS='turns';
const $=id=>document.getElementById(id);
const host=()=>window.LRGroupChatHost||{};
let dbPromise=null,activeGroupId='',busy=false,sending=false,settingsOpen=false,settingsGroupId='',groupAvatarDraft='',groupBackgroundDraft='',groupUserAvatarDraft='',groupToolMode='';
let quoteDraft=null,groupSelectionMode=false,selectedGroupMessageIds=new Set(),groupPressTimer=null,groupLongPressTriggered=false,groupTransferDecisionId='',groupPressStartX=0,groupPressStartY=0;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const makeId=prefix=>prefix+'_'+(crypto?.randomUUID?crypto.randomUUID():Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10));
const getPerson=id=>host().getPerson?.(String(id))||null;
const getName=id=>host().contactName?.(String(id))||getPerson(id)?.name||'已删除联系人';
const selfPersonas=()=>Array.isArray(host().getSelfPersonas?.())?host().getSelfPersonas():[];
function groupUserProfile(group){const p=group?.userProfile;return p&&typeof p==='object'?p:{nickname:'',avatar:'',personaId:''}}
function groupUserPersona(group){const profile=groupUserProfile(group);return selfPersonas().find(x=>String(x.id)===String(profile.personaId||''))||null}
function groupUserNickname(group){const profile=groupUserProfile(group),persona=groupUserPersona(group);let account='';try{account=String(state?.name||'').trim()}catch(_){}return String(profile.nickname||persona?.nickname||persona?.name||account||'我').trim()||'我'}
function groupUserAvatar(group){return String(groupUserProfile(group).avatar||'')}
const notify=msg=>host().toast?.(msg);
/* Keep group-chat navigation state separate from the legacy private-chat body class.
   The legacy nav() and renderChat() routines may reset body classes/styles, so the
   root data attribute and the nav's hidden state are the authoritative guard. */
function setGroupDockMode(mode){
 const root=document.documentElement;
 if(mode){
  root.setAttribute('data-lr-group-chat-mode',mode);
  root.classList.add('lr-chat-dock-hidden');
 }else{
  root.removeAttribute('data-lr-group-chat-mode');
  root.classList.remove('lr-chat-dock-hidden');
 }
 document.querySelectorAll('nav.nav, .nav[aria-label="Dock"]').forEach(dock=>{
  if(mode){dock.hidden=true;dock.setAttribute('aria-hidden','true');dock.style.setProperty('display','none','important');dock.style.setProperty('visibility','hidden','important');dock.style.setProperty('pointer-events','none','important');}
  else{dock.hidden=false;dock.removeAttribute('aria-hidden');dock.style.removeProperty('display');dock.style.removeProperty('visibility');dock.style.removeProperty('pointer-events');}
 });
}
function openDB(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB_NAME,DB_VERSION);
  req.onupgradeneeded=()=>{
   const db=req.result;
   if(!db.objectStoreNames.contains(STORE_GROUPS))db.createObjectStore(STORE_GROUPS,{keyPath:'id'});
   if(!db.objectStoreNames.contains(STORE_MESSAGES)){const st=db.createObjectStore(STORE_MESSAGES,{keyPath:'id'});st.createIndex('groupId','groupId',{unique:false});st.createIndex('createdAt','createdAt',{unique:false});}
   if(!db.objectStoreNames.contains(STORE_TURNS)){const st=db.createObjectStore(STORE_TURNS,{keyPath:'id'});st.createIndex('groupId','groupId',{unique:false});}
  };
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('群聊数据库打开失败'));req.onblocked=()=>reject(new Error('群聊数据库正在被其他页面占用，请关闭重复页面后重试'));
 });
 return dbPromise;
}
async function getAll(store){const db=await openDB();return new Promise((resolve,reject)=>{const req=db.transaction(store,'readonly').objectStore(store).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error||new Error('群聊数据读取失败'))})}
async function getOne(store,id){const db=await openDB();return new Promise((resolve,reject)=>{const req=db.transaction(store,'readonly').objectStore(store).get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error||new Error('群聊数据读取失败'))})}
async function putOne(store,value){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(value);tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error||new Error('群聊数据保存失败'));tx.onabort=()=>reject(tx.error||new Error('群聊数据保存中断'))})}
async function deleteGroupData(groupId){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction([STORE_GROUPS,STORE_MESSAGES,STORE_TURNS],'readwrite');tx.objectStore(STORE_GROUPS).delete(groupId);for(const storeName of [STORE_MESSAGES,STORE_TURNS]){const store=tx.objectStore(storeName),idx=store.index('groupId'),req=idx.openCursor(IDBKeyRange.only(groupId));req.onsuccess=()=>{const cursor=req.result;if(cursor){cursor.delete();cursor.continue()}}}tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('群聊删除失败'))})}
async function listGroups(){const a=await getAll(STORE_GROUPS);return a.sort((x,y)=>(Number(y.updatedAt)||0)-(Number(x.updatedAt)||0))}
async function listMessages(groupId){const db=await openDB();return new Promise((resolve,reject)=>{const idx=db.transaction(STORE_MESSAGES,'readonly').objectStore(STORE_MESSAGES).index('groupId');const req=idx.getAll(IDBKeyRange.only(groupId));req.onsuccess=()=>resolve((req.result||[]).sort((a,b)=>(Number(a.createdAt)||0)-(Number(b.createdAt)||0)));req.onerror=()=>reject(req.error||new Error('群聊消息读取失败'))})}
async function saveGroup(group){group.updatedAt=Date.now();return putOne(STORE_GROUPS,group)}
async function saveMessage(message){await putOne(STORE_MESSAGES,message);try{window.dispatchEvent(new CustomEvent('lr-group-chat-updated',{detail:{groupId:message.groupId}}))}catch(_){}return message}
async function saveTurn(turn){return putOne(STORE_TURNS,turn)}
async function clearGroupStoreRows(storeName,groupId){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(storeName,'readwrite'),store=tx.objectStore(storeName);if(store.indexNames.contains('groupId')){const req=store.index('groupId').openCursor(IDBKeyRange.only(groupId));req.onsuccess=()=>{const cursor=req.result;if(cursor){cursor.delete();cursor.continue()}}}tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('群聊记录清理失败'));tx.onabort=()=>reject(tx.error||new Error('群聊记录清理已中断'))})}
function nextMessageTimestamp(group){return Math.max(Date.now(),(Number(group?.lastMessage?.createdAt)||0)+1)}
function snapshotMember(person){const meta=host().getChatMeta?.(person.id)||{};return {contactId:String(person.id),name:String(person.name||'未命名联系人'),role:String(person.role||''),avatar:String(meta.avatar||''),status:'active',joinedAt:Date.now(),removedAt:null}}
function groupActiveMembers(group){return (group.members||[]).filter(m=>m.status==='active'&&getPerson(m.contactId))}
async function syncUnavailableMembers(group){let changed=false;for(const m of group.members||[]){if(m.status==='active'&&!getPerson(m.contactId)){m.status='unavailable';m.unavailableAt=Date.now();changed=true}}if(changed)await saveGroup(group);return changed}
function groupAvatar(group){if(group.avatar)return `<img src="${esc(group.avatar)}" alt="">`;const text=String(group.name||'群').trim().slice(0,2)||'群';return esc(text)}
function messageAvatar(message,group){if(message.senderType==='user'){const avatar=groupUserAvatar(group);return avatar?`<img src="${esc(avatar)}" alt="${esc(groupUserNickname(group))}">`:esc(groupUserNickname(group).slice(0,1))};const member=(group.members||[]).find(m=>m.contactId===message.senderId);const person=getPerson(message.senderId);const meta=host().getChatMeta?.(message.senderId)||{};const avatar=meta.avatar||member?.avatar||'';if(avatar)return `<img src="${esc(avatar)}" alt="${esc(message.senderNameSnapshot||person?.name||'角色')}">`;return esc((message.senderNameSnapshot||person?.name||member?.name||'♡').slice(0,1))}
function deviceTimeZone(){return 'Asia/Shanghai'}
function timeLabel(at){if(!at)return '';const d=new Date(Number(at)),now=new Date(),tz=deviceTimeZone(),dayA=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(d),dayB=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);if(dayA===dayB)return d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:tz});return d.toLocaleDateString('zh-CN',{month:'2-digit',day:'2-digit',timeZone:tz})}
function stripInternalGroupTimeLabel(value){return String(value||'').replace(/【\s*消息(?:真实)?时间\s*[：:][^】]*】/g,'').replace(/\[\s*消息(?:真实)?时间\s*[：:][^\]]*\]/g,'').replace(/^\s*消息(?:真实)?时间\s*[：:][^\r\n]*$/gm,'').replace(/\n{3,}/g,'\n\n').trim()}
const DEFAULT_GROUP_TIME_ZONE='Asia/Shanghai';
function validGroupTimeZone(zone){return DEFAULT_GROUP_TIME_ZONE}
function groupTimeZone(group={}){return DEFAULT_GROUP_TIME_ZONE}
function exactGroupDateTime(at,group={}){const n=Number(at);if(!Number.isFinite(n)||n<=0)return '时间未知';return new Intl.DateTimeFormat('zh-CN',{timeZone:groupTimeZone(group),year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(n))}
function groupTimeDividerMarkup(at,group={}){const d=new Date(Number(at));if(!Number.isFinite(d.getTime()))return '';const label=d.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:groupTimeZone(group)});return `<div class="lr-group-time-divider"><span>${esc(label)}</span></div>`}
function safeMessageText(text){return esc(stripInternalGroupTimeLabel(text)).replace(/\r\n?/g,'\n').replace(/\n/g,'<br>')}
function ensureGroupList(){const chat=$('chat'),contacts=$('chatContacts');if(!chat||!contacts)return null;let list=$('lrGroupList');if(!list){list=document.createElement('section');list.id='lrGroupList';list.className='lr-group-list';contacts.parentNode.insertBefore(list,contacts)}return list}
async function renderGroupList(){const list=ensureGroupList();if(!list)return;try{const groups=await listGroups();for(const group of groups)await syncUnavailableMembers(group);const privateConversation=$('chatConversation'),chatRoot=$('chat');const oneToOneOpen=!!(privateConversation&&!privateConversation.hidden)||!!chatRoot?.classList.contains('is-conversation');if(activeGroupId||settingsOpen||oneToOneOpen){list.hidden=true;list.setAttribute('aria-hidden','true');return}list.hidden=!groups.length;list.setAttribute('aria-hidden',groups.length?'false':'true');list.innerHTML=groups.length?'<div class="lr-group-list-head"><span>GROUP CHATS</span><small>'+groups.length+' 个群聊</small></div>'+groups.map(g=>{
 const messagesCache=g.lastMessage||{};const preview=messagesCache.text||'群聊已创建，来打个招呼吧。';const senderName=messagesCache.senderType==='user'||messagesCache.senderName==='我'?groupUserNickname(g):messagesCache.senderName;const sender=senderName?senderName+'：':'';
 return `<button class="lr-group-list-item" type="button" data-lr-group-open="${esc(g.id)}"><span class="lr-group-list-avatar">${groupAvatar(g)}</span><span class="lr-group-list-copy"><strong>${esc(g.name||'未命名群聊')}</strong><small>${esc(sender+preview)}</small></span><span class="lr-group-list-meta"><small>${esc(timeLabel(messagesCache.createdAt||g.updatedAt))}</small><b>${(g.members||[]).filter(m=>m.status==='active'&&getPerson(m.contactId)).length} 人</b></span></button>`}).join(''):'';
 }catch(err){console.warn('[LOVE RECORD] group list render failed',err)}}
function setChatTopBar(group){const bar=$('systemAppbar'),title=$('systemAppTitle'),action=$('systemAppbarAction'),back=bar?.querySelector('.system-back');bar?.classList.add('show');if(title)title.textContent=settingsOpen?'群聊设置':(group.name||'群聊');if(action){action.hidden=!!settingsOpen;action.textContent='⚙';action.setAttribute('aria-label','群聊设置')}if(back)back.removeAttribute('data-launch-home')}
function groupMessageBody(m){
 if(m.kind==='voice')return window.LRMiniMaxVoice?.renderVoicePlayer?.(m.voiceAudioId,m.voiceDurationMs)||'<span class="lr-voice-file-missing">语音文件不可用</span>';
 if(m.kind==='image'||m.kind==='sticker')return `<div class="lr-group-attachment" data-group-attachment="${esc(m.attachmentId??'')}" data-group-remote-url="${m.kind==='sticker'&&/^https:\/\//i.test(String(m.remoteUrl||''))?esc(m.remoteUrl):''}" data-group-attachment-kind="${m.kind}" data-group-attachment-mode="${esc(m.stickerDisplayMode||'')}">图片加载中…</div>`;
 if(m.kind==='transfer'){
  const status=m.transferStatus==='accepted'?'已接收':m.transferStatus==='refunded'?'已退还':'';
  const canResolve=m.senderType==='character'&&!status;
  return `<div class="lr-group-transfer-card ${canResolve?'is-actionable':''}" ${canResolve?`role="button" tabindex="0" data-lr-group-transfer="${esc(m.id)}"`:''}><small>LOVE RECORD · A LITTLE GIFT</small><strong>${esc(m.currency||'￥')}${esc(m.amount||'0.00')}</strong><span>${esc(m.note||'给你的小心意')}</span><span class="lr-group-transfer-state">${status|| (canResolve?'点击查看 · 接收或退还':'模拟转账卡')}</span></div>`;
 }
 if(m.kind==='location'){const place=String(m.place||m.text||'未填写地点');const url='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place);return `<a class="lr-group-location-card" href="${esc(url)}" target="_blank" rel="noopener"><b>⌖　位置分享</b><span>${esc(place)}</span>${m.note?`<small>${esc(m.note)}</small>`:''}<small>点击打开地图搜索</small></a>`}
 if(m.kind==='order'){
  const items=Array.isArray(m.orderItems)?m.orderItems.map(x=>`${esc(x.name||'商品')} × ${Number(x.qty)||1}`).join('、'):esc(m.text||'订单已创建');
  const aiOrder=m.arrangedBy==='character',treatName=String(m.senderNameSnapshot||'TA');
  const kind=m.orderKind==='food'?'外卖订单':'购物订单';
  const headline=aiOrder?`${esc(treatName)}为你安排了${kind.replace('订单','')}`:`${kind}已创建`;
  const payment=aiOrder?'TA 请客 · 无需付款':'￥'+(Number(m.orderTotal)||0).toFixed(2);
  return `<article class="lr-order-card-compact lr-group-order-card"><div class="lr-order-card-head"><span>LOVE RECORD</span><span>✦ ${kind}</span></div><div class="lr-order-card-main"><strong class="lr-order-card-title">${headline}</strong><div class="lr-order-card-items">${items||'订单已创建'}</div><div class="lr-order-card-footer"><span>${aiOrder?'订单安排':'订单金额'}</span><b>${payment}</b></div><small class="lr-order-card-note">订单号 · ${esc(m.orderNo||'—')}</small></div></article>`;
 }
 return safeMessageText(m.text||'');
}
function groupMessageQuoteMarkup(m){
 const items=Array.isArray(m?.quotedItems)?m.quotedItems:(m?.quoteMessageId||m?.quotedText?[{senderName:m.quotedSenderName||'引用消息',text:m.quotedText||'[消息]'}]:[]);
 if(!items.length)return '';
 const first=items[0]||{};
 const body=String(first.text||'[消息]').replace(/\s+/g,' '),label=`↪ ${String(first.senderName||'引用消息').slice(0,4)}：${body.slice(0,10)}${body.length>10?'…':''}`;
 return `<div class="lr-group-quoted-message" aria-label="引用 ${items.length} 条消息" title="${esc(body.slice(0,180))}" style="display:block!important;box-sizing:border-box!important;width:min(118px,38vw)!important;max-width:min(118px,38vw)!important;min-width:0!important;height:18px!important;max-height:18px!important;overflow:hidden!important;white-space:nowrap!important;text-overflow:ellipsis!important;padding:2px 5px!important;margin:0 0 3px!important;line-height:13px!important;">${esc(label)}${items.length>1?` <small style="display:inline!important;">+${items.length-1}</small>`:''}</div>`;
}
function groupMessageMarkup(m,group){
 const selected=selectedGroupMessageIds.has(String(m.id));
 if(m.kind==='call-summary'){const c=m.callSummary||{},seconds=Math.max(0,Math.floor((Number(c.durationMs)||0)/1000)),duration=[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':'),markup=window.LRCallSystem?.formatSummary?.(c)||`<div class="lr-call-summary-row"><article class="lr-call-summary-card"><span class="lr-call-summary-icon">${c.mode==='video'?'▣':'☎'}</span><span class="lr-call-summary-copy"><strong>${c.status==='missed'?'未接来电':c.status==='declined'?'已拒绝':'已结束通话'}</strong><small>${c.mode==='video'?'视频通话':'语音通话'} · ${duration}</small></span></article></div>`;return `<div class="lr-group-call-summary" data-group-message-id="${esc(m.id)}" data-created-at="${Number(m.createdAt)||0}">${markup}</div>`;}
 if(m.senderType==='system')return `<div class="lr-group-system-message ${selected?'is-selected':''}" data-group-message-id="${esc(m.id)}" data-created-at="${Number(m.createdAt)||0}"><span>${esc(m.text||'')}</span></div>`;
 const isUser=m.senderType==='user';const name=isUser?groupUserNickname(group):(m.senderNameSnapshot||getName(m.senderId));
 const isOrder=m.kind==='order';
 return `<article class="lr-group-message-row ${isUser?'is-user':'is-character'} ${selected?'is-selected':''}" data-group-message-id="${esc(m.id)}" data-created-at="${Number(m.createdAt)||0}"><div class="lr-group-message-avatar">${messageAvatar(m,group)}</div><div class="lr-group-message-content"><div class="lr-group-message-name">${esc(name)} <time>${esc(timeLabel(m.createdAt))}</time></div>${groupMessageQuoteMarkup(m)}<div class="lr-group-message-bubble ${isOrder?'lr-order-bubble-host':''} ${m.kind==='transfer'?'lr-transfer-bubble':''} ${m.kind==='image'?'has-image':''} ${m.kind==='sticker'?'has-sticker':''}">${groupMessageBody(m)}</div></div></article>`;
}
async function hydrateGroupAttachments(root=$('lrGroupMessages')){
 const bridge=window.LRChatInteractionV11;if(!root)return;
 for(const node of root.querySelectorAll('[data-group-attachment],[data-group-remote-url]')){
  const id=node.dataset.groupAttachment,kind=node.dataset.groupAttachmentKind,remoteUrl=node.dataset.groupRemoteUrl||'';
  try{
   const url=kind==='sticker'&&/^https:\/\//i.test(remoteUrl)?remoteUrl:(id&&bridge?.loadAttachmentDataUrl?await bridge.loadAttachmentDataUrl(id):'');
   if(!url||!node.isConnected)continue;
   const img=document.createElement('img');img.alt=kind==='sticker'?'表情包':'聊天图片';img.className=kind==='sticker'?'lr-group-sticker-image':'lr-group-chat-image';
   if(kind==='sticker'){img.onload=()=>{const bubble=node.closest('.lr-group-message-bubble');if(!bubble)return;const forced=node.dataset.groupAttachmentMode;const compact=forced?forced==='compact':(img.naturalWidth>0&&img.naturalHeight>0&&Math.max(img.naturalWidth,img.naturalHeight)<=640&&img.naturalWidth*img.naturalHeight<=409600);bubble.classList.toggle('is-sticker-compact',compact);bubble.classList.toggle('is-sticker-bubble',!compact)}}
   img.onerror=()=>{if(node.isConnected)node.textContent='表情包图片链接暂不可用'};
   img.src=url;node.replaceChildren(img);
  }catch(err){if(node.isConnected)node.textContent='图片无法读取'}
 }
}
function renderGroupMessages(messages,group){const box=$('lrGroupMessages');if(!box)return;const root=$('lrGroupConversation');if(root)root.dataset.lrGroupId=String(group.id);let previousAt=0;const content=messages.map(m=>{const at=Number(m.createdAt)||0;const divider=at&&previousAt&&at-previousAt>=10*60*1000?groupTimeDividerMarkup(at,group):'';if(at)previousAt=at;return divider+groupMessageMarkup(m,group)}).join('');box.innerHTML=messages.length?content:'<div class="lr-group-empty">群聊还没有消息。<br>说点什么，让大家认识一下吧 ♡</div>';box.scrollTop=box.scrollHeight;hydrateGroupAttachments(box);updateGroupMessageToolbar();}
function appendGroupMessageToView(message,group){
 if(activeGroupId!==String(group.id)||settingsOpen)return;
 const box=$('lrGroupMessages');if(!box)return;
 box.querySelector('.lr-group-empty')?.remove();
 const previousNodes=[...box.querySelectorAll('[data-group-message-id][data-created-at]')];
 const previousAt=Number(previousNodes.at(-1)?.dataset.createdAt)||0;
 const newAt=Number(message.createdAt)||0;
 if(previousAt&&newAt&&newAt-previousAt>=10*60*1000){const dividerHolder=document.createElement('div');dividerHolder.innerHTML=groupTimeDividerMarkup(newAt,group);if(dividerHolder.firstElementChild)box.appendChild(dividerHolder.firstElementChild)}
 const holder=document.createElement('div');holder.innerHTML=groupMessageMarkup(message,group);
 const node=holder.firstElementChild;if(!node)return;
 node.classList.add('lr-group-message-arrive');box.appendChild(node);
 box.scrollTo?.({top:box.scrollHeight,behavior:'smooth'});if(!box.scrollTo)box.scrollTop=box.scrollHeight;
 hydrateGroupAttachments(node);updateGroupMessageToolbar();
}
function updateGroupMessageToolbar(){
 const bar=$('lrGroupMessageToolbar');if(!bar)return;
 const compactQuote=!groupSelectionMode&&!!quoteDraft;
 bar.classList.toggle('is-quote-preview',compactQuote);
 if(groupSelectionMode){bar.hidden=false;bar.removeAttribute('style');bar.innerHTML=`<span>已选择 ${selectedGroupMessageIds.size} 条消息</span><button type="button" data-group-toolbar="all">全选</button><button type="button" data-group-toolbar="quote" ${selectedGroupMessageIds.size?'':'disabled'}>引用所选</button><button type="button" data-group-toolbar="delete" ${selectedGroupMessageIds.size?'':'disabled'}>删除选中</button><button type="button" data-group-toolbar="cancel">取消</button>`;}
 else if(quoteDraft){const count=Array.isArray(quoteDraft.items)?quoteDraft.items.length:1;const first=quoteDraft.items?.[0]||quoteDraft;const full=String(first.text||quoteDraft.text||'[图片]').replace(/\s+/g,' ');const excerpt=full.slice(0,9)+(full.length>9?'…':'');const preview=count>1?`引用 ${count} 条消息`:`↪ ${String(first.senderName||quoteDraft.senderName||'消息').slice(0,6)}：${excerpt}`;bar.hidden=false;bar.style.setProperty('display','inline-flex','important');bar.style.setProperty('box-sizing','border-box','important');bar.style.setProperty('width','min(150px, calc(100vw - 48px))','important');bar.style.setProperty('max-width','min(150px, calc(100vw - 48px))','important');bar.style.setProperty('min-width','0','important');bar.style.setProperty('height','24px','important');bar.style.setProperty('min-height','24px','important');bar.style.setProperty('max-height','24px','important');bar.style.setProperty('overflow','hidden','important');bar.style.setProperty('align-self','flex-start','important');bar.style.setProperty('padding','2px 5px','important');bar.style.setProperty('margin','0 0 5px 8px','important');bar.innerHTML=`<span class="lr-group-quote-preview" title="${esc(full.slice(0,240))}">${esc(preview)}</span><button type="button" data-group-toolbar="cancel-quote" aria-label="取消引用">×</button>`;}
 else{bar.hidden=true;bar.removeAttribute('style');bar.innerHTML='';}
 const box=$('lrGroupMessages');box?.querySelectorAll('[data-group-message-id]').forEach(row=>row.classList.toggle('is-selected',selectedGroupMessageIds.has(String(row.dataset.groupMessageId))));
}
async function getGroupMessage(messageId){if(!activeGroupId)return null;return (await listMessages(activeGroupId)).find(m=>String(m.id)===String(messageId))||null;}
function ensureGroupMessageActionMenu(){let menu=$('lrGroupMessageActionMenu');if(menu)return menu;menu=document.createElement('div');menu.id='lrGroupMessageActionMenu';menu.className='lr-group-message-action-menu';menu.hidden=true;document.body.appendChild(menu);menu.addEventListener('click',async e=>{const button=e.target.closest('[data-group-message-action]');if(!button)return;const action=button.dataset.groupMessageAction,id=menu.dataset.messageId;menu.hidden=true;const message=await getGroupMessage(id);if(!message)return;if(action==='quote'){const senderName=message.senderType==='user'?groupUserNickname(await getOne(STORE_GROUPS,activeGroupId)):(message.senderNameSnapshot||getName(message.senderId));const quotedText=message.text||({image:'[图片]',sticker:'[表情包]',transfer:'转账卡',location:'位置分享',voice:'[语音消息]'}[message.kind]||'[消息]');const item={messageId:String(message.id),senderName,text:String(quotedText).replace(/\s+/g,' ').slice(0,240),senderType:message.senderType,kind:message.kind||'text'};quoteDraft={messageId:String(message.id),senderName,text:item.text,senderType:message.senderType,kind:message.kind||'text',items:[item]};groupSelectionMode=false;selectedGroupMessageIds.clear();updateGroupMessageToolbar();$('lrGroupInput')?.focus();}
 else if(action==='select'){groupSelectionMode=true;selectedGroupMessageIds=new Set([String(id)]);updateGroupMessageToolbar();}
 else if(action==='delete'){if(!confirm('确定删除这条群聊消息吗？'))return;await deleteGroupMessages([String(id)]);}
 });return menu;}
function showGroupMessageActionMenu(id,x,y){const menu=ensureGroupMessageActionMenu();menu.dataset.messageId=String(id);menu.innerHTML='<button type="button" data-group-message-action="quote">引用回复</button><button type="button" data-group-message-action="select">加入多选</button><button type="button" data-group-message-action="delete" class="danger">删除消息</button>';menu.hidden=false;const left=Math.max(10,Math.min((Number(x)||20)-70,window.innerWidth-175));const top=Math.max(10,Math.min((Number(y)||100)-120,window.innerHeight-160));menu.style.left=left+'px';menu.style.top=top+'px';}
async function deleteGroupMessages(ids){
 const unique=[...new Set((ids||[]).map(String))];if(!activeGroupId||!unique.length)return;
 const db=await openDB();await new Promise((resolve,reject)=>{const tx=db.transaction(STORE_MESSAGES,'readwrite'),store=tx.objectStore(STORE_MESSAGES);unique.forEach(id=>store.delete(id));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('消息删除失败'));tx.onabort=()=>reject(tx.error||new Error('消息删除已中断'))});
 const group=await getOne(STORE_GROUPS,activeGroupId);if(group){const remaining=await listMessages(activeGroupId);const last=remaining[remaining.length-1];group.lastMessage=last?{text:last.text||({image:'[图片]',sticker:'[表情包]',transfer:'转账卡',location:'位置分享'}[last.kind]||'新消息'),senderName:last.senderType==='user'?groupUserNickname(group):last.senderType==='system'?'系统':last.senderNameSnapshot,createdAt:last.createdAt}:null;await saveGroup(group);}
 if(quoteDraft&&(unique.includes(quoteDraft.messageId)||(quoteDraft.items||[]).some(item=>unique.includes(String(item.messageId)))))quoteDraft=null;selectedGroupMessageIds.clear();groupSelectionMode=false;await renderGroupConversation();notify(`已删除 ${unique.length} 条消息`);
}
function bindGroupMessageInteractions(){
 const box=$('lrGroupMessages');if(!box||box.dataset.lrInteractionsBound)return;box.dataset.lrInteractionsBound='1';
 box.addEventListener('pointerdown',e=>{const row=e.target.closest('[data-group-message-id]');if(!row||groupSelectionMode)return;groupLongPressTriggered=false;clearTimeout(groupPressTimer);groupPressStartX=e.clientX;groupPressStartY=e.clientY;const id=row.dataset.groupMessageId,x=e.clientX,y=e.clientY;groupPressTimer=setTimeout(()=>{groupLongPressTriggered=true;showGroupMessageActionMenu(id,x,y)},520)});
 box.addEventListener('pointermove',e=>{if(groupPressTimer&&Math.hypot(e.clientX-groupPressStartX,e.clientY-groupPressStartY)>12)clearTimeout(groupPressTimer)});
 ['pointerup','pointercancel','pointerleave'].forEach(type=>box.addEventListener(type,()=>clearTimeout(groupPressTimer)));
 box.addEventListener('contextmenu',e=>{const row=e.target.closest('[data-group-message-id]');if(!row)return;e.preventDefault();showGroupMessageActionMenu(row.dataset.groupMessageId,e.clientX,e.clientY)});
 box.addEventListener('click',e=>{if(groupLongPressTriggered){groupLongPressTriggered=false;return;}const row=e.target.closest('[data-group-message-id]');if(groupSelectionMode&&row){if(e.target.closest('a,button,[role=button]'))e.preventDefault();const id=String(row.dataset.groupMessageId);if(selectedGroupMessageIds.has(id))selectedGroupMessageIds.delete(id);else selectedGroupMessageIds.add(id);updateGroupMessageToolbar();return;}const transfer=e.target.closest('[data-lr-group-transfer]');if(transfer){e.preventDefault();openGroupTransferDecision(transfer.dataset.lrGroupTransfer);return;}});
 box.addEventListener('keydown',e=>{const transfer=e.target.closest('[data-lr-group-transfer]');if(transfer&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openGroupTransferDecision(transfer.dataset.lrGroupTransfer);}});
 const toolbar=$('lrGroupMessageToolbar');toolbar?.addEventListener('click',async e=>{const b=e.target.closest('[data-group-toolbar]');if(!b)return;const action=b.dataset.groupToolbar;if(action==='cancel'){groupSelectionMode=false;selectedGroupMessageIds.clear()}else if(action==='all'){const messages=await listMessages(activeGroupId);selectedGroupMessageIds=new Set(messages.map(m=>String(m.id)))}else if(action==='quote'){if(!selectedGroupMessageIds.size)return;const messages=await listMessages(activeGroupId);const group=await getOne(STORE_GROUPS,activeGroupId);const picked=messages.filter(m=>selectedGroupMessageIds.has(String(m.id)));const items=picked.slice(0,12).map(m=>({messageId:String(m.id),senderName:m.senderType==='user'?groupUserNickname(group):(m.senderNameSnapshot||getName(m.senderId)),text:String(m.text||({image:'[图片]',sticker:'[表情包]',transfer:'[转账卡]',location:'[位置分享]',voice:'[语音消息]'}[m.kind]||'[消息]')).replace(/\s+/g,' ').slice(0,240),senderType:m.senderType,kind:m.kind||'text'}));quoteDraft={messageId:'multi-'+Date.now(),senderName:`${items.length} 条消息`,text:`已引用 ${items.length} 条消息`,senderType:'multiple',kind:'text',items};groupSelectionMode=false;selectedGroupMessageIds.clear();$('lrGroupInput')?.focus()}else if(action==='delete'){if(!selectedGroupMessageIds.size)return;if(!confirm(`确定删除选中的 ${selectedGroupMessageIds.size} 条消息吗？`))return;await deleteGroupMessages([...selectedGroupMessageIds]);return}else if(action==='cancel-quote')quoteDraft=null;updateGroupMessageToolbar();});
 document.addEventListener('click',e=>{const menu=$('lrGroupMessageActionMenu');if(menu&&!menu.hidden&&!menu.contains(e.target))menu.hidden=true;});
}
function ensureGroupTransferDecisionModal(){let modal=$('lrGroupTransferDecision');if(modal)return modal;modal=document.createElement('div');modal.id='lrGroupTransferDecision';modal.className='lr-action-overlay';modal.hidden=true;modal.innerHTML='<section class="lr-action-sheet"><div class="lr-action-kicker">LOVE RECORD · A LITTLE GIFT</div><div class="lr-action-title">收到一张转账卡</div><div class="lr-action-desc" id="lrGroupTransferDecisionText">这是聊天中的模拟转账，不会发生真实付款。</div><div class="lr-action-buttons"><button type="button" data-group-transfer-choice="refunded">退还</button><button type="button" data-group-transfer-choice="accepted" class="primary">接收</button></div></section>';document.body.appendChild(modal);modal.addEventListener('click',async e=>{if(e.target===modal){modal.hidden=true;return}const b=e.target.closest('[data-group-transfer-choice]');if(!b||!groupTransferDecisionId)return;const id=groupTransferDecisionId;const message=await getGroupMessage(id);if(!message)return;message.transferStatus=b.dataset.groupTransferChoice;message.transferResolvedAt=Date.now();await saveMessage(message);modal.hidden=true;groupTransferDecisionId='';await renderGroupConversation();notify(message.transferStatus==='accepted'?'已接收这张模拟转账卡':'已退还这张模拟转账卡');});return modal;}
async function openGroupTransferDecision(id){const message=await getGroupMessage(id);if(!message||message.kind!=='transfer'||message.senderType!=='character'||message.transferStatus)return;groupTransferDecisionId=String(id);const modal=ensureGroupTransferDecisionModal();$('lrGroupTransferDecisionText').textContent=`${message.senderNameSnapshot||getName(message.senderId)} 给你转账 ￥${message.amount||'0.00'}。${message.note||'给你的小心意'}。这是模拟卡片，不会发生真实付款。`;modal.hidden=false;}
async function renderGroupConversation(){if(!activeGroupId)return;document.body.classList.remove('chat-directory-open');const group=await getOne(STORE_GROUPS,activeGroupId);if(!group){activeGroupId='';window.renderChat?.();return}await syncUnavailableMembers(group);
 const chat=$('chat'),list=$('chatContacts'),baseConv=$('chatConversation'),conv=$('lrGroupConversation'),settingsPage=$('lrGroupSettingsPage');if(!conv)return;conv.dataset.allowVoiceMessages=group.allowVoiceMessages===true?'1':'0';const groupMessageRoot=$('lrGroupMessages');if(groupMessageRoot)groupMessageRoot.dataset.allowVoiceMessages=group.allowVoiceMessages===true?'1':'0';
 if(chat)chat.classList.add('is-conversation','is-group-conversation');document.body.classList.add('chat-conversation-open');setGroupDockMode(settingsOpen?'settings':'conversation');
 if(list)list.hidden=true;if(baseConv)baseConv.hidden=true;const gl=$('lrGroupList');if(gl){gl.hidden=true;gl.setAttribute('aria-hidden','true')}
 setChatTopBar(group);if(settingsOpen){conv.hidden=true;if(settingsPage)settingsPage.hidden=false;if(chat)chat.classList.add('is-group-settings');setChatTopBar(group);return}else{if(settingsPage)settingsPage.hidden=true;if(chat)chat.classList.remove('is-group-settings');conv.hidden=false}
 const avatar=$('lrGroupHeaderAvatar');if(avatar)avatar.innerHTML=group.avatar?`<img src="${esc(group.avatar)}" alt="">`:esc((group.name||'群').slice(0,2));
 $('lrGroupHeaderName').textContent=group.name||'未命名群聊';$('lrGroupHeaderMembers').textContent=groupActiveMembers(group).length+' 位成员';
 const ann=$('lrGroupAnnouncement');ann.textContent=group.announcement||'';ann.hidden=!group.announcement;
 const msgs=await listMessages(activeGroupId);renderGroupMessages(msgs,group);applyGroupCustomCss(group);const messageBox=$('lrGroupMessages');if(messageBox){messageBox.style.removeProperty('background');messageBox.style.setProperty('background-image','none')}const wallpaperImage=group.backgroundImage?`linear-gradient(rgba(247,243,249,.22),rgba(247,243,249,.22)),url("${group.backgroundImage}")`:'none';document.documentElement.style.setProperty('--lr-active-chat-wallpaper-color',group.background||'#f7f3f9');document.documentElement.style.setProperty('--lr-active-chat-wallpaper-image',wallpaperImage);document.body.classList.toggle('lr-chat-wallpaper-active',!!group.backgroundImage);conv.style.setProperty('background-color','transparent','important');conv.style.setProperty('background-image','none','important');conv.style.setProperty('background-attachment','scroll','important');const turns=(await getAll(STORE_TURNS)).filter(t=>t.groupId===activeGroupId).sort((a,b)=>(Number(b.createdAt)||0)-(Number(a.createdAt)||0));const latestTurn=turns[0];
 $('lrGroupHint').textContent=busy?'角色正在群聊中…':latestTurn?.status==='interrupted'?'上一轮因页面关闭而中断；可以继续发送新消息。':'自然群聊 · 长按消息可引用或删除';
}
function openGroup(groupId){activeGroupId=String(groupId);window.LRMessageUX?.markRead?.('group',activeGroupId);settingsOpen=false;quoteDraft=null;groupSelectionMode=false;selectedGroupMessageIds.clear();host().setActiveChatContact?.('');document.body.classList.remove('chat-directory-open');const chat=$('chat'),list=$('lrGroupList'),conv=$('chatConversation');if(chat)chat.classList.add('is-conversation','is-group-conversation');if(list){list.hidden=true;list.setAttribute('aria-hidden','true')}if(conv)conv.hidden=true;document.body.classList.add('chat-conversation-open');setGroupDockMode('conversation');renderGroupConversation().catch(e=>{console.error(e);notify('打开群聊失败：'+e.message)})}
function backToList(){settingsOpen=false;document.body.classList.remove('lr-group-settings-open');activeGroupId='';quoteDraft=null;groupSelectionMode=false;selectedGroupMessageIds.clear();updateGroupMessageToolbar();try{localStorage.removeItem('lr-life-chat-context-v1');sessionStorage.removeItem('lr-life-active-group')}catch{}host().setActiveChatContact?.('');const conv=$('lrGroupConversation'),settingsPage=$('lrGroupSettingsPage'),chat=$('chat');if(conv)conv.hidden=true;if(settingsPage)settingsPage.hidden=true;if(chat)chat.classList.remove('is-conversation','is-group-conversation','is-group-settings');document.body.classList.remove('chat-conversation-open','lr-chat-wallpaper-active');setGroupDockMode('');const title=$('systemAppTitle'),action=$('systemAppbarAction'),back=$('systemAppbar')?.querySelector('.system-back');if(title)title.textContent='CHAT';if(action){action.hidden=false;action.textContent='＋';action.setAttribute('aria-label','添加联系人')}if(back)back.setAttribute('data-launch-home','');window.renderChat?.()}
async function openCreateGroup(){
 const people=host().getPeople?.()||[],box=$('lrCreateGroupMembers');if(!box)return;
 box.innerHTML=people.length?people.map(p=>`<label class="lr-group-picker-item"><input type="checkbox" value="${esc(p.id)}"><span><b>${esc(p.name||'未命名联系人')}</b><small>${esc(p.role||p.persona||'AI 联系人')}</small></span></label>`).join(''):'<div class="lr-group-empty-picker">还没有联系人，请先去「联系人」创建角色。</div>';
 $('lrNewGroupName').value='';$('lrCreateGroupModal').classList.add('show');$('lrCreateGroupModal').setAttribute('aria-hidden','false');document.body.style.overflow='hidden';
}
function closeCreateGroup(){const m=$('lrCreateGroupModal');m?.classList.remove('show');m?.setAttribute('aria-hidden','true');document.body.style.overflow=''}
async function createGroup(){
 const selected=[...$('lrCreateGroupMembers').querySelectorAll('input[type=checkbox]:checked')].map(x=>String(x.value));
 if(selected.length<2){notify('群聊至少需要选择两位联系人');return}
 const people=selected.map(getPerson).filter(Boolean);if(people.length<2){notify('请重新选择有效联系人');return}
 const name=String($('lrNewGroupName').value||'').trim()||people.slice(0,2).map(p=>p.name).join('、')+'的小群';
 const group={id:makeId('group'),name,avatar:'',background:'#f7f3f9',backgroundImage:'',announcement:'',ownerId:'user',userProfile:{nickname:'',avatar:'',personaId:''},members:people.map(snapshotMember),maxAiMessagesPerTurn:4,naturalMode:true,allowCharacterReplies:true,worldId:'',worldBookSelectionConfigured:true,memoryCount:50,autoMemoryCount:15,memorySummarizedThrough:0,longTermMemory:'',chatCustomCss:'',createdAt:Date.now(),updatedAt:Date.now(),status:'active',lastMessage:null};
 try{const welcome={id:makeId('msg'),groupId:group.id,senderType:'system',text:'群聊已创建。你可以开始聊天啦。',createdAt:nextMessageTimestamp(group)};group.lastMessage={text:welcome.text,senderName:'系统',createdAt:welcome.createdAt};await saveGroup(group);await saveMessage(welcome);closeCreateGroup();if($('chatAddModal')?.classList.contains('show'))$('chatAddModal').classList.remove('show');document.body.style.overflow='';await renderGroupList();openGroup(group.id);notify('群聊创建成功 ♡')}catch(err){console.error('[LOVE RECORD] group create failed',err);notify('创建群聊失败：'+err.message)}
}
function renderGroupImagePreview(id,value,emptyText){const box=$(id);if(!box)return;box.replaceChildren();if(value){const img=document.createElement('img');img.src=value;img.alt='群聊图片预览';box.appendChild(img)}else box.textContent=emptyText||'未设置';box.hidden=false}
async function compressGroupImage(file,maxSize=1200,quality=.82){if(!file||!String(file.type||'').startsWith('image/'))throw new Error('请选择图片文件');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=()=>reject(r.error||new Error('图片读取失败'));r.readAsDataURL(file)});const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('图片解码失败'));i.src=data});const scale=Math.min(1,maxSize/Math.max(img.naturalWidth||img.width,img.naturalHeight||img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round((img.naturalWidth||img.width)*scale));canvas.height=Math.max(1,Math.round((img.naturalHeight||img.height)*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('无法处理图片');ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',quality)}
function scopeGroupCss(input){
 const css=String(input||'').replace(/<\/style/gi,'');
 const root='#lrGroupConversation';
 const portalRoots=['#lrGroupPlusMenu','#lrGroupMessageActionMenu','.lr-group-message-action-menu','#lrGroupCharacterToolModal','#lrGroupDiaryModal','#lrGroupTransferDecision','#lrTransferModal','#lrLocationModal','#lrStickerModal','#lrChatCallInfoModal'];
 const findOpen=(text,from)=>{let quote='',comment=false,escape=false,paren=0;for(let i=from;i<text.length;i++){const c=text[i],n=text[i+1];if(comment){if(c==='*'&&n==='/'){comment=false;i++}continue}if(quote){if(escape){escape=false;continue}if(c==='\\'){escape=true;continue}if(c===quote)quote='';continue}if(c==='/'&&n==='*'){comment=true;i++;continue}if(c==='"'||c==="'"){quote=c;continue}if(c==='('||c==='[')paren++;else if(c===')'||c===']')paren=Math.max(0,paren-1);else if(c==='{'&&paren===0)return i}return -1};
 const findClose=(text,open)=>{let depth=1,quote='',comment=false,escape=false;for(let i=open+1;i<text.length;i++){const c=text[i],n=text[i+1];if(comment){if(c==='*'&&n==='/'){comment=false;i++}continue}if(quote){if(escape){escape=false;continue}if(c==='\\'){escape=true;continue}if(c===quote)quote='';continue}if(c==='/'&&n==='*'){comment=true;i++;continue}if(c==='"'||c==="'"){quote=c;continue}if(c==='{')depth++;else if(c==='}'&&--depth===0)return i}return text.length};
 const splitSelectors=text=>{const out=[];let start=0,depth=0,quote='';for(let i=0;i<text.length;i++){const c=text[i];if(quote){if(c==='\\'){i++;continue}if(c===quote)quote='';continue}if(c==='"'||c==="'"){quote=c;continue}if(c==='('||c==='[')depth++;else if(c===')'||c===']')depth=Math.max(0,depth-1);else if(c===','&&depth===0){out.push(text.slice(start,i));start=i+1}}out.push(text.slice(start));return out};
 const walk=text=>{let out='',pos=0;while(pos<text.length){const open=findOpen(text,pos);if(open<0){out+=text.slice(pos);break}const close=findClose(text,open),header=text.slice(pos,open),body=text.slice(open+1,close),trim=header.trim();let nextBody=body;if(/^@(media|supports|container|layer|document)\b/i.test(trim))nextBody=walk(body);else if(!trim.startsWith('@')){const selectors=splitSelectors(header).map(raw=>{const sel=raw.replace(/\/\*[\s\S]*?\*\//g,'').trim();if(!sel)return sel;if(sel===root||sel.startsWith(root+' ')||sel.startsWith(root+':')||sel.startsWith(root+'['))return sel;if(portalRoots.some(portal=>sel===portal||sel.startsWith(portal+' ')||sel.startsWith(portal+':')||sel.startsWith(portal+'[')))return 'html[data-lr-group-chat-mode=\"conversation\"] '+sel;return root+' '+sel});out+=selectors.join(',')+'{'+nextBody+'}';pos=close+1;continue}else{nextBody=body}out+=header+'{'+nextBody+'}';pos=close+1}return out};
 return walk(css);
}
function applyGroupCustomCss(group){let style=$('lrGroupCustomCssStyle');if(!style){style=document.createElement('style');style.id='lrGroupCustomCssStyle';document.head.appendChild(style)}style.textContent=scopeGroupCss(group?.chatCustomCss||'');if(group&&group.id)window.LRChatVisualEditorV1?.applyGroupConfig?.(group.chatVisualConfig||null);else if(window.__lrGroupVisualStyleDraft&&String(window.__lrGroupVisualStyleDraft.groupId)===String(activeGroupId))window.LRChatVisualEditorV1?.applyGroupConfig?.(window.__lrGroupVisualStyleDraft.config);}
function fillGroupCssExample(){
 const area=$('lrGroupCustomCss');if(!area)return;
 area.value=`/* LOVE RECORD · GROUP COMPLETE LIQUID GLASS THEME
   完整群聊示例模板：背景、顶部、公告、头像、成员昵称、时间戳、时间分割、系统提示、引用、气泡、图片/表情包、转账/订单/位置卡、选择工具栏、输入框、加号菜单中的每一张功能卡、@ 菜单、长按菜单和弹窗。
   所有颜色、边框、圆角、阴影、透明度、字号和间距都可以继续按需修改。
*/
#lrGroupConversation {
  --group-ink:#51445c;
  --group-muted:#a092aa;
  --group-line:rgba(255,255,255,.88);
  --group-glass:rgba(255,255,255,.76);
  color:var(--group-ink);
}

/* 聊天容器与顶部 */
#lrGroupConversation { background:transparent; }
#lrGroupConversation .lr-group-head {
  background:rgba(250,247,252,.84)!important;
  color:#584765!important;
  border-bottom:1px solid var(--group-line)!important;
  box-shadow:0 5px 18px rgba(75,55,90,.05);
  backdrop-filter:blur(22px) saturate(145%);
  -webkit-backdrop-filter:blur(22px) saturate(145%);
  padding:13px 15px;
}
#lrGroupConversation .lr-group-avatar,
#lrGroupConversation .lr-group-head-avatar {
  border:1px solid #fff;
  border-radius:16px;
  box-shadow:0 5px 16px rgba(80,60,95,.12);
}
#lrGroupConversation .lr-group-head-copy strong { color:#584765!important;font-size:15px;letter-spacing:.04em; }
#lrGroupConversation .lr-group-head-copy small { color:#a092aa!important;font-size:10px; }
#lrGroupConversation .lr-group-head-action {
  background:rgba(255,255,255,.86)!important;
  border:1px solid rgba(255,255,255,.96)!important;
  color:#8e76a0!important;border-radius:50%!important;
  box-shadow:0 4px 13px rgba(88,64,104,.08);
}

/* 群公告 */
#lrGroupConversation .lr-group-announcement {
  background:rgba(239,231,244,.78)!important;color:#897995!important;
  border:1px solid rgba(255,255,255,.78);border-radius:0 0 15px 15px;
  padding:10px 14px;font-size:12px;line-height:1.7;
  backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
}

/* 聊天背景、消息间距、头像、成员名与时间戳 */
#lrGroupConversation .lr-group-messages {
  background-color:rgba(247,242,250,.28)!important;
  color:#51445c;gap:15px;padding:18px 13px 22px;
}
#lrGroupConversation .lr-group-message-row { gap:9px;align-items:flex-start; }
#lrGroupConversation .lr-group-message-avatar {
  background:linear-gradient(145deg,#f5edf8,#dfd2e8)!important;
  color:#806b8a!important;border:1px solid rgba(255,255,255,.96);
  box-shadow:0 4px 12px rgba(80,60,95,.09);
  border-radius:50%;
}
#lrGroupConversation .lr-group-message-name {
  color:#9b8da5!important;font-size:10px;letter-spacing:.025em;padding:0 4px;
}
#lrGroupConversation .lr-group-message-name time { color:#aa9bad!important;font-size:10px; }
#lrGroupConversation .lr-group-time-divider {
  color:#9b8aa5!important;margin:15px 0;font-size:10px;letter-spacing:.04em;
}
#lrGroupConversation .lr-group-time-divider:before,
#lrGroupConversation .lr-group-time-divider:after { background:rgba(160,142,171,.22)!important;height:1px; }
#lrGroupConversation .lr-group-time-divider span {
  padding:4px 11px;border-radius:999px!important;
  background:rgba(255,255,255,.72)!important;color:#9b8aa5!important;
  border:1px solid rgba(255,255,255,.94)!important;
  box-shadow:0 3px 10px rgba(85,67,105,.04);
}

/* 角色气泡、用户气泡、消息文字 */
#lrGroupConversation .lr-group-message-bubble {
  background:rgba(255,255,255,.80)!important;color:#493f51!important;
  border:1px solid rgba(255,255,255,.96)!important;
  border-radius:22px 22px 22px 7px!important;
  box-shadow:0 8px 23px rgba(85,67,105,.075)!important;
  backdrop-filter:blur(22px) saturate(145%);
  -webkit-backdrop-filter:blur(22px) saturate(145%);
  padding:11px 14px;font-size:14px;line-height:1.75;
}
#lrGroupConversation .lr-group-message-row.is-user .lr-group-message-bubble {
  background:linear-gradient(135deg,rgba(218,199,234,.88),rgba(199,178,220,.76))!important;
  color:#493957!important;border-radius:22px 22px 7px 22px!important;
  border-color:rgba(255,255,255,.94)!important;
}
#lrGroupConversation .lr-group-message-bubble :is(strong,b,em,i,a,code,pre,blockquote,ul,ol,li) { color:inherit; }
#lrGroupConversation .lr-group-message-bubble a { text-decoration:underline;text-underline-offset:2px; }
#lrGroupConversation .lr-group-message-bubble code { background:rgba(130,105,145,.1);border-radius:5px;padding:1px 4px; }
#lrGroupConversation .lr-group-message-bubble.has-image,
#lrGroupConversation .lr-group-message-bubble.has-sticker {
  background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important;
}

/* 系统提示、引用、消息状态 */
#lrGroupConversation .lr-group-system-message span {
  background:rgba(255,255,255,.72)!important;color:#a094a5!important;
  border:1px solid rgba(255,255,255,.9);border-radius:999px;
  padding:5px 11px;font-size:10px;
}
#lrGroupConversation .lr-group-quoted-message {
  display:inline-block!important;box-sizing:border-box!important;width:fit-content!important;max-width:min(78%,320px)!important;max-height:42px!important;overflow:hidden!important;
  background:rgba(236,228,241,.62)!important;border-left:3px solid #b99ac7!important;
  color:#897895!important;border-radius:0 9px 9px 0!important;
  padding:5px 8px!important;margin:0 0 5px!important;font-size:10px!important;line-height:1.3!important;
}
#lrGroupConversation .lr-group-quote-preview {
  display:block;box-sizing:border-box;max-width:calc(100% - 74px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  background:rgba(236,228,241,.62)!important;border-left:3px solid #b99ac7!important;color:#897895!important;
  border-radius:0 9px 9px 0!important;padding:5px 8px!important;font-size:10px!important;line-height:1.3!important;
}
#lrGroupConversation .lr-group-quoted-message strong,
#lrGroupConversation .lr-group-quoted-message span { color:inherit!important; }
#lrGroupConversation .lr-group-message-row.is-selected { outline:2px solid rgba(164,132,183,.7);outline-offset:3px; }

/* 图片、表情包 */
#lrGroupConversation .lr-group-chat-image,
#lrGroupConversation .lr-group-sticker-image {
  background:rgba(255,255,255,.35)!important;
  border:1px solid rgba(255,255,255,.92)!important;
  border-radius:18px!important;
  box-shadow:0 8px 23px rgba(79,61,99,.13)!important;
}

/* 转账卡、订单卡、位置卡及其他消息卡 */
#lrGroupConversation .lr-group-transfer-card,
#lrGroupConversation .lr-group-order-card {
  background:linear-gradient(145deg,rgba(192,164,210,.98),rgba(157,126,181,.98))!important;
  color:#fff!important;border:1px solid rgba(255,255,255,.78)!important;
  border-radius:23px!important;box-shadow:0 12px 28px rgba(112,79,139,.18)!important;
  padding:17px 18px;
}
#lrGroupConversation .lr-group-transfer-card :is(strong,b,span,small),
#lrGroupConversation .lr-group-order-card :is(strong,b,span,small) { color:inherit!important; }
#lrGroupConversation .lr-group-location-card {
  background:rgba(250,246,252,.92)!important;color:#6c5877!important;
  border:1px solid rgba(185,155,200,.34)!important;border-radius:17px!important;
  padding:14px 16px;box-shadow:0 6px 18px rgba(110,83,128,.08)!important;
}
#lrGroupConversation .lr-group-location-card :is(b,span,small) { color:inherit!important; }
#lrGroupConversation .lr-group-attachment { color:#9b8da5!important; }

/* 多选工具栏与输入区域 */
#lrGroupConversation .lr-group-message-toolbar {
  background:rgba(255,255,255,.82)!important;color:#887b90!important;
  border-top:1px solid rgba(255,255,255,.92)!important;
  backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
}
#lrGroupConversation .lr-group-message-toolbar button {
  background:rgba(255,255,255,.88)!important;color:#766680!important;
  border:1px solid rgba(169,151,179,.24)!important;border-radius:999px!important;
}
#lrGroupConversation .lr-group-compose {
  background:rgba(255,255,255,.80)!important;
  border-top:1px solid rgba(255,255,255,.94)!important;
  padding:10px 11px calc(10px + env(safe-area-inset-bottom));
  backdrop-filter:blur(24px) saturate(145%);-webkit-backdrop-filter:blur(24px) saturate(145%);
  box-shadow:0 -5px 20px rgba(80,60,95,.045);
}
#lrGroupConversation .lr-group-compose textarea {
  background:rgba(255,255,255,.74)!important;color:#4d4057!important;
  border:1px solid rgba(255,255,255,.96)!important;border-radius:17px!important;
  font-size:14px;line-height:1.55;padding:11px 13px;
}
#lrGroupConversation .lr-group-compose textarea::placeholder { color:#aa9eaf!important; }
#lrGroupConversation .lr-group-plus,
#lrGroupConversation .lr-group-at,
#lrGroupConversation .lr-group-send,
#lrGroupConversation .lr-group-ai-call {
  border-radius:15px!important;box-shadow:0 5px 15px rgba(109,82,128,.10)!important;
}
#lrGroupConversation .lr-group-plus,
#lrGroupConversation .lr-group-at { background:rgba(255,255,255,.9)!important;color:#806b8a!important;border:1px solid rgba(255,255,255,.96)!important; }
#lrGroupConversation .lr-group-send,
#lrGroupConversation .lr-group-ai-call { background:#a98ab9!important;color:#fff!important;border:1px solid #a98ab9!important; }
#lrGroupConversation .lr-group-hint { background:transparent!important;color:#a99eae!important; }

/* 群聊 @ 菜单 */
#lrGroupConversation .lr-group-mention-menu {
  background:rgba(255,252,255,.96)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.96)!important;border-radius:17px!important;
  box-shadow:0 12px 32px rgba(75,55,94,.16)!important;
  backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);
}
#lrGroupConversation .lr-group-mention-menu button { color:#594a66!important;border-radius:11px!important; }
#lrGroupConversation .lr-group-mention-menu button:active { background:rgba(185,155,200,.18)!important; }

/* ＋ 菜单：菜单面板、标题、关闭键、每一张功能卡、图标与文字 */
#lrGroupPlusMenu { background:rgba(49,37,58,.16)!important; }
#lrGroupPlusMenu .lr-chat-action-sheet {
  background:rgba(255,252,255,.94)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.98)!important;border-radius:27px 27px 0 0!important;
  box-shadow:0 -14px 38px rgba(75,55,94,.18)!important;
  backdrop-filter:blur(25px) saturate(145%)!important;-webkit-backdrop-filter:blur(25px) saturate(145%)!important;
}
#lrGroupPlusMenu .lr-chat-action-head { border-bottom:1px solid rgba(185,155,200,.18);padding-bottom:12px; }
#lrGroupPlusMenu .lr-chat-action-title { color:#594a66!important;font-size:16px;letter-spacing:.04em; }
#lrGroupPlusMenu .lr-chat-action-close { background:rgba(238,230,243,.9)!important;color:#806b8a!important;border-radius:50%!important; }
#lrGroupPlusMenu .lr-chat-action-grid { gap:9px 8px!important; }
#lrGroupPlusMenu .lr-chat-action-item {
  background:rgba(247,242,250,.78)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.94)!important;border-radius:17px!important;
  box-shadow:0 4px 13px rgba(85,67,105,.055)!important;
  min-height:82px!important;padding:10px 5px!important;
}
#lrGroupPlusMenu .lr-chat-action-item:active { background:rgba(224,210,234,.7)!important; }
#lrGroupPlusMenu .lr-chat-action-icon { background:rgba(220,205,232,.62)!important;color:#9175a2!important;border-radius:13px!important; }
#lrGroupPlusMenu .lr-chat-action-label { color:#594a66!important;font-size:11px!important; }

/* 长按消息菜单（独立挂载到 body） */
#lrGroupMessageActionMenu {
  background:rgba(255,252,255,.96)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.98)!important;border-radius:17px!important;
  box-shadow:0 12px 32px rgba(58,43,67,.18)!important;
  backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
}
#lrGroupMessageActionMenu button { background:transparent!important;color:#594a66!important;border-radius:11px!important;padding:11px 13px; }
#lrGroupMessageActionMenu button:active { background:rgba(185,155,200,.18)!important; }
#lrGroupMessageActionMenu button.danger { color:#a76f78!important; }

/* 由群聊打开的功能弹窗：心声/行程、日记、转账、位置、表情包、通话 */
#lrGroupCharacterToolModal .lr-action-sheet,
#lrGroupDiaryModal .lr-action-sheet,
#lrGroupTransferDecision .lr-action-sheet,
#lrTransferModal .lr-action-sheet,
#lrLocationModal .lr-action-sheet,
#lrStickerModal .lr-sticker-sheet,
#lrChatCallInfoModal .lr-action-sheet {
  background:rgba(255,252,255,.95)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.98)!important;border-radius:25px!important;
  box-shadow:0 20px 55px rgba(70,50,88,.18)!important;
  backdrop-filter:blur(24px) saturate(145%)!important;-webkit-backdrop-filter:blur(24px) saturate(145%)!important;
}
#lrGroupCharacterToolModal .lr-action-title,
#lrGroupDiaryModal .lr-action-title,
#lrGroupTransferDecision .lr-action-title,
#lrTransferModal .lr-action-title,
#lrLocationModal .lr-action-title,
#lrChatCallInfoModal .lr-action-title { color:#594a66!important; }
#lrGroupCharacterToolModal .lr-action-desc,
#lrGroupDiaryModal .lr-action-desc,
#lrGroupTransferDecision .lr-action-desc,
#lrTransferModal .lr-action-desc,
#lrLocationModal .lr-action-desc,
#lrChatCallInfoModal .lr-action-desc { color:#95879e!important; }
#lrGroupCharacterToolModal button,
#lrGroupDiaryModal button,
#lrGroupTransferDecision button,
#lrTransferModal button,
#lrLocationModal button,
#lrStickerModal button,
#lrChatCallInfoModal button { border-radius:999px; }
#lrGroupDiaryModal input,#lrGroupDiaryModal textarea,
#lrTransferModal input,#lrLocationModal input,#lrLocationModal textarea {
  background:rgba(255,255,255,.86)!important;color:#51445c!important;
  border:1px solid rgba(185,155,200,.28)!important;border-radius:14px!important;
}

/* 细化聊天画布：聊天壁纸仍可由背景设置管理；也可用这里的颜色/渐变覆盖消息区域 */
#lrGroupConversation .lr-group-messages {
  background-image:linear-gradient(180deg,rgba(247,242,250,.20),rgba(247,242,250,.34))!important;
  background-color:rgba(247,242,250,.22)!important;
  background-size:cover;background-position:center;
  scrollbar-color:rgba(165,142,180,.35) transparent;
}
#lrGroupConversation #lrGroupMessages {
  background-color:rgba(247,242,250,.22)!important;
  background-image:linear-gradient(180deg,rgba(247,242,250,.20),rgba(247,242,250,.34))!important;
  background-size:cover;background-position:center;
}
#lrGroupConversation .lr-group-message-content { gap:5px;min-width:0; }
#lrGroupConversation .lr-group-message-row.is-user .lr-group-message-content { align-items:flex-end;text-align:right; }
#lrGroupConversation .lr-group-message-name time { margin-left:7px;opacity:.85; }
#lrGroupConversation .lr-group-message-bubble :is(p,ul,ol,li,blockquote) { margin-block:4px;color:inherit; }
#lrGroupConversation .lr-group-message-bubble img { max-width:100%;border-radius:12px; }
#lrGroupConversation .lr-group-message-bubble :is(hr,pre) { border-color:rgba(150,125,168,.22); }
#lrGroupConversation .lr-group-message-bubble :is(s,del) { opacity:.72; }
#lrGroupConversation .lr-group-message-bubble :is(mark) { background:rgba(230,207,145,.35);color:inherit; }
#lrGroupConversation .lr-order-card-compact,
#lrGroupConversation .lr-order-card-compact * { box-sizing:border-box; }
#lrGroupConversation .lr-order-card-compact {
  background:linear-gradient(145deg,rgba(192,164,210,.96),rgba(157,126,181,.96))!important;
  color:#fff!important;border:1px solid rgba(255,255,255,.82)!important;
  border-radius:19px!important;box-shadow:0 10px 25px rgba(112,79,139,.17)!important;
}
#lrGroupConversation .lr-order-card-compact :is(strong,b,span,small,p) { color:inherit!important; }
#lrGroupConversation .lr-group-empty { color:#9b8da5!important; }
#lrGroupConversation .lr-group-compose textarea:focus { outline:2px solid rgba(173,145,190,.28);outline-offset:1px; }
#lrGroupConversation .lr-group-plus:disabled,
#lrGroupConversation .lr-group-at:disabled,
#lrGroupConversation .lr-group-ai-call:disabled,
#lrGroupConversation .lr-group-send:disabled { opacity:.48;filter:saturate(.65); }

/* ＋ 菜单的全屏遮罩和每一张功能卡：每个 data 属性都能单独覆盖 */
#lrGroupPlusMenu .lr-chat-action-backdrop { background:rgba(39,29,48,.28)!important;backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px); }
#lrGroupPlusMenu .lr-chat-action-item :is(span,b,strong,small) { color:inherit; }
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="image"] { background:rgba(235,226,244,.86)!important; }
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="sticker"] { background:rgba(250,231,239,.82)!important; }
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="transfer"] { background:rgba(235,231,249,.86)!important; }
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="location"] { background:rgba(225,239,239,.84)!important; }
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="voice-call"],
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="video-call"] { background:rgba(229,236,247,.86)!important; }
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="schedule"],
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="thought"],
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="journal"] { background:rgba(244,238,229,.86)!important; }
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="market"] { background:rgba(231,242,232,.86)!important; }
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="call-permission"],
#lrGroupPlusMenu .lr-chat-action-item[data-lr-group-action="call-history"] { background:rgba(239,234,244,.86)!important; }
#lrGroupPlusMenu .lr-chat-action-item :is(.lr-chat-action-icon) { width:42px;height:42px;display:grid;place-items:center; }
#lrGroupPlusMenu .lr-chat-action-item:focus-visible,
#lrGroupMessageActionMenu button:focus-visible { outline:2px solid #a98ab9;outline-offset:2px; }

/* 弹窗遮罩、标题、说明、输入控件、按钮和成员选择卡 */
#lrGroupCharacterToolModal,#lrGroupDiaryModal,#lrGroupTransferDecision,
#lrTransferModal,#lrLocationModal,#lrStickerModal,#lrChatCallInfoModal { background:rgba(39,29,48,.30)!important; }
#lrGroupCharacterToolModal .lr-group-tool-member {
  background:rgba(247,242,250,.88)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.94)!important;border-radius:15px!important;
}
#lrGroupCharacterToolModal .lr-group-tool-member :is(b,small) { color:inherit!important; }
#lrGroupDiaryModal label,#lrTransferModal label,#lrLocationModal label { color:#8f8099!important; }
#lrGroupDiaryModal :is(input,textarea,select),#lrTransferModal :is(input,textarea,select),#lrLocationModal :is(input,textarea,select) { font:inherit; }
#lrGroupDiaryModal .lr-group-diary-status { color:#96879f!important; }
`;
 applyGroupCustomCss({chatCustomCss:area.value});
 area.dispatchEvent(new Event('input',{bubbles:true}));
}
async function searchGroupHistory(){if(!settingsGroupId)return;const keyword=String($('lrGroupSearchKeyword')?.value||'').trim().toLocaleLowerCase(),box=$('lrGroupSearchResults');if(!keyword){box.innerHTML='<div class="lr-group-search-empty">先输入要查找的关键词。</div>';return}const group=await getOne(STORE_GROUPS,settingsGroupId),messages=await listMessages(settingsGroupId),hits=[];messages.forEach((m,index)=>{const text=String(m.text||'');const who=m.senderType==='user'?groupUserNickname(group):m.senderType==='system'?'系统':(m.senderNameSnapshot||getName(m.senderId));if((text+' '+who).toLocaleLowerCase().includes(keyword))hits.push({m,index,who})});box.innerHTML=hits.length?hits.slice(-40).reverse().map(({m,index,who})=>`<button type="button" class="lr-group-search-hit" data-lr-group-hit="${esc(m.id)}"><small>${esc(who)} · ${esc(timeLabel(m.createdAt))}</small>${esc(String(m.text||'').slice(0,220))}</button>`).join(''):'<div class="lr-group-search-empty">没有找到相关聊天记录。</div>';}
async function deleteGroupHistory(){if(!settingsGroupId)return;if(!confirm('确定删除这个群聊的全部消息记录吗？群聊消息、关联的外卖/购物订单卡，以及本群语音/视频通话记录都会清除；群成员、群设置、生活集市订单账本和已保存的长期记忆会保留。'))return;const id=settingsGroupId;try{window.LRChatHistoryTombstones?.markCleared('group',id);if(!window.LRCallSystem?.clearConversation||!window.LoveRecordLifeApps?.clearConversationChatHistory)throw new Error('聊天关联清理模块尚未就绪，请刷新后重试');const tasks=[clearGroupStoreRows(STORE_MESSAGES,id),clearGroupStoreRows(STORE_TURNS,id),window.LRCallSystem.clearConversation('group',id),Promise.resolve(window.LoveRecordLifeApps.clearConversationChatHistory('group',id))];await Promise.all(tasks);const group=await getOne(STORE_GROUPS,id);if(group){group.lastMessage=null;group.memorySummarizedThrough=0;await saveGroup(group);/* Update the hidden conversation DOM now, so closing settings never reveals stale deleted messages. */renderGroupMessages([],group)}$('lrGroupSearchResults').innerHTML='<div class="lr-group-search-empty">聊天记录已删除。</div>';notify('群聊消息、关联订单卡及本群语音/视频通话记录已全部删除')}catch(err){console.error('[LOVE RECORD] group history linked cleanup failed',err);notify('删除群聊记录失败：'+(err.message||'请重试'))}}
async function saveGroupLongMemory(){if(!settingsGroupId)return;try{const group=await getOne(STORE_GROUPS,settingsGroupId);if(!group)return;group.longTermMemory=String($('lrGroupLongMemoryText').value||'').trim().slice(0,9000);await saveGroup(group);notify('群聊长期记忆已保存 ♡')}catch(err){notify('群聊长期记忆保存失败：'+err.message)}}
async function clearGroupLongMemory(){if(!settingsGroupId)return;if(!confirm('确定清空这个群聊的长期记忆吗？成员个人长期记忆不会受到影响。'))return;try{const group=await getOne(STORE_GROUPS,settingsGroupId);if(!group)return;group.longTermMemory='';group.memorySummarizedThrough=(await listMessages(settingsGroupId)).filter(m=>m.senderType==='user'||m.senderType==='character').length;await saveGroup(group);$('lrGroupLongMemoryText').value='';notify('群聊长期记忆已清空')}catch(err){notify('清空长期记忆失败：'+err.message)}}
function bindGroupAdvancedSettings(){
 const bind=(id,event,fn)=>{const el=$(id);if(el&&!el.dataset.lrBound){el.dataset.lrBound='1';el.addEventListener(event,fn)}};
 bind('lrGroupSearchButton','click',searchGroupHistory);bind('lrGroupSearchKeyword','keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchGroupHistory()}});bind('lrGroupDeleteHistory','click',deleteGroupHistory);
 bind('lrGroupCssExample','click',fillGroupCssExample);bind('lrGroupCssClear','click',()=>{const el=$('lrGroupCustomCss');if(el)el.value='';applyGroupCustomCss({chatCustomCss:''})});bind('lrGroupCustomCss','input',()=>applyGroupCustomCss({chatCustomCss:$('lrGroupCustomCss').value}));
 bind('lrGroupToggleLongMemory','click',()=>{const panel=$('lrGroupLongMemoryPanel');panel.hidden=!panel.hidden;$('lrGroupToggleLongMemory').textContent=panel.hidden?'查看 / 编辑长期记忆':'收起长期记忆'});bind('lrGroupSaveLongMemory','click',saveGroupLongMemory);bind('lrGroupClearLongMemory','click',clearGroupLongMemory);
 bind('lrGroupSearchResults','click',e=>{const b=e.target.closest('[data-lr-group-hit]');if(!b)return;const id=b.dataset.lrGroupHit;closeGroupSettings();setTimeout(()=>{const row=document.querySelector(`#lrGroupMessages [data-group-message-id="${CSS.escape(id)}"]`);row?.scrollIntoView({behavior:'smooth',block:'center'});if(row){row.classList.add('lr-group-search-highlight');setTimeout(()=>row.classList.remove('lr-group-search-highlight'),2200)}},50)});
}
async function openGroupSettings(){if(!activeGroupId)return;await host().waitForWorldBooks?.();const group=await getOne(STORE_GROUPS,activeGroupId);if(!group)return;settingsGroupId=group.id;
 $('lrGroupEditName').value=group.name||'';$('lrGroupEditAnnouncement').value=group.announcement||'';$('lrGroupAllowVoiceMessages').checked=group.allowVoiceMessages===true;$('lrGroupBackgroundActivityEnabled').checked=group.backgroundActivityEnabled===true;$('lrGroupBackgroundInterval').value=group.backgroundIntervalMinutes?String(group.backgroundIntervalMinutes):'';$('lrGroupStrongTimeAwareness').checked=group.strongTimeAwarenessEnabled!==false;$('lrGroupTimeZone').value=groupTimeZone(group);$('lrGroupForegroundEnabled').checked=group.foregroundAutonomousEnabled===true;$('lrGroupForegroundInterval').value=String(Math.min(30,Math.max(1,Number(group.foregroundIntervalMinutes)||2)));$('lrGroupForegroundCount').value=String(group.foregroundMessagesPerRun||'2-3');$('lrGroupReplyLimit').value=String(groupReplyLimit(group));$('lrGroupBackground').value=group.background||'#f7f3f9';$('lrGroupWorldBook').innerHTML='<option value="">不选择世界书</option>'+(host().getWorldBooks?.()||[]).map(w=>`<option value="${esc(w.id)}">${esc(w.name||'未命名世界书')}</option>`).join('');$('lrGroupWorldBook').value=group.worldId||'';$('lrGroupMemoryCount').value=String(group.memoryCount||50);$('lrGroupAutoMemoryCount').value=String(group.autoMemoryCount||15);$('lrGroupCustomCss').value=group.chatCustomCss||'';$('lrGroupLongMemoryText').value=group.longTermMemory||'';$('lrGroupLongMemoryPanel').hidden=true;$('lrGroupToggleLongMemory').textContent='查看 / 编辑长期记忆';$('lrGroupSearchKeyword').value='';$('lrGroupSearchResults').innerHTML='';applyGroupCustomCss(group);groupAvatarDraft=group.avatar||'';groupBackgroundDraft=group.backgroundImage||'';const profile=groupUserProfile(group);groupUserAvatarDraft=profile.avatar||'';$('lrGroupUserNickname').value=profile.nickname||'';$('lrGroupUserPersona').innerHTML='<option value="">不指定自设</option>'+selfPersonas().map(p=>`<option value="${esc(p.id)}">${esc(p.name||'未命名自设')}${p.role?' · '+esc(p.role):''}</option>`).join('');$('lrGroupUserPersona').value=profile.personaId||'';renderGroupImagePreview('lrGroupUserAvatarPreview',groupUserAvatarDraft,'我');renderGroupImagePreview('lrGroupAvatarPreview',groupAvatarDraft,'群');renderGroupImagePreview('lrGroupBackgroundPreview',groupBackgroundDraft,'未设置背景图片');
 renderManageMembers(group);renderAddMembers(group);settingsOpen=true;const chat=$('chat'),conv=$('lrGroupConversation'),page=$('lrGroupSettingsPage');if(chat)chat.classList.add('is-group-settings');document.body.classList.add('lr-group-settings-open');if(conv)conv.hidden=true;if(page){page.hidden=false;page.setAttribute('aria-hidden','false')}document.body.classList.add('chat-conversation-open');setGroupDockMode('settings');setChatTopBar(group);}
function closeGroupSettings(){settingsOpen=false;const page=$('lrGroupSettingsPage'),chat=$('chat'),conv=$('lrGroupConversation');if(page){page.hidden=true;page.setAttribute('aria-hidden','true')}document.body.classList.remove('lr-group-settings-open');if(chat)chat.classList.remove('is-group-settings');if(conv&&activeGroupId)conv.hidden=false;if(activeGroupId){document.body.classList.add('chat-conversation-open');setGroupDockMode('conversation');setChatTopBar({name:$('lrGroupHeaderName')?.textContent||'群聊'})}else{document.body.classList.remove('chat-conversation-open');setGroupDockMode('')}}
function renderManageMembers(group){const box=$('lrGroupManageMembers');if(!box)return;box.innerHTML=(group.members||[]).map(m=>{const p=getPerson(m.contactId),missing=!p||m.status==='unavailable',removed=m.status==='removed';const name=p?.name||m.name||'已删除联系人';return `<div class="lr-group-member-row" data-lr-group-contact="${esc(m.contactId)}"><span class="lr-group-member-avatar">${esc(name.slice(0,1))}</span><span class="lr-group-member-info"><b>${esc(name)}</b><small data-lr-member-note>${missing?'联系人已删除，保留历史':removed?'已从群聊移除':esc(p?.role||m.role||'群成员')}</small></span>${!missing&&!removed?`<button type="button" class="lr-group-member-remove" data-lr-group-remove="${esc(m.contactId)}">移除</button>`:''}</div>`}).join('')||'<div class="lr-group-empty-picker">暂无群成员</div>';const count=$('lrGroupMemberCount');if(count)count.textContent=groupActiveMembers(group).length+' 位成员'}
function renderAddMembers(group){const box=$('lrGroupAddMembers');if(!box)return;const active=new Set((group.members||[]).filter(m=>m.status==='active').map(m=>String(m.contactId)));const people=(host().getPeople?.()||[]).filter(p=>!active.has(String(p.id)));box.innerHTML=people.length?people.map(p=>`<label class="lr-group-picker-item"><input type="checkbox" value="${esc(p.id)}"><span><b>${esc(p.name||'未命名联系人')}</b><small>${esc(p.role||'AI 联系人')}</small></span></label>`).join(''):'<div class="lr-group-empty-picker">没有可添加的联系人。</div>'}
async function saveGroupSettings(){const id=settingsGroupId;if(!id)return;const group=await getOne(STORE_GROUPS,id);if(!group)return;group.name=String($('lrGroupEditName').value||'').trim()||'未命名群聊';group.announcement=String($('lrGroupEditAnnouncement').value||'').trim();group.allowVoiceMessages=!!$('lrGroupAllowVoiceMessages')?.checked;group.backgroundActivityEnabled=!!$('lrGroupBackgroundActivityEnabled')?.checked;const groupIntervalValue=$('lrGroupBackgroundInterval')?.value||'';group.backgroundIntervalMinutes=groupIntervalValue?Math.max(15,Math.min(720,Number(groupIntervalValue))):null;group.strongTimeAwarenessEnabled=$('lrGroupStrongTimeAwareness')?.checked!==false;group.timeZone=validGroupTimeZone($('lrGroupTimeZone')?.value||DEFAULT_GROUP_TIME_ZONE);group.foregroundAutonomousEnabled=!!$('lrGroupForegroundEnabled')?.checked;group.foregroundIntervalMinutes=Math.min(30,Math.max(1,Number($('lrGroupForegroundInterval')?.value)||2));group.foregroundMessagesPerRun=String($('lrGroupForegroundCount')?.value||'2-3')==='1'?'1':'2-3';group.maxAiMessagesPerTurn=Math.max(1,Math.min(10,parseInt($('lrGroupReplyLimit').value,10)||4));group.background=$('lrGroupBackground').value||'#f7f3f9';group.worldId=String($('lrGroupWorldBook').value||'');group.worldBookSelectionConfigured=true;group.memoryCount=Math.max(1,Math.min(100,parseInt($('lrGroupMemoryCount').value,10)||50));group.autoMemoryCount=Math.max(1,Math.min(100,parseInt($('lrGroupAutoMemoryCount').value,10)||15));group.chatCustomCss=String($('lrGroupCustomCss').value||'').slice(0,30000);const visualDraft=window.__lrGroupVisualStyleDraft;if(visualDraft&&String(visualDraft.groupId)===String(id)&&visualDraft.config&&typeof visualDraft.config==='object'&&!Array.isArray(visualDraft.config))group.chatVisualConfig={...visualDraft.config};group.longTermMemory=String($('lrGroupLongMemoryText').value||group.longTermMemory||'').trim().slice(0,9000);group.avatar=groupAvatarDraft||'';group.backgroundImage=groupBackgroundDraft||'';group.userProfile={nickname:String($('lrGroupUserNickname')?.value||'').trim().slice(0,32),avatar:groupUserAvatarDraft||'',personaId:String($('lrGroupUserPersona')?.value||'')};
 const removeIds=[...$('lrGroupManageMembers').querySelectorAll('.lr-group-member-row[data-will-remove="1"]')].map(row=>String(row.dataset.lrGroupContact||''));
 const addIds=[...$('lrGroupAddMembers').querySelectorAll('input[type=checkbox]:checked')].map(x=>String(x.value));
 const membershipEvents=[];for(const m of group.members||[]){if(removeIds.includes(String(m.contactId))&&m.status==='active'){m.status='removed';m.removedAt=Date.now();membershipEvents.push((m.name||'一位成员')+' 已退出群聊')}}
 for(const pid of addIds){const p=getPerson(pid);if(!p)continue;let existing=(group.members||[]).find(m=>String(m.contactId)===pid);if(existing){existing.status='active';existing.removedAt=null;existing.unavailableAt=null;existing.name=p.name||existing.name;existing.role=p.role||'';existing.avatar=host().getChatMeta?.(pid)?.avatar||existing.avatar;membershipEvents.push((p.name||'一位成员')+' 加入了群聊')}else{group.members.push(snapshotMember(p));membershipEvents.push((p.name||'一位成员')+' 加入了群聊')}}
 if(groupActiveMembers(group).length<1){notify('群聊至少需要保留一位有效角色');return}
 try{for(const text of membershipEvents){const at=nextMessageTimestamp(group);await saveMessage({id:makeId('msg'),groupId:group.id,senderType:'system',text,createdAt:at});group.lastMessage={text,senderName:'系统',createdAt:at}}await saveGroup(group);try{window.dispatchEvent(new CustomEvent('lr-group-chat-updated',{detail:{groupId:id}}))}catch(_){}let backgroundSync=null;if(window.LRBackground?.setConversationControl){backgroundSync=await window.LRBackground.setConversationControl('group',String(group.id),group.backgroundActivityEnabled,group.backgroundIntervalMinutes)}closeGroupSettings();await renderGroupList();await renderGroupConversation();notify('群聊设置已保存 ♡'+(backgroundSync?.cloud===false?' · 云端待同步':''));window.LRForegroundAutonomy?.settingsChanged?.()}catch(err){notify('群聊设置保存失败：'+err.message)}
}
async function dissolveGroup(){if(!settingsGroupId)return;if(!confirm('确定解散这个群聊吗？群组、消息和群聊记忆索引将从本设备删除。已经同步到个人长期记忆的内容不会自动删除。'))return;try{const id=String(settingsGroupId);await window.LRBackground?.removeConversation?.('group',id);window.LRMessageUX?.removeConversation?.('group',id);window.LRForegroundAutonomy?.removeConversation?.('group',id);await deleteGroupData(id);settingsGroupId='';closeGroupSettings();if(activeGroupId===id)backToList();else renderGroupList();notify('群聊已解散；云端后台任务已撤销')}catch(err){notify('解散失败：'+err.message)}}
async function exportGroup(){if(!settingsGroupId)return;try{const group=await getOne(STORE_GROUPS,settingsGroupId),messages=await listMessages(settingsGroupId),turns=(await getAll(STORE_TURNS)).filter(t=>t.groupId===settingsGroupId);const blob=new Blob([JSON.stringify({format:'LOVE_RECORD_GROUP_CHAT',version:1,group,messages,turns},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(group.name||'LOVE_RECORD_GROUP').replace(/[\\/:*?"<>|]/g,'_')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);notify('群聊记录已导出')}catch(err){notify('导出失败：'+err.message)}}
function openMentionMenu(){const box=$('lrGroupMentionMenu');if(!box||!activeGroupId)return;getOne(STORE_GROUPS,activeGroupId).then(g=>{if(!g)return;const members=groupActiveMembers(g);box.innerHTML=`<button type="button" data-lr-mention="__lr_current_user__">@${esc(groupUserNickname(g))}（我）</button>`+members.map(m=>`<button type="button" data-lr-mention="${esc(m.contactId)}">@${esc(m.name||getName(m.contactId))}</button>`).join('');box.hidden=!box.hidden})}
function insertMention(id){const gId=activeGroupId;getOne(STORE_GROUPS,gId).then(g=>{const m=g?.members?.find(x=>String(x.contactId)===String(id));if(id!=='__lr_current_user__'&&!m)return;const input=$('lrGroupInput'),name=id==='__lr_current_user__'?groupUserNickname(g):(m.name||getName(id)),text='@'+name+' ';input.value=(input.value?input.value+' ':'')+text;input.focus();$('lrGroupMentionMenu').hidden=true})}
function parseModelJson(raw){let text=String(raw||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');try{return JSON.parse(text)}catch(_){}const a=text.indexOf('{'),b=text.lastIndexOf('}');if(a>=0&&b>a){try{return JSON.parse(text.slice(a,b+1))}catch(_){}}return null}
function extractAIText(data){let c=data?.choices?.[0]?.message?.content;if(Array.isArray(c))c=c.map(x=>x?.text||'').join('');if(typeof c==='string')return c;return String(data?.output_text||'')}
function splitBubbles(text){const parts=String(text||'').split(/\s*\|\|\|\s*/).map(x=>x.trim()).filter(Boolean);return parts.length?parts:[String(text||'').trim()].filter(Boolean)}
function groupReplyLimit(group){const n=Number(group?.maxAiMessagesPerTurn);return Number.isFinite(n)&&n>0?Math.max(1,Math.min(10,Math.floor(n))):4}
function resolveGroupSenderId(value,members){
 const raw=String(value??'').trim();if(!raw)return '';
 const exact=members.find(m=>String(m.contactId)===raw);if(exact)return String(exact.contactId);
 const normalized=raw.replace(/^@/,'').trim().toLocaleLowerCase();
 const matches=members.filter(m=>[m.name,getName(m.contactId),getPerson(m.contactId)?.name].some(name=>String(name||'').trim().toLocaleLowerCase()===normalized));
 return matches.length===1?String(matches[0].contactId):'';
}
async function fetchWithTimeout(url,options,timeout=90000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{return await fetch(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}}
async function compactGroupImageForAI(dataUrl){
 if(!dataUrl||!/^data:image\//i.test(dataUrl)||dataUrl.length<1800000)return dataUrl;
 try{
  const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('图片解码失败'));img.src=dataUrl});
  const scale=Math.min(1,1800/Math.max(image.naturalWidth||image.width,image.naturalHeight||image.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round((image.naturalWidth||image.width)*scale));canvas.height=Math.max(1,Math.round((image.naturalHeight||image.height)*scale));
  const context=canvas.getContext('2d');if(!context)return dataUrl;context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.84);
 }catch(err){console.warn('[LOVE RECORD] group image optimization skipped',err);return dataUrl}
}
async function buildGroupImageContext(historyMessages){
 const imageMessages=(historyMessages||[]).filter(m=>(m.kind==='image'||m.kind==='sticker')&&(m.attachmentId!=null||/^https:\/\//i.test(String(m.remoteUrl||'')))).slice(-6);
 if(!imageMessages.length)return [];
 const parts=[];
 for(const message of imageMessages){
  const sender=message.senderType==='user'?'用户':(message.senderNameSnapshot||getName(message.senderId));
  const tags=Array.isArray(message.stickerCategories)?message.stickerCategories:(message.stickerCategory?[message.stickerCategory]:[]);
  const descriptor=message.kind==='sticker'?'表情包':'图片';
  parts.push({type:'text',text:`群聊${descriptor}｜发送者：${sender}｜时间：${timeLabel(message.createdAt)||'近期'}｜消息文字：${String(message.text|| (message.kind==='sticker'?'[表情包]':'[图片]')).slice(0,180)}${tags.length?'｜表情标签：'+tags.join('、'):''}。请直接观察图片中可见内容，不确定的细节不要猜测。`});
  let dataUrl='';
  try{
   if(/^https:\/\//i.test(String(message.remoteUrl||'')))dataUrl=String(message.remoteUrl);
   else {const loader=window.lrLoadChatAttachmentDataUrl||window.LRChatInteractionV11?.loadAttachmentDataUrl;if(typeof loader==='function')dataUrl=await loader(message.attachmentId)}
  }catch(err){console.warn('[LOVE RECORD] group image context load failed',err)}
  if(dataUrl&&/^data:image\//i.test(dataUrl))parts.push({type:'image_url',image_url:{url:await compactGroupImageForAI(dataUrl),detail:'auto'}});
  else if(/^https:\/\//i.test(String(dataUrl)))parts.push({type:'image_url',image_url:{url:dataUrl,detail:'auto'}});
  else parts.push({type:'text',text:'（这张图片的本地附件暂时无法读取或没有可访问链接，请勿臆测图片内容。）'});
 }
 return parts;
}
const GROUP_STICKER_KEYWORDS={
 '开心':['开心','高兴','快乐','兴奋','欢呼','喜悦','happy','joy','excited'],
 '伤心':['伤心','难过','哭','哭哭','委屈','眼泪','sad','cry','teary'],
 '生气':['生气','愤怒','恼火','气死','angry','mad'],
 '平静':['平静','淡定','无表情','冷静','祥和','心如止水','波澜不惊','安详','平和','calm','neutral','serene'],
 '可爱':['可爱','萌','猫','小猫','狗','小狗','卡皮巴拉','cute','kawaii'],
 '搞笑':['搞笑','哈哈','笑死','好笑','逗','meme','funny','lol'],
 '委屈':['委屈','难受','不开心','可怜','心酸','🥺'],
 '爱意':['爱你','喜欢你','想你','亲爱的','心动','爱意','love','heart'],
 '撒娇':['撒娇','求抱抱','贴贴','乖','clingy'],
 '害羞':['害羞','脸红','不好意思','shy','blush'],
 '亲亲':['亲亲','亲吻','kiss'],
 '疑惑':['疑惑','不解','问号','困惑','confused'],
 '无奈':['无奈','无语','叹气','无聊','helpless','bored'],
 '晚安':['晚安','睡觉','困了','goodnight','sleepy']
};
function detectGroupStickerCategory(text,items){
 const value=String(text||'').toLowerCase(),categories=[...new Set((items||[]).flatMap(x=>Array.isArray(x?.categories)&&x.categories.length?x.categories:[x?.category||'']).map(x=>String(x||'')).filter(Boolean))];
 const bracket=value.match(/[【\[（(]\s*([^】\]）)]+)\s*[】\]）)]/);
 if(bracket&&categories.includes(bracket[1].trim()))return bracket[1].trim();
 for(const category of categories)if(value.includes(category.toLowerCase()))return category;
 for(const [category,words] of Object.entries(GROUP_STICKER_KEYWORDS))if(categories.includes(category)&&words.some(word=>value.includes(word.toLowerCase())))return category;
 return '';
}
async function getUsableGroupStickers(){
 let items=[];
 try{
  if(typeof window.LRStickerCenter?.getAiItems==='function')items=await window.LRStickerCenter.getAiItems();
  else if(typeof window.lrGetStickerItems==='function')items=await window.lrGetStickerItems();
 }catch(error){console.warn('[LOVE RECORD] group sticker metadata unavailable',error);return []}
 if(!Array.isArray(items)||!items.length)return [];
 return items.filter(item=>item&&item.id!=null&&(item.attachmentId!=null||item.builtIn||/^https:\/\//i.test(String(item.remoteUrl||'')))).map(item=>({...item}));
}
function buildGroupSystem(group,activeMembers,history,stickerItems=[],stickerEnabled=true,stickerFrequency='low'){
 const world=group.worldId?(host().getWorldBookPromptById?.(group.worldId)||''):(group.worldBookSelectionConfigured?'':(host().getWorldBookPrompt?.()||''));
 const sharedMemory=String(group.longTermMemory||'').trim();
 const userProfile=groupUserProfile(group),userPersona=groupUserPersona(group),userNickname=groupUserNickname(group);
 const userProfileText=`当前真实用户的群聊资料：群昵称=${userNickname}；群头像=${userProfile.avatar?'已设置':'未设置'}；所选自设=${userPersona?.name||'未指定'}；自设用户昵称=${userPersona?.nickname||''}；身份=${userPersona?.role||''}；人设=${userPersona?.persona||[userPersona?.personality,userPersona?.appearance,userPersona?.speech].filter(Boolean).join('；')||''}；背景故事=${userPersona?.background||''}。这些资料只用于理解用户本人，不可把用户当成 AI 群成员，也不可替用户生成台词或行动。若自然地直接称呼或 @ 用户，只能使用群昵称“${userNickname}”；若使用 @，正文中写作 @${userNickname}。禁止猜测或使用任何固定姓名。`;
 const memberProfiles=activeMembers.map(m=>{const p=getPerson(m.contactId)||{},meta=host().getChatMeta?.(m.contactId)||{};return `角色 ID：${m.contactId}\n姓名：${p.name||m.name}\n身份：${p.role||m.role||''}\n人设：${p.persona||p.personality||''}\n背景：${p.background||''}\n人物规则：${p.instructions||'保持人物一致，不要替用户决定行动、台词或情绪。'}\n个人长期记忆：${String(meta.longTermMemory||'暂无').slice(0,2500)}`}).join('\n\n---\n\n');
 const stickerList=stickerItems.map(x=>`${x.id}（分类：${(Array.isArray(x.categories)&&x.categories.length?x.categories:[x.category||'未分类']).join('、')}${x.name?'；名称：'+x.name:''}）`).join('；');
 const stickerRules=stickerEnabled&&stickerItems.length?`\n用户真实收藏的表情包库（只能使用以下 ID）：${stickerList}。每位角色都可以根据语气、情绪和聊天语境选择是否发送。当前自动发送频率为「${stickerFrequency==='high'?'活跃（每条角色消息都可发送）':stickerFrequency==='normal'?'正常（约每5条角色消息一次）':'偶尔（约每8条角色消息一次）'}」。程序达到频率条件时会从真实收藏库自动挑选并插入一张合适的图片；请继续自然聊天，不要把表情包描述写成文字。若要发送，优先在对应消息对象中设置 kind="sticker"、stickerId 为准确 ID；也可在 text 中添加 [[LR_STICKER:准确ID]] 标记。ID 必须逐字来自清单，不能自己编造图片；程序可按设定频率在不同角色消息之间插入表情包；同一轮不超过活跃模式的上限。用户明确要求发送、测试或展示表情包时，必须选择一张真实收藏图片并返回 kind="sticker" 与 stickerId，不受自动频率限制。`: '\n用户已关闭 AI 表情包同步，或者没有可用的收藏表情包。禁止生成表情包消息。';
 const timeZone=groupTimeZone(group);const strictTime=group.strongTimeAwarenessEnabled!==false;const timeRules=strictTime?'强烈时间感知已开启：历史每条消息都必须依据自己的真实时间戳和本群时区解释“今天、昨天、明天、前天、上周”等相对日期；当前时钟只用于判断此刻，绝不能覆盖事件发生时间。不得把旧事说成今天刚发生，不得凭空推断经过了多久，不得将消息写入时间当成事件发生时间；缺少时间依据时先询问或保持模糊，不可编造。':'强烈时间感知已关闭，但当前时间和每条历史消息时间戳仍是事实依据；不得伪造时间、篡改日期或把旧事当今天。';
 return `你是 LOVE RECORD 的自然群聊调度器。你需要在同一个群聊里扮演多位独立角色。群名：${group.name||'群聊'}。群公告：${group.announcement||'无'}。\n\n${'当前真实时间：'+exactGroupDateTime(Date.now(),group)+'；指定时区：'+timeZone+'。'}\n${timeRules}\n\n可参与的角色资料：\n${memberProfiles}\n\n${userProfileText}\n\n群聊长期记忆：\n${sharedMemory||'暂无'}\n\n共同世界书：\n${world||'未选择世界书'}\n\n近期群聊历史（每条消息都带有真实 ID，可用于引用）：\n${history||'暂无历史'}\n${stickerRules}\n\n核心规则：\n1. 用户是群主和真实参与者。绝对不要替用户生成台词、行为、想法或情绪。\n2. 自然群聊：根据当前话题判断哪些角色适合发言。不要求所有角色每轮都回复。\n3. 允许角色互相回应、接话、吐槽或延续彼此话题，不要每条都只回答用户。\n4. 每条消息必须由一个真实成员发送，senderId 必须严格来自上方角色 ID。保持每个人的人设、语气、关系与知识边界，不得混淆身份。\n5. 角色只能知道自己亲自经历、被告知或在群聊中看到的事情。\n6. 如果用户 @ 某位角色，优先考虑该角色回应，但仍允许其他角色自然参与。\n7. 本轮最多生成 ${groupReplyLimit(group)} 条 AI 独立消息。上限不是必须凑满的固定目标，但也不要默认每轮只生成三条；如果有多位角色确实适合回应、接话或彼此互动，请充分展开到自然合理的数量，最多不超过上限。没有内容可说时才少发或返回空数组，绝不灌水。\n8. 每条消息应像即时通讯气泡，简洁自然；不写客服式总结，不强行在结尾提问。每位角色分别使用自己的 senderId（角色 ID）；不要用姓名代替 ID。\n9. 如果近期上下文附有群聊图片，必须先观察图片，并结合聊天语境回应图片中能确认的内容；不能确认的细节不要猜。\n10. 当回应某条消息时可以通过 quoteMessageId 引用它；只能使用历史中确实出现的消息 ID，不得编造 ID。特别适合回应用户引用消息或角色之间接话时使用，不要每条都引用。\n11. 角色可以主动发送模拟转账卡：在消息对象中设置 kind="transfer"、amount（正数）、note；这只是聊天模拟，不会发生真实付款。也可在 text 中输出 [[LR_TRANSFER amount=金额 currency=￥ note=备注]]。\n12. 角色可以分享地点卡：仅使用聊天里已提到、设定里已知或角色明确说明的地点，不得假装读取 GPS 或编造用户实时位置。消息对象设置 kind="location"、place、note；也可在 text 中写 [[LR_LOCATION place=地点名称|note=补充说明]]。\n13. memoryUpdates 的 content 必须使用对应历史消息的真实时间戳为事件标注完整年月日（YYYY-MM-DD）；若对话里说“昨天/今天/上周”，必须按那条消息自己的时间戳换算，不能使用当前日期代替事件日期。没有足够依据时标注“日期未确认”，不要编造。\n14. 仅输出 JSON，不要 Markdown，不要代码围栏。\n\n返回结构：\n{"messages":[{"senderId":"上方某个角色ID","text":"该角色发出的消息","quoteMessageId":"可选，引用的真实消息ID","kind":"可选：transfer、location 或 sticker","amount":"转账金额","note":"备注","place":"地点名称","stickerId":"可选的真实表情包ID"}],"memoryUpdates":[{"contactId":"角色ID","content":"仅记录该角色确实知道且长期有意义的重要事件"}]}\n\nmemoryUpdates 只记录明确、稳定且值得未来记住的事件或约定；必须用对应消息的历史日期标注事件时间，不要把当前写入时间当成事件发生时间；不要记录日常寒暄、猜测或角色没有参与/不知道的事情。没有重要事件时返回空数组。内容要短小、准确。`;
}
async function syncGroupMemory(group,turnId,memoryUpdates){
 if(!Array.isArray(memoryUpdates)||!memoryUpdates.length)return;
 for(const item of memoryUpdates){const id=String(item?.contactId||'');const content=String(item?.content||'').trim();if(!id||!content||!groupActiveMembers(group).some(m=>m.contactId===id)||!getPerson(id))continue;
  try{const meta=host().getChatMeta?.(id)||{},done=Array.isArray(meta.groupMemorySyncedTurns)?meta.groupMemorySyncedTurns:[];if(done.includes(turnId))continue;const prefix=`[群聊记忆·${group.name||'群聊'}·写入时间：${exactGroupDateTime(Date.now(),group)}] `;const line=prefix+content;const old=String(meta.longTermMemory||'').trim();if(!old.includes(content)){meta.longTermMemory=(old?old+'\n':'')+line;meta.longTermMemory=meta.longTermMemory.slice(-8800)}meta.groupMemorySyncedTurns=[...done,turnId].slice(-200);await host().saveChatMeta?.(id,meta)}catch(err){console.warn('[LOVE RECORD] group memory sync failed for '+id,err)}
 }
}
async function maybeSummarizeGroupMemory(groupId){
 try{
  const group=await getOne(STORE_GROUPS,groupId);if(!group)return;
  const messages=(await listMessages(groupId)).filter(m=>m.senderType==='user'||m.senderType==='character');
  let through=Math.max(0,parseInt(group.memorySummarizedThrough,10)||0);if(through>messages.length)through=0;
  const threshold=Math.max(1,Math.min(100,parseInt(group.autoMemoryCount,10)||15));if(messages.length-through<threshold)return;
  const batch=messages.slice(through),api=host().getApiConfig?.()||{};if(!api.apiBase||!api.apiKey||!api.apiModel)return;
  $('lrGroupHint').textContent='正在整理群聊长期记忆…';
  const transcript=batch.map(m=>`[消息时间：${exactGroupDateTime(m.createdAt,group)}] ${m.senderType==='user'?groupUserNickname(group):(m.senderNameSnapshot||getName(m.senderId))}：${String(m.kind==='voice'?'[语音消息] '+String(m.voiceText||''):m.text||'').slice(0,600)}`).join('\n');
  const system='你是 LOVE RECORD 群聊的长期记忆整理器。整理后的群聊记忆必须按角色分区；在每个角色自己的区块中，以该角色第一人称“我”记录自己亲历、说过、感受到或明确知道的事。用户行动与偏好仍写作“用户本人”，不能把用户经历变成角色自己的经历，也不能把某一角色的经历归到其他角色。只记录聊天明确出现的稳定偏好、关系、重要经历、共同约定与持续事项，不推测、不编造。每条消息有真实发送时间；必须保留重要事件的完整年月日，必要时记录时分；“今天/昨天/明天/前天/上周”等相对日期必须以该条消息自己的时间戳换算，绝不能按总结当天重新解释，也不能把昨天的事改成今天。无法确认日期时标注“日期未确认”。旧事件保留为历史。建议分区：群聊共同事实、用户信息、各角色第一人称记忆、共同约定与待办、重要日期。控制在 2500 个汉字以内，只输出记忆正文。';
  const response=await fetchWithTimeout(api.apiBase.replace(/\/+$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+api.apiKey,'Accept':'application/json'},body:JSON.stringify({model:api.apiModel,temperature:Number(api.temperature??0.8),messages:[{role:'system',content:system},{role:'user',content:`当前真实时间：${exactGroupDateTime(Date.now(),group)}；指定时区：${groupTimeZone(group)}。${group.strongTimeAwarenessEnabled!==false?'强烈时间感知已开启：必须按每条消息自己的时间戳和所选时区换算相对日期，不得把旧事当今天。':'仍须尊重当前真实时间和历史时间戳。'}\n已有群聊长期记忆：\n${group.longTermMemory||'（暂无）'}\n\n本次新增群聊（每条时间戳是解释日期的唯一依据）：\n${transcript}\n\n请按角色第一人称视角整合并保留重要事件绝对日期。`}],stream:false})},90000);
  const raw=await response.text();if(!response.ok)throw new Error('HTTP '+response.status);const payload=JSON.parse(raw),result=extractAIText(payload).trim();if(!result)throw new Error('总结内容为空');
  const latest=await getOne(STORE_GROUPS,groupId);if(!latest)return;latest.longTermMemory=result.slice(0,9000);latest.memorySummarizedThrough=messages.length;latest.lastMemorySummaryAt=Date.now();await saveGroup(latest);notify('群聊长期记忆已更新 ♡');
 }catch(err){console.warn('[LOVE RECORD] group long-memory summary skipped:',err);notify('群聊长期记忆总结未完成，下次达到条件时会重试')}
}
function groupStickerInsertionPlan(historyMessages,outgoingMessages,threshold,maxAutoPerTurn){
 const history=Array.isArray(historyMessages)?historyMessages:[];
 const outgoing=Array.isArray(outgoingMessages)?outgoingMessages:[];
 const step=Math.max(1,Number(threshold)||8),cap=Math.max(0,Number(maxAutoPerTurn)||0);
 let sinceSticker=0;
 for(const message of history){
  if(message?.senderType==='character'&&message.kind==='sticker')sinceSticker=0;
  else if(message?.senderType==='character'&&message.kind!=='call-summary')sinceSticker++;
 }
 const points=[];let inserted=0;
 for(let index=0;index<outgoing.length;index++){
  const message=outgoing[index]||{};
  if(message.senderType!=='character')continue;
  if(message.kind==='sticker'){sinceSticker=0;continue;}
  if(message.kind==='call-summary')continue;
  sinceSticker++;
  if(sinceSticker>=step&&inserted<cap){points.push(index);inserted++;sinceSticker=0;}
 }
 return points;
}

async function generateGroupTurn(group,userMessage,turn){
 if(busy){notify('群聊正在生成，请稍候');turn.status='cancelled';turn.completedAt=Date.now();turn.error='已有群聊生成任务正在运行';await saveTurn(turn).catch(()=>{});return}const api=host().getApiConfig?.()||{};if(!api.apiBase||!api.apiKey||!api.apiModel){notify('请先在 LOVE RECORD 设置中连接 AI API');turn.status='failed';turn.error='尚未配置 AI API';turn.failedAt=Date.now();await saveTurn(turn).catch(()=>{});return}
 const members=groupActiveMembers(group);if(!members.length){notify('群聊没有可用角色，请检查群成员');turn.status='failed';turn.error='群聊没有可用角色';turn.failedAt=Date.now();await saveTurn(turn).catch(()=>{});return}
 busy=true;$('lrGroupSend').disabled=true;$('lrGroupSend').textContent='…';const aiButton=$('lrGroupAiCall');if(aiButton){aiButton.disabled=true;aiButton.setAttribute('aria-busy','true')}$('lrGroupHint').textContent='角色正在思考谁适合加入对话…';
 try{
  const historyMsgs=(await listMessages(group.id)).filter(m=>m.senderType==='user'||m.senderType==='character').slice(-Math.max(1,Math.min(100,Number(group.memoryCount)||50)));const latestUserMessage=[...historyMsgs].reverse().find(m=>m.senderType==='user')||null;const latestUserText=String(latestUserMessage?.text||'');const history=historyMsgs.map(m=>{const sender=m.senderType==='user'?groupUserNickname(group):m.senderType==='system'?'系统':(m.senderNameSnapshot||getName(m.senderId));const quoteItems=Array.isArray(m.quotedItems)&&m.quotedItems.length?m.quotedItems:(m.quoteMessageId?[{senderName:m.quotedSenderName,text:m.quotedText}]:[]);const quoted=quoteItems.length?`（引用：${quoteItems.slice(0,3).map(q=>`${q.senderName||'消息'}：${String(q.text||'').slice(0,120)}`).join('；')}）`:'';return `[消息ID:${m.id}] [消息时间：${exactGroupDateTime(m.createdAt,group)}] ${sender}：${String(m.kind==='voice'?'[语音消息] '+String(m.voiceText||''):m.text||({image:'[图片]',sticker:'[表情包]',transfer:'[转账卡]',location:'[位置卡]'}[m.kind]||'')).slice(0,700)}${quoted}`}).join('\n');
  const activeUserText=String(userMessage?.text||latestUserText||'');
  const pendingMarketOffer=window.LoveRecordLifeApps?.detectAcceptedOffer?.(historyMsgs.slice(0,-1),activeUserText)||null;
  const directMarketIntent=!!window.LoveRecordLifeApps?.isOrderIntent?.(activeUserText);
  const marketOrderIntent=!!(directMarketIntent||pendingMarketOffer);
  const marketOrderKind=pendingMarketOffer?.kind||(window.LoveRecordLifeApps?.inferOrderKind?.(activeUserText)||'food');
  const marketCatalog=marketOrderIntent?(window.LoveRecordLifeApps?.getCatalog?.(marketOrderKind)||[]):[];
  const marketCatalogPrompt=marketOrderIntent?(window.LoveRecordLifeApps?.getCatalogPrompt?.(marketOrderKind)||marketCatalog.map(x=>x.name).join('、')):'';
  let stickerEnabled=true;try{const pref=localStorage.getItem('love-record-ai-sticker-sync-v1');stickerEnabled=pref===null||pref==='1'}catch(_){}
  // A turn that is handling a real market request must not be interpreted as a sticker turn.
  if(marketOrderIntent)stickerEnabled=false;
  const stickerItems=stickerEnabled?await getUsableGroupStickers():[];
  const stickerFrequency=window.LRStickerCenter?.getAiStickerFrequency?.()||'low';
  const earlyStickerRequestText=String(userMessage?.text||(userMessage?.manualTrigger?latestUserText:''));
  const explicitStickerRequestEarly=!marketOrderIntent&&/(?:表情包|贴图|贴纸)/i.test(earlyStickerRequestText)&&/(?:发|给|来|发送|用|测试|试一下|看看|展示)/i.test(earlyStickerRequestText);
  const stickerAutoAllowed=!!window.LRStickerCenter?.shouldAutoSendAiSticker?.(historyMsgs,'group');
  if(stickerEnabled&&!stickerItems.length)console.warn('[LOVE RECORD] sticker sync is on, but no readable saved sticker images were found.');
  const orderSystemRule=marketOrderIntent?`\n【本轮生活集市订单模式】用户明确提出点单，或正在接受群内角色刚刚提出的点单邀请。请由被点名的角色优先回应；未点名时由最合适的角色回应。必须继续保持群聊的自然交流感：先像角色本人一样接住用户的话，可以带一点群友之间的接话、玩笑、关心或日常互动；不要切换成客服、导购或系统播报口吻。严禁使用“我刚看过生活集市现有菜单”“我已为你安排好订单”“你只需要确认……”等模板式说明，也不要向用户解释前端结算流程。\n先读取以下真实商品目录，只能选择目录中存在的商品：\n${marketCatalogPrompt}\n不得编造商品、价格、商家或菜单中不存在的商品。若用户指定商品不在目录，角色应以符合自己人设的自然说法告诉用户暂时买不到，并可顺口提出现有真实选项，不要擅自替换，也不要输出订单指令。若用户只表示可以/都行/你决定，可从目录中选择 1–2 项。确认商品存在后，在对应角色的自然聊天内容之后，另起一行输出 [[LR_AI_ORDER:${marketOrderKind}|商品完整名称]]；机器指令不得写进给用户看的台词。订单是角色请客的本地模拟订单，用户不需要付款；前端会打开收货信息确认页，用户确认后再模拟配送。不要在角色台词里解释这些技术流程。本轮严禁发送表情包、贴图或任何 sticker 标记。`:' ';
  await window.LRMiniMaxVoice?.ready?.();
  const groupVoiceEnabled=group.allowVoiceMessages===true&&!!window.LRMiniMaxVoice?.isConfigured?.();
  const groupVoiceRule=groupVoiceEnabled
   ?'\n【角色语音消息】你可以在群聊角色回复中自主决定是否穿插独立语音消息。若某个角色要发语音，在该角色对应消息对象的 text 字段中用 [[LR_VOICE]]自然口语内容[[/LR_VOICE]] 标记；标记外是文字气泡，标记内会由 MiniMax 合成为独立语音气泡，并保留顺序。可以先发几条文字再插入语音，也可以本轮完全不发语音。整轮最多两条语音，只有适合亲口表达的短句才用语音。不要把标记显示给用户，不要改变既有 JSON schema，不要新增伪造的消息类型。'
   :'\n【角色语音消息关闭】当前群聊未允许角色发送语音，或用户未配置 MiniMax API Key。所有角色只能发送普通文字；禁止输出 [[LR_VOICE]] 标记。';
  const system=buildGroupSystem(group,members,history,stickerItems,stickerEnabled,stickerFrequency)+orderSystemRule+groupVoiceRule;
  const mentionNames=members.filter(m=>activeUserText.includes('@'+m.name)||activeUserText.includes('@'+getName(m.contactId))).map(m=>m.name||getName(m.contactId));
  const imageContext=await buildGroupImageContext(historyMsgs);
  const userPrompt=userMessage?.manualTrigger
   ?`用户点击了输入栏旁边的「AI 调用」按钮，没有发送新消息。最近一条用户消息是：${latestUserText||'（暂无）'}。请把它作为当前上下文的重要线索；若其中明确要求发送或测试表情包，请按系统规则发送一张真实收藏图片。请不要虚构用户的新台词或行动；直接根据最近的群聊上下文、群聊长期记忆、成员人设${imageContext.length?'及随附图片':''}，自然判断哪些角色适合主动延续话题、回应其他成员或开启轻量互动。不要固定只输出三条；如果有多位角色自然有话可说，可以充分利用本轮上限。请严格按 JSON 结构返回。`
   :`用户刚刚在群聊中发送：\n${userMessage?.text||''}\n\n本轮被 @ 的角色（如果有）：${mentionNames.join('、')||'无'}。${imageContext.length?'请认真观察随附图片，并结合图片内容与聊天语境回应。':''}\n请基于群聊历史生成自然的多人互动；如果有多个角色适合接话，请不要默认只生成三条，并严格按 JSON 结构返回。`;
  const apiMessages=[{role:'system',content:system}];
  const userContent=imageContext.length?[{type:'text',text:'以下是近期群聊中实际发送的图片。请将图片与上方聊天记录对应起来理解：'},...imageContext,{type:'text',text:userPrompt}]:userPrompt;
  apiMessages.push({role:'user',content:userContent});
  let response=await fetchWithTimeout(api.apiBase.replace(/\/+$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+api.apiKey,'Accept':'application/json'},body:JSON.stringify({model:api.apiModel,messages:apiMessages,temperature:Number(api.temperature??0.8),stream:false})},90000);
  let raw=await response.text();
  if(!response.ok&&imageContext.some(part=>part.type==='image_url')&&[400,413,415,422].includes(Number(response.status))&&/(image_url|image input|image content|vision|multimodal|unsupported.*image|does not support.*image|not support.*image|invalid.*image)/i.test(raw)){
   console.warn('[LOVE RECORD] group API does not accept image input; retrying with text-only context');
   const textOnlyContent=imageContext.filter(part=>part.type==='text').concat([{type:'text',text:userPrompt+'\n当前模型不支持查看图片。请只依据上面的消息文字、表情包标签和群聊上下文回应；不要假装看到了图片细节。'}]);
   response=await fetchWithTimeout(api.apiBase.replace(/\/+$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+api.apiKey,'Accept':'application/json'},body:JSON.stringify({model:api.apiModel,messages:[{role:'system',content:system},{role:'user',content:textOnlyContent}],temperature:Number(api.temperature??0.8),stream:false})},90000);
   raw=await response.text();
  }
  if(!response.ok)throw new Error('HTTP '+response.status+' · '+raw.slice(0,220));let payload;try{payload=JSON.parse(raw)}catch(_){throw new Error('API 返回的不是有效 JSON')};const content=extractAIText(payload);if(!content)throw new Error('AI 没有返回群聊内容');let parsed=parseModelJson(content);
  if(!parsed){const fallback=content.replace(/```[\s\S]*?```/g,'').trim();if(fallback){const target=members.find(m=>mentionNames.includes(m.name))||members[0];parsed={messages:[{senderId:target.contactId,text:fallback}],memoryUpdates:[]}}else parsed={messages:[],memoryUpdates:[]}}
  const limit=groupReplyLimit(group);const rawMessages=Array.isArray(parsed.messages)?parsed.messages:[];let count=0,voiceCount=0,voiceGenerationFailure='';
  const mentionedMember=members.find(m=>mentionNames.some(n=>String(n).toLocaleLowerCase()===String(m.name||getName(m.contactId)).toLocaleLowerCase()));
  const messageById=new Map(historyMsgs.map(m=>[String(m.id),m]));
  const outgoing=[];let groupOrderSpec=null;
  const stickerById=new Map(stickerItems.map(x=>[String(x.id),x]));let stickerSentThisTurn=false;
  for(const item of rawMessages){
   if(outgoing.length>=limit)break;
   const senderCandidates=[item?.senderId,item?.contactId,item?.senderName,item?.speaker,item?.name,(typeof item?.sender==='object'?(item.sender.id||item.sender.name):item?.sender)].filter(value=>value!=null&&String(value).trim());
   const senderId=senderCandidates.map(value=>resolveGroupSenderId(value,members)).find(Boolean)||(mentionedMember?String(mentionedMember.contactId):'');
   if(!senderId)continue;
   const member=members.find(m=>String(m.contactId)===senderId);if(!member)continue;
   const explicitKind=String(item?.kind||'').toLowerCase();
   let text=stripInternalGroupTimeLabel(item?.voiceText??item?.text??item?.content??item?.message??'');
   if(marketOrderIntent)text=text.replace(/\[\[LR_STICKER\s*:[^\]]+\]\]/gi,'').replace(/^\s*\[\s*表情包\s*[：:]\s*[^\]】]+[\]】]\s*$/gim,'').trim();
   const orderMarker=text.match(/\[\[LR_AI_ORDER:(food|shop)\|([^\]]+)\]\]/i);
   if(marketOrderIntent&&orderMarker&&!groupOrderSpec)groupOrderSpec={kind:orderMarker[1].toLowerCase(),keyword:orderMarker[2].trim(),contactId:String(senderId),contactName:String(member.name||getName(senderId))};
   if(orderMarker)text=text.replace(orderMarker[0],'').trim();
   const quoteId=String(item?.quoteMessageId||item?.replyToId||item?.quoteId||'').trim();
   const quoted=quoteId?messageById.get(quoteId):null;
   const quoteFields=quoted?{quoteMessageId:String(quoted.id),quotedSenderName:quoted.senderType==='user'?groupUserNickname(group):(quoted.senderNameSnapshot||getName(quoted.senderId)),quotedText:quoted.kind==='voice'?'[语音消息] '+String(quoted.voiceText||'').slice(0,120):(quoted.text||({image:'[图片]',sticker:'[表情包]',transfer:'[转账卡]',location:'[位置卡]'}[quoted.kind]||'[消息]')),quotedSenderType:quoted.senderType}:{};
   const common={senderType:'character',senderId,senderNameSnapshot:member.name||getName(senderId),senderRoleSnapshot:member.role||'',turnId:turn.id,...quoteFields};
   const transferMarker=text.match(/\[\[\s*LR_TRANSFER\s+amount=([\d,.]+)(?:\s+currency=([^\s\]]+))?(?:\s+note=([^\]]*))?\s*\]\]/i);
   const locationMarker=text.match(/\[\[\s*LR_LOCATION\s+place=([^|\]]+)(?:\|note=([^\]]+))?\s*\]\]/i);
   const stickerMarker=text.match(/\[\[\s*LR_STICKER\s*:\s*([^\]]+?)\s*\]\]/i);
   if(explicitKind==='transfer'||transferMarker){
    const amount=Number(String(item?.amount??transferMarker?.[1]??'').replace(/,/g,'').replace(/[^\d.-]/g,''));
    if(Number.isFinite(amount)&&amount>0){const note=String(item?.note??transferMarker?.[3]??'给你的小心意').trim().replace(/^['"]|['"]$/g,'');outgoing.push({...common,kind:'transfer',amount:amount.toFixed(2),currency:'￥',note:note||'给你的小心意',text:'转账 ￥'+amount.toFixed(2)});}
    text=text.replace(/\[\[\s*LR_TRANSFER[^\]]*\]\]/ig,'').trim();
   }
   if(explicitKind==='location'||locationMarker){
    const place=String(item?.place??locationMarker?.[1]??'').trim().replace(/^['"]|['"]$/g,'');
    if(place)outgoing.push({...common,kind:'location',place,note:String(item?.note??locationMarker?.[2]??'').trim(),text:'位置：'+place});
    text=text.replace(/\[\[\s*LR_LOCATION[^\]]*\]\]/ig,'').trim();
   }
   let chosenStickerId=String(item?.stickerId??item?.sticker_id??item?.sticker?.id??stickerMarker?.[1]??'').trim();
   if(stickerMarker)text=text.replace(stickerMarker[0],'').trim();
   if(explicitKind==='sticker'&&(!chosenStickerId||!stickerById.has(chosenStickerId))){
    const requestedCategory=String(item?.stickerCategory||item?.category||'').trim()||detectGroupStickerCategory(text,stickerItems);
    const categoryMatch=requestedCategory?stickerItems.find(x=>(Array.isArray(x.categories)&&x.categories.length?x.categories:[x.category||'']).includes(requestedCategory)):null;
    const nameMatch=stickerItems.find(x=>String(x.name||'').trim()&&text.toLowerCase().includes(String(x.name).toLowerCase()));
    const selected=nameMatch||categoryMatch||stickerItems[0];if(selected)chosenStickerId=String(selected.id);
   }
   if(explicitKind==='sticker')text=text.replace(/\[?表情包[：:]?[^\]】]*[\]】]?/gi,'').trim();
   if(text){
    const segments=window.LRMiniMaxVoice?.splitVoiceSegments?.(text,explicitKind==='voice')||[{kind:'text',text}];
    for(const segment of segments){
     if(outgoing.length>=limit)break;
     if(segment.kind==='voice'&&groupVoiceEnabled&&voiceCount<2&&window.LRMiniMaxVoice?.createVoiceMessage){
      try{
       const voiceMessage=await window.LRMiniMaxVoice.createVoiceMessage(segment.text,String(senderId));
       outgoing.push({...common,...voiceMessage});voiceCount++;
      }catch(error){
       voiceGenerationFailure=voiceGenerationFailure||String(error?.message||error);
       for(const bubble of splitBubbles(segment.text)){if(outgoing.length>=limit)break;outgoing.push({...common,text:bubble});}
      }
     }else{
      for(const bubble of splitBubbles(segment.text)){if(outgoing.length>=limit)break;outgoing.push({...common,text:bubble});}
     }
    }
   }
   if(chosenStickerId&&stickerEnabled&&(explicitStickerRequestEarly||stickerAutoAllowed)&&!stickerSentThisTurn&&stickerById.has(chosenStickerId)&&outgoing.length<limit){
    const sourceSticker=stickerById.get(chosenStickerId);
    let sticker=null;
    try{if(typeof window.LRStickerCenter?.prepareAiSticker==='function')sticker=await window.LRStickerCenter.prepareAiSticker(chosenStickerId)}catch(error){console.warn('[LOVE RECORD] group AI sticker preparation failed',error)}
    if(!sticker)sticker=sourceSticker;
    if(sticker&&(sticker.attachmentId!=null||/^https:\/\//i.test(String(sticker.remoteUrl||'')))){
     const tags=Array.isArray(sticker.categories)&&sticker.categories.length?sticker.categories:[sticker.category||'未分类'];
     outgoing.push({...common,kind:'sticker',attachmentId:sticker.attachmentId??null,remoteUrl:sticker.remoteUrl||'',stickerDisplayMode:sticker.stickerDisplayMode||'bubble',stickerId:String(sticker.id),stickerCategory:String(sticker.category||tags[0]||'未分类'),stickerCategories:tags.slice(),stickerPackageId:String(sticker.packageId||''),text:'[表情包：'+tags.join(' / ')+']'});
     stickerSentThisTurn=true;
    }
   }
   if(!text&&!chosenStickerId&&!transferMarker&&!locationMarker&&explicitKind==='transfer')continue;
  }
  if(voiceGenerationFailure)notify('MiniMax 语音未能生成，已将对应内容保留为文字：'+voiceGenerationFailure);
  // Match the single-chat fallback: a model that forgets the marker must not turn an explicit sticker request into text-only narration.
  const requestText=String(userMessage?.text||(userMessage?.manualTrigger?latestUserText:''));
  const requestMessageId=String(userMessage?.id||(userMessage?.manualTrigger?latestUserMessage?.id:''));
  const handledStickerRequestIds=Array.isArray(group.aiStickerRequestHandledMessageIds)?group.aiStickerRequestHandledMessageIds.map(String):[];
  const stickerRequestAlreadyHandled=!!requestMessageId&&handledStickerRequestIds.includes(requestMessageId);
  const explicitStickerRequest=explicitStickerRequestEarly||(!marketOrderIntent&&!stickerRequestAlreadyHandled&&/(?:表情包|贴图|贴纸)/i.test(requestText)&&/(?:发|给|来|发送|用|测试|试一下|看看|展示)/i.test(requestText));
  const modelStickerIntent=!marketOrderIntent&&rawMessages.some(item=>/(?:表情包|贴图|贴纸)/i.test(String(item?.text??item?.content??item?.message??'')));
  const alreadyHasSticker=outgoing.some(message=>message.kind==='sticker');
  if(stickerEnabled&&stickerItems.length&&!alreadyHasSticker&&explicitStickerRequest){
   const combined=[requestText,...rawMessages.map(item=>String(item?.text??item?.content??item?.message??''))].join('\n');
   const preferredCategory=detectGroupStickerCategory(combined,stickerItems);
   const filenameMatch=combined.match(/[【\[]([^】\]]+\.(?:png|jpe?g|gif|webp|bmp))】?/i);
   const named=filenameMatch?stickerItems.find(x=>String(x.name||'').toLowerCase().includes(filenameMatch[1].replace(/\.(?:png|jpe?g|gif|webp|bmp)$/i,'').toLowerCase())):null;
   const categoryPool=preferredCategory?stickerItems.filter(x=>(Array.isArray(x.categories)&&x.categories.length?x.categories:[x.category||'']).includes(preferredCategory)):[];
   const pool=categoryPool.length?categoryPool:stickerItems;
   const lastStickerId=[...historyMsgs].reverse().find(x=>x&&x.senderType==='character'&&x.kind==='sticker')?.stickerId;
   const rotated=pool.find(x=>String(x.id)!==String(lastStickerId||''))||pool[0];
   const chosen=named||rotated;
   if(chosen){
    // Respect the configured per-round cap; replace the last plain text bubble only if the cap is already full.
    if(outgoing.length>=limit){let replaceIndex=outgoing.map((m,i)=>({m,i})).reverse().find(x=>x.m.kind!=='sticker')?.i;if(replaceIndex==null&&outgoing.length)replaceIndex=outgoing.length-1;if(replaceIndex!=null)outgoing.splice(replaceIndex,1);}
    if(outgoing.length<limit){
     const lastSpeaker=[...outgoing].reverse().find(m=>m.senderType==='character');
     const fallbackMember=members.find(m=>String(m.contactId)===String(lastSpeaker?.senderId))||mentionedMember||members[0];
     let prepared= null;
     try{if(typeof window.LRStickerCenter?.prepareAiSticker==='function')prepared=await window.LRStickerCenter.prepareAiSticker(chosen.id)}catch(error){console.warn('[LOVE RECORD] group fallback sticker preparation failed',error)}
     const sticker=prepared||chosen;
     if(sticker&&(sticker.attachmentId!=null||/^https:\/\//i.test(String(sticker.remoteUrl||'')))){
      const tags=Array.isArray(sticker.categories)&&sticker.categories.length?sticker.categories:[sticker.category||'未分类'];
      outgoing.push({senderType:'character',senderId:String(fallbackMember.contactId),senderNameSnapshot:fallbackMember.name||getName(fallbackMember.contactId),senderRoleSnapshot:fallbackMember.role||'',turnId:turn.id,kind:'sticker',attachmentId:sticker.attachmentId??null,remoteUrl:sticker.remoteUrl||'',stickerDisplayMode:sticker.stickerDisplayMode||'bubble',stickerId:String(sticker.id),stickerCategory:String(sticker.category||tags[0]||'未分类'),stickerCategories:tags.slice(),stickerPackageId:String(sticker.packageId||''),text:'[表情包：'+tags.join(' / ')+']'});
     }
    }
   }
  }
  if(explicitStickerRequest&&!outgoing.some(message=>message.kind==='sticker')){
   if(!stickerEnabled)notify('请先在表情包收藏中开启「AI 同步使用表情包图片」。');
   else if(!stickerItems.length)notify('表情包同步已开启，但暂时读取不到收藏图片附件；请重新上传这张表情包后再试。');
  }
  // Actual group auto-sticker scheduler. Insert independent sticker messages after eligible
  // character text messages; do not rely on the model to emit [[LR_STICKER]].
  let scheduledGroupStickerBonus = 0;
  if(stickerEnabled && stickerItems.length && !marketOrderIntent && !explicitStickerRequest){
   const frequencyMode=window.LRStickerCenter?.getAiStickerFrequency?.()||stickerFrequency||'low';
   const threshold=Number(window.LRStickerCenter?.getAiStickerFrequencyThreshold?.())||({low:8,normal:5,high:1}[String(frequencyMode)]||8);
   const turnCap=frequencyMode==='high'?3:1;
   const existingTurnStickers=outgoing.filter(message=>message.kind==='sticker').length;
   const cap=Math.max(0,turnCap-existingTurnStickers);
   const insertAt=new Set(groupStickerInsertionPlan(historyMsgs,outgoing,threshold,cap));
   if(insertAt.size){
    const enriched=[];let previousId=String([...outgoing].reverse().find(m=>m?.senderType==='character'&&m.kind==='sticker')?.stickerId||[...historyMsgs].reverse().find(m=>m?.senderType==='character'&&m.kind==='sticker')?.stickerId||'');
    for(let index=0;index<outgoing.length;index++){
     const message=outgoing[index];enriched.push(message);if(!insertAt.has(index))continue;
     const category=detectGroupStickerCategory(String(message.text||''),stickerItems);
     const categoryPool=category?stickerItems.filter(item=>(Array.isArray(item.categories)&&item.categories.length?item.categories:[item.category||'']).includes(category)):[];
     const pool=categoryPool.length?categoryPool:stickerItems;
     const chosen=pool.find(item=>String(item.id)!==previousId)||pool[0];if(!chosen)continue;
     let prepared=null;try{prepared=await window.LRStickerCenter?.prepareAiSticker?.(chosen.id)}catch(error){console.warn('[LOVE RECORD] auto group sticker preparation failed',error)}
     const sticker=prepared||chosen;if(!(sticker.attachmentId!=null||/^https?:\/\//i.test(String(sticker.remoteUrl||''))))continue;
     const tags=Array.isArray(sticker.categories)&&sticker.categories.length?sticker.categories:[sticker.category||'未分类'];
     enriched.push({senderType:'character',senderId:String(message.senderId),senderNameSnapshot:message.senderNameSnapshot||getName(message.senderId),senderRoleSnapshot:message.senderRoleSnapshot||'',turnId:turn.id,kind:'sticker',attachmentId:sticker.attachmentId??null,remoteUrl:sticker.remoteUrl||'',stickerDisplayMode:sticker.stickerDisplayMode||'bubble',stickerId:String(sticker.id),stickerCategory:String(sticker.category||tags[0]||'未分类'),stickerCategories:tags.slice(),stickerPackageId:String(sticker.packageId||''),text:'[表情包：'+tags.join(' / ')+']'});
     previousId=String(sticker.id);scheduledGroupStickerBonus++;
    }
    outgoing.splice(0,outgoing.length,...enriched);
   }
  }
  if(marketOrderIntent&&window.LoveRecordLifeApps?.createAIOrderForContext){
   const allReplyText=rawMessages.map(item=>String(item?.text??item?.content??item?.message??'')).join('\n');
   const mentionedByName=members.find(member=>{const names=[member.name,getName(member.contactId)].map(x=>String(x||'').trim()).filter(x=>x.length>=2);return names.some(name=>activeUserText.toLocaleLowerCase().includes(name.toLocaleLowerCase()))});
   const fallbackActor=members.find(member=>outgoing.some(message=>String(message.senderId)===String(member.contactId)))||mentionedMember||members[0];
   const actor=(groupOrderSpec?members.find(member=>String(member.contactId)===String(groupOrderSpec.contactId)):null)||mentionedByName||fallbackActor;
   const kind=marketOrderKind||'food';
   const userSelected=window.LoveRecordLifeApps.findProductsInText?.(kind,activeUserText)||[];
   const markerSelected=groupOrderSpec&&groupOrderSpec.kind===kind?(window.LoveRecordLifeApps.findProductsInText?.(kind,groupOrderSpec.keyword)||[]):[];
   const replySelected=!userSelected.length&&!markerSelected.length&&/(?:我给你|我帮你|替你|为你|帮你).{0,16}(?:安排|点|买|选)/i.test(allReplyText)?(window.LoveRecordLifeApps.findProductsInText?.(kind,allReplyText)||[]):[];
   const unlistedUser=window.LoveRecordLifeApps.unlistedProductRequest?.(kind,activeUserText)||'';
   const unlistedMarker=!userSelected.length&&groupOrderSpec&&groupOrderSpec.kind===kind&&!markerSelected.length?String(groupOrderSpec.keyword||'').trim():'';
   const unlistedRequest=unlistedUser||unlistedMarker;
   let selected=userSelected.length?userSelected:(markerSelected.length?markerSelected:replySelected);
   if(!unlistedRequest&&!selected.length)selected=window.LoveRecordLifeApps.chooseCatalogProduct?.(kind,String(actor?.contactId||group.id)+'|'+activeUserText)||[];
   if(actor&&!unlistedRequest&&selected.length){
    // Keep the model's original in-character group dialogue. The order itself is
    // represented by the checkout flow/card; do not inject a second robotic sentence.
    const orderResult=await window.LoveRecordLifeApps.createAIOrderForContext(kind,{chatContextType:'group',groupId:String(group.id),groupName:String(group.name||'群聊'),contactId:String(actor.contactId||''),contactName:String(actor.name||getName(actor.contactId)||'群成员'),recipientName:(String(groupUserNickname(group)||'我').trim()===String(actor.name||getName(actor.contactId)||'').trim()?'我':groupUserNickname(group))},selected.map(x=>x.name),{allowDefault:false});
    if(orderResult.ok)notify('商品已经选好，去确认一下收货信息吧 ♡');
    else notify('这次没有成功准备订单：'+(orderResult.reason||'请稍后重试')+'。群聊消息已保留，可以再试一次。');
   }else if(actor&&unlistedRequest){
    // The model has already been instructed to explain unavailable catalogue items
    // naturally. Keep that reply instead of replacing it with a canned menu message.
    notify('这个商品目前不在生活集市菜单里，已保留角色的回复。');
   }else if(actor&&marketOrderIntent&&!marketCatalog.length){
    notify('生活集市暂时没有可用商品，已保留群聊内容。');
   }
  }
  for(let index=0;index<outgoing.length;index++){
   const msg={id:makeId('msg'),groupId:group.id,createdAt:nextMessageTimestamp(group),...outgoing[index]};
   await saveMessage(msg);count++;group.lastMessage={text:msg.text||({image:'[图片]',sticker:'[表情包]',transfer:'转账卡',location:'位置分享'}[msg.kind]||'新消息'),senderName:msg.senderNameSnapshot,createdAt:msg.createdAt};await saveGroup(group);
   appendGroupMessageToView(msg,group);
   if(index<outgoing.length-1&&count<limit)await new Promise(resolve=>setTimeout(resolve,560));
  }
  if(requestMessageId&&explicitStickerRequest&&outgoing.some(message=>message.kind==='sticker')){
   group.aiStickerRequestHandledMessageIds=[...handledStickerRequestIds,requestMessageId].slice(-100);await saveGroup(group);
  }
  await syncGroupMemory(group,turn.id,Array.isArray(parsed.memoryUpdates)?parsed.memoryUpdates:[]);
  await maybeSummarizeGroupMemory(group.id);
  turn.status='completed';turn.completedAt=Date.now();turn.generatedCount=count;await saveTurn(turn);
  if(!count)notify('本轮没有角色需要接话，可以继续说点什么。');
 }catch(err){console.error('[LOVE RECORD] group turn failed',err);turn.status='failed';turn.error=String(err?.message||err);turn.failedAt=Date.now();await saveTurn(turn).catch(()=>{});notify('群聊回复失败：'+(err?.message||'请检查 API'))}
 finally{busy=false;$('lrGroupSend').disabled=false;$('lrGroupSend').textContent='发送';const aiButton=$('lrGroupAiCall');if(aiButton){aiButton.disabled=false;aiButton.removeAttribute('aria-busy')}await renderGroupConversation().catch(()=>{});try{window.dispatchEvent(new CustomEvent('lr-group-chat-turn-complete',{detail:{groupId:String(group.id||activeGroupId||''),turnId:String(turn.id||'')}}))}catch(_){}}
}
async function sendGroupMessage(){
 if(!activeGroupId||busy||sending)return;
 const input=$('lrGroupInput'),button=$('lrGroupSend'),text=String(input?.value||'').trim();if(!text)return;
 sending=true;if(button)button.disabled=true;
 try{
  const group=await getOne(STORE_GROUPS,activeGroupId);if(!group)return;
  const quotedItems=Array.isArray(quoteDraft?.items)?quoteDraft.items.slice(0,12):[];const singleQuoted=quotedItems[0]||null;const message={id:makeId('msg'),groupId:group.id,senderType:'user',senderId:'user',senderNameSnapshot:groupUserNickname(group),text,createdAt:nextMessageTimestamp(group),...(quoteDraft?{quoteMessageId:singleQuoted?.messageId||quoteDraft.messageId,quotedSenderName:singleQuoted?.senderName||quoteDraft.senderName,quotedText:singleQuoted?.text||quoteDraft.text,quotedSenderType:singleQuoted?.senderType||quoteDraft.senderType,quotedItems}: {})};
  await saveMessage(message);group.lastMessage={text,senderName:groupUserNickname(group),senderType:'user',createdAt:message.createdAt};await saveGroup(group);
  if(typeof window.LRMomentsHasPublishIntent==='function'&&typeof window.LRMomentsPublishForCharacter==='function'){
   const targets=groupActiveMembers(group).filter(member=>{
    const names=[member.name,getName(member.contactId),getPerson(member.contactId)?.name]
     .map(value=>String(value||'').trim()).filter(value=>value.length>=2);
    return names.some(name=>text.toLocaleLowerCase().includes(name.toLocaleLowerCase())&&window.LRMomentsHasPublishIntent(text,name));
   });
   const uniqueTargets=[...new Map(targets.map(member=>[String(member.contactId),member])).values()].slice(0,3);
   for(const member of uniqueTargets){
    Promise.resolve().then(()=>window.LRMomentsPublishForCharacter({contactId:String(member.contactId),context:text}))
     .then(created=>notify('已替 '+(created?.author||member.name||'角色')+' 发布朋友圈 ♡'))
     .catch(error=>{console.warn('[LOVE RECORD] group Moments publish failed',member.name,error);notify((member.name||'角色')+' 的朋友圈发布失败：'+(error?.message||'请稍后重试'))});
   }
  }
  input.value='';quoteDraft=null;await renderGroupConversation();
  const hint=$('lrGroupHint');if(hint)hint.textContent='消息已发送 · 点击 ✦ 手动调用 AI';
 }catch(err){notify('消息发送失败：'+err.message)}
 finally{sending=false;if(button&&!busy){button.disabled=false;button.textContent='发送'}}
}
async function invokeGroupAI(){if(!activeGroupId||busy||sending)return;sending=true;const button=$('lrGroupAiCall');if(button)button.disabled=true;try{const group=await getOne(STORE_GROUPS,activeGroupId);if(!group)return;const turn={id:makeId('turn'),groupId:group.id,userMessageId:null,trigger:'manual-ai-call',status:'generating',createdAt:Date.now(),generatedCount:0};await saveTurn(turn);await generateGroupTurn(group,{id:'',text:'',manualTrigger:true},turn)}catch(err){notify('AI 调用失败：'+(err?.message||'请检查 API 配置'))}finally{sending=false;if(button&&!busy)button.disabled=false}}
function installStyles(){if($('lrGroupChatStyles'))return;const st=document.createElement('style');st.id='lrGroupChatStyles';st.textContent=`
#lrGroupList{margin:0 0 14px}#lrGroupList[hidden]{display:none!important}.lr-group-list-head{display:flex;justify-content:space-between;align-items:center;padding:8px 4px 9px;color:var(--muted,#988a9d);font-size:10px;letter-spacing:1.8px}.lr-group-list-head small{letter-spacing:0;font-size:11px}.lr-group-list-item{width:100%;display:flex;align-items:center;gap:11px;text-align:left;padding:12px 10px;border:1px solid rgba(181,164,191,.18);border-radius:17px;background:rgba(255,255,255,.7);margin-bottom:8px;color:var(--ink,#554b5d);box-shadow:0 5px 16px rgba(70,50,80,.04)}.lr-group-list-avatar,.lr-group-avatar{width:44px;height:44px;min-width:44px;border-radius:15px;background:linear-gradient(145deg,#eee7f2,#e1d7e9);display:grid;place-items:center;overflow:hidden;color:#806d8d;font-size:13px}.lr-group-list-avatar img,.lr-group-avatar img{width:100%;height:100%;object-fit:cover}.lr-group-list-copy{display:grid;gap:4px;flex:1;min-width:0}.lr-group-list-copy strong{font-size:13px;font-weight:600}.lr-group-list-copy small{font-size:11px;color:var(--muted,#93869a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lr-group-list-meta{display:grid;justify-items:end;gap:5px;color:var(--muted,#9a8da0);font-size:10px}.lr-group-list-meta b{font-weight:500}.lr-group-conversation{position:relative;min-height:calc(100dvh - 128px);height:calc(100dvh - 128px);display:flex;flex-direction:column;background:#f7f3f9;border-radius:0;overflow:hidden}.lr-group-conversation[hidden]{display:none!important}.lr-group-head{display:flex;align-items:center;gap:11px;padding:12px 14px;background:rgba(255,255,255,.82);border-bottom:1px solid rgba(150,130,160,.12)}.lr-group-head-copy{flex:1;min-width:0;display:grid;gap:3px}.lr-group-head-copy strong{font-size:14px;font-weight:600;color:#5e5266}.lr-group-head-copy small{font-size:11px;color:#a094a5}.lr-group-head-action{width:36px;height:36px;border:1px solid rgba(160,140,175,.2);background:#fff;border-radius:50%;font-size:20px;color:#8c7b97}.lr-group-announcement{padding:8px 13px;background:rgba(239,231,244,.88);font-size:11px;color:#81718b;line-height:1.55}.lr-group-announcement[hidden]{display:none}.lr-group-messages{flex:1;min-height:160px;overflow:auto;padding:16px 12px 22px;display:flex;flex-direction:column;gap:13px;background:#f7f3f9;background-size:cover;background-position:center}/* V35 group multi-select touch */
.lr-group-message-row,.lr-group-message-row *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:pan-y}
.lr-group-message-row{display:flex;align-items:flex-start;gap:8px;max-width:94%}.lr-group-message-row.is-user{flex-direction:row-reverse;align-self:flex-end}.lr-group-message-avatar{width:30px;height:30px;min-width:30px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#e8dfed;color:#806b8a;font-size:11px}.lr-group-message-avatar img{width:100%;height:100%;object-fit:cover}.lr-group-message-content{display:grid;gap:4px;min-width:0}.lr-group-message-name{font-size:10px;color:#988b9f;padding:0 4px}.lr-group-message-name time{margin-left:6px;opacity:.7}.lr-group-message-bubble{padding:10px 12px;border:1px solid rgba(170,150,180,.12);border-radius:15px 15px 15px 5px;background:rgba(255,255,255,.93);color:#514758;font-size:13px;line-height:1.7;overflow-wrap:anywhere;box-shadow:0 4px 12px rgba(62,42,75,.035)}.is-user .lr-group-message-bubble{background:linear-gradient(145deg,#e9e0ee,#e3d8e9);border-radius:15px 15px 5px 15px;color:#5f5068}.lr-group-system-message{text-align:center;margin:2px auto}.lr-group-system-message span{display:inline-block;padding:5px 10px;border-radius:99px;background:rgba(255,255,255,.65);color:#a094a5;font-size:10px}.lr-group-empty{text-align:center;margin:auto;color:#a398aa;font-size:12px;line-height:1.8;padding:24px}.lr-group-compose{display:flex;align-items:flex-end;gap:7px;padding:9px 10px calc(10px + env(safe-area-inset-bottom));background:rgba(255,255,255,.9);border-top:1px solid rgba(150,130,160,.12)}.lr-group-compose textarea{flex:1;min-width:0;max-height:100px;resize:none;border:1px solid rgba(169,151,179,.22);border-radius:16px;padding:10px 12px;background:#fff;color:#514758;font:inherit;font-size:13px;line-height:1.5}.lr-group-compose{position:relative}.lr-group-plus{width:38px;height:38px;min-width:38px;border:1px solid rgba(169,151,179,.22);border-radius:13px;background:#fff;color:#826f8c;font-size:24px;line-height:1}.lr-group-plus-menu{position:absolute;left:10px;bottom:calc(100% + 9px);z-index:10025;width:min(260px,78vw);max-height:min(66dvh,520px);overflow:auto;padding:8px;border:1px solid rgba(169,151,179,.2);border-radius:18px;background:rgba(255,255,255,.97);box-shadow:0 12px 34px rgba(70,48,82,.16);display:grid;gap:2px;backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}.lr-group-plus-menu[hidden]{display:none!important}.lr-group-plus-menu button{width:100%;border:0;border-radius:11px;background:transparent;padding:10px 12px;text-align:left;color:#55495d;font:inherit;font-size:13px}.lr-group-plus-menu button:active{background:#f2eaf5}.lr-group-compose #lrGroupImageInput{display:none}.lr-group-tool-members{display:grid;gap:8px;margin-top:12px}.lr-group-tool-member{width:100%;display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #eee6f1;border-radius:14px;background:#fff;text-align:left;color:#55495d;font:inherit}.lr-group-tool-avatar{width:36px;height:36px;border-radius:13px;background:#eee7f2;display:grid;place-items:center;color:#866f91}.lr-group-tool-member>span:nth-child(2){display:grid;gap:3px;flex:1}.lr-group-tool-member b{font-size:13px;font-weight:500}.lr-group-tool-member small{font-size:10px;color:#9b8da1}.lr-group-tool-arrow{font-size:20px;color:#b09ab8}.lr-group-diary-sheet{max-height:88vh}.lr-group-diary-sheet select{width:100%;border:1px solid #e9e1ec;border-radius:15px;padding:13px 14px;background:#fcfafd;color:#403747;font:inherit;font-size:14px}.lr-group-diary-sheet input,.lr-group-diary-sheet textarea{width:100%;box-sizing:border-box}.lr-group-diary-sheet textarea{min-height:150px}.lr-group-diary-status{margin-top:12px;color:#92859a;font-size:11px;line-height:1.6}.lr-group-attachment{display:block;min-height:28px;color:#93859a;font-size:11px}.lr-group-chat-image{display:block;max-width:min(66vw,280px);max-height:360px;object-fit:cover;border-radius:12px}.lr-group-sticker-image{display:block;max-width:min(52vw,200px);max-height:210px;object-fit:contain;border-radius:12px}.lr-group-transfer-card,.lr-group-order-card{min-width:190px;max-width:270px;padding:17px 18px;border-radius:18px;background:linear-gradient(145deg,#c5a7d0,#9877a8);color:#fff;box-shadow:0 8px 20px rgba(126,93,143,.14)}.lr-group-transfer-card small,.lr-group-order-card small{display:block;font-size:9px;letter-spacing:1.4px;opacity:.78;margin-bottom:8px}.lr-group-transfer-card strong{display:block;font:28px Georgia,serif;margin-bottom:6px}.lr-group-transfer-card span,.lr-group-order-card span{display:block;font-size:12px;line-height:1.65}.lr-group-order-card strong{display:block;font-size:14px;margin-bottom:6px}.lr-group-order-card b{display:block;font:21px Georgia,serif;margin-top:10px}.lr-group-order-card small:last-child{margin:8px 0 0;letter-spacing:0}.lr-group-location-card{display:block;min-width:175px;text-decoration:none;color:#6c5877;background:#f7f1fa;border-radius:15px;padding:13px}.lr-group-location-card b,.lr-group-location-card span,.lr-group-location-card small{display:block}.lr-group-location-card span{margin-top:7px;font-size:13px}.lr-group-location-card small{margin-top:5px;color:#9b8ba3;font-size:10px}.lr-group-at,.lr-group-send{min-width:38px;height:38px;border:0;border-radius:13px;background:#eee7f2;color:#826f8c;font-size:14px}.lr-group-send{padding:0 13px;background:var(--lr-accent,#ad91bd);color:#fff}.lr-group-send:disabled{opacity:.55}.lr-group-hint{text-align:center;background:rgba(255,255,255,.9);color:#a99eae;font-size:9px;padding:0 8px 6px}.lr-group-mention-menu{position:absolute;left:12px;bottom:75px;z-index:10;padding:6px;border:1px solid #e9e0ed;border-radius:13px;background:#fff;box-shadow:0 8px 24px #42304a18;display:grid;gap:3px;max-height:190px;overflow:auto}.lr-group-mention-menu[hidden]{display:none}.lr-group-mention-menu button{border:0;background:transparent;padding:9px 13px;text-align:left;color:#766781;border-radius:8px}.lr-group-modal{z-index:2147483100}.lr-group-modal.show{display:flex!important;align-items:flex-start;overflow:auto;padding:12px 10px calc(25px + env(safe-area-inset-bottom))}.lr-group-sheet{width:min(100%,620px);max-height:calc(100dvh - 24px);overflow:auto;border-radius:22px;background:var(--panel,#fff);padding:18px}.lr-group-sheet label{display:block;margin:13px 0 6px;color:var(--muted,#92859a);font-size:12px}.lr-group-sheet input:not([type=checkbox]),.lr-group-sheet textarea,.lr-group-sheet select{width:100%;box-sizing:border-box;border:1px solid var(--line,#e9e1ec);border-radius:12px;background:#fff;padding:11px;color:var(--ink,#514758);font:inherit}.lr-group-picker{display:grid;gap:7px;margin-top:10px;max-height:330px;overflow:auto}.lr-group-picker-item{display:flex!important;align-items:center;gap:10px;padding:10px 11px;border:1px solid rgba(165,145,177,.16);border-radius:13px;background:rgba(255,255,255,.78);margin:0!important}.lr-group-picker-item input{width:17px;height:17px;accent-color:var(--lr-accent,#ad91bd)}.lr-group-picker-item span{display:grid;gap:3px}.lr-group-picker-item b{font-size:12px;color:#62566b}.lr-group-picker-item small{font-size:10px;color:#9b8fa2}.lr-group-picker.compact{max-height:180px}.lr-group-modal-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px}.lr-group-modal-actions button{min-height:42px}.lr-group-empty-picker{padding:18px;text-align:center;color:#9c90a2;font-size:12px}.lr-group-settings-section{margin-top:18px;padding-top:14px;border-top:1px solid rgba(165,145,177,.16)}.lr-group-section-head{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#6b5c73;margin-bottom:9px}.lr-group-section-head span{font-size:11px;color:#a094a7}.lr-group-manage-members{display:grid;gap:7px}.lr-group-member-row{display:flex;align-items:center;gap:9px;padding:8px 10px;border:1px solid rgba(165,145,177,.13);border-radius:12px}.lr-group-member-avatar{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#eee7f2;color:#867391;font-size:11px}.lr-group-member-info{flex:1;display:grid;gap:3px}.lr-group-member-info b{font-size:12px;color:#66596e}.lr-group-member-info small{font-size:10px;color:#a094a7}.lr-group-member-remove{border:0;background:transparent;color:#aa777c;font-size:11px;padding:7px}.lr-group-member-row.will-remove{background:rgba(174,116,126,.08);border-color:rgba(174,116,126,.22)}.lr-group-member-row.will-remove .lr-group-member-remove{color:#8e7c91}.lr-group-image-fields{display:grid;gap:14px;margin-top:14px}.lr-group-image-preview{width:88px;height:88px;border-radius:18px;display:grid;place-items:center;overflow:hidden;background:#eee7f2;color:#857391;font-size:13px;border:1px solid rgba(165,145,177,.18);margin:7px 0}.lr-group-image-preview.wide{width:100%;height:112px;border-radius:14px;padding:8px;box-sizing:border-box;text-align:center;font-size:11px}.lr-group-image-preview img{width:100%;height:100%;object-fit:cover}.lr-group-image-preview.wide img{object-fit:cover}.lr-group-image-fields .actions{display:flex;gap:7px;flex-wrap:wrap}.lr-group-image-fields .actions .btn{font-size:11px;padding:8px 11px}.lr-group-member-row.will-remove .lr-group-member-info small{color:#a56f79}.lr-group-danger{width:100%;margin-top:12px;color:#a66c75;border-color:rgba(166,108,117,.25)}
.lr-group-setting-card{margin-top:18px;padding:15px;border:1px solid rgba(165,145,177,.16);border-radius:18px;background:rgba(255,255,255,.72)}
.lr-group-setting-card h3{margin:0 0 10px;font-size:15px;font-weight:500;color:#584c60}
/* Keep group background copy full width; place the switch on its own line on phones. */
.lr-group-setting-card .lr-group-background-toggle{display:grid!important;grid-template-columns:minmax(0,1fr);align-items:start;justify-content:stretch;gap:10px;margin:0!important;padding:10px 0 2px;color:#675b6d;width:100%;min-width:0;box-sizing:border-box}
.lr-group-background-toggle span{display:grid;gap:5px;min-width:0;width:100%;max-width:100%;overflow-wrap:anywhere}
.lr-group-background-toggle strong{font-size:13px;font-weight:600;color:#5f5266}
.lr-group-background-toggle small{font-size:11px;line-height:1.55;color:#988b9e}
.lr-group-setting-card .lr-group-background-toggle input[type=checkbox]{appearance:none;-webkit-appearance:none;justify-self:start;width:44px!important;min-width:44px;height:25px;min-height:25px!important;box-sizing:border-box;padding:0!important;border:0!important;border-radius:99px;background:#d8d0dc!important;position:relative;flex:none;cursor:pointer;transition:background .2s}.lr-group-setting-card .lr-group-background-toggle input[type=checkbox]::after{content:'';position:absolute;width:19px;height:19px;left:3px;top:3px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0002;transition:transform .2s}.lr-group-setting-card .lr-group-background-toggle input[type=checkbox]:checked{background:#b796c5!important}.lr-group-setting-card .lr-group-background-toggle input[type=checkbox]:checked::after{transform:translateX(19px)}

.lr-group-setting-card label{display:block;margin:10px 0 6px;color:#92859a;font-size:12px}
.lr-group-setting-card input,.lr-group-setting-card select,.lr-group-setting-card textarea{width:100%;box-sizing:border-box;border:1px solid var(--line,#e9e1ec);border-radius:13px;background:#fff;padding:11px 12px;color:var(--ink,#514758);font:inherit}
.lr-group-setting-card textarea{min-height:110px;resize:vertical}
.lr-group-setting-card textarea.lr-group-css-editor{min-height:210px;font:12px/1.65 ui-monospace,SFMono-Regular,Consolas,monospace}
.lr-group-setting-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.lr-group-setting-actions .btn{flex:1;min-width:112px}
.lr-group-search-results{display:grid;gap:8px;margin-top:10px}
.lr-group-search-hit{width:100%;text-align:left;border:1px solid var(--line,#e9e1ec);border-radius:13px;background:#fff;padding:11px 12px;color:var(--ink,#514758);font:inherit}
.lr-group-search-hit small{display:block;margin-bottom:4px;color:var(--muted,#988a9d);font-size:10px}
.lr-group-search-empty{padding:9px 2px;color:#9b90a2;font-size:12px}
.lr-group-search-highlight .lr-group-message-bubble{outline:2px solid #b99ac7;box-shadow:0 0 0 5px rgba(185,154,199,.16)!important}
#lrGroupConversation .lr-group-quoted-message{display:block!important;box-sizing:border-box!important;width:min(118px,38vw)!important;max-width:min(118px,38vw)!important;min-width:0!important;height:18px!important;max-height:18px!important;overflow:hidden!important;white-space:nowrap!important;text-overflow:ellipsis!important;padding:2px 5px!important;line-height:13px!important}
#lrGroupConversation .lr-group-message-content{min-width:0!important;}
#lrGroupMessageToolbar.is-quote-preview{display:flex!important;box-sizing:border-box!important;width:min(150px,calc(100% - 36px))!important;max-width:150px!important;min-width:0!important;height:24px!important;max-height:24px!important;min-height:24px!important;align-self:flex-start!important;overflow:hidden!important;margin:0 0 6px 10px!important;padding:2px 6px!important}
#lrGroupMessageToolbar.is-quote-preview .lr-group-quote-preview{display:block!important;flex:1 1 auto!important;width:auto!important;max-width:calc(100% - 24px)!important;min-width:0!important;height:16px!important;max-height:16px!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}


/* GROUP CHAT · share the single-chat fullscreen frame and app bar. */
/* One-to-one entries use the same soft card language as the group list. */
#chat:not(.is-conversation) .chat-contact-list{gap:8px!important}
#chat:not(.is-conversation) .chat-contact-card{
 width:100%!important;min-height:70px!important;display:flex!important;align-items:center!important;gap:11px!important;
 padding:12px 10px!important;margin:0!important;box-sizing:border-box!important;
 border:1px solid rgba(181,164,191,.18)!important;border-radius:17px!important;
 background:rgba(255,255,255,.7)!important;color:var(--ink,#554b5d)!important;
 box-shadow:0 5px 16px rgba(70,50,80,.04)!important;text-align:left!important;
}
#chat:not(.is-conversation) .chat-contact-avatar{width:44px!important;height:44px!important;flex:0 0 44px!important;border-radius:15px!important}
#chat:not(.is-conversation) .chat-contact-info{flex:1!important;min-width:0!important;display:grid!important;gap:4px!important}
#chat:not(.is-conversation) .chat-contact-info strong{font-size:13px!important;font-weight:600!important}
#chat:not(.is-conversation) .chat-contact-info span{font-size:11px!important;margin-top:0!important;color:var(--muted,#93869a)!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
#chat:not(.is-conversation) .chat-contact-time{align-self:center!important;margin-left:auto!important;font-size:10px!important;color:#9a8da0!important}

.chat-page.is-group-conversation{
 position:fixed!important;z-index:40!important;top:52px!important;right:0!important;bottom:0!important;left:0!important;
 width:100%!important;height:auto!important;min-height:0!important;margin:0!important;
 padding:0 14px calc(8px + env(safe-area-inset-bottom))!important;box-sizing:border-box!important;
 display:flex!important;flex-direction:column!important;overflow:hidden!important;background:var(--bg,#f1eef5)!important;
}
.chat-page.is-group-conversation .chat-page-heading,
.chat-page.is-group-conversation #chatConversation,
.chat-page.is-group-conversation #chatContacts{display:none!important}
.chat-page.is-group-conversation #lrGroupConversation{
 position:relative!important;inset:auto!important;display:flex!important;flex:1 1 auto!important;
 width:100%!important;height:100%!important;min-height:0!important;max-height:100%!important;
 margin:0!important;padding:0!important;box-sizing:border-box!important;overflow:hidden!important;
 flex-direction:column!important;border:0!important;border-radius:0!important;
 background-color:var(--bg,#f1eef5)!important;
}
/* The system app bar already carries the group name, back button and settings action. */
.chat-page.is-group-conversation .lr-group-head{display:none!important}
.chat-page.is-group-conversation .lr-group-announcement{
 flex:none!important;margin:10px 0 2px!important;padding:9px 12px!important;border:1px solid rgba(255,255,255,.8)!important;
 border-radius:15px!important;background:rgba(255,255,255,.62)!important;color:#83768d!important;
}
.chat-page.is-group-conversation .lr-group-messages{
 flex:1 1 auto!important;height:0!important;min-height:0!important;max-height:none!important;
 margin:0!important;padding:18px 3px 16px!important;overflow-y:auto!important;overscroll-behavior:contain!important;
 gap:15px!important;
}
.chat-page.is-group-conversation .lr-group-message-row{align-items:flex-end!important;gap:8px!important;max-width:100%!important;width:100%!important}
.chat-page.is-group-conversation .lr-group-message-row.is-user{justify-content:flex-start!important;flex-direction:row-reverse!important}.chat-page.is-group-conversation .lr-group-message-row.is-user .lr-group-message-content{align-items:flex-end!important;text-align:right!important}.chat-page.is-group-conversation .lr-group-message-row.is-user .lr-group-message-name{text-align:right!important;width:100%!important}
.chat-page.is-group-conversation .lr-group-message-row.is-character{justify-content:flex-start!important}
.chat-page.is-group-conversation .lr-group-message-avatar{width:30px!important;height:30px!important;min-width:30px!important;border-radius:10px!important}
.chat-page.is-group-conversation .lr-group-message-content{max-width:min(82%,430px)!important;gap:4px!important}
.chat-page.is-group-conversation .lr-group-message-bubble{max-width:100%;padding:11px 14px;border-radius:16px;font-size:14px;line-height:1.65;box-shadow:0 2px 7px rgba(65,48,76,.035)}
.chat-page.is-group-conversation .lr-group-message-row.is-character .lr-group-message-bubble{border-top-left-radius:5px;background:#fff;color:#39333e}
.chat-page.is-group-conversation .lr-group-message-row.is-user .lr-group-message-bubble{border-top-right-radius:5px;background:var(--lr-accent,#b99fc8);color:#fff}
.chat-page.is-group-conversation .lr-group-message-name{font-size:10px!important;color:#988b9f!important;padding:0 4px!important}
.chat-page.is-group-conversation .lr-group-compose{
 flex:none!important;align-items:flex-end!important;gap:8px!important;margin:0!important;padding:8px!important;
 border:1px solid rgba(155,140,166,.18)!important;border-radius:23px!important;
 background:rgba(255,255,255,.88)!important;box-shadow:0 5px 18px rgba(74,57,86,.06)!important;
 backdrop-filter:blur(20px)!important;-webkit-backdrop-filter:blur(20px)!important;
}
.chat-page.is-group-conversation .lr-group-compose textarea{
 min-height:43px!important;max-height:110px!important;resize:none!important;border:0!important;border-radius:14px!important;
 background:transparent!important;box-shadow:none!important;padding:10px 11px!important;font-size:14px!important;outline:none!important;
}
.chat-page.is-group-conversation .lr-group-at,
.chat-page.is-group-conversation .lr-group-send{min-width:42px!important;height:42px!important;border-radius:16px!important}
.chat-page.is-group-conversation #lrGroupConversation{background-color:var(--bg,#f1eef5)!important;background-size:cover!important;background-position:center center!important;background-repeat:no-repeat!important}
.chat-page.is-group-conversation .lr-group-messages{background:transparent!important}
.chat-page.is-group-conversation .lr-group-compose{background:rgba(255,255,255,.82)!important}
.lr-group-ai-call{width:42px;height:42px;min-width:42px;display:grid;place-items:center;border:0;border-radius:16px;background:var(--lr-accent,#b79bc7);color:#fff;font-size:23px;line-height:1;box-shadow:0 5px 14px color-mix(in srgb,var(--lr-accent,#b79bc7) 28%,transparent);transition:transform .16s ease,opacity .16s ease,box-shadow .16s ease}
.lr-group-ai-call:active{transform:scale(.94)}.lr-group-ai-call:disabled{opacity:.5;box-shadow:none}.lr-group-ai-call[aria-busy="true"] span{animation:lrGroupAiPulse 1s ease-in-out infinite}@keyframes lrGroupAiPulse{50%{opacity:.38;transform:scale(.82)}}
.chat-page.is-group-conversation .lr-group-send{min-width:58px!important;padding:0 15px!important;background:var(--lr-accent,#b99fc8)!important}
.chat-page.is-group-conversation .lr-group-hint{flex:none!important;padding:4px 8px 1px!important;background:transparent!important;color:#a99eae!important}
.chat-page.is-group-conversation .lr-group-mention-menu{bottom:72px!important;z-index:15!important}

/* v127: route separation, dock isolation and dedicated group-settings screen. */
#lrGroupList[hidden],
#chat.is-conversation #lrGroupList,
#chat.is-group-conversation #lrGroupList,
#chat.is-group-settings #lrGroupList{display:none!important}
#chat.is-conversation #lrGroupList,
#chat.is-group-conversation #lrGroupList{visibility:hidden!important;pointer-events:none!important}
#chat.is-group-conversation,
#chat.is-group-settings{z-index:110!important}
html.lr-chat-dock-hidden .nav,
body.chat-conversation-open .nav{display:none!important;visibility:hidden!important;pointer-events:none!important}
/* v128 hard guard: group view owns a root-level state that legacy chat rendering cannot reset. */
html[data-lr-group-chat-mode="conversation"] body .nav,
html[data-lr-group-chat-mode="settings"] body .nav{display:none!important;visibility:hidden!important;pointer-events:none!important}
html[data-lr-group-chat-mode="conversation"] body .nav[hidden],
html[data-lr-group-chat-mode="settings"] body .nav[hidden]{display:none!important} 
body.chat-conversation-open{padding-bottom:0!important;overflow:hidden!important}
.chat-page.is-group-conversation{bottom:0!important;padding-bottom:calc(8px + env(safe-area-inset-bottom))!important}
.chat-page.is-group-conversation .lr-group-compose{margin-bottom:calc(5px + env(safe-area-inset-bottom))!important}
.lr-group-settings-page[hidden]{display:none!important}
.lr-group-settings-page{display:none;min-height:0;flex:1 1 auto;overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;background:var(--bg,#f1eef5);padding:14px 14px calc(20px + env(safe-area-inset-bottom));}
.chat-page.is-group-settings #lrGroupConversation{display:none!important}
.chat-page.is-group-settings #lrGroupSettingsPage{display:flex!important;flex-direction:column!important;position:relative!important;inset:auto!important;width:100%!important;height:100%!important;max-height:none!important;min-height:0!important;flex:1 1 auto!important;overflow-y:auto!important;box-sizing:border-box!important;}
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet{position:relative!important;width:min(100%,680px)!important;max-width:680px!important;min-height:100%!important;max-height:none!important;overflow:visible!important;margin:0 auto!important;padding:20px 18px calc(26px + env(safe-area-inset-bottom))!important;box-sizing:border-box!important;border:1px solid rgba(255,255,255,.88)!important;border-radius:24px!important;background:rgba(255,255,255,.84)!important;box-shadow:0 8px 26px rgba(74,57,86,.055)!important;}
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet>.module-head{position:relative!important;display:block!important;margin:0 0 18px!important;padding:2px 0 13px!important;border-bottom:1px solid rgba(155,140,166,.14)!important;}
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet>.module-head .eyebrow{font-size:9px!important;letter-spacing:3px!important;}
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet>.module-head h2{font-size:25px!important;font-weight:400!important;margin:7px 0 0!important;}
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet>label{display:block!important;margin:14px 0 6px!important;font-size:12px!important;color:#93869a!important;}
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet input:not([type=checkbox]),
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet textarea,
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet select{width:100%!important;box-sizing:border-box!important;}
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet .lr-group-image-fields{grid-template-columns:1fr!important;}
.chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet .lr-group-modal-actions{grid-template-columns:1fr 1fr!important;}
@media(max-width:420px){
 .lr-group-settings-page{padding:12px 10px calc(18px + env(safe-area-inset-bottom))!important}
 .chat-page.is-group-settings #lrGroupSettingsPage>.lr-group-sheet{padding:17px 14px calc(22px + env(safe-area-inset-bottom))!important;border-radius:21px!important}
}

body.chat-conversation-open .nav{display:none!important}
body.chat-conversation-open{padding-bottom:0!important;overflow:hidden!important}
@media(max-width:420px){
 .chat-page.is-group-conversation{padding-left:14px!important;padding-right:14px!important}
 .chat-page.is-group-conversation .lr-group-message-bubble{font-size:13px}
}
`;st.textContent += `
.lr-group-time-divider{display:flex;align-items:center;justify-content:center;gap:10px;margin:13px 0;color:#9b8fa3;font-size:10px;letter-spacing:.04em}.lr-group-time-divider:before,.lr-group-time-divider:after{content:'';height:1px;flex:1;max-width:72px;background:rgba(140,130,145,.2)}.lr-group-time-divider span{padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.64);border:1px solid rgba(255,255,255,.8)}
.lr-group-message-arrive{animation:lrGroupMessageArrive .34s cubic-bezier(.2,.75,.25,1) both}@keyframes lrGroupMessageArrive{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}
.lr-group-quoted-message{display:inline-block;box-sizing:border-box;width:fit-content;max-width:min(78%,320px);max-height:42px;overflow:hidden;margin:0 0 5px;padding:5px 8px;border-left:2px solid rgba(166,139,180,.6);border-radius:0 9px 9px 0;background:rgba(236,228,241,.42);color:#8b7b92;font-size:10px;line-height:1.3;vertical-align:top}.lr-group-quoted-list{display:grid;gap:1px;max-height:28px;overflow:hidden}.lr-group-quoted-item{display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px;min-width:0;line-height:1.3}.lr-group-quoted-message strong{font-weight:600;white-space:nowrap}.lr-group-quoted-message span{display:-webkit-box;min-width:0;overflow:hidden;overflow-wrap:anywhere;opacity:.9;-webkit-line-clamp:1;-webkit-box-orient:vertical}.lr-group-quoted-message>small{display:block;margin-top:1px;font-size:9px;opacity:.75}
.lr-group-message-row.is-selected,.lr-group-system-message.is-selected{outline:2px solid rgba(164,132,183,.75);outline-offset:3px;border-radius:13px;background:rgba(188,160,205,.13)}
.lr-group-message-action-menu{position:fixed;z-index:2147483000;min-width:150px;display:grid;gap:2px;padding:7px;border:1px solid rgba(169,151,179,.24);border-radius:15px;background:rgba(255,255,255,.97);box-shadow:0 12px 32px rgba(58,43,67,.18);backdrop-filter:blur(16px)}.lr-group-message-action-menu[hidden]{display:none!important}.lr-group-message-action-menu button{border:0;border-radius:9px;background:transparent;padding:10px 12px;text-align:left;color:#5b4e62;font:inherit;font-size:12px}.lr-group-message-action-menu button:active{background:#f1eaf4}.lr-group-message-action-menu button.danger{color:#a76f78}
.lr-group-message-toolbar{box-sizing:border-box;display:flex;align-items:center;gap:7px;min-height:42px;max-height:48px;overflow:hidden;padding:5px 10px;background:rgba(255,255,255,.92);border-top:1px solid rgba(150,130,160,.1);color:#887b90;font-size:11px}.lr-group-message-toolbar[hidden]{display:none!important}.lr-group-message-toolbar>span{flex:1;min-width:0;max-width:calc(100% - 78px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lr-group-message-toolbar button{border:1px solid rgba(169,151,179,.24);border-radius:99px;background:#fff;padding:6px 10px;color:#766680;font:inherit;font-size:10px;white-space:nowrap}.lr-group-message-toolbar button:disabled{opacity:.4}.lr-group-quote-preview b{font-weight:600}.lr-group-transfer-card.is-actionable{cursor:pointer}.lr-group-transfer-card .lr-group-transfer-state{display:inline-flex;margin-top:11px;padding-top:8px;border-top:1px solid rgba(255,255,255,.25);font-size:10px;opacity:.9}
#lrGroupMessages [data-group-message-id]{-webkit-user-select:none;user-select:none;touch-action:pan-y}
/* Image and sticker messages should not inherit the colored text-bubble frame. */
#lrGroupConversation .lr-group-message-bubble.has-image,
#lrGroupConversation .lr-group-message-bubble.has-sticker{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;overflow:visible!important}
#lrGroupConversation .lr-group-message-bubble.has-image .lr-group-chat-image{display:block;width:auto;max-width:min(58vw,220px)!important;max-height:260px!important;object-fit:contain!important;border:0!important;border-radius:10px!important;box-shadow:none!important;background:transparent!important}
#lrGroupConversation .lr-group-message-bubble.has-sticker .lr-group-sticker-image{display:block;width:auto;max-width:min(42vw,150px)!important;max-height:150px!important;object-fit:contain!important;border:0!important;border-radius:8px!important;box-shadow:none!important;background:transparent!important}
#lrGroupConversation .lr-group-message-bubble.is-sticker-bubble .lr-group-sticker-image{max-width:min(52vw,190px)!important;max-height:205px!important}
`;document.head.appendChild(st)}
function groupTranscript(messages,limit=60,group=null){return messages.slice(-limit).map(m=>{const quoteItems=Array.isArray(m.quotedItems)&&m.quotedItems.length?m.quotedItems:(m.quoteMessageId?[{senderName:m.quotedSenderName,text:m.quotedText}]:[]);const quote=quoteItems.length?`（引用：${quoteItems.slice(0,2).map(q=>`${q.senderName||'消息'}：${String(q.text||'').slice(0,100)}`).join('；')}）`:'';return `[消息时间：${exactGroupDateTime(m.createdAt,group)}] ${m.senderType==='user'?(group?groupUserNickname(group):'用户'):m.senderType==='system'?'系统':(m.senderNameSnapshot||getName(m.senderId))}：${(m.kind==='voice'?'[语音消息] '+String(m.voiceText||''):m.text||({image:'[图片]',sticker:'[表情包]',transfer:'[转账卡]',location:'[位置分享]',order:'[订单]'}[m.kind]||''))}${quote}`}).join('\n')}
async function appendExternalGroupMessage(payload,groupId=activeGroupId){
 const id=String(groupId||'');if(!id)throw new Error('没有指定目标群聊');const group=await getOne(STORE_GROUPS,id);if(!group)throw new Error('目标群聊不存在');
 const data={...(payload||{})};const callId=String(data.callId||''),callMessageId=String(data.callMessageId||'');if(data.kind==='order'&&data.orderId){const existingOrder=(await listMessages(id)).find(m=>m.kind==='order'&&String(m.orderId||'')===String(data.orderId));if(existingOrder)return existingOrder;}if(callId&&callMessageId){const existing=(await listMessages(id)).find(m=>String(m.callId||'')===callId&&String(m.callMessageId||'')===callMessageId);if(existing)return existing;}
 const senderType=data.senderType==='character'?'character':(data.senderType==='system'?'system':'user');const message={id:makeId('msg'),groupId:id,createdAt:nextMessageTimestamp(group),...data};message.senderType=senderType;message.senderId=String(senderType==='user'?'user':(data.senderId||''));message.senderNameSnapshot=String(senderType==='user'?groupUserNickname(group):senderType==='system'?'系统':(data.senderNameSnapshot||'角色'));
 message.id=makeId('msg');message.groupId=id;message.createdAt=nextMessageTimestamp(group);delete message.role;
 await saveMessage(message);group.lastMessage={text:String(message.text||({image:'[图片]',sticker:'[表情包]',transfer:'转账卡',location:'位置分享',order:'订单'}[message.kind]||'新消息')),senderName:senderType==='user'?groupUserNickname(group):message.senderNameSnapshot,senderType,createdAt:message.createdAt};await saveGroup(group);
 if(activeGroupId===id&&!settingsOpen)await renderGroupConversation();else await renderGroupList();return message;
}
async function appendCallSummary(payload,groupId=activeGroupId){const id=String(groupId||'');if(!id)throw new Error('没有指定目标群聊');const callId=String(payload?.callId||'');const rows=await listMessages(id),existing=rows.find(m=>String(m.callId||'')===callId&&m.kind==='call-summary');if(callId){const old=rows.filter(m=>String(m.callId||'')===callId&&m.kind!=='call-summary');if(old.length){const db=await openDB();await new Promise((resolve,reject)=>{const tx=db.transaction(STORE_MESSAGES,'readwrite'),store=tx.objectStore(STORE_MESSAGES);old.forEach(m=>store.delete(m.id));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('旧通话文字归档清理失败'));tx.onabort=()=>reject(tx.error||new Error('旧通话文字归档清理已中断'));});}}if(existing)return existing;return appendExternalGroupMessage({senderType:'system',senderId:'system',kind:'call-summary',text:'已结束通话',callId,callSummary:payload?.callSummary||{},createdAt:Number(payload?.at)||Date.now()},id)}
function ensureGroupCharacterToolModal(){let modal=$('lrGroupCharacterToolModal');if(modal)return modal;modal=document.createElement('div');modal.id='lrGroupCharacterToolModal';modal.className='lr-action-overlay';modal.hidden=true;modal.innerHTML='<section class="lr-action-sheet"><div class="lr-action-kicker">GROUP CHARACTER TOOLS</div><div class="lr-action-title" id="lrGroupCharacterToolTitle">选择角色</div><div class="lr-action-desc" id="lrGroupCharacterToolDesc">选择一位群成员继续。</div><div id="lrGroupCharacterToolMembers" class="lr-group-tool-members"></div><div class="lr-action-buttons"><button type="button" id="lrGroupCharacterToolCancel">取消</button></div></section>';document.body.appendChild(modal);$('lrGroupCharacterToolCancel').onclick=()=>modal.hidden=true;modal.addEventListener('click',e=>{if(e.target===modal)modal.hidden=true});$('lrGroupCharacterToolMembers').addEventListener('click',async e=>{const btn=e.target.closest('[data-group-tool-contact]');if(!btn)return;const id=btn.dataset.groupToolContact,mode=groupToolMode;modal.hidden=true;const bridge=window.LRChatInteractionV11;if(!bridge){notify('聊天功能模块尚未就绪，请刷新后重试');return}if(mode==='schedule'){bridge.openScheduleFor(id);return}const group=await getOne(STORE_GROUPS,activeGroupId);const messages=group?await listMessages(group.id):[];const context=group?`群聊名称：${group.name}\n群聊公告：${group.announcement||'无'}\n最近群聊内容：\n${groupTranscript(messages,24,group)}`:'';bridge.openInnerThoughtFor(id,context)});return modal}
async function openGroupCharacterTool(mode){if(!activeGroupId)return;groupToolMode=mode;const group=await getOne(STORE_GROUPS,activeGroupId);if(!group)return;const modal=ensureGroupCharacterToolModal(),members=groupActiveMembers(group),title=$('lrGroupCharacterToolTitle'),desc=$('lrGroupCharacterToolDesc'),box=$('lrGroupCharacterToolMembers');title.textContent=mode==='schedule'?'选择要查看行程的角色':'选择要读取心声的角色';desc.textContent=mode==='schedule'?'行程仍保存在该角色自己的联系人资料中。':'AI 会结合该角色人设、个人记忆和当前群聊内容生成心声。';box.innerHTML=members.map(m=>`<button type="button" class="lr-group-tool-member" data-group-tool-contact="${esc(m.contactId)}"><span class="lr-group-tool-avatar">${esc((m.name||getName(m.contactId)).slice(0,1))}</span><span><b>${esc(m.name||getName(m.contactId))}</b><small>${esc(m.role||'群成员')}</small></span><span class="lr-group-tool-arrow">›</span></button>`).join('')||'<div class="lr-group-search-empty">没有可用成员。</div>';modal.hidden=false}
function ensureGroupDiaryModal(){let modal=$('lrGroupDiaryModal');if(modal)return modal;modal=document.createElement('div');modal.id='lrGroupDiaryModal';modal.className='lr-action-overlay';modal.hidden=true;modal.innerHTML='<section class="lr-action-sheet lr-group-diary-sheet"><div class="lr-action-kicker">LOVE RECORD · GROUP DIARY</div><div class="lr-action-title">群聊日记</div><div class="lr-action-desc">可以记录这次群聊，也可以让 AI 根据实际聊天内容整理一篇日记。</div><label for="lrGroupDiaryAuthor">日记视角</label><select id="lrGroupDiaryAuthor"></select><label for="lrGroupDiaryTitle">标题</label><input id="lrGroupDiaryTitle" maxlength="120" placeholder="今天想记住什么？"><label for="lrGroupDiaryMood">心情（选填）</label><input id="lrGroupDiaryMood" maxlength="80" placeholder="开心、平静、热闹……"><label for="lrGroupDiaryContent">日记内容</label><textarea id="lrGroupDiaryContent" rows="7" placeholder="写下群聊里值得留存的片段……"></textarea><div class="lr-action-buttons"><button type="button" id="lrGroupDiaryGenerate">AI 帮我整理</button><button type="button" id="lrGroupDiarySave" class="primary">保存日记</button></div><div class="lr-action-buttons"><button type="button" id="lrGroupDiaryOpenBook">打开日记本</button><button type="button" id="lrGroupDiaryClose">关闭</button></div><div class="lr-group-diary-status" id="lrGroupDiaryStatus" role="status"></div></section>';document.body.appendChild(modal);$('lrGroupDiaryClose').onclick=()=>modal.hidden=true;modal.addEventListener('click',e=>{if(e.target===modal)modal.hidden=true});$('lrGroupDiaryOpenBook').onclick=()=>{modal.hidden=true;window.LRDiaryGroupAPI?.open?.()};$('lrGroupDiaryGenerate').onclick=generateGroupDiary;$('lrGroupDiarySave').onclick=saveGroupDiary;return modal}
async function openGroupDiary(){if(!activeGroupId)return;const group=await getOne(STORE_GROUPS,activeGroupId);if(!group)return;const modal=ensureGroupDiaryModal(),members=groupActiveMembers(group);$('lrGroupDiaryAuthor').innerHTML='<option value="user">以我的视角</option>'+members.map(m=>`<option value="${esc(m.contactId)}">以 ${esc(m.name||getName(m.contactId))} 的视角</option>`).join('');$('lrGroupDiaryTitle').value=group.name+' · 群聊记录';$('lrGroupDiaryMood').value='';$('lrGroupDiaryContent').value='';$('lrGroupDiaryStatus').textContent='日记将保存在 LOVE RECORD 日记本，并标记来源群聊。';modal.hidden=false}
async function generateGroupDiary(){const id=activeGroupId;if(!id)return;const group=await getOne(STORE_GROUPS,id);if(!group)return;const api=host().getApiConfig?.()||{};if(!api.apiBase||!api.apiKey||!api.apiModel){$('lrGroupDiaryStatus').textContent='请先在 LOVE RECORD 设置中连接 AI API。';return}const authorId=$('lrGroupDiaryAuthor').value,person=authorId==='user'?null:getPerson(authorId),messages=await listMessages(id),transcript=groupTranscript(messages,80,group);if(!transcript.trim()){$('lrGroupDiaryStatus').textContent='群聊还没有可整理的内容。';return}const btn=$('lrGroupDiaryGenerate');btn.disabled=true;btn.textContent='正在整理…';$('lrGroupDiaryStatus').textContent='正在根据群聊记录生成日记…';try{const system=person?`你是角色日记写作者。请严格依据群聊记录、角色人设和角色知道的信息，以「${person.name}」第一人称写日记。不得替用户编造内心、台词或行动，不得添加未发生事实。只输出 JSON：{"title":"标题","mood":"心情短语","content":"日记正文"}。`:'你是私人日记助手。根据群聊记录，以用户第一人称写日记，只记录聊天中有依据的重要经历，不替用户捏造感受、行动或事实。只输出 JSON：{"title":"标题","mood":"心情短语","content":"日记正文"}。';const profile=person?`角色：${person.name}\n身份：${person.role||''}\n性格：${person.personality||''}\n背景：${person.background||''}\n角色规则：${person.instructions||''}`:'';const prompt=`群聊名称：${group.name}\n群公告：${group.announcement||'无'}\n${profile}\n聊天记录（按时间顺序）：\n${transcript}\n请写一篇约 180–450 字的日记。不要逐条复述聊天，重点是值得留存的片段。只返回 JSON。`;const response=await fetchWithTimeout(api.apiBase.replace(/\/+$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+api.apiKey,'Accept':'application/json'},body:JSON.stringify({model:api.apiModel,messages:[{role:'system',content:system},{role:'user',content:prompt}],temperature:Number(api.temperature??0.8),stream:false})},90000);const raw=await response.text();if(!response.ok)throw new Error('HTTP '+response.status+' · '+raw.slice(0,180));const parsed=parseModelJson(extractAIText(JSON.parse(raw)));if(!parsed||!String(parsed.content||'').trim())throw new Error('AI 没有返回有效日记');$('lrGroupDiaryTitle').value=String(parsed.title||'群聊日记');$('lrGroupDiaryMood').value=String(parsed.mood||'');$('lrGroupDiaryContent').value=String(parsed.content||'');$('lrGroupDiaryStatus').textContent='已生成草稿，请检查后点击「保存日记」。'}catch(err){$('lrGroupDiaryStatus').textContent='生成失败：'+err.message}finally{btn.disabled=false;btn.textContent='AI 帮我整理'}}
async function saveGroupDiary(){const id=activeGroupId;if(!id)return;const group=await getOne(STORE_GROUPS,id);if(!group)return;const title=String($('lrGroupDiaryTitle').value||'').trim()||'群聊日记',content=String($('lrGroupDiaryContent').value||'').trim(),mood=String($('lrGroupDiaryMood').value||'').trim(),authorId=$('lrGroupDiaryAuthor').value,person=authorId==='user'?null:getPerson(authorId);if(!content){notify('先写一点日记内容，或让 AI 帮你整理');return}if(!window.LRDiaryGroupAPI?.addEntry){notify('日记模块尚未就绪，请刷新后重试');return}try{await window.LRDiaryGroupAPI.addEntry({authorType:person?'ai':'user',authorName:person?.name||'我',contactId:person?String(person.id):'',contactName:person?.name||'',groupId:String(group.id),groupName:String(group.name||'群聊'),title,mood,content,source:'group-chat-diary'});$('lrGroupDiaryStatus').textContent='已保存到日记本 ♡';notify('群聊日记已保存 ♡')}catch(err){$('lrGroupDiaryStatus').textContent='保存失败：'+err.message;notify('群聊日记保存失败：'+err.message)}}
async function openGroupMarket(){const id=activeGroupId;if(!id)return;const group=await getOne(STORE_GROUPS,id);if(!group)return;const context={groupId:String(group.id),groupName:String(group.name||'群聊'),contactId:'',contactName:'',chatContextType:'group',kind:'food',at:Date.now()};try{sessionStorage.setItem('lr-life-active-group',String(group.id));sessionStorage.removeItem('lr-life-active-contact')}catch(e){console.warn('[LOVE RECORD] group market session context unavailable',e)}try{localStorage.setItem('lr-life-chat-context-v1',JSON.stringify(context))}catch(e){console.warn('[LOVE RECORD] group market context unavailable',e)}if(window.LoveRecordLifeApps&&typeof window.LoveRecordLifeApps.open==='function'){try{await window.LoveRecordLifeApps.open('food')}catch(err){notify('生活集市打开失败：'+(err.message||'请稍后重试'))}}else notify('生活集市模块尚未加载，请刷新页面后再试')}
function handleGroupAction(action){const bridge=window.LRChatInteractionV11;if(action==='voice-call'||action==='video-call'){const groupName=$('lrGroupHeaderName')?.textContent||'当前群聊';if(bridge?.openCallInfo)bridge.openCallInfo(action==='video-call'?'video':'voice','group',groupName);else notify('通话入口尚未加载，请刷新页面后重试');return}if(action==='image'){$('lrGroupImageInput')?.click();return}if(action==='sticker'){if(!bridge?.openStickerPickerForGroup){notify('表情包功能尚未就绪，请稍后重试');return}bridge.openStickerPickerForGroup(message=>appendExternalGroupMessage({...message,senderType:'user',senderId:'user',senderNameSnapshot:''}));return}if(action==='transfer'){if(!bridge?.openTransferForGroup){notify('转账功能尚未就绪');return}bridge.openTransferForGroup(message=>appendExternalGroupMessage({...message,senderType:'user',senderId:'user',senderNameSnapshot:''}));return}if(action==='location'){if(!bridge?.openLocationForGroup){notify('位置分享功能尚未就绪');return}bridge.openLocationForGroup(message=>appendExternalGroupMessage({...message,senderType:'user',senderId:'user',senderNameSnapshot:''}));return}if(action==='schedule'||action==='thought'){openGroupCharacterTool(action);return}if(action==='journal'){openGroupDiary();return}if(action==='market'){openGroupMarket();return}}
function bindGroupActionMenu(){
 const plus=$('lrGroupPlus'),menu=$('lrGroupPlusMenu');if(!plus||!menu)return;
 menu.classList.add('lr-chat-action-overlay');
 // Keep the fixed sheet outside the scrolling group conversation so it is not clipped.
 if(menu.parentElement!==document.body)document.body.appendChild(menu);
 const closeMenu=()=>{menu.hidden=true;plus.textContent='＋';plus.setAttribute('aria-expanded','false')};
 plus.setAttribute('aria-expanded','false');
 plus.addEventListener('click',e=>{
  e.preventDefault();e.stopPropagation();
  menu.hidden=!menu.hidden;plus.textContent=menu.hidden?'＋':'×';
  plus.setAttribute('aria-expanded',menu.hidden?'false':'true');
  if(!menu.hidden)document.dispatchEvent(new CustomEvent('lr-chat-action-sheet-open',{detail:{scope:'group'}}));
 });
 menu.addEventListener('click',e=>{
  if(e.target.closest('[data-menu-close]')){closeMenu();return}
  const btn=e.target.closest('[data-lr-group-action]');if(!btn)return;
  const action=btn.dataset.lrGroupAction;closeMenu();handleGroupAction(action);
 });
 if(!document.__lrGroupActionEscapeBound){
  document.__lrGroupActionEscapeBound=true;
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden)closeMenu()});
 }
 document.addEventListener('lr-chat-action-sheet-open',e=>{
  if(e.detail?.scope==='single'&&!menu.hidden)closeMenu();
  if(e.detail?.scope==='group'&&window.LRChatInteractionV11?.closeActionSheet)window.LRChatInteractionV11.closeActionSheet();
 });
 $('lrGroupImageInput')?.addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{
   const bridge=window.LRChatInteractionV11;if(!bridge?.saveAttachment)throw new Error('图片储存模块尚未就绪');
   const attachmentId=await bridge.saveAttachment(file);
   await appendExternalGroupMessage({kind:'image',attachmentId,text:'[图片]',senderType:'user',senderId:'user',senderNameSnapshot:''});
   if($('lrGroupHint'))$('lrGroupHint').textContent='图片已发送 · 点击 ✦ 让群成员查看并回应';
   notify('图片已发送');
  }catch(err){notify('图片发送失败：'+err.message)}finally{e.target.value=''}
 });
}

function bind(){
 bindGroupActionMenu();
 bindGroupMessageInteractions();
 bindGroupAdvancedSettings();
 $('lrOpenCreateGroup')?.addEventListener('click',()=>{const modal=$('chatAddModal');modal?.classList.remove('show');document.body.style.overflow='';openCreateGroup()});
 $('lrCreateGroupClose')?.addEventListener('click',closeCreateGroup);$('lrCreateGroupCancel')?.addEventListener('click',closeCreateGroup);$('lrCreateGroupConfirm')?.addEventListener('click',createGroup);
 $('lrCreateGroupModal')?.addEventListener('click',e=>{if(e.target.id==='lrCreateGroupModal')closeCreateGroup()});
$('lrGroupChooseUserAvatar')?.addEventListener('click',()=>$('lrGroupUserAvatarFile')?.click());$('lrGroupUserAvatarFile')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{groupUserAvatarDraft=await compressGroupImage(file,640,.84);renderGroupImagePreview('lrGroupUserAvatarPreview',groupUserAvatarDraft,'我')}catch(err){notify('我的群头像处理失败：'+err.message)}finally{e.target.value=''}});$('lrGroupClearUserAvatar')?.addEventListener('click',()=>{groupUserAvatarDraft='';renderGroupImagePreview('lrGroupUserAvatarPreview','','我')});$('lrGroupSaveSettings')?.addEventListener('click',saveGroupSettings);$('lrGroupDissolve')?.addEventListener('click',dissolveGroup);$('lrGroupExport')?.addEventListener('click',exportGroup);$('lrGroupHeaderSettings')?.addEventListener('click',openGroupSettings);$('lrGroupChooseAvatar')?.addEventListener('click',()=>$('lrGroupAvatarFile')?.click());$('lrGroupAvatarFile')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{groupAvatarDraft=await compressGroupImage(file,640,.84);renderGroupImagePreview('lrGroupAvatarPreview',groupAvatarDraft,'群');}catch(err){notify('群头像处理失败：'+err.message)}finally{e.target.value=''}});$('lrGroupClearAvatar')?.addEventListener('click',()=>{groupAvatarDraft='';renderGroupImagePreview('lrGroupAvatarPreview','','群')});$('lrGroupChooseBackgroundImage')?.addEventListener('click',()=>$('lrGroupBackgroundFile')?.click());$('lrGroupBackgroundFile')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{groupBackgroundDraft=await compressGroupImage(file,1440,.8);renderGroupImagePreview('lrGroupBackgroundPreview',groupBackgroundDraft,'未设置背景图片');}catch(err){notify('群聊背景处理失败：'+err.message)}finally{e.target.value=''}});$('lrGroupClearBackgroundImage')?.addEventListener('click',()=>{groupBackgroundDraft='';renderGroupImagePreview('lrGroupBackgroundPreview','','未设置背景图片')});

 $('lrGroupMention')?.addEventListener('click',openMentionMenu);$('lrGroupMentionMenu')?.addEventListener('click',e=>{const b=e.target.closest('[data-lr-mention]');if(b)insertMention(b.dataset.lrMention)});
 $('lrGroupSend')?.addEventListener('click',sendGroupMessage);$('lrGroupInput')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendGroupMessage()}});
 $('lrGroupAiCall')?.addEventListener('click',invokeGroupAI);
 $('lrGroupManageMembers')?.addEventListener('click',e=>{const b=e.target.closest('[data-lr-group-remove]');if(!b)return;const row=b.closest('.lr-group-member-row');if(!row)return;const willRemove=row.dataset.willRemove==='1';row.dataset.willRemove=willRemove?'0':'1';row.classList.toggle('will-remove',!willRemove);const note=row.querySelector('[data-lr-member-note]');if(note){if(willRemove){const groupMemberRole=row.dataset.memberRole||'群成员';note.textContent=groupMemberRole}else{row.dataset.memberRole=note.textContent;note.textContent='保存后将从群聊移除'}}b.textContent=willRemove?'移除':'撤销'});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-lr-group-open]');if(b){e.preventDefault();openGroup(b.dataset.lrGroupOpen)}});
 const back=document.querySelector('#systemAppbar .system-back');if(back)back.addEventListener('click',e=>{if(!activeGroupId)return;e.preventDefault();e.stopImmediatePropagation();if(settingsOpen)closeGroupSettings();else backToList()},{capture:true});
 $('systemAppbarAction')?.addEventListener('click',e=>{if(!activeGroupId||settingsOpen)return;e.preventDefault();e.stopImmediatePropagation();openGroupSettings()},{capture:true});
 document.addEventListener('lr-contacts-updated',()=>{renderGroupList();if(activeGroupId)renderGroupConversation()});
}
// Keep the existing private-chat render and message engine intact. Group mode only intercepts the active view.
function patchRender(){if(typeof window.renderChat!=='function'||window.renderChat.__lrGroupWrapped)return;const base=window.renderChat;const wrapped=function(){if(activeGroupId){const list=$('lrGroupList');if(list){list.hidden=true;list.setAttribute('aria-hidden','true')}renderGroupConversation().catch(e=>console.error('[LOVE RECORD] group render failed',e));return}const out=base.apply(this,arguments);const list=$('lrGroupList'),privateConversation=$('chatConversation'),chatRoot=$('chat'),groupConv=$('lrGroupConversation');const oneToOneOpen=!!(privateConversation&&!privateConversation.hidden)||!!chatRoot?.classList.contains('is-conversation');if(list&&oneToOneOpen){list.hidden=true;list.setAttribute('aria-hidden','true')}else if(list)renderGroupList();if(groupConv)groupConv.hidden=true;return out};wrapped.__lrGroupWrapped=true;window.renderChat=wrapped;}
window.LRGroupChatActions={
 isBusy:()=>!!(busy||sending),
 saveSettings:saveGroupSettings,
 appendMessage:appendExternalGroupMessage,
 appendCallSummary,
 getActiveGroupId:()=>activeGroupId,
 getGroup:groupId=>getOne(STORE_GROUPS,String(groupId||activeGroupId)),
 getRecentMessages:async(groupId,limit=24)=>(await listMessages(String(groupId||activeGroupId))).slice(-Math.max(1,Math.min(100,Number(limit)||24))),
 getBackgroundSnapshots:async(options={})=>{
  const groups=await listGroups(),out=[];
  for(const group of groups){
   if(group.backgroundActivityEnabled!==true&&!(options.includeForeground&&group.foregroundAutonomousEnabled===true))continue;
   const members=groupActiveMembers(group).map(m=>{const p=getPerson(m.contactId)||{};return {id:String(m.contactId),name:String(p.name||m.name||'角色'),role:String(p.role||m.role||''),personality:String(p.personality||p.persona||''),appearance:String(p.appearance||''),speech:String(p.speech||''),background:String(p.background||''),instructions:String(p.instructions||''),longMemory:String(p.longTermMemory||p.longMemory||p.memory||'')};});
   if(!members.length)continue;
   const messages=(await listMessages(group.id)).slice(-20).map(m=>({role:m.senderType==='user'?'user':'assistant',name:m.senderType==='user'?groupUserNickname(group):String(m.senderNameSnapshot||getName(m.senderId)),text:String(m.kind==='voice'?'[语音消息] '+String(m.voiceText||''):m.text||'').slice(0,1800),at:Number(m.createdAt)||0})).filter(m=>m.text&&!/^\[(?:图片|语音|表情包)/.test(m.text));
   out.push({type:'group',conversationId:String(group.id),name:String(group.name||'群聊'),announcement:String(group.announcement||''),timeZone:DEFAULT_GROUP_TIME_ZONE,strongTimeAwarenessEnabled:group.strongTimeAwarenessEnabled!==false,intervalMinutes:group.backgroundIntervalMinutes||null,backgroundActivityEnabled:group.backgroundActivityEnabled===true,foregroundAutonomousEnabled:group.foregroundAutonomousEnabled===true,foregroundIntervalMinutes:Math.min(30,Math.max(1,Number(group.foregroundIntervalMinutes)||2)),foregroundMessagesPerRun:String(group.foregroundMessagesPerRun||'2-3'),members,
    worldContext:group.worldId?String(host().getWorldBookPromptById?.(group.worldId)||'').slice(0,12000):'',
    longMemory:String(group.longTermMemory||'').slice(0,10000),
    userPersona:(()=>{const p=groupUserPersona(group);return p?{...p,persona:p.persona||[p.personality,p.appearance,p.speech].filter(Boolean).join('\n'),personality:p.persona||p.personality||''}:{name:groupUserNickname(group),nickname:groupUserNickname(group)}})(),userProfile:{nickname:groupUserNickname(group),avatar:groupUserAvatar(group)},recentMessages:messages});
  }
  return out;
 }
};
async function recoverInterruptedTurns(){const turns=await getAll(STORE_TURNS);for(const turn of turns){if(turn.status==='generating'){turn.status='interrupted';turn.interruptedAt=Date.now();turn.error='页面在本轮生成完成前关闭；为防止重复回复，未自动重试。';await saveTurn(turn)}}}
async function init(){installStyles();bind();try{await openDB();await window.__lrChatStorageReady?.catch?.(()=>{});await window.__lrChatContactsReady?.catch?.(()=>{});await recoverInterruptedTurns();patchRender();await renderGroupList();}catch(err){console.error('[LOVE RECORD] group chat initialization failed',err);notify('群聊模块初始化失败：'+err.message)}
 // Re-wrap if another late-loaded extension replaces renderChat.
 setTimeout(patchRender,500);setTimeout(patchRender,1200);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
