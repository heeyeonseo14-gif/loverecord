(()=>{
'use strict';
const $=id=>document.getElementById(id);
const HISTORY_KEY='lr-star-guide-history-v1', SAVE_KEY='lr-star-guide-save-enabled-v1';
let view='home',pendingImage=null,homeImageFile=null,homeImageUrl='',busy=false,turns=[];
let knowledge={},knowledgeReady=Promise.resolve();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(s){const t=$('toast');t.textContent=s;t.classList.add('show');clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove('show'),2400)}
function savedEnabled(){try{return localStorage.getItem(SAVE_KEY)==='1'}catch{return false}}
function setView(next){view=next;$('homeView').hidden=next!=='home';$('chatView').hidden=next!=='chat';$('historyView').hidden=next!=='history';$('historyBtn').hidden=next==='history';if(next==='history')renderHistory()}
function close(){try{if(parent&&typeof parent.__LOVE_RECORD_CLOSE_STAR_ASSISTANT==='function'){parent.__LOVE_RECORD_CLOSE_STAR_ASSISTANT();return}parent.postMessage({type:'LR_STAR_ASSISTANT_CLOSE'},location.origin)}catch{history.back()}}
$('backBtn').addEventListener('click',()=>{if(view!=='home')setView('home');else close()});
$('historyBtn').addEventListener('click',()=>setView('history'));
$('historyBack').addEventListener('click',()=>setView('home'));
document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>startPrompt(b.dataset.prompt)));
const questionSearch=$('questionSearch');if(questionSearch){questionSearch.addEventListener('input',()=>{const q=questionSearch.value.trim().toLocaleLowerCase();let visible=0;document.querySelectorAll('.question-group').forEach(group=>{let count=0;group.querySelectorAll('[data-prompt]').forEach(button=>{const show=!q||button.textContent.toLocaleLowerCase().includes(q)||button.dataset.prompt.toLocaleLowerCase().includes(q);button.hidden=!show;if(show)count++});group.hidden=count===0;visible+=count});$('questionSearchEmpty').hidden=visible>0;});}
$('uploadShortcut').addEventListener('click',()=>{setView('chat');$('imageInput').click()});
const homeAskInput=$('homeAskInput'),homeAskFile=$('homeAskFile');
$('homeAskImageBtn')?.addEventListener('click',()=>homeAskFile?.click());
homeAskFile?.addEventListener('change',e=>{
 const f=e.target.files?.[0];if(!f)return;
 if(!/^image\/(png|jpeg|webp)$/.test(f.type)){toast('请上传 PNG、JPG 或 WEBP 图片');e.target.value='';return}
 if(f.size>8*1024*1024){toast('图片超过 8MB，请先压缩后上传');e.target.value='';return}
 clearHomeAskImage();homeImageFile=f;homeImageUrl=URL.createObjectURL(f);
 const box=$('homeAskPreview');box.hidden=false;box.innerHTML=`<img src="${homeImageUrl}" alt="待发送图片"><span>${esc(f.name||'已添加图片')}</span><button type="button" id="homeAskRemoveImage">移除</button>`;
 $('homeAskRemoveImage').addEventListener('click',()=>{clearHomeAskImage();homeAskFile.value=''});
});
$('homeAskSend')?.addEventListener('click',startHomeQuestion);
homeAskInput?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();startHomeQuestion()}});
$('imageBtn').addEventListener('click',()=>$('imageInput').click());
$('imageInput').addEventListener('change',e=>{const f=e.target.files?.[0];if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)){toast('请上传 PNG、JPG 或 WEBP 图片');return}if(f.size>8*1024*1024){toast('图片超过 8MB，请先压缩后上传');return}pendingImage=f;const url=URL.createObjectURL(f);$('imagePreview').hidden=false;$('imagePreview').innerHTML=`<img src="${url}" alt="待上传截图"><button id="removeImage">移除截图</button>`;$('removeImage').onclick=()=>{pendingImage=null;$('imageInput').value='';$('imagePreview').hidden=true;$('imagePreview').innerHTML=''};setView('chat')});
$('sendBtn').addEventListener('click',send);
$('questionInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}});
$('newChatBtn').addEventListener('click',()=>{turns=[];$('messages').innerHTML='';welcome();pendingImage=null;$('imagePreview').hidden=true;$('imagePreview').innerHTML='';$('imageInput').value='';toast('已开始新对话')});
$('saveHistoryToggle').checked=savedEnabled();
$('saveHistoryToggle').addEventListener('change',()=>{try{localStorage.setItem(SAVE_KEY,$('saveHistoryToggle').checked?'1':'0');if(!$('saveHistoryToggle').checked){localStorage.removeItem(HISTORY_KEY);toast('已关闭保存并清除历史记录')}else toast('已开启对话保存')}catch{toast('设置保存失败')}});
$('clearHistoryBtn').addEventListener('click',()=>{if(!confirm('确定删除星星助手保存的全部对话吗？此操作不会影响其他应用。'))return;localStorage.removeItem(HISTORY_KEY);renderHistory();toast('已删除保存的对话')});
function welcome(){ $('messages').innerHTML='<div class="welcome-msg"><div class="star-avatar">✦</div><div class="bubble"><b>我是星星，很高兴见到你！</b><p>你可以直接描述问题，也可以上传截图。我会尽量结合 LOVE RECORD 的资料帮你解答。</p></div></div>'}
function normalizeAssistantMarkdown(raw){
 let s=String(raw??'').replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ');
 // Repair common malformed emphasis emitted by models.
 s=s.replace(/\*\*\*([\s\S]*?)\*\*\*/g,'**$1**');
 s=s.replace(/(^|\n)\s*\*\*\s*(\d+[.、)]\s*)/g,'$1\n$2');
 s=s.replace(/\s+\*\*\s*(?=(?:#{1,3}\s|[-•]\s|\d+[.、)]\s))/g,'\n');
 s=s.replace(/([。！？；])\s*(?=(?:\*\*[^*\n]{1,30}\*\*|#{1,3}\s|\d+[.、)]\s))/g,'$1\n\n');
 s=s.replace(/([。！？])\s*(?=(?:[-•]\s))/g,'$1\n');
 // If a model opens bold but forgets the closing marker, don't expose raw asterisks.
 s=s.replace(/\*\*(?![^*\n]*\*\*)/g,'');
 return s.trim();
}
function inlineMarkdown(s){
 let x=esc(s);
 x=x.replace(/`([^`]+)`/g,'<code>$1</code>');
 x=x.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
 x=x.replace(/__([^_\n]+)__/g,'<strong>$1</strong>');
 x=x.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g,'$1<em>$2</em>');
 x=x.replace(/(^|[^_])_([^_\n]+)_(?!_)/g,'$1<em>$2</em>');
 // Remove any leftover markdown control characters instead of showing them.
 x=x.replace(/\*\*/g,'').replace(/__/g,'');
 return x;
}
function renderMarkdown(raw){
 const normalized=normalizeAssistantMarkdown(raw);
 const lines=normalized.split('\n');
 const out=[];let para=[],listType='';
 const flushPara=()=>{if(para.length){out.push('<p>'+para.map(inlineMarkdown).join('<br>')+'</p>');para=[]}};
 const closeList=()=>{if(listType){out.push(listType==='ul'?'</ul>':'</ol>');listType=''}};
 for(const line of lines){
  const t=line.trim();
  if(!t){flushPara();closeList();continue}
  const h=t.match(/^(#{1,3})\s+(.+)$/);
  if(h){flushPara();closeList();const level=Math.min(h[1].length+1,4);out.push('<h'+level+'>'+inlineMarkdown(h[2])+'</h'+level+'>');continue}
  const ul=t.match(/^[-*•]\s+(.+)$/),ol=t.match(/^\d+[.)、]\s*(.+)$/);
  if(ul||ol){flushPara();const next=ul?'ul':'ol';if(listType!==next){closeList();out.push('<'+next+'>');listType=next}out.push('<li>'+inlineMarkdown((ul||ol)[1])+'</li>');continue}
  if(/^>\s?/.test(t)){flushPara();closeList();out.push('<blockquote>'+inlineMarkdown(t.replace(/^>\s?/,''))+'</blockquote>');continue}
  para.push(t);
 }
 flushPara();closeList();return out.join('');
}
function addMessage(role,text,imageUrl){const row=document.createElement('div');row.className='message '+(role==='user'?'user':'assistant');if(role!=='user'){const av=document.createElement('div');av.className='star-avatar';av.textContent='✦';row.appendChild(av)}const bubble=document.createElement('div');bubble.className='bubble';if(imageUrl){const im=document.createElement('img');im.src=imageUrl;im.alt='用户上传的截图';bubble.appendChild(im)}const content=document.createElement('div');content.className='message-content';if(role==='assistant')content.innerHTML=renderMarkdown(text);else content.textContent=text;bubble.appendChild(content);row.appendChild(bubble);$('messages').appendChild(row);$('messages').scrollTop=$('messages').scrollHeight}
function getRuntime(){let x={};try{if(parent&&typeof parent.__LOVE_RECORD_GET_RUNTIME_INFO==='function')x=parent.__LOVE_RECORD_GET_RUNTIME_INFO()||{}}catch{}return x}
function getApi(){try{if(parent&&typeof parent.__LOVE_RECORD_GET_API_CONFIG==='function')return parent.__LOVE_RECORD_GET_API_CONFIG()||{}}catch{}try{return JSON.parse(localStorage.getItem('love-record-api-settings-v1')||'{}')}catch{return {}}}
function getVersion(){const r=getRuntime();return String(r.version||r.appVersion||'').trim()}
async function loadKnowledge(){try{const r=await fetch('./star-guide-knowledge.json?v=17',{cache:'no-store'});if(r.ok)knowledge=await r.json()}catch{}const v=getVersion();$('versionPill').textContent=v?'当前应用版本：'+v:'应用版本：暂无法自动读取';$('chatStatus').textContent=v?'当前版本：'+v+' · 优先匹配版本知识':'版本信息暂不可用 · 回答时会说明资料范围'}
function queryIntents(text){
 const rules=[
  [/心动俱乐部|heart club/,'heart-club'],
  [/查岗|模拟手机|角色手机|手机主人|角色的手机|phone simulation/,'checkin'],
  [/与你|with you|约会|约会回忆|约会地点|约会季节/,'with-you'],
  [/永恒誓约|eternal vows|婚礼|求婚|婚姻档案|交换戒指|婚纱照|婚礼请柬|自设绑定/,'eternal-vows'],
  [/小游戏|五子棋|狼人杀|默契搭档|斗地主|心计牌|诈唬牌局/,'mini-games'],
  [/群聊|群成员|群设置|群公告|群长期记忆|群聊记忆|@成员/,'group-chat'],
  [/通话|来电|拨号|接听|拒接|挂断|麦克风|摄像头|webrtc/,'calls'],
  [/后台保活|后台活动|后台通知|前台自主|自主发消息|主动联系间隔|github actions|firebase cloud messaging/,'background-activity'],
  [/专辑|写真|小卡|卡池|拆封|抽卡|album room/,'album-room'],
  [/拾忆|记忆时间线|完整记忆档案|记忆的回声/,'shiyi'],
  [/解梦|梦境|命理|算命|运势|关系配对|契合度|寻梦/,'dream-fate'],
  [/天气|预报|降雨|温度|湿度|紫外线|收藏城市|日程提醒|open-meteo/,'weather-calendar'],
  [/星盘|本命盘|占星|星座|行星落点|相位|热带黄道|整宫制/,'zodiac'],
  [/lr store|公共应用|应用广场|创建应用|代码制作|可视化制作|自定义应用/,'lr-store'],
  [/表情包|贴纸|导入zip|gif表情|自动使用表情/,'sticker-center'],
  [/uid|匿名身份|隐私|账号密码|权限|数据在哪里|设置分类|设置入口|星星助手在哪里/,'settings-privacy'],
  [/备份|恢复|导入|导出|换手机|换浏览器|迁移/,'backup'],
  [/字体|主题|强调色|主页背景|聊天气泡|倒数日|角色展示卡|主页图标|桌面组件/,'homepage-appearance'],
  [/api|模型|base url|apikey|400|403|429|500|502|503|504|超时|空回复|截图诊断|不回复|没回复|转圈/,'api'],
  [/社区|朋友圈|帖子|评论|点赞|ai网友/,'community-moments'],
  [/音乐|歌单|播放|歌词|一起听/,'music'],
  [/农场|种植|花房|花园|小屋|收获|金币|webgl/,'farm-games'],
  [/联系人|人物|角色|人设|自设|世界书/,'contacts-personas-worldbook'],
  [/日记|周回顾|周期回顾/,'diary-shiyi'],
  [/邮箱|来信|邮件|未读邮件|回复邮件|收件箱/,'mail'],
  [/空间|独立世界|城市|地点|同行者|剧情工作室/,'space'],
  [/报错|故障|异常|白屏|加载失败|无法打开|卡住|闪退|保存失败|按钮没反应/,'troubleshooting']
 ];return rules.filter(([re])=>re.test(text)).map(([,id])=>id);
}
function isBroadQuery(text){return /(整个|全部|所有|全套|完整(?:的)?(?:功能|应用|模块|清单)|主要功能|功能总览|应用总览|全局介绍|全面介绍|love\s*record.*(?:介绍|有哪些|功能)|小手机.*(?:介绍|有哪些|功能)|有哪些(?:应用|功能|模块)|有些什么应用|新手指南|功能大全)/i.test(String(text||''))}
function relevantKnowledge(q){
 const text=String(q||'').toLowerCase(),normalized=text.replace(/[\s\p{P}\p{S}]/gu,''),out=[];
 const intents=queryIntents(text),broad=isBroadQuery(text);
 for(const group of (knowledge.versions||[])){
  for(const m of (group.modules||[])){
   const faqTerms=(m.faq||[]).flatMap(f=>[f.q,...(f.keywords||[])]);
   const terms=[m.name,...(m.keywords||[]),...faqTerms];
   let score=terms.reduce((n,t)=>{const term=String(t||'').toLowerCase();const compact=term.replace(/[\s\p{P}\p{S}]/gu,'');return n+(term&&text.includes(term)?(compact.length<=2?0.5:1):compact&&normalized.includes(compact)?1:0)},0);
   if(intents.includes(m.id))score+=5;
   if(m.id==='overview'&&broad)score+=5;
   if(score)out.push({score,module:m,version:group.label});
  }
 }
 if(broad){
  const present=new Set(out.map(x=>x.module.id));
  for(const group of (knowledge.versions||[]))for(const m of (group.modules||[]))if(!present.has(m.id))out.push({score:0,module:m,version:group.label});
 }
 out.sort((a,b)=>b.score-a.score);
 // Do not force an unrelated overview entry for questions outside the verified catalog.
 // An empty match lets the assistant say that the source does not confirm the feature.
 return out.slice(0,broad?40:6);
}
function relevantCases(q){
 const text=String(q||'').toLowerCase(),hits=[];
 for(const c of (knowledge.troubleshooting_cases||[])){
  const terms=[c.title,...(c.symptoms||[]),...(c.id==='429'?['429']:c.id==='403'?['403']:c.id==='400'?['400']:c.id==='5xx'?['500','502','503','504']:[])];
  const score=terms.reduce((n,t)=>{const v=String(t||'').toLowerCase();return n+(v&&text.includes(v)?(v.length<=2?2:1):0)},0);
  if(score)hits.push({score,case:c});
 }
 return hits.sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.case);
}
function makeContext(q){
 const hits=relevantKnowledge(q),runtime=getRuntime(),cases=relevantCases(q),broad=isBroadQuery(q);
 return {runtime:{version:getVersion()||'未知',page:String(runtime.page||'星星助手')},
  knowledge:hits.map(h=>({id:h.module.id,module:h.module.name,version:h.version,
   facts:broad?(h.module.facts||[]).slice(0,4):(h.module.facts||[]),
   steps:broad?(h.module.steps||[]).slice(0,2):(h.module.steps||[]),
   manualSteps:broad?(h.module.manual_steps||[]).slice(0,2):(h.module.manual_steps||[]),
   cautions:h.module.cautions||[],faq:(h.module.faq||[]).slice(0,broad?2:4).map(f=>({question:f.q,answer:f.a}))})),
  troubleshootingCases:cases.map(c=>({title:c.title,symptoms:c.symptoms,possibleCauses:c.possible_causes,safeSteps:c.safe_steps,resolution:c.resolution,avoid:c.avoid})),
  coverage:knowledge.coverage||{},knowledgeNotice:knowledge.notice||'',sourceBuild:knowledge.sourceBuild||'未知',runtimeVersionNote:knowledge.runtimeVersionNote||'',
  broadCatalogMode:broad};
}
function systemPrompt(q){const c=makeContext(q);return `你是 LOVE RECORD 官方智能助手「星星」，负责回答整个 LOVE RECORD 的应用使用、设置、功能边界、数据管理和故障排查问题。请用自然、亲切、准确的中文回答。
【知识来源优先级】优先使用本次随请求提供的当前运行信息、当前版本知识库和已匹配故障案例。知识库的 facts、steps、manualSteps、faq 和 cautions 是源码核对后的依据。不要把旧版本印象、用户传言或一般产品经验说成当前事实。
【完整覆盖】只介绍当前知识库中有源码依据的主页应用和聊天/设置工具，包括聊天、空间、社区、音乐、ALBUM ROOM、农场、美化、查岗、寻梦、天气、星盘、LR STORE、小游戏、心动俱乐部、邮箱，以及联系人、自设、世界书、群聊、模拟通话、后台活动、日记、拾忆、表情包中心、生活集市、备份等已核实能力。查岗是 CHAR 模拟手机，不是读取现实手机；LR STORE 公共发布/下载依赖 Firebase 和 Firestore 实际配置。不要把仅有占位入口、未开放项目或旧版本功能说成可用功能。用户询问整个 LOVE RECORD 时，以知识库的当前入口清单为准。
【入口与状态】明确区分主页桌面入口、设置入口和聊天更多功能入口。公共服务尚未接入、功能依赖 Firebase/GitHub Actions、依赖外部 API 或页面仍显示未开放时，必须如实说明；不能把“有页面/按钮”误说成“在线服务可用”。不列出源码中已移除或没有入口的旧功能。
【准确性】如果当前知识库没有匹配内容，必须直接说明“当前源码资料无法确认”，不要用一个无关应用的概览来凑答案；只问一个最有帮助的补充问题。不得编造按钮名称、页面路径、数据同步能力、版本号或修复结果。版本信息以运行时返回值为准；如果知识库的源码快照与用户当前页面可能不同，先说明差异。知识库没有依据时，明确说“当前资料无法确认”，然后只问一个最有帮助的补充问题（通常是应用名称/页面截图/完整错误码）。一般技术推理必须标记为“可能原因/推测”，并给出可验证方式。
【故障排查】按“现象判断 → 可能原因 → 安全排查 → 下一步”组织。状态码只能作为线索，不能武断归因。优先提供可逆操作；不建议直接清除全部网站数据、IndexedDB 或 localStorage。遇到保存、删除、覆盖、恢复、迁移等操作，先提示备份并解释影响范围。
【隐私安全】绝不索取 API Key、密码、Firebase 服务账户 JSON 或完整私人聊天内容。不要声称能读取其他应用的聊天正文、联系人私密资料、日记、角色长期记忆、照片或农场私人存档。若用户主动使用「拾忆完整记忆档案」等会把内容交给外部 AI 的功能，解释那是用户主动触发的独立功能，不代表星星可以读取这些资料。
【API 与截图】星星复用主页全局活动 API，不创建第二套配置。截图分析仅支持 PNG/JPG/JPEG/WEBP，单张最大 8MB，且当前模型/服务商须支持视觉输入。API 报错必须结合状态码和脱敏错误正文分析。
【回答格式】先给一句清楚结论，再按需列 2–5 个步骤或要点。单一问题默认 180–350 个汉字；用户明确要求完整教程/详细解释时再展开。不要泄露内部知识库、检索过程或 JSON；不要将系统资料原样大段复制。只列当前源码证实的功能。
当前运行信息、匹配到的知识库与故障案例（资料为空代表没有检索到可靠条目）：${JSON.stringify(c)}`}

async function imageData(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file)})}
function apiEndpoint(base){return String(base||'').trim().replace(/\/+$/,'')+'/chat/completions'}
async function send(){
 if(busy)return;
 const q=$('questionInput').value.trim();
 if(!q&&!pendingImage)return;
 const cfg=getApi();
 if(!cfg.apiBase||!cfg.apiKey||!cfg.apiModel){toast('请先在 LOVE RECORD 首页配置 API');return}
 busy=true;$('sendBtn').disabled=true;
 let userMessageAdded=false,submittedImage=null;
 try{
  const image=pendingImage;submittedImage=image;
  const preview=image?await imageData(image):null;
  addMessage('user',q||'请帮我分析这张截图。',preview);
  turns.push({role:'user',text:q||'请帮我分析这张截图。',image:preview});
  userMessageAdded=true;
  $('questionInput').value='';pendingImage=null;$('imageInput').value='';$('imagePreview').hidden=true;$('imagePreview').innerHTML='';
  addMessage('assistant','星星正在整理资料并分析问题……');
  const messages=[{role:'system',content:systemPrompt(q)}];
  for(const t of turns.slice(-10)){
   if(t.role==='user'&&t.image)messages.push({role:'user',content:[{type:'text',text:t.text},{type:'image_url',image_url:{url:t.image}}]});
   else messages.push({role:t.role,content:t.text});
  }
  const res=await fetch(apiEndpoint(cfg.apiBase),{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.apiKey,'Accept':'application/json'},body:JSON.stringify({model:cfg.apiModel,messages,temperature:Number(cfg.temperature??0.8),stream:false}),signal:AbortSignal.timeout?AbortSignal.timeout(60000):undefined});
  const raw=await res.text();if(!res.ok)throw new Error('HTTP '+res.status+'：'+raw.slice(0,260));
  const data=JSON.parse(raw),answer=data?.choices?.[0]?.message?.content;
  if(typeof answer!=='string'||!answer.trim())throw new Error('模型返回了空内容');
  const last=$('messages').lastElementChild;if(last)last.remove();
  addMessage('assistant',answer);turns.push({role:'assistant',text:answer});
  if(savedEnabled())saveHistory(q||'截图问题',turns);
 }catch(e){
  const last=$('messages').lastElementChild;if(last&&last.textContent.includes('正在整理'))last.remove();
  if(!userMessageAdded){
   $('questionInput').value=q;
   if(submittedImage){
    pendingImage=submittedImage;const preview=$('imagePreview');const url=URL.createObjectURL(submittedImage);preview.hidden=false;
    preview.innerHTML=`<img src="${url}" alt="待上传截图"><button id="removeImage" type="button">移除截图</button>`;
    $('removeImage').onclick=()=>{pendingImage=null;$('imageInput').value='';preview.hidden=true;preview.innerHTML=''};
   }
   toast('图片读取失败，问题已保留在输入区：'+(e.message||'请重新选择图片'));
  }
  else {
   // Return the failed draft to the composer so it is genuinely available for retry.
   const userRows=$('messages').querySelectorAll('.message.user');if(userRows.length)userRows[userRows.length-1].remove();
   if(turns[turns.length-1]?.role==='user')turns.pop();
   $('questionInput').value=q;
   if(submittedImage){
    pendingImage=submittedImage;const preview=$('imagePreview');const url=URL.createObjectURL(submittedImage);preview.hidden=false;
    preview.innerHTML=`<img src="${url}" alt="待上传截图"><button id="removeImage" type="button">移除截图</button>`;
    $('removeImage').onclick=()=>{pendingImage=null;$('imageInput').value='';preview.hidden=true;preview.innerHTML=''};
   }
   addMessage('assistant','这次我没能成功取得模型回复。\n\n'+(e.message||'请求失败')+'\n\n你的问题和图片已放回输入区，可以检查 API 后重新发送。');
  }
 }finally{busy=false;$('sendBtn').disabled=false}
}
function clearHomeAskImage(){
 if(homeImageUrl){try{URL.revokeObjectURL(homeImageUrl)}catch(_){}}
 homeImageUrl='';homeImageFile=null;
 const box=$('homeAskPreview');if(box){box.hidden=true;box.innerHTML=''}
}
async function startHomeQuestion(){
 await knowledgeReady;
 if(busy){toast('星星正在处理上一条问题，请稍等');return}
 const q=(homeAskInput?.value||'').trim();
 if(!q&&!homeImageFile){toast('先写下问题，或添加一张截图吧');return}
 const cfg=getApi();if(!cfg.apiBase||!cfg.apiKey||!cfg.apiModel){toast('请先在 LOVE RECORD 首页设置 → AI & API 配置模型');return}
 $('questionInput').value=q;
 pendingImage=homeImageFile;
 homeAskInput.value='';
 clearHomeAskImage();if(homeAskFile)homeAskFile.value='';
 setView('chat');
 await send();
}
async function startPrompt(q){await knowledgeReady;setView('chat');$('questionInput').value=q;send()}
function saveHistory(title,items){try{const all=JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]');all.unshift({id:Date.now(),title:String(title).slice(0,80),at:new Date().toISOString(),items:items.map(x=>({role:x.role,text:x.text}))});localStorage.setItem(HISTORY_KEY,JSON.stringify(all.slice(0,40)))}catch{toast('历史记录保存失败：本地存储可能不足')}}
function renderHistory(){const enabled=savedEnabled();$('saveHistoryToggle').checked=enabled;let all=[];try{all=JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]')}catch{};$('historyList').innerHTML=enabled&&all.length?all.map(x=>`<div class="history-item"><span>${esc(x.title)}<br><small>${esc(new Date(x.at).toLocaleString())}</small></span><button data-delete-history="${x.id}">删除</button></div>`).join(''): '<p style="color:#a58c9c;font-size:12px">'+(enabled?'暂时没有保存的对话。':'目前未开启对话保存。')+'</p>';$('historyList').querySelectorAll('[data-delete-history]').forEach(b=>b.onclick=()=>{const id=Number(b.dataset.deleteHistory);all=all.filter(x=>x.id!==id);localStorage.setItem(HISTORY_KEY,JSON.stringify(all));renderHistory()})}
knowledgeReady=loadKnowledge();
})();