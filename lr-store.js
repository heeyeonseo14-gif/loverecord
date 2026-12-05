(function(){
 'use strict';
 const DB_NAME='lr-store-db-v1', DB_VERSION=1, APP_STORE='apps', DATA_STORE='appData';
 const $=id=>document.getElementById(id);
 const state={view:'home',mode:'visual',category:'全部',query:'',apps:[],publicApps:[],editingId:'',components:[],icon:'✧',iconImage:'',toastTimer:null,cloud:null,cloudPromise:null,cloudError:'',iconTargetAppId:''};
 const iconChoices=['✧','♡','✦','☼','☁','☾','♫','▤','✎','✓','⌂','◇','♧','☕','🌷','🎮','📷','📚','🗓️','💌'];
 const templates=[
  {id:'diary',name:'日常日记',category:'记录',desc:'写下每天的小事、心情和想留下的瞬间。',icon:'📔',tone:'lav',components:[{type:'title',value:'今天的日记'},{type:'text',value:'把想记住的事情，轻轻放在这里。'},{type:'input',value:'今天的日期',field:'date'},{type:'textarea',value:'今天发生了什么？',field:'entry'},{type:'button',value:'保存日记'}]},
  {id:'todo',name:'轻量待办',category:'效率',desc:'整理今天要做的事情，完成一项就勾选一项。',icon:'✓',tone:'mint',components:[{type:'title',value:'今日待办'},{type:'text',value:'慢慢来，一件一件完成。'},{type:'input',value:'添加一件待办',field:'todo'},{type:'button',value:'保存清单'}]},
  {id:'finance',name:'随手记账',category:'工具',desc:'简单记录支出项目和金额，留意日常开销。',icon:'🧾',tone:'butter',components:[{type:'title',value:'今日记账'},{type:'text',value:'记录每一笔日常开销。'},{type:'input',value:'消费项目',field:'item'},{type:'input',value:'金额',field:'amount'},{type:'textarea',value:'备注',field:'note'},{type:'button',value:'保存记录'}]},
  {id:'mood',name:'心情收藏夹',category:'生活',desc:'收集喜欢的句子、心情和生活里的小灵感。',icon:'🌷',tone:'peach',components:[{type:'title',value:'今天的心情'},{type:'text',value:'给此刻的自己留一点空间。'},{type:'textarea',value:'写下此刻的想法…',field:'mood'},{type:'button',value:'收藏这一刻'}]},
  {id:'game',name:'点击小乐园',category:'游戏',desc:'一个简单的点击计数小游戏，可以继续扩展玩法。',icon:'🎮',tone:'lav',components:[{type:'title',value:'点击小乐园'},{type:'text',value:'来试试你能点多少次！'},{type:'button',value:'开始点击'}]},
  {id:'collection',name:'我的收藏',category:'生活',desc:'收集链接、想法、照片说明或喜欢的东西。',icon:'♡',tone:'peach',components:[{type:'title',value:'我的收藏'},{type:'input',value:'收藏名称',field:'name'},{type:'textarea',value:'写一点介绍…',field:'description'},{type:'button',value:'保存收藏'}]}
 ];
 function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 function toast(s){const el=$('storeToast');el.textContent=String(s||'');el.classList.add('show');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.remove('show'),2600)}
 const STORE_PACKAGE_MAX=650000;
 function isStoreDownload(app){return !!app&&(app.storeRole==='consumer'||app.source==='lr-store');}
 function assertCanEditSource(app){if(isStoreDownload(app))throw new Error('这是从 LR STORE 下载的应用，源代码由原作者维护。你只能更换本机应用图标。');}
 function loadScript(src){return new Promise((resolve,reject)=>{const existing=[...document.scripts].find(x=>x.dataset.lrCloudSrc===src);if(existing){if(existing.dataset.loaded==='1')return resolve();existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return}const script=document.createElement('script');script.src=src;script.async=true;script.dataset.lrCloudSrc=src;script.onload=()=>{script.dataset.loaded='1';resolve()};script.onerror=()=>reject(new Error('Firebase SDK 加载失败'));document.head.appendChild(script)})}
 async function initCloud(){if(state.cloud)return state.cloud;if(state.cloudPromise)return state.cloudPromise;state.cloudPromise=(async()=>{const cfg=window.LR_FIREBASE_CONFIG;if(!cfg?.apiKey||!cfg?.projectId)throw new Error('Firebase Web 配置不可用');const base='https://www.gstatic.com/firebasejs/13.4.0/';await loadScript(base+'firebase-app-compat.js');await loadScript(base+'firebase-auth-compat.js');await loadScript(base+'firebase-firestore-compat.js');if(!firebase.apps.length)firebase.initializeApp(cfg);const auth=firebase.auth();try{await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)}catch(e){console.warn('[LR STORE] Auth persistence fallback',e)}let user=auth.currentUser;if(!user){const credential=await auth.signInAnonymously();user=credential?.user||auth.currentUser}if(!user?.uid)throw new Error('无法建立匿名用户身份');state.cloud={auth,db:firebase.firestore(),user};return state.cloud})().catch(e=>{state.cloudPromise=null;throw e});return state.cloudPromise}
 function publicPackage(app){return {schemaVersion:1,name:String(app.name||'').slice(0,30),description:String(app.description||'').slice(0,90),category:String(app.category||'其他').slice(0,20),icon:String(app.icon||'✧').slice(0,12),iconImage:String(app.iconImage||''),tone:String(app.tone||'lav'),mode:app.mode==='code'?'code':'visual',components:Array.isArray(app.components)?app.components:[],html:String(app.html||''),css:String(app.css||''),js:String(app.js||''),version:1}}
 function bytesOf(s){return new TextEncoder().encode(s).length}
 async function loadPublicApps(){try{const {db}=await initCloud();const snap=await db.collection('lrStoreApps').where('status','==','published').limit(50).get();state.publicApps=snap.docs.map(doc=>({id:doc.id,...doc.data()})).sort((a,b)=>(b.publishedAt||0)-(a.publishedAt||0));state.cloudError='';renderPublicSections();return state.publicApps}catch(e){console.warn('[LR STORE] public catalog unavailable',e);state.publicApps=[];state.cloudError=e.message||'云端连接失败';renderPublicSections();return []}}
 function publicAppRow(app){const installed=state.apps.find(a=>a.publicDocId===app.id);return '<article class="app-row"><div>'+appIconMarkup({icon:app.icon,iconImage:safeImageData(app.iconImage),tone:app.tone})+'</div><div class="app-row-main"><div class="app-row-title">'+esc(app.name)+'</div><div class="app-row-meta">'+esc(app.category||'其他')+' · '+esc(app.creatorName||'LR 创作者')+' · v'+esc(app.version||1)+'</div><div class="app-row-desc">'+esc(app.description||'暂无介绍')+'</div></div><div class="row-actions"><button class="tiny-btn" data-public-detail="'+esc(app.id)+'">详情</button><button class="tiny-btn primary" '+(installed&&installed.remoteVersion===app.version?'disabled':'')+' data-public-install="'+esc(app.id)+'">'+(installed?(installed.remoteVersion===app.version?'已安装':'更新'):'获取')+'</button></div></article>'}
 function renderPublicSections(){const q=state.query.toLowerCase(),cat=state.category;const matches=state.publicApps.filter(a=>(cat==='全部'||a.category===cat)&&(!q||(String(a.name||'')+' '+String(a.description||'')+' '+String(a.category||'')).toLowerCase().includes(q)));const home=$('homePublicApps');if(home)home.innerHTML=matches.slice(0,6).map(publicAppRow).join('')||(state.cloudError?'<div class="empty-state"><div class="empty-icon">☁</div><strong>暂时无法连接公共商店</strong><p>'+esc(state.cloudError)+'</p></div>':'<div class="empty-state"><div class="empty-icon">☁</div><strong>公共应用广场</strong><p>目前还没有公开应用。你可以成为第一位创作者。</p></div>');const games=$('publicGameApps');if(games)games.innerHTML=state.publicApps.filter(a=>a.category==='游戏').map(publicAppRow).join('')||(state.cloudError?'<div class="empty-state">公共商店连接失败：'+esc(state.cloudError)+'</div>':'<div class="empty-state">暂时还没有公开游戏</div>')}
 async function publishLocalApp(id){
  const app=state.apps.find(a=>a.id===id);if(!app)return;
  if(isStoreDownload(app)){toast('下载的应用只能更换本机图标，不能修改或重新发布作者代码');return}
  let stage='准备发布';
  try{
    if(!confirm('发布后，这个 APP 的名称、介绍、图标和程序代码会立即公开，所有 LOVE RECORD 用户都可以下载。请确认没有放入密码、API Key、私人资料或不属于你的内容。'))return;
    toast('正在连接公共商店…');
    stage='建立 Firebase 身份';
    const {db,user}=await initCloud();
    const pkg=JSON.stringify(publicPackage(app));
    if(bytesOf(pkg)>STORE_PACKAGE_MAX)throw new Error('应用包超过 650 KB。请压缩图片或删减资源后再发布。');
    const docId=(user.uid+'_'+app.id).replace(/[^a-zA-Z0-9_-]/g,'_');
    const ref=db.collection('lrStoreApps').doc(docId);

    // A first-time publish has no public document yet. Do NOT read that missing
    // document: current Firestore rules intentionally allow reads only for
    // published entries or owned existing entries, so a get() on a missing doc
    // is denied before the create batch can run.
    let oldExists=false,oldData=null;
    const isKnownPublished=!!app.publicDocId&&app.publicDocId===docId&&app.published===true;
    if(isKnownPublished){
      stage='读取已发布版本';
      const oldSnap=await ref.get();
      if(oldSnap.exists){
        oldData=oldSnap.data();
        if(oldData.ownerUid!==user.uid)throw new Error('应用标识冲突，请复制作品后重新保存');
        oldExists=true;
      }else{
        // A stale local publication marker is treated as a fresh publish.
        oldExists=false;oldData=null;
      }
    }

    stage='上传应用包和公开资料';
    const now=Date.now(),version=oldExists?(Number(oldData.version)||1)+1:1;
    const batch=db.batch();
    batch.set(ref.collection('packages').doc('v'+version),{appPackage:pkg,version,updatedAt:now});
    batch.set(ref,{
      ownerUid:user.uid,creatorName:'LR 创作者',name:app.name,
      description:app.description||'',category:app.category||'其他',
      icon:app.icon||'✧',
      iconImage:(safeImageData(app.iconImage)&&app.iconImage.length<=40000)?app.iconImage:'',
      tone:app.tone||'lav',version,status:'published',
      publishedAt:oldExists?(oldData.publishedAt||now):now,updatedAt:now
    });
    await batch.commit();

    stage='保存本机发布状态';
    app.publicDocId=docId;app.published=true;app.remoteVersion=version;app.ownerUid=user.uid;app.storeRole='author';
    await dbRequest(APP_STORE,'readwrite','put',app);
    await loadApps();await loadPublicApps();renderAll();
    toast(oldExists?'公共应用已更新':'已发布到 LR STORE');
    if(state.view==='detail')openDetail(id);
  }catch(e){
    console.error('[LR STORE] publish failed at '+stage,e);
    const code=e?.code?String(e.code)+' · ':'';
    toast('发布失败（'+stage+'）：'+code+(e.message||'请检查网络与 Firebase 设置'));
  }
}
 async function unpublishLocalApp(id){const app=state.apps.find(a=>a.id===id);if(!app?.publicDocId)return;if(isStoreDownload(app)){toast('只有原作者可以下架公共应用');return}try{if(!confirm('确定将这个 APP 从公共商店下架吗？其他用户将无法再获取；已经安装的用户仍可继续使用。'))return;const {db,user}=await initCloud();const ref=db.collection('lrStoreApps').doc(app.publicDocId);const snap=await ref.get();if(snap.exists&&snap.data().ownerUid!==user.uid)throw new Error('只有原发布者可以下架');const packages=await ref.collection('packages').get();for(let i=0;i<packages.docs.length;i+=450){const batch=db.batch();packages.docs.slice(i,i+450).forEach(d=>batch.delete(d.ref));await batch.commit()}if(snap.exists)await ref.delete();app.publicDocId='';app.published=false;app.remoteVersion=0;app.storeRole='author';app.ownerUid=user.uid;await dbRequest(APP_STORE,'readwrite','put',app);await loadApps();await loadPublicApps();renderAll();toast('应用已从公共商店下架');if(state.view==='detail')openDetail(id)}catch(e){console.error('[LR STORE] unpublish failed',e);toast('下架失败：'+(e.message||'请稍后重试'))}}
 async function installPublicApp(docId){
  try{
   let remote=state.publicApps.find(a=>a.id===docId);
   if(!remote){await loadPublicApps();remote=state.publicApps.find(a=>a.id===docId)}
   if(!remote)throw new Error('找不到这个公共应用');
   const {db,user}=await initCloud();
   const snap=await db.collection('lrStoreApps').doc(docId).get();
   if(!snap.exists||snap.data().status!=='published')throw new Error('应用已下架或不存在');
   remote={id:snap.id,...snap.data()};
   const packageSnap=await db.collection('lrStoreApps').doc(docId).collection('packages').doc('v'+remote.version).get();
   if(!packageSnap.exists)throw new Error('应用版本文件不存在');
   const raw=String(packageSnap.data().appPackage||'');
   if(!raw||bytesOf(raw)>STORE_PACKAGE_MAX)throw new Error('应用包无效或超过大小限制');
   const pkg=JSON.parse(raw);
   if(pkg.schemaVersion!==1||!pkg.name||!['code','visual'].includes(pkg.mode))throw new Error('暂不支持这个应用包版本');
   const existing=state.apps.find(a=>a.publicDocId===docId);
   const localId=existing?.id||('remote_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8));
   // If the publisher installs their own listing, preserve the original creator role.
   const isOwnCreatorCopy=String(remote.ownerUid||'')===String(user.uid||'');
   const hasPersonalIcon=!!existing?.localIconCustomized;
   const publishedIcon=String(pkg.icon||'✧');
   const publishedIconImage=safeImageData(pkg.iconImage);
   const app={
    id:localId,
    name:String(pkg.name).slice(0,30),description:String(pkg.description||'').slice(0,90),category:String(pkg.category||'其他'),
    icon:hasPersonalIcon?existing.icon:publishedIcon,
    iconImage:hasPersonalIcon?existing.iconImage:publishedIconImage,
    publishedIcon,publishedIconImage,localIconCustomized:hasPersonalIcon,
    tone:String(pkg.tone||'lav'),mode:pkg.mode,
    components:Array.isArray(pkg.components)?pkg.components:[],html:String(pkg.html||''),css:String(pkg.css||''),js:String(pkg.js||''),
    installed:true,createdAt:existing?.createdAt||Date.now(),updatedAt:Date.now(),
    publicDocId:docId,remoteVersion:Number(remote.version)||1,published:true,
    ownerUid:String(remote.ownerUid||''),
    storeRole:isOwnCreatorCopy?'author':'consumer',
    source:isOwnCreatorCopy?'local':'lr-store'
   };
   await dbRequest(APP_STORE,'readwrite','put',app);
   await loadApps();renderAll();
   try{parent.postMessage({type:'LR_STORE_REFRESH_LAUNCHER'},'*')}catch{}
   toast(existing?(hasPersonalIcon?'应用已更新，已保留你的本机图标':'应用已更新，原有数据已保留'):'应用已下载并安装到手机');
   if(state.selectedPublicId===docId)openPublicDetail(docId);
  }catch(e){console.error('[LR STORE] install failed',e);toast('获取失败：'+(e.message||'请稍后重试'))}
 }
 function openPublicDetail(id){const app=state.publicApps.find(a=>a.id===id);if(!app)return;const installed=state.apps.find(a=>a.publicDocId===id);$('detailContent').innerHTML='<div class="detail-hero"><div>'+appIconMarkup(app)+'</div><div><h2>'+esc(app.name)+'</h2><p>'+esc(app.category||'其他')+' · '+esc(app.creatorName||'LR 创作者')+' · v'+esc(app.version||1)+'</p><p style="margin-top:5px">'+esc(app.description||'暂无介绍')+'</p></div></div><div class="detail-actions"><button class="primary-btn" data-public-install="'+esc(id)+'" '+(installed&&installed.remoteVersion===app.version?'disabled':'')+'> '+(installed?(installed.remoteVersion===app.version?'已安装':'更新应用'):'获取并安装')+'</button></div><div class="detail-section"><h3>应用说明</h3><p>这是 LOVE RECORD 用户公开分享的应用。安装后，应用数据只保存在你自己的设备中，与作者及其他用户隔离。</p></div><div class="detail-section"><h3>发布信息</h3><p>发布者：'+esc(app.creatorName||'LR 创作者')+'<br>版本：v'+esc(app.version||1)+'<br>最后更新：'+(app.updatedAt?new Date(app.updatedAt).toLocaleDateString():'—')+'</p></div>';state.selectedPublicId=id;setView('detail')}
 function openDB(){return new Promise((resolve,reject)=>{let req;try{req=indexedDB.open(DB_NAME,DB_VERSION)}catch(e){reject(e);return}req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(APP_STORE))db.createObjectStore(APP_STORE,{keyPath:'id'});if(!db.objectStoreNames.contains(DATA_STORE))db.createObjectStore(DATA_STORE,{keyPath:'appId'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('应用商店数据库打开失败'))})}
 async function dbRequest(store,mode,action,value){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),os=tx.objectStore(store);let req;if(action==='get')req=os.get(value);else if(action==='getAll')req=os.getAll();else if(action==='put')req=os.put(value);else if(action==='delete')req=os.delete(value);else{reject(new Error('Unsupported operation'));return}if(req){req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||tx.error||new Error('数据库操作失败'))}else{tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error||new Error('数据库操作失败'))}})}
 async function loadApps(){try{state.apps=(await dbRequest(APP_STORE,'readonly','getAll')||[]).sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0));}catch(e){state.apps=[];console.error('[LR STORE] load failed',e)}}
 function safeImageData(value){const v=String(value||'');return /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(v)&&v.length<=250000?v:''}
 function appIconMarkup(app){const image=safeImageData(app.iconImage);if(image)return '<img class="app-icon-img" src="'+esc(image)+'" alt="">';return '<div class="app-art art-'+esc(app.tone||'lav')+'">'+esc(app.icon||'✧')+'</div>'}
 function appRow(app,opts={}){const installed=!!app.installed;const action=opts.action||'detail';let actions='';if(action==='manage'&&isStoreDownload(app)){actions='<button class="tiny-btn" data-action="customizeIcon" data-id="'+esc(app.id)+'">更换图标</button><button class="tiny-btn" data-action="detail" data-id="'+esc(app.id)+'">查看</button><button class="tiny-btn '+(installed?'':'primary')+'" data-action="toggle" data-id="'+esc(app.id)+'">'+(installed?'卸载':'安装')+'</button>'}else if(action==='manage'){actions='<button class="tiny-btn" data-action="edit" data-id="'+esc(app.id)+'">编辑</button><button class="tiny-btn" data-action="publish" data-id="'+esc(app.id)+'">'+(app.published?'更新':'发布')+'</button><button class="tiny-btn '+(installed?'':'primary')+'" data-action="toggle" data-id="'+esc(app.id)+'">'+(installed?'卸载':'安装')+'</button>'}else{actions='<button class="tiny-btn primary" data-action="detail" data-id="'+esc(app.id)+'">查看</button>'}return '<article class="app-row"><div>'+appIconMarkup(app)+'</div><div class="app-row-main"><div class="app-row-title">'+esc(app.name)+'</div><div class="app-row-meta">'+esc(app.category||'其他')+' · '+(isStoreDownload(app)?'来自 LR STORE · '+(app.mode==='code'?'代码应用':'可视化应用'):(app.mode==='code'?'代码制作':'可视化制作'))+'</div><div class="app-row-desc">'+esc(app.description||'暂无介绍')+'</div></div><div class="row-actions">'+actions+'</div></article>'}
 function templateCard(t){return '<article class="template-card"><div class="template-top"><div class="app-art art-'+t.tone+'">'+esc(t.icon)+'</div><div><div class="template-name">'+esc(t.name)+'</div><div class="template-type">'+esc(t.category)+' · 创作模板</div></div></div><div class="template-desc">'+esc(t.desc)+'</div><button type="button" class="soft-btn" data-template="'+esc(t.id)+'">使用模板</button></article>'}
 function renderTemplates(){const all=templates.filter(t=>state.category==='全部'||t.category===state.category);$('templateGrid').innerHTML=all.map(templateCard).join('')||'<div class="empty-state">暂无此分类模板</div>';const games=templates.filter(t=>t.category==='游戏');$('gameTemplates').innerHTML=games.map(templateCard).join('')}
 function renderMyApps(){const installed=state.apps.filter(a=>a.installed);$('homeMyApps').innerHTML=state.apps.length?state.apps.slice(0,3).map(a=>appRow(a)).join(''):'<div class="empty-state"><div class="empty-icon">✧</div><strong>还没有自己的应用</strong><p>从模板开始，或使用可视化和代码模式创建第一个 APP。</p><button class="soft-btn" data-go-create style="margin-top:11px">开始创建</button></div>';$('myAppsList').innerHTML=state.apps.length?state.apps.map(a=>appRow(a,{action:'manage'})).join(''):'<div class="empty-state"><div class="empty-icon">▦</div><strong>你的应用库还是空的</strong><p>制作完成的应用会保存在这里。卸载不会删除作品。</p><button class="soft-btn" data-go-create style="margin-top:11px">创建第一个应用</button></div>'}
 function renderDiscover(){const q=state.query.toLowerCase(),cat=state.category;const found=state.apps.filter(a=>(cat==='全部'||a.category===cat)&&(!q||(a.name+' '+a.description+' '+a.category).toLowerCase().includes(q)));const pub=state.publicApps.filter(a=>(cat==='全部'||a.category===cat)&&(!q||(String(a.name||'')+' '+String(a.description||'')+' '+String(a.category||'')).toLowerCase().includes(q)));const tmpl=templates.filter(t=>(cat==='全部'||t.category===cat)&&(!q||(t.name+' '+t.desc+' '+t.category).toLowerCase().includes(q)));let html='';if(pub.length)html+=pub.map(publicAppRow).join('');if(found.length)html+=found.map(a=>appRow(a)).join('');if(tmpl.length)html+=tmpl.map(t=>'<article class="app-row"><div class="app-art art-'+t.tone+'">'+esc(t.icon)+'</div><div class="app-row-main"><div class="app-row-title">'+esc(t.name)+'</div><div class="app-row-meta">'+esc(t.category)+' · 本机创作模板</div><div class="app-row-desc">'+esc(t.desc)+'</div></div><div class="row-actions"><button class="tiny-btn primary" data-template="'+esc(t.id)+'">使用</button></div></article>').join('');$('discoverResults').innerHTML=html||'<div class="empty-state"><div class="empty-icon">⌕</div><strong>没有找到匹配内容</strong><p>可以尝试更换关键词或分类。</p></div>'}
 function renderAll(){renderTemplates();renderMyApps();renderDiscover();renderPublicSections()}
 function setView(name){state.view=name;document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id===name+'View'));document.querySelectorAll('[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===name));document.querySelectorAll('[data-top-tab]').forEach(b=>b.classList.toggle('active',b.dataset.topTab===name));const isBuilder=['create','detail'].includes(name);document.querySelector('.store-head').classList.toggle('hidden',isBuilder);document.querySelector('.bottom-nav').classList.toggle('hidden',isBuilder);window.scrollTo({top:0,behavior:'auto'});if(name==='my'||name==='home'||name==='discover')renderAll()}
 function setCategory(cat){state.category=cat;document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category===cat));renderTemplates();renderDiscover();renderPublicSections()}
 function resetBuilder(){state.editingId='';state.mode='visual';state.components=[{type:'title',value:'我的新应用'},{type:'text',value:'欢迎来到我的应用。'}];state.icon='✧';state.iconImage='';$('appForm').reset();$('appName').value='';$('appDescription').value='';$('appCategory').value='效率';$('autoInstall').checked=true;$('builderTitle').textContent='创建应用';$('saveInstallBtn').textContent='保存并添加到主页';$('iconFile').value='';const starter=codeTemplate();$('codeAll').value=combineCodeDocument(starter);renderIcon();setMode('visual');renderComponents()}
 function setMode(mode){state.mode=mode;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));$('visualEditor').classList.toggle('hidden',mode!=='visual');$('codeEditor').classList.toggle('hidden',mode!=='code')}
 function renderIcon(){const p=$('iconPreview');p.innerHTML=state.iconImage?'<img src="'+esc(state.iconImage)+'" alt="应用图标">':esc(state.icon);$('iconOptions').innerHTML=iconChoices.map(x=>'<button type="button" class="icon-choice '+(x===state.icon&&!state.iconImage?'active':'')+'" data-icon="'+esc(x)+'">'+esc(x)+'</button>').join('')}
 function labelFor(type){return ({title:'标题',text:'文字',input:'单行输入',textarea:'多行输入',button:'按钮',image:'图片'})[type]||type}
 function renderComponents(){const box=$('componentList');box.innerHTML='';if(!state.components.length){box.innerHTML='<div class="empty-state"><strong>还没有页面组件</strong><p>从上方添加标题、文字、输入框、按钮或图片。</p></div>';renderPreview();return}state.components.forEach((c,i)=>{const item=document.createElement('div');item.className='component-item';const head=document.createElement('div');head.className='component-item-head';const type=document.createElement('span');type.className='component-type';type.textContent=(i+1)+'. '+labelFor(c.type);const controls=document.createElement('div');controls.className='component-controls';[['↑','up'],['↓','down'],['×','delete']].forEach(([label,action])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.title=action;b.dataset.componentAction=action;b.dataset.index=String(i);controls.appendChild(b)});head.append(type,controls);item.appendChild(head);if(c.type==='image'){const row=document.createElement('div');row.style.display='flex';row.style.gap='8px';row.style.alignItems='center';if(c.value){const img=document.createElement('img');img.src=c.value;img.alt='预览';img.style.cssText='width:48px;height:48px;object-fit:cover;border-radius:10px';row.appendChild(img)}const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.dataset.componentFile=String(i);row.appendChild(file);item.appendChild(row)}else{const input=c.type==='text'||c.type==='textarea'?document.createElement('textarea'):document.createElement('input');if(input.tagName==='INPUT')input.type='text';input.value=c.value||'';input.dataset.componentValue=String(i);input.setAttribute('aria-label',labelFor(c.type)+'内容');item.appendChild(input)}box.appendChild(item)});renderPreview()}
 function renderPreview(){const box=$('visualPreview');box.innerHTML='';const wrap=document.createElement('div');wrap.style.cssText='display:grid;gap:10px;color:#443d4a';state.components.forEach(c=>{let el;if(c.type==='title'){el=document.createElement('h2');el.textContent=c.value||'标题';el.style.cssText='font-size:20px;margin:0;font-weight:650'}else if(c.type==='text'){el=document.createElement('p');el.textContent=c.value||'';el.style.cssText='font-size:12px;color:#8b8291;line-height:1.7;margin:0'}else if(c.type==='input'){el=document.createElement('input');el.placeholder=c.value||'输入内容';el.disabled=true;el.style.cssText='width:100%;border:1px solid #eee8f1;border-radius:10px;padding:10px;font-size:11px;background:#fff'}else if(c.type==='textarea'){el=document.createElement('textarea');el.placeholder=c.value||'输入内容';el.disabled=true;el.style.cssText='width:100%;height:54px;border:1px solid #eee8f1;border-radius:10px;padding:10px;font-size:11px;background:#fff'}else if(c.type==='button'){el=document.createElement('button');el.textContent=c.value||'按钮';el.disabled=true;el.style.cssText='border:0;border-radius:99px;padding:9px 15px;background:#ad98bf;color:#fff;font-size:11px;justify-self:start'}else if(c.type==='image'&&c.value){el=document.createElement('img');el.src=c.value;el.alt='组件图片';el.style.cssText='max-width:100%;max-height:130px;object-fit:cover;border-radius:12px'}else return;wrap.appendChild(el)});if(!state.components.length)wrap.textContent='这里会显示应用预览';box.appendChild(wrap)}
 function visualHTML(components){const parts=[];let fieldIndex=0;for(const c of components){const val=esc(c.value||'');if(c.type==='title')parts.push('<h1>'+val+'</h1>');else if(c.type==='text')parts.push('<p class="lr-copy">'+val.replace(/\n/g,'<br>')+'</p>');else if(c.type==='input'){const field=esc(c.field||('field'+fieldIndex++));parts.push('<label class="lr-field"><span>'+val+'</span><input data-lr-field="'+field+'" placeholder="'+val+'"></label>')}else if(c.type==='textarea'){const field=esc(c.field||('field'+fieldIndex++));parts.push('<label class="lr-field"><span>'+val+'</span><textarea data-lr-field="'+field+'" placeholder="'+val+'"></textarea></label>')}else if(c.type==='button')parts.push('<button class="lr-button" type="button" data-lr-action="toast">'+val+'</button>');else if(c.type==='image'&&c.value)parts.push('<img class="lr-image" src="'+esc(c.value)+'" alt="">')}
  const hasFields=components.some(c=>c.type==='input'||c.type==='textarea');return '<main class="lr-app"><div class="lr-app-mark">✧</div>'+parts.join('\n')+(hasFields?'<button class="lr-button" type="button" data-lr-save>保存内容</button>':'')+'</main><script>(function(){const fields=[...document.querySelectorAll("[data-lr-field]")];LRApp.getData().then(data=>{data=data||{};fields.forEach(el=>{el.value=data[el.dataset.lrField]||""})});document.querySelector("[data-lr-save]")?.addEventListener("click",async()=>{const data={};fields.forEach(el=>data[el.dataset.lrField]=el.value);await LRApp.setData(data);LRApp.toast("已保存");});document.querySelectorAll("[data-lr-action]").forEach(el=>el.addEventListener("click",()=>LRApp.toast(el.textContent||"完成")));})();<\/script>'}
 function combineCodeDocument(parts){
  const source=String(parts?.html||'').trim();
  const doc=new DOMParser().parseFromString(source||'<main class="app-card"><h1>我的应用</h1><p>在这里开始创作。</p></main>','text/html');
  if(parts?.css){const style=doc.createElement('style');style.textContent=String(parts.css);doc.head.appendChild(style)}
  if(parts?.js){const script=doc.createElement('script');script.textContent=String(parts.js);doc.body.appendChild(script)}
  return '<!doctype html>\n'+doc.documentElement.outerHTML;
 }
 function splitCodeDocument(source){
  const doc=new DOMParser().parseFromString(String(source||''),'text/html');
  if(doc.querySelector('parsererror'))throw new Error('代码格式无法解析，请检查 HTML 标签是否完整');
  const externalScripts=[...doc.querySelectorAll('script[src]')];
  if(externalScripts.length)throw new Error('代码沙盒不允许加载外部 JavaScript。请把需要的逻辑写在本页的 <script> 标签内。');
  const css=[...doc.querySelectorAll('style')].map(node=>node.textContent||'').filter(Boolean).join('\n\n');
  doc.querySelectorAll('style').forEach(node=>node.remove());
  const js=[...doc.querySelectorAll('script')].map(node=>node.textContent||'').filter(Boolean).join('\n\n');
  doc.querySelectorAll('script').forEach(node=>node.remove());
  return {html:doc.body.innerHTML.trim(),css,js};
 }
 function getFormRecord(install){const name=$('appName').value.trim();if(!name)throw new Error('请先填写应用名称');const old=state.apps.find(a=>a.id===state.editingId);if(old)assertCanEditSource(old);const mode=state.mode;const rec={id:old?.id||('app_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8)),publicDocId:old?.publicDocId||'',published:!!old?.published,remoteVersion:old?.remoteVersion||0,ownerUid:old?.ownerUid||'',storeRole:old?.storeRole||(old?.published?'author':'local'),source:old?.source||'',name,description:$('appDescription').value.trim(),category:$('appCategory').value,icon:state.icon,iconImage:state.iconImage,tone:({效率:'mint',生活:'peach',记录:'lav',娱乐:'peach',游戏:'lav',工具:'butter'}[$('appCategory').value]||'lav'),mode,installed:install?true:!!old?.installed,createdAt:old?.createdAt||Date.now(),updatedAt:Date.now()};if(mode==='visual'){rec.components=JSON.parse(JSON.stringify(state.components));rec.html=visualHTML(rec.components);rec.css='';rec.js=''}else{const parsed=splitCodeDocument($('codeAll').value);rec.html=parsed.html;rec.css=parsed.css;rec.js=parsed.js;rec.components=[]}return rec}
 async function saveApp(install){try{const editing=state.apps.find(a=>a.id===state.editingId);if(editing)assertCanEditSource(editing);const rec=getFormRecord(install);await dbRequest(APP_STORE,'readwrite','put',rec);state.editingId=rec.id;await loadApps();renderAll();try{parent.postMessage({type:'LR_STORE_REFRESH_LAUNCHER'},'*')}catch{}toast(install?'应用已保存并添加到主页':'作品已保存');setView('my');}catch(e){toast(e.message||'保存失败')}}
 function codeTemplate(){return {html:'<main class="app-card">\n  <h1>我的应用</h1>\n  <p>在这里开始创作。</p>\n  <input id="note" placeholder="写点什么…">\n  <button id="save">保存</button>\n  <p id="status"></p>\n</main>',css:'body{font-family:system-ui,sans-serif;background:#f7f3fa;color:#403a47;padding:20px}\n.app-card{max-width:620px;margin:0 auto;background:#fff;border-radius:22px;padding:20px;box-shadow:0 10px 30px #403a4712}\nbutton{border:0;border-radius:99px;padding:10px 16px;background:#a994bd;color:#fff}',js:'const note=document.querySelector("#note");\nconst status=document.querySelector("#status");\nLRApp.getData().then(data=>{note.value=data?.note||""});\ndocument.querySelector("#save").addEventListener("click",async()=>{await LRApp.setData({note:note.value});status.textContent="已保存";LRApp.toast("保存成功")});'}}
 function openBuilder(template){resetBuilder();if(template){$('appName').value=template.name;$('appDescription').value=template.desc;$('appCategory').value=template.category;state.icon=template.icon;state.components=JSON.parse(JSON.stringify(template.components));}else if(!state.components.length){state.components=[{type:'title',value:'我的新应用'}]}renderIcon();renderComponents();setView('create')}
 async function editApp(id){const app=state.apps.find(a=>a.id===id);if(!app)return;if(isStoreDownload(app)){toast('下载的应用不能编辑源代码，只能更换本机图标');return}resetBuilder();state.editingId=app.id;state.mode=app.mode||'visual';state.icon=app.icon||'✧';state.iconImage=app.iconImage||'';$('appName').value=app.name||'';$('appDescription').value=app.description||'';$('appCategory').value=app.category||'其他';$('autoInstall').checked=!!app.installed;$('builderTitle').textContent='编辑应用';$('saveInstallBtn').textContent='保存更改';if(app.mode==='code'){$('codeAll').value=combineCodeDocument({html:app.html||'',css:app.css||'',js:app.js||''})}else{state.components=JSON.parse(JSON.stringify(app.components||[]))}setMode(state.mode);renderIcon();renderComponents();setView('create')}
 async function chooseStoreIcon(id){const app=state.apps.find(a=>a.id===id);if(!app||!isStoreDownload(app)){toast('只有已下载的应用可以在本机自定义图标');return}state.iconTargetAppId=id;$('storeIconFile').click()}
 async function saveStoreIconFile(file){const id=state.iconTargetAppId;state.iconTargetAppId='';const app=state.apps.find(a=>a.id===id);if(!app||!isStoreDownload(app))return;const image=await resizeImage(file);app.iconImage=image;app.localIconCustomized=true;app.updatedAt=Date.now();await dbRequest(APP_STORE,'readwrite','put',app);await loadApps();renderAll();try{parent.postMessage({type:'LR_STORE_REFRESH_LAUNCHER'},'*')}catch{}if(state.view==='detail')openDetail(id);toast('本机应用图标已更新，不会影响作者或其他用户')}
 async function toggleInstall(id){const app=state.apps.find(a=>a.id===id);if(!app)return;app.installed=!app.installed;app.updatedAt=Date.now();await dbRequest(APP_STORE,'readwrite','put',app);await loadApps();renderAll();try{parent.postMessage({type:'LR_STORE_REFRESH_LAUNCHER'},'*')}catch{}toast(app.installed?'已添加到手机主页':'已从主页卸载，作品和数据已保留')}
 async function deleteApp(id){const app=state.apps.find(a=>a.id===id);if(!app)return;if(isStoreDownload(app)){toast('下载的应用请使用卸载；作者代码不能在本机删除或修改');return}if(app.publicDocId){toast('请先在应用详情中将它从公共商店下架');return}if(!confirm('确定彻底删除「'+app.name+'」吗？\n\n这会删除应用作品、主页图标和该应用自己的数据。若只是想从主页移除，请使用“卸载”。'))return;await dbRequest(APP_STORE,'readwrite','delete',id);await dbRequest(DATA_STORE,'readwrite','delete',id);await loadApps();renderAll();try{parent.postMessage({type:'LR_STORE_REFRESH_LAUNCHER'},'*')}catch{}toast('应用和独立数据已删除');setView('my')}
 function openDetail(id){
  const app=state.apps.find(a=>a.id===id);if(!app)return;
  const consumer=isStoreDownload(app);
  let actions='';
  if(consumer){
   actions='<button class="primary-btn" data-action="launch" data-id="'+esc(app.id)+'">'+(app.installed?'打开应用':'安装并打开')+'</button><button class="soft-btn" data-action="toggle" data-id="'+esc(app.id)+'">'+(app.installed?'卸载':'添加到主页')+'</button><button class="soft-btn" data-action="customizeIcon" data-id="'+esc(app.id)+'">更换本机图标图片</button>';
  }else{
   actions='<button class="primary-btn" data-action="launch" data-id="'+esc(app.id)+'">'+(app.installed?'打开应用':'安装并打开')+'</button><button class="soft-btn" data-action="toggle" data-id="'+esc(app.id)+'">'+(app.installed?'卸载':'添加到主页')+'</button><button class="soft-btn" data-action="publish" data-id="'+esc(app.id)+'">'+(app.published?'更新公共版本':'发布到 LR STORE')+'</button>'+(app.published?'<button class="soft-btn" data-action="unpublish" data-id="'+esc(app.id)+'">下架</button>':'');
  }
  const ownerInfo=consumer
   ?'<div class="detail-section"><h3>使用权限</h3><p>这是从 LR STORE 下载的应用。源代码（HTML / CSS / JavaScript）、应用名称、介绍和功能由原作者维护。你可以更换本机图标图片、安装或卸载应用；图标修改只保存在你的设备，不会影响作者或其他下载者。</p></div>'
   :'<div class="detail-section"><h3>作品管理</h3><p>这是保存在本机的创作作品。你可以编辑源代码、更新公共版本或下架应用。</p></div>';
  const publishInfo=app.published?('已发布到公共商店 · v'+esc(app.remoteVersion||1)):(consumer?'来自 LR STORE · v'+esc(app.remoteVersion||1):'仅保存在本机，尚未发布');
  const extra=consumer?'':'<div class="detail-actions"><button class="soft-btn" data-action="edit" data-id="'+esc(app.id)+'">编辑应用代码</button><button class="soft-btn" data-action="delete" data-id="'+esc(app.id)+'">彻底删除作品</button></div>';
  $('detailContent').innerHTML='<div class="detail-hero"><div>'+appIconMarkup(app)+'</div><div><h2>'+esc(app.name)+'</h2><p>'+esc(app.category||'其他')+' · '+(app.mode==='code'?'代码制作':'可视化制作')+'</p><p style="margin-top:5px">'+esc(app.description||'暂无介绍')+'</p></div></div><div class="detail-actions">'+actions+'</div><div class="detail-section"><h3>应用说明</h3><p>应用运行在独立沙盒中。应用数据只保存在当前用户自己的设备中，与作者及其他用户隔离。</p></div>'+ownerInfo+'<div class="detail-section"><h3>发布信息</h3><p>发布状态：'+publishInfo+(app.ownerUid?'<br>作者 UID：'+esc(String(app.ownerUid).slice(0,10))+'…':'')+'</p></div>'+extra;
  state.selectedId=id;state.selectedPublicId='';setView('detail')
 }
 async function handleAction(action,id){const targetApp=state.apps.find(a=>a.id===id);if(isStoreDownload(targetApp)&&['edit','publish','unpublish','delete'].includes(action)){toast('下载的应用由原作者维护源代码，你只能更换本机图标');return}if(action==='detail')openDetail(id);else if(action==='customizeIcon')await chooseStoreIcon(id);else if(action==='publish')await publishLocalApp(id);else if(action==='unpublish')await unpublishLocalApp(id);else if(action==='edit')editApp(id);else if(action==='toggle')await toggleInstall(id);else if(action==='delete')await deleteApp(id);else if(action==='launch'){const app=state.apps.find(a=>a.id===id);if(app&&!app.installed){app.installed=true;app.updatedAt=Date.now();await dbRequest(APP_STORE,'readwrite','put',app);await loadApps();renderAll();try{parent.postMessage({type:'LR_STORE_REFRESH_LAUNCHER'},'*')}catch{}}try{parent.postMessage({type:'LR_STORE_OPEN_APP',appId:id},'*')}catch{toast('暂时无法打开应用')}}}
 function resizeImage(file){return new Promise((resolve,reject)=>{if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)){reject(new Error('请选择 PNG、JPG 或 WEBP 图片'));return}if(file.size>8*1024*1024){reject(new Error('图片不能超过 8MB'));return}const reader=new FileReader();reader.onerror=()=>reject(new Error('图片读取失败'));reader.onload=()=>{const img=new Image();img.onerror=()=>reject(new Error('无法识别图片'));img.onload=()=>{const size=256,canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;const ctx=canvas.getContext('2d');const scale=Math.max(size/img.width,size/img.height),w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(size-w)/2,(size-h)/2,w,h);resolve(canvas.toDataURL('image/png'))};img.src=reader.result};reader.readAsDataURL(file)})}
 document.addEventListener('click',async e=>{const target=e.target.closest('button,[data-action]');if(!target)return;const nav=target.dataset.nav;if(nav){setView(nav);return}const top=target.dataset.topTab;if(top){setView(top==='games'?'games':top==='my'?'my':top);return}if(target.hasAttribute('data-go-create')){openBuilder();return}if(target.hasAttribute('data-go-my')){setView('my');return}if(target.dataset.template){const t=templates.find(x=>x.id===target.dataset.template);if(t)openBuilder(t);return}if(target.dataset.category){setCategory(target.dataset.category);return}if(target.dataset.mode){setMode(target.dataset.mode);return}if(target.dataset.icon){state.icon=target.dataset.icon;state.iconImage='';renderIcon();return}if(target.dataset.addComponent){const type=target.dataset.addComponent;state.components.push({type,value:type==='title'?'新标题':type==='text'?'在这里添加文字':type==='input'?'请输入内容':type==='textarea'?'写下你的内容':type==='button'?'点击按钮': ''});renderComponents();return}if(target.dataset.componentAction){const i=Number(target.dataset.index),action=target.dataset.componentAction;if(!Number.isInteger(i)||!state.components[i])return;if(action==='delete')state.components.splice(i,1);else if(action==='up'&&i>0)[state.components[i-1],state.components[i]]=[state.components[i],state.components[i-1]];else if(action==='down'&&i<state.components.length-1)[state.components[i+1],state.components[i]]=[state.components[i],state.components[i+1]];renderComponents();return}if(target.dataset.publicDetail){openPublicDetail(target.dataset.publicDetail);return}if(target.dataset.publicInstall){await installPublicApp(target.dataset.publicInstall);return}if(target.dataset.action){await handleAction(target.dataset.action,target.dataset.id);return}if(target.id==='storeClose'){parent.postMessage({type:'LR_CLOSE_EXTERNAL_APP'},'*');return}if(target.id==='builderBack'){setView('my');return}if(target.id==='detailBack'){setView(state.selectedPublicId?'discover':'my');return}if(target.id==='uploadIconBtn'){$('iconFile').click();return}if(target.id==='saveDraftBtn'){await saveApp(false);return}if(target.id==='clearSearch'){$('storeSearch').value='';state.query='';$('clearSearch').classList.add('hidden');setView('discover');renderDiscover();return}});
 $('appForm').addEventListener('submit',async e=>{e.preventDefault();await saveApp($('autoInstall').checked)});
 $('componentList').addEventListener('input',e=>{const i=Number(e.target.dataset.componentValue);if(Number.isInteger(i)&&state.components[i]){state.components[i].value=e.target.value;renderPreview()}});
 $('componentList').addEventListener('change',async e=>{const i=Number(e.target.dataset.componentFile);if(Number.isInteger(i)&&state.components[i])try{const v=await resizeImage(e.target.files?.[0]);state.components[i].value=v;renderComponents()}catch(err){toast(err.message)}});
 $('iconFile').addEventListener('change',async e=>{try{state.iconImage=await resizeImage(e.target.files?.[0]);renderIcon()}catch(err){toast(err.message)}e.target.value=''});
 $('storeIconFile').addEventListener('change',async e=>{try{if(e.target.files?.[0])await saveStoreIconFile(e.target.files[0])}catch(err){toast(err.message||'图标更换失败')}finally{e.target.value=''}});
 $('storeSearch').addEventListener('input',e=>{state.query=e.target.value.trim();$('clearSearch').classList.toggle('hidden',!state.query);setView('discover');renderDiscover()});
 $('clearSearch').addEventListener('click',()=>{$('storeSearch').value='';state.query='';$('clearSearch').classList.add('hidden');renderDiscover()});
 $('codeAll').value=combineCodeDocument(codeTemplate());
 async function init(){await loadApps();renderAll();try{await loadPublicApps()}catch(e){console.warn('[LR STORE] cloud init failed',e)}}
 init().catch(e=>{console.error('[LR STORE] init failed',e);toast('应用商店初始化失败')});
})();
