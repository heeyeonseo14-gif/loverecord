(()=>{'use strict';
const $=id=>document.getElementById(id);
const SETTINGS_KEY='yanyan-love-settings-v5', API_KEY='love-record-api-active-v1', LEGACY_API_KEY='love-record-api-settings-v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const emptyData=()=>({activities:[],messages:[],contacts:[],songs:[],notes:[],calendar:[],photos:[],browserHistory:[],xhsNotes:[],appearance:{wallpaper:'walnut',wallpaperData:'',wallpaperBlur:0,wallpaperBrightness:1,dynamicWallpaper:true,iconStyle:'outline',appIcons:{},caseStyle:'walnut',signature:'A little window into their world',fontColor:'#eee4d5',homeWidgetImage:'',homeWidgetImages:['','']},mailItems:[],mailReplies:[],mapPlaces:[],visitedPlaces:[],deliveryItems:[],deliveryOrders:[],shoppingItems:[],shoppingWishlist:[],shoppingWishlistItems:[]});
function normalizePhoneData(raw){const base=emptyData(),src=raw&&typeof raw==='object'?raw:{},out={...base,...src};out.appearance={...base.appearance,...(src.appearance&&typeof src.appearance==='object'?src.appearance:{})};out.appearance.appIcons={...(base.appearance.appIcons||{}),...(src.appearance&&src.appearance.appIcons&&typeof src.appearance.appIcons==='object'?src.appearance.appIcons:{})};const oldPhotos=src.appearance?.homeWidgetImages;out.appearance.homeWidgetImages=Array.isArray(oldPhotos)?[String(oldPhotos[0]||''),String(oldPhotos[1]||'')]:[String(src.appearance?.homeWidgetImage||''),''];out.appearance.homeWidgetImage=out.appearance.homeWidgetImages[0];if(!/^#[0-9a-fA-F]{6}$/.test(out.appearance.fontColor||''))out.appearance.fontColor='#eee4d5';Object.keys(base).forEach(k=>{if(k!=='appearance'&&Array.isArray(base[k]))out[k]=Array.isArray(src[k])?src[k]:[]});return out;}
let selected=null,data=emptyData(),activeHomePhotoSlot=0;
function readJSON(k,fallback){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??fallback}catch{return fallback}}
async function getPeople(){
 const merge=(base,extra)=>{const map=new Map();[...(Array.isArray(extra)?extra:[]),...(Array.isArray(base)?base:[])].forEach(p=>{if(p&&p.id)map.set(String(p.id),p)});return [...map.values()]};
 let state=readJSON(SETTINGS_KEY,{});
 let people=Array.isArray(state.people)?state.people:[];
 try{people=merge(people,readJSON('love-record-people-recovery-v1',[]))}catch{}
 // LOVE RECORD's canonical durable state store.
 try{
  const kv=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('love-record-kv-v1');
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('settings'))req.result.createObjectStore('settings')};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  if(kv.objectStoreNames.contains('settings')){
   const full=await new Promise((resolve,reject)=>{const req=kv.transaction('settings','readonly').objectStore('settings').get('love-record-full-state-v1');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
   if(full&&Array.isArray(full.people))people=merge(people,full.people);
  }
 }catch(e){console.warn('[CHECK IN] LOVE RECORD full-state fallback unavailable',e)}
 // Dedicated contact database, using the exact DB/store names from the homepage.
 try{
  const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('love-record-contact-db-v1');
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('people'))req.result.createObjectStore('people',{keyPath:'id'})};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  if(db.objectStoreNames.contains('people')){
   const rows=await new Promise((resolve,reject)=>{const req=db.transaction('people','readonly').objectStore('people').getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error)});
   people=merge(people,rows);
  }
 }catch(e){console.warn('[CHECK IN] contact database unavailable',e)}
 return people.filter(p=>p&&p.id&&String(p.name||'').trim()&&String(p.id)!=='p-'+'yanyan');
}
function getApi(){let c=readJSON(API_KEY,null);if(c&&c.apiBase&&c.apiKey&&c.apiModel)return c;c=readJSON(LEGACY_API_KEY,null);if(c&&c.apiBase&&c.apiKey&&c.apiModel)return c;const s=readJSON(SETTINGS_KEY,{});return s.apiBase&&s.apiKey&&s.apiModel?{apiBase:s.apiBase,apiKey:s.apiKey,apiModel:s.apiModel}:null}
function storeKey(id){return 'love-record-checkin-v1:'+encodeURIComponent(String(id))}
function loadPhone(p){
 selected=p;
 data=normalizePhoneData(readJSON(storeKey(p.id),emptyData()));
 // The sidebar/device-info blocks were intentionally removed from the single-screen design.
 // Only update elements that still exist in the current markup.
 const personName=$('personName');if(personName)personName.textContent=(p.name||'联系人')+' 的手机';
 const personAvatar=$('personAvatar');if(personAvatar)personAvatar.textContent=(p.name||'?').trim().charAt(0);
 const deviceName=$('deviceName');if(deviceName)deviceName.textContent=(p.name||'联系人')+' 的手机';
 const apiState=$('apiState');if(apiState)apiState.textContent=getApi()?'API 已连接':'请先配置主页 API';
 renderData();
 show('home');
}
function save(){if(selected)try{localStorage.setItem(storeKey(selected.id),JSON.stringify(data))}catch(e){toast('手机数据保存失败：浏览器储存空间不足')}}
function toast(t){const el=$('toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2200)}
const WALLPAPERS={walnut:{label:'胡桃木',bg:'radial-gradient(circle at 18% 12%,rgba(139,98,61,.32),transparent 36%),linear-gradient(150deg,#241811,#35251b 56%,#1c130e)',ink:'#efe2d0'},morning:{label:'晨光',bg:'radial-gradient(circle at 18% 10%,rgba(230,190,126,.34),transparent 38%),linear-gradient(150deg,#443326,#73533a 58%,#2a1c14)',ink:'#f2e5d1'},sunset:{label:'落日余晖',bg:'radial-gradient(circle at 76% 20%,rgba(205,133,87,.34),transparent 34%),linear-gradient(155deg,#34201c,#754333 55%,#211611)',ink:'#f0ded0'},forest:{label:'森林暮色',bg:'radial-gradient(circle at 70% 15%,rgba(119,143,99,.26),transparent 35%),linear-gradient(150deg,#17231d,#27372d 58%,#151e18)',ink:'#e6eadb'},latte:{label:'拿铁奶咖',bg:'radial-gradient(circle at 10% 5%,#80664d 0,transparent 38%),linear-gradient(145deg,#4b382a,#6a4c35 58%,#322419)',ink:'#f1e4d1'},midnight:{label:'午夜蓝',bg:'radial-gradient(circle at 78% 12%,rgba(112,132,162,.26),transparent 34%),linear-gradient(150deg,#171b25,#28303b 60%,#121721)',ink:'#e1e5eb'},snow:{label:'冬日飘雪',bg:'radial-gradient(circle at 20% 10%,rgba(226,235,240,.16),transparent 28%),linear-gradient(150deg,#26313b,#3d4b58 58%,#1c252e)',ink:'#e8eef0'},rain:{label:'雨夜窗景',bg:'linear-gradient(135deg,rgba(33,47,53,.82),rgba(28,30,34,.98)),repeating-linear-gradient(105deg,transparent 0 24px,rgba(213,222,219,.06) 25px 26px)',ink:'#e6e9e4'}};
const PHONE_APPS=[{id:'messages',name:'聊天',glyph:'▤'},{id:'photos',name:'相册',glyph:'▧'},{id:'music',name:'音乐',glyph:'♫'},{id:'contactsApp',name:'联系人',glyph:'♙'},{id:'calendar',name:'日历',glyph:'▦'},{id:'notes',name:'备忘录',glyph:'✎'},{id:'browser',name:'浏览器',glyph:'⌕'},{id:'xiaohongshu',name:'小红书',glyph:'▣'},{id:'mail',name:'邮箱',glyph:'✉'},{id:'map',name:'地图',glyph:'⌖'},{id:'delivery',name:'外卖',glyph:'♧'},{id:'shopping',name:'购物',glyph:'▱'}];
function imageHasTransparentPixels(src){
 return new Promise(resolve=>{
  const img=new Image();
  img.onerror=()=>resolve(false);
  img.onload=()=>{
   try{
    const w=Math.max(1,Math.min(96,img.naturalWidth||img.width||96));
    const h=Math.max(1,Math.min(96,img.naturalHeight||img.height||96));
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx){resolve(false);return}
    ctx.drawImage(img,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h).data;
    for(let i=3;i<pixels.length;i+=4){if(pixels[i]<248){resolve(true);return}}
    resolve(false);
   }catch(e){resolve(false)}
  };
  img.src=src;
 });
}
function applyIconImageMode(host,img,src){
 imageHasTransparentPixels(src).then(hasAlpha=>{
  if(!host?.isConnected||!img?.isConnected||img.src!==src)return;
  host.classList.toggle('is-transparent-art',hasAlpha);
  host.classList.toggle('is-photo-art',!hasAlpha);
  img.classList.toggle('is-transparent-art',hasAlpha);
  img.classList.toggle('is-photo-art',!hasAlpha);
 });
}
function activeWallpaper(){const a=data.appearance||{};if(!a.dynamicWallpaper)return a.wallpaper||'walnut';const h=new Date().getHours();if(h>=5&&h<11)return 'forest';if(h>=11&&h<17)return 'latte';if(h>=17&&h<21)return 'walnut';return 'midnight'}
function applyAppearance(){
 const phone=document.querySelector('.phone');if(!phone||!selected)return;
 const a=data.appearance||emptyData().appearance,w=a.wallpaperData?'custom':activeWallpaper(),cfg=WALLPAPERS[a.wallpaperData?'walnut':w]||WALLPAPERS.walnut;
 phone.dataset.wallpaper=w;phone.dataset.case=a.caseStyle||'walnut';document.body.dataset.iconStyle=a.iconStyle||'outline';
 const layer=$('screenWallpaper');
 if(layer){
  if(a.wallpaperData){layer.style.backgroundImage=`url("${a.wallpaperData}")`;layer.style.backgroundPosition='center';layer.style.backgroundSize='cover';layer.style.backgroundRepeat='no-repeat';}
  else{layer.style.backgroundImage='none';layer.style.background=cfg.bg;}
  layer.style.filter='none';layer.style.opacity='1';layer.style.backdropFilter='none';
 }
 const screen=document.querySelector('.screen');if(screen){screen.style.color=cfg.ink;screen.style.setProperty('--phone-font-color',a.fontColor||'#eee4d5');}
 document.querySelectorAll('.app[data-view] .app-icon').forEach(el=>{
  if(!el.dataset.defaultMarkup)el.dataset.defaultMarkup=el.innerHTML;
  const app=el.closest('.app');const id=app?.dataset.view;const src=a.appIcons?.[id];
  if(src){
   el.classList.add('has-custom-image');el.classList.remove('is-transparent-art','is-photo-art');el.style.removeProperty('background-image');
   const image=document.createElement('img');image.className='checkin-custom-icon-image';image.src=src;image.alt='';image.draggable=false;
   el.replaceChildren(image);applyIconImageMode(el,image,src);el.setAttribute('aria-label',`${app.querySelector('span:last-child')?.textContent||'APP'}图标`);
  }else{el.classList.remove('has-custom-image','is-transparent-art','is-photo-art');el.style.removeProperty('background-image');el.innerHTML=el.dataset.defaultMarkup||el.innerHTML;el.removeAttribute('aria-label');}
 });
 const sig=$('homeSignature');if(sig)sig.textContent=a.signature||'A little window into their world';
 const previewSig=$('appearancePreviewSignature');if(previewSig)previewSig.textContent=a.signature||'A little window into their world';
 const previewPhone=document.querySelector('.preview-phone');
 if(previewPhone){previewPhone.style.background=a.wallpaperData?`url("${a.wallpaperData}") center/cover no-repeat`:cfg.bg;previewPhone.style.color=cfg.ink;previewPhone.style.setProperty('--phone-font-color',a.fontColor||'#eee4d5');previewPhone.style.filter='none'}
 const wallPreview=$('wallpaperUploadPreview');if(wallPreview){wallPreview.style.backgroundImage=a.wallpaperData?`url("${a.wallpaperData}")`:'';wallPreview.querySelector('span')?.toggleAttribute('hidden',!!a.wallpaperData)}
 const images=Array.isArray(a.homeWidgetImages)?a.homeWidgetImages:[a.homeWidgetImage||''];
 [0,1].forEach(slot=>{const photoWidget=$(slot===0?'homePhotoWidget':'homePhotoWidget2'),widgetEmpty=$(slot===0?'homePhotoWidgetEmpty':'homePhotoWidgetEmpty2'),src=images[slot]||'';if(photoWidget){photoWidget.style.backgroundImage=src?`url("${src}")`:'';photoWidget.classList.toggle('has-photo',!!src);if(widgetEmpty){widgetEmpty.hidden=!!src;widgetEmpty.style.display=src?'none':'';}}});
 [0,1].forEach(slot=>{const widgetPreview=$(slot===0?'widgetPhotoPreview':'widgetPhotoPreview2'),src=images[slot]||'';if(widgetPreview){widgetPreview.style.backgroundImage=src?`url("${src}")`:'';const span=widgetPreview.querySelector('span');if(span)span.hidden=!!src;}});
 renderHomeClock();
}
function renderHomeClock(){
 const now=new Date();const clock=$('homeWidgetClock'),date=$('homeWidgetDate');
 if(clock)clock.textContent=now.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
 if(date)date.textContent=now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'2-digit'}).toUpperCase();
}

function renderAppIconEditor(){
 const box=$('appIconEditor');if(!box)return;const icons=data.appearance?.appIcons||{};
 box.innerHTML=PHONE_APPS.map(app=>`<div class="app-icon-edit-item"><div class="app-icon-edit-preview ${icons[app.id]?'has-custom-art':''}" data-icon-preview="${app.id}">${icons[app.id]?`<img src="${esc(icons[app.id])}" alt="">`:esc(app.glyph)}</div><div class="app-icon-edit-copy"><b>${esc(app.name)}</b><div class="app-icon-edit-actions"><button type="button" data-icon-upload="${app.id}">更换图片</button>${icons[app.id]?`<button type="button" data-icon-reset="${app.id}">恢复默认</button>`:''}</div><input type="file" accept="image/*" data-icon-file="${app.id}" aria-label="上传${esc(app.name)}图标"></div></div>`).join('');
 box.querySelectorAll('[data-icon-preview] img').forEach(img=>{const host=img.closest('[data-icon-preview]');const src=img.src;applyIconImageMode(host,img,src)});
}
function renderAppearance(){
 const a=data.appearance||emptyData().appearance;const wall=$('wallpaperChoices');
 if(wall)wall.innerHTML=Object.entries(WALLPAPERS).map(([id,w])=>`<button class="choice-card ${!a.wallpaperData&&a.wallpaper===id?'selected':''}" data-wallpaper="${id}" type="button"><span class="wallpaper-swatch" style="background:${w.bg}"></span><b>${w.label}</b></button>`).join('');
 const sig=$('appearanceSignature');if(sig)sig.value=a.signature||'A little window into their world';
 document.querySelectorAll('[data-case-style]').forEach(b=>b.classList.toggle('selected',b.dataset.caseStyle===(a.caseStyle||'walnut')));
 const dyn=$('dynamicWallpaper');if(dyn)dyn.checked=a.dynamicWallpaper!==false;
 const uploadName=$('wallpaperUploadName');if(uploadName)uploadName.textContent=a.wallpaperData?'已使用自定义壁纸':'尚未使用自定义壁纸';
 const widgetReset=$('widgetPhotoReset');if(widgetReset)widgetReset.hidden=!(a.homeWidgetImages||[a.homeWidgetImage||'']).some(Boolean);
 const fontPicker=$('fontColorPicker');if(fontPicker)fontPicker.value=a.fontColor||'#eee4d5';document.querySelectorAll('[data-font-color]').forEach(b=>b.classList.toggle('selected',b.dataset.fontColor===(a.fontColor||'#eee4d5')));
 renderAppIconEditor();applyAppearance();
}

function setAppearance(key,value){data.appearance=data.appearance||emptyData().appearance;data.appearance[key]=value;if(key==='wallpaper'){data.appearance.dynamicWallpaper=false;data.appearance.wallpaperData='';}if(key==='dynamicWallpaper'&&value)data.appearance.wallpaperData='';save();renderAppearance();toast('外观已保存');}
function handleWallpaperUpload(file){if(!file)return;if(!file.type||!file.type.startsWith('image/')){toast('请选择图片文件');return}if(file.size>12*1024*1024){toast('图片太大，请选择 12 MB 以内的图片');return}const reader=new FileReader();reader.onerror=()=>toast('图片读取失败');reader.onload=()=>{const img=new Image();img.onerror=()=>toast('图片无法识别');img.onload=()=>{try{const max=1440,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);const url=canvas.toDataURL('image/jpeg',.78);data.appearance=data.appearance||emptyData().appearance;data.appearance.wallpaperData=url;data.appearance.dynamicWallpaper=false;save();renderAppearance();toast('自定义壁纸已保存')}catch(e){toast('图片处理失败，请换一张图片')}};img.src=String(reader.result||'')};reader.readAsDataURL(file)}
function handleHomeWidgetUpload(file,slot=0){
 if(!file)return;if(!file.type||!file.type.startsWith('image/')){toast('请选择图片文件');return}if(file.size>12*1024*1024){toast('图片太大，请选择 12 MB 以内的图片');return}
 const reader=new FileReader();reader.onerror=()=>toast('照片读取失败');reader.onload=()=>{const img=new Image();img.onerror=()=>toast('照片无法识别');img.onload=()=>{try{const ratio=3/4;let sw=img.width,sh=img.height,sx=0,sy=0;if(sw/sh>ratio){sw=Math.round(sh*ratio);sx=Math.round((img.width-sw)/2)}else{sh=Math.round(sw/ratio);sy=Math.round((img.height-sh)/2)}const outW=600,outH=800,canvas=document.createElement('canvas');canvas.width=outW;canvas.height=outH;const ctx=canvas.getContext('2d');ctx.drawImage(img,sx,sy,sw,sh,0,0,outW,outH);const url=canvas.toDataURL('image/jpeg',.84);data.appearance=data.appearance||emptyData().appearance;const photos=Array.isArray(data.appearance.homeWidgetImages)?data.appearance.homeWidgetImages.slice(0,2):[data.appearance.homeWidgetImage||'',''];while(photos.length<2)photos.push('');photos[Math.max(0,Math.min(1,Number(slot)||0))]=url;data.appearance.homeWidgetImages=photos;data.appearance.homeWidgetImage=photos[0]||'';save();renderAppearance();toast(`桌面照片 ${Number(slot)+1} 已保存`)}catch(e){toast('照片处理失败，请换一张图片')}};img.src=String(reader.result||'')};reader.readAsDataURL(file);
}
function handleAppIconUpload(file,appId,input){
 if(!file)return;
 if(!file.type||!file.type.startsWith('image/')){toast('请选择图片文件');if(input)input.value='';return}
 if(file.size>8*1024*1024){toast('图标图片请控制在 8 MB 以内');if(input)input.value='';return}
 // Do not draw custom icons through canvas: reading the original bytes preserves
 // the PNG/WebP alpha channel exactly, including partially transparent pixels.
 const reader=new FileReader();
 reader.onerror=()=>{toast('图标读取失败');if(input)input.value=''};
 reader.onload=()=>{
  const dataUrl=String(reader.result||'');
  if(!/^data:image\//i.test(dataUrl)){toast('图片格式无法识别');if(input)input.value='';return}
  data.appearance=data.appearance||emptyData().appearance;
  data.appearance.appIcons=data.appearance.appIcons||{};
  data.appearance.appIcons[appId]=dataUrl;
  save();renderAppIconEditor();applyAppearance();
  toast('APP 图标已保存，原始透明通道已保留');
  if(input)input.value='';
 };
 reader.readAsDataURL(file);
}

function show(view){document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));const el=$(view+'View');if(el)el.classList.add('active');const contactsBack=$('backContacts');if(contactsBack)contactsBack.hidden=!(selected&&view!=='contacts');if(!el)return;const head=el.querySelector('.backline');if(view==='contacts'||view==='home'||view==='appearance'){const existing=head?.querySelector('.checkin-generate');existing?.remove();if(view==='home')applyAppearance();if(view==='appearance')renderAppearance();return}if(!head)return;let action=head.querySelector('.checkin-generate');if(!action){action=document.createElement('button');action.className='checkin-generate';action.type='button';action.title='调用主页 API 生成内容';action.setAttribute('aria-label','生成内容');action.innerHTML='✧';head.appendChild(action);action.addEventListener('click',()=>generateForApp(view,action))}}
async function renderContacts(){
 const box=$('contactPicker');
 if(!box)return;
 box.innerHTML='<div class="empty">正在同步联系人…</div>';
 const people=await getPeople();
 if(!people.length){
  box.innerHTML='<div class="empty">暂时没有读取到联系人。请确认 LOVE RECORD 联系人已保存，然后重新进入查岗。</div>';
  return;
 }
 box.innerHTML=people.map(p=>`<button type="button" class="list-item checkin-contact-button" data-contact-id="${esc(p.id)}" style="width:100%;background:none;text-align:left;position:relative;z-index:2;pointer-events:auto;touch-action:manipulation"><span class="list-avatar">${esc((p.name||'?').trim().charAt(0))}</span><span class="list-main"><b>${esc(p.name)}</b><p>${esc(p.role||'AI 联系人')} · 独立手机空间</p></span><span style="color:#ad9a85">›</span></button>`).join('');
 // Delegate from the stable container so replacing list markup never loses the tap handler.
 box.onclick=(event)=>{
  const button=event.target.closest('[data-contact-id]');
  if(!button||!box.contains(button))return;
  event.preventDefault();
  event.stopPropagation();
  const person=people.find(x=>String(x.id)===String(button.dataset.contactId));
  if(person)loadPhone(person);
 };
 box.querySelectorAll('[data-contact-id]').forEach(button=>{
  button.addEventListener('keydown',event=>{
   if(event.key==='Enter'||event.key===' '){event.preventDefault();button.click()}
  });
 });
}
function row(icon,title,detail,time,hideTime=false){return `<div class="list-item"><div class="list-avatar">${esc(icon)}</div><div class="list-main"><b>${esc(title)}</b><p>${esc(detail||'')}</p></div>${hideTime?'':`<time>${esc(time||'')}</time>`}</div>`}
function activityMarkup(items){return items.length?items.map(a=>`<div class="activity-row"><div class="activity-dot">${esc(a.icon||'◦')}</div><div class="activity-copy"><b>${esc(a.title)}</b><p>${esc(a.detail||'')}</p><time>${esc(a.time||'')}</time></div></div>`).join(''):'<div class="empty">暂无活动记录。可以在主页 API 配置完成后生成活动。</div>'}
function openChatThread(index){
 const item=data.messages[index];if(!item)return;
 let modal=$('chatThreadModal');
 if(!modal){modal=document.createElement('div');modal.id='chatThreadModal';modal.className='chat-thread-modal';modal.innerHTML='<div class="chat-thread-panel"><div class="chat-thread-head"><button type="button" id="closeChatThread">‹</button><div><b id="chatThreadName"></b><small>聊天记录</small></div></div><div id="chatThreadBody" class="chat-thread-body"></div></div>';document.body.appendChild(modal);$('closeChatThread').onclick=()=>modal.classList.remove('open');modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open')})}
 $('chatThreadName').textContent=item.contactName||item.name||'联系人';
 $('chatThreadBody').innerHTML=(item.messages||[]).map(m=>`<div class="chat-bubble-row ${m.fromMe?'mine':''}"><div class="chat-bubble">${esc(m.text||'')}</div></div>`).join('')||'<div class="empty">暂无聊天内容。</div>';
 modal.classList.add('open');
}
function renderBrowser(){
 const box=$('browserHistory');if(!box)return;
 box.innerHTML=data.browserHistory.length?data.browserHistory.map(x=>`<article class="browser-entry"><b>${esc(x.title||'浏览记录')}</b><p>${esc(x.url||'')}</p><small>${esc(x.detail||'')}</small></article>`).join(''):'<div class="empty">暂无浏览记录。</div>';
}
function renderXhs(){
 const box=$('xhsFeed');if(!box)return;
 box.innerHTML=data.xhsNotes.length?data.xhsNotes.map(x=>`<article class="glass xhs-entry"><div class="eyebrow">${esc(x.author||'推荐内容')}</div><h3>${esc(x.title||'生活笔记')}</h3><p>${esc(x.body||'')}</p>${x.tags?.length?`<div class="xhs-tags">${x.tags.map(t=>'#'+esc(t)).join('　')}</div>`:''}</article>`).join(''):'<div class="empty">暂无笔记内容。</div>';
}
function renderMail(){const box=$('mailList');if(!box)return;box.innerHTML=data.mailItems.length?data.mailItems.map((m,i)=>`<button class="mail-row ${m.read?'read':''}" data-mail-index="${i}" type="button"><span class="mail-mark">${m.read?'✉':'●'}</span><span class="mail-copy"><b>${esc(m.subject||'一封来信')}</b><small>${esc(m.from||'联系人')} · ${esc(m.time||'')}</small><span>${esc(m.preview||m.body||'')}</span></span></button>`).join(''):'<div class="empty">还没有收到邮件。点击右上角 ✧，让 TA 的邮箱收取一些新邮件。</div>';}
function renderMap(){const box=$('mapPlaces');if(!box)return;const visited=new Set(data.visitedPlaces||[]);box.innerHTML=data.mapPlaces.length?data.mapPlaces.map((p,i)=>`<article class="place-card"><div class="place-icon">${esc(p.emoji||'⌖')}</div><div class="place-main"><div class="place-top"><b>${esc(p.name||'常去地点')}</b><small>${esc(p.category||'地点')}</small></div><p>${esc(p.description||p.whyVisit||'')}</p><small class="muted">${esc(p.address||p.area||'')} ${p.distance?'· '+esc(p.distance):''}</small><button type="button" class="mini-action ${visited.has(String(p.id||i))?'selected':''}" data-place-visit="${i}">${visited.has(String(p.id||i))?'已去过 ✓':'标记为去过'}</button></div></article>`).join(''):'<div class="empty">还没有常去地点。点击右上角 ✧，生成符合 TA 生活轨迹的地点。</div>';}
function formatYuan(value){const raw=String(value??'').trim();if(!raw)return '';const cleaned=raw.replace(/^(?:RM|MYR|RMB|CNY|￥|¥|\$)\s*/i,'').replace(/\s*(?:RM|MYR|RMB|CNY)$/i,'').trim();return '￥'+esc(cleaned||raw);}

function renderDelivery(){const box=$('deliveryList');if(!box)return;box.innerHTML=data.deliveryItems.length?data.deliveryItems.map((d,i)=>`<article class="delivery-card"><div class="delivery-emoji">${esc(d.emoji||'🍱')}</div><div class="delivery-copy"><div class="place-top"><b>${esc(d.dish||d.name||'今日推荐')}</b><strong>${formatYuan(d.price)}</strong></div><small>${esc(d.restaurant||'附近餐馆')} · ${esc(d.tag||'推荐')}</small><p>${esc(d.description||'')}</p><button type="button" class="mini-action" data-order-index="${i}">加入模拟订单</button></div></article>`).join(''):'<div class="empty">暂无外卖推荐。点击右上角 ✧，看看 TA 今天想吃什么。</div>';const orders=$('deliveryOrders');if(orders)orders.innerHTML=data.deliveryOrders.length?data.deliveryOrders.slice().reverse().map(o=>`<article class="order-row"><b>${esc(o.dish)}</b><small>${esc(o.restaurant)} · ${esc(o.time)}</small><p>${formatYuan(o.price)} · ${esc(o.status||'已加入模拟订单')}${o.reply?' · '+esc(o.reply):''}</p></article>`).join(''):'<div class="empty compact">暂无订单</div>'; }
function renderShopping(){const box=$('shoppingList');if(!box)return;const wished=new Set(data.shoppingWishlist||[]);box.innerHTML=data.shoppingItems.length?data.shoppingItems.map((p,i)=>`<article class="shop-card"><div class="shop-emoji">${esc(p.emoji||'🛍️')}</div><div class="shop-copy"><div class="place-top"><b>${esc(p.name||'生活好物')}</b><strong>${p.price?formatYuan(p.price):''}</strong></div><small>${esc(p.brand||'日常精选')} · ${esc(p.category||'生活')}</small><p>${esc(p.description||p.reason||'')}</p><button type="button" class="mini-action ${wished.has(String(p.id||i))?'selected':''}" data-wish-index="${i}">${wished.has(String(p.id||i))?'已加入心愿单 ✓':'加入心愿单'}</button></div></article>`).join(''):'<div class="empty">暂无商品推荐。点击右上角 ✧，生成符合 TA 喜好的购物清单。</div>';const list=$('wishlistList');if(list)list.innerHTML=(data.shoppingWishlistItems||[]).map(x=>`<div class="wishlist-row"><span>♡</span><div><b>${esc(x.name)}</b><small>${esc(x.brand||'')} ${x.price?'· '+formatYuan(x.price):''}</small></div></div>`).join('')||'<div class="empty compact">心愿单还是空的。</div>'; }
function mailDetailMarkup(m,index){
 const legacy=(Array.isArray(m.replies)?m.replies:[]).map(r=>`<div class="mail-reply ${r.fromMe?'mine':''}"><small>${r.fromMe?'TA · 已发送':'寄件人 · 后续来信'} · ${esc(r.time||'')}</small><p>${esc(r.text)}</p></div>`).join('');
 const reply=m.charReply?`<div class="mail-character-reply"><div class="mail-character-reply-head"><b>${esc(selected?.name||'TA')} · 已发送回复</b><small>${esc(m.replyTime||m.time||'')}</small></div><p>${esc(m.charReply)}</p></div>`:'';
 return `<article class="mail-detail glass"><button type="button" class="text-btn mail-back" data-mail-back>‹ 返回收件箱</button><div class="mail-thread-from"><small>FROM · ${esc(m.from||'寄件人')}　${esc(m.time||'')}</small><h3>${esc(m.subject||'一封来信')}</h3></div><p class="mail-body">${esc(m.body||m.preview||'')}</p><div class="mail-thread-divider"><span>MAIL THREAD</span></div>${reply||'<div class="mail-no-reply">这封邮件暂时没有角色回复。</div>'}${legacy}</article>`;
}
function openMail(index){const m=data.mailItems[index];if(!m)return;m.read=true;save();const box=$('mailDetail');if(box)box.innerHTML=mailDetailMarkup(m,index);if($('mailListWrap'))$('mailListWrap').hidden=true;if(box)box.hidden=false;renderData();}

async function askCharacter(prompt){const cfg=getApi();if(!cfg)throw new Error('请先配置主页 API');const memory=await getCharacterMemoryContext();const base=String(cfg.apiBase).replace(/\/+$/,'');const res=await fetch(base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.apiKey},body:JSON.stringify({model:cfg.apiModel,messages:[{role:'system',content:`你是角色「${selected?.name||'当前联系人'}」。严格遵循角色人设、说话习惯、关系和长期记忆，不要跳出角色，不要替用户做决定。
${memory}`},{role:'user',content:prompt}],temperature:Number(cfg.temperature??0.8),max_tokens:700,stream:false})});const raw=await res.text();if(!res.ok)throw new Error('HTTP '+res.status);const obj=JSON.parse(raw);let content=obj.choices?.[0]?.message?.content||'';if(Array.isArray(content))content=content.map(x=>x.text||'').join('');content=String(content).trim();if(!content)throw new Error('角色没有返回内容');return content.replace(/^```[^\n]*|```$/g,'').trim();}

function renderData(){
 if($('activityAll'))$('activityAll').innerHTML=activityMarkup(data.activities);
 const statA=$('statActivities');if(statA)statA.textContent=String(data.activities.length).padStart(2,'0');const statU=$('statUnread');if(statU)statU.textContent=String(data.messages.length+(data.mailItems||[]).filter(m=>!m.read).length).padStart(2,'0');const statP=$('statPhotos');if(statP)statP.textContent=String(data.photos.length).padStart(2,'0');
 const ml=$('messageList');if(ml)ml.innerHTML=data.messages.map((x,i)=>`<button type="button" class="list-item message-thread" data-thread-index="${i}"><span class="list-avatar">▤</span><span class="list-main"><b>${esc(x.contactName||x.name||'联系人')}</b><p>${esc(x.preview||x.messages?.[x.messages.length-1]?.text||x.text||'')}</p></span><span class="thread-arrow">›</span></button>`).join('')||'<div class="empty">暂无聊天记录。</div>';
 if(ml)ml.querySelectorAll('[data-thread-index]').forEach(b=>b.addEventListener('click',()=>openChatThread(Number(b.dataset.threadIndex))));
 const cl=$('contactList');if(cl)cl.innerHTML=data.contacts.map(x=>row('♙',x.name,x.note||x.number,'',true)).join('')||'<div class="empty">暂无手机联系人。</div>';
 const music=$('musicList');if(music)music.innerHTML=data.songs.map(x=>row('♫',x.name,x.artist,'')).join('')||'<div class="empty">暂无播放记录。</div>';
 const notes=$('noteList');if(notes)notes.innerHTML=data.notes.map(x=>`<article class="glass note"><div class="eyebrow">${esc(x.time||'')}</div><b>${esc(x.title)}</b><p>${esc(x.body)}</p></article>`).join('')||'<div class="empty">暂无备忘录。</div>';
 const cal=$('calendarList');if(cal)cal.innerHTML=data.calendar.map(x=>`<article class="glass note"><div class="eyebrow">${esc(x.time||'')}</div><b>${esc(x.title)}</b><p>${esc(x.detail)}</p></article>`).join('')||'<div class="empty">暂无日程。</div>';
 const songTitle=$('songTitle');if(songTitle)songTitle.textContent=data.songs[0]?.name||'暂无播放记录';
 const songArtist=$('songArtist');if(songArtist)songArtist.textContent=data.songs[0]?.artist||'';
 const pg=$('photoGrid');if(pg)pg.innerHTML=data.photos.length?data.photos.map(p=>`<div class="photo">${esc(p.title||'照片')}</div>`).join(''):'<div class="empty" style="grid-column:1/-1">暂无照片。</div>';
 renderBrowser();renderXhs();renderMail();renderMap();renderDelivery();renderShopping();if($('homeView')?.classList.contains('active'))applyAppearance();
}
async function getCharacterMemoryContext(){
 if(!selected)return '';
 const parts=[];
 // Current profile and selected character settings are shared with the homepage.
 const profile=[
  ['角色身份',selected.role],['性格',selected.personality],['外貌',selected.appearance],
  ['说话方式',selected.speech],['背景',selected.background],['角色规则',selected.instructions]
 ];
 profile.forEach(([k,v])=>{if(v&&String(v).trim())parts.push(k+'：'+String(v).trim())});
 // Chat settings are stored IndexedDB-first; read the same database/store as the homepage.
 let meta={};
 try{
  const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('love-record-chat-meta-db-v1');
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  if(db.objectStoreNames.contains('contactMeta')){
   const row=await new Promise((resolve,reject)=>{
    const req=db.transaction('contactMeta','readonly').objectStore('contactMeta').get(String(selected.id));
    req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
   });
   meta=row?.data||{};
  }
  db.close();
 }catch(e){console.warn('[CHECK IN] character memory DB read skipped',e)}
 // Older builds may still have the legacy metadata in localStorage.
 if(!Object.keys(meta).length){
  try{const all=JSON.parse(localStorage.getItem('love-record-chat-meta-v1')||localStorage.getItem('love-record-chat-meta-v2')||'{}');meta=all[String(selected.id)]||{}}catch{}
 }
 const memoryFields=[
  ['角色长期记忆',meta.longTermMemory],['角色记忆补充',meta.memory],['角色备注',meta.remark],
  ['角色背景补充',meta.characterMemory],['关系与重要约定',meta.relationshipMemory]
 ];
 memoryFields.forEach(([k,v])=>{if(v&&String(v).trim())parts.push(k+'：'+String(v).trim())});
 // Sync the character's selected worldbook only (not every unrelated worldbook).
 try{
  const state=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');
  const world=(Array.isArray(state.worlds)?state.worlds:[]).find(w=>String(w.id)===String(meta.worldId));
  if(world){
   const entries=Array.isArray(world.entries)?world.entries:[];
   const body=entries.map(e=>[e.note,e.content].filter(Boolean).join('：')).filter(Boolean).join('\n')||
    [world.description,world.locations,world.rules].filter(Boolean).join('\n');
   if(body)parts.push('角色当前启用的世界书《'+(world.name||'未命名')+'》：'+body.slice(0,9000));
  }
 }catch(e){console.warn('[CHECK IN] worldbook context read skipped',e)}
 // Include recent real chat history so generated phone conversations continue established facts and relationships.
 try{
  const threads=JSON.parse(localStorage.getItem('love-record-chat-threads-v2')||'{}');
  const history=Array.isArray(threads[String(selected.id)])?threads[String(selected.id)]:[];
  const recent=history.slice(-24).map(m=>(m.role==='assistant'?'角色':'用户')+'：'+String(m.text||'').trim()).filter(x=>x.length>3);
  if(recent.length)parts.push('最近真实聊天记录（用于保持连续性，不要照抄）：\n'+recent.join('\n').slice(-7000));
 }catch(e){console.warn('[CHECK IN] recent chat context read skipped',e)}
 return parts.join('\n\n').slice(0,14000);
}
async function generateForApp(view,button){
 if(!selected){toast('请先选择联系人');return}
 const cfg=getApi();if(!cfg){toast('请先在 LOVE RECORD 主页配置 API');return}
 const labels={messages:'联系人之间的聊天',photos:'相册照片',music:'音乐播放记录',contactsApp:'手机通讯录中的其他人',calendar:'日历安排',notes:'私人备忘录',browser:'浏览器搜索与浏览记录',xiaohongshu:'小红书笔记',activity:'手机活动',mail:'私人邮箱收件',map:'角色常去地点',delivery:'外卖菜单与餐厅推荐',shopping:'个人购物推荐'};
 const label=labels[view]||'手机内容';
 button.disabled=true;button.classList.add('loading');button.innerHTML='…';toast('正在生成....');
 const isChat=view==='messages';
 let characterMemory='';
 let prompt=isChat
 ?`请为角色「${selected.name||'当前角色'}」的模拟手机生成5-7个【其他联系人】的聊天会话。绝对不要把手机主人自己列为联系人，也不要把聊天内容写成主人单方面自言自语。每个联系人生成4-6条有来有回的消息，sender只能是联系人名字或“${selected.name||'我'}”，并用fromMe布尔值标记是否由手机主人发送。返回JSON数组，每项格式：{"contactName":"对方姓名","preview":"最近一条消息摘要","messages":[{"sender":"对方姓名","fromMe":false,"text":"消息"},{"sender":"${selected.name||'我'}","fromMe":true,"text":"回复"}]}。对话自然、有上下文、符合人物设定。必须参考以下角色记忆、设定和近期聊天上下文，不能违背已发生的事情，也不能把用户与角色的关系、称呼、共同经历随意改写：\n${characterMemory||'暂无额外记忆资料'}。`
 :`请为角色「${selected.name||'当前角色'}」的模拟手机生成5-7条不同的${label}内容。必须符合角色设定，不要把手机主人自己当作通讯录联系人。只返回JSON数组。${view==='contactsApp'?'每项字段：name（其他人的姓名）、number（随机但格式合理的电话号码）、note（关系或备注）。禁止生成角色本人姓名或本人号码。':''}${view==='browser'?'每项字段：title（搜索标题）、url（网址或域名）、detail（简短浏览摘要）。':''}${view==='xiaohongshu'?'每项字段：author（博主昵称）、title（笔记标题）、body（笔记正文，具体自然）、tags（标签数组）。':''}${view==='photos'?'每项字段：title、detail。':''}${view==='music'?'每项字段：title、artist。':''}${view==='calendar'?'每项字段：title、time、detail。':''}${view==='notes'?'每项字段：title、time、body。':''}${view==='activity'?'每项字段：title、time、detail。':''}${view==='mail'?'每项字段：from、subject、preview、body、time、category。':''}${view==='map'?'每项字段：name、category、emoji、address、description、whyVisit、distance。':''}${view==='delivery'?'每项字段：restaurant、dish、price、emoji、tag、description、eta。':''}${view==='shopping'?'每项字段：name、brand、price、emoji、category、description、reason。':''}请生成一批全新的内容，不要沿用或拼接此前查岗生成的旧内容。角色身份：${selected.role||''}；角色设定：${selected.persona||selected.personality||''}；背景：${selected.background||''}；指令：${selected.instructions||''}。以下是必须参考的角色记忆、设定和近期聊天上下文：\n${characterMemory||'暂无额外记忆资料'}。`;
 if(view==='mail')prompt=`请为角色「${selected.name||'当前角色'}」的私人手机邮箱生成5-7封近期收到的邮件。每封邮件都必须包含一位合理的外部寄件人（同事、朋友、家人、客户等），以及角色「${selected.name||'当前角色'}」本人针对该邮件写出的完整邮件回复。注意：回复者必须是手机主人/当前 char，而不是用户；这是角色自己的邮箱。每封邮件只生成一轮完整邮件往来，不要要求用户填写回复。只返回JSON数组，每项字段：from（外部寄件人）、subject（主题）、preview（摘要）、body（寄件人邮件正文，80-180字）、time（近期时间）、category（分类）、charReply（当前角色本人发出的回复，50-130字，符合其职业、性格和语气）、replyTime（回复时间）。正文和回复都要自然，有具体上下文，不要虚构已发生的真实订单或事实。参考角色资料：\n${characterMemory||'暂无额外记忆'}。`;
 if(view==='map')prompt=`为角色「${selected.name||'当前角色'}」生成6-8个生活地图上的常去地点，供模拟手机地图浏览。依据角色职业、背景、城市设定和兴趣来设计，地点可以是咖啡馆、工作地点、公园、书店、餐厅、花店等；不要声称实时营业状态，不要生成精确真实个人住址。只返回JSON数组，每项字段：name、category、emoji、address（概略街区或城市描述，不含私人住址）、description、whyVisit、distance。必须符合角色世界观和人设。
${characterMemory||'暂无额外记忆'}。`;
 if(view==='delivery')prompt=`为角色「${selected.name||'当前角色'}」生成6-8条模拟外卖推荐，基于角色口味、生活习惯、所在地设定。这里只是角色手机中的虚构外卖记录，不连接真实商家、不进行真实支付。只返回JSON数组，每项字段：restaurant、dish、price（数字，虚构人民币价格，使用人民币金额尺度）、emoji、tag、description、eta。内容自然且符合角色口味。
${characterMemory||'暂无额外记忆'}。`;
 if(view==='shopping')prompt=`为角色「${selected.name||'当前角色'}」生成6-8件模拟购物商品，符合角色职业、兴趣、日常需要和审美。只用于虚构手机中的浏览和心愿单，不是真实购物、不产生真实付款。只返回JSON数组，每项字段：name、brand、price（数字，虚构人民币价格，使用人民币金额尺度）、emoji、category、description、reason。避免重复商品。
${characterMemory||'暂无额外记忆'}。`;
 try{
  characterMemory=await getCharacterMemoryContext();
  prompt += `\n\n角色人设、世界书、长期记忆与近期真实聊天上下文（优先遵循，不得编造冲突事实）：\n${characterMemory||'暂无额外记忆资料'}。`;
  const base=String(cfg.apiBase).replace(/\/+$/,'');
  const res=await fetch(base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.apiKey},body:JSON.stringify({model:cfg.apiModel,messages:[{role:'system',content:'你是 LOVE RECORD 查岗手机内容生成器。严格只输出有效 JSON 数组，不要 Markdown 代码块、解释或数组以外的文字。'}, {role:'user',content:prompt}],temperature:Number(cfg.temperature??0.8),max_tokens:5000,stream:false})});
  const raw=await res.text();if(!res.ok)throw new Error('HTTP '+res.status);
  const obj=JSON.parse(raw);let content=obj.choices?.[0]?.message?.content||'';
  if(Array.isArray(content))content=content.map(x=>x.text||'').join('');
  content=String(content).replace(/```(?:json)?|```/gi,'').trim();
  const a=content.indexOf('['),b=content.lastIndexOf(']');if(a<0||b<a)throw new Error('返回格式不正确');
  const rows=JSON.parse(content.slice(a,b+1));if(!Array.isArray(rows)||!rows.length)throw new Error('没有生成内容');
  const stamp=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
  const replace=(arr,items)=>{data[arr]=items};
  if(isChat){
   const chats=rows.slice(0,7).map((x,i)=>({contactName:String(x.contactName||x.name||`联系人${i+1}`),preview:String(x.preview||x.messages?.at?.(-1)?.text||'新消息'),messages:(Array.isArray(x.messages)?x.messages:[]).slice(0,6).map(m=>({sender:String(m.sender||x.contactName||'联系人'),fromMe:!!m.fromMe,text:String(m.text||'')}))}));
   replace('messages',chats);
  }else if(view==='photos')replace('photos',rows.slice(0,7).map(x=>({title:x.title||'新照片',detail:x.detail||x.body||'',time:stamp})));
  else if(view==='music')replace('songs',rows.slice(0,7).map(x=>({name:x.title||x.name||'新曲目',artist:x.artist||x.detail||''})));
  else if(view==='contactsApp')replace('contacts',rows.slice(0,7).map((x,i)=>({name:String(x.name||`联系人${i+1}`),number:String(x.number||''),note:String(x.note||x.detail||'')})));
  else if(view==='calendar')replace('calendar',rows.slice(0,7).map(x=>({time:x.time||stamp,title:x.title||'日程安排',detail:x.detail||x.body||''})));
  else if(view==='notes')replace('notes',rows.slice(0,7).map(x=>({title:x.title||'新备忘录',body:x.body||x.detail||'',time:x.time||stamp})));
  else if(view==='browser')replace('browserHistory',rows.slice(0,7).map(x=>({title:x.title||'搜索记录',url:x.url||'',detail:x.detail||''})));
  else if(view==='xiaohongshu')replace('xhsNotes',rows.slice(0,7).map(x=>({author:x.author||'推荐博主',title:x.title||'生活笔记',body:x.body||x.detail||'',tags:Array.isArray(x.tags)?x.tags:[]})));
  else if(view==='mail'){const fresh=rows.slice(0,10).map((x,i)=>({id:'mail-'+Date.now()+'-'+i,from:String(x.from||'联系人'),subject:String(x.subject||'生活来信'),preview:String(x.preview||x.body||''),body:String(x.body||x.preview||''),time:String(x.time||stamp),category:String(x.category||'收件箱'),read:false,charReply:String(x.charReply||x.reply||''),replyTime:String(x.replyTime||stamp),replies:[]}));data.mailItems=[...fresh,...(data.mailItems||[])].slice(0,40);}
  else if(view==='map')replace('mapPlaces',rows.slice(0,12).map((x,i)=>({id:'place-'+Date.now()+'-'+i,name:String(x.name||'常去地点'),category:String(x.category||'地点'),emoji:String(x.emoji||'⌖'),address:String(x.address||''),description:String(x.description||x.whyVisit||''),whyVisit:String(x.whyVisit||''),distance:String(x.distance||'')})));
  else if(view==='delivery')replace('deliveryItems',rows.slice(0,10).map(x=>({restaurant:String(x.restaurant||'附近餐馆'),dish:String(x.dish||'今日推荐'),price:String(x.price||''),emoji:String(x.emoji||'🍱'),tag:String(x.tag||'推荐'),description:String(x.description||''),eta:String(x.eta||'')})));
  else if(view==='shopping')replace('shoppingItems',rows.slice(0,12).map((x,i)=>({id:'product-'+Date.now()+'-'+i,name:String(x.name||'生活好物'),brand:String(x.brand||''),price:String(x.price||''),emoji:String(x.emoji||'🛍️'),category:String(x.category||'生活'),description:String(x.description||''),reason:String(x.reason||'')})));
  else replace('activities',rows.slice(0,7).map(x=>({time:x.time||stamp,icon:'✧',title:x.title||'手机活动',detail:x.detail||x.body||''})));
  save();renderData();toast(`生成完成 · ${Math.min(rows.length,7)} 条`);
 }catch(e){toast('生成失败：'+(e.message||'请检查 API 配置'))}
 finally{button.disabled=false;button.classList.remove('loading');button.innerHTML='✧'}
}
renderHomeClock();setInterval(renderHomeClock,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderHomeClock()});
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.view)));
$('homeAppearanceButton')?.addEventListener('click',()=>show('appearance'));
document.querySelectorAll('[data-home]').forEach(b=>b.addEventListener('click',()=>show('home')));
document.querySelectorAll('[data-contacts]').forEach(b=>b.addEventListener('click',()=>{renderContacts();show('contacts')}));
$('backContacts')?.addEventListener('click',()=>{renderContacts();show('contacts')});
$('backHome').addEventListener('click',()=>{
 try{
  if(window.parent&&window.parent!==window){
   window.parent.postMessage({type:'LR_CLOSE_EXTERNAL_APP'},location.origin);
   return;
  }
 }catch(e){}
 try{sessionStorage.setItem('lr-skip-intro-once','1')}catch(e){}
 window.location.assign('./index.html');
});

$('playMusic')?.addEventListener('click',()=>toast('此版本展示播放记录，尚未接入音频播放。'));


function bindPhoneApps(){
 $('wallpaperChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-wallpaper]');if(b)setAppearance('wallpaper',b.dataset.wallpaper)});
 document.querySelectorAll('[data-icon-style]').forEach(b=>b.addEventListener('click',()=>setAppearance('iconStyle',b.dataset.iconStyle)));
 document.querySelectorAll('[data-case-style]').forEach(b=>b.addEventListener('click',()=>setAppearance('caseStyle',b.dataset.caseStyle)));
 $('dynamicWallpaper')?.addEventListener('change',e=>setAppearance('dynamicWallpaper',e.target.checked));
 $('appearanceSignature')?.addEventListener('change',e=>setAppearance('signature',e.target.value.slice(0,70)));
 $('wallpaperUpload')?.addEventListener('change',e=>handleWallpaperUpload(e.target.files?.[0]));
 $('homeWidgetPhotoUpload')?.addEventListener('change',e=>{handleHomeWidgetUpload(e.target.files?.[0],activeHomePhotoSlot);e.target.value=''});
 $('homePhotoWidget')?.addEventListener('click',()=>{activeHomePhotoSlot=0;$('homeWidgetPhotoUpload')?.click()});
 $('homePhotoWidget2')?.addEventListener('click',()=>{activeHomePhotoSlot=1;$('homeWidgetPhotoUpload')?.click()});
 $('widgetPhotoChoose')?.addEventListener('click',()=>{activeHomePhotoSlot=0;$('homeWidgetPhotoUpload')?.click()});
 $('widgetPhotoChoose2')?.addEventListener('click',()=>{activeHomePhotoSlot=1;$('homeWidgetPhotoUpload')?.click()});
 $('widgetPhotoReset')?.addEventListener('click',()=>{data.appearance=data.appearance||emptyData().appearance;data.appearance.homeWidgetImages=['',''];data.appearance.homeWidgetImage='';save();renderAppearance();toast('已恢复默认照片格')});
 $('fontColorChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-font-color]');if(b)setAppearance('fontColor',b.dataset.fontColor)});
 $('fontColorPicker')?.addEventListener('change',e=>{if(/^#[0-9a-fA-F]{6}$/.test(e.target.value))setAppearance('fontColor',e.target.value)});
 $('clearCustomWallpaper')?.addEventListener('click',()=>setAppearance('wallpaperData',''));
 $('appIconEditor')?.addEventListener('click',e=>{const upload=e.target.closest('[data-icon-upload]');if(upload){const item=upload.closest('.app-icon-edit-item');item?.querySelector('input[data-icon-file]')?.click();return}const reset=e.target.closest('[data-icon-reset]');if(reset){const id=reset.dataset.iconReset;data.appearance=data.appearance||emptyData().appearance;data.appearance.appIcons=data.appearance.appIcons||{};delete data.appearance.appIcons[id];save();renderAppIconEditor();applyAppearance();toast('已恢复默认图标')}});
 $('appIconEditor')?.addEventListener('change',e=>{const input=e.target.closest('input[data-icon-file]');if(input&&input.files?.[0])handleAppIconUpload(input.files[0],input.dataset.iconFile,input)});
 $('mailList')?.addEventListener('click',e=>{const b=e.target.closest('[data-mail-index]');if(b)openMail(Number(b.dataset.mailIndex))});
 $('mailDetail')?.addEventListener('click',e=>{if(e.target.closest('[data-mail-back]')){$('mailDetail').hidden=true;$('mailListWrap').hidden=false;return}});
 $('mapPlaces')?.addEventListener('click',e=>{const b=e.target.closest('[data-place-visit]');if(!b)return;const p=data.mapPlaces[Number(b.dataset.placeVisit)];if(!p)return;const id=String(p.id||b.dataset.placeVisit);data.visitedPlaces=data.visitedPlaces||[];if(!data.visitedPlaces.includes(id))data.visitedPlaces.push(id);data.activities.unshift({title:'到访 '+p.name,detail:p.description||p.address,time:new Date().toLocaleString()});data.activities=data.activities.slice(0,50);save();renderMap();toast('已记录到访地点')});
 $('deliveryList')?.addEventListener('click',async e=>{const b=e.target.closest('[data-order-index]');if(!b)return;const item=data.deliveryItems[Number(b.dataset.orderIndex)];if(!item)return;const order={id:'order-'+Date.now(),restaurant:item.restaurant,dish:item.dish,price:item.price,time:new Date().toLocaleString(),status:'模拟订单已创建（未真实下单或付款）',reply:''};data.deliveryOrders.push(order);save();renderDelivery();toast('已加入模拟订单');try{order.reply=await askCharacter(`手机主人在你的模拟外卖 APP 里把「${item.dish}」（${item.restaurant}）加入了模拟订单。请以你本人的语气自然回应一句，30字以内。不要声称真实支付或真实配送。`);save();renderDelivery()}catch(err){console.warn('[CHECK IN] delivery character reaction skipped',err)}});
 $('shoppingList')?.addEventListener('click',e=>{const b=e.target.closest('[data-wish-index]');if(!b)return;const item=data.shoppingItems[Number(b.dataset.wishIndex)];if(!item)return;const id=String(item.id||b.dataset.wishIndex);data.shoppingWishlist=data.shoppingWishlist||[];data.shoppingWishlistItems=data.shoppingWishlistItems||[];if(data.shoppingWishlist.includes(id)){data.shoppingWishlist=data.shoppingWishlist.filter(x=>x!==id);data.shoppingWishlistItems=data.shoppingWishlistItems.filter(x=>String(x.id)!==id);toast('已从心愿单移除')}else{data.shoppingWishlist.push(id);data.shoppingWishlistItems.push({...item,id});toast('已加入心愿单')}save();renderShopping()});
}
renderContacts();bindPhoneApps();show('contacts');
window.__LOVE_RECORD_CHECKIN={getSelected:()=>selected,getData:()=>data,refreshContacts:renderContacts};
})();