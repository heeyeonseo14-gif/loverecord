/* LOVE RECORD · Personal Mailbox
 * Local, persona-separated fictional inbox. Generated mail uses the user's configured AI API.
 */
(function(){
 'use strict';
 if(window.__LRMailAppReady)return;window.__LRMailAppReady=true;
 const $=id=>document.getElementById(id);
 const SETTINGS_KEY='yanyan-love-settings-v5',API_FALLBACK_KEY='love-record-api-settings-v1',API_ACTIVE_KEY='love-record-api-active-v1';
 const CHAT_THREADS_KEY='love-record-chat-threads-v2',MAIL_KEY='lr-mailbox-data-v1',ACTIVE_PERSONA_KEY='lr-mailbox-active-persona-v1';
 const META_DB='love-record-chat-meta-db-v1',META_STORE='contactMeta',PEOPLE_DB='love-record-contact-db-v1',PEOPLE_STORE='people',THREAD_DB='love-record-long-chat-v1',THREAD_STORE='threads';
 const APPEARANCE_DB='love-record-appearance-assets-v2',APPEARANCE_STORE='assets',KV_DB='love-record-kv-v1',KV_STORE='settings';
 const backgroundChoices={soft:['#f2e8f5','#e9dfee'],cream:['#f8f1e7','#eee4d7'],mist:['#e8eef7','#dfe7f1'],rose:['#f6e9ef','#eadce5'],plain:['#f7f3f9','#f7f3f9']};
 const labels={family:'家人',friend:'朋友',stranger:'陌生人'};
 let appState={name:'用户',selfPersonas:[],people:[],worlds:[],apiBase:'',apiKey:'',apiModel:'',temperature:.8};
 let metadata={},threads={},mailDB={version:1,boxes:{},preferences:{}};
 let activePersonaId='default',activeTab='inbox',activeFilter='all',activeMailId='',sourceDraft=new Set(),busy=false,toastTimer=0;
 const now=()=>Date.now();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const safeText=v=>String(v??'').replace(/\u0000/g,'').trim();
 const makeId=prefix=>prefix+'-'+now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
 function showStatus(message){const el=$('mailStatus');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300)}
 function closeApp(){try{window.parent.postMessage({type:'LR_CLOSE_EXTERNAL_APP'},location.origin)}catch(_){try{window.parent.LRCloseExternalApp?.()}catch(__){}}}
 function openIndexedDB(name,store){return new Promise((resolve,reject)=>{let req;try{req=indexedDB.open(name)}catch(e){reject(e);return}req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains(store)){db.close();reject(new Error('储存结构不存在：'+store));return}resolve(db)};req.onerror=()=>reject(req.error||new Error('无法打开本地数据库'))})}
 function idbGet(dbName,storeName,key){return openIndexedDB(dbName,storeName).then(db=>new Promise((resolve,reject)=>{const req=db.transaction(storeName,'readonly').objectStore(storeName).get(key);req.onsuccess=()=>{const value=req.result;db.close();resolve(value)};req.onerror=()=>{db.close();reject(req.error)}}))}
 function idbGetAll(dbName,storeName){return openIndexedDB(dbName,storeName).then(db=>new Promise((resolve,reject)=>{const req=db.transaction(storeName,'readonly').objectStore(storeName).getAll();req.onsuccess=()=>{const value=req.result||[];db.close();resolve(value)};req.onerror=()=>{db.close();reject(req.error)}}))}
 async function readMainState(){let saved={};try{saved=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}')||{}}catch(_){}if(!saved||typeof saved!=='object')saved={};if(!Array.isArray(saved.people)||!Array.isArray(saved.selfPersonas)){try{const recovered=await idbGet(KV_DB,KV_STORE,'love-record-full-state-v1');if(recovered&&typeof recovered==='object')saved={...recovered,...saved}}catch(_){}}
  try{const people=await idbGetAll(PEOPLE_DB,PEOPLE_STORE);const map=new Map((Array.isArray(saved.people)?saved.people:[]).map(p=>[String(p.id),p]));people.forEach(p=>{if(p?.id)map.set(String(p.id),p)});saved.people=[...map.values()]}catch(_){}
  appState={...appState,...saved,selfPersonas:Array.isArray(saved.selfPersonas)?saved.selfPersonas:[],people:Array.isArray(saved.people)?saved.people:[],worlds:Array.isArray(saved.worlds)?saved.worlds:[]};
  const compatibility=(()=>{try{return JSON.parse(localStorage.getItem(API_FALLBACK_KEY)||'{}')}catch(_){return {}}})();const active=(()=>{try{return JSON.parse(localStorage.getItem(API_ACTIVE_KEY)||'{}')}catch(_){return {}}})();
  appState.apiBase=safeText(appState.apiBase||active.apiBase||compatibility.apiBase).replace(/\/+$/,'');appState.apiKey=safeText(appState.apiKey||active.apiKey||compatibility.apiKey);appState.apiModel=safeText(appState.apiModel||active.apiModel||compatibility.apiModel);appState.temperature=Number.isFinite(Number(appState.temperature??active.temperature??compatibility.temperature))?Math.max(0,Math.min(2,Number(appState.temperature??active.temperature??compatibility.temperature))):.8;
 }
 async function readMetadata(){const all={};try{const rows=await idbGetAll(META_DB,META_STORE);rows.forEach(row=>{if(row?.id)all[String(row.id)]={...(row.data||{})}})}catch(_){}for(const key of ['love-record-chat-meta-v2','love-record-chat-meta-v1']){try{const legacy=JSON.parse(localStorage.getItem(key)||'{}');Object.entries(legacy||{}).forEach(([id,data])=>{all[id]={...(data||{}),...(all[id]||{})}})}catch(_){}}metadata=all}
 async function unpackThread(record){if(!record?.payload)return [];let bytes=new Uint8Array(record.payload);if(record.compressed){if(typeof DecompressionStream==='undefined')throw new Error('浏览器暂不支持读取压缩聊天记忆');const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));bytes=new Uint8Array(await new Response(stream).arrayBuffer())}return JSON.parse(new TextDecoder().decode(bytes))||[]}
 async function readThreads(){
  let fallback={};try{fallback=JSON.parse(localStorage.getItem(CHAT_THREADS_KEY)||'{}')||{}}catch(_){}
  try{
   const records=await idbGetAll(THREAD_DB,THREAD_STORE),fromDB={},chunks={};
   for(const row of records){
    if(row?.id==='all'){const all=await unpackThread(row);Object.entries(all||{}).forEach(([id,value])=>{if(Array.isArray(value))fromDB[id]=value});continue}
    if(!String(row?.id||'').startsWith('thread:'))continue;
    const arr=await unpackThread(row);(chunks[row.contactId]||(chunks[row.contactId]=[])).push({index:Number(row.index)||0,chunk:arr});
   }
   for(const id of Object.keys(chunks))fromDB[id]=chunks[id].sort((a,b)=>a.index-b.index).flatMap(x=>x.chunk);
   threads={...fallback,...fromDB};
  }catch(e){threads=fallback;console.warn('[LR Mail] chat thread read fallback',e)}
 }
 function readMailbox(){try{const x=JSON.parse(localStorage.getItem(MAIL_KEY)||'{}');if(x&&typeof x==='object')mailDB={version:1,boxes:x.boxes&&typeof x.boxes==='object'?x.boxes:{},preferences:x.preferences&&typeof x.preferences==='object'?x.preferences:{}}}catch(e){mailDB={version:1,boxes:{},preferences:{}}}}
 function saveMailbox(){try{localStorage.setItem(MAIL_KEY,JSON.stringify(mailDB));return true}catch(e){showStatus('邮箱储存空间不足，邮件暂时无法保存');return false}}
 function personaList(){return appState.selfPersonas.length?appState.selfPersonas:[{id:'default',name:appState.name||'用户',nickname:appState.name||'用户',role:'默认身份',persona:'',background:''}]}
 function persona(){return personaList().find(p=>String(p.id)===String(activePersonaId))||personaList()[0]}
 function personaKey(){return String(persona()?.id||'default')}
 function box(){const key=personaKey();if(!Array.isArray(mailDB.boxes[key]))mailDB.boxes[key]=[];return mailDB.boxes[key]}
 function selectedContactIds(){const pref=mailDB.preferences[personaKey()];if(Array.isArray(pref?.sourceIds))return new Set(pref.sourceIds.map(String));const matching=appState.people.filter(p=>String(metadata[String(p.id)]?.personaId||'')===personaKey()).map(p=>String(p.id));if(matching.length)return new Set(matching);if(appState.people.length===1)return new Set([String(appState.people[0].id)]);return new Set()}
 function usablePeople(){return appState.people.filter(p=>p&&p.id&&safeText(p.name))}
 function initials(name){const s=safeText(name);return s?Array.from(s)[0]:'信'}
 function emailDate(value,withDate=false){const d=new Date(Number(value)||now());try{return new Intl.DateTimeFormat('zh-CN',withDate?{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}:{hour:'2-digit',minute:'2-digit'}).format(d)}catch(_){return d.toLocaleString()}}
 function setAppearanceVars(){let appearance={};try{appearance=JSON.parse(localStorage.getItem('yanyan-love-appearance-v1')||'{}')||{}}catch(_){}const accent=/^#[0-9a-f]{6}$/i.test(appearance.accent||'')?appearance.accent:'#9b87a8';document.documentElement.style.setProperty('--mail-accent',accent);if(Number(appearance.fontSize)>=13&&Number(appearance.fontSize)<=20)document.documentElement.style.fontSize=Number(appearance.fontSize)+'px';document.body.classList.toggle('mail-dark',!!appearance.dark);if(appearance.font==='serif')document.documentElement.style.setProperty('--mail-font','Georgia,"Times New Roman",serif');else if(appearance.font==='clean')document.documentElement.style.setProperty('--mail-font','Inter,-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif');else if(appearance.font==='round')document.documentElement.style.setProperty('--mail-font','ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif');else if(appearance.font==='custom')loadCustomFont();const colors=backgroundChoices[appearance.bg]||backgroundChoices.soft;document.body.style.backgroundImage=appearance.dark?'linear-gradient(145deg,#29242f,#19161d)':`linear-gradient(145deg,${colors[0]},${colors[1]})`;loadHomepageWallpaper(appearance).catch(()=>{})}
 async function loadCustomFont(){try{const value=await idbGet(APPEARANCE_DB,APPEARANCE_STORE,'custom-font');if(value){const url=URL.createObjectURL(value);const face=new FontFace('LRMailCustom',`url(${url})`);await face.load();document.fonts.add(face);document.documentElement.style.setProperty('--mail-font','LRMailCustom,sans-serif')}}catch(_){}}
 async function loadHomepageWallpaper(appearance){let photo=null;try{photo=await idbGet(APPEARANCE_DB,APPEARANCE_STORE,'homepage-background')}catch(_){}if(!photo&&typeof appearance.bgData==='string')photo=appearance.bgData;if(typeof photo==='string'&&photo){const safePhoto=photo.replace(/["\\]/g,'');$('mailWallpaper').style.backgroundImage=`linear-gradient(rgba(247,243,249,.10),rgba(247,243,249,.10)),url("${safePhoto}")`;document.body.style.backgroundImage='none';$('mailTint').style.background=appearance.dark?'rgba(18,15,21,.48)':'rgba(248,247,250,.26)'}}
 function renderPersona(){const list=personaList(),current=persona();$('mailPersonaSelect').innerHTML=list.map(p=>`<option value="${esc(p.id)}" ${String(p.id)===String(activePersonaId)?'selected':''}>${esc(p.name||p.nickname||'未命名自设')}</option>`).join('');$('mailPersonaName').textContent=current?.name||current?.nickname||'默认身份';$('mailPersonaRole').textContent=current?.role||'切换自设，查看不同身份的来信';$('mailPersonaAvatar').textContent=initials(current?.nickname||current?.name||'我');$('mailSourceCount').textContent=selectedContactIds().size}
 function unreadCount(){return box().filter(m=>!m.deleted&&!m.read).length}
 function updateUnread(){ $('mailUnreadCount').textContent=String(unreadCount()); }
 function filteredInbox(){let items=box().filter(m=>!m.deleted);if(activeFilter==='unread')items=items.filter(m=>!m.read);else if(['family','friend','stranger'].includes(activeFilter))items=items.filter(m=>m.category===activeFilter);return items.sort((a,b)=>Number(b.createdAt)-Number(a.createdAt))}
 function sentRows(){return box().flatMap(mail=>(mail.replies||[]).map(reply=>({...reply,mailId:mail.id,mailSubject:mail.subject,mailSender:mail.senderName}))).sort((a,b)=>Number(b.createdAt)-Number(a.createdAt))}
 function emptyMarkup(isSent=false){return `<div class="mail-empty"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4.5" y="7" width="23" height="18" rx="3.5"/><path d="m6 9 10 8 10-8"/></svg><strong>${isSent?'还没有发送记录':'收件箱还是空的'}</strong><p>${isSent?'回复过的邮件会显示在这里。':'结合当前自设和 CHAR 的聊天记忆，生成几封属于这个身份的来信。'}</p>${isSent?'':`<button type="button" data-mail-empty-generate>生成新邮件</button>`}</div>`}
 function renderList(){const el=$('mailList');if(activeTab==='sent'){ $('mailFilters').hidden=true;const rows=sentRows();el.innerHTML=rows.length?rows.map(r=>`<button class="mail-row" type="button" data-mail-open="${esc(r.mailId)}"><span class="mail-avatar">我</span><span class="mail-row-main"><span class="mail-row-head"><strong class="mail-row-sender">发给 ${esc(r.mailSender||'来信人')}</strong><time class="mail-row-time">${emailDate(r.createdAt,true)}</time></span><span class="mail-row-subject"><span class="mail-tag">已回复</span><span>${esc(r.mailSubject||'无主题')}</span></span><p class="mail-row-preview">${esc(r.body||'')}</p></span></button>`).join(''):emptyMarkup(true);return}
  $('mailFilters').hidden=false;const rows=filteredInbox();el.innerHTML=rows.length?rows.map(m=>`<button class="mail-row ${m.read?'':'unread'}" type="button" data-mail-open="${esc(m.id)}"><span class="mail-avatar">${esc(initials(m.senderName))}</span><span class="mail-row-main"><span class="mail-row-head"><strong class="mail-row-sender">${esc(m.senderName||'未知寄件人')}</strong><time class="mail-row-time">${m.starred?'★　':''}${emailDate(m.createdAt,true)}</time></span><span class="mail-row-subject">${m.read?'':'<i class="mail-unread-dot"></i>'}<span class="mail-tag">${esc(labels[m.category]||'来信')}</span><span>${esc(m.subject||'无主题')}</span></span><p class="mail-row-preview">${esc(m.body||'')}</p></span></button>`).join(''):emptyMarkup(false);
 }
 function renderShell(){renderPersona();updateUnread();document.querySelectorAll('[data-mail-tab]').forEach(b=>b.classList.toggle('active',b.dataset.mailTab===activeTab));document.querySelectorAll('[data-mail-filter]').forEach(b=>b.classList.toggle('active',b.dataset.mailFilter===activeFilter));$('mailListView').classList.toggle('hidden',!!activeMailId);$('mailDetail').classList.toggle('active',!!activeMailId);renderList();if(activeMailId)renderDetail()}
 function currentMail(){return box().find(m=>String(m.id)===String(activeMailId))||null}
 function renderDetail(){const mail=currentMail();if(!mail){activeMailId='';renderShell();return}const replies=Array.isArray(mail.replies)?mail.replies:[];$('mailDetail').innerHTML=`<button class="mail-detail-back" type="button" data-mail-back>‹ 返回${activeTab==='sent'?'已发送':'收件箱'}</button><article class="mail-detail-card"><div class="mail-detail-meta"><span class="mail-avatar">${esc(initials(mail.senderName))}</span><div class="mail-detail-person"><strong>${esc(mail.senderName||'未知寄件人')}</strong><span>${esc(mail.senderRole||labels[mail.category]||'来信人')} · 发给 ${esc(persona()?.nickname||persona()?.name||'我')}</span></div><div class="mail-detail-actions"><button type="button" data-mail-star="${esc(mail.id)}" aria-label="${mail.starred?'取消星标':'加星标'}">${mail.starred?'★':'☆'}</button><button type="button" data-mail-delete="${esc(mail.id)}" aria-label="删除邮件">⌫</button></div></div><h2 class="mail-detail-title">${esc(mail.subject||'无主题')}</h2><div class="mail-detail-labels"><span class="mail-tag">${esc(labels[mail.category]||'来信')}</span><time class="mail-detail-date">${emailDate(mail.createdAt,true)}</time></div><div class="mail-detail-body">${esc(mail.body||'')}</div>${replies.length?`<div class="mail-replies"><div class="mail-kicker">REPLIES</div>${replies.map(r=>`<div class="mail-reply"><small>我 · 已保存到已发送　${emailDate(r.createdAt,true)}</small><p>${esc(r.body||'')}</p></div>`).join('')}</div>`:''}<form class="mail-reply-box" id="mailReplyForm"><label for="mailReplyText">回复这封邮件</label><textarea id="mailReplyText" maxlength="3000" placeholder="写下你的回复……"></textarea><div class="mail-reply-actions"><span class="mail-reply-note">回复只会保存在这个模拟邮箱中，不会发送到真实邮箱。</span><button class="mail-send-reply" type="submit">保存回复</button></div></form></article>`}
 function openMail(id){const item=box().find(m=>String(m.id)===String(id));if(!item)return;item.read=true;activeMailId=String(id);saveMailbox();renderShell();}
 function categoryFrom(value){return ['family','friend','stranger'].includes(String(value))?String(value):'friend'}
 function currentSourcePeople(){const ids=selectedContactIds();return usablePeople().filter(p=>ids.has(String(p.id)))}
 function buildMemoryContext(){
  const p=persona()||{},selected=currentSourcePeople();
  const personaContext={name:safeText(p.name||appState.name||'用户'),nickname:safeText(p.nickname),role:safeText(p.role),persona:safeText(p.persona||p.personality).slice(0,2600),background:safeText(p.background).slice(0,2200)};
  const sources=selected.map(person=>{
   const id=String(person.id),meta=metadata[id]||{},history=Array.isArray(threads[id])?threads[id]:[];
   const memory=[meta.longTermMemory,meta.longMemory,meta.memory,meta.memories,meta.summary,meta.notes,person.longTermMemory,person.longMemory,person.memory,person.memories,person.importantMemories,person.summary,person.notes].filter(x=>typeof x==='string'||typeof x==='number').map(safeText).filter(Boolean).join('\n').slice(0,2200);
   const textHistory=history.map(m=>{
    const kind=String(m?.kind||'text').toLowerCase();
    if(kind!=='text'&&kind!=='')return null;
    const text=safeText(m?.text||m?.content);
    if(!text||/^\[(?:图片|语音|表情包|视频|文件)/.test(text)||text==='已结束通话')return null;
    return {speaker:m?.role==='user'?'用户':safeText(person.name||'CHAR'),at:Number(m?.at||m?.timestamp)||0,text:text.slice(0,320)};
   }).filter(Boolean);
   // Give every selected character an independent, sufficiently large conversation window.
   const recent=textHistory.slice(-18);
   const relation=safeText(meta.relationship||meta.relation||meta.remark||person.relationship||person.relation).slice(0,320);
   return {id,name:safeText(person.name),role:safeText(person.role),relationshipNote:relation,personality:safeText(person.personality||person.persona).slice(0,800),background:safeText(person.background).slice(0,600),memory,recentChat:recent,textMessageCount:textHistory.length,chatMessageCount:history.length,hasUsableContext:!!(memory||recent.length)};
  });
  const recentMail=box().slice(-28).map(m=>({category:labels[m.category]||'来信',sender:safeText(m.senderName),subject:safeText(m.subject),preview:m.deleted?'':safeText(m.body).slice(0,100),deleted:!!m.deleted}));
  return {self:personaContext,characterMemories:sources,recentMail};
 }
 function sourceListMarkup(){const p=usablePeople(),selected=selectedContactIds();if(!p.length)return '<div class="mail-empty"><strong>还没有 CHAR 联系人</strong><p>添加联系人并进行聊天后，邮箱就可以参考这些角色记忆生成来信。</p></div>';return p.map(person=>{const meta=metadata[String(person.id)]||{},count=(threads[String(person.id)]||[]).length;return `<label class="mail-source-item"><input type="checkbox" data-mail-source="${esc(person.id)}" ${selected.has(String(person.id))?'checked':''}><span><strong>${esc(person.name||'未命名 CHAR')}</strong><small>${esc(person.role||'CHAR')} · ${count} 条聊天记录${meta.personaId?' · 已关联自设':''}</small></span></label>`}).join('')}
 function openSources(){sourceDraft=selectedContactIds();$('mailSourceList').innerHTML=sourceListMarkup();$('mailSourceOverlay').classList.add('open')}
 function closeSources(){ $('mailSourceOverlay').classList.remove('open') }
 function saveSources(){const next=new Set([...$('mailSourceList').querySelectorAll('[data-mail-source]:checked')].map(x=>String(x.dataset.mailSource)));mailDB.preferences[personaKey()]={...(mailDB.preferences[personaKey()]||{}),sourceIds:[...next]};if(saveMailbox()){closeSources();renderPersona();showStatus('记忆来源已保存')} }
 function extractAIText(payload){const content=payload?.choices?.[0]?.message?.content;if(typeof content==='string')return content.trim();if(Array.isArray(content))return content.map(x=>typeof x==='string'?x:(x?.text||'')).join('').trim();if(typeof payload?.choices?.[0]?.text==='string')return payload.choices[0].text.trim();return ''}
 function parseJSONList(raw){const clean=String(raw||'').replace(/```\s*(?:json)?/gi,'').replace(/```/g,'').trim();try{const parsed=JSON.parse(clean);if(Array.isArray(parsed))return parsed;if(Array.isArray(parsed?.emails))return parsed.emails}catch(_){}const start=clean.indexOf('['),end=clean.lastIndexOf(']');if(start>=0&&end>start){const parsed=JSON.parse(clean.slice(start,end+1));if(Array.isArray(parsed))return parsed}throw new Error('AI 返回的邮件格式无法识别，请再试一次')}
 function getApiConfig(){if(appState.apiBase&&appState.apiKey&&appState.apiModel)return {apiBase:appState.apiBase,apiKey:appState.apiKey,apiModel:appState.apiModel,temperature:appState.temperature};for(const key of [API_ACTIVE_KEY,API_FALLBACK_KEY]){try{const c=JSON.parse(localStorage.getItem(key)||'{}');if(c.apiBase&&c.apiKey&&c.apiModel)return {apiBase:String(c.apiBase).replace(/\/+$/,''),apiKey:String(c.apiKey),apiModel:String(c.apiModel),temperature:Number(c.temperature)||.8}}catch(_){}}return null}
 async function generateEmails(){
  if(busy)return;
  const config=getApiConfig();
  if(!config){showStatus('请先到主页「设置 → AI / API」连接模型');return}
  const memory=buildMemoryContext(),selectedCount=memory.characterMemories.length;
  const coveredSources=memory.characterMemories.filter(source=>source.hasUsableContext);
  if(!memory.self.persona&&!memory.self.role&&!memory.self.background&&appState.selfPersonas.length===0){showStatus('先在设置里创建一个自设，来信会更贴合它');return}
  // 每批随机生成 5–7 封，并固定让陌生来信占多数。
  const batchSize=5+Math.floor(Math.random()*3);
  const friendCount=batchSize===7?2:1;
  const strangerCount=batchSize-1-friendCount;
  const quotas={family:1,friend:friendCount,stranger:strangerCount};
  const categoryQueue=[];
  Object.entries(quotas).forEach(([category,count])=>{for(let i=0;i<count;i++)categoryQueue.push(category)});
  for(let i=categoryQueue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[categoryQueue[i],categoryQueue[j]]=[categoryQueue[j],categoryQueue[i]]}
  const prompt=`请为一个私人角色扮演世界生成恰好 ${batchSize} 封“发给用户”的新邮件。必须严格遵守分类数量：family（家人）1 封、friend（朋友）${friendCount} 封、stranger（陌生人）${strangerCount} 封。陌生人邮件必须占多数。邮件要像不同的人在不同情境下写来的真实邮件，而不是同一个模板换名字。

【收件人当前自设】\n${JSON.stringify(memory.self)}

【用户选中的 CHAR 资料、长期记忆与近期聊天原文】\n${JSON.stringify(memory.characterMemories)}

【本批必须逐一覆盖的 CHAR 清单】\n${JSON.stringify(coveredSources.map(source=>({id:source.id,name:source.name,textMessageCount:source.textMessageCount,recentChat:source.recentChat,memory:source.memory}))) }

【这个邮箱近期已经收到的邮件，仅用于避重复】\n${JSON.stringify(memory.recentMail)}

写作要求：
1. 最重要：认真阅读每一位 CHAR 自己的 recentChat 和 memory。不能只挑其中一位反复使用。上面的“必须逐一覆盖清单”中，每个 CHAR 都必须至少关联一封邮件；如果有两位 CHAR，就必须分别有邮件承接两个人各自不同的聊天话题，不能把其中一人的事情挪给另一人。被关联的邮件必须从对应 CHAR 的具体聊天、共同经历、用户提过的计划/作品/兴趣、CHAR 曾经问过或答应过的事自然延伸，不能只是邮件里顺带提到名字。不要只泛泛地说“想你了”“最近怎么样”，也不要伪造聊天原句或把推测说成已发生的事实。
2. 每封邮件必须返回 relatedCharId（对应 CHAR 清单中的原始 id）和 relatedChar（对应 CHAR 的准确姓名）；没有关联 CHAR 的邮件两项都返回空字符串。每位必须覆盖的 CHAR 至少出现一次，relatedCharId 不得重复指向错误角色。其余邮件可以是独立的生活来信。
3. 邮件可以来自 CHAR 本人，也可以来自用户小世界里的家人、朋友、同事、活动组织者、店家、兴趣社群或完全陌生的人。只有当资料或聊天关系足以支持时，才让 CHAR 本人直接寄信；不要把所有 CHAR 都硬塞成寄件人。陌生人邮件可以围绕不同 CHAR 的聊天内容透露的兴趣和事件，形成自然的新联系。
4. 陌生人邮件要多样化，至少覆盖不同类型：活动/展览/演出邀请、兴趣社群交流、工作或合作询问、作品反馈、课程/分享会邀约、失物或日常事务、资源推荐、普通咨询等。每封应有不同目的、背景和表达方式，不要连续写成四封“听说你喜欢音乐所以邀请你参加活动”。
5. 严禁重复以下套路：天气降温/下雨、寄东西、问吃饭、单纯想念、泛泛问候。除非 CHAR 聊天记录明确谈到，否则不要主动使用天气作为主题。避免每封都以“最近怎么样”“打扰了”“亲爱的”开头。
6. 每封信的寄件人姓名、身份、主题、语气和结构要有明显区别；不要重复近期邮件中的寄件人、主题或情节。主题要具体，不要只写“问候”“一封来信”。正文约 70–180 个汉字，写出必要背景和明确来意，但不要写成长篇小说。
7. 只使用资料明确支持的自设身份与事实。未知的家人姓名、住址、电话号码、疾病、债务、工作单位等一律不要编造；没有依据时使用自然但不具体的称呼。不得索取验证码、密码、银行卡信息，不得添加付款链接或制造诈骗情节。
8. 让邮件像现实生活里的收件箱：可以有温度、礼貌、偶尔简短直接，也可以有陌生人写来的正式邮件；不要所有邮件都过分煽情或使用小说旁白。
9. 只返回 JSON 数组，不要 Markdown、不要代码围栏。数组必须恰好 ${batchSize} 项。每项字段：category（只能是 family/friend/stranger）、senderName、senderRole、subject、body、relatedCharId、relatedChar。必须覆盖清单里每个 CHAR 至少一次。`;
  busy=true;$('mailGenerate').disabled=true;$('mailGenerate').textContent='正在生成…';const sourceNames=coveredSources.map(x=>x.name).filter(Boolean);$('mailGeneratingText').textContent=`正在参考 ${sourceNames.length?sourceNames.join('、'):selectedCount+' 位 CHAR'} 的独立聊天记忆，生成 ${batchSize} 封新邮件……`;$('mailGenerating').classList.add('show');
  try{
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),60000);let response;
   try{response=await fetch(config.apiBase+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+config.apiKey,'Accept':'application/json'},body:JSON.stringify({model:config.apiModel,temperature:Math.max(.65,Math.min(1.2,Number(config.temperature)||.9)),stream:false,messages:[{role:'system',content:'你是一位擅长现实生活细节、人物关系连续性和多样化邮件写作的私人邮箱编辑。必须读取用户提供的聊天原文与记忆，严格遵守分类配额和 JSON 输出要求。'}, {role:'user',content:prompt}] }),signal:controller.signal})}finally{clearTimeout(timeout)}
   const raw=await response.text();if(!response.ok)throw new Error('HTTP '+response.status+' · '+raw.slice(0,220));let payload;try{payload=JSON.parse(raw)}catch(_){throw new Error('API 返回格式无法读取')}
   const parsed=parseJSONList(extractAIText(payload)).filter(x=>x&&typeof x==='object');
   if(parsed.length<batchSize)throw new Error(`AI 只返回了 ${parsed.length} 封，未达到本批 ${batchSize} 封，请再生成一次`);
   // Reject a batch that silently ignores one of the selected, chat-enabled characters.
   const normalizeName=value=>safeText(value).toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
   const sourceForItem=item=>{
    const id=safeText(item?.relatedCharId),relation=normalizeName(item?.relatedChar),combined=normalizeName([item?.senderName,item?.subject,item?.body].join(' '));
    return coveredSources.find(source=>id&&id===String(source.id))||coveredSources.find(source=>relation&&normalizeName(source.name)===relation)||coveredSources.find(source=>normalizeName(source.name)&&combined.includes(normalizeName(source.name)))||null;
   };
   const missingSources=coveredSources.filter(source=>!parsed.some(item=>sourceForItem(item)?.id===source.id));
   if(missingSources.length)throw new Error(`本次生成遗漏了 CHAR：${missingSources.map(x=>x.name||x.id).join('、')}。为了避免只使用一位 CHAR 的记忆，本批邮件没有保存，请再点一次生成。`);
   const oldSubjects=new Set(box().map(m=>safeText(m.subject).toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu,'')));
   const used=new Set(),batchSubjects=new Set(),picked=[],batchId=makeId('batch'),remaining={...quotas};
   const subjectKey=item=>safeText(item?.subject||'一封来信').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
   const isFresh=item=>{const key=subjectKey(item);return key&&!oldSubjects.has(key)&&!batchSubjects.has(key)};
   const take=(predicate)=>parsed.findIndex((item,i)=>!used.has(i)&&isFresh(item)&&predicate(item));
   const categoriesWithRoom=()=>['stranger','friend','family'].find(category=>remaining[category]>0)||'';
   const reserve=(index,category,requiredSource=null)=>{
    if(index<0||!category||remaining[category]<=0)return false;
    used.add(index);remaining[category]--;batchSubjects.add(subjectKey(parsed[index]));
    picked.push({item:parsed[index],category,requiredSource});return true;
   };
   // Reserve one separate message for every selected character that has actual chat or memory.
   for(const source of coveredSources){
    const index=take(item=>sourceForItem(item)?.id===source.id);
    if(index<0)throw new Error(`AI 虽然返回了邮件，但没有为 ${source.name||'某位 CHAR'} 单独生成来信。为避免漏掉角色记忆，本批没有保存，请再生成一次。`);
    const itemCategory=['family','friend','stranger'].includes(String(parsed[index].category||'').toLowerCase())?String(parsed[index].category).toLowerCase():'';
    const category=itemCategory&&remaining[itemCategory]>0?itemCategory:categoriesWithRoom();
    if(!reserve(index,category,source))throw new Error(`本批邮件数量不足，无法覆盖 ${source.name||'某位 CHAR'}。请再生成一次。`);
   }
   // Fill the remaining category quotas with fresh, non-repeating messages.
   for(const category of ['family','friend','stranger']){
    while(remaining[category]>0){
     let index=take(item=>String(item.category||'').toLowerCase()===category);
     if(index<0)index=take(()=>true);
     if(index<0)index=parsed.findIndex((item,i)=>!used.has(i));
     if(index<0)break;
     reserve(index,category,null);
    }
   }
   // Shuffle the batch so messages from different sources/categories do not appear in blocks.
   for(let i=picked.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[picked[i],picked[j]]=[picked[j],picked[i]]}
   const result=[];
   for(const pickedItem of picked){
    const {item,category:desiredCategory,requiredSource}=pickedItem,subject=safeText(item.subject||'一封来信').slice(0,90),body=safeText(item.body||item.content).slice(0,1600);
    if(!body)continue;
    const senderName=safeText(item.senderName||item.sender||labels[desiredCategory]).slice(0,36),relatedSource=sourceForItem(item)||requiredSource;
    result.push({id:makeId('mail'),category:desiredCategory,senderName,senderRole:safeText(item.senderRole||labels[desiredCategory]).slice(0,48),subject,body,relatedChar:relatedSource?.name||safeText(item.relatedChar).slice(0,36),relatedCharId:relatedSource?.id||safeText(item.relatedCharId),sourceCharacterIds:relatedSource?[relatedSource.id]:[],sourceCharacterNames:relatedSource?[relatedSource.name]:[],generationBatch:batchId,createdAt:now(),read:false,starred:false,replies:[],deleted:false});
   }
   const missingChosen=coveredSources.filter(source=>!result.some(mail=>String(mail.relatedCharId)===String(source.id)));
   if(missingChosen.length)throw new Error(`最终邮件未包含这些 CHAR：${missingChosen.map(x=>x.name||x.id).join('、')}。本批没有保存，请再生成一次。`);
   if(result.length<5)throw new Error('本批邮件有重复主题或空内容，未能凑足 5 封，请再点一次生成');
   box().push(...result);if(!saveMailbox())return;activeTab='inbox';activeFilter='all';activeMailId='';renderShell();showStatus(`收到了 ${result.length} 封新邮件 · 已覆盖 ${new Set(result.map(m=>m.relatedCharId).filter(Boolean)).size} 位 CHAR · 陌生来信 ${result.filter(m=>m.category==='stranger').length} 封`);
  }catch(error){const message=error?.name==='AbortError'?'请求超时，请检查 API 或稍后重试':(error?.message||'生成失败');showStatus('生成失败：'+message);console.error('[LR Mail] generation failed',error)}
  finally{busy=false;$('mailGenerate').disabled=false;$('mailGenerate').textContent='生成新邮件';$('mailGenerating').classList.remove('show')}
 }
 function saveReply(text){const mail=currentMail();if(!mail)return;const body=safeText(text).slice(0,3000);if(!body){showStatus('先写点回复内容吧');return}mail.replies=Array.isArray(mail.replies)?mail.replies:[];mail.replies.push({id:makeId('reply'),body,createdAt:now()});if(!saveMailbox())return;$('mailReplyText').value='';renderDetail();showStatus('回复已保存到已发送')}
 function handleClick(event){const target=event.target.closest('button');if(!target)return;if(target.id==='mailClose'){closeApp();return}if(target.id==='mailGenerate'||target.hasAttribute('data-mail-empty-generate')){generateEmails();return}if(target.id==='mailSourcesOpen'){openSources();return}if(target.id==='mailSourcesClose'){closeSources();return}if(target.id==='mailSourcesSave'){saveSources();return}if(target.hasAttribute('data-mail-tab')){activeTab=target.dataset.mailTab;activeFilter='all';activeMailId='';renderShell();return}if(target.hasAttribute('data-mail-filter')){activeFilter=target.dataset.mailFilter;renderShell();return}if(target.hasAttribute('data-mail-open')){openMail(target.dataset.mailOpen);return}if(target.hasAttribute('data-mail-back')){activeMailId='';renderShell();return}if(target.hasAttribute('data-mail-star')){const m=box().find(x=>String(x.id)===String(target.dataset.mailStar));if(m){m.starred=!m.starred;saveMailbox();renderDetail()}return}if(target.hasAttribute('data-mail-delete')){const m=box().find(x=>String(x.id)===String(target.dataset.mailDelete));if(m){if(!confirm('删除这封邮件？'))return;m.deleted=true;saveMailbox();activeMailId='';renderShell();showStatus('邮件已删除')}return}}
 function bind(){document.addEventListener('click',handleClick);$('mailPersonaSelect').addEventListener('change',event=>{activePersonaId=String(event.target.value||'default');try{localStorage.setItem(ACTIVE_PERSONA_KEY,activePersonaId)}catch(_){}activeMailId='';activeFilter='all';activeTab='inbox';renderShell()});$('mailSourceOverlay').addEventListener('click',event=>{if(event.target.id==='mailSourceOverlay')closeSources()});$('mailDetail').addEventListener('submit',event=>{if(event.target.id!=='mailReplyForm')return;event.preventDefault();saveReply($('mailReplyText')?.value||'')});document.addEventListener('keydown',event=>{if(event.key==='Escape'){if($('mailSourceOverlay').classList.contains('open'))closeSources();else closeApp()}});window.addEventListener('message',event=>{if(event.origin!==location.origin)return;if(event.data?.type==='LR_APPEARANCE_SETTINGS_UPDATED')setAppearanceVars()});window.addEventListener('storage',event=>{if(event.key===MAIL_KEY){readMailbox();renderShell()}})}
 async function init(){setAppearanceVars();await readMainState();await Promise.all([readMetadata(),readThreads()]);readMailbox();try{activePersonaId=localStorage.getItem(ACTIVE_PERSONA_KEY)||'default'}catch(_){}if(!personaList().some(p=>String(p.id)===String(activePersonaId)))activePersonaId=String(personaList()[0]?.id||'default');bind();renderShell()}
 init().catch(error=>{console.error('[LR Mail] init failed',error);showStatus('邮箱初始化失败，请重新打开')});
})();
