/* LOVE RECORD COMMUNITY V1 · local-first Douban-inspired community */
(() => {
  'use strict';
  if (window.__lrCommunityV1) return;
  window.__lrCommunityV1 = true;

  const DB_NAME = 'love-record-community-db';
  const DB_VERSION = 2;
  const STORE = 'posts';
  const PROFILE_STORE = 'profile';
  const SETTINGS_KEY = 'yanyan-love-settings-v5';
  const COMMUNITY_KEY = 'love-record-community-profile-v1';
  const CATS = [
    {id:'life', name:'生活日记', en:'LIFE NOTES', desc:'把日常的小事，认真地记录下来。', icon:'▤', tone:'sage'},
    {id:'music', name:'音乐分享', en:'MUSIC ROOM', desc:'交换最近喜欢的旋律与歌单。', icon:'♫', tone:'sand'},
    {id:'interest', name:'兴趣交流', en:'COMMON GROUND', desc:'从一个共同的爱好，认识更多可能。', icon:'✳', tone:'lilac'},
    {id:'heart', name:'情感树洞', en:'HEART TO HEART', desc:'把不方便说出口的话，轻轻放在这里。', icon:'♡', tone:'rose'},
    {id:'film', name:'影视讨论', en:'ON THE SCREEN', desc:'聊电影、剧集，以及那些难忘的角色。', icon:'▣', tone:'blue'},
    {id:'game', name:'游戏专区', en:'GAME LOUNGE', desc:'分享游戏体验、攻略和通关时刻。', icon:'⌘', tone:'ochre'}
  ];
  const $ = (id, root=document) => root.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateText = ts => new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(ts));
  let aiMemory = {};
  let db = null, posts = [], page = 'home', activeCategory = '', activePost = '', sortMode = 'new', searchTerm = '', draftFiles = [], objectUrls = [], profile = {name:'用户', bio:'在这里记录喜欢的事。', avatar:'', cover:'', worldSetting:'', communityContactsEnabled:[], aiFollowers:[], following:[]}, initialized = false, aiBusy=false;

  function getProfile() {
    try { aiMemory=JSON.parse(localStorage.getItem('love-record-community-ai-memory-v1')||'{}'); } catch { aiMemory={}; }
    try {
      const saved = JSON.parse(localStorage.getItem(COMMUNITY_KEY)||'{}');
      const app = JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');
      profile = {...profile, ...saved};
      if (!saved.name && app.name) profile.name = app.name;
    } catch {}
  }
  function saveProfile() {
    const meta = {...profile};
    // IndexedDB is the source of truth: localStorage may already be full because of legacy app data.
    if (db) {
      try { const tx=db.transaction(PROFILE_STORE,'readwrite'); tx.objectStore(PROFILE_STORE).put({id:'main',...meta}); }
      catch(e) { console.warn('[Community] profile storage failed',e); }
    }
    try { const light={...meta}; delete light.avatar; delete light.cover; delete light.aiUsers; delete light.communityNotifications; localStorage.setItem(COMMUNITY_KEY, JSON.stringify(light)); }
    catch (e) { console.warn('[Community] localStorage full; profile remains in IndexedDB', e); }
  }
  async function loadProfileImages() {
    if (!db) return;
    const saved = await new Promise(resolve=>{const r=db.transaction(PROFILE_STORE,'readonly').objectStore(PROFILE_STORE).get('main');r.onsuccess=()=>resolve(r.result||{});r.onerror=()=>resolve({});});
    if(saved && Object.keys(saved).length) profile={...profile,...saved};
    profile.avatar=saved.avatar||profile.avatar||''; profile.cover=saved.cover||profile.cover||'';
  }

  function openDatabase() {
    return new Promise((resolve,reject) => {
      const req = indexedDB.open(DB_NAME);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE,{keyPath:'id'});
        if (!d.objectStoreNames.contains(PROFILE_STORE)) d.createObjectStore(PROFILE_STORE,{keyPath:'id'});
      };
      req.onsuccess = () => { db=req.result; resolve(db); };
      req.onerror = () => reject(req.error);
    });
  }
  function allPosts() {
    return new Promise((resolve,reject) => {
      const req=db.transaction(STORE,'readonly').objectStore(STORE).getAll();
      req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>reject(req.error);
    });
  }
  function putPost(post) {
    return new Promise((resolve,reject) => {
      const req=db.transaction(STORE,'readwrite').objectStore(STORE).put(post);
      req.onsuccess=()=>resolve(post); req.onerror=()=>reject(req.error);
    });
  }
  function deletePost(id) {
    return new Promise((resolve,reject) => {
      const req=db.transaction(STORE,'readwrite').objectStore(STORE).delete(id);
      req.onsuccess=resolve; req.onerror=()=>reject(req.error);
    });
  }
  async function refreshPosts() { posts=await allPosts(); posts.sort((a,b)=>b.createdAt-a.createdAt); }
  async function migrateLegacy() {
    if (localStorage.getItem('lr-community-legacy-migrated-v1')) return;
    try {
      const old=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');
      const legacy=Array.isArray(old.forumPosts)?old.forumPosts:[];
      for (const p of legacy) {
        if (!p || posts.some(x=>x.id===String(p.id))) continue;
        await putPost({
          id:String(p.id||('legacy-'+Date.now()+Math.random())),
          category:'interest', title:String(p.title||'旧论坛帖子'),
          body:String(p.body||''), author:String(p.author||profile.name),
          authorType:'legacy', createdAt:Date.now(), updatedAt:Date.now(),
          likes:Math.max(0,Number(p.likes)||0), liked:false, favorite:false,
          images:[], comments:(Array.isArray(p.comments)?p.comments:[]).map(c=>({
            id:'c-'+Date.now()+Math.random(), author:String(c.author||'旧论坛用户'),
            body:String(c.body||''), createdAt:Date.now()
          }))
        });
      }
    } catch(e) { console.warn('[Community] legacy migration skipped',e); }
    localStorage.setItem('lr-community-legacy-migrated-v1','1');
    await refreshPosts();
  }
  function category(id) { return CATS.find(c=>c.id===id)||CATS[2]; }
  function catMarkup(c, compact=false) {
    return `<button class="lr-cm-cat ${c.tone}" data-c-action="category" data-id="${c.id}">
      <span class="lr-cm-cat-icon">${c.icon}</span><span class="lr-cm-cat-copy"><b>${c.name}</b><small>${c.en}</small></span><span class="lr-cm-cat-arrow">↗</span>
    </button>`;
  }
  function cleanupUrls() { objectUrls.forEach(u=>URL.revokeObjectURL(u)); objectUrls=[]; }
  function imageUrl(blob) { const u=URL.createObjectURL(blob); objectUrls.push(u); return u; }
  function imageMarkup(post, limit=3) {
    const images=(post.images||[]).slice(0,limit);
    if (!images.length) return '';
    return `<div class="lr-cm-images ${images.length===1?'single':''}">${images.map((im,i)=>{
      const src=im.dataUrl || (im.blob ? imageUrl(im.blob) : '');
      return src?`<button type="button" class="lr-cm-image" data-c-action="view-image" data-post="${esc(post.id)}" data-index="${i}"><img src="${src}" alt="帖子图片" loading="lazy"></button>`:'';
    }).join('')}</div>`;
  }
  function postCard(p, compact=false) {
    const c=category(p.category), comments=(p.comments||[]).length;
    const body=esc(p.body||'').replace(/\n/g,'<br>');
    return `<article class="lr-cm-post ${compact?'compact':''}">
      <div class="lr-cm-post-meta"><span class="lr-cm-avatar">${esc((p.author||'友').slice(0,1))}</span><span class="lr-cm-author">${esc(p.author||'社区成员')}<small>${dateText(p.createdAt||Date.now())}</small></span><button class="lr-cm-tag" data-c-action="category" data-id="${c.id}">${c.name}</button></div>
      <div class="lr-cm-post-open" role="button" tabindex="0" data-c-action="detail" data-id="${esc(p.id)}"><h3>${esc(p.title||'未命名')}</h3><p>${body}</p>${imageMarkup(p,compact?1:3)}</div>
      <div class="lr-cm-post-actions"><button data-c-action="like" data-id="${esc(p.id)}" class="${p.liked?'active':''}">♡</button><button data-c-action="show-likers" data-id="${esc(p.id)}">${Number(p.likes)||0} 赞</button><button data-c-action="detail" data-id="${esc(p.id)}">评论 ${comments}</button><button data-c-action="favorite" data-id="${esc(p.id)}" class="${p.favorite?'active':''}">${p.favorite?'★ 已收藏':'☆ 收藏'}</button></div>
    </article>`;
  }
  function visiblePosts(list=posts) {
    let result=list.slice();
    if (searchTerm) {
      const q=searchTerm.toLowerCase();
      result=result.filter(p=>(p.title+' '+p.body+' '+p.author+' '+category(p.category).name).toLowerCase().includes(q));
    }
    if (sortMode==='hot') result.sort((a,b)=>(Number(b.likes)||0)-(Number(a.likes)||0)||b.createdAt-a.createdAt);
    else result.sort((a,b)=>b.createdAt-a.createdAt);
    return result;
  }
  function emptyState(title='这里还很安静',desc='发布第一条内容，让这个分区慢慢热闹起来。') {
    return `<div class="lr-cm-empty"><span>✳</span><b>${title}</b><p>${desc}</p><button class="lr-cm-primary" data-c-action="compose">写下第一篇</button></div>`;
  }
  function header(title='社区广场', sub='COMMUNITY') {
    return `<header class="lr-cm-header"><button class="lr-cm-brand" data-c-action="home" aria-label="返回社区首页"><span class="lr-cm-brand-mark">l.</span><span><b>LOVE RECORD</b><small>${sub}</small></span></button><div class="lr-cm-header-actions"><button data-c-action="search-focus" aria-label="搜索">⌕</button><button data-c-action="profile" aria-label="个人主页">${esc((profile.name||'友').slice(0,1))}</button><button data-c-action="close" aria-label="关闭社区">×</button></div></header>`;
  }
  function bottomNav(active='home') {
    return `<nav class="lr-cm-bottom">
      <button class="${active==='home'?'on':''}" data-c-action="home"><i>⌂</i><span>广场</span></button>
      <button class="${active==='groups'?'on':''}" data-c-action="groups"><i>▦</i><span>分区</span></button>
      <button class="lr-cm-create-nav" data-c-action="compose"><i>＋</i><span>发布</span></button>
      <button class="${active==='activity'?'on':''}" data-c-action="activity"><i>♡</i><span>互动</span></button>
      <button class="${active==='profile'?'on':''}" data-c-action="profile"><i>○</i><span>我的</span></button>
    </nav>`;
  }
  function homeView() {
    const list=visiblePosts();
    const featured=CATS.map(catMarkup).join('');
    return `${header()}<main class="lr-cm-scroll"><section class="lr-cm-welcome"><div class="lr-cm-eyebrow">A PLACE FOR YOUR INTERESTS</div><h1>兴趣，让生活<br><em>有回音。</em></h1><p>记录喜欢的事，也遇见喜欢相同事物的人。</p><button class="lr-cm-write" data-c-action="compose"><span>＋</span><span><b>分享一个新发现</b><small>写下此刻想说的话……</small></span><i>↗</i></button><div class="lr-cm-search-wrap"><span>⌕</span><input id="lrCmSearch" type="search" placeholder="搜索帖子、话题或分区……" value="${esc(searchTerm)}"></div></section>
      <section class="lr-cm-section"><div class="lr-cm-section-head"><div><small>EXPLORE BY INTEREST</small><h2>发现兴趣分区</h2></div><button data-c-action="groups">全部分区 ↗</button></div><div class="lr-cm-cats">${featured}</div></section>
      <section class="lr-cm-section lr-cm-feed"><div class="lr-cm-section-head"><div><small>COMMUNITY NOTES</small><h2>社区动态</h2></div><span class="lr-cm-local-pill">AI 虚拟社区</span></div><div class="lr-cm-ai-panel"><div><b>让社区生活起来</b><small>每轮随机生成 15–20 篇动态 · 仅调用 1 次 API · 每篇 5–7 条评论 · 已加入 ${Array.isArray(profile.aiUsers)?profile.aiUsers.length:0} 位随机网友</small></div><button class="lr-cm-primary" data-c-action="ai-generate">✦ 生成社区动态</button><div class="lr-cm-ai-status" id="lrCmAiStatus">${aiBusy?'AI 正在创作…':'六个分区随机分布，每轮生成 15–20 篇帖子'}</div></div><div class="lr-cm-feed-tabs"><button class="${sortMode==='new'?'on':''}" data-c-action="sort" data-id="new">最新</button><button class="${sortMode==='hot'?'on':''}" data-c-action="sort" data-id="hot">热门</button></div>
      <div class="lr-cm-post-list">${list.length?list.map(p=>postCard(p)).join(''):emptyState()}</div></section><div class="lr-cm-local-note">AI 内容由你配置的模型生成 · 帖子与资料保存在当前设备</div></main>${bottomNav('home')}`;
  }
  function groupsView() {
    return `${header('兴趣分区','DISCOVER') }<main class="lr-cm-scroll"><section class="lr-cm-page-intro"><div class="lr-cm-eyebrow">SIX ROOMS, MANY INTERESTS</div><h1>找到你的<br><em>兴趣角落。</em></h1><p>每个分区都是一个独立的小天地。</p></section><div class="lr-cm-groups-list">${CATS.map(c=>`<div class="lr-cm-group-row"><div class="lr-cm-group-art ${c.tone}">${c.icon}</div><div class="lr-cm-group-info"><small>${c.en}</small><b>${c.name}</b><p>${c.desc}</p></div><button data-c-action="category" data-id="${c.id}">进入 ↗</button></div>`).join('')}</div></main>${bottomNav('groups')}`;
  }
  function categoryView() {
    const c=category(activeCategory), list=visiblePosts(posts.filter(p=>p.category===c.id));
    return `${header(c.name,c.en)}<main class="lr-cm-scroll"><section class="lr-cm-category-hero ${c.tone}"><span>${c.icon}</span><div class="lr-cm-eyebrow">${c.en}</div><h1>${c.name}</h1><p>${c.desc}</p><div class="lr-cm-category-actions"><button data-c-action="compose" data-category="${c.id}">＋ 在这个分区发布</button><button class="lr-cm-generate-category" data-c-action="ai-generate-category" data-id="${c.id}">✦ 生成分区动态</button></div><div class="lr-cm-ai-status" id="lrCmAiStatus">为「${c.name}」生成专属社区内容</div></section><section class="lr-cm-section lr-cm-feed"><div class="lr-cm-section-head"><div><small>DISCUSSION</small><h2>分区帖子</h2></div><span>${list.length} 篇</span></div><div class="lr-cm-feed-tabs"><button class="${sortMode==='new'?'on':''}" data-c-action="sort" data-id="new">最新</button><button class="${sortMode==='hot'?'on':''}" data-c-action="sort" data-id="hot">热门</button></div><div class="lr-cm-post-list">${list.length?list.map(p=>postCard(p)).join(''):emptyState('还没有帖子','来做第一个分享的人吧。')}</div></section></main>${bottomNav('groups')}`;
  }
  function renderCommentTree(all, parentId='') {
    return all.filter(c=>(c.parentId||'')===parentId).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)).map(c=>`<div class=\"lr-cm-comment-node\" id=\"${esc(c.id)}\"><div class=\"lr-cm-comment\"><span class=\"lr-cm-avatar\">${esc((c.author||'友').slice(0,1))}</span><div><b>${esc(c.author||profile.name)}</b><small>${dateText(c.createdAt)}</small><p>${esc(c.body||'').replace(/\n/g,'<br>')}</p><button class=\"lr-cm-reply\" data-c-action=\"reply-comment\" data-id=\"${esc(c.id)}\" data-name=\"${esc(c.author||'网友')}\">回复</button></div></div>${renderCommentTree(all,c.id)}</div>`).join('');
  }
  function detailView() {
    const p=posts.find(x=>x.id===activePost); if(!p){page='home';return homeView();}
    const comments=(p.comments||[]).slice().sort((a,b)=>a.createdAt-b.createdAt);
    return `${header('帖子详情','POST DETAIL')}<main class="lr-cm-scroll"><button class="lr-cm-back" data-c-action="back">‹ 返回</button><article class="lr-cm-detail"><div class="lr-cm-post-meta"><span class="lr-cm-avatar">${esc((p.author||'友').slice(0,1))}</span><span class="lr-cm-author">${esc(p.author||'社区成员')}<small>${dateText(p.createdAt)}</small></span><button class="lr-cm-tag" data-c-action="category" data-id="${esc(p.category)}">${category(p.category).name}</button></div><h1>${esc(p.title)}</h1><div class="lr-cm-detail-body">${esc(p.body||'').replace(/\n/g,'<br>')}</div>${imageMarkup(p,10)}<div class="lr-cm-post-actions"><button data-c-action="like" data-id="${esc(p.id)}" class="${p.liked?'active':''}">♡ 点赞</button><button data-c-action="show-likers" data-id="${esc(p.id)}">查看 ${Number(p.likes)||0} 位点赞者</button><button data-c-action="favorite" data-id="${esc(p.id)}" class="${p.favorite?'active':''}">${p.favorite?'★ 已收藏':'☆ 收藏'}</button><button data-c-action="delete" data-id="${esc(p.id)}">删除</button></div></article><section class="lr-cm-comments"><div class="lr-cm-section-head"><div><small>CONVERSATION</small><h2>评论 · ${comments.length}</h2></div><button class="lr-cm-ai-comment" data-c-action="ai-comments">✦ AI 网友来聊聊</button></div>${comments.length?renderCommentTree(comments):'<div class="lr-cm-no-comment">还没有评论，留下第一句回应吧。</div>'}<form id="lrCmCommentForm" class="lr-cm-comment-form"><div id="lrCmReplyHint" class="lr-cm-reply-hint" hidden></div><input id="lrCmCommentInput" maxlength="800" placeholder="写下你的评论……" required><button type="submit">发送</button></form></section></main>${bottomNav('home')}`;
  }
  function composeView() {
    const selected=activeCategory||'life';
    return `${header('发布新帖','CREATE A POST')}<main class="lr-cm-scroll"><section class="lr-cm-compose"><div class="lr-cm-eyebrow">YOUR VOICE MATTERS</div><h1>分享一个<br><em>小小发现。</em></h1><label>选择分区</label><select id="lrCmCategory">${CATS.map(c=>`<option value="${c.id}" ${selected===c.id?'selected':''}>${c.name}</option>`).join('')}</select><label>标题</label><input id="lrCmTitle" maxlength="100" placeholder="给这篇帖子起个标题"><label>正文</label><textarea id="lrCmBody" maxlength="12000" rows="8" placeholder="想说什么，都可以从这里开始……"></textarea><div class="lr-cm-upload-area"><div><b>添加照片</b><small>最多 6 张 · 图片保存在本机</small></div><button type="button" data-c-action="choose-images">＋ 选择图片</button><input id="lrCmFiles" type="file" accept="image/*" multiple hidden></div><div id="lrCmPreview" class="lr-cm-preview"></div><div class="lr-cm-compose-actions"><button class="lr-cm-secondary" data-c-action="back">取消</button><button class="lr-cm-primary" data-c-action="publish">发布帖子</button></div><p class="lr-cm-privacy">LOCAL COMMUNITY · 仅保存在当前设备，不会公开到互联网。</p></section></main>${bottomNav('')}`;
  }
  function profileView() {
    const mine=posts.filter(p=>p.author===profile.name), fav=posts.filter(p=>p.favorite);
    const followers=Array.isArray(profile.aiFollowers)?profile.aiFollowers:[];
    const following=Array.isArray(profile.following)?profile.following:[];
    const cover=profile.cover?`background-image:linear-gradient(0deg,rgba(35,42,34,.42),rgba(35,42,34,.04)),url("${profile.cover}")`:'background:linear-gradient(125deg,#dce7dc,#eee9e2 55%,#e8e2ed)';
    return `${header('我的个人主页','MY PROFILE')}<main class="lr-cm-scroll"><section class="lr-cm-profile-cover" style='${cover}'><div class="lr-cm-profile-avatar">${profile.avatar?`<img src="${profile.avatar}" alt="头像">`:esc((profile.name||'友').slice(0,1))}</div><div class="lr-cm-profile-cover-name"><div class="lr-cm-eyebrow">LOVE RECORD MEMBER</div><h1>${esc(profile.name)}</h1><p>${esc(profile.bio||'')}</p></div></section><div class="lr-cm-profile-stats"><div><b>${followers.length}</b><small>粉丝</small></div><div><b>${following.length}</b><small>关注</small></div><div><b>${mine.length}</b><small>帖子</small></div><div><b>${mine.reduce((n,p)=>n+(Number(p.likes)||0),0)}</b><small>获赞</small></div></div><div class="lr-cm-followers"><b>最近关注你的网友 · 社区已有 ${Array.isArray(profile.aiUsers)?profile.aiUsers.length:0} 位随机网友</b><span>${followers.length?followers.slice(-12).reverse().map(n=>`<i>${esc(n)}</i>`).join(''):'AI 网友开始和你互动后，会有人关注你。'}</span></div>
      <section class="lr-cm-profile-edit"><div class="lr-cm-section-head"><div><small>PERSONAL SPACE</small><h2>编辑个人主页</h2></div></div><label>用户名</label><input id="lrCmProfileName" maxlength="24" value="${esc(profile.name)}"><label>个人简介</label><textarea id="lrCmProfileBio" rows="2" maxlength="180">${esc(profile.bio||'')}</textarea><div class="lr-cm-profile-upload-row"><label>头像<input id="lrCmAvatarFile" type="file" accept="image/*"></label><label>背景封面<input id="lrCmCoverFile" type="file" accept="image/*"></label></div><button class="lr-cm-primary" data-c-action="save-profile">保存个人主页</button></section>
      <section class="lr-cm-profile-edit lr-cm-world-setting"><div class="lr-cm-section-head"><div><small>COMMUNITY LORE</small><h2>社区世界观设定</h2></div><span class="lr-cm-local-pill">AI 创作核心</span></div><p>写下这个社区的背景、时代、氛围、规则、人物关系与日常。AI 会依据这里的设定生成帖子和互动。</p><textarea id="lrCmWorldSetting" rows="7" maxlength="6000" placeholder="例如：这是一个现代都市里的兴趣社区……这里的人有各自的生活、工作、爱好与关系；固定角色会延续过往经历，随机网友会自然加入讨论……">${esc(profile.worldSetting||'')}</textarea><div class="lr-cm-compose-actions"><button class="lr-cm-secondary" data-c-action="save-world">保存设定</button><button class="lr-cm-primary" data-c-action="generate-world">✦ 根据设定生成</button></div><small class="lr-cm-world-hint">世界观会作为 AI 生成内容的长期背景，不会覆盖你已有的帖子。</small></section>
      <section class="lr-cm-profile-edit lr-cm-participants"><div class="lr-cm-section-head"><div><small>COMMUNITY PARTICIPANTS</small><h2>参与联系人</h2></div><span class="lr-cm-local-pill">固定角色</span></div><p>勾选允许进入社区的 LOVE RECORD 联系人。未勾选的联系人不会参与社区发帖、评论或自动互动；随机网友不受此设置影响。</p><div class="lr-cm-participant-list">${participantMarkup()}</div><button class="lr-cm-primary" data-c-action="save-participants">保存参与名单</button></section>
      <section class="lr-cm-section"><div class="lr-cm-section-head"><div><small>YOUR CONTRIBUTIONS</small><h2>我的帖子</h2></div></div><div class="lr-cm-post-list">${mine.length?mine.map(p=>postCard(p)).join(''):emptyState('还没有发布内容','分享第一篇帖子，留下你的社区足迹。')}</div></section><section class="lr-cm-section"><div class="lr-cm-section-head"><div><small>BOOKMARKS</small><h2>我的收藏</h2></div></div><div class="lr-cm-post-list">${fav.length?fav.map(p=>postCard(p)).join(''):emptyState('收藏夹还是空的','遇到喜欢的帖子，可以把它收藏起来。')}</div></section></main>${bottomNav('profile')}`;
  }
  function participantMarkup(){
    const people=readAppSettings().people||[]; const enabled=Array.isArray(profile.communityContactsEnabled)?profile.communityContactsEnabled:people.map(p=>p.id);
    if(!people.length)return '<p class="lr-cm-world-hint">还没有联系人。请先在 LOVE RECORD 的联系人页面添加角色。</p>';
    return people.map(p=>`<label class="lr-cm-participant"><input type="checkbox" value="${esc(p.id)}" ${enabled.includes(p.id)?'checked':''}><span><b>${esc(p.name||p.nickname||'未命名联系人')}</b><small>${esc(p.role||p.identity||'AI 联系人')}</small></span></label>`).join('');
  }
  function activityView() {
    const comments=[];
    posts.forEach(p=>(p.comments||[]).forEach(c=>comments.push({post:p,comment:c})));
    comments.sort((a,b)=>b.comment.createdAt-a.comment.createdAt);
    const notices=(Array.isArray(profile.communityNotifications)?profile.communityNotifications:[]).filter(n=>n.type==='like').sort((a,b)=>b.createdAt-a.createdAt);
    const noticeMarkup=notices.length?notices.slice(0,40).map(n=>`<button class="lr-cm-activity-item" data-c-action="detail" data-id="${esc(n.postId)}"><b>${esc(n.actorName||'社区网友')}</b><p>赞了你的帖子《${esc(n.postTitle||'未命名帖子')}》 ♡</p><small>${dateText(n.createdAt)}</small></button>`).join(''):'<div class="lr-cm-no-comment">有人喜欢你的分享时，会在这里留下记录。</div>';
    return `${header('互动记录','ACTIVITY')}<main class="lr-cm-scroll"><section class="lr-cm-page-intro"><div class="lr-cm-eyebrow">YOUR COMMUNITY ACTIVITY</div><h1>互动<br><em>记录。</em></h1><p>看看谁喜欢了你的分享，以及社区里的新回应。</p></section><section class="lr-cm-section"><div class="lr-cm-section-head"><div><small>NEW APPRECIATION</small><h2>收到的赞 · ${notices.length}</h2></div></div><div class="lr-cm-post-list">${noticeMarkup}</div></section><section class="lr-cm-section"><div class="lr-cm-section-head"><div><small>CONVERSATION</small><h2>评论与回复 · ${comments.length}</h2></div></div><div class="lr-cm-post-list">${comments.length?comments.map(x=>`<button class="lr-cm-activity-item" data-c-action="detail" data-id="${esc(x.post.id)}"><b>${esc(x.comment.author||profile.name)}</b><p>${esc(x.comment.body)}</p><small>评论于：${esc(x.post.title)}</small></button>`).join(''):emptyState('暂时没有评论','在帖子下留言后，会在这里看到记录。')}</div></section></main>${bottomNav('activity')}`;
  }
  function render() {
    cleanupUrls();
    const root=$('lrCommunityApp'); if(!root)return;
    let content='';
    if(page==='home')content=homeView();
    else if(page==='groups')content=groupsView();
    else if(page==='category')content=categoryView();
    else if(page==='detail')content=detailView();
    else if(page==='compose')content=composeView();
    else if(page==='profile')content=profileView();
    else if(page==='activity')content=activityView();
    else content=homeView();
    const shell=root.querySelector('.lr-cm-shell') || root;
    shell.innerHTML=content;
    root.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>img.closest('.lr-cm-image')?.classList.add('broken'),{once:true}));
  }
  function open() {
    const root=$('lrCommunityApp'); if(!root)return;
    root.hidden=false; document.body.classList.add('lr-community-open');
    document.body.dataset.lrCommunityPrevOverflow=document.body.style.overflow||'';
    document.body.style.overflow='hidden';
    page='home';activeCategory='';activePost='';sortMode='new';searchTerm='';
    refreshPosts().then(render).catch(e=>{console.error(e);render();});
  }
  function close() {
    const root=$('lrCommunityApp'); if(!root)return;
    root.hidden=true;document.body.classList.remove('lr-community-open');
    document.body.style.overflow=document.body.dataset.lrCommunityPrevOverflow||'';
    cleanupUrls();
  }
  function go(next) { page=next; render(); const sc=$('lrCommunityApp')?.querySelector('.lr-cm-scroll'); if(sc)sc.scrollTop=0; }
  let toastTimer=null;
  function toast(msg) {
    let node=$('lrCmToast');
    if(!node){node=document.createElement('div');node.id='lrCmToast';node.className='lr-cm-toast';node.setAttribute('role','status');node.setAttribute('aria-live','polite');document.body.appendChild(node);}
    node.textContent=String(msg||'');node.classList.add('show');
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),2600);
  }
  async function chooseCategory(id) { activeCategory=id;sortMode='new';go('category'); }
  async function publish() {
    const title=$('lrCmTitle')?.value.trim()||'';
    const body=$('lrCmBody')?.value.trim()||'';
    const cat=$('lrCmCategory')?.value||'life';
    if(!title&&!body&&!draftFiles.length){toast('先写一点内容或添加照片吧。');return;}
    if(!title){toast('请先填写帖子标题。');$('lrCmTitle')?.focus();return;}
    if(!body&&!draftFiles.length){toast('正文或照片至少填写一项。');return;}
    const post={id:'cm-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),category:cat,title,body,author:profile.name||'社区成员',createdAt:Date.now(),updatedAt:Date.now(),likes:0,liked:false,favorite:false,images:draftFiles.map(f=>({blob:f,name:f.name,type:f.type})),comments:[]};
    try { await putPost(post); await refreshPosts(); draftFiles=[]; activePost=post.id; page='detail';render();toast('发布成功，已保存在本机 ♡'); }
    catch(e){console.error(e);toast('保存失败，可能是浏览器存储空间不足。');}
  }
  async function togglePost(id,field) {
    const p=posts.find(x=>x.id===id);if(!p)return;
    if(field==='liked'){
      p.liked=!p.liked;
      p.likes=Math.max(0,(Number(p.likes)||0)+(p.liked?1:-1));
      p.likedBy=Array.isArray(p.likedBy)?p.likedBy:[];
      const ownName=String(profile.name||'用户');
      if(p.liked){if(!p.likedBy.includes(ownName))p.likedBy.push(ownName);}
      else p.likedBy=p.likedBy.filter(n=>n!==ownName);
    } else p.favorite=!p.favorite;
    await putPost(p);await refreshPosts();render();
    if(field==='liked')toast(p.liked?'你点了赞 ♡':'已取消点赞');
  }
  function showLikers(id){
    const p=posts.find(x=>x.id===id);if(!p)return;
    const names=[...new Set([...(Array.isArray(p.likedBy)?p.likedBy:[]),...(Array.isArray(p.aiLikedByNames)?p.aiLikedByNames:[])].filter(Boolean))];
    toast(names.length?`点赞的人：${names.slice(0,7).join('、')}${names.length>7?` 等 ${names.length} 人`:''}`:'还没有人点赞，来做第一个吧 ♡');
  }
  let replyTarget=null;
  async function addComment() {
    const input=$('lrCmCommentInput'), body=input?.value.trim();if(!body)return;
    const p=posts.find(x=>x.id===activePost);if(!p)return;
    p.comments=Array.isArray(p.comments)?p.comments:[];
    const target=replyTarget?p.comments.find(c=>c.id===replyTarget.id):null;
    p.comments.push({id:'c-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),author:profile.name,body,replyTo:target?.id||'',parentId:target?.id||'',replyToName:target?.author||'',createdAt:Date.now()});
    replyTarget=null;await putPost(p);await refreshPosts();render();
  }
  function beginReply(id,name){replyTarget={id,name};const hint=$('lrCmReplyHint');if(hint){hint.hidden=false;hint.textContent='正在回复 @'+name+' · 点击输入框即可编辑';} $('lrCmCommentInput')?.focus();}
  async function deleteCurrentPost(id) {
    const p=posts.find(x=>x.id===id);if(!p)return;
    if(p.author!==profile.name){toast('只能删除自己发布的帖子。');return;}
    if(!confirm('确定删除这篇帖子吗？'))return;
    await deletePost(id);await refreshPosts();page='home';render();toast('帖子已删除。');
  }
  function showImage(postId,index) {
    const p=posts.find(x=>x.id===postId), im=p?.images?.[index];if(!im)return;
    const src=im.dataUrl||(im.blob?imageUrl(im.blob):'');if(!src)return;
    const light=document.createElement('div');light.className='lr-cm-lightbox';light.innerHTML=`<button aria-label="关闭">×</button><img src="${src}" alt="帖子图片">`;
    light.addEventListener('click',()=>light.remove());light.querySelector('img').addEventListener('click',e=>e.stopPropagation());$('lrCommunityApp').appendChild(light);
  }
  function previewFiles() {
    const box=$('lrCmPreview');if(!box)return;
    cleanupUrls();
    box.innerHTML=draftFiles.map((f,i)=>{const u=URL.createObjectURL(f);objectUrls.push(u);return `<div><img src="${u}" alt=""><button type="button" data-c-action="remove-image" data-id="${i}">×</button></div>`}).join('');
  }
  function readAppSettings(){try{return JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}')}catch{return {}}}
  function aiConfig(){const a=readAppSettings();let live={};try{live=window.__LOVE_RECORD_GET_API_CONFIG?.()||{}}catch{}return {base:String(live.apiBase||a.apiBase||'').replace(/\/+$/,''),key:live.apiKey||a.apiKey||'',model:live.apiModel||a.apiModel||'',temperature:Number(live.temperature??a.temperature??0.8),people:Array.isArray(a.people)?a.people:[]};}
  async function askCommunityAI(prompt,system='你是一个沉浸式虚拟社区的内容引擎。必须只输出合法 JSON，不要 Markdown。'){
    const cfg=aiConfig();if(!cfg.base||!cfg.key||!cfg.model)throw new Error('请先到 LOVE RECORD 设置 → AI / API 连接模型。');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
    try{const res=await fetch(cfg.base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.key,'Accept':'application/json'},body:JSON.stringify({model:cfg.model,temperature:cfg.temperature,stream:false,messages:[{role:'system',content:system},{role:'user',content:prompt}]}),signal:controller.signal});const raw=await res.text();if(!res.ok)throw new Error('HTTP '+res.status+'：'+raw.slice(0,260));const data=JSON.parse(raw);let txt=data.choices?.[0]?.message?.content||'';if(Array.isArray(txt))txt=txt.map(x=>x.text||'').join('');txt=String(txt).replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();return JSON.parse(txt);}finally{clearTimeout(timer);}
  }
  async function askCommunityAIMultimodal(prompt, images, system='你是虚拟社区的内容引擎。只输出合法 JSON。'){
    const cfg=aiConfig();if(!cfg.base||!cfg.key||!cfg.model)throw new Error('请先连接 API。');
    const content=[{type:'text',text:prompt}];
    for(const image of (images||[]).slice(0,4)){
      const data=await imageAsDataURL(image); if(data)content.push({type:'image_url',image_url:{url:data}});
    }
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),60000);
    try{const res=await fetch(cfg.base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.key,'Accept':'application/json'},body:JSON.stringify({model:cfg.model,temperature:cfg.temperature,stream:false,messages:[{role:'system',content:system},{role:'user',content}]}),signal:controller.signal});const raw=await res.text();if(!res.ok)throw new Error('HTTP '+res.status+'：'+raw.slice(0,240));const data=JSON.parse(raw);let txt=data.choices?.[0]?.message?.content||'';if(Array.isArray(txt))txt=txt.map(x=>x.text||'').join('');txt=String(txt).replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();return JSON.parse(txt);}finally{clearTimeout(timer);}
  }
  function imageAsDataURL(image){return new Promise(resolve=>{if(image?.dataUrl){resolve(image.dataUrl);return;}const blob=image?.blob||image;if(!(blob instanceof Blob)){resolve('');return;}const reader=new FileReader();reader.onload=()=>{const im=new Image();im.onload=()=>{const max=1200,scale=Math.min(1,max/Math.max(im.width,im.height)),canvas=document.createElement('canvas');canvas.width=Math.round(im.width*scale);canvas.height=Math.round(im.height*scale);canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.78));};im.onerror=()=>resolve('');im.src=reader.result;};reader.onerror=()=>resolve('');reader.readAsDataURL(blob);});}
  function fixedCharacterPool(cfg){return cfg.people.map(p=>({id:String(p.id||''),name:p.name||p.nickname||'社区熟人',role:p.role||p.identity||'',personality:p.personality||'',speech:p.speech||p.speaking||'',background:p.background||'',instructions:p.instructions||''}));}
  const AI_NAME_HEADS=['晚风','橘子汽水','云朵','薄荷','白桃','山茶','小岛','月亮','半糖','雾屿','柚子','栗子','青柠','日落','鲸鱼','松饼','星星','南风','椰子','奶芙','小熊','晴天','银河','海盐','小满','焦糖','山间','雨天','铃兰','桃枝','月光','麦芽','乌龙','流萤','莓莓','微醺','森林','窗边','落日','清茶','草莓','葡萄','初雪','春日','夏屿','冬青','白露','星野','云杉','青禾','橙光','听雨'];
  const AI_NAME_TAILS=['收信人','观察员','散步者','收藏家','慢生活','研究所','小行星','日记本','放映厅','贩卖机','漫游者','拾光者','种花人','听歌的人','便利店','旅行手帐','晚睡协会','星球住民','甜品脑袋','路边摄影师','生活记录员','月球来客','汽水爱好者','发呆选手','小小探险家','故事贩售机','云朵管理员','周末玩家','人间体验官','快乐补给站','四季邮差','树洞管理员','小画家','散心俱乐部','咖啡爱好者','夜行列车'];
  const AI_NAME_MIDDLES=['认真','慢慢','随手','今日','晴空','山海','清醒','温柔','快乐','自由','安静','偶尔','喜欢','正在','有趣','日常','浪漫','松弛','发光','好奇','漫长','柔软','轻盈','认真生活'];
  const AI_BIOS=['喜欢散步和拍下路边的光','最近在认真学着照顾植物','总会为一首歌循环很多遍','热爱收集城市里有趣的小店','习惯把生活里的小事写下来','正在寻找新的兴趣和朋友','对电影、甜品和猫都没有抵抗力','喜欢周末慢慢逛书店和市集','偶尔社恐，但很愿意认真聊天','喜欢把普通日子过得有一点仪式感','游戏、音乐和咖啡都想尝试一点','经常被路边的花草吸引'];
  const AI_INTERESTS=['生活记录','音乐','摄影','植物','阅读','旅行','游戏','电影','手作','咖啡','甜品','穿搭','运动','宠物','数码','美食','绘画','追剧'];
  function randomItem(arr){return arr[Math.floor(Math.random()*arr.length)];}
  function ensureAIUserStore(){if(!Array.isArray(profile.aiUsers))profile.aiUsers=[];if(!Number.isFinite(Number(profile.aiUserSeq)))profile.aiUserSeq=0;if(!Array.isArray(profile.communityNotifications))profile.communityNotifications=[];}
  function uniqueAIName(){
    ensureAIUserStore();
    const used=new Set(profile.aiUsers.map(x=>String(x?.name||'')));
    for(let i=0;i<1200;i++){
      const h=randomItem(AI_NAME_HEADS),t=randomItem(AI_NAME_TAILS);
      const candidates=[h+t,h+randomItem(AI_NAME_MIDDLES)+t,randomItem(AI_NAME_MIDDLES)+h+t];
      for(const name of candidates)if(name&&!used.has(name))return name;
    }
    // Extremely large installations still receive a unique, number-free display name.
    for(let i=0;i<200;i++){
      const name=randomItem(AI_NAME_HEADS)+randomItem(AI_NAME_MIDDLES)+randomItem(AI_NAME_MIDDLES)+randomItem(AI_NAME_TAILS);
      if(!used.has(name))return name;
    }
    return randomItem(AI_NAME_HEADS)+randomItem(AI_NAME_MIDDLES)+randomItem(AI_NAME_TAILS)+randomItem(AI_NAME_HEADS);
  }
  function makeAIUser(){
    ensureAIUserStore();
    const seq=++profile.aiUserSeq;
    const existingIds=new Set(profile.aiUsers.map(x=>String(x?.id||'')));
    let id='';
    do{id=`lr-ai-${Date.now().toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2,11)}`;}while(existingIds.has(id));
    const user={id,name:uniqueAIName(),bio:randomItem(AI_BIOS),interests:[...new Set([randomItem(AI_INTERESTS),randomItem(AI_INTERESTS),randomItem(AI_INTERESTS)])],createdAt:Date.now(),userType:'random'};
    profile.aiUsers.push(user);
    if(profile.aiUsers.length>30000)profile.aiUsers=profile.aiUsers.slice(-30000);
    return user;
  }
  async function persistCommunityProfile(){
    saveProfile();
    if(!db)return;
    await new Promise((resolve,reject)=>{const tx=db.transaction(PROFILE_STORE,'readwrite');tx.objectStore(PROFILE_STORE).put({id:'main',...profile});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  }
  function addLikeNotification(actor,post){
    ensureAIUserStore();
    const notification={id:'n-'+Math.random().toString(36).slice(2)+'-'+Date.now(),type:'like',actorId:actor.id,actorName:actor.name,postId:post.id,postTitle:String(post.title||'未命名帖子').slice(0,100),createdAt:Date.now(),read:false};
    profile.communityNotifications.unshift(notification);profile.communityNotifications=profile.communityNotifications.slice(0,500);
    return notification;
  }
  function validFixedAuthor(name,fixed){return fixed.find(p=>String(p.name)===String(name||''));}
  function resolveLiker(spec,fixed){
    const name=typeof spec==='string'?spec:String(spec?.name||spec?.author||'');
    const fixedPerson=(spec?.authorType==='fixed'||!spec?.authorType)?validFixedAuthor(name,fixed):null;
    if(fixedPerson)return {id:`contact:${fixedPerson.id}`,name:fixedPerson.name,userType:'fixed'};
    return makeAIUser();
  }
  function addPostLiker(post,actor){
    post.likedBy=Array.isArray(post.likedBy)?post.likedBy:[];
    post.likedByIds=Array.isArray(post.likedByIds)?post.likedByIds:[];
    post.aiLikedByNames=Array.isArray(post.aiLikedByNames)?post.aiLikedByNames:[];
    post.aiLikedByIds=Array.isArray(post.aiLikedByIds)?post.aiLikedByIds:[];
    if(post.likedByIds.includes(actor.id)||post.likedBy.includes(actor.name))return false;
    post.likedBy.push(actor.name);post.likedByIds.push(actor.id);
    if(actor.userType!=='owner'){
      post.aiLikedByNames.push(actor.name);post.aiLikedByIds.push(actor.id);
    }
    post.likes=post.likedBy.length;
    return true;
  }
  function normalizeCommunityComment(c,fixed,usedIds){
    const text=String(c?.body||'').trim().slice(0,1200);if(!text)return null;
    const fixedPerson=c.authorType==='fixed'?validFixedAuthor(c.author,fixed):null;
    if(fixedPerson){const id=`contact:${fixedPerson.id}`;if(usedIds?.has(id))return null;usedIds?.add(id);return {id:'c-'+Math.random().toString(36).slice(2)+'-'+Date.now(),author:fixedPerson.name,authorId:id,authorType:'fixed',body:text,replyToName:String(c.replyToName||'').slice(0,40),parentId:'',createdAt:Date.now()+Math.floor(Math.random()*1000)};}
    const user=makeAIUser();usedIds?.add(user.id);
    return {id:'c-'+Math.random().toString(36).slice(2)+'-'+Date.now(),author:user.name,authorId:user.id,authorType:'random',authorBio:user.bio,body:text,replyToName:String(c.replyToName||'').slice(0,40),parentId:'',createdAt:Date.now()+Math.floor(Math.random()*1000)};
  }
  const COMMENT_FALLBACKS={
    life:['这个日常细节好治愈，读完心情都慢下来了。','喜欢这种不刻意的记录，普通日子也有自己的光。','看完也想把今天的小事认真记下来。','这个画面感好强，像是在跟着你一起过这一天。','谢谢分享，给忙碌的生活留一点温柔真好。'],
    music:['这首歌的氛围真的很适合这样的时刻，先收藏了。','听你这么一说，我也想重新打开歌单听听了。','音乐有时候就是这样，会把很细小的情绪接住。','有没有相似风格的歌也推荐一下？','这个分享很对我的耳朵，已经加入循环列表。'],
    interest:['这个角度挺有意思的，之前还真没注意过。','看得出来你很认真在研究，学到一个新知识。','被你种草了，我也想找时间试试看。','细节讲得很清楚，收藏起来慢慢研究。','这样的兴趣交流很棒，期待后续更新。'],
    heart:['先给你一个抱抱，慢慢来就好。','谢谢你愿意把这些心情写出来。','有些感受确实需要一点时间消化，不用急着回答。','希望你也能被温柔地接住，照顾好自己。','读完有一点共鸣，愿接下来的日子轻松一些。'],
    film:['这个观察角度很妙，感觉值得再看一遍。','你提到的那个细节我之前居然忽略了。','讨论电影最有趣的就是能看到不同的理解。','已经想把这部作品重新翻出来了。','喜欢这种不剧透但又能勾起兴趣的分享。'],
    game:['这个思路挺实用的，正好解决我卡住的地方。','原来这里还有这种细节，马上想上线试试。','看起来很有探索欲，感谢分享经验。','这个玩法听起来很有意思，想和朋友一起试。','收藏了，下次玩到这里就照着看看。']
  };
  function fixedCommentText(person,post){
    const choices={
      life:[`看到你记录这些小事，突然觉得日常里认真观察真的很重要。`,`这段分享很有生活气息，读起来像是跟你一起走了一趟。`],
      music:[`你说的这种氛围我很喜欢，音乐确实很适合留住当下的心情。`,`这个话题让我也想整理一下最近常听的歌了。`],
      interest:[`这个兴趣点挺有意思的，你提到的细节我也想继续了解。`,`看完你的分享，我发现还有不少值得慢慢研究的地方。`],
      heart:[`谢谢你愿意分享这些心情，先好好照顾自己，不用急着给所有事情答案。`,`读到这里想认真说一句：你的感受值得被好好对待。`],
      film:[`你提到的这个角度挺有启发，我想找时间再回看一遍。`,`这类细节很容易被忽略，但往往最值得讨论。`],
      game:[`这个经验很实用，我也喜欢这种边探索边发现细节的过程。`,`听起来很有意思，下次遇到类似情况我也试试看。`]
    };
    return randomItem(choices[post.category]||choices.interest);
  }
  function ensurePostComments(rawComments,post,fixed,usedIds,targetCount=5,forceFixed=false){
    const comments=[],seen=new Set();
    for(const raw of (Array.isArray(rawComments)?rawComments:[]).slice(0,7)){
      const c=normalizeCommunityComment(raw,fixed,usedIds);if(!c)continue;
      if(seen.has(c.authorId))continue;seen.add(c.authorId);comments.push(c);
      if(comments.length>=targetCount)break;
    }
    const fallbacks=COMMENT_FALLBACKS[post.category]||COMMENT_FALLBACKS.interest;
    while(comments.length<targetCount){
      const user=makeAIUser();usedIds?.add(user.id);
      comments.push({id:'c-'+Math.random().toString(36).slice(2),author:user.name,authorId:user.id,authorType:'random',authorBio:user.bio,body:fallbacks[(comments.length+Math.floor(Math.random()*fallbacks.length))%fallbacks.length],replyToName:'',parentId:'',createdAt:Date.now()+comments.length});
    }
    if(forceFixed&&fixed.length&&!comments.some(c=>c.authorType==='fixed')){
      const person=randomItem(fixed),fixedComment={id:'c-'+Math.random().toString(36).slice(2)+'-'+Date.now(),author:person.name,authorId:`contact:${person.id}`,authorType:'fixed',body:fixedCommentText(person,post),replyToName:'',parentId:'',createdAt:Date.now()+comments.length};
      comments[comments.length-1]=fixedComment;
    }
    comments.forEach((c,index)=>{if(c.replyToName){const parent=comments.slice(0,index).find(x=>x.author===c.replyToName&&x.id!==c.id);if(parent){c.parentId=parent.id;c.replyToName=parent.author;}else c.replyToName='';}});
    return comments;
  }
  function randomFallbackPost(cat,idx,fixed){
    const titleBits={
      life:['把今天过成一段小小的收藏','路过街角时遇见的好天气','最近想坚持的一件小事','普通周末也值得认真记录','给生活留一点慢下来的时间'],
      music:['最近单曲循环的一首歌','想和大家分享一段旋律','适合夜晚散步的歌单','一首歌把我带回某个瞬间','最近发现的宝藏音乐'],
      interest:['最近开始研究的新爱好','一个让我意外着迷的小发现','想和同好交流的小问题','原来这个细节还有这么多讲究','周末准备尝试的新计划'],
      heart:['有些情绪想慢慢说出来','最近学会的一点点释怀','想给正在努力的人留句话','关于关系里的一次小小思考','希望我们都能被温柔对待'],
      film:['最近看完后还在回味的作品','一个让我印象很深的镜头','想聊聊作品里的小细节','有没有人也喜欢这种叙事','看完之后忍不住想讨论'],
      game:['最近探索到的一处小惊喜','一个值得分享的游戏心得','终于解决了之前卡住的地方','想找同好聊聊这个玩法','游戏里让我停下来欣赏的瞬间']
    };
    const bodyBits={
      life:['今天没有安排特别的事情，只是慢慢走了一段路，买了喜欢的饮料，也顺手拍下窗边的光。回头看才发现，原来普通的一天也能留下不少值得记住的细节。','最近试着把节奏放慢一点，不再把每个空档都塞满。给植物浇水、整理桌面、听完一张专辑，这些小事让我觉得生活重新有了呼吸感。'],
      music:['最近又把一首旧歌放回循环列表。明明以前听过很多次，这次却在某一句旋律里停了很久。可能同一首歌会在不同阶段，替我们保存完全不同的心情。','整理歌单时发现自己最近偏爱节奏舒缓、编曲干净的作品。适合下班路上听，也适合什么都不做地坐一会儿。想听听大家最近在循环什么。'],
      interest:['最近开始认真了解这个爱好，才发现入门时忽略的小细节其实很有意思。先从最基础的部分慢慢试，不急着一步到位，也想听听有经验的人会怎么建议。','周末给自己安排了一个小计划，准备花一点时间学习新东西。比起立刻做得很好，我更想先享受摸索的过程。之后有新发现再来记录。'],
      heart:['最近慢慢明白，有些事情不必马上想出答案。能先承认自己在意、会难过，也是一种进步。希望我们都能给自己多一点时间，不用总是表现得很坚强。','有时候真正需要的不是别人替自己做决定，而是有人愿意认真听完。把这些话写下来之后，心里好像稍微松了一点。也祝看到这里的人今晚睡个好觉。'],
      film:['最近看完一部作品，最留在脑海里的反而不是剧情转折，而是某个很安静的镜头。好的作品好像总能在结束之后，还给人留下一点继续思考的空间。','这几天想找一部适合慢慢看的电影，不需要太强烈的刺激，但希望人物和情绪都足够细腻。大家有没有私藏的推荐？'],
      game:['最近在游戏里没有急着推进主线，反而花时间探索地图边缘，意外发现一些之前路过都没注意的小细节。这样的过程有时候比赶进度更让人开心。','终于把之前卡住的一段内容摸索明白了。回头看其实是漏掉了一个不起眼的提示。记录一下自己的思路，也想看看大家有没有更顺手的方法。']
    };
    const title=randomItem(titleBits[cat.id]||titleBits.interest),body=randomItem(bodyBits[cat.id]||bodyBits.interest);
    return {category:cat.id,title:`${title} · ${idx+1}`,body,comments:[],likedBy:[]};
  }
  function registerPostLikes(post,rawLikedBy,fixed){
    post.likedBy=[];post.likedByIds=[];post.aiLikedByNames=[];post.aiLikedByIds=[];
    const specs=Array.isArray(rawLikedBy)?rawLikedBy:[];
    const target=Math.max(1,Math.min(4,specs.length||1+Math.floor(Math.random()*3)));
    for(const spec of specs.slice(0,4)){
      const actor=resolveLiker(spec,fixed);addPostLiker(post,actor);
      if(post.likedBy.length>=target)break;
    }
    while(post.likedBy.length<target)addPostLiker(post,makeAIUser());
    post.likes=post.likedBy.length;
  }
  function ensureRosterForExistingPost(post){
    post.likedBy=Array.isArray(post.likedBy)?post.likedBy:[];
    post.likedByIds=Array.isArray(post.likedByIds)?post.likedByIds:[];
    post.aiLikedByNames=Array.isArray(post.aiLikedByNames)?post.aiLikedByNames:[];
    post.aiLikedByIds=Array.isArray(post.aiLikedByIds)?post.aiLikedByIds:[];
    const uniqueNames=[...new Set(post.likedBy.filter(Boolean))];
    post.likedBy=uniqueNames;
    const desired=Math.max(uniqueNames.length,Math.max(0,Number(post.likes)||0));
    while(post.likedBy.length<desired){const u=makeAIUser();post.likedBy.push(u.name);post.likedByIds.push(u.id);post.aiLikedByNames.push(u.name);post.aiLikedByIds.push(u.id);}
    post.likes=post.likedBy.length;
  }
  async function applyAIlikesToOwnerPosts(fixed,notifications){
    for(const post of posts.filter(p=>p.author===profile.name)){
      ensureRosterForExistingPost(post);
      const hasExternal=post.likedBy.some(n=>n&&n!==profile.name);
      if(!hasExternal){
        const actor=fixed.length&&Math.random()<0.45?{id:`contact:${randomItem(fixed).id}`,name:'',userType:'fixed'}:makeAIUser();
        if(actor.userType==='fixed')actor.name=fixed.find(x=>`contact:${x.id}`===actor.id)?.name||'社区联系人';
        if(addPostLiker(post,actor))notifications.push(addLikeNotification(actor,post));
      }
      await putPost(post);
    }
  }
  function addPostMemoryUpdates(updates){
    (Array.isArray(updates)?updates:[]).forEach(m=>{if(m?.name&&m?.memory)aiMemory[String(m.name).slice(0,40)]=String(m.memory).slice(0,900);});
  }
  async function generateCommunity(mode='normal'){
    if(aiBusy)return;aiBusy=true;
    const status=$('lrCmAiStatus');
    const targetCount=15+Math.floor(Math.random()*6);
    const generateBtn=document.querySelector('[data-c-action="ai-generate"],[data-c-action="ai-generate-category"]');
    if(status)status.textContent=`AI 正在一次请求中创作 ${targetCount} 篇动态…`;
    if(generateBtn){generateBtn.disabled=true;generateBtn.textContent='正在生成…';}
    let added=0,notifications=[];
    try{
      const cfg=aiConfig();if(!cfg.base||!cfg.key||!cfg.model)throw new Error('请先到 LOVE RECORD 设置 → AI / API 连接模型。');
      const enabled=Array.isArray(profile.communityContactsEnabled)?profile.communityContactsEnabled:cfg.people.map(p=>p.id);
      const fixed=fixedCharacterPool(cfg).filter(p=>enabled.includes(p.id));
      const lore=profile.worldSetting||'一个现代生活兴趣社区。氛围自然、真实、温暖，有日常感。';
      await refreshPosts();
      const recent=posts.slice(0,42).map(p=>({id:p.id,author:p.author,title:p.title,body:String(p.body||'').slice(0,220),category:p.category,comments:(p.comments||[]).slice(-3).map(c=>({author:c.author,body:c.body}))}));
      const ownPosts=posts.filter(p=>p.author===profile.name).slice(0,40).map(p=>({id:p.id,title:p.title,body:String(p.body||'').slice(0,160),category:p.category,likes:p.likes,likedBy:p.likedBy||[]}));
      const allowedCats=mode==='category'?[category(activeCategory)]:CATS.slice();
      const prompt=`你正在运营一个长期持续、真实有人情味的中文虚拟社区。
社区世界观：${lore}

社区主人：${profile.name}
已启用的固定联系人（这些角色也是社区真实参与者，可以发帖、评论和点赞；必须尊重每个人物设定、性格和说话方式）：${JSON.stringify(fixed)}

最近社区内容（避免复刻标题和事件，延续真实生活）：${JSON.stringify(recent)}
社区主人的近期帖子（请让社区成员自然关注、评论或点赞）：${JSON.stringify(ownPosts)}
长期角色记忆：${JSON.stringify(aiMemory)}

本次必须一次性生成恰好 ${targetCount} 篇全新帖子。${mode==='category'?`全部属于「${allowedCats[0].name}」分区（category=${allowedCats[0].id}）。`:'每篇从以下六个分区中随机选择一个，尽量分散、自然，六个分区都应出现：'+CATS.map(x=>`${x.id}（${x.name}）`).join('、')+'。'}
每篇帖子必须有不同的随机作者身份，不能让两篇帖子共用同一个随机作者。authorType 为 random 或 fixed；fixed 只能填写已启用联系人。程序会给随机作者生成独立昵称和唯一 ID，因此 author 字段可以写自然的临时昵称。

每篇帖子必须包含 5 条评论（严格 5 条，落在 5–7 条要求内），每条都必须有 author、authorType（random/fixed）、body、replyToName。评论者不能与帖子作者相同；同一帖子内评论者身份不能重复；评论必须具体回应帖子内容，语气各不相同，允许相互回复。若固定联系人列表非空，请在整批帖子中安排至少 4 篇由不同或合适的固定联系人参与评论，必须准确填写角色名并设 authorType=fixed；其他评论由不同随机网友参与。不要代表社区主人发言。
每篇帖子必须返回 likedBy 数组，至少 1 位、最多 3 位真实点赞者对象，字段 name 和 authorType（fixed/random）。随机点赞者由程序分配独立身份。禁止只返回一个数字却没有点赞者。

另返回 likesOnPosts 数组，选择最多 8 篇社区主人的近期帖子，分配已启用固定联系人或随机网友点赞；每个项目包含 postId、by、byType。尽量让尚未获得任何外部点赞的社区主人帖子得到点赞。返回 memoryUpdates 数组，仅包含确实值得记住的固定联系人互动；没有则为空数组。

输出严格 JSON，不要 Markdown，不要解释：{"posts":[...恰好${targetCount}项...],"likesOnPosts":[{"postId":"...","by":"...","byType":"fixed或random"}],"memoryUpdates":[{"name":"角色名","memory":"..."}]}`;
      // Exactly one chat-completions fetch for each full generation click. No per-category retries.
      const result=await askCommunityAI(prompt,'你是有独立人格与生活细节的中文虚拟社区内容引擎。一次生成多篇内容，严格输出完整 JSON。所有帖子、评论、点赞都必须有明确作者身份。');
      const rawPosts=Array.isArray(result)?result:(Array.isArray(result?.posts)?result.posts:[]);
      if(rawPosts.length<1)throw new Error('模型没有返回可用帖子，请重试。');
      addPostMemoryUpdates(result?.memoryUpdates);
      const shuffledCats=CATS.slice().sort(()=>Math.random()-.5);
      const categorySeen=new Set();
      const newPosts=[];
      for(let i=0;i<targetCount;i++){
        const x=rawPosts[i]||randomFallbackPost(randomItem(allowedCats),i,fixed);
        let cat=mode==='category'?allowedCats[0]:CATS.find(c=>c.id===String(x.category||''));
        if(!cat)cat=randomItem(allowedCats);
        // Guarantee that the general feed contains all six rooms while retaining random distribution.
        if(mode!=='category'&&i<6){cat=shuffledCats[i];}
        categorySeen.add(cat.id);
        const fixedAuthor=x.authorType==='fixed'?validFixedAuthor(x.author,fixed):null;
        const account=fixedAuthor?null:makeAIUser();
        const author=fixedAuthor?fixedAuthor.name:account.name;
        const post={id:'ai-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),category:cat.id,title:String(x.title||randomFallbackPost(cat,i,fixed).title).slice(0,100),body:String(x.body||randomFallbackPost(cat,i,fixed).body).slice(0,12000),author,authorId:fixedAuthor?`contact:${fixedAuthor.id}`:account.id,authorBio:account?.bio||'',authorType:fixedAuthor?'fixed':'random',createdAt:Date.now()+i*1000+Math.floor(Math.random()*500),updatedAt:Date.now(),likes:0,likedBy:[],likedByIds:[],aiLikedByNames:[],aiLikedByIds:[],liked:false,favorite:false,images:[],comments:[]};
        registerPostLikes(post,x.likedBy,fixed);
        const commentCount=5+Math.floor(Math.random()*3);
        post.comments=ensurePostComments(x.comments,post,fixed,new Set(),commentCount, fixed.length>0&&i%4===0);
        // Keep every random post author identity unique even if a model repeats display-name fields.
        if(post.authorType==='random'&&newPosts.some(old=>old.authorId===post.authorId)){
          const replacement=makeAIUser();post.author=replacement.name;post.authorId=replacement.id;post.authorBio=replacement.bio;
        }
        await putPost(post);newPosts.push(post);added++;
      }
      posts.push(...newPosts);posts.sort((a,b)=>b.createdAt-a.createdAt);
      // Apply the model's chosen likes to pre-existing posts, including the owner's posts.
      for(const item of (Array.isArray(result?.likesOnPosts)?result.likesOnPosts:[]).slice(0,8)){
        const target=posts.find(p=>p.id===String(item.postId));if(!target)continue;
        const actor=resolveLiker({name:item.by,authorType:item.byType},fixed);
        if(addPostLiker(target,actor)){
          await putPost(target);
          if(target.author===profile.name)notifications.push(addLikeNotification(actor,target));
        }
      }
      // Ensure every user-owned post has at least one named external liker and the owner receives a notification.
      await applyAIlikesToOwnerPosts(fixed,notifications);
      // New posts and commenters already have unique IDs; follow suggestions are also individual accounts.
      const newFollowers=Array.from({length:Math.min(3,Math.max(1,Math.floor(targetCount/8)))},()=>makeAIUser());
      profile.aiFollowers=[...new Set([...(profile.aiFollowers||[]),...newFollowers.map(u=>u.name)])];
      try{localStorage.setItem('love-record-community-ai-memory-v1',JSON.stringify(aiMemory));}catch(e){console.warn('[Community] memory cache unavailable',e);}
      await refreshPosts();await persistCommunityProfile();
      page=mode==='category'?'category':'home';render();
      const likes=notifications.slice(0,5).map(n=>`${n.actorName} 赞了《${n.postTitle}》`);
      if(likes.length)toast(likes.join('；')+(notifications.length>5?`；另有 ${notifications.length-5} 条点赞通知`: '')+' ♡');
      else toast(`社区更新啦！一次调用新增 ${added} 篇动态，每篇都有评论和点赞 ♡`);
      const status2=$('lrCmAiStatus');if(status2)status2.textContent=`本轮新增 ${added} 篇 · 1 次 API 调用 · 每篇 5–7 条评论 · 随机分布在六个分区`;
    }catch(e){
      console.error('[Community AI]',e);
      if(status)status.textContent='生成失败：'+e.message;
      toast('AI 生成失败：'+e.message);
    }finally{
      aiBusy=false;
      if(generateBtn){generateBtn.disabled=false;generateBtn.textContent='✦ 生成社区动态';}
    }
  }
  async function generateAIComments(){
    const p=posts.find(x=>x.id===activePost);if(!p||aiBusy)return;p.comments=Array.isArray(p.comments)?p.comments:[];aiBusy=true;
    const targetCount=5+Math.floor(Math.random()*3);
    const btn=document.querySelector('[data-c-action="ai-comments"]');if(btn){btn.disabled=true;btn.textContent='正在生成评论…';}
    const hint=document.querySelector('.lr-cm-section-head .lr-cm-ai-comment');
    try{
      if(hint)hint.textContent='✦ AI 正在阅读帖子与图片…';
      const cfg=aiConfig(),enabled=Array.isArray(profile.communityContactsEnabled)?profile.communityContactsEnabled:cfg.people.map(x=>x.id),fixed=fixedCharacterPool(cfg).filter(x=>enabled.includes(x.id));
      const prompt=`社区世界观：${profile.worldSetting||'现代兴趣社区'}\n帖子作者：${p.author}\n标题：${p.title}\n正文：${p.body}\n现有评论：${JSON.stringify(p.comments||[])}\n已启用固定联系人（他们可以真实参与评论，必须保持人物性格与说话方式）：${JSON.stringify(fixed)}\n请观察帖子图片并结合正文，生成恰好 ${targetCount} 条自然、有差异的评论。评论者可以是不同随机网友，也可以是已启用固定联系人；如果固定联系人列表非空，至少安排 1 位固定联系人参与，使用准确角色名及 authorType=fixed。每条包含 author、authorType（random/fixed）、body、replyToName。不得使用未启用联系人，不要让同一身份重复发言，不要替社区主人发言；至少两条评论可以自然回复已有评论或本轮其他评论。输出严格 JSON 数组，不要 Markdown。`;
      const arr=await askCommunityAIMultimodal(prompt,p.images||[],'你是能读懂图片、具备独立人格的虚拟社区网友。评论具体、自然、彼此不同；只输出合法 JSON 数组。');
      const used=new Set(),newComments=[];
      for(const c of (Array.isArray(arr)?arr:[]).slice(0,7)){const item=normalizeCommunityComment(c,fixed,used);if(item)newComments.push(item);if(newComments.length>=targetCount)break;}
      const fallbackPost={...p};
      const completed=ensurePostComments(newComments.map(c=>({author:c.author,authorType:c.authorType,body:c.body,replyToName:c.replyToName})),fallbackPost,fixed,used,targetCount,fixed.length>0);
      const before=p.comments.length;
      completed.forEach((item,index)=>{const parent=completed.slice(0,index).find(x=>x.author===item.replyToName)||p.comments.find(x=>x.author===item.replyToName);item.parentId=parent?.id||'';if(!item.parentId)item.replyToName='';p.comments.push(item);});
      await putPost(p);await persistCommunityProfile();await refreshPosts();render();toast(`新增 ${p.comments.length-before} 条评论${completed.some(x=>x.authorType==='fixed')?'，联系人也来参与啦':''} ♡`);
    }catch(e){console.error('[Community comments]',e);toast('评论生成失败：'+e.message);if(hint)hint.textContent='生成失败，可检查 API 或模型是否支持图片理解后重试';}
    finally{aiBusy=false;}
  }
  async function saveParticipants(){
    const people=readAppSettings().people||[];const valid=new Set(people.map(p=>String(p.id)));
    profile.communityContactsEnabled=Array.from(document.querySelectorAll('.lr-cm-participant input:checked')).map(x=>String(x.value)).filter(id=>valid.has(id));
    await persistCommunityProfile();toast('已保存参与联系人名单 ♡');
  }
  function saveWorld(){profile.worldSetting=$('lrCmWorldSetting')?.value.trim()||'';saveProfile();toast('社区世界观已保存 ♡');}
  async function saveProfileForm(){const name=$('lrCmProfileName')?.value.trim();if(!name){toast('用户名不能为空');return;}const oldName=profile.name;profile.name=name;profile.bio=$('lrCmProfileBio')?.value.trim()||'';saveProfile();for(const p of posts){if(p.author===oldName){p.author=name;await putPost(p);}}await refreshPosts();render();toast('个人主页已更新 ♡');}
  function loadProfileImage(file,key){if(!file)return;if(!file.type.startsWith('image/')){toast('请选择图片文件');return;}if(file.size>10*1024*1024){toast('图片请控制在 10MB 以内');return;}const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const max=key==='avatar'?240:900,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);profile[key]=canvas.toDataURL('image/jpeg',.55);saveProfile();render();toast(key==='avatar'?'头像已更新':'背景封面已更新');};img.onerror=()=>toast('图片读取失败，请换一张试试');img.src=reader.result;};reader.readAsDataURL(file);}
  async function handleAction(btn) {
    const a=btn.dataset.cAction,id=btn.dataset.id;
    if(a==='close'){close();return;}
    if(a==='home'){go('home');return;}
    if(a==='groups'){go('groups');return;}
    if(a==='profile'){go('profile');return;}
    if(a==='activity'){go('activity');return;}
    if(a==='category'){await chooseCategory(id);return;}
    if(a==='sort'){sortMode=id;render();return;}
    if(a==='compose'){activeCategory=btn.dataset.category||activeCategory;draftFiles=[];go('compose');return;}
    if(a==='back'){if(activePost){activePost='';go(activeCategory?'category':'home')}else go('home');return;}
    if(a==='detail'){activePost=id;go('detail');return;}
    if(a==='like'){await togglePost(id,'liked');return;}
    if(a==='show-likers'){showLikers(id);return;}
    if(a==='favorite'){await togglePost(id,'favorite');return;}
    if(a==='delete'){await deleteCurrentPost(id);return;}
    if(a==='choose-images'){$('lrCmFiles')?.click();return;}
    if(a==='remove-image'){draftFiles.splice(Number(id),1);previewFiles();return;}
    if(a==='view-image'){showImage(btn.dataset.post,Number(btn.dataset.index));return;}
    if(a==='publish'){await publish();return;}
    if(a==='search-focus'){const q=$('lrCmSearch');q?.focus();return;}
    if(a==='ai-generate'){await generateCommunity('normal');return;}
    if(a==='ai-generate-category'){activeCategory=id;await generateCommunity('category');return;}
    if(a==='ai-comments'){await generateAIComments();return;}
    if(a==='reply-comment'){beginReply(id,btn.dataset.name||'网友');return;}
    if(a==='save-participants'){await saveParticipants();return;}
    if(a==='save-profile'){saveProfileForm();return;}
    if(a==='save-world'){saveWorld();return;}
    if(a==='generate-world'){saveWorld();await generateCommunity('world');return;}
    if(a==='edit-profile'){go('profile');return;}
  }
  function ensureRoot() {
    if($('lrCommunityApp'))return;
    const root=document.createElement('div');root.id='lrCommunityApp';root.hidden=true;
    root.innerHTML='<div class="lr-cm-shell" aria-label="LOVE RECORD 社区"></div>';
    document.body.appendChild(root);
    root.addEventListener('click',async e=>{
      const btn=e.target.closest('[data-c-action]');if(btn){e.preventDefault();await handleAction(btn);return;}
    });
    root.addEventListener('submit',async e=>{
      if(e.target.id==='lrCmCommentForm'){e.preventDefault();await addComment();}
    });
    root.addEventListener('change',e=>{
      if(e.target.id==='lrCmAvatarFile'){loadProfileImage(e.target.files?.[0],'avatar');return;}
      if(e.target.id==='lrCmCoverFile'){loadProfileImage(e.target.files?.[0],'cover');return;}
      if(e.target.id==='lrCmFiles'){ 
        const files=Array.from(e.target.files||[]).filter(f=>f.type.startsWith('image/'));
        const room=Math.max(0,6-draftFiles.length);
        const chosen=files.slice(0,room);
        const tooBig=chosen.find(f=>f.size>10*1024*1024);
        if(tooBig){toast('单张图片请控制在 10MB 以内。');e.target.value='';return;}
        draftFiles=draftFiles.concat(chosen);previewFiles();e.target.value='';
        if(files.length>room)toast('最多添加 6 张图片。');
      }
    });
    root.addEventListener('input',e=>{
      if(e.target.id==='lrCmSearch'){searchTerm=e.target.value;const list=root.querySelector('.lr-cm-post-list');if(list){const data=visiblePosts();list.innerHTML=data.length?data.map(p=>postCard(p)).join(''):emptyState('没有找到相关帖子','换个关键词试试看。');}}
    });
  }
  function installStyle() {
    if($('lrCommunityStyle'))return;
    const style=document.createElement('style');style.id='lrCommunityStyle';style.textContent=CSS;document.head.appendChild(style);
  }
  const CSS = `
.lr-cm-toast{position:fixed;z-index:11050;left:50%;bottom:calc(105px + env(safe-area-inset-bottom));transform:translate(-50%,12px);max-width:min(88vw,520px);padding:11px 17px;border-radius:999px;background:rgba(48,54,47,.94);color:#fff;font-size:12px;line-height:1.55;text-align:center;box-shadow:0 8px 28px rgba(40,45,38,.18);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}.lr-cm-toast.show{opacity:1;transform:translate(-50%,0)}
#lrCommunityApp{position:fixed;inset:0;z-index:10020;background:#f7f6f2;color:#292b28;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif;overflow:hidden}
#lrCommunityApp[hidden]{display:none!important}#lrCommunityApp:not([hidden]){display:block}body.lr-community-open{overflow:hidden!important}
#lrCommunityApp *{box-sizing:border-box}#lrCommunityApp button,#lrCommunityApp input,#lrCommunityApp textarea,#lrCommunityApp select{font:inherit}
#lrCommunityApp button{cursor:pointer}#lrCommunityApp .lr-cm-shell{height:100%;max-width:760px;margin:0 auto;position:relative;background:#f7f6f2;display:flex;flex-direction:column}
.lr-cm-header{height:68px;flex:none;padding:calc(8px + env(safe-area-inset-top)) 20px 8px;display:flex;align-items:center;justify-content:space-between;background:rgba(250,249,246,.96);border-bottom:1px solid #e9e7df;z-index:3}
.lr-cm-brand{border:0;background:none;display:flex;align-items:center;gap:10px;text-align:left;color:#343830;padding:0}
.lr-cm-brand-mark{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:#dce7dc;color:#4d6852;font:italic 22px Georgia,serif}
.lr-cm-brand b{display:block;font-size:10px;letter-spacing:2px;font-weight:650}.lr-cm-brand small{display:block;font-size:9px;letter-spacing:2px;color:#96978e;margin-top:3px}
.lr-cm-header-actions{display:flex;gap:8px;align-items:center}.lr-cm-header-actions button{width:36px;height:36px;border:1px solid #e6e5dc;background:#fff;border-radius:50%;font-size:20px;color:#656b60}.lr-cm-header-actions button:last-child{font-size:24px;font-weight:300}
.lr-cm-scroll{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:0 20px calc(104px + env(safe-area-inset-bottom));scrollbar-width:thin}
.lr-cm-welcome{padding:35px 2px 27px}.lr-cm-eyebrow{font-size:9px;letter-spacing:2.5px;color:#93968a;font-weight:650}
.lr-cm-welcome h1,.lr-cm-page-intro h1,.lr-cm-compose h1{font:400 34px/1.27 Georgia,"Noto Serif SC",serif;letter-spacing:.02em;margin:13px 0 10px;color:#353b33}
.lr-cm-welcome h1 em,.lr-cm-page-intro h1 em,.lr-cm-compose h1 em{font-style:normal;color:#78907a}
.lr-cm-welcome>p,.lr-cm-page-intro>p{font-size:13px;color:#85877e;line-height:1.8;margin:0 0 22px}
.lr-cm-search-wrap{display:flex;align-items:center;gap:9px;margin-top:10px;padding:0 13px;height:42px;border:1px solid #e6e7df;border-radius:12px;background:rgba(255,255,255,.7);color:#9a9d91}.lr-cm-search-wrap span{font-size:21px}.lr-cm-search-wrap input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:#535a50;font-size:11px}
.lr-cm-write{width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:13px 15px;border:1px solid #e6e7df;border-radius:15px;background:#fff;box-shadow:0 5px 20px rgba(65,75,59,.035);color:#5e655b}
.lr-cm-write>span:first-child{width:34px;height:34px;border-radius:11px;background:#e8eee6;color:#648067;display:grid;place-items:center;font-size:22px}
.lr-cm-write b,.lr-cm-write small{display:block}.lr-cm-write b{font-size:12px;font-weight:600}.lr-cm-write small{font-size:10px;color:#a2a49b;margin-top:4px}.lr-cm-write i{margin-left:auto;font-style:normal;color:#a0a596;font-size:18px}
.lr-cm-section{margin:8px 0 30px}.lr-cm-section-head{display:flex;justify-content:space-between;align-items:end;margin-bottom:14px}.lr-cm-section-head small{font-size:9px;letter-spacing:2px;color:#9b9d91}.lr-cm-section-head h2{font:400 20px Georgia,"Noto Serif SC",serif;margin:5px 0 0;color:#3b4039}.lr-cm-section-head>button{border:0;background:none;color:#81917d;font-size:11px;padding:4px}
.lr-cm-cats{display:grid;grid-template-columns:1fr 1fr;gap:9px}.lr-cm-cat{min-height:76px;border:1px solid transparent;border-radius:13px;padding:12px 10px;display:flex;align-items:center;gap:9px;text-align:left;color:#4b5349}
.lr-cm-cat-icon{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;font:20px Georgia,serif;background:rgba(255,255,255,.55)}
.lr-cm-cat-copy{min-width:0;flex:1}.lr-cm-cat-copy b{display:block;font-size:12px;font-weight:600}.lr-cm-cat-copy small{display:block;font-size:8px;letter-spacing:1px;color:#92968a;margin-top:4px;white-space:nowrap}.lr-cm-cat-arrow{font-size:13px;color:#a1a697}
.lr-cm-cat.sage,.lr-cm-category-hero.sage{background:#e9efe7}.lr-cm-cat.sand,.lr-cm-category-hero.sand{background:#f1eee5}.lr-cm-cat.lilac,.lr-cm-category-hero.lilac{background:#eeeaf1}.lr-cm-cat.rose,.lr-cm-category-hero.rose{background:#f3e9e8}.lr-cm-cat.blue,.lr-cm-category-hero.blue{background:#e9edf0}.lr-cm-cat.ochre,.lr-cm-category-hero.ochre{background:#f0ece3}
.lr-cm-local-pill{font-size:9px;color:#70836e;background:#e8eee6;border-radius:99px;padding:5px 9px}
.lr-cm-feed-tabs{display:flex;gap:18px;border-bottom:1px solid #e7e6de;margin-bottom:4px}.lr-cm-feed-tabs button{border:0;background:none;padding:8px 2px 10px;color:#a0a196;font-size:12px;position:relative}.lr-cm-feed-tabs button.on{color:#526d54;font-weight:650}.lr-cm-feed-tabs button.on:after{content:"";position:absolute;bottom:-1px;left:0;right:0;height:2px;background:#829780;border-radius:3px}
.lr-cm-post-list{display:grid}.lr-cm-post{padding:17px 0 13px;border-bottom:1px solid #e8e7df}.lr-cm-post-meta{display:flex;align-items:center;gap:9px;margin-bottom:11px}.lr-cm-avatar{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#e5e9df;color:#71836d;font:14px Georgia,serif;flex:none}.lr-cm-author{font-size:11px;color:#555c52;flex:1}.lr-cm-author small{display:block;font-size:9px;color:#a2a398;margin-top:3px}.lr-cm-tag{border:0;background:#edf0e9;color:#75836d;padding:5px 8px;border-radius:99px;font-size:9px}
.lr-cm-post-open{display:block;width:100%;text-align:left;padding:0;border:0;background:none;color:inherit}.lr-cm-post-open h3{font-size:16px;font-weight:600;line-height:1.55;margin:0 0 6px;color:#343a33}.lr-cm-post-open p{font-size:12px;line-height:1.85;color:#73776e;margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.lr-cm-images{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:12px}.lr-cm-images.single{grid-template-columns:minmax(0,75%)}.lr-cm-image{padding:0;border:0;background:#e9e9e2;border-radius:9px;overflow:hidden;aspect-ratio:1/1}.lr-cm-image img{width:100%;height:100%;object-fit:cover;display:block}.lr-cm-images.single .lr-cm-image{aspect-ratio:4/3}
.lr-cm-post-actions{display:flex;align-items:center;gap:20px;margin-top:12px}.lr-cm-post-actions button{border:0;background:none;padding:2px 0;color:#92968b;font-size:10px}.lr-cm-post-actions button.active{color:#789478}
.lr-cm-empty{padding:35px 12px;text-align:center;color:#96998f}.lr-cm-empty>span{display:block;font:28px Georgia,serif;color:#9aaa94;margin-bottom:9px}.lr-cm-empty b{font-size:13px;color:#697065}.lr-cm-empty p{font-size:11px;line-height:1.7}.lr-cm-primary{border:0;background:#728a72;color:#fff;border-radius:10px;padding:10px 17px;font-size:11px}.lr-cm-secondary{border:1px solid #dfe2d8;background:#fff;color:#777e72;border-radius:10px;padding:10px 17px;font-size:11px}
.lr-cm-local-note{text-align:center;font-size:9px;color:#b0b1a7;padding:5px 0 15px}
.lr-cm-ai-panel{display:grid;grid-template-columns:1fr auto;gap:7px 10px;align-items:center;padding:13px;margin:12px 0 15px;background:#edf1e9;border:1px solid #e0e7dc;border-radius:14px}.lr-cm-ai-panel b{display:block;font-size:12px;color:#53634f}.lr-cm-ai-panel small{display:block;font-size:9px;color:#8b9585;margin-top:4px}.lr-cm-ai-panel .lr-cm-primary{font-size:10px;padding:9px 11px;white-space:nowrap}.lr-cm-ai-status{grid-column:1/-1;font-size:9px;color:#899486}.lr-cm-profile-cover{min-height:190px;margin:17px 0 0;border-radius:17px;background-size:cover;background-position:center;display:flex;align-items:end;padding:18px;gap:13px;color:#fff}.lr-cm-profile-avatar{width:68px;height:68px;flex:none;border-radius:50%;border:3px solid rgba(255,255,255,.9);background:#e7ece2;color:#687b65;display:grid;place-items:center;font:27px Georgia,serif;overflow:hidden}.lr-cm-profile-avatar img{width:100%;height:100%;object-fit:cover}.lr-cm-profile-cover-name{min-width:0}.lr-cm-profile-cover-name h1{font:400 25px Georgia,'Noto Serif SC',serif;margin:5px 0}.lr-cm-profile-cover-name p{font-size:11px;margin:0;line-height:1.5;color:rgba(255,255,255,.9)}.lr-cm-profile-cover-name .lr-cm-eyebrow{color:rgba(255,255,255,.75)}.lr-cm-profile-stats{display:grid;grid-template-columns:repeat(4,1fr);padding:15px 0;border-bottom:1px solid #e7e6df}.lr-cm-profile-stats div{text-align:center;border-right:1px solid #e7e6df}.lr-cm-profile-stats div:last-child{border:0}.lr-cm-profile-stats b{display:block;font:20px Georgia,serif;color:#586b55}.lr-cm-profile-stats small{font-size:9px;color:#96998f}.lr-cm-profile-edit{padding:18px 0 20px;border-bottom:1px solid #e7e6df}.lr-cm-profile-edit label{display:block;font-size:10px;color:#82877c;margin:12px 0 6px}.lr-cm-profile-edit input,.lr-cm-profile-edit textarea{width:100%;border:1px solid #e2e4dc;border-radius:10px;background:#fff;padding:11px;color:#444b42;font-size:12px;outline:none}.lr-cm-profile-edit textarea{resize:vertical;line-height:1.7}.lr-cm-profile-upload-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.lr-cm-profile-upload-row input{font-size:9px;padding:8px}.lr-cm-profile-edit>.lr-cm-primary{margin-top:13px}.lr-cm-world-setting>p{font-size:11px;color:#8b8e84;line-height:1.7}.lr-cm-world-setting textarea{min-height:130px}.lr-cm-world-hint{display:block;color:#a1a398;font-size:9px;line-height:1.6;margin-top:10px}.lr-cm-ai-comment{border:1px solid #dfe5da;background:#edf1e9;color:#657b62;border-radius:99px;padding:7px 10px;font-size:9px;white-space:nowrap}

.lr-cm-bottom{position:absolute;left:0;right:0;bottom:0;padding:9px 12px calc(9px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(5,1fr);background:rgba(250,249,246,.96);border-top:1px solid #e7e6df;backdrop-filter:blur(15px);z-index:4}
.lr-cm-bottom button{border:0;background:none;color:#a0a397;display:flex;flex-direction:column;align-items:center;gap:3px;padding:2px;font-size:9px}.lr-cm-bottom button i{font-style:normal;font-size:20px;line-height:1.1}.lr-cm-bottom button.on{color:#637c62}.lr-cm-bottom .lr-cm-create-nav i{width:29px;height:25px;display:grid;place-items:center;border-radius:8px;background:#718a72;color:#fff;font-size:20px}
.lr-cm-page-intro{padding:34px 2px 22px}.lr-cm-groups-list{padding-bottom:25px}.lr-cm-group-row{display:flex;align-items:center;gap:13px;padding:15px 0;border-bottom:1px solid #e7e6df}.lr-cm-group-art{width:57px;height:57px;border-radius:14px;display:grid;place-items:center;font:26px Georgia,serif;color:#697d69;flex:none}.lr-cm-group-info{flex:1;min-width:0}.lr-cm-group-info small{font-size:8px;letter-spacing:1.5px;color:#9b9e93;display:block}.lr-cm-group-info b{font-size:14px;display:block;margin-top:4px;font-weight:600}.lr-cm-group-info p{font-size:10px;color:#8b8e84;margin:4px 0 0;line-height:1.5}.lr-cm-group-row>button{border:0;background:none;color:#778c74;font-size:10px;white-space:nowrap}
.lr-cm-category-hero{margin:22px 0 24px;border-radius:18px;padding:22px 20px;color:#4b5549}.lr-cm-category-hero>span{float:right;font:42px Georgia,serif;opacity:.6}.lr-cm-category-hero h1{font:400 28px Georgia,"Noto Serif SC",serif;margin:9px 0}.lr-cm-category-hero p{font-size:12px;color:#7e8579;line-height:1.7;margin:0 0 15px}.lr-cm-category-actions{display:flex;gap:8px;flex-wrap:wrap}.lr-cm-category-hero button{border:1px solid rgba(103,126,100,.3);border-radius:99px;background:rgba(255,255,255,.55);color:#647c62;padding:8px 12px;font-size:10px}
.lr-cm-back{border:0;background:none;color:#87917f;padding:16px 0 8px;font-size:12px}.lr-cm-detail{padding:10px 0 18px;border-bottom:1px solid #e6e5de}.lr-cm-detail h1{font:400 25px/1.45 Georgia,"Noto Serif SC",serif;margin:15px 0;color:#343a33}.lr-cm-detail-body{font-size:14px;line-height:2;color:#555d52;white-space:normal;overflow-wrap:anywhere}
.lr-cm-comments{padding:22px 0}.lr-cm-comment-node{margin-left:0}.lr-cm-comment-node .lr-cm-comment-node{margin-left:22px;padding-left:0;border-left:0}.lr-cm-comment{display:flex;gap:10px;padding:13px 0;border-bottom:1px solid #e8e7e0}.lr-cm-comment>div{flex:1}.lr-cm-comment b{font-size:11px;color:#596253}.lr-cm-comment small{display:block;font-size:9px;color:#a4a69b;margin-top:3px}.lr-cm-reply{border:0;background:transparent;color:#71866f;padding:5px 0;font-size:10px}.lr-cm-reply-hint{flex-basis:100%;font-size:10px;color:#71866f}.lr-cm-participant-list{display:grid;gap:8px;margin:12px 0}.lr-cm-participant{display:flex!important;align-items:center;gap:10px;padding:10px;border:1px solid #e3e6dd;border-radius:10px;background:#fff}.lr-cm-participant input{width:18px!important;height:18px!important;flex:none}.lr-cm-participant span{display:grid;gap:3px}.lr-cm-participant b{font-size:11px;color:#586253}.lr-cm-participant small{font-size:9px;color:#999}.lr-cm-generate-category{border:1px solid #d8e0d4!important;border-radius:99px!important;background:#edf1e9!important;color:#657b62!important;padding:8px 12px!important;font-size:10px!important}.lr-cm-comment p{font-size:12px;color:#73796f;line-height:1.7;margin:7px 0 0;white-space:pre-wrap}.lr-cm-no-comment{font-size:11px;color:#a1a397;padding:18px 0}.lr-cm-comment-form{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;position:sticky;bottom:0;padding:9px 0;background:#f7f6f2}.lr-cm-comment-form input{min-width:0;flex:1;border:1px solid #e1e3d9;border-radius:10px;padding:11px 12px;background:#fff;font-size:12px;outline:none}.lr-cm-comment-form button{border:0;border-radius:10px;background:#728a72;color:white;padding:0 15px;font-size:11px}
.lr-cm-compose{padding:27px 0}.lr-cm-compose h1{margin-bottom:25px}.lr-cm-compose label{display:block;font-size:11px;color:#687264;margin:18px 0 7px}.lr-cm-compose input,.lr-cm-compose textarea,.lr-cm-compose select{display:block;width:100%;border:1px solid #e1e3da;background:#fff;border-radius:11px;padding:12px;color:#454c43;font-size:13px;outline:none}.lr-cm-compose textarea{resize:vertical;line-height:1.8}.lr-cm-upload-area{display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding:13px;background:#eeefe9;border-radius:12px}.lr-cm-upload-area b,.lr-cm-upload-area small{display:block}.lr-cm-upload-area b{font-size:11px;color:#596452}.lr-cm-upload-area small{font-size:9px;color:#999d91;margin-top:4px}.lr-cm-upload-area button{border:1px solid #d7dfd3;background:#fff;border-radius:9px;padding:8px 11px;color:#71866e;font-size:10px}
.lr-cm-preview{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.lr-cm-preview>div{width:74px;height:74px;position:relative}.lr-cm-preview img{width:100%;height:100%;object-fit:cover;border-radius:9px}.lr-cm-preview button{position:absolute;right:-5px;top:-5px;width:22px;height:22px;border:0;border-radius:50%;background:#41473f;color:white}
.lr-cm-compose-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:24px}.lr-cm-privacy{text-align:center;font-size:9px;color:#a4a69b;margin:20px 0}
.lr-cm-profile-hero{display:flex;align-items:center;gap:14px;padding:32px 0 20px}.lr-cm-profile-avatar{width:58px;height:58px;border-radius:50%;background:#e4ebdf;display:grid;place-items:center;color:#6f866b;font:24px Georgia,serif}.lr-cm-profile-hero>div:nth-child(2){flex:1}.lr-cm-profile-hero h1{font:400 23px Georgia,serif;margin:5px 0}.lr-cm-profile-hero p{font-size:10px;color:#909489;margin:0}.lr-cm-profile-hero>button{border:1px solid #e0e2d9;background:#fff;border-radius:9px;padding:7px 10px;color:#7c8575;font-size:10px}
.lr-cm-profile-stats{display:grid;grid-template-columns:repeat(3,1fr);padding:15px 0;border-top:1px solid #e7e6df;border-bottom:1px solid #e7e6df;margin-bottom:24px}.lr-cm-profile-stats div{text-align:center}.lr-cm-profile-stats b{display:block;font:21px Georgia,serif;color:#566b54}.lr-cm-profile-stats small{font-size:9px;color:#9b9e93}
.lr-cm-activity-item{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #e7e6df;background:none;padding:15px 0}.lr-cm-activity-item b{font-size:11px;color:#596452}.lr-cm-activity-item p{font-size:12px;color:#747a70;margin:7px 0}.lr-cm-activity-item small{font-size:9px;color:#9da194}
.lr-cm-lightbox{position:absolute;inset:0;background:rgba(20,22,19,.94);z-index:10;display:flex;align-items:center;justify-content:center;padding:24px}.lr-cm-lightbox img{max-width:100%;max-height:85%;object-fit:contain}.lr-cm-lightbox button{position:absolute;right:20px;top:calc(20px + env(safe-area-inset-top));width:38px;height:38px;border:1px solid #ffffff55;border-radius:50%;background:#ffffff22;color:white;font-size:23px}
.lr-cm-followers{padding:12px 0 4px;border-bottom:1px solid #e7e6df}.lr-cm-followers>b{display:block;font-size:10px;color:#697365;margin-bottom:8px}.lr-cm-followers span{display:flex;gap:6px;flex-wrap:wrap;font-size:9px;color:#a0a397}.lr-cm-followers i{font-style:normal;background:#edf0e9;border-radius:99px;padding:5px 8px;color:#71806d}.lr-cm-profile-cover .lr-cm-profile-avatar{width:68px;height:68px;border:3px solid rgba(255,255,255,.9);overflow:hidden}.lr-cm-profile-cover .lr-cm-profile-avatar img{width:100%;height:100%;object-fit:cover}.lr-cm-profile-stats{grid-template-columns:repeat(4,1fr);margin:0 0 8px;border-top:0}.lr-cm-profile-stats div{border-right:1px solid #e7e6df}.lr-cm-profile-stats div:last-child{border:0}
@media(min-width:600px){#lrCommunityApp .lr-cm-shell{border-left:1px solid #e6e5dc;border-right:1px solid #e6e5dc}.lr-cm-scroll{padding-left:28px;padding-right:28px}.lr-cm-cats{grid-template-columns:repeat(3,1fr)}}
@media(max-width:370px){.lr-cm-welcome h1{font-size:30px}.lr-cm-cat{padding:10px 8px;gap:6px}.lr-cm-cat-copy small{letter-spacing:.5px}.lr-cm-cat-icon{width:29px;height:29px}}
`;
  async function migrateNumericAINames(){
    ensureAIUserStore();
    const rename=new Map(),used=new Set(profile.aiUsers.map(x=>String(x?.name||'')).filter(n=>!/[·•][A-Z0-9]{2,}$/i.test(n)));
    for(const user of profile.aiUsers){
      if(!user||!/[·•][A-Z0-9]{2,}$/i.test(String(user.name||'')))continue;
      const old=String(user.name);let next='';
      for(let i=0;i<300;i++){next=uniqueAIName();if(!used.has(next))break;}
      user.name=next;used.add(next);rename.set(old,next);
    }
    if(!rename.size)return;
    const idToName=new Map(profile.aiUsers.map(u=>[String(u.id),String(u.name)]));
    for(const post of posts){
      const oldAuthor=post.author;post.author=idToName.get(String(post.authorId||''))||rename.get(oldAuthor)||oldAuthor;
      if(Array.isArray(post.comments))post.comments.forEach(c=>{c.author=idToName.get(String(c.authorId||''))||rename.get(c.author)||c.author;});
      const oldLiked=Array.isArray(post.likedBy)?post.likedBy:[];
      post.likedBy=oldLiked.map((n,i)=>idToName.get(String(post.likedByIds?.[i]||''))||rename.get(n)||n);
      if(Array.isArray(post.aiLikedByNames))post.aiLikedByNames=post.aiLikedByNames.map((n,i)=>idToName.get(String(post.aiLikedByIds?.[i]||''))||rename.get(n)||n);
      await putPost(post);
    }
    profile.aiFollowers=(profile.aiFollowers||[]).map(n=>rename.get(n)||n);
    profile.communityNotifications=(profile.communityNotifications||[]).map(n=>({...n,actorName:idToName.get(String(n.actorId||''))||rename.get(n.actorName)||n.actorName}));
    await persistCommunityProfile();
  }
  let initPromise = null;
  async function init() {
    if (initialized) return true;
    if (initPromise) return initPromise;
    getProfile(); ensureRoot(); installStyle();
    initPromise = (async () => {
      try {
        await openDatabase();
        await loadProfileImages();
        await refreshPosts();
        await migrateLegacy();
        await migrateNumericAINames();
      } catch(e) {
        console.error('[Community] IndexedDB unavailable',e);
        toast('社区本地数据库暂时无法打开，请检查浏览器存储权限。');
      } finally {
        initialized = true;
        const root = $('lrCommunityApp');
        if (root && !root.hidden) {
          try { if (db) await refreshPosts(); } catch(e) { console.warn('[Community] post refresh skipped', e); }
          render();
        }
      }
      return true;
    })();
    return initPromise;
  }
  document.addEventListener('click', e => {
    const target = e.target instanceof Element ? e.target : e.target?.parentElement;
    const launch=target?.closest('[data-launch-module="forum"],[data-open-module="forum"]');
    if(!launch)return;
    e.preventDefault();e.stopImmediatePropagation();
    // Open the community shell immediately. Database warm-up continues in the
    // background so a slow/blocked IndexedDB in Edge cannot fall through to the
    // legacy forum screen or make the launcher appear unresponsive.
    ensureRoot(); installStyle(); open();
    if(!initialized) init().catch(err=>console.error('[Community] init failed',err));
  }, true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('lrCommunityApp')?.hidden)close();});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();