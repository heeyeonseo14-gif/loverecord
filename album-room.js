/* LOVE RECORD · ALBUM ROOM
 * Isolated virtual album builder, collection and photocard unboxing.
 * Generated art is stored as Blob records in its own IndexedDB database.
 */
(()=>{
'use strict';
if(window.__lrAlbumRoomV1)return;window.__lrAlbumRoomV1=true;
const $=id=>document.getElementById(id),host=()=>{try{return window.parent&&window.parent!==window?window.parent:window}catch{return window}},DB_NAME='love-record-album-room-v1',DB_VERSION=1;
const STORE={albums:'albums',copies:'copies',assets:'assets',cards:'cards',pulls:'pulls',meta:'meta'};
const TYPES={
 standard:{label:'普通专辑',code:'STANDARD',photos:4,description:'日常概念与基础写真收藏'},
 limited:{label:'限定专辑',code:'LIMITED',photos:6,description:'限定主题与特别造型写真'},
 special:{label:'特别专辑',code:'SPECIAL',photos:8,description:'完整主题企划与多组写真'},
 secret:{label:'隐藏专辑',code:'SECRET',photos:10,description:'隐藏概念主题与完整收藏内容'}
};
const CARD_DEFS=[{suffix:'001'},{suffix:'002'},{suffix:'003'},{suffix:'004'}];
const RARITIES=[{key:'common',label:'普通'},{key:'rare',label:'稀有'},{key:'special',label:'特别'},{key:'hidden',label:'隐藏'}];
const DEFAULT_ODDS={common:60,rare:25,special:12,hidden:3};
function randomRarity(){let point=Math.random()*100;for(const item of RARITIES){point-=DEFAULT_ODDS[item.key]||0;if(point<0)return item.key}return 'common'}
const EDITORIAL_THEMES=[
 {keys:['雨','雨天','来信'],cover:'雨把城市写得很慢，而你，是那封迟迟抵达的回信。',body:'有些相遇不必声张。雨声落在玻璃上，灯火在远处微微摇晃，镜头恰好替这一刻留了下来。',photos:['伞沿收住一场细雨，灯光替沉默续写余下的句子。','街道向远处安静地延伸，你把寻常的夜晚走成了电影。','水光映在袖口，连不经意的回眸也有了收藏的意义。','雨声渐远，镜头停在这一秒，仿佛世界只剩下呼吸。'],cards:{common:'把这一刻夹进书页，等某个雨天再轻轻想起。',rare:'雨停之前，心事已经有了形状。',special:'城市万千灯火，只为这一帧留白。',hidden:'未寄出的信没有地址，只有你出现的那一刻。'}},
 {keys:['月','夜','零点','午夜','只此一夜'],cover:'夜色没有答案，月光却替故事留下了注脚。',body:'当喧闹渐渐退场，轮廓与光影开始说话。那些不曾被看见的情绪，终于有了自己的名字。',photos:['月光落在肩头，像一封没有署名的邀请。','城市沉入蓝调，脚步声把夜晚走得格外温柔。','灯影掠过侧脸，短暂得像一场只属于此刻的梦。','夜深以后，连沉默也变得清澈。'],cards:{common:'把月色收好，留给下一次想念。',rare:'星光没有落下，只是停在你的眼底。',special:'在夜色最深处，仍有一束光认得你。',hidden:'零点之后，世界只向被选中的人显露秘密。'}},
 {keys:['海','海盐','假日'],cover:'海风经过的地方，连时间也愿意放慢脚步。',body:'潮汐把远方带到眼前，阳光落在衣角。没有目的地的片刻，也足够成为一场漫长的纪念。',photos:['风从海面来，把心事吹成轻盈的形状。','潮声一遍遍靠岸，像替远方寄来的问候。','阳光停在肩线，连影子都显得自由。','海平线之外，还有不必急着抵达的明天。'],cards:{common:'收藏一小片海风，等晴天再次打开。',rare:'浪花退去时，留下了最明亮的名字。',special:'整片海都在发光，而你刚好在画面中央。',hidden:'潮汐只为极少数瞬间，留下不肯褪色的回声。'}},
 {keys:['花','花园','花房'],cover:'花开有时，幸好镜头替春天记得。',body:'光穿过枝叶，落在每一寸柔软的细节里。愿这组影像像一座安静的花园，供人反复经过。',photos:['花影落在衣襟，春天便有了具体的模样。','沿着小径慢慢走，风替每一朵花记住你的名字。','指尖经过花枝，时间在这一秒变得轻而透明。','花期会结束，但这一帧不会。'],cards:{common:'将一朵花的心事，放进透明卡套里。',rare:'花瓣没有说出口的话，都落进了光里。',special:'像一场精心排演的花事，只为你盛放。',hidden:'传说中的花只在月下开一次，而这一幕恰好被收藏。'}},
 {keys:['冬','雪','冰','白色'],cover:'冬天把世界调低了声音，你却让画面有了温度。',body:'冷冽的空气与柔软的光并不矛盾。那些被围巾、雾气与暖色灯光包围的瞬间，值得慢慢珍藏。',photos:['呼出的白雾散开，冬日的温柔还停在眼前。','围巾藏住半句心事，眼神却替它说完。','玻璃上的雾气模糊了街景，也让此刻更清晰。','雪落无声，镜头替这场安静留下回音。'],cards:{common:'把冬日的一点暖意，收进掌心。',rare:'寒风经过，仍有一束光停在你身边。',special:'冷色世界里，最不愿错过的一抹温度。',hidden:'雪夜深处的限定影像，只在静默中显现。'}},
 {keys:['星','星尘','宇宙'],cover:'如果星光有来处，大概就是这一次抬眼。',body:'远处的光穿过漫长时间才抵达这里，而镜头把短暂的一瞬，变成可以反复打开的宇宙。',photos:['星点落在夜幕，像未说完的愿望。','抬眼的瞬间，连遥远也有了回音。','微光沿着轮廓游走，梦境终于有了形状。','把最后一点星尘留给归途。'],cards:{common:'拾起一颗小小星屑，放进收藏册。',rare:'愿望没有熄灭，只是藏进了眼底。',special:'这一瞬像星河偏航，只为落在你身上。',hidden:'宇宙深处的未公开坐标，只向少数人闪烁。'}},
 {keys:['午后','阳光','晨','日出'],cover:'光落下来的时候，平凡的一天也值得被命名。',body:'没有盛大的情节，只有窗边的光、轻轻经过的风，以及一个刚好被记住的下午。',photos:['阳光在窗沿停留，像迟到却恰好的问候。','风翻过一页日记，日子便有了新的章节。','没有刻意安排的笑意，反而最接近真实。','午后慢慢变长，连告别也不必着急。'],cards:{common:'把普通日子里最亮的一秒留下。',rare:'阳光偏爱经过的地方，也偏爱这一眼。',special:'寻常时刻被认真收藏，便有了特别的名字。',hidden:'这一天没有第二次，幸好有人替它按下快门。'}},
 {keys:['城市','散步','街','咖啡','玻璃'],cover:'城市一直向前，而镜头为你留住了慢下来的几秒。',body:'街角、橱窗与行人都在继续自己的故事。只有这一帧，愿意把目光停在你身上。',photos:['橱窗映出另一座城市，也映出不经意的自己。','街角的风很轻，像有人把匆忙悄悄按下暂停。','咖啡香散开时，故事刚好翻到值得珍藏的一页。','人潮向前，你在镜头里拥有自己的安静。'],cards:{common:'城市很大，先收藏这一处温柔。',rare:'在人海之中，仍有一眼值得被记住。',special:'街灯亮起的一刻，平凡忽然有了电影感。',hidden:'城市档案中未公开的一帧，只留给懂得停步的人。'}}
];
function editorialFor(conceptName,kind,index=0,rarity='common'){
 const name=String(conceptName||'');const theme=EDITORIAL_THEMES.find(t=>t.keys.some(k=>name.includes(k)))||EDITORIAL_THEMES[7];
 if(kind==='cover')return {label:'专辑题辞',quote:theme.cover,body:theme.body};
 if(kind==='photo'){const quote=theme.photos[index%theme.photos.length];return {label:`内页题记 · PHOTO ${String(index+1).padStart(2,'0')}`,quote,body:'影像之外，也为这一刻留下一行注释。'};}
 const cardQuote=theme.cards[rarity]||theme.cards.common;
 return {label:`${RARITIES.find(x=>x.key===rarity)?.label||'普通'}收藏题辞`,quote:cardQuote,body:rarity==='hidden'?'未公开的光影，只在揭晓的瞬间出现。':'每一张小卡，都是这段故事的一枚书签。'};
}
const CONCEPTS={
 standard:[['午后留白','窗边阳光、浅色针织与安静的午后，像一封没有寄出的信。'],['城市散步','微风街道、咖啡店与不经意的抓拍，记录普通日子里的心动。'],['柔软日记','低饱和室内光线、生活化穿搭与亲密自然的镜头。'],['雨天来信','雨窗、透明伞与微湿街景，安静又带一点电影感。'],['海盐假日','海边晨光、白衬衫与轻松的度假氛围。']],
 limited:[['午夜放映','午夜影院、复古闪光灯与电影海报般的光影。'],['冬日来信','冷空气、围巾、暖色室内与冬日街头的胶片感。'],['玻璃花房','玻璃温室、植物与柔和漫射光，清透而梦幻。'],['蓝调时刻','日落后的蓝色时刻、城市灯光与克制的情绪。'],['复古游园','复古游乐园、旋转木马与带颗粒感的彩色胶片。']],
 special:[['月光收藏','月光、银色细节与夜色中的精致时装大片。'],['白色协奏曲','纯白空间、干净剪裁与高级时尚杂志的视觉语言。'],['花影剧场','花束、舞台光影与优雅戏剧化的构图。'],['星尘来信','深色背景、细碎星光与梦境般的摄影氛围。'],['晨雾花园','清晨薄雾、花园小径与柔和的自然光。']],
 secret:[['未公开档案','神秘暗调、隐藏镜头与私人影像档案的氛围。'],['零点之后','深夜室内、城市霓虹与电影剧照般的独特构图。'],['只此一夜','高级黑、微弱轮廓光与只出现一次的夜色场景。'],['秘密花园','隐藏花园、月下植物与带有故事感的梦幻画面。']]
};
let dbPromise=null,tab='store',people=[],selectedPersonId='',selectedType='standard',concept=null,busy=false,toastTimer=0,objectUrls=[],activeUnbox=null,activeBuildAlbumId='';
const ODDS=Object.freeze({...DEFAULT_ODDS});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=prefix=>prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
const clone=o=>JSON.parse(JSON.stringify(o));
const notify=s=>{const el=$('arToast');if(!el)return;el.textContent=String(s||'');el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3200)};
function openDB(){if(dbPromise)return dbPromise;dbPromise=new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const d=req.result;for(const name of Object.values(STORE))if(!d.objectStoreNames.contains(name))d.createObjectStore(name,{keyPath:name==='meta'?'key':'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('无法打开专辑收藏数据库'));req.onblocked=()=>reject(new Error('专辑数据库正在被其他页面占用，请关闭其他 LOVE RECORD 页面后重试'))});return dbPromise}
async function getOne(store,key){const db=await openDB();return new Promise((resolve,reject)=>{const req=db.transaction(store,'readonly').objectStore(store).get(key);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)})}
async function getAll(store){const db=await openDB();return new Promise((resolve,reject)=>{const req=db.transaction(store,'readonly').objectStore(store).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error)})}
async function put(store,value){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(value);tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error||new Error('保存失败'));tx.onabort=()=>reject(tx.error||new Error('保存中断'))})}
async function remove(store,key){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).delete(key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function releaseObjectUrls(){for(const url of objectUrls)try{URL.revokeObjectURL(url)}catch{}objectUrls=[]}
function srcFor(asset){if(!asset)return'';if(asset.blob instanceof Blob){const u=URL.createObjectURL(asset.blob);objectUrls.push(u);return u}return String(asset.url||'')}
async function imageTag(assetId,cls=''){const asset=await getOne(STORE.assets,assetId);const src=srcFor(asset);return src?`<img class="${cls}" src="${esc(src)}" alt="" loading="lazy">`:'<div class="ar-cover-placeholder">✦</div>'}
function randomConcept(type,avoid=''){const list=CONCEPTS[type]||CONCEPTS.standard;let available=list.filter(x=>x[0]!==avoid);if(!available.length)available=list;const choice=available[Math.floor(Math.random()*available.length)];return {title:choice[0],description:choice[1],outfit:''}}
function setTab(next){tab=next;document.querySelectorAll('.ar-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));render().catch(e=>notify('读取失败：'+e.message))}
function personById(id){return people.find(p=>String(p.id)===String(id))||null}
function personAvatar(p){let meta={};try{meta=host().chatMeta?.(String(p?.id||''))||{}}catch{}return meta.avatar||p?.avatar||p?.avatarUrl||p?.image||p?.photo||''}
async function getPeople(){try{if(host().__lrChatStorageReady)await host().__lrChatStorageReady}catch{}let list=[];try{list=host().__LOVE_RECORD_GET_PEOPLE?.()||[]}catch{}if(Array.isArray(list)&&list.length)return list;for(const key of ['yanyan-love-settings-v5','love-record-people-recovery-v1']){try{const data=JSON.parse(localStorage.getItem(key)||'null');const arr=Array.isArray(data)?data:data?.people;if(Array.isArray(arr)&&arr.length)return arr}catch{}}try{const req=indexedDB.open('love-record-contact-db-v1');const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});const items= db.objectStoreNames.contains('people')?await new Promise(resolve=>{const r=db.transaction('people','readonly').objectStore('people').getAll();r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>resolve([])}):[];db.close();if(items.length)return items}catch(e){console.warn('[ALBUM ROOM] contacts unavailable',e)}return []}
async function readImageConfig(){let saved={};try{const req=indexedDB.open('lr-moments-db-v1');const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});if(db.objectStoreNames.contains('meta')){const row=await new Promise(resolve=>{const r=db.transaction('meta','readonly').objectStore('meta').get('profile');r.onsuccess=()=>resolve(r.result?.value||{});r.onerror=()=>resolve({})});saved={...row}}db.close()}catch(e){console.warn('[ALBUM ROOM] Moments API settings DB read failed',e)}try{const local=JSON.parse(localStorage.getItem('lr-moments-settings-v1')||'{}');if(local&&typeof local==='object')saved={...saved,...local}}catch{}return {base:String(saved.imageApiBase||'').trim().replace(/\/+$/,''),key:String(saved.imageApiKey||'').trim(),model:String(saved.imageModel||'').trim()}}
async function readCharacterAssets(id){if(!id)return {prompt:'',reference:''};let prompt='',reference='';try{const m=host().chatMeta?.(String(id));prompt=String(m?.imagePrompt||'').trim()}catch{}try{const req=indexedDB.open('love-record-extra-v1');const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});if(db.objectStoreNames.contains('assets')){if(!prompt){const saved=await new Promise(resolve=>{const r=db.transaction('assets','readonly').objectStore('assets').get('prompt:'+String(id));r.onsuccess=()=>resolve(r.result?.value||'');r.onerror=()=>resolve('')});prompt=String(saved||'')}reference=await new Promise(resolve=>{const r=db.transaction('assets','readonly').objectStore('assets').get('ref:'+String(id));r.onsuccess=()=>resolve(r.result?.value||'');r.onerror=()=>resolve('')})}db.close()}catch(e){console.warn('[ALBUM ROOM] contact image assets read failed',e)}if(!prompt){try{prompt=localStorage.getItem('lr-chat-image-prompt-v1:'+String(id))||''}catch{}}return {prompt:String(prompt||''),reference:typeof reference==='string'?reference:''}}
async function toBlob(src){if(src instanceof Blob)return src;const s=String(src||'').trim();if(!s)throw new Error('缺少图片参考资料');const response=await fetch(s);if(!response.ok)throw new Error('读取参考图失败（HTTP '+response.status+'）');const blob=await response.blob();if(!blob.size)throw new Error('参考图片内容为空');return blob}
function extension(mime){return mime.includes('webp')?'webp':mime.includes('jpeg')||mime.includes('jpg')?'jpg':mime.includes('png')?'png':'png'}
async function callImage(api,prompt,referenceBlobs=[],outputSize='1024x1536'){const base=api.base;if(!base||!api.key)throw new Error('尚未配置独立生图 API。请先到朋友圈 → 我的设置，填写并保存生图 API。');let response;
 if(referenceBlobs.length){const form=new FormData();if(api.model)form.append('model',api.model);form.append('prompt',prompt);form.append('size',outputSize);for(let i=0;i<referenceBlobs.length;i++){const blob=referenceBlobs[i];const file=new File([blob],`album-reference-${i+1}.${extension(blob.type||'image/png')}`,{type:blob.type||'image/png'});form.append(referenceBlobs.length>1?'image[]':'image',file)}response=await fetch(base+'/images/edits',{method:'POST',headers:{Authorization:'Bearer '+api.key},body:form})}
 else{response=await fetch(base+'/images/generations',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+api.key},body:JSON.stringify({model:api.model||undefined,prompt,n:1,size:outputSize})})}
 const raw=await response.text();if(!response.ok)throw new Error('生图 API HTTP '+response.status+'：'+raw.slice(0,220));let data;try{data=JSON.parse(raw).data?.[0]}catch{throw new Error('生图 API 返回格式不是有效 JSON')};if(data?.b64_json){const binary=atob(data.b64_json),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return new Blob([bytes],{type:'image/png'})}if(data?.url){try{return await toBlob(data.url)}catch(e){throw new Error('图片已返回，但浏览器无法读取图片文件以保存专辑或延伸参考：'+e.message+'。请确认生图中转站返回的图片链接允许跨域读取，或改用 b64_json 返回模式。')}}throw new Error('生图 API 没有返回图片 data[0].url 或 data[0].b64_json')}
function characterPrompt(person,assets){return [assets.prompt,`角色姓名：${person?.name||'LOVE RECORD 联系人'}。必须保持同一人物的身份、五官、发型与外貌特征，不得擅自改变人物。`].filter(Boolean).join('\n\n')}
function albumKey(personId,type,conceptName,conceptDescription='',outfitDescription=''){
 const base=[String(personId),type,String(conceptName)].join('::');
 const builtin=(CONCEPTS[type]||[]).find(x=>x[0]===String(conceptName));
 const description=String(conceptDescription||'').trim(),outfit=String(outfitDescription||'').trim();
 // Keep legacy IDs for untouched built-in concepts so existing albums remain reusable.
 if(!outfit&&builtin&&description===builtin[1])return base;
 return base+'::custom::'+description+'::'+outfit;
}
function stableId(key){let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619)}return 'album-'+(h>>>0).toString(36)}
async function findAlbum(personId,type,conceptName,conceptDescription='',outfitDescription=''){const key=albumKey(personId,type,conceptName,conceptDescription,outfitDescription);return getOne(STORE.albums,stableId(key))}
function generationPrompts(type,conceptName,conceptDescription,person,assets,assignedCardDefs=CARD_DEFS,outfitDescription=''){
 const identity=characterPrompt(person,assets);
 const base=`专辑主题「${conceptName}」：${conceptDescription}。全套视觉保持同一套色彩、造型与摄影美学。高品质亚洲流行音乐专辑视觉，细腻真实摄影。不要拼贴、不要分屏、不要水印、不要可读文字、不要 Logo。`;
 const outfit=String(outfitDescription||'').trim();
 const outfitRule=outfit?`CHAR 本张专辑专属服装设定（用户自定义，优先遵循）：${outfit}。从专辑封面、全部写真到全部小卡，必须保持这套服装的核心款式、主色、材质与关键配饰一致；不得擅自换装、改变服装主题或加入冲突单品。允许服装随姿势自然产生褶皱与动态，但整体造型必须一致。`:`CHAR 本张专辑服装设定：请根据专辑主题「${conceptName}」设计一套完整、精致且适合角色气质的专属造型，并让封面、全部写真与全部小卡保持相同的核心款式、主色、材质与关键配饰，不得无故换装。`;
 const cover=[identity,base,outfitRule,'生成一张正式唱片专辑封面主视觉。单人主角，完整且精致的纵向 3:4 构图，封面级打光，画面具有专辑主视觉的辨识度。'].filter(Boolean).join('\n\n');
 const photoBase=base+' 写真必须为横向 4:3 landscape 构图，画面宽度大于高度，像高品质唱片写真集的横版内页。';
 const photoScenes=[
  '第一组：柔和的半身肖像，人物自然看向镜头以外，突出服装质感与人物神态。',
  '第二组：人物在主题场景中自然走动或停留，采用具有空间感的中景构图。',
  '第三组：人物与场景中的细节产生互动，捕捉轻松、不刻意的瞬间。',
  '第四组：近距离人物特写，以光线和表情呈现更私人的情绪。',
  '第五组：更有时尚杂志感的全身造型照，姿势舒展，环境层次丰富。',
  '第六组：不同机位的电影感抓拍，保留自然动作和真实摄影质感。',
  '第七组：人物处于主题空间的另一处环境，构图留白，呈现故事延续。',
  '第八组：低角度或侧面视角的造型照片，强调轮廓、服饰与氛围。',
  '第九组：带有环境光影的近景照片，表情放松，避免重复前面姿势。',
  '第十组：整套专辑的收束画面，具有纪念感但不重复封面构图。'
 ];
 const photos=Array.from({length:TYPES[type]?.photos||4},(_,index)=>{
  const scene=photoScenes[index]||`第 ${index+1} 组：在相同主题下采用不同姿势、镜头距离和环境细节，避免重复已有写真。`;
  const prompt=[identity,photoBase,outfitRule,`生成这张专辑内页写真的第 ${index+1} 张独立照片。${scene}必须是横向 4:3（宽:高=4:3）画幅，主体与关键细节完整位于画面内，不要竖版构图。必须与封面及其他写真有明显区别，人物身份、外貌与指定服装保持一致。这是一张完整单张照片，不要排版拼贴。`].join('\n\n');
  return {index,scene,prompt,editorial:editorialFor(conceptName,'photo',index),status:'pending',assetId:'',previewAssetId:''};
 });
 const cardScenes={
  common:'基础款收藏小卡：自然亲切的半身肖像，柔和日常光线，画面干净，人物神态放松。',
  rare:'稀有款收藏小卡：精致的近景或半身时尚肖像，采用有层次的轮廓光与细腻材质，高级杂志质感，具有纪念版的完成度。',
  special:'特别款收藏小卡：高定时尚大片式艺术肖像，构图大胆而优雅，加入主题象征物、精巧配饰与电影级光影，画面具有强烈的收藏价值。',
  hidden:'隐藏典藏卡：必须呈现整套专辑中最惊艳、最具稀缺感的压轴视觉。打造梦境般的超现实电影场景，层叠的体积光、细碎星尘或晶莹雨雾、深邃背景与精致冷暖对照，服装与发丝带有高级材质细节；人物姿态自然却极具表现力，眼神富有故事感，构图像奢侈品牌限量典藏画册的封面。氛围神秘、空灵、华丽但克制，细节丰富、光影通透，绝不廉价、绝不普通日常抓拍。'
 };
 const cards=assignedCardDefs.map(def=>{
  const rarity=def.rarity||randomRarity();
  const rarityName=RARITIES.find(x=>x.key===rarity)?.label||'普通';
  const scene=cardScenes[rarity]||cardScenes.common;
  const hiddenExtra=rarity==='hidden'?'采用具有唯一性的场景与服装细节，绝不可与封面或其他小卡重复；画面要有隐藏典藏、最终揭晓的压轴感。':'保持精致、自然且与本专辑统一的视觉。';
  const prompt=[identity,base,outfitRule,`生成收藏小卡 CARD ${def.suffix} 的独立卡面照片。卡片稀有度：${rarityName}。${scene}${hiddenExtra}人物为主体，适合裁切成 3:4 直式收藏卡，姿势及镜头与封面不同。必须遵循用户指定服装设定并与本专辑其他素材保持一致。卡面设计精致、留白适度，不要生成文字、编号或 Logo（编号会由应用显示）。`].join('\n\n');
  return {...def,rarity,name:rarityName+'卡',scene,prompt,editorial:editorialFor(conceptName,'card',0,rarity),rarityAssigned:true,status:'pending',assetId:'',previewAssetId:'',cardId:''};
 });
 return {cover,photos,cards};
}
async function ensurePromptItems(album,person,assets){
 const oldPhotos=Array.isArray(album.photoItems)?album.photoItems:[];
 const oldCards=Array.isArray(album.cardItems)?album.cardItems:[];const savedCards=await getAll(STORE.cards);
 const assignedDefs=CARD_DEFS.map(def=>{
  const old=oldCards.find(x=>x.suffix===def.suffix)||{};const stored=savedCards.find(x=>x.albumId===album.id&&x.suffix===def.suffix);
  const alreadyGenerated=!!(old.assetId||old.previewAssetId||old.cardId||stored);
  const rarity=alreadyGenerated?(old.rarity||stored?.rarity||randomRarity()):(old.rarityAssigned?(old.rarity||randomRarity()):randomRarity());
  return {...def,rarity,rarityAssigned:true};
 });
 const pack=generationPrompts(album.type,album.concept,album.conceptDescription,person,assets,assignedDefs,album.outfitDescription||'');
 album.coverEditorial=album.coverEditorial||editorialFor(album.concept,'cover');
 album.photoItems=pack.photos.map((fresh,i)=>{
  const old=oldPhotos[i]||{};const legacyId=album.photoAssetIds?.[i]||'';const assetId=old.assetId||legacyId||'';const generated=!!(assetId||old.previewAssetId);
  return {...fresh,...old,index:i,assetId,previewAssetId:old.previewAssetId||'',status:assetId?'saved':(old.previewAssetId?'preview':'pending'),scene:generated?(old.scene||fresh.scene):fresh.scene,prompt:generated?(old.prompt||fresh.prompt):fresh.prompt,editorial:old.editorial||fresh.editorial};
 });
 album.cardItems=pack.cards.map(fresh=>{
  const old=oldCards.find(x=>x.suffix===fresh.suffix)||{};
  const card=savedCards.find(x=>x.albumId===album.id&&x.suffix===fresh.suffix);
  const cardId=old.cardId||card?.id||'';const assetId=old.assetId||card?.assetId||'';const generated=!!(cardId||assetId||old.previewAssetId||card);
  const rarity=generated?(old.rarity||card?.rarity||fresh.rarity):fresh.rarity;
  const freshForRarity=rarity===fresh.rarity?fresh:generationPrompts(album.type,album.concept,album.conceptDescription,person,assets,[{suffix:fresh.suffix,rarity}],album.outfitDescription||'').cards[0];
  return {...freshForRarity,...old,rarity,name:RARITIES.find(x=>x.key===rarity)?.label+'卡',rarityAssigned:true,cardId,assetId,previewAssetId:old.previewAssetId||'',status:(cardId&&assetId)?'saved':(old.previewAssetId?'preview':'pending'),scene:generated?(old.scene||card?.scene||freshForRarity.scene):freshForRarity.scene,prompt:generated?(old.prompt||freshForRarity.prompt):freshForRarity.prompt,editorial:old.editorial||card?.editorial||freshForRarity.editorial};
 });
 album.promptVersion=4;
}
async function makeOrResumeAlbum(){
 if(busy)return;
 const person=personById(selectedPersonId);if(!person){notify('请先选择一位 LOVE RECORD 联系人');return}
 const title=String($('arConceptTitle')?.value??concept?.title??'').trim();
 let description=String($('arConceptDescription')?.value??concept?.description??'').trim();
 const outfitDescription=String($('arOutfitDescription')?.value??concept?.outfit??'').trim();
 if(!title){notify('请填写专辑概念名称。');return}
 if(!description)description=`围绕「${title}」自由延展专辑视觉，结合角色气质、场景氛围与本次服装设定进行创作。`;
 concept={...(concept||{}),title,description,outfit:outfitDescription,custom:true};
 const key=albumKey(person.id,selectedType,title,description,outfitDescription),id=stableId(key);let album=await getOne(STORE.albums,id);
 if(album?.generationState==='generating'){notify('专辑封面正在生成中，请稍候。');return}
 if(!album){album={id,key,personId:String(person.id),personName:String(person.name||'联系人'),type:selectedType,concept:title,conceptDescription:description,outfitDescription,createdAt:Date.now(),updatedAt:Date.now(),generationState:'draft',coverAssetId:'',photoAssetIds:[],cardIds:[],photoItems:[],cardItems:[],failureMessage:''};await put(STORE.albums,album)}
 else{album.conceptDescription=description;album.outfitDescription=outfitDescription;await updateAlbum(album)}
 const personAssets=await readCharacterAssets(person.id);
 await ensurePromptItems(album,person,personAssets);await updateAlbum(album);
 if(!album.coverAssetId){
  const api=await readImageConfig();if(!api.base||!api.key){notify('还没有配置生图 API。请先到朋友圈 → 我的设置填写并保存独立生图 API。');return}
  busy=true;const btn=$('arBuildButton');if(btn)btn.disabled=true;
  try{
   let reference=null;if(personAssets.reference)reference=await toBlob(personAssets.reference);
   const promptPack=generationPrompts(album.type,album.concept,album.conceptDescription,person,personAssets,CARD_DEFS,album.outfitDescription||'');
   album.coverPrompt=promptPack.cover;album.promptSettings={concept:album.concept,description:album.conceptDescription,outfit:album.outfitDescription||''};album.generationState='generating';album.failureMessage='';await updateAlbum(album);
   setProgress(0,1,'正在生成专辑封面 · 本步骤仅调用生图 API 1 次');
   const blob=await callImage(api,promptPack.cover,reference?[reference]:[]);
   album.coverAssetId=await saveAsset(album.id,'cover',0,blob);album.generationState='prepared';album.coverCompletedAt=Date.now();
   await ensurePromptItems(album,person,personAssets);await updateAlbum(album);
   notify('专辑封面已生成；自定义概念与服装设定已应用到写真和小卡 Prompt。');
  }catch(e){album.generationState='failed';album.failureMessage=e.message||String(e);await updateAlbum(album);notify('封面生成失败：'+album.failureMessage);return}
  finally{busy=false;if(btn&&btn.isConnected)btn.disabled=false}
 }else{
  if(!album.coverPrompt){const pack=generationPrompts(album.type,album.concept,album.conceptDescription,person,personAssets,CARD_DEFS,album.outfitDescription||'');album.coverPrompt=pack.cover}
  album.generationState=album.cardIds?.length?'ready':'prepared';await updateAlbum(album);
 }
 activeBuildAlbumId=album.id;tab='store';await render();
}
async function generateOneImage(kind,index){
 if(busy)return;const album=await getOne(STORE.albums,activeBuildAlbumId);if(!album)return;
 const items=kind==='photo'?album.photoItems:album.cardItems;const item=items?.[index];if(!item)return;
 if(item.status==='saved'){notify('这张图片已经保存，无需重复生成。');return}
 const api=await readImageConfig();if(!api.base||!api.key){notify('请先配置独立生图 API。');return}
 const cover=await getOne(STORE.assets,album.coverAssetId);if(!cover?.blob){notify('没有找到专辑封面，请先重新制作封面。');return}
 busy=true;try{
  const personAssets=await readCharacterAssets(album.personId);const refs=[cover.blob];if(personAssets.reference)refs.push(await toBlob(personAssets.reference));
  notify(`正在生成${kind==='photo'?'写真':'小卡'} ${kind==='photo'?index+1:item.suffix}…`);
  let blob=await callImage(api,item.prompt,refs,kind==='photo'?'1536x1024':'1024x1536');if(kind==='photo')blob=await cropBlobToRatio(blob,4/3);
  if(item.previewAssetId)await remove(STORE.assets,item.previewAssetId);
  item.previewAssetId=await saveAsset(album.id,kind+'-preview',index,blob);item.status='preview';await updateAlbum(album);
  notify('图片生成完成，可以预览并决定是否保存。');
 }catch(e){notify('图片生成失败：'+(e.message||String(e)))}
 finally{busy=false;await renderStudioView()}
}
async function saveOneImage(kind,index){
 const album=await getOne(STORE.albums,activeBuildAlbumId);if(!album)return;const items=kind==='photo'?album.photoItems:album.cardItems;const item=items?.[index];if(!item?.previewAssetId)return notify('请先生成并预览图片。');
 const asset=await getOne(STORE.assets,item.previewAssetId);if(!asset?.blob)return notify('预览图片已不存在，请重新生成。');
 asset.kind=kind;if(kind==='photo'){asset.blob=await cropBlobToRatio(asset.blob,4/3);asset.mime=asset.blob.type||asset.mime||'image/jpeg';asset.ratioVersion=1}else asset.ratioVersion=asset.ratioVersion||0;asset.savedAt=Date.now();await put(STORE.assets,asset);
 item.assetId=asset.id;item.previewAssetId='';item.status='saved';
 if(kind==='photo'){
  album.photoAssetIds=Array.isArray(album.photoAssetIds)?album.photoAssetIds:[];album.photoAssetIds[index]=asset.id;
 }else{
  let card=await getOne(STORE.cards,item.cardId);
  if(!card){card={id:uid('card'),albumId:album.id,assetId:asset.id,suffix:item.suffix,rarity:item.rarity,name:item.name,editorial:item.editorial,scene:item.scene,prompt:item.prompt,createdAt:Date.now()};await put(STORE.cards,card);item.cardId=card.id;album.cardIds=Array.isArray(album.cardIds)?album.cardIds:[];if(!album.cardIds.includes(card.id))album.cardIds.push(card.id)}
  else{card.assetId=asset.id;card.editorial=item.editorial||card.editorial;card.scene=item.scene||card.scene;card.prompt=item.prompt||card.prompt;await put(STORE.cards,card)}
 }
 album.generationState=album.cardIds?.length?'ready':'prepared';await updateAlbum(album);notify(`${kind==='photo'?'写真':'小卡'}已保存到收藏室。`);await renderStudioView();
}
async function renderStudioView(){releaseObjectUrls();const view=$('arView');if(view)view.innerHTML=await renderStudio();}
async function finishAlbum(){const album=await getOne(STORE.albums,activeBuildAlbumId);if(!album)return;
 if(!album.cardIds?.length){notify('至少保存一款小卡，才能将专辑加入「我的专辑」。');return}
 album.generationState='ready';album.completedAt=album.completedAt||Date.now();await updateAlbum(album);await createCopy(album);activeBuildAlbumId='';notify('专辑已加入「我的专辑」，写真与小卡可继续留在制作台逐张补齐。');await setTab('albums');
}
async function cropBlobToRatio(blob,ratio=4/3){
 if(!blob||!window.createImageBitmap)return blob;
 let bitmap;try{bitmap=await createImageBitmap(blob)}catch{return blob}
 try{
  const sourceRatio=bitmap.width/bitmap.height;let sx=0,sy=0,sw=bitmap.width,sh=bitmap.height;
  if(sourceRatio>ratio){sw=Math.round(bitmap.height*ratio);sx=Math.round((bitmap.width-sw)/2)}else if(sourceRatio<ratio){sh=Math.round(bitmap.width/ratio);sy=Math.round((bitmap.height-sh)/2)}
  const canvas=document.createElement('canvas');canvas.width=sw;canvas.height=sh;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,sx,sy,sw,sh,0,0,sw,sh);
  return await new Promise(resolve=>canvas.toBlob(out=>resolve(out||blob),'image/jpeg',.94));
 }finally{bitmap.close?.()}
}
async function normalizePhotoAsset(assetId){const asset=await getOne(STORE.assets,assetId);if(!asset?.blob)return asset;if(asset.ratioVersion===1)return asset;asset.kind='photo';asset.blob=await cropBlobToRatio(asset.blob,4/3);asset.mime=asset.blob.type||asset.mime||'image/jpeg';asset.ratioVersion=1;asset.updatedAt=Date.now();await put(STORE.assets,asset);return asset}
async function saveAsset(albumId,kind,index,blob){const id=uid('asset');await put(STORE.assets,{id,albumId,kind,index,blob,mime:blob.type||'image/png',ratioVersion:String(kind).startsWith('photo')?1:0,createdAt:Date.now()});return id}
function cleanDownloadName(name){return String(name||'LOVE_RECORD_ALBUM').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').replace(/\s+/g,'_').slice(0,90)||'LOVE_RECORD_ALBUM'}
async function downloadAsset(assetId,fileName){
 const asset=await getOne(STORE.assets,assetId);if(!asset)return notify('找不到这张图片，请重新打开收藏室。');let blob=asset.blob;
 if(!(blob instanceof Blob)&&asset.url){try{blob=await toBlob(asset.url)}catch(e){return notify('无法下载图片：'+e.message)}}
 if(!(blob instanceof Blob)||!blob.size)return notify('图片文件暂时不可用。');
 if(String(asset.kind||'').startsWith('photo')&&asset.ratioVersion!==1){const normalized=await normalizePhotoAsset(assetId);blob=normalized?.blob||blob}
 const ext=extension(blob.type||asset.mime||'image/png');const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=cleanDownloadName(fileName)+'.'+ext;a.rel='noopener';a.style.position='fixed';a.style.left='-9999px';document.body.appendChild(a);
 try{a.click();notify('已开始下载，可在手机的「下载」文件夹中查看。')}catch(e){try{window.open(url,'_blank','noopener')}catch{}notify('浏览器未能直接下载，请长按打开的图片保存。')}
 a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function updateAlbum(album){album.updatedAt=Date.now();await put(STORE.albums,album)}
async function createCopy(album){const copy={id:uid('copy'),albumId:album.id,status:'sealed',createdAt:Date.now(),openedAt:0,cardId:'',duplicate:false};await put(STORE.copies,copy);return copy}
function setProgress(done,total,message){const bar=$('arProgressFill'),label=$('arStatus');if(bar)bar.style.width=Math.round((done/Math.max(1,total))*100)+'%';if(label)label.textContent=message}
async function buildOrBuy(){return makeOrResumeAlbum()}
function rarityLabel(key){return RARITIES.find(x=>x.key===key)?.label||'普通'}
function promptItemHtml(kind,item,index){
 const saved=item.status==='saved';const preview=item.status==='preview';const currentAsset=saved?item.assetId:(preview?item.previewAssetId:'');
 return (async()=>{
  const image=currentAsset?await imageTag(currentAsset,`ar-item-image ${kind==='photo'?'ar-photo-image':'ar-card-image'}`):'';
  const title=kind==='photo'?`PHOTO ${String(index+1).padStart(2,'0')}`:`CARD ${item.suffix} · ${rarityLabel(item.rarity)}`;
  const editorial=(saved||preview)&&item.editorial?`<div class="ar-editorial"><span>${esc(item.editorial.label||'题记')}</span><p>「${esc(item.editorial.quote||'')}」</p></div>`:'';
  const download=currentAsset?`<button class="ar-outline ar-download-button" data-download-asset="${esc(currentAsset)}" data-filename="LR_${kind==='photo'?'PHOTO':'CARD'}_${String(index+1).padStart(2,'0')}_${esc(item.suffix||'')}">下载到手机</button>`:'';
  const actions=saved?`<div class="ar-item-actions"><div class="ar-item-state saved">✓ 已保存至${kind==='photo'?'写真收藏':'小卡收藏册'}</div>${download}</div>`:preview?`<div class="ar-item-actions">${download}<button class="ar-primary ar-small-primary" data-save-kind="${kind}" data-index="${index}" type="button">保存到收藏室</button><button class="ar-outline" data-generate-kind="${kind}" data-index="${index}" type="button">重新生成</button></div>`:`<button class="ar-primary ar-small-primary" data-generate-kind="${kind}" data-index="${index}" type="button">生成这张${kind==='photo'?'写真':'小卡'}</button>`;
  return `<article class="ar-card ar-prompt-card"><div class="ar-prompt-card-head"><div><b>${title}</b><small>${saved?'已收藏':preview?'待确认保存':'尚未生成图片'}</small></div>${saved?'<span class="ar-status-pill is-saved">已保存</span>':preview?'<span class="ar-status-pill is-preview">预览中</span>':'<span class="ar-status-pill">待生成</span>'}</div>${image?`<div class="ar-item-preview">${image}</div>`:''}${editorial}<details class="ar-scene-details"><summary>查看场景文字与生图 Prompt</summary><p class="ar-scene-text">${esc(item.scene||'')}</p><pre>${esc(item.prompt||'')}</pre></details>${actions}</article>`;
 })();
}
async function renderStudio(){
 const album=await getOne(STORE.albums,activeBuildAlbumId);if(!album)return '<div class="ar-empty"><b>没有找到这张专辑</b></div>';
 if(album.promptVersion<4||!Array.isArray(album.photoItems)||album.photoItems.length!==(TYPES[album.type]?.photos||4)||!Array.isArray(album.cardItems)||album.cardItems.length!==CARD_DEFS.length){
  const person=personById(album.personId)||{id:album.personId,name:album.personName};const assets=await readCharacterAssets(album.personId);await ensurePromptItems(album,person,assets);await updateAlbum(album);
 }
 const cover=await imageTag(album.coverAssetId,'ar-studio-cover');let photos='',cards='';
 for(let i=0;i<(album.photoItems||[]).length;i++)photos+=await promptItemHtml('photo',album.photoItems[i],i);
 for(let i=0;i<(album.cardItems||[]).length;i++)cards+=await promptItemHtml('card',album.cardItems[i],i);
 const savedCards=(album.cardItems||[]).filter(x=>x.status==='saved').length,savedPhotos=(album.photoItems||[]).filter(x=>x.status==='saved').length;
 return `<div class="ar-studio"><button class="ar-outline ar-studio-back" id="arStudioBack" type="button">‹ 返回专辑商店</button><section class="ar-card ar-studio-cover-panel">${cover}<div><span class="ar-kicker">ALBUM COVER · SAVED</span><h2>${esc(album.personName)} · ${esc(album.concept)}</h2><p>${esc(TYPES[album.type]?.label||'虚拟专辑')} · 封面已生成并保存</p><div class="ar-editorial ar-cover-editorial"><span>${esc(album.coverEditorial?.label||'专辑题辞')}</span><p>「${esc(album.coverEditorial?.quote||'')}」</p><small>${esc(album.coverEditorial?.body||'')}</small></div>${album.outfitDescription?`<p class="ar-muted">本次服装设定：${esc(album.outfitDescription)}</p>`:''}<details class="ar-scene-details ar-cover-prompt-details"><summary>查看专辑封面生图 Prompt</summary><pre>${esc(album.coverPrompt||'')}</pre></details><div class="ar-cover-download"><button class="ar-outline" data-download-asset="${esc(album.coverAssetId)}" data-filename="LR_ALBUM_COVER_${esc(album.personName)}_${esc(album.concept)}">下载封面到手机</button></div><p class="ar-muted">写真与小卡的文字 Prompt 已准备完成。点开每一项查看场景，再决定是否单独调用生图 API。除了封面外，不会自动生成任何图片。</p><div class="ar-studio-summary">已保存写真 ${savedPhotos}/${album.photoItems?.length||0} · 已保存小卡 ${savedCards}/${album.cardItems?.length||0}</div></div></section><div class="ar-section-head"><div><h2>专辑写真</h2><p>每张写真独立生成、预览与保存，不需要一次全部生成。</p></div></div><div class="ar-prompt-list">${photos}</div><div class="ar-section-head"><div><h2>收藏小卡</h2><p>小卡卡面只在你点击生成时调用 API；重复抽中已保存的小卡会直接复用原图。</p></div></div><div class="ar-prompt-list">${cards}</div><div class="ar-studio-finish"><p>至少保存一款小卡后，即可把这张专辑加入「我的专辑」并开始拆封。写真和其他小卡之后也可以继续补齐。</p><button class="ar-primary" id="arFinishAlbum" type="button" ${savedCards?'':'disabled'}>完成并加入我的专辑</button>${album.generationState==='ready'?`<button class="ar-outline" data-action="repurchase" data-id="${esc(album.id)}" type="button">重复购买这张专辑</button>`:''}</div></div>`;
}
async function renderStore(){
 const type=TYPES[selectedType],p=personById(selectedPersonId);
 const charOptions=people.map(x=>`<option value="${esc(x.id)}" ${String(x.id)===String(selectedPersonId)?'selected':''}>${esc(x.name||'未命名联系人')}</option>`).join('');
 let existing=null;
 if(p&&concept)existing=await findAlbum(p.id,selectedType,concept.title,concept.description,concept.outfit||'');
 let cover='';if(existing?.coverAssetId)cover=await imageTag(existing.coverAssetId,'ar-cover');
 const allAlbums=await getAll(STORE.albums),products=allAlbums.filter(a=>a.coverAssetId).sort((a,b)=>b.createdAt-a.createdAt).slice(0,8);
 let productHtml='';
 for(const a of products){
  const im=await imageTag(a.coverAssetId,'ar-cover'),copies=(await getAll(STORE.copies)).filter(c=>c.albumId===a.id).length;
  productHtml+=`<article class="ar-card ar-product">${im}<h3>${esc(a.concept)} · ${esc(a.personName)}</h3><p>${esc(TYPES[a.type]?.label||a.type)} · 已拥有 ${copies} 张<br>${a.generationState==='ready'?'可拆封':'素材制作中'}</p><div class="ar-product-actions"><button class="ar-mini-button" data-download-asset="${esc(a.coverAssetId)}" data-filename="LR_ALBUM_COVER_${esc(a.personName)}_${esc(a.concept)}" type="button">下载封面到手机</button><button class="ar-mini-button" data-action="edit-album" data-id="${esc(a.id)}" type="button">管理素材</button><button class="ar-mini-button" data-action="repurchase" data-id="${esc(a.id)}" type="button" ${a.generationState==='ready'?'':'disabled'}>重复购买此专辑</button></div></article>`;
 }
 const savedPhotos=existing?.photoItems?.filter(x=>x.status==='saved').length||existing?.photoAssetIds?.length||0;
 const savedCards=existing?.cardItems?.filter(x=>x.status==='saved').length||existing?.cardIds?.length||0;
 const buttonText=existing?.coverAssetId?'进入专辑制作台':'生成专辑封面（1 次生图调用）';
 const desc=existing?.coverAssetId?`封面已保存 · 写真 ${savedPhotos}/${type.photos} · 小卡 ${savedCards}/${CARD_DEFS.length}。进入制作台可逐张预览 Prompt、选择是否生成并保存。`:'确认设定后只生成 1 张专辑封面，同时准备所有写真与小卡的文字 Prompt；不会自动生成写真或小卡。';
 const avatar=personAvatar(p);
 return `<div class="ar-section-head"><div><h2>选择一张专辑</h2><p>每日免费拆封不限次数 · 不消耗金币或积分</p></div></div>
 <section class="ar-card ar-builder">
  <label class="ar-label" for="arCharacterSelect">选择 LOVE RECORD 联系人</label>
  <div class="ar-character-row">${avatar?`<img class="ar-char-avatar" src="${esc(avatar)}" alt="">`:'<div class="ar-char-avatar"></div>'}<select class="ar-select ar-character-select" id="arCharacterSelect"><option value="">请选择联系人</option>${charOptions}</select></div>
  <div class="ar-section-head"><div><h2>专辑类型</h2><p>四种专辑类型均可选择</p></div></div>
  <div class="ar-type-grid">${Object.entries(TYPES).map(([key,v])=>`<button class="ar-type ${key===selectedType?'selected':''}" data-type="${key}" type="button"><span class="ar-type-code">${v.code}</span><b>${v.label}</b><small>${v.description}<br>${v.photos} 张写真 · ${CARD_DEFS.length} 款小卡</small></button>`).join('')}</div>
  <div class="ar-concept ar-concept-editor">
   <div class="ar-concept-top"><span class="ar-label" style="margin:0">系统推荐概念 · 可自定义</span><button class="ar-outline" id="arChangeConcept" type="button">↻ 更换推荐</button></div>
   <label class="ar-field-label" for="arConceptTitle">专辑概念名称</label>
   <input class="ar-concept-input" id="arConceptTitle" type="text" maxlength="48" value="${esc(concept?.title||'')}" placeholder="例如：月光下的私人花园">
   <label class="ar-field-label" for="arConceptDescription">专辑主题与场景描述</label>
   <textarea class="ar-concept-textarea" id="arConceptDescription" rows="3" maxlength="1200" placeholder="描述你想要的主题、场景、色彩、光线、情绪与摄影风格……">${esc(concept?.description||'')}</textarea>
   <label class="ar-field-label" for="arOutfitDescription">CHAR 本次服装设定</label>
   <textarea class="ar-concept-textarea" id="arOutfitDescription" rows="3" maxlength="1000" placeholder="例如：黑色长款皮质风衣、内搭黑色高领针织、银色细链配饰；整套专辑保持这套造型，不要擅自换装。">${esc(concept?.outfit||'')}</textarea>
   <p class="ar-concept-hint">服装设定会统一写入专辑封面、全部写真和小卡的生图 Prompt。留空时，系统会根据主题为 CHAR 设计统一造型。你可以先修改概念与服装，再生成专辑封面。</p>
  </div>
  ${cover?`<div style="width:92px;margin:0 auto 10px">${cover}</div>`:''}
  <p class="ar-cost-note">${esc(desc)}<br>重复购买复用已有专辑素材；重复小卡复用已保存卡面，不会再次生图。</p>
  <button class="ar-primary" id="arBuildButton" type="button">${buttonText}</button><div class="ar-status" id="arStatus"></div>
 </section>
 <div class="ar-section-head"><div><h2>已制作的专辑</h2><p>再次购买可得到不同的随机抽卡结果</p></div></div>
 ${productHtml?`<div class="ar-products">${productHtml}</div>`:`<div class="ar-empty"><b>收藏室还空着</b><p>选择一位 CHAR、自定义概念与服装，制作第一张专辑吧。</p></div>`}`;
}
async function renderAlbums(){const [copies,albums,pulls]=await Promise.all([getAll(STORE.copies),getAll(STORE.albums),getAll(STORE.pulls)]);copies.sort((a,b)=>b.createdAt-a.createdAt);if(!copies.length)return `<div class="ar-section-head"><div><h2>我的专辑</h2><p>每一张专辑都是独立的拆封记录</p></div></div><div class="ar-empty"><b>还没有专辑</b><p>先在专辑商店制作一张喜欢的专辑。每日拆封次数不限。</p></div>`;let html='';for(const c of copies){const a=albums.find(x=>x.id===c.albumId);if(!a)continue;const image=await imageTag(a.coverAssetId,'');const pull=pulls.find(x=>x.copyId===c.id);const card=pull?await getOne(STORE.cards,pull.cardId):null;const duplicate=pull?.duplicate?'<span class="ar-rarity special">重复小卡</span>':'';html+=`<article class="ar-card ar-copy">${image}<div><h3>${esc(a.personName)} · ${esc(a.concept)}</h3>${a.coverEditorial?.quote?`<p class="ar-gallery-quote">「${esc(a.coverEditorial.quote)}」</p>`:''}<p>${esc(TYPES[a.type]?.label||a.type)} · ${new Date(c.createdAt).toLocaleDateString('zh-CN')}<br>${c.status==='opened'?`已拆封 · CARD ${esc(card?.suffix||'')} · ${esc(rarityLabel(card?.rarity))} ${duplicate}`:'未拆封 · 等待揭晓小卡'}</p><div class="ar-copy-actions"><button data-download-asset="${esc(a.coverAssetId)}" data-filename="LR_ALBUM_COVER_${esc(a.personName)}_${esc(a.concept)}" type="button">下载封面</button>${c.status==='sealed'?`<button class="main" data-action="open-copy" data-id="${esc(c.id)}" type="button">拆封专辑</button>`:`<button data-action="edit-album" data-id="${esc(a.id)}" type="button">管理素材</button>`}</div></div></article>`}return `<div class="ar-section-head"><div><h2>我的专辑</h2><p>${copies.filter(x=>x.status==='sealed').length} 张未拆封 · ${copies.filter(x=>x.status==='opened').length} 张已拆封</p></div></div><div class="ar-copy-list">${html}</div>`}
async function renderPhotos(){const albums=(await getAll(STORE.albums)).filter(a=>a.coverAssetId).sort((a,b)=>b.createdAt-a.createdAt);let items=[];for(const a of albums){if(Array.isArray(a.photoItems)){for(let i=0;i<a.photoItems.length;i++){const item=a.photoItems[i];if(item?.status==='saved'&&item.assetId)items.push({album:a,assetId:item.assetId,index:i,editorial:item.editorial})}}else for(let i=0;i<(a.photoAssetIds||[]).length;i++)if(a.photoAssetIds[i])items.push({album:a,assetId:a.photoAssetIds[i],index:i})}if(!items.length)return `<div class="ar-section-head"><div><h2>写真收藏</h2><p>所有已生成的专辑内页写真 · 横向 4:3 画幅</p></div></div><div class="ar-empty"><b>还没有写真</b><p>制作专辑后，写真会自动进入这里。重复购买不会重复生成写真。</p></div>`;let html='';for(const item of items){const asset=await normalizePhotoAsset(item.assetId);const im=asset?await imageTag(item.assetId,'ar-asset-photo'):'';html+=`<article class="ar-card ar-gallery-item">${im}<div><b>${esc(item.album.personName)} · ${esc(item.album.concept)}</b><small>PHOTO ${String(item.index+1).padStart(2,'0')} · ${esc(TYPES[item.album.type].label)}</small>${item.editorial?.quote?`<p class="ar-gallery-quote">「${esc(item.editorial.quote)}」</p>`:''}<button class="ar-outline ar-download-button" data-download-asset="${esc(item.assetId)}" data-filename="LR_PHOTO_${esc(item.album.personName)}_${esc(item.album.concept)}_${String(item.index+1).padStart(2,'0')}">下载到手机</button></div></article>`}return `<div class="ar-section-head"><div><h2>写真收藏</h2><p>共 ${items.length} 张独立写真 · 横向 4:3 画幅，每张均可下载到手机</p></div></div><div class="ar-gallery">${html}</div>`}
async function renderCards(){const pulls=await getAll(STORE.pulls);if(!pulls.length)return `<div class="ar-section-head"><div><h2>小卡收藏册</h2><p>重复获得的同一张小卡会累计数量，不会重新生图</p></div></div><div class="ar-empty"><b>还没有小卡</b><p>拆封专辑，揭晓第一张收藏小卡吧。</p></div>`;const counts=new Map();for(const p of pulls){const current=counts.get(p.cardId)||{count:0,firstAt:p.acquiredAt||Date.now()};current.count++;current.firstAt=Math.min(current.firstAt,p.acquiredAt||current.firstAt);counts.set(p.cardId,current)}let html='';for(const [cardId,summary] of counts){const count=summary.count;const card=await getOne(STORE.cards,cardId);if(!card)continue;const album=await getOne(STORE.albums,card.albumId);const im=await imageTag(card.assetId,'');html+=`<article class="ar-card ar-card-item">${im}<span class="ar-count">× ${count}</span><b>CARD ${esc(card.suffix)} <span class="ar-rarity ${esc(card.rarity)}">${esc(rarityLabel(card.rarity))}</span></b><small>${esc(album?.personName||'')} · ${esc(album?.concept||'')} · ${esc(TYPES[album?.type]?.label||'')}<br>首次获得：${new Date(summary.firstAt).toLocaleDateString('zh-CN')}</small>${card.editorial?.quote?`<p class="ar-gallery-quote">「${esc(card.editorial.quote)}」</p>`:''}<button class="ar-outline ar-download-button" data-download-asset="${esc(card.assetId)}" data-filename="LR_CARD_${esc(album?.personName||'CHAR')}_${esc(album?.concept||'ALBUM')}_${esc(card.suffix)}">下载到手机</button></article>`}return `<div class="ar-section-head"><div><h2>小卡收藏册</h2><p>已收藏 ${pulls.length} 张 · ${counts.size} 款不同卡面 · 每张卡均可下载</p></div></div><div class="ar-cardbook">${html}</div>`}
async function render(){releaseObjectUrls();const view=$('arView');view.innerHTML='<div class="ar-loading">正在打开收藏室…</div>';if(tab==='store')view.innerHTML=activeBuildAlbumId?await renderStudio():await renderStore();else if(tab==='albums')view.innerHTML=await renderAlbums();else if(tab==='photos')view.innerHTML=await renderPhotos();else if(tab==='cards')view.innerHTML=await renderCards();document.querySelectorAll('.ar-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab))}
function openOdds(){$('arOddsModal').hidden=false;}
function drawCard(cards){if(!Array.isArray(cards)||!cards.length)return null;return cards[Math.floor(Math.random()*cards.length)]||null;}
async function openCopy(copyId){const copy=await getOne(STORE.copies,copyId);if(!copy||copy.status!=='sealed')return;const album=await getOne(STORE.albums,copy.albumId);if(!album||album.generationState!=='ready')return notify('专辑素材尚未准备完成。');const photos=[];const savedPhotoItems=Array.isArray(album.photoItems)?album.photoItems.map((x,index)=>({id:x?.assetId,index,status:x?.status,editorial:x?.editorial})).filter(x=>x.status==='saved'&&x.id):(album.photoAssetIds||[]).map((id,index)=>({id,index})).filter(x=>x.id);for(const item of savedPhotoItems){const asset=await normalizePhotoAsset(item.id);if(asset)photos.push({src:srcFor(asset),id:item.id,index:item.index,editorial:item.editorial})}activeUnbox={copy,album,photos,stage:0,photoIndex:0,pendingCard:null};$('arOpenModal').hidden=false;renderUnbox()}
function renderUnbox(){const u=activeUnbox,stage=$('arUnboxStage');if(!u||!stage)return;const coverAssetId=u.album.coverAssetId;getOne(STORE.assets,coverAssetId).then(async asset=>{const cover=srcFor(asset);if(!activeUnbox||activeUnbox.copy.id!==u.copy.id)return;
 if(u.stage===0)stage.innerHTML=`<div class="ar-seal">✦</div><h3 class="ar-stage-title">${esc(u.album.concept)}</h3><p class="ar-stage-copy">${esc(u.album.personName)} · ${esc(TYPES[u.album.type].label)}<br>塑封完整，尚未揭晓内含小卡。</p><button class="ar-stage-action" data-unbox="peel" type="button">撕开塑封</button>`;
 else if(u.stage===1)stage.innerHTML=`<img class="ar-unbox-cover" src="${esc(cover)}" alt="专辑封面"><h3 class="ar-stage-title">封面已揭晓</h3><p class="ar-stage-poetry">「${esc(u.album.coverEditorial?.quote||'封面是这张专辑的永久视觉基准。')}」</p><p class="ar-stage-copy">${esc(u.album.coverEditorial?.body||'封面是这张专辑的永久视觉基准。接下来，打开专辑看看内页。')}</p><button class="ar-outline" data-download-asset="${esc(u.album.coverAssetId)}" data-filename="LR_ALBUM_COVER_${esc(u.album.personName)}_${esc(u.album.concept)}">下载封面到手机</button><button class="ar-stage-action" data-unbox="open" type="button">打开专辑</button>`;
 else if(u.stage===2){if(!u.photos.length){stage.innerHTML=`<img class="ar-unbox-cover" src="${esc(cover)}" alt="专辑封面"><h3 class="ar-stage-title">写真页暂时留白</h3><p class="ar-stage-copy">这张专辑目前还没有保存写真，可以先继续拆封小卡；之后也能回到制作台补齐写真。</p><button class="ar-stage-action" data-unbox="next" type="button">取出专辑内的小卡</button>`}else{const current=u.photos[u.photoIndex];const src=current?.src||cover;stage.innerHTML=`<img class="ar-unbox-photo" src="${esc(src)}" alt="专辑写真"><h3 class="ar-stage-title">PHOTO ${String((current.index??u.photoIndex)+1).padStart(2,'0')}</h3><p class="ar-stage-poetry">「${esc(current.editorial?.quote||'正在翻阅这一页专属写真。')}」</p><p class="ar-stage-copy">正在翻阅 ${esc(u.album.personName)} 的专属写真。</p><button class="ar-outline" data-download-asset="${esc(current.id)}" data-filename="LR_PHOTO_${esc(u.album.personName)}_${esc(u.album.concept)}_${String((current.index??u.photoIndex)+1).padStart(2,'0')}">下载这张写真</button><div class="ar-stage-photos">${u.photos.map((x,i)=>`<img class="ar-stage-photo" src="${esc(x.src)}" alt="写真 ${(x.index??i)+1}" style="${i===u.photoIndex?'outline:2px solid #a58bae;outline-offset:2px':''}">`).join('')}</div><button class="ar-stage-action" data-unbox="next" type="button">${u.photoIndex+1<u.photos.length?'翻到下一页':'取出专辑内的小卡'}</button>`}}
 else if(u.stage===3)stage.innerHTML=`<div class="ar-card-back">✦</div><h3 class="ar-stage-title">最后的收藏时刻</h3><p class="ar-stage-copy">小卡还藏在卡套里。揭晓前不会显示抽卡结果。</p><button class="ar-stage-action" data-unbox="reveal" type="button">揭晓我的小卡</button>`;
 else if(u.stage===4){const c=u.pendingCard;const cardAsset=await getOne(STORE.assets,c.assetId);const image=srcFor(cardAsset);stage.innerHTML=`<img class="ar-revealed-card" src="${esc(image)}" alt="抽中的收藏小卡"><h3 class="ar-stage-title">${u.duplicate?'这张小卡再次来到你手中。':'收藏成功。'}</h3><p class="ar-stage-poetry">「${esc(c.editorial?.quote||'这一刻，值得被郑重收藏。')}」</p><p class="ar-stage-copy">${esc(u.album.personName)} · CARD ${esc(c.suffix)} · ${esc(rarityLabel(c.rarity))}<br>${u.duplicate?'已复用上一次生成的原图，收藏数量 +1，不会再次调用生图 API。':'新卡面已加入收藏册。'}</p><button class="ar-outline" data-download-asset="${esc(c.assetId)}" data-filename="LR_CARD_${esc(u.album.personName)}_${esc(u.album.concept)}_${esc(c.suffix)}">下载小卡到手机</button><button class="ar-stage-action" data-unbox="finish" type="button">收好这张小卡</button>`}
 });}
async function revealCard(){const u=activeUnbox;if(!u)return;const cards=[];for(const id of u.album.cardIds){const c=await getOne(STORE.cards,id);if(c)cards.push(c)}const card=drawCard(cards);if(!card)throw new Error('当前专辑没有可抽取的小卡素材。');const prior=await getAll(STORE.pulls),count=prior.filter(p=>p.cardId===card.id).length;u.pendingCard=card;u.duplicate=count>0;const copy=u.copy;copy.status='opened';copy.openedAt=Date.now();copy.cardId=card.id;copy.duplicate=u.duplicate;await put(STORE.copies,copy);await put(STORE.pulls,{id:uid('pull'),copyId:copy.id,albumId:u.album.id,cardId:card.id,rarity:card.rarity,duplicate:u.duplicate,acquiredAt:Date.now()});u.stage=4;renderUnbox();}
async function handleUnbox(action){const u=activeUnbox;if(!u)return;if(action==='peel')u.stage=1;else if(action==='open'){u.stage=2;u.photoIndex=0}else if(action==='next'){if(u.photoIndex+1<u.photos.length)u.photoIndex++;else u.stage=3}else if(action==='reveal'){try{await revealCard()}catch(e){notify('小卡揭晓失败：'+e.message);return}return}else if(action==='finish'){activeUnbox=null;$('arOpenModal').hidden=true;await setTab('albums');notify('小卡已放入收藏册。')}renderUnbox()}
async function repurchase(albumId){const album=await getOne(STORE.albums,albumId);if(!album||album.generationState!=='ready')return;await createCopy(album);notify('重复购买成功：复用已有封面、写真和小卡素材。');await setTab('albums')}
async function viewAlbum(albumId){const album=await getOne(STORE.albums,albumId);if(!album)return;const photos=album.photoAssetIds.length,cards=album.cardIds.length;alert(`${album.personName} · ${album.concept}\n${TYPES[album.type].label}\n封面：1 张\n写真：${photos} 张\n小卡：${cards} 款\n\n本专辑素材已保存在本机，可在写真收藏和小卡收藏册中查看。`)}
async function init(){people=await getPeople();if(people.length)selectedPersonId=String(people[0].id);const albums=await getAll(STORE.albums);for(const album of albums){if(album.generationState==='generating'){album.generationState='failed';album.failureMessage='上次生成未能正常结束，已保留完成的素材，可以从中断位置继续。';await updateAlbum(album)}if(album.promptVersion<4){const person=personById(album.personId)||{id:album.personId,name:album.personName};const assets=await readCharacterAssets(album.personId);await ensurePromptItems(album,person,assets);await updateAlbum(album)}}concept=randomConcept(selectedType);await render();if(!people.length)notify('暂时没有读取到联系人，请确认聊天联系人资料已加载。')}
$('arClose').addEventListener('click',()=>{if(window.parent&&window.parent!==window)window.parent.postMessage({type:'LR_CLOSE_EXTERNAL_APP'},location.origin);else location.href='./index.html'});
$('arOddsOpen').addEventListener('click',openOdds);$('arOddsModal').addEventListener('click',e=>{if(e.target.closest('[data-close-odds]'))$('arOddsModal').hidden=true});$('arOpenModal').addEventListener('click',e=>{if(e.target.closest('[data-close-open]')){if(activeUnbox?.stage===4)notify('小卡已保存到收藏册。');activeUnbox=null;$('arOpenModal').hidden=true;render().catch(()=>{})}});
document.addEventListener('click',async e=>{const download=e.target.closest('[data-download-asset]');if(download){await downloadAsset(download.dataset.downloadAsset,download.dataset.filename||'LOVE_RECORD_ALBUM');return}const tabButton=e.target.closest('[data-tab]');if(tabButton){await setTab(tabButton.dataset.tab);return}const typeButton=e.target.closest('[data-type]');if(typeButton){selectedType=typeButton.dataset.type;concept=randomConcept(selectedType);await render();return}if(e.target.closest('#arChangeConcept')){concept=randomConcept(selectedType,concept?.title);await render();return}if(e.target.closest('#arBuildButton')){try{await buildOrBuy()}catch(err){notify(err.message||String(err))}return}if(e.target.closest('#arStudioBack')){activeBuildAlbumId='';await render();return}if(e.target.closest('#arFinishAlbum')){await finishAlbum();return}const generate=e.target.closest('[data-generate-kind]');if(generate){await generateOneImage(generate.dataset.generateKind,Number(generate.dataset.index));return}const save=e.target.closest('[data-save-kind]');if(save){await saveOneImage(save.dataset.saveKind,Number(save.dataset.index));return}const action=e.target.closest('[data-action]');if(action){const id=action.dataset.id;if(action.dataset.action==='repurchase')await repurchase(id);else if(action.dataset.action==='edit-album'){activeBuildAlbumId=id;tab='store';await render()}else if(action.dataset.action==='open-copy')await openCopy(id);else if(action.dataset.action==='view-album')await viewAlbum(id);return}const unbox=e.target.closest('[data-unbox]');if(unbox){await handleUnbox(unbox.dataset.unbox);return}});
$('arView').addEventListener('input',e=>{if(!concept)return;if(e.target.id==='arConceptTitle')concept={...concept,title:e.target.value};else if(e.target.id==='arConceptDescription')concept={...concept,description:e.target.value};else if(e.target.id==='arOutfitDescription')concept={...concept,outfit:e.target.value}});
$('arView').addEventListener('change',async e=>{if(e.target.id==='arCharacterSelect'){selectedPersonId=e.target.value;await render()}});
init().catch(e=>{$('arView').innerHTML=`<div class="ar-empty"><b>收藏室暂时无法打开</b><p class="ar-error">${esc(e.message||String(e))}</p></div>`});
})();
