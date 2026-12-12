/* LOVE RECORD MOMENTS V1 — isolated from chat rendering and storage */
(()=>{
'use strict';
if(window.__lrMomentsV1)return;window.__lrMomentsV1=true;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STORE_KEY='lr-moments-settings-v1', DB_NAME='lr-moments-db-v1', POSTS='posts', META='meta';
let dbp=null, posts=[], tab='feed', feedFilter='following', busy=false, intervalId=null, toastTimerId=null, pickedImage='', pickedCover='', pendingRef='', settingsSnapshot=null, viewerImageSrc='', viewerPostId='';
let profile={name:'用户',bio:'记录喜欢的事。',cover:'',avatar:'',imageApiBase:'',imageApiKey:'',imageModel:'',auto:false,autoHours:1,autoIntervalMinutes:60,autoNextAt:0,autoLastAt:0,autoPendingAt:0};
const now=()=>Date.now();
function momentsTimeZone(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'设备本地时区'}catch(_){return '设备本地时区'}}
function formatMomentTime(ts){const n=Number(ts);if(!Number.isFinite(n)||n<=0)return '时间未记录';return new Date(n).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})}
function momentsCurrentClock(){return `当前真实设备本地日期时间：${formatMomentTime(now())}；设备时区：${momentsTimeZone()}。`}
function dateLabel(ts){const d=new Date(ts||now());return `${d.getMonth()+1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`}
async function readSettings(){let saved={};try{const fromDB=await getExtra('profile');if(fromDB&&typeof fromDB==='object')saved={...fromDB}}catch{}try{const local=JSON.parse(localStorage.getItem(STORE_KEY)||'null');if(local&&typeof local==='object'){for(const [k,v] of Object.entries(local)){if(v===undefined||v===null)continue;if((k==='avatar'||k==='cover')&&!v)continue;saved[k]=v}}}catch{}profile={...profile,...saved};if(!Object.prototype.hasOwnProperty.call(saved,'autoIntervalMinutes')){const legacy=Number(saved.autoHours)||1;profile.autoIntervalMinutes=Math.max(10,Math.min(60,Math.round(legacy*60)))}if(!Number.isFinite(Number(profile.autoIntervalMinutes))||Number(profile.autoIntervalMinutes)<10)profile.autoIntervalMinutes=60;profile.autoIntervalMinutes=Math.max(10,Math.min(60,Math.round(Number(profile.autoIntervalMinutes)||60)));if(profile.auto&&!Number(profile.autoNextAt)&&!Number(profile.autoLastAt))profile.autoNextAt=now();if(!profile.name)profile.name='用户';return profile}
async function persistProfile(){try{const d=await openDB();await new Promise((resolve,reject)=>{const tx=d.transaction(META,'readwrite');tx.objectStore(META).put({key:'profile',value:JSON.parse(JSON.stringify(profile))});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});try{localStorage.setItem(STORE_KEY,JSON.stringify({...profile,avatar:'',cover:''}))}catch{}return true}catch(e){try{localStorage.setItem(STORE_KEY,JSON.stringify(profile));return true}catch(err){toast('设置保存失败：浏览器储存空间不足，请尝试更小的头像/封面图片。');return false}}}
function toast(s){const el=$('lrMomentsToast');if(el){el.textContent=String(s??'');el.classList.add('show');if(toastTimerId)clearTimeout(toastTimerId);toastTimerId=setTimeout(()=>el.classList.remove('show'),3600)}else if(typeof window.toast==='function')window.toast(String(s??''))}
function openDB(){if(dbp)return dbp;dbp=new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains(POSTS))d.createObjectStore(POSTS,{keyPath:'id'});if(!d.objectStoreNames.contains(META))d.createObjectStore(META,{keyPath:'key'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});return dbp}
async function getAll(){const d=await openDB();return new Promise((res,rej)=>{const r=d.transaction(POSTS,'readonly').objectStore(POSTS).getAll();r.onsuccess=()=>res((r.result||[]).sort((a,b)=>b.createdAt-a.createdAt));r.onerror=()=>rej(r.error)})}
async function putPost(p){const d=await openDB();return new Promise((res,rej)=>{const r=d.transaction(POSTS,'readwrite').objectStore(POSTS).put(p);r.onsuccess=()=>res(p);r.onerror=()=>rej(r.error)})}
async function delPost(id){const d=await openDB();return new Promise((res,rej)=>{const r=d.transaction(POSTS,'readwrite').objectStore(POSTS).delete(id);r.onsuccess=res;r.onerror=()=>rej(r.error)})}
async function getExtra(key){const d=await openDB();return new Promise(res=>{const r=d.transaction(META,'readonly').objectStore(META).get(key);r.onsuccess=()=>res(r.result?.value||null);r.onerror=()=>res(null)})}
function dataURL(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.onerror=rej;r.readAsDataURL(file)})}
function avatar(name){return `<span class="lrm-avatar">${esc((name||'友').slice(0,1))}</span>`}
function getPostAvatar(p){
 if(p?.authorType==='user')return profile.avatar||p.avatar||'';
 let src=p?.avatar||'';
 if(p?.authorId){try{const meta=typeof window.chatMeta==='function'?(window.chatMeta(String(p.authorId))||{}):{};src=meta.avatar||src}catch{}}
 if(!src){try{const people=window.__LOVE_RECORD_GET_PEOPLE?.()||[];const person=people.find(x=>String(x.id)===String(p?.authorId)||String(x.name||'')===String(p?.author||''));if(person){const meta=typeof window.chatMeta==='function'?(window.chatMeta(String(person.id))||{}):{};src=meta.avatar||person.avatar||person.avatarUrl||person.image||person.photo||''}}catch{}}
 return typeof src==='string'?src:'';
}
function postCard(p){
 const mine=p.authorType==='user';
 const postAvatar=getPostAvatar(p);
 const avatarMarkup=postAvatar?`<img class="lrm-avatar-img" src="${esc(postAvatar)}" alt="" data-avatar-fallback="${esc(p.author||'友')}">`:avatar(p.author);
 const img=p.image?`<img class="lrm-post-image" src="${esc(p.image)}" alt="查看朋友圈原图" loading="lazy" role="button" tabindex="0" data-act="view-image" data-id="${esc(p.id)}" aria-label="点开查看并保存图片">`:'';
 const allComments=Array.isArray(p.comments)?p.comments:[];
 const visibleLikeCount=Math.max(0,Number(p.likes)||0)+(Array.isArray(p.aiLikes)?p.aiLikes.length:0);
 const comments=allComments.slice(-8).map((c,visibleIndex)=>{const index=allComments.length-Math.min(8,allComments.length)+visibleIndex;const label=c.replyTo?`${c.author} 回复 ${c.replyTo}：`:`${c.author}：`;return `<p><b>${esc(label)}</b>${esc(c.text)} <button class="lrm-reply-comment" type="button" data-act="reply-comment" data-id="${esc(p.id)}" data-comment-index="${index}">回复</button></p>`}).join('');
 return `<article class="lrm-post" data-post="${esc(p.id)}"><header class="lrm-post-head">${avatarMarkup}<div class="lrm-post-author"><b>${esc(p.author)}</b>${p.featured?'<span class="lrm-featured">特别关注</span>':''}<small>${esc(dateLabel(p.createdAt))}${p.visibility==='private'?' · 仅自己可见':''}</small></div><button class="lrm-more" data-act="delete" data-id="${esc(p.id)}" aria-label="删除动态">更多</button></header>${p.text?`<div class="lrm-post-text">${esc(p.text).replace(/\n/g,'<br>')}</div>`:''}${img}<div class="lrm-post-actions"><button data-act="like" data-id="${esc(p.id)}" class="${p.liked?'on':''}">点赞 <span>${visibleLikeCount}</span></button><button data-act="comment" data-id="${esc(p.id)}">评论 <span>${allComments.length}</span></button><button data-act="share" data-id="${esc(p.id)}">收藏</button><button class="lrm-ai-comment" data-act="generate-comment" data-id="${esc(p.id)}">生成 3–4 条评论</button></div>${comments?`<div class="lrm-comments">${comments}</div>`:''}<form class="lrm-comment-form" data-comment-form="${esc(p.id)}"><input name="comment" maxlength="300" placeholder="说点什么……" aria-label="评论"><button type="submit">发送</button></form></article>`
}
function tabs(){return `<nav class="lrm-bottom-nav"><button data-tab="chat" class="${tab==='chat'?'active':''}">聊天</button><button data-tab="feed" class="${tab==='feed'?'active':''}">动态</button><button data-tab="me" class="${tab==='me'?'active':''}">我</button><button data-tab="settings" class="${tab==='settings'?'active':''}">我的设置</button></nav>`}
function header(title,sub='MOMENTS'){return `<header class="lrm-header"><button class="lrm-back" data-act="back">返回</button><div><small>${esc(sub)}</small><b>${esc(title)}</b></div><button class="lrm-camera" data-act="compose-open" aria-label="发布动态">发布</button></header>`}
function feedView(){const shown=posts.filter(p=>p.visibility!=='private'||p.authorType==='user');const list=feedFilter==='nearby'?shown.filter(p=>p.authorType==='user'):shown;return `${header('动态','MOMENTS / 朋友圈')}<main class="lrm-scroll"><section class="lrm-feed-tools"><button class="lrm-secondary" data-act="compose-open">发布动态</button><button class="lrm-primary" data-act="generate-ai">生成 AI 朋友圈</button><p id="lrmGenerateStatus" role="status" aria-live="polite"></p></section>${list.length?`<section class="lrm-feed">${list.map(postCard).join('')}</section>`:`<section class="lrm-empty"><b>还没有动态</b><p>发布自己的日常，或生成一条 AI 朋友圈。</p></section>`}</main>`}
function meView(){const mine=posts.filter(p=>p.authorType==='user');return `${header('我的动态','MY MOMENTS')}<main class="lrm-scroll lrm-me-scroll"><section class="lrm-profile-cover" style="${profile.cover?`background-image:linear-gradient(0deg,rgba(23,17,29,.48),rgba(23,17,29,.04)),url('${profile.cover}')`:''}"><div class="lrm-cover-name">${esc(profile.name||'用户')}</div>${profile.avatar?`<img class="lrm-profile-avatar" src="${profile.avatar}" alt="头像">`:`<span class="lrm-profile-avatar lrm-profile-avatar-letter">${esc((profile.name||'用').slice(0,1))}</span>`}</section><div class="lrm-profile-bio"><p>${esc(profile.bio||'')}</p></div><div class="lrm-me-publish"><h3>今天</h3><button data-act="compose-open">发表</button><button data-act="compose-open" data-private="true">私密发表</button></div><div class="lrm-timeline-title">我的动态 <small>按发布时间排列</small></div>${mine.length?`<section class="lrm-feed">${mine.map(postCard).join('')}</section>`:`<div class="lrm-empty lrm-me-empty"><b>还没有发布过动态</b><p>你发布的朋友圈会按时间保存在这里。</p><button data-act="compose-open">发布第一条动态</button></div>`}</main>`}
function settingsView(){return `${header('我的设置','MOMENTS SETTINGS')}<main class="lrm-scroll lrm-settings-scroll"><section class="lrm-settings-card"><h3>朋友圈资料</h3><label>朋友圈昵称</label><input id="lrmName" maxlength="30" value="${esc(profile.name)}"><label>个性签名</label><textarea id="lrmBio" rows="2" maxlength="180">${esc(profile.bio)}</textarea><div class="lrm-upload-row"><label class="lrm-file-label">更换头像<input id="lrmAvatarFile" type="file" accept="image/*"></label><label class="lrm-file-label">更换封面<input id="lrmCoverFile" type="file" accept="image/*"></label></div></section><section class="lrm-settings-card"><h3>添加生图 API</h3><p>发布动态时会自动匹配对应聊天角色已保存的生图提示词与参考图片，无需在这里手动指定角色。</p><label>反代地址</label><input id="lrmImageBase" value="${esc(profile.imageApiBase)}" placeholder="https://你的中转站/v1"><label>API 密钥</label><input id="lrmImageKey" type="password" value="${esc(profile.imageApiKey)}" placeholder="API Key"><label>图片模型</label><select id="lrmImageModel"><option value="${esc(profile.imageModel)}">${esc(profile.imageModel||'先读取模型列表')}</option></select><button class="lrm-secondary" data-act="load-image-models" style="margin-top:8px">读取模型列表</button><div class="lrm-settings-note">角色提示词和参考图来源于聊天设置中的对应角色，多个 AI 好友会分别匹配各自资料。</div><button class="lrm-secondary" data-act="test-image-api">测试生图 API</button><div id="lrmApiStatus" class="lrm-settings-note">${profile.imageApiBase&&profile.imageApiKey?'已填写 API 信息。':'尚未配置独立生图 API。'}</div></section><section class="lrm-settings-card"><h3>自动发布朋友圈（仅 AI）</h3><p>开启后，AI 会按设定间隔自动发布动态。若浏览器或网页完全关闭，重新进入 LOVE RECORD 后会立即补发已经到期的任务。关闭后不会自动发布，你仍可手动生成。</p><label class="lrm-switch-row"><span>自动发布</span><input id="lrmAuto" type="checkbox" ${profile.auto?'checked':''}></label><label>发布间隔</label><select id="lrmAutoInterval"><option value="10" ${Number(profile.autoIntervalMinutes)===10?'selected':''}>每 10 分钟</option><option value="15" ${Number(profile.autoIntervalMinutes)===15?'selected':''}>每 15 分钟</option><option value="20" ${Number(profile.autoIntervalMinutes)===20?'selected':''}>每 20 分钟</option><option value="30" ${Number(profile.autoIntervalMinutes)===30?'selected':''}>每 30 分钟</option><option value="45" ${Number(profile.autoIntervalMinutes)===45?'selected':''}>每 45 分钟</option><option value="60" ${Number(profile.autoIntervalMinutes)===60?'selected':''}>每 1 小时</option></select><div class="lrm-settings-note">到期会自动发布。若浏览器或网页完全关闭，重新进入 LOVE RECORD 后会立即补发逾期任务；关闭自动发布则不会补发。</div><button class="lrm-secondary" data-act="generate-ai">现在生成一条 AI 动态</button><div id="lrmGenerateStatus" class="lrm-settings-note" role="status" aria-live="polite"></div></section><div class="lrm-settings-actions"><button class="lrm-secondary" data-act="cancel-settings">取消</button><button class="lrm-primary" data-act="save-settings">保存</button></div></main>`}
function escapeHtml(value){return String(value||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderSelfPersonaOptions(){let personas=[];try{personas=window.LRGroupChatHost?.getSelfPersonas?.()||[]}catch{}const saved=(()=>{try{return localStorage.getItem('lrm-moment-self-persona-v1')||''}catch{return ''}})();const options=personas.map(p=>`<option value="${escapeHtml(String(p.id||''))}" ${String(p.id)===saved?'selected':''}>${escapeHtml(String(p.name||'未命名自设'))}</option>`).join('');return `<label for="lrmComposeSelfPersona">用于本次生图的自设</label><select id="lrmComposeSelfPersona"><option value="">不使用自设</option>${options}</select><div class="lrm-hint">选择自设后，会自动读取这份自设的生图提示词与参考图；下方提示词仅补充本次画面。</div>`}
function composeView(){return `${header('发布动态','NEW MOMENT')}<main class="lrm-scroll"><section class="lrm-compose"><label>这一刻</label><textarea id="lrmComposeText" rows="5" maxlength="3000" placeholder="记录一下此刻的心情……"></textarea><label>图片（可选）</label><input id="lrmComposeFile" type="file" accept="image/*"><div id="lrmComposePreview" class="lrm-compose-preview">${pickedImage?`<img src="${pickedImage}" alt="预览">`:''}</div>${renderSelfPersonaOptions()}<label>场景／画面提示词（可选）</label><textarea id="lrmComposePrompt" rows="3" placeholder="例如：我坐在阳光下的咖啡馆窗边，桌上有一杯拿铁……"></textarea><div class="lrm-hint">这里填写本次照片的场景；固定外貌和参考图会从所选自设读取。</div><label class="lrm-switch-row"><span>仅自己可见</span><input id="lrmPrivate" type="checkbox" ${pendingRef==='private'?'checked':''}></label><div class="lrm-compose-buttons"><button class="lrm-secondary" data-act="cancel-compose">取消</button><button class="lrm-secondary" data-act="generate-image">生成配图</button><button class="lrm-primary" data-act="publish-compose">发布动态</button></div><div id="lrmComposeStatus" class="lrm-settings-note"></div></section></main>`}
function render(){const root=$('lrMomentsRoot');if(!root)return;if(tab==='settings'&&!settingsSnapshot)settingsSnapshot=JSON.parse(JSON.stringify(profile));let content=tab==='feed'?feedView():tab==='me'?meView():tab==='settings'?settingsView():'';root.querySelector('.lrm-app-body').innerHTML=content;root.querySelector('.lrm-bottom-nav').innerHTML=tabs().replace(/^.*?<nav class="lrm-bottom-nav">/s,'').replace(/<\/nav>.*$/s,'');root.querySelectorAll('img').forEach(i=>i.addEventListener('error',()=>{if(i.classList.contains('lrm-avatar-img')||i.classList.contains('lrm-profile-avatar')){const name=i.dataset.avatarFallback||profile.name||'友';const fallback=document.createElement('span');fallback.className=i.classList.contains('lrm-profile-avatar')?'lrm-profile-avatar lrm-profile-avatar-letter':'lrm-avatar';fallback.textContent=String(name||'友').slice(0,1);i.replaceWith(fallback)}else{i.style.display='none'}},{once:true}));}
async function getPeople(){let people=[];try{people=window.__LOVE_RECORD_GET_PEOPLE?.()||[]}catch{}if(Array.isArray(people)&&people.length)return people;try{const s=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');if(Array.isArray(s.people)&&s.people.length)return s.people}catch{}try{const recovered=JSON.parse(localStorage.getItem('love-record-people-recovery-v1')||'[]');if(Array.isArray(recovered)&&recovered.length)return recovered}catch{}try{const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('love-record-contact-db-v1');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});const found=await new Promise(resolve=>{if(!db.objectStoreNames.contains('people'))return resolve([]);const req=db.transaction('people','readonly').objectStore('people').getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>resolve([])});db.close();if(found.length)return found}catch{}return []}
async function getSharedContactMemory(id){
 const key=String(id||'');if(!key)return '';
 try{if(window.__lrChatStorageReady)await window.__lrChatStorageReady;const m=typeof window.chatMeta==='function'?window.chatMeta(key):null;if(m&&typeof m.longTermMemory==='string')return m.longTermMemory.trim()}catch(e){console.warn('[LOVE RECORD Moments] shared memory cache read skipped',e)}
 try{const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('love-record-chat-meta-db-v1');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});if(!db.objectStoreNames.contains('contactMeta')){db.close();return ''}const row=await new Promise((resolve,reject)=>{const req=db.transaction('contactMeta','readonly').objectStore('contactMeta').get(key);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)});db.close();return String(row?.data?.longTermMemory||'').trim()}catch(e){console.warn('[LOVE RECORD Moments] shared memory IndexedDB read skipped',e);return ''}
}
function getAppSettings(){const sources=[];try{sources.push(JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}'))}catch{}try{sources.push(JSON.parse(localStorage.getItem('love-record-api-settings-v1')||'{}'))}catch{}try{sources.push(window.__LOVE_RECORD_GET_API_CONFIG?.()||{})}catch{}const out={};for(const src of sources){if(!src||typeof src!=='object')continue;for(const [k,v] of Object.entries(src)){if(v!==undefined&&v!==null&&String(v).trim()!=='')out[k]=v}}return out}
function setGenerationStatus(message){const el=$('lrmGenerateStatus');if(el)el.textContent=message}
async function getCharacterAssets(id){if(!id)return {prompt:'',reference:''};let prompt='',reference='';
 // Read the same canonical contact metadata value shown in the editor before consulting older mirrors.
 try{const canonical=typeof window.chatMeta==='function'?window.chatMeta(String(id))?.imagePrompt:null;if(typeof canonical==='string'&&canonical.trim())prompt=canonical}catch(e){console.warn('[LOVE RECORD Moments] contact metadata prompt read failed',e)}
 try{const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('love-record-extra-v1');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});if(db.objectStoreNames.contains('assets')){if(prompt===''){const saved=await new Promise(resolve=>{const req=db.transaction('assets','readonly').objectStore('assets').get('prompt:'+String(id));req.onsuccess=()=>resolve(req.result?.value??null);req.onerror=()=>resolve(null)});if(saved!==null)prompt=String(saved||'')}reference=await new Promise(resolve=>{const req=db.transaction('assets','readonly').objectStore('assets').get('ref:'+String(id));req.onsuccess=()=>resolve(req.result?.value||'');req.onerror=()=>resolve('')})}db.close()}catch(e){console.warn('[LOVE RECORD Moments] prompt IndexedDB read failed',e)}
 if(prompt===''){try{const local=localStorage.getItem('lr-chat-image-prompt-v1:'+String(id));if(local!==null)prompt=local}catch{}}return {prompt:String(prompt||''),reference:typeof reference==='string'?reference:''}}
async function hydratePostAvatars(){
 try{const people=await getPeople();let changed=false;for(const p of posts){if(p.authorType!=='ai')continue;let person=p.authorId?people.find(x=>String(x.id)===String(p.authorId)):null;if(!person)person=people.find(x=>String(x.name||'')===String(p.author||''));if(person&&!p.authorId){p.authorId=String(person.id);changed=true}let meta={};try{if(person&&typeof window.chatMeta==='function')meta=window.chatMeta(String(person.id))||{}}catch{}const src=meta.avatar||person?.avatar||person?.avatarUrl||person?.image||person?.photo||'';if(src&&p.avatar!==src){p.avatar=src;changed=true}}if(changed)await Promise.all(posts.filter(p=>p.authorType==='ai').map(p=>putPost(p)))}catch(e){console.warn('[LOVE RECORD Moments] avatar hydration skipped',e)}
}
async function open(){await readSettings();$('lrMomentsRoot').hidden=false;document.body.classList.add('lr-moments-open');document.body.style.overflow='hidden';tab='feed';feedFilter='following';getAll().then(async x=>{posts=x;await hydratePostAvatars();render()}).catch(e=>toast('动态读取失败：'+e.message));syncAuto();checkAutoPostDue(true).catch(error=>console.warn('[LOVE RECORD Moments] open catch-up failed',error));}
function close(){const root=$('lrMomentsRoot');if(root)root.hidden=true;document.body.classList.remove('lr-moments-open');document.body.style.overflow='';}
function openComposer(isPrivate=false){pickedImage='';pendingRef=isPrivate?'private':'';tab='compose';renderCompose();}
function renderCompose(){const root=$('lrMomentsRoot');root.querySelector('.lrm-app-body').innerHTML=composeView();root.querySelector('.lrm-bottom-nav').innerHTML=tabs().replace(/^.*?<nav class="lrm-bottom-nav">/s,'').replace(/<\/nav>.*$/s,'');}
async function publish(text,image,visibility='public',authorType='user',author=profile.name,authorId=''){const p={id:'moment-'+now()+'-'+Math.random().toString(36).slice(2,7),author,authorType,authorId:authorId?String(authorId):'',text:String(text||'').trim(),image:image||'',visibility,createdAt:now(),likes:0,liked:false,comments:[],avatar:authorType==='user'?(profile.avatar||''):''};await putPost(p);posts=await getAll();return p}
async function publishUser(){const text=$('lrmComposeText')?.value.trim()||'';const visibility=$('lrmPrivate')?.checked?'private':'public';if(!text&&!pickedImage){toast('写点内容或添加一张图片再发布吧');return}await publish(text,pickedImage,visibility,'user');pickedImage='';tab='me';posts=await getAll();render();toast('动态已发布')}
async function publishQuick(){const text=$('lrmQuickText')?.value.trim();if(!text){toast('先写一点内容吧');return}await publish(text,'','public','user');posts=await getAll();render();toast('发布成功')}
async function generateAI(options={}){
 if(busy){toast('正在生成 AI 朋友圈，请稍候');setGenerationStatus('正在生成中，请稍候……');return false}
 let completedCount=0;
 const app=getAppSettings();const base=String(app.apiBase||app.base||'').trim().replace(/\/+$/,'');const key=String(app.apiKey||app.key||'').trim();const model=String(app.apiModel||app.model||'').trim();
 if(!base||!key||!model){const msg='未读取到主页文字 API。请先在主页设置中确认 API 地址、密钥和模型均已保存。';toast(msg);setGenerationStatus(msg);return}
 busy=true;setGenerationStatus('正在读取联系人并生成朋友圈……');
 try{
  const people=await getPeople();
  if(!people.length)throw Error('没有读取到聊天联系人。请确认联系人已保存；若刚添加过联系人，请刷新主页后再试。');
  // 发动态与好友互动是两件事：没有共同好友关系时，联系人仍然可以独立发布动态。
  // 只有评论/回复等互动才会在 generateComment() 中检查双方是否互相选择。
  const shuffled=[...people].sort(()=>Math.random()-.5);
  const selected=shuffled.slice(0,Math.min(3,shuffled.length));
  const roster=people.map(p=>({id:String(p.id),name:p.name||'未命名角色',personality:p.personality||'',background:p.background||'',speech:p.speech||'',role:p.role||'',instructions:p.instructions||'',commonFriends:(p.commonFriends||[]).map(f=>{const id=typeof f==='string'?f:f.personId;const friend=people.find(q=>String(q.id)===String(id));return {name:friend?.name||'',relationship:typeof f==='string'?'':(f.relationship||'')}})}));
  const recent=posts.slice(0,12).map(p=>({author:p.author,publishedAt:formatMomentTime(p.createdAt),text:p.text}));
  let success=0;const errors=[];
  for(let i=0;i<selected.length;i++){
   const target=selected[i];setGenerationStatus(`正在生成第 ${i+1}/${selected.length} 条 AI 朋友圈：${target.name||'AI 好友'}……`);
   const sharedMemory=await getSharedContactMemory(target.id);
   const prompt=`${momentsCurrentClock()}请为 LOVE RECORD 的私人朋友圈生成一条自然真实的 AI 角色动态。时间规则：上面的日期、时间和时区是唯一的当前时间依据，不得擅自改成其他小时（例如不得把晚上 22 点说成 21 点半）。最近动态里的 publishedAt 是该条动态真实发布时间；动态正文中“今天/昨天/明天”等相对日期必须以该条动态的发布时间为基准理解，不能把旧动态事件说成今天刚发生。不得把动态发布时间等同于正文事件发生时间；若正文未明确事件日期，不要猜。当前发帖角色必须是以下角色，作者昵称必须严格使用该角色的准确昵称：${JSON.stringify({id:String(target.id),name:target.name||'未命名角色',personality:target.personality||'',background:target.background||'',speech:target.speech||'',role:target.role||'',instructions:target.instructions||''})}。该角色与用户在聊天中共同维护的长期记忆（来自聊天与拾忆的同一份资料，必须遵守，不要覆盖或编造其中事实）：${sharedMemory||'暂无已保存的长期记忆'}。其他 AI 联系人资料供理解社交关系：${JSON.stringify(roster)}。重要规则：无论是否有共同好友关系，本角色都可以独立发布自己的动态；但只有当双方的 commonFriends 互相包含对方时，才可以暗示与该联系人见面、对话、评论或发生互动。没有互相设置关系的联系人必须各自生活、各发各的，不要编造他们之间的互动。不要提及自己是 AI，不要像系统说明，不要编造用户的行为或替用户发言。像真实朋友圈一样简洁，有具体生活细节，避免过度抒情、广告语、互动式结尾。最近的动态（请避免重复）：${JSON.stringify(recent)}。可以只发文字；如果确实适合配图，imagePrompt 可以填写简短生图提示词，否则留空。只返回 JSON：{"author":"${String(target.name||'未命名角色').replace(/"/g,'\\"')}","text":"动态正文","imagePrompt":"可选配图提示词，无需配图时留空"}`;
   try{
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),60000);let r,raw;
    try{r=await fetch(base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key,'Accept':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:'你是自然的朋友圈内容生成器，只输出合法 JSON。允许只生成文字动态，不要强制配图。'},{role:'user',content:prompt}],temperature:Number(app.temperature??0.8),stream:false}),signal:controller.signal});raw=await r.text()}finally{clearTimeout(timer)}
    if(!r.ok)throw Error('主页文字 API 返回 HTTP '+r.status+'：'+raw.slice(0,200));
    let j;try{j=JSON.parse(raw)}catch{throw Error('API 返回的不是有效 JSON：'+raw.slice(0,160))}
    let txt=j.choices?.[0]?.message?.content;if(Array.isArray(txt))txt=txt.map(x=>x.text||'').join('\n');txt=String(txt||j.output_text||'').trim();if(!txt)throw Error('API 请求成功，但没有返回模型文本。');
    let obj={};try{obj=JSON.parse(txt.replace(/^```(?:json)?\s*/i,'').replace(/```$/,'').trim())}catch{const match=txt.match(/\{[\s\S]*\}/);if(match){try{obj=JSON.parse(match[0])}catch{}}if(!obj.text)obj={text:txt}}
    const body=String(obj.text||obj.content||'').trim();if(!body)throw Error('模型没有生成动态正文。');
    let image='';if(profile.imageApiBase&&profile.imageApiKey&&obj.imagePrompt){try{image=await generateImage(String(obj.imagePrompt),target.id)}catch(e){console.warn('moment image generation skipped',e)}}
    const created=await publish(body,image,'public','ai',String(target.name||obj.author||'AI 朋友'),String(target.id));
    try{const meta=typeof window.chatMeta==='function'?(window.chatMeta(String(target.id))||{}):{};created.avatar=meta.avatar||target.avatar||target.avatarUrl||target.image||target.photo||'';await putPost(created)}catch(e){console.warn('moment AI avatar update skipped',e)}
    recent.unshift({author:created.author,publishedAt:formatMomentTime(created.createdAt),text:created.text});success++;
   }catch(e){console.error('[LOVE RECORD Moments] single AI post failed',target?.name,e);errors.push(`${target.name||'AI 好友'}：${e?.message||String(e)}`)}
  }
  completedCount=success;
  posts=await getAll();tab='feed';render();
  if(success){const msg=`已生成 ${success} 条 AI 朋友圈${errors.length?`，另有 ${errors.length} 条失败`:''}。`;toast(msg);setGenerationStatus(msg)}
  else{const msg='生成失败：'+(errors[0]||'没有成功生成动态');toast(msg);setGenerationStatus(msg)}
  if(errors.length)console.warn('[LOVE RECORD Moments] some AI posts failed',errors);
 }catch(e){const msg=e?.name==='AbortError'?'请求超时（60 秒），请检查主页 API 或中转站是否可用。':'生成失败：'+(e?.message||String(e));console.error('[LOVE RECORD Moments] generate AI failed',e);toast(msg);setGenerationStatus(msg)}finally{busy=false}
 return completedCount>0;
}
function areMutualCommonFriends(a,b){if(!a||!b||String(a.id)===String(b.id))return false;const has=(x,id)=>(Array.isArray(x?.commonFriends)?x.commonFriends:[]).some(v=>String(typeof v==='string'?v:(v?.personId||v?.id||''))===String(id));return has(a,b.id)&&has(b,a.id)}
function contactByPostAuthor(people,post){return post?.authorId?people.find(p=>String(p.id)===String(post.authorId))||null:people.find(p=>String(p.name||'')===String(post?.author||''))||null}

const manualMomentLocks=new Set();
async function publishCharacterMomentNow({contactId,context=''}={}){
 await readSettings();
 const id=String(contactId||'').trim();
 if(!id)throw Error('没有指定要发布朋友圈的角色');
 if(manualMomentLocks.has(id))throw Error('这位角色正在发布朋友圈，请稍候');
 manualMomentLocks.add(id);
 try{
  const people=await getPeople();
  const target=people.find(person=>String(person.id)===id);
  if(!target)throw Error('找不到这位聊天角色');
  const app=getAppSettings();
  const base=String(app.apiBase||app.base||'').trim().replace(/\/+$/,'');
  const key=String(app.apiKey||app.key||'').trim();
  const model=String(app.apiModel||app.model||'').trim();
  if(!base||!key||!model)throw Error('未读取到主页文字 API，请先检查主页 API 设置');
  posts=await getAll();
  const roster=people.map(person=>({
   id:String(person.id),name:person.name||'未命名角色',role:person.role||'',
   personality:person.personality||'',background:person.background||'',speech:person.speech||'',
   commonFriends:(person.commonFriends||[]).map(friend=>{
    const friendId=typeof friend==='string'?friend:(friend?.personId||friend?.id||'');
    const found=people.find(item=>String(item.id)===String(friendId));
    return {name:found?.name||'',relationship:typeof friend==='string'?'':(friend?.relationship||'')};
   })
  }));
  const memory=await getSharedContactMemory(id);
  const recent=posts.slice(0,12).map(post=>({author:post.author,publishedAt:formatMomentTime(post.createdAt),text:post.text}));
  const prompt=`${momentsCurrentClock()}用户刚刚在与你的聊天中明确要求你立即发布一条朋友圈。用户的原话/场景线索：${String(context||'请按你自己的日常发布一条朋友圈。').slice(0,600)}。请立即写一条符合你本人身份、当前生活和真实语气的公开朋友圈动态，不要推迟，不要写成给用户的私聊回复。作者必须严格使用你的准确昵称「${target.name||'未命名角色'}」，角色资料：${JSON.stringify({name:target.name||'',role:target.role||'',personality:target.personality||'',background:target.background||'',speech:target.speech||'',instructions:target.instructions||''})}。与你共同维护的长期记忆：${memory||'暂无'}。其他联系人资料：${JSON.stringify(roster)}。共同好友规则：你可以独立发动态；只有双方 commonFriends 互相包含时，才允许在动态中写到与其他 AI 联系人的见面、对话或互动；不能编造不符合共同好友关系的互动。最近朋友圈（请避免重复）：${JSON.stringify(recent)}。可以只发文字；确实适合配图时 imagePrompt 填写简短提示词，否则留空。只输出 JSON：{"author":"${String(target.name||'未命名角色').replace(/"/g,'\\"')}","text":"朋友圈正文","imagePrompt":"可选配图提示词"}`;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
  let response,raw;
  try{
   response=await fetch(base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key,'Accept':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:'你是一个真实的人物，用户明确要求你马上发朋友圈。请写一条真实自然的公开动态，只输出合法 JSON。'}, {role:'user',content:prompt}],temperature:Number(app.temperature??0.8),stream:false}),signal:controller.signal});
   raw=await response.text();
  }finally{clearTimeout(timer)}
  if(!response.ok)throw Error('主页文字 API 返回 HTTP '+response.status+'：'+raw.slice(0,200));
  let data;try{data=JSON.parse(raw)}catch(_){throw Error('API 返回的不是有效 JSON：'+raw.slice(0,160))}
  let content=data.choices?.[0]?.message?.content;
  if(Array.isArray(content))content=content.map(item=>item?.text||'').join('');
  content=String(content||data.output_text||'').trim();
  let obj={};
  try{obj=JSON.parse(content.replace(/^```(?:json)?\s*/i,'').replace(/```$/,'').trim())}catch(_){
   const match=content.match(/\{[\s\S]*\}/);
   if(match){try{obj=JSON.parse(match[0])}catch(_2){}}
   if(!obj.text)obj={text:content};
  }
  const body=String(obj.text||obj.content||'').trim();
  if(!body)throw Error('角色没有生成朋友圈正文');
  let image='';
  if(profile.imageApiBase&&profile.imageApiKey&&obj.imagePrompt){
   try{image=await generateImage(String(obj.imagePrompt),id)}catch(error){console.warn('[LOVE RECORD Moments] immediate post image skipped',error)}
  }
  const created=await publish(body,image,'public','ai',String(target.name||obj.author||'AI 好友'),id);
  try{
   const meta=typeof window.chatMeta==='function'?(window.chatMeta(id)||{}):{};
   created.avatar=meta.avatar||target.avatar||target.avatarUrl||target.image||target.photo||'';
   await putPost(created);
  }catch(error){console.warn('[LOVE RECORD Moments] immediate post avatar skipped',error)}
  posts=await getAll();
  try{window.dispatchEvent(new CustomEvent('lr-moments-post-published',{detail:{postId:created.id,contactId:id,author:created.author}}))}catch(_){}
  if(!$('lrMomentsRoot')?.hidden&&$('lrMomentsRoot')){tab='feed';render()}
  return created;
 }finally{manualMomentLocks.delete(id)}
}
window.LRMomentsPublishForCharacter=publishCharacterMomentNow;
window.LRMomentsHasPublishIntent=function(text,targetName=''){
 const value=String(text||'').trim();
 if(!value||/(?:什么时候|何时|以前|之前|昨天|刚才|已经|发过|发了朋友圈|发朋友圈了|发动态了|发了动态|发布了朋友圈|发布了动态|正在发|不要|别发|不用发|不需要发|没必要发|以后再)/i.test(value))return false;
 const hasMoments=/(?:朋友圈|动态|moments)/i.test(value);
 const hasAction=/(?:发(?:个|一条|一下)?朋友圈|发(?:个|一条|一下)?动态|发布(?:一条)?(?:朋友圈|动态)|更新(?:一条)?(?:朋友圈|动态)|post\s+(?:a\s+)?moment)/i.test(value);
 const name=String(targetName||'').trim();
 const directlyNamed=!!name&&value.toLocaleLowerCase().includes(name.toLocaleLowerCase());
 const directCommand=/(?:你(?:去|也|现在|马上|立刻)?\s*(?:发|发布|更新)|帮我|给我|让(?:你|他|她)|叫(?:你|他|她)|请你|麻烦你|能不能帮我|可以帮我)/i.test(value);
 const imperative=/(?:发(?:个|一条|一下)?(?:朋友圈|动态)(?:吧|啊|呀|哦|呢)?|发布(?:一条)?(?:朋友圈|动态)|更新(?:一条)?(?:朋友圈|动态))/i.test(value);
 return hasMoments&&hasAction&&(directlyNamed||directCommand||imperative);
};
async function generateComment(postId,button){
 const post=posts.find(item=>String(item.id)===String(postId));
 if(!post){toast('找不到这条动态，请刷新后重试');return}
 const app=getAppSettings();
 const base=String(app.apiBase||app.base||'').trim().replace(/\/+$/,'');
 const key=String(app.apiKey||app.key||'').trim();
 const model=String(app.apiModel||app.model||'').trim();
 if(!base||!key||!model){toast('未读取到主页文字 API，请先在主页设置并保存 API 地址、密钥和模型。');return}
 if(button){button.disabled=true;button.textContent='生成中…'}
 toast('正在生成 3–4 条朋友圈评论…');
 try{
  const people=await getPeople();
  if(!people.length)throw Error('没有读取到聊天联系人');
  const all=Array.isArray(post.comments)?post.comments:[];
  const last=all[all.length-1];
  const authorPerson=post.authorType==='ai'?contactByPostAuthor(people,post):null;
  const userNames=new Set([String(profile?.name||'用户'),'用户','我'].filter(Boolean));
  const lastIsUser=!!last&&userNames.has(String(last.author||''));
  const shuffle=list=>[...list].sort(()=>Math.random()-.5);
  const mutualPeers=authorPerson
   ?shuffle(people.filter(person=>String(person.id)!==String(authorPerson.id)&&areMutualCommonFriends(authorPerson,person)))
   :[];
  if(authorPerson&&!mutualPeers.length&&!lastIsUser){
   toast('这条动态暂时没有互相添加的共同好友，不能生成 AI 之间的评论或点赞。你仍然可以自己评论，动态主人可以回复你的评论。');
   return;
  }
  const count=authorPerson&&!mutualPeers.length?1:(3+Math.floor(Math.random()*2));
  let speakers=[];
  if(authorPerson){
   const owner=authorPerson;
   if(!mutualPeers.length){
    // The author may reply to the user's own comment; no other AI is allowed into the thread.
    speakers=Array.from({length:count},()=>owner);
   }else if(lastIsUser){
    speakers=[owner,mutualPeers[0],owner,mutualPeers[1]||mutualPeers[0]].slice(0,count);
   }else{
    const first=mutualPeers[0];
    speakers=[first,owner,mutualPeers[1]||first,owner].slice(0,count);
   }
  }else{
   const candidates=shuffle(people);
   if(!candidates.length)throw Error('没有可用的 AI 好友');
   speakers=Array.from({length:count},(_,index)=>candidates[index%candidates.length]);
  }
  const personaBlocks=[];
  for(let index=0;index<speakers.length;index++){
   const person=speakers[index];
   const memory=await getSharedContactMemory(person.id);
   personaBlocks.push({
    id:String(person.id),name:person.name||'AI 好友',
    personality:person.personality||'',background:person.background||'',
    speech:person.speech||'',role:person.role||'',instructions:person.instructions||'',
    memory:memory||'暂无共享长期记忆',
    isPostAuthor:!!authorPerson&&String(person.id)===String(authorPerson.id),
    replyTo:authorPerson&&index?speakers[index-1].name||'上一位好友':''
   });
  }
  const authorMemory=authorPerson?await getSharedContactMemory(authorPerson.id):'';
  const prompt=`${momentsCurrentClock()}请为下面的朋友圈一次生成 ${count} 条评论，必须准确返回 ${count} 条。${authorPerson?'这些评论参与者是该 AI 动态作者本人及其互相添加的共同好友，可以自然接续彼此评论。':'这是用户自己的动态，每位 AI 好友都应独立回应动态作者，不要让不同 AI 角色互相回复、互相对话或暗示彼此熟识。'}动态作者：${post.author}（${authorPerson?'AI角色':'用户'}）；动态发布时间：${formatMomentTime(post.createdAt)}；动态正文：${post.text}。作者共享长期记忆：${authorMemory||'暂无'}。评论参与者（顺序已经安排好，必须严格按顺序使用，不能增加名单外的人）：${JSON.stringify(personaBlocks)}。评论区已有内容：${JSON.stringify(all.map(comment=>({author:comment.author,replyTo:comment.replyTo||'',text:comment.text,createdAt:formatMomentTime(comment.createdAt)})))}。规则：每条评论都要符合该参与者的人设、语气和记忆；后一条自然接续上一条评论，可以是动态作者回复共同好友，也可以是另一位共同好友的新评论；避免重复和机械排队；不得编造未获共同好友许可的人物互动；不要提到 AI 或系统；每条简洁自然。只返回 JSON：{"comments":["第一条评论","第二条评论","第三条评论"${count===4?', "第四条评论"':''}]}`;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
  let response,raw;
  try{
   response=await fetch(base+'/chat/completions',{
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+key,'Accept':'application/json'},
    body:JSON.stringify({model,messages:[{role:'system',content:'你是朋友圈评论区生成器。按给定人物顺序一次生成 3–4 条自然评论，只输出合法 JSON，不得添加其他人物。'},{role:'user',content:prompt}],temperature:Number(app.temperature??0.8),stream:false}),
    signal:controller.signal
   });
   raw=await response.text();
  }finally{clearTimeout(timer)}
  if(!response.ok)throw Error('主页 API 返回 HTTP '+response.status+'：'+raw.slice(0,220));
  let data;try{data=JSON.parse(raw)}catch(_){throw Error('API 返回格式不是有效 JSON：'+raw.slice(0,160))}
  let content=data.choices?.[0]?.message?.content;
  if(Array.isArray(content))content=content.map(part=>part?.text||'').join('');
  content=String(content||data.output_text||'').trim();
  let parsed=null;
  try{parsed=JSON.parse(content.replace(/^```(?:json)?\s*/i,'').replace(/```$/,'').trim())}catch(_){
   const match=content.match(/\{[\s\S]*\}/);
   if(match){try{parsed=JSON.parse(match[0])}catch(_2){}}
  }
  const texts=Array.isArray(parsed?.comments)?parsed.comments.map(value=>String(value||'').trim()).filter(Boolean):[];
  if(texts.length<count)throw Error('模型没有按要求返回 '+count+' 条评论，本次没有写入不完整评论');
  const finalTexts=texts.slice(0,count);
  post.comments=Array.isArray(post.comments)?post.comments:[];
  let previousAuthor=post.comments.length?String(post.comments[post.comments.length-1].author||''):'';
  speakers.slice(0,finalTexts.length).forEach((person,index)=>{
   const author=String(person.name||'AI 好友');
   post.comments.push({
    author,authorId:String(person.id),authorType:'ai',
    text:finalTexts[index],
    replyTo:authorPerson?(previousAuthor||''):'',
    createdAt:now()
   });
   previousAuthor=author;
  });

  const likeCandidates=authorPerson?mutualPeers:shuffle(people);
  const existingLikes=Array.isArray(post.aiLikes)?post.aiLikes:[];
  const seen=new Set(existingLikes.map(item=>String(item.contactId||item.id||'')));
  for(const person of shuffle(likeCandidates).slice(0,Math.min(3,likeCandidates.length))){
   const personId=String(person.id);
   if(!seen.has(personId)){
    existingLikes.push({contactId:personId,name:String(person.name||'AI 好友'),createdAt:now()});
    seen.add(personId);
   }
  }
  post.aiLikes=existingLikes;
  await putPost(post);
  posts=await getAll();
  render();
  toast(`已生成并发布 ${finalTexts.length} 条评论${likeCandidates.length?'，共同好友也来点赞了':''}`);
 }catch(error){
  const message=error?.name==='AbortError'?'生成评论超时，请检查主页 API 或中转站。':'生成评论失败：'+(error?.message||String(error));
  console.error('[LOVE RECORD Moments] generate comments failed',error);
  toast(message);
 }finally{
  if(button&&button.isConnected){button.disabled=false;button.textContent='生成评论'}
 }
}
async function generateImage(extraPrompt='',characterId=''){const base=String(profile.imageApiBase||'').replace(/\/+$/,'');if(!base||!profile.imageApiKey)throw Error('请先配置生图 API');const resolvedId=characterId===null?'':(characterId||window.activeChatContactId||'');const assets=await getCharacterAssets(resolvedId);const userPrompt=extraPrompt||$('lrmComposePrompt')?.value.trim()||'自然生活感的朋友圈照片，真实摄影风格';const prompt=[assets.prompt,userPrompt].filter(Boolean).join('\n\n');const url=base+(assets.reference?'/images/edits':'/images/generations');let response;if(assets.reference){const blob=await (await fetch(assets.reference)).blob();const form=new FormData();form.append('model',profile.imageModel||'');form.append('prompt',prompt);form.append('image',new File([blob],'reference.png',{type:blob.type||'image/png'}));response=await fetch(url,{method:'POST',headers:{'Authorization':'Bearer '+profile.imageApiKey},body:form})}else{response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+profile.imageApiKey},body:JSON.stringify({model:profile.imageModel||undefined,prompt,n:1,size:'1024x1024'})})}const raw=await response.text();if(!response.ok)throw Error('HTTP '+response.status+' '+raw.slice(0,200));const data=JSON.parse(raw).data?.[0];if(data?.b64_json)return 'data:image/png;base64,'+data.b64_json;if(data?.url)return data.url;throw Error('API 返回中没有图片 data[0].url 或 b64_json')}
window.LRMomentsGenerateCallImage=async function({characterId,characterIds,characterNames,prompt}={}){
 await readSettings();
 const ids=[...new Set((Array.isArray(characterIds)?characterIds:[characterId]).map(x=>String(x||'').trim()).filter(Boolean))];
 if(!ids.length)throw Error('没有指定需要出镜的联系人');
 if(ids.length>16)throw Error('一次共同出镜最多选择 16 位角色');
 if(!profile.imageApiBase||!profile.imageApiKey)throw Error('请先在朋友圈「我的设置」中配置生图 API 地址和密钥');
 const names=Array.isArray(characterNames)?characterNames.map(x=>String(x||'角色')):[];
 const entries=await Promise.all(ids.map(async(id,index)=>({id,name:names[index]||('角色'+(index+1)),assets:await getCharacterAssets(id)})));
 const references=entries.filter(x=>x.assets.reference);
 const characterBrief=entries.map((entry,index)=>{const refIndex=references.indexOf(entry);return `【共同出镜角色 ${index+1}：${entry.name}】${refIndex>=0?`（对应第 ${refIndex+1} 张参考图）`:''}\n必须保持该角色本人的外貌身份。该角色专属生图提示词：\n${entry.assets.prompt||'没有单独外貌提示词，请遵循该角色对应的参考图。'}`}).join('\n\n');
 const finalPrompt=[String(prompt||'真实摄影风格的自然生活场景，不要文字。'),characterBrief,'身份一致性要求：每位角色分别对应自己的参考图，不得将不同角色的五官、发型、服装特征混合；多人需要同时出现在同一张照片、同一真实空间中，人物数量准确，不能拼贴、分屏或重复人物。'].filter(Boolean).join('\n\n');
 const base=String(profile.imageApiBase||'').replace(/\/+$/,'');
 let response;
 if(references.length){
  const form=new FormData();
  if(profile.imageModel)form.append('model',profile.imageModel);
  form.append('prompt',finalPrompt);
  for(let i=0;i<references.length;i++){
   const ref=references[i].assets.reference;
   const refResponse=await fetch(ref);
   if(!refResponse.ok)throw Error(`无法读取「${references[i].name}」的生图参考图（HTTP ${refResponse.status}）`);
   const blob=await refResponse.blob();
   if(!blob.size)throw Error(`「${references[i].name}」的生图参考图为空`);
   const mime=blob.type||'image/png';
   const ext=mime.includes('webp')?'webp':mime.includes('jpeg')?'jpg':mime.includes('png')?'png':'png';
   const file=new File([blob],`character-${i+1}-${entries.indexOf(references[i])+1}.${ext}`,{type:mime});
   form.append(references.length>1?'image[]':'image',file);
  }
  response=await fetch(base+'/images/edits',{method:'POST',headers:{'Authorization':'Bearer '+profile.imageApiKey},body:form});
 }else{
  response=await fetch(base+'/images/generations',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+profile.imageApiKey},body:JSON.stringify({model:profile.imageModel||undefined,prompt:finalPrompt,n:1,size:'1024x1536'})});
 }
 const raw=await response.text();
 if(!response.ok)throw Error('HTTP '+response.status+' '+raw.slice(0,260));
 let json;try{json=JSON.parse(raw)}catch{throw Error('生图 API 返回格式不是有效 JSON：'+raw.slice(0,180))}
 const data=json.data?.[0];
 const image=data?.b64_json?'data:image/png;base64,'+data.b64_json:(data?.url||'');
 if(!image)throw Error('API 返回中没有图片 data[0].url 或 data[0].b64_json');
 return {image,hasReference:references.length>0,referenceCount:references.length,characterIds:ids,characterNames:entries.map(x=>x.name),promptUsed:finalPrompt};
};
window.LRMomentsTestCharacterPrompt=async function(characterId){const id=String(characterId||'');if(!id)throw Error('没有选择要测试的聊天角色');if(!profile.imageApiBase||!profile.imageApiKey)throw Error('请先在朋友圈「我的设置」中配置并保存生图 API 地址和密钥');const assets=await getCharacterAssets(id);if(!String(assets.prompt||'').trim())throw Error('没有读取到该角色的生图提示词，请先填写并保存聊天设置');const image=await generateImage('请生成此角色的外貌测试图：单人半身肖像，清晰展示发型、五官和整体气质，真实人像摄影风格，纯净背景，不要文字。',id);return {image,hasReference:!!assets.reference,promptUsed:assets.prompt}};
async function saveSettings(){
 const wasAuto=!!profile.auto,oldInterval=Math.max(10,Math.min(60,Number(profile.autoIntervalMinutes)||60));
 profile.name=$('lrmName')?.value.trim()||'用户';profile.bio=$('lrmBio')?.value.trim()||'';
 profile.imageApiBase=$('lrmImageBase')?.value.trim()||'';profile.imageApiKey=$('lrmImageKey')?.value.trim()||'';profile.imageModel=$('lrmImageModel')?.value.trim()||'';
 profile.auto=!!$('lrmAuto')?.checked;
 profile.autoIntervalMinutes=Math.max(10,Math.min(60,Math.round(Number($('lrmAutoInterval')?.value)||oldInterval)));
 profile.autoHours=profile.autoIntervalMinutes/60;
 if(!profile.auto){profile.autoNextAt=0;profile.autoPendingAt=0;}
 else if(!wasAuto||oldInterval!==profile.autoIntervalMinutes||!Number(profile.autoNextAt)){
  profile.autoPendingAt=0;profile.autoNextAt=now()+profile.autoIntervalMinutes*60000;
 }
 if(pickedCover)profile.cover=pickedCover;if(pendingRef==='avatar'&&pickedImage)profile.avatar=pickedImage;
 if(!(await persistProfile()))return;
 settingsSnapshot=JSON.parse(JSON.stringify(profile));pickedCover='';pendingRef='';syncAuto();render();toast('保存成功')
}
let autoRunning=false;
const AUTO_LOCK_KEY='lr-moments-auto-publish-lock-v1';
function autoIntervalMs(){return Math.max(10,Math.min(60,Number(profile.autoIntervalMinutes)||60))*60000}
async function checkAutoPostDue(forceCatchUp=false){
 if(!profile.auto||autoRunning||busy)return false;
 const stamp=now(),interval=autoIntervalMs();
 if(forceCatchUp&&Number(profile.autoPendingAt)){profile.autoNextAt=stamp;await persistProfile();}
 if(!Number(profile.autoNextAt)){
  profile.autoNextAt=Number(profile.autoLastAt)>0?Number(profile.autoLastAt)+interval:stamp+interval;
  await persistProfile();return false;
 }
 if(stamp<Number(profile.autoNextAt))return false;
 let token='moments-'+stamp+'-'+Math.random().toString(36).slice(2);
 try{
  const existing=JSON.parse(localStorage.getItem(AUTO_LOCK_KEY)||'null');
  if(existing&&Number(existing.expiresAt)>stamp)return false;
  localStorage.setItem(AUTO_LOCK_KEY,JSON.stringify({token,expiresAt:stamp+180000}));
 }catch(_){}
 autoRunning=true;
 try{
  // Persist a pending marker before calling the model. If the page is closed mid-request,
  // the next page load will immediately resume the overdue publication.
  if(!Number(profile.autoPendingAt))profile.autoPendingAt=Number(profile.autoNextAt)||stamp;
  profile.autoNextAt=stamp+60000;
  await persistProfile();
  const ok=await generateAI({automatic:true});
  if(!profile.auto){
   profile.autoNextAt=0;profile.autoPendingAt=0;
  }else if(ok){
   profile.autoLastAt=now();profile.autoPendingAt=0;profile.autoNextAt=now()+autoIntervalMs();
  }else{
   // Keep the pending marker. Retry shortly while the app is open or on next re-entry.
   profile.autoNextAt=now()+60000;
  }
  await persistProfile();
  return !!ok;
 }catch(error){
  console.error('[LOVE RECORD Moments] overdue auto post failed',error);
  profile.autoNextAt=now()+60000;
  await persistProfile().catch(()=>{});
  return false;
 }finally{
  autoRunning=false;
  try{const lock=JSON.parse(localStorage.getItem(AUTO_LOCK_KEY)||'null');if(lock?.token===token)localStorage.removeItem(AUTO_LOCK_KEY)}catch(_){}
 }
}
function syncAuto(){
 if(intervalId)clearInterval(intervalId);intervalId=null;
 if(!profile.auto){profile.autoNextAt=0;profile.autoPendingAt=0;return}
 // The timer runs even while the document is hidden. When the browser is fully closed,
 // the persisted due timestamp is checked immediately after the next load.
 intervalId=setInterval(()=>checkAutoPostDue().catch(error=>console.warn('[LOVE RECORD Moments] auto scheduler error',error)),15000);
 checkAutoPostDue().catch(error=>console.warn('[LOVE RECORD Moments] initial auto scheduler error',error));
}

async function loadImageModels(){const base=String($('lrmImageBase')?.value||profile.imageApiBase||'').trim().replace(/\/+$/,'');const key=String($('lrmImageKey')?.value||profile.imageApiKey||'').trim();const status=$('lrmApiStatus');if(!base||!key){if(status)status.textContent='请先填写生图 API 地址和密钥。';return}if(status)status.textContent='正在读取模型列表…';try{const r=await fetch(base+'/models',{headers:{'Authorization':'Bearer '+key,'Accept':'application/json'}});const raw=await r.text();if(!r.ok)throw Error('HTTP '+r.status+' '+raw.slice(0,180));const j=JSON.parse(raw);const models=(j.data||j.models||[]).map(x=>typeof x==='string'?x:x.id||x.name).filter(Boolean);const select=$('lrmImageModel');if(!select)return;select.innerHTML='';if(!models.length)throw Error('接口未返回可选模型');models.forEach(m=>{const o=document.createElement('option');o.value=m;o.textContent=m;select.appendChild(o)});if(profile.imageModel&&models.includes(profile.imageModel))select.value=profile.imageModel;else select.value=models[0];if(status)status.textContent='读取到 '+models.length+' 个模型，请选择后保存。'}catch(e){if(status)status.textContent='读取失败：'+e.message+'。也可以确认该中转站是否支持 /models。'}}
async function testImageAPI(){const status=$('lrmApiStatus');const base=String($('lrmImageBase')?.value??profile.imageApiBase??'').trim().replace(/\/+$/,'');const key=String($('lrmImageKey')?.value??profile.imageApiKey??'').trim();const model=String($('lrmImageModel')?.value??profile.imageModel??'').trim();if(!base||!key){const msg='请先填写生图 API 反代地址和 API 密钥，然后点击保存或直接测试。';if(status)status.textContent=msg;toast(msg);return}profile.imageApiBase=base;profile.imageApiKey=key;profile.imageModel=model;if(!(await persistProfile()))return;if(status)status.textContent='正在测试生图 API…';toast('正在测试生图 API，请稍候');try{await generateImage('简洁的马卡龙色渐变背景测试图，不含文字与人物',null);if(status)status.textContent='连接成功，已收到图片返回。';toast('生图 API 测试成功')}catch(e){if(status)status.textContent='测试失败：'+(e?.message||String(e));toast('生图 API 测试失败：'+(e?.message||String(e)))}}
function openMomentImageViewer(postId,src){
 const value=String(src||'').trim();if(!value)return;
 viewerImageSrc=value;viewerPostId=String(postId||'');
 const viewer=$('lrmImageViewer'),image=$('lrmImageViewerImg'),title=$('lrmImageViewerTitle');
 if(!viewer||!image)return;
 image.src=value;image.alt='朋友圈原图';
 if(title)title.textContent='朋友圈图片';
 viewer.hidden=false;viewer.setAttribute('aria-hidden','false');
 document.body.classList.add('lr-moments-image-open');
}
function closeMomentImageViewer(){
 const viewer=$('lrmImageViewer'),image=$('lrmImageViewerImg');
 if(viewer){viewer.hidden=true;viewer.setAttribute('aria-hidden','true')}
 if(image)image.removeAttribute('src');
 viewerImageSrc='';viewerPostId='';
 document.body.classList.remove('lr-moments-image-open');
}
function momentImageFilename(blob){
 const type=String(blob?.type||'').toLowerCase();
 const ext=type.includes('png')?'png':type.includes('webp')?'webp':type.includes('gif')?'gif':type.includes('avif')?'avif':'jpg';
 const safe=String(viewerPostId||Date.now()).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60)||String(Date.now());
 return `LOVE-RECORD-Moment-${safe}.${ext}`;
}
async function saveCurrentMomentImage(){
 const src=viewerImageSrc;if(!src){toast('没有可保存的图片');return}
 const button=$('lrmSaveMomentImage');if(button){button.disabled=true;button.textContent='正在准备…'}
 try{
  // Fetch to Blob first so the browser can download the actual image rather than a webpage.
  const response=await fetch(src,{mode:'cors',credentials:'omit',cache:'force-cache'});
  if(!response.ok)throw new Error('图片服务器返回 HTTP '+response.status);
  const blob=await response.blob();
  if(!blob.type||!/^image\//i.test(blob.type))throw new Error('源地址没有返回图片文件');
  const filename=momentImageFilename(blob);
  const file=new File([blob],filename,{type:blob.type});
  // iOS Safari has no consistent download folder behavior; use its native save/share sheet when supported.
  const isIOS=/iPad|iPhone|iPod/i.test(navigator.userAgent)&&!window.MSStream;
  if(isIOS&&navigator.share&&navigator.canShare){
   try{if(navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'保存朋友圈图片'});toast('已打开系统保存菜单');return}}
   catch(shareError){if(shareError?.name==='AbortError')return;console.warn('[LOVE RECORD Moments] native image save sheet unavailable',shareError)}
  }
  const objectUrl=URL.createObjectURL(blob),anchor=document.createElement('a');
  anchor.href=objectUrl;anchor.download=filename;anchor.rel='noopener';anchor.style.display='none';
  document.body.appendChild(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(objectUrl),60000);
  toast('已开始下载图片，请在浏览器下载记录中查看');
 }catch(error){
  console.warn('[LOVE RECORD Moments] direct image download unavailable',error);
  toast('图片服务器不允许直接下载。请点「打开原图」，再长按图片选择保存。');
 }finally{if(button){button.disabled=false;button.textContent='↓ 保存到手机'}}
}
function openOriginalMomentImage(){
 const src=viewerImageSrc;if(!src)return;
 const anchor=document.createElement('a');anchor.href=src;anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.style.display='none';
 document.body.appendChild(anchor);anchor.click();anchor.remove();
 toast('原图已打开，长按图片即可保存到手机');
}
function clickAction(e){
 const b=e.target?.closest?.('[data-act],[data-tab],[data-filter]');if(!b)return;if(b.dataset.tab){const next=b.dataset.tab;if(next==='chat'){close();return}tab=next;render();return}if(b.dataset.filter){feedFilter=b.dataset.filter;render();return}const act=b.dataset.act,id=b.dataset.id;if(act==='view-image'){const post=posts.find(x=>String(x.id)===String(id));openMomentImageViewer(id,b.currentSrc||b.src||post?.image);return}else if(act==='close-image-viewer'){closeMomentImageViewer();return}else if(act==='download-moment-image'){saveCurrentMomentImage();return}else if(act==='open-original-moment-image'){openOriginalMomentImage();return}else if(act==='back'){if(tab==='compose'){tab='feed';render()}else close()}else if(act==='compose-open'){openComposer(b.dataset.private==='true')}else if(act==='cancel-compose'){tab='feed';pickedImage='';render()}else if(act==='publish-compose'){publishUser().catch(e=>toast('发布失败：'+e.message))}else if(act==='publish-quick'){publishQuick().catch(e=>toast('发布失败：'+e.message))}else if(act==='generate-ai'){if(busy){toast('正在生成中，请稍候');return}const oldText=b.textContent;b.disabled=true;b.textContent='正在生成…';toast('正在生成 AI 朋友圈，请稍候');generateAI().finally(()=>{if(b.isConnected){b.disabled=false;b.textContent=oldText}})}else if(act==='cancel-settings'){if(settingsSnapshot)profile=JSON.parse(JSON.stringify(settingsSnapshot));pickedCover='';pendingRef='';settingsSnapshot=null;render();toast('已取消修改')}else if(act==='generate-image'){(async()=>{const status=$('lrmComposeStatus');if(status)status.textContent='正在读取自设资料并生成配图…';try{const selfId=String($('lrmComposeSelfPersona')?.value||'');try{localStorage.setItem('lrm-moment-self-persona-v1',selfId)}catch{}const assetId=selfId?'self:'+selfId:null;pickedImage=await generateImage('',assetId);const prev=$('lrmComposePreview');if(prev)prev.innerHTML=`<img src="${pickedImage}" alt="预览">`;if(status)status.textContent='配图已生成，可以发布动态。'}catch(err){if(status)status.textContent='生成失败：'+err.message}})()}else if(act==='save-settings'){saveSettings()}else if(act==='test-image-api'){testImageAPI()}else if(act==='load-image-models'){loadImageModels()}else if(act==='delete'){if(confirm('删除这条动态？'))delPost(id).then(async()=>{posts=await getAll();render()})}else if(act==='like'){const p=posts.find(x=>x.id===id);if(p){p.liked=!p.liked;p.likes=Math.max(0,(Number(p.likes)||0)+(p.liked?1:-1));putPost(p).then(async()=>{posts=await getAll();render()})}}else if(act==='generate-comment'){generateComment(id,b).catch(e=>toast('生成评论失败：'+e.message))}else if(act==='reply-comment'){const p=posts.find(x=>String(x.id)===String(id));const c=p?.comments?.[Number(b.dataset.commentIndex)];const form=document.querySelector(`[data-comment-form="${CSS.escape(id)}"]`);const input=form?.querySelector('input[name="comment"]');if(input&&c){input.value='';input.placeholder=`回复 ${c.author}……`;input.dataset.replyTo=String(c.author||'');input.focus()}}else if(act==='comment'){const form=document.querySelector(`[data-comment-form="${CSS.escape(id)}"]`);form?.querySelector('input')?.focus()}else if(act==='share'){toast('收藏功能稍后可以继续添加')}}
function submitForm(e){const form=e.target.closest('[data-comment-form]');if(!form)return;e.preventDefault();const input=form.querySelector('input[name="comment"]'),text=input?.value.trim();if(!text)return;const p=posts.find(x=>x.id===form.dataset.commentForm);if(!p)return;p.comments=Array.isArray(p.comments)?p.comments:[];const replyTo=input?.dataset.replyTo||'';p.comments.push({author:profile.name||'用户',text,replyTo,createdAt:now()});putPost(p).then(async()=>{posts=await getAll();render();toast(replyTo?'回复已发送':'评论已发送')})}
function inputChange(e){if(e.target.id==='lrmComposeSelfPersona'){try{localStorage.setItem('lrm-moment-self-persona-v1',String(e.target.value||''))}catch{}}if(e.target.id==='lrmComposeFile'){const f=e.target.files?.[0];if(f)dataURL(f).then(x=>{pickedImage=x;const p=$('lrmComposePreview');if(p)p.innerHTML=`<img src="${x}" alt="预览">`})}if(e.target.id==='lrmAvatarFile'){const f=e.target.files?.[0];if(f)dataURL(f).then(x=>{profile.avatar=x;pendingRef='avatar';toast('头像已选择，点击保存设置后生效')})}if(e.target.id==='lrmCoverFile'){const f=e.target.files?.[0];if(f)dataURL(f).then(x=>{pickedCover=x;toast('封面已选择，点击保存设置后生效')})}}
function createRoot(){if($('lrMomentsRoot'))return;const root=document.createElement('div');root.id='lrMomentsRoot';root.hidden=true;root.innerHTML=`<div class="lrm-app"><div class="lrm-app-body"></div><nav class="lrm-bottom-nav"></nav></div><div id="lrMomentsToast" role="status"></div><section id="lrmImageViewer" class="lrm-image-viewer" hidden aria-hidden="true" role="dialog" aria-modal="true" aria-label="朋友圈图片预览"><header class="lrm-image-viewer-head"><button type="button" data-act="close-image-viewer" aria-label="关闭图片预览">×</button><span id="lrmImageViewerTitle">朋友圈图片</span><i></i></header><div class="lrm-image-viewer-stage"><img id="lrmImageViewerImg" alt="朋友圈原图"></div><footer class="lrm-image-viewer-actions"><button id="lrmSaveMomentImage" type="button" class="lrm-primary" data-act="download-moment-image">↓ 保存到手机</button><button type="button" class="lrm-secondary" data-act="open-original-moment-image">打开原图</button></footer><p class="lrm-image-viewer-hint">保存失败时，可打开原图并长按图片保存。</p></section>`;document.body.appendChild(root);const nav=document.createElement('nav');nav.id='lrChatMomentsNav';nav.className='lrm-chat-nav';nav.innerHTML='<button data-chat-nav="chat" class="active">聊天</button><button data-chat-nav="feed">动态</button><button data-chat-nav="me">我</button><button data-chat-nav="settings">我的设置</button>';const chat=$('chat');if(chat)chat.appendChild(nav);nav.addEventListener('click',e=>{const b=e.target.closest('[data-chat-nav]');if(!b)return;const next=b.dataset.chatNav;if(next==='chat'){nav.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));close();return}tab=next;open();tab=next;render();nav.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b))});root.addEventListener('click',clickAction);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('lrmImageViewer')&&!$('lrmImageViewer').hidden)closeMomentImageViewer()});root.addEventListener('submit',submitForm);root.addEventListener('change',inputChange);root.addEventListener('click',e=>{if(e.target.id==='lrMomentsRoot')close()});}
function watchChat(){
 const chat=$('chat');if(!chat)return;
 const update=()=>{
  const active=chat.classList.contains('active');
  const privateConv=$('chatConversation');
  const groupConv=$('lrGroupConversation');
  const groupSettings=$('lrGroupSettingsPage');
  const inPrivateConversation=!!(privateConv&&!privateConv.hidden);
  const inGroupConversation=chat.classList.contains('is-group-conversation')||!!(groupConv&&!groupConv.hidden);
  const inGroupSettings=chat.classList.contains('is-group-settings')||!!(groupSettings&&!groupSettings.hidden);
  const inConversation=inPrivateConversation||inGroupConversation||inGroupSettings;
  const showNav=active&&!inConversation;
  const nav=$('lrChatMomentsNav');
  const dock=document.querySelector('.nav');
  if(nav){nav.style.display=showNav?'grid':'none';nav.setAttribute('aria-hidden',showNav?'false':'true');nav.style.pointerEvents=showNav?'auto':'none'}
  if(dock)dock.style.display=showNav?'none':'';
  if(!active&&$('lrMomentsRoot')&&!$('lrMomentsRoot').hidden)close();
 };
 const observer=new MutationObserver(update);
 observer.observe(chat,{attributes:true,attributeFilter:['class'],childList:true,subtree:true});
 for(const id of ['chatConversation','lrGroupConversation','lrGroupSettingsPage']){const node=$(id);if(node)observer.observe(node,{attributes:true,attributeFilter:['hidden','class']})}
 update();
}
function installStyle(){const style=document.createElement('style');style.textContent=`
#lrChatMomentsNav{display:none;position:fixed;z-index:10010;left:16px;right:16px;bottom:calc(14px + env(safe-area-inset-bottom));height:72px;padding:7px 8px;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;border:1px solid rgba(255,255,255,.82);border-radius:28px;background:rgba(248,241,251,.82);box-shadow:0 10px 34px rgba(86,61,103,.13);backdrop-filter:blur(24px) saturate(155%);-webkit-backdrop-filter:blur(24px) saturate(155%)}
#lrChatMomentsNav button,.lrm-bottom-nav button{border:0;background:transparent;color:#8c7b94;border-radius:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:13px system-ui,sans-serif;min-width:0}#lrChatMomentsNav button span,.lrm-bottom-nav button span{font-size:22px;line-height:1}#lrChatMomentsNav button.active,.lrm-bottom-nav button.active{background:rgba(255,255,255,.82);color:#8e6ca0}
#lrMomentsRoot[hidden]{display:none!important}#lrMomentsRoot{position:fixed;inset:0;z-index:10000;background:#f7f3f8;color:#4e4355;font-family:system-ui,-apple-system,'Noto Sans SC',sans-serif;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}#lrMomentsRoot .lrm-app{height:100%;display:flex;flex-direction:column;min-height:0;background:radial-gradient(ellipse at 10% 0%,rgba(217,190,231,.28),transparent 40%),#f7f3f8}#lrMomentsRoot .lrm-app-body{flex:1;min-height:0;display:flex;flex-direction:column}#lrMomentsRoot .lrm-header{height:66px;flex:none;display:flex;align-items:center;gap:14px;padding:0 18px;border-bottom:1px solid rgba(180,157,192,.17);background:rgba(250,247,251,.72);backdrop-filter:blur(20px)}#lrMomentsRoot .lrm-header>div{display:flex;flex-direction:column;gap:1px;flex:1}#lrMomentsRoot .lrm-header small{font:10px Georgia,serif;letter-spacing:3px;color:#a18fa8}#lrMomentsRoot .lrm-header b{font-size:18px;font-weight:500}#lrMomentsRoot .lrm-back,#lrMomentsRoot .lrm-camera{border:0;background:transparent;color:#8d7898;font-size:30px;width:34px;height:42px}#lrMomentsRoot .lrm-camera{font-size:27px}#lrMomentsRoot .lrm-scroll{flex:1;min-height:0;overflow:auto;padding:0 15px 110px;overscroll-behavior:contain}#lrMomentsRoot .lrm-feed-tabs{display:none;gap:27px;border-bottom:1px solid #e9e1eb;padding:13px 5px 10px;margin-bottom:8px}#lrMomentsRoot .lrm-feed-tabs button{border:0;background:transparent;color:#a092a6;font-size:14px;padding:0 2px 7px;position:relative}#lrMomentsRoot .lrm-feed-tabs button.active{color:#6f597b;font-weight:600}#lrMomentsRoot .lrm-feed-tabs button.active:after{content:'';height:3px;border-radius:4px;background:#b68ec5;position:absolute;bottom:0;left:0;right:0}#lrMomentsRoot .lrm-feed-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0 14px;padding:12px;border:1px solid rgba(255,255,255,.9);border-radius:18px;background:rgba(255,255,255,.62)}#lrMomentsRoot .lrm-feed-tools p{flex-basis:100%;margin:0;color:#8f7c98;font-size:12px;line-height:1.5}#lrMomentsRoot .lrm-feed{display:grid;gap:9px}#lrMomentsRoot .lrm-post{background:rgba(255,255,255,.9);border:1px solid rgba(231,222,234,.9);border-radius:25px;padding:16px 15px 12px;box-shadow:0 4px 14px rgba(79,58,91,.035)}#lrMomentsRoot .lrm-post-head{display:flex;align-items:center;gap:10px;min-width:0}#lrMomentsRoot .lrm-avatar,#lrMomentsRoot .lrm-avatar-img{width:46px;height:46px;border-radius:50%;flex:none;object-fit:cover;display:grid;place-items:center;background:linear-gradient(145deg,#d7b8e0,#a985bc);color:white;font-size:20px}#lrMomentsRoot .lrm-post-author{display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex:1;min-width:0}#lrMomentsRoot .lrm-post-author b{font-size:15px;color:#54445e;font-weight:600}#lrMomentsRoot .lrm-post-author small{display:block;flex-basis:100%;font-size:12px;color:#a69aaa;margin-top:-3px}#lrMomentsRoot .lrm-featured{background:#f2ede4;color:#9a8c75;border-radius:20px;padding:3px 8px;font-size:11px}#lrMomentsRoot .lrm-more{border:0;background:transparent;color:#a395ac;font-size:14px;padding:6px 8px;min-width:0;white-space:nowrap;border-radius:12px}#lrMomentsRoot .lrm-post-text{font-size:14px;line-height:1.7;letter-spacing:.01em;margin:12px 2px 13px;overflow-wrap:anywhere;color:#554b5b}#lrMomentsRoot .lrm-post-image{display:block;width:100%;max-height:430px;object-fit:cover;border-radius:16px;margin:5px 0 13px}#lrMomentsRoot .lrm-post-actions{display:flex;align-items:center;gap:25px;padding:7px 5px;color:#a99aaf}#lrMomentsRoot .lrm-post-actions button{border:0;background:transparent;color:inherit;font-size:14px;padding:3px 2px}#lrMomentsRoot .lrm-post-actions button.on{color:#bc6c82}#lrMomentsRoot .lrm-comments{background:#f8f6f9;padding:8px 10px;border-radius:8px;font-size:13px;line-height:1.65;color:#72677a}#lrMomentsRoot .lrm-comments p{margin:2px 0}#lrMomentsRoot .lrm-comments b{color:#847092}#lrMomentsRoot .lrm-comment-form{display:flex;gap:8px;margin-top:8px}#lrMomentsRoot .lrm-comment-form input{flex:1;min-width:0;border:0;border-radius:10px;background:#f7f3f8;padding:9px 11px;font-size:13px;outline:none}#lrMomentsRoot .lrm-comment-form button{border:0;background:transparent;color:#a17db1;padding:0 6px}#lrMomentsRoot .lrm-publish-inline{margin:12px 0 8px;padding:15px;border:1px solid rgba(255,255,255,.9);border-radius:22px;background:rgba(255,255,255,.68)}#lrMomentsRoot .lrm-publish-inline b{font-weight:600}#lrMomentsRoot textarea,#lrMomentsRoot input:not([type=checkbox]):not([type=file]),#lrMomentsRoot select{width:100%;box-sizing:border-box;border:1px solid #e6dce9;border-radius:14px;background:rgba(255,255,255,.88);padding:12px 13px;color:#51465a;font:14px system-ui,sans-serif;outline:none}#lrMomentsRoot textarea{resize:vertical;line-height:1.65}#lrMomentsRoot .lrm-publish-inline textarea{margin-top:10px}#lrMomentsRoot .lrm-publish-inline>div{display:flex;justify-content:space-between;gap:8px;margin-top:8px}#lrMomentsRoot button{cursor:pointer}#lrMomentsRoot .lrm-primary,#lrMomentsRoot .lrm-empty button{border:0;border-radius:24px;background:linear-gradient(135deg,#c6a4d2,#ad88bf);color:#fff;padding:10px 17px;font-size:13px}#lrMomentsRoot .lrm-secondary{border:1px solid #e4d9e8;border-radius:24px;background:rgba(255,255,255,.78);color:#826e8d;padding:10px 15px;font-size:14px}#lrMomentsRoot .lrm-empty{margin:22px 0 15px;padding:24px 14px;text-align:center;background:rgba(255,255,255,.75);border:1px solid white;border-radius:25px;color:#998aa0}#lrMomentsRoot .lrm-empty>span{font-size:30px;display:block;margin-bottom:10px}#lrMomentsRoot .lrm-empty b{display:block;font-size:16px;color:#6f5c78;font-weight:500}#lrMomentsRoot .lrm-empty p{font-size:13px;line-height:1.7}#lrMomentsRoot .lrm-empty button{margin:5px}#lrMomentsRoot .lrm-bottom-nav{flex:none;height:72px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;padding:7px 8px calc(7px + env(safe-area-inset-bottom));border-top:1px solid rgba(255,255,255,.95);background:rgba(249,244,251,.87);backdrop-filter:blur(25px);box-shadow:0 -7px 25px rgba(95,70,110,.06)}#lrMomentsRoot .lrm-bottom-nav button{font-size:12px}#lrMomentsRoot .lrm-me-scroll{padding-left:0;padding-right:0}#lrMomentsRoot .lrm-profile-cover{height:245px;position:relative;background:linear-gradient(130deg,#473951,#bda6c4 48%,#615b75);background-size:cover;background-position:center}#lrMomentsRoot .lrm-cover-name{position:absolute;right:115px;bottom:18px;color:#fff;font-size:21px;text-shadow:0 2px 12px #33283d}#lrMomentsRoot .lrm-profile-avatar{position:absolute;width:82px;height:82px;object-fit:cover;right:20px;bottom:-32px;border:3px solid #f7f3f8;border-radius:16px;background:#b79ac6;box-shadow:0 3px 14px #55435d22}#lrMomentsRoot .lrm-profile-avatar-letter{display:grid;place-items:center;color:white;font-size:29px}#lrMomentsRoot .lrm-profile-bio{padding:43px 19px 20px;background:#f8f5f9}#lrMomentsRoot .lrm-profile-bio>b{font-size:21px;color:#504258}#lrMomentsRoot .lrm-profile-bio p{margin:5px 0 12px;color:#928397;font-size:14px}#lrMomentsRoot .lrm-profile-bio>span{font-size:13px;color:#9c8da2}#lrMomentsRoot .lrm-profile-bio>span b{font-size:15px;color:#9a7baa}#lrMomentsRoot .lrm-me-publish{display:flex;align-items:center;gap:10px;padding:16px 18px;background:#f8f5f9}#lrMomentsRoot .lrm-me-publish h3{font-size:19px;margin:0 auto 0 0;font-weight:600}#lrMomentsRoot .lrm-me-publish button{width:75px;height:80px;border:0;background:#f0eaf3;color:#8b78a0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:24px}#lrMomentsRoot .lrm-me-publish small{font-size:12px;margin-top:5px}#lrMomentsRoot .lrm-timeline-title{padding:17px 18px 10px;font-size:17px;font-weight:600}#lrMomentsRoot .lrm-timeline-title small{float:right;font-size:11px;color:#a69aaa;font-weight:400}#lrMomentsRoot .lrm-me-scroll .lrm-feed{padding:0 12px 20px}#lrMomentsRoot .lrm-me-empty{margin:10px 12px 25px}#lrMomentsRoot .lrm-settings-scroll{padding-top:10px}#lrMomentsRoot .lrm-settings-actions{display:flex;gap:10px;justify-content:flex-end;padding:4px 0 16px}#lrMomentsRoot .lrm-settings-actions button{min-width:92px}#lrMomentsRoot .lrm-settings-card,#lrMomentsRoot .lrm-compose{padding:17px;margin-bottom:12px;border:1px solid white;border-radius:22px;background:rgba(255,255,255,.78)}#lrMomentsRoot .lrm-settings-card h3,#lrMomentsRoot .lrm-compose h3{margin:0 0 10px;font-size:16px;font-weight:600}#lrMomentsRoot .lrm-settings-card p,#lrMomentsRoot .lrm-hint{font-size:12px;color:#998ba0;line-height:1.7}#lrMomentsRoot .lrm-settings-card label,#lrMomentsRoot .lrm-compose label{display:block;font-size:13px;color:#8e7e96;margin:13px 0 6px}#lrMomentsRoot .lrm-upload-row{display:flex;gap:8px;margin-top:12px}#lrMomentsRoot .lrm-file-label{flex:1;text-align:center;border:1px solid #e6dce9;border-radius:16px;padding:11px;background:#fff}#lrMomentsRoot .lrm-file-label input{display:block;width:100%;font-size:11px;margin-top:5px}#lrMomentsRoot .lrm-switch-row{display:flex!important;align-items:center;justify-content:space-between;gap:15px}#lrMomentsRoot .lrm-switch-row input{width:21px!important;height:21px;accent-color:#ad8cbb}#lrMomentsRoot .lrm-settings-note{font-size:12px;color:#a18fa8;line-height:1.6;margin-top:10px;overflow-wrap:anywhere}#lrMomentsRoot .lrm-compose-preview img{width:100%;max-height:350px;object-fit:contain;border-radius:14px;margin-top:10px}#lrMomentsRoot .lrm-compose-buttons{display:flex;flex-wrap:wrap;gap:7px;margin-top:14px}#lrMomentsRoot .lrm-hint{margin-top:8px}#lrMomentsRoot #lrMomentsToast{position:absolute;left:50%;bottom:92px;transform:translateX(-50%);max-width:85%;background:#403745;color:#fff;border-radius:20px;padding:10px 16px;font-size:13px;opacity:0;pointer-events:none;transition:opacity .2s}#lrMomentsRoot #lrMomentsToast.show{opacity:1}body.lr-moments-open #chat,body.lr-moments-open #systemAppbar{visibility:hidden!important}body.lr-moments-open>.nav{display:none!important}body.lr-moments-open #lrChatMomentsNav{display:none!important}body.lr-moments-open{overflow:hidden!important}
/* Hide the Moments four-tab bar whenever any chat conversation or group settings page is open. */
body.chat-conversation-open #lrChatMomentsNav,#chat.is-group-conversation #lrChatMomentsNav,#chat.is-group-settings #lrChatMomentsNav{display:none!important;visibility:hidden!important;pointer-events:none!important}
@media(min-width:700px){#lrMomentsRoot .lrm-app{max-width:560px;margin:0 auto;box-shadow:0 0 50px #5e47651a}#lrChatMomentsNav{max-width:560px;left:50%;right:auto;width:calc(100% - 32px);transform:translateX(-50%)}}

/* Follow-up polish: smaller headings/actions and safe chat-list-only navigation */
#lrMomentsRoot .lrm-header b{font-size:18px!important}
#lrMomentsRoot .lrm-header small{font-size:9px!important;letter-spacing:2px!important}
#lrMomentsRoot .lrm-back,#lrMomentsRoot .lrm-camera{font-size:14px!important;width:auto!important;min-width:30px}
#lrMomentsRoot .lrm-empty b{font-size:16px!important}
#lrMomentsRoot .lrm-empty p{font-size:12px!important}
#lrMomentsRoot .lrm-post-text{font-size:14px!important;line-height:1.7!important}
#lrMomentsRoot .lrm-settings-card h3,#lrMomentsRoot .lrm-compose h3{font-size:16px!important}
#lrMomentsRoot .lrm-primary,#lrMomentsRoot .lrm-secondary,#lrMomentsRoot .lrm-empty button{font-size:13px!important}
#lrChatMomentsNav button{font-size:12px!important}
/* Macaron refresh: compact social feed, typography-only controls, isolated from chat styles */
#lrChatMomentsNav{background:rgba(255,250,253,.9);border-color:rgba(255,255,255,.96);box-shadow:0 8px 28px rgba(120,92,130,.12)}
#lrChatMomentsNav button,.lrm-bottom-nav button{font-family:inherit;font-size:13px;font-weight:500;letter-spacing:.02em}
#lrMomentsRoot{background:#fbf7fb;color:#51465a;font-family:inherit}
#lrMomentsRoot .lrm-app{background:linear-gradient(160deg,#fff9fc 0%,#f5f0ff 35%,#eff9f7 72%,#fff8ee 100%)}
#lrMomentsRoot .lrm-header{background:rgba(255,251,253,.88);border-bottom-color:rgba(210,192,216,.35)}
#lrMomentsRoot .lrm-back,#lrMomentsRoot .lrm-camera{font-size:13px;width:auto;min-width:42px;padding:0 6px;color:#8c7199;white-space:nowrap}
#lrMomentsRoot .lrm-scroll{padding-left:14px;padding-right:14px;padding-bottom:24px}
#lrMomentsRoot .lrm-feed-tabs{margin-bottom:0;padding-top:12px}
#lrMomentsRoot .lrm-feed{display:block}
#lrMomentsRoot .lrm-post{border-radius:17px;padding:14px 14px 10px;margin:10px 0;background:rgba(255,255,255,.91);border-color:rgba(229,216,236,.78);box-shadow:0 3px 14px rgba(123,94,135,.055)}
#lrMomentsRoot .lrm-post-text{margin:10px 1px 12px;line-height:1.75}
#lrMomentsRoot .lrm-post-image{border-radius:12px;max-height:480px;margin:4px 0 10px}
#lrMomentsRoot .lrm-post-image{cursor:zoom-in;-webkit-tap-highlight-color:transparent}
#lrMomentsRoot .lrm-post-image:focus-visible{outline:2px solid #a989b8;outline-offset:3px}
#lrMomentsRoot .lrm-image-viewer[hidden]{display:none!important}
#lrMomentsRoot .lrm-image-viewer{position:absolute;inset:0;z-index:10020;display:flex;flex-direction:column;background:rgba(24,20,29,.97);color:#fff;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}
#lrMomentsRoot .lrm-image-viewer-head{height:58px;flex:none;display:grid;grid-template-columns:48px 1fr 48px;align-items:center;padding:0 14px;color:rgba(255,255,255,.9);text-align:center}
#lrMomentsRoot .lrm-image-viewer-head button{width:40px;height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font-size:28px;line-height:1}
#lrMomentsRoot .lrm-image-viewer-head span{font-size:14px;letter-spacing:1px}
#lrMomentsRoot .lrm-image-viewer-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:12px;overflow:hidden}
#lrMomentsRoot .lrm-image-viewer-stage img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;border-radius:10px}
#lrMomentsRoot .lrm-image-viewer-actions{flex:none;display:flex;gap:10px;padding:12px 18px 8px}
#lrMomentsRoot .lrm-image-viewer-actions button{flex:1;min-height:46px;border-radius:999px}
#lrMomentsRoot .lrm-image-viewer-actions .lrm-primary{border:0;background:linear-gradient(120deg,#d9b4d9,#b7c9f2);color:#51465a;font-size:14px}
#lrMomentsRoot .lrm-image-viewer-actions .lrm-secondary{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25);color:#fff}
#lrMomentsRoot .lrm-image-viewer-actions button:disabled{opacity:.6}
#lrMomentsRoot .lrm-image-viewer-hint{flex:none;margin:0;padding:0 18px 14px;text-align:center;color:rgba(255,255,255,.58);font-size:11px;line-height:1.5}

#lrMomentsRoot .lrm-post-actions{border-top:1px solid #f1eaf4;margin-top:8px;padding-top:9px;gap:22px}
#lrMomentsRoot .lrm-post-actions button{font:inherit;font-size:13px;color:#927c9d}
#lrMomentsRoot .lrm-comment-form input{border:1px solid #eee5f1;background:#fff}
#lrMomentsRoot .lrm-bottom-nav{background:rgba(255,249,253,.93);border-top-color:#fff;box-shadow:0 -5px 22px rgba(115,87,129,.08)}
#lrMomentsRoot .lrm-bottom-nav button.active{background:linear-gradient(135deg,#f8e9f5,#e8f4ff);color:#765d86}
#lrMomentsRoot .lrm-profile-cover{height:235px;background:linear-gradient(125deg,#f6ddeb,#dcd8fb 52%,#cfeee7);background-size:cover}
#lrMomentsRoot .lrm-profile-bio{background:rgba(255,255,255,.8);padding-bottom:15px}
#lrMomentsRoot .lrm-me-publish{background:rgba(255,255,255,.6);padding-top:12px;padding-bottom:12px}
#lrMomentsRoot .lrm-me-publish button{border-radius:13px;background:linear-gradient(145deg,#f8e7f3,#e6f2ff);font-size:13px;font-family:inherit}
#lrMomentsRoot .lrm-settings-scroll{padding-top:12px}
#lrMomentsRoot .lrm-settings-card,#lrMomentsRoot .lrm-compose{border-radius:18px;background:rgba(255,255,255,.82);border-color:rgba(255,255,255,.95);box-shadow:0 5px 18px rgba(135,105,147,.045)}
#lrMomentsRoot .lrm-primary,#lrMomentsRoot .lrm-empty button{background:linear-gradient(120deg,#d9b4d9,#b7c9f2);color:#51465a}
#lrMomentsRoot .lrm-secondary{background:rgba(255,255,255,.85);border-color:#e9dced;color:#806a8d}
#lrMomentsRoot .lrm-empty{margin:14px 0;padding:25px 14px;border-radius:18px;background:rgba(255,255,255,.76)}
#lrMomentsRoot .lrm-empty>span{display:none}
#lrMomentsRoot .lrm-upload-row{gap:10px}
#lrMomentsRoot .lrm-file-label{border-radius:13px;background:#fffafc}
#lrMomentsRoot .lrm-settings-card p,#lrMomentsRoot .lrm-hint{font-size:13px}
#lrMomentsRoot .lrm-camera{font-weight:600}
#lrMomentsRoot .lrm-post-actions{display:flex;align-items:center;gap:clamp(8px,2.5vw,25px);flex-wrap:wrap}
#lrMomentsRoot .lrm-post-actions .lrm-ai-comment{margin-left:auto;border:1px solid rgba(174,145,190,.35);border-radius:999px;padding:5px 10px;background:rgba(244,235,249,.75);color:#8b6a9c;font-size:12px;white-space:nowrap}
#lrMomentsRoot .lrm-post-actions .lrm-ai-comment:disabled{opacity:.6}
#lrMomentsRoot .lrm-comments .lrm-reply-comment{border:0;background:transparent;color:#a17db1;font:inherit;font-size:11px;padding:0 3px;margin-left:4px;white-space:nowrap}
#lrMomentsRoot .lrm-comments p{overflow-wrap:anywhere}
`;document.head.appendChild(style)}
async function init(){
 await readSettings();createRoot();installStyle();watchChat();syncAuto();checkAutoPostDue(true).catch(error=>console.warn('[LOVE RECORD Moments] startup catch-up failed',error));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkAutoPostDue(true).catch(error=>console.warn('[LOVE RECORD Moments] visibility catch-up failed',error))});
 window.addEventListener('pageshow',()=>checkAutoPostDue(true).catch(error=>console.warn('[LOVE RECORD Moments] pageshow catch-up failed',error)));
 window.addEventListener('focus',()=>checkAutoPostDue(true).catch(error=>console.warn('[LOVE RECORD Moments] focus catch-up failed',error)));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
