/* LOVE RECORD · USER SCENE MUSIC
 * Local-only MP3 library for scene background music. No cloud upload or bundled fallback.
 */
(()=>{'use strict';
 if(window.LRUserMusic?.ready)return;
 const DB='lr-user-scene-music-v1',TRACKS='tracks',PREFS='prefs';
 const SCENES=[
  {id:'wedding',name:'永恒誓约',desc:'婚礼剧情与交换戒指'},
  {id:'date',name:'与你',desc:'约会剧情场景'},
  {id:'space',name:'SPACE',desc:'城市生活'},
  {id:'ddz',name:'斗地主',desc:'斗地主牌局'},
  {id:'heart',name:'心计牌',desc:'心计牌牌局'}
 ];
 let db=null,tracks=[],settings={},audio=null,activeScene='',objectUrl='',initialized=false;
 const $=(s,r=document)=>r.querySelector(s);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fire=()=>window.dispatchEvent(new CustomEvent('lr-user-music-state',{detail:{scene:activeScene,playing:!!audio&&!audio.paused}}));
 const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||new Error('本地音乐数据库读取失败'))});
 const ready=new Promise((resolve,reject)=>{
  if(!('indexedDB'in window)){reject(new Error('当前浏览器不支持本地音乐储存'));return}
  const r=indexedDB.open(DB,1);
  r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains(TRACKS))d.createObjectStore(TRACKS,{keyPath:'id'});if(!d.objectStoreNames.contains(PREFS))d.createObjectStore(PREFS,{keyPath:'scene'})};
  r.onsuccess=async()=>{db=r.result;try{tracks=await req(db.transaction(TRACKS).objectStore(TRACKS).getAll());settings={};for(const p of await req(db.transaction(PREFS).objectStore(PREFS).getAll()))settings[p.scene]=p;initialized=true;renderPanel();resolve(true)}catch(e){reject(e)}};
  r.onerror=()=>reject(r.error||new Error('无法开启本地音乐数据库'));
 });
 function transact(store,mode,operation){return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),out=operation(tx.objectStore(store));tx.oncomplete=()=>resolve(out);tx.onerror=()=>reject(tx.error||new Error('本地音乐储存失败'));tx.onabort=()=>reject(tx.error||new Error('本地音乐储存已取消'))})}
 function pref(scene){return settings[scene]||{scene,trackId:'',volume:.55}}
 function selectedTrack(scene){const id=pref(scene).trackId;return tracks.find(t=>t.id===id)||null}
 function getScene(scene){return SCENES.find(x=>x.id===scene)||null}
 function notify(message){const musicToast=$('#musicToast');if(musicToast){musicToast.textContent=message;musicToast.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>musicToast.classList.remove('show'),2600)}else{const mgToast=$('#mgToast');if(mgToast){mgToast.textContent=message;mgToast.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>mgToast.classList.remove('show'),2600)}}}
 function releaseUrl(){if(objectUrl){try{URL.revokeObjectURL(objectUrl)}catch(_){}objectUrl=''}}
 function ensureAudio(){if(!audio){audio=new Audio();audio.preload='auto';audio.loop=true;audio.playsInline=true;audio.addEventListener('play',fire);audio.addEventListener('pause',fire);audio.addEventListener('ended',fire);audio.addEventListener('error',()=>{notify('这首 MP3 无法解码或播放，请换一首文件。');fire()})}return audio}
 function stop(scene){if(scene&&activeScene!==scene)return;const el=ensureAudio();el.pause();try{el.currentTime=0}catch(_){}releaseUrl();activeScene='';fire()}
 function isPlaying(scene){return !!audio&&!audio.paused&&(!scene||activeScene===scene)}
 function hasMusic(scene){return !!selectedTrack(scene)}
 function trackTitle(scene){return selectedTrack(scene)?.title||''}
 function getVolume(scene){return Number(pref(scene).volume??.55)}
 function setVolume(scene,value){if(!getScene(scene))return;const p={...pref(scene),volume:Math.max(0,Math.min(1,Number(value)||0))};settings[scene]=p;if(db)transact(PREFS,'readwrite',s=>s.put(p)).catch(e=>console.warn('[LR user music] save volume failed',e));if(activeScene===scene&&audio)audio.volume=p.volume}
 function assign(scene,trackId){if(!getScene(scene))return Promise.reject(new Error('未知音乐场景'));const p={...pref(scene),trackId:String(trackId||'')};settings[scene]=p;return transact(PREFS,'readwrite',s=>s.put(p)).then(()=>{if(activeScene===scene)stop(scene);renderPanel();fire();return p})}
 function play(scene){
  if(!getScene(scene))return Promise.resolve(false);
  if(!initialized){ready.then(()=>play(scene)).catch(()=>{});return Promise.resolve(false)}
  const track=selectedTrack(scene);if(!track?.blob){stop();fire();return Promise.resolve(false)}
  const el=ensureAudio();if(activeScene!==scene||!objectUrl){el.pause();releaseUrl();objectUrl=URL.createObjectURL(track.blob);el.src=objectUrl;activeScene=scene;el.loop=true}
  el.volume=getVolume(scene);const result=el.play();fire();
  return result&&typeof result.then==='function'?result.then(()=>{fire();return true}).catch(error=>{console.warn('[LR user music] playback blocked',error);fire();return false}):Promise.resolve(true);
 }
 function toggle(scene){if(isPlaying(scene)){stop(scene);return Promise.resolve(false)}return play(scene)}
 async function addFiles(fileList){await ready;const files=[...fileList||[]];if(!files.length)return 0;let added=0;for(const file of files){const name=String(file.name||'');const mime=String(file.type||'').toLowerCase();if(!/\.mp3$/i.test(name)||!(mime===''||mime==='audio/mpeg'||mime==='audio/mp3'||mime==='audio/x-mpeg'||mime==='audio/x-mpeg-3'||mime==='application/octet-stream')){notify('只支持 MP3 文件：'+(name||'未命名文件'));continue}const id='scene-mp3-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);const row={id,title:name.replace(/\.mp3$/i,''),fileName:name,mime:'audio/mpeg',size:Number(file.size)||0,added:Date.now(),blob:file};await transact(TRACKS,'readwrite',s=>s.put(row));tracks.unshift(row);added++}renderPanel();notify(added?'已保存 '+added+' 首 MP3 到本机音乐库 ♡':'没有可添加的 MP3 文件');return added}
 async function removeTrack(id){await ready;const row=tracks.find(t=>t.id===id);if(!row)return false;const linked=SCENES.filter(s=>pref(s.id).trackId===id);for(const s of linked)await assign(s.id,'');await transact(TRACKS,'readwrite',s=>s.delete(id));tracks=tracks.filter(t=>t.id!==id);if(activeScene&&linked.some(s=>s.id===activeScene))stop(activeScene);renderPanel();return true}
 function renderPanel(){
  const page=$('#music');const library=page?.querySelector('.music-library');if(!library)return;
  let panel=$('#lrUserSceneMusicPanel');if(!panel){panel=document.createElement('section');panel.id='lrUserSceneMusicPanel';panel.className='lr-user-music-panel';library.insertAdjacentElement('afterend',panel)}
  const sceneCards=SCENES.map(s=>{const p=pref(s.id),options=tracks.map(t=>`<option value="${esc(t.id)}" ${p.trackId===t.id?'selected':''}>${esc(t.title)}</option>`).join('');return `<article class="lrum-scene"><div class="lrum-scene-heading"><div><b>${esc(s.name)}</b><small>${esc(s.desc)}</small></div><button type="button" data-lrum-preview="${s.id}" ${p.trackId?'':'disabled'}>${isPlaying(s.id)?'暂停试听':'试听'}</button></div><select data-lrum-assign="${s.id}" aria-label="${esc(s.name)} 背景音乐"><option value="">不播放 · 默认静音</option>${options}</select><label class="lrum-volume"><span>音量</span><input type="range" min="0" max="100" step="1" value="${Math.round(getVolume(s.id)*100)}" data-lrum-volume="${s.id}"><output>${Math.round(getVolume(s.id)*100)}%</output></label></article>`}).join('');
  const list=tracks.length?tracks.map(t=>`<div class="lrum-track"><span class="lrum-track-icon">♫</span><span class="lrum-track-name"><b>${esc(t.title)}</b><small>${esc(t.fileName)} · ${(t.size/1024/1024).toFixed(1)} MB</small></span><button type="button" data-lrum-delete="${esc(t.id)}" aria-label="删除 ${esc(t.title)}">删除</button></div>`).join(''):'<p class="lrum-empty">还没有上传 MP3。添加后即可分配给五个场景。</p>';
  panel.innerHTML=`<div class="lrum-head"><div><span>LOCAL AUDIO · MP3 ONLY</span><h2>场景专属音乐</h2><p>音乐只储存在当前浏览器，不会上传云端。没有指定歌曲时，对应场景保持静音。</p></div><div class="lrum-note">本机储存</div></div><button class="lrum-upload" type="button" data-lrum-add><b>＋</b><span><strong>上传 MP3 音乐</strong><small>支持单首或多首 .mp3 文件</small></span></button><input type="file" accept=".mp3,audio/mpeg" multiple hidden data-lrum-file><div class="lrum-track-list">${list}</div><div class="lrum-assignment-title"><b>场景音乐分配</b><small>每个场景可以使用不同歌曲，也可以共用同一首。</small></div><div class="lrum-scenes">${sceneCards}</div><div class="lrum-footnote">提示：清除浏览器网站数据、切换设备或使用无痕模式，可能导致本地音乐被删除。请保留原始 MP3 文件。</div>`;
 }
 function onClick(e){const b=e.target.closest?.('#lrUserSceneMusicPanel [data-lrum-add],#lrUserSceneMusicPanel [data-lrum-preview],#lrUserSceneMusicPanel [data-lrum-delete],#lr-space-user-music [data-lrum-space-toggle]');if(!b)return;if(b.hasAttribute('data-lrum-add')){$('#lrUserSceneMusicPanel [data-lrum-file]')?.click();return}const preview=b.dataset.lrumPreview;if(preview){if(isPlaying(preview))stop(preview);else if(!hasMusic(preview))notify('请先为这个场景上传并分配 MP3。');else play(preview);setTimeout(renderPanel,50);return}const delId=b.dataset.lrumDelete;if(delId){const row=tracks.find(t=>t.id===delId);if(row&&confirm(`确定删除「${row.title}」吗？已分配到场景的音乐也会同步清除。`))removeTrack(delId).catch(()=>notify('删除失败，请重试'));return}if(b.hasAttribute('data-lrum-space-toggle')){if(isPlaying('space'))stop('space');else if(hasMusic('space'))play('space');else notify('请先在音乐中心为 SPACE 分配 MP3。');setTimeout(updateSpaceButton,80)}}
 function onChange(e){const input=e.target.closest?.('#lrUserSceneMusicPanel [data-lrum-file]');if(input){addFiles(input.files).catch(err=>notify(err.message||'MP3 保存失败，请检查储存空间'));input.value='';return}const sel=e.target.closest?.('#lrUserSceneMusicPanel [data-lrum-assign]');if(sel){assign(sel.dataset.lrumAssign,sel.value).catch(()=>notify('音乐分配保存失败'));return}}
 function onInput(e){const el=e.target.closest?.('#lrUserSceneMusicPanel [data-lrum-volume]');if(el){setVolume(el.dataset.lrumVolume,Number(el.value)/100);const out=el.parentElement?.querySelector('output');if(out)out.textContent=el.value+'%'}}
 function updateSpaceButton(){const b=$('#lr-space-user-music [data-lrum-space-toggle]');if(!b)return;b.textContent=isPlaying('space')?'♫':'♪';b.classList.toggle('is-playing',isPlaying('space'));b.setAttribute('aria-label',isPlaying('space')?'关闭 SPACE 背景音乐':'开启 SPACE 背景音乐')}
 function mountSpaceButton(){const root=$('#space');if(!root)return;if(window.__LR_SPACE_ENTRY_MODE__!=='space'){stop('space');$('#lr-space-user-music')?.remove();return}let wrap=$('#lr-space-user-music');if(!wrap){wrap=document.createElement('div');wrap.id='lr-space-user-music';wrap.innerHTML='<button type="button" data-lrum-space-toggle aria-label="SPACE 背景音乐">♪</button>';root.appendChild(wrap)}updateSpaceButton();if(hasMusic('space'))play('space');else stop('space')}
 document.addEventListener('click',onClick);document.addEventListener('change',onChange);document.addEventListener('input',onInput);
 document.addEventListener('lr-space-v2-ready',()=>{mountSpaceButton();const root=$('#space');if(root&&!root.dataset.lrumObserve){root.dataset.lrumObserve='1';new MutationObserver(()=>{if(!root.classList.contains('active'))stop('space')}).observe(root,{attributes:true,attributeFilter:['class']})}});
 window.addEventListener('lr-user-music-state',()=>{updateSpaceButton();if($('#lrUserSceneMusicPanel')){const active=$('#lrUserSceneMusicPanel').contains(document.activeElement);if(!active)renderPanel()}});
 const style=document.createElement('style');style.textContent=`
 .lr-user-music-panel{margin:14px 0 20px;padding:17px;border:1px solid rgba(198,178,207,.38);border-radius:23px;background:rgba(255,255,255,.76);box-shadow:0 10px 28px rgba(91,68,105,.06);color:#57475f;backdrop-filter:blur(18px)}
 .lrum-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.lrum-head>div:first-child>span{font-size:8px;letter-spacing:1.8px;color:#ad91b7}.lrum-head h2{font:400 23px Georgia,serif;margin:6px 0;color:#594661}.lrum-head p,.lrum-footnote{font-size:10px;line-height:1.7;color:#9c8fa2;margin:0}.lrum-note{white-space:nowrap;border-radius:99px;padding:6px 9px;background:#f4edf6;color:#9579a1;font-size:9px}
 .lrum-upload{margin:13px 0;width:100%;display:flex;align-items:center;gap:11px;text-align:left;padding:12px;border:1px dashed #cbb8d5;border-radius:15px;background:rgba(245,238,248,.76);color:#715c7c}.lrum-upload>b{width:34px;height:34px;display:grid;place-items:center;border-radius:11px;background:#e8dced;font-size:21px}.lrum-upload strong,.lrum-upload small{display:block}.lrum-upload small{font-size:9px;color:#a091a7;margin-top:3px}
 .lrum-track-list{display:grid;gap:5px}.lrum-track{display:flex;align-items:center;gap:9px;padding:8px 4px;border-bottom:1px solid rgba(210,196,216,.5)}.lrum-track-icon{width:31px;height:31px;border-radius:10px;display:grid;place-items:center;background:#f1e8f4;color:#987ca4}.lrum-track-name{flex:1;min-width:0}.lrum-track-name b,.lrum-track-name small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lrum-track-name b{font-size:11px}.lrum-track-name small{font-size:9px;color:#9e91a3;margin-top:3px}.lrum-track>button{border:0;background:transparent;color:#a17eab;font-size:10px;padding:7px}
 .lrum-assignment-title{display:flex;flex-direction:column;gap:3px;margin:17px 0 9px}.lrum-assignment-title b{font-size:13px}.lrum-assignment-title small{font-size:9px;color:#9e91a3}.lrum-scenes{display:grid;gap:9px}.lrum-scene{padding:11px;border-radius:14px;background:rgba(246,241,248,.75);border:1px solid rgba(220,208,225,.75)}.lrum-scene-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.lrum-scene-heading b,.lrum-scene-heading small{display:block}.lrum-scene-heading b{font-size:11px}.lrum-scene-heading small{font-size:9px;color:#9c8fa2;margin-top:2px}.lrum-scene-heading button{border:1px solid #d9c9df;border-radius:99px;background:#fff;color:#8d7098;padding:5px 11px;font-size:9px}.lrum-scene-heading button:disabled{opacity:.4}.lrum-scene select{width:100%;margin-top:8px;border:1px solid #e1d6e5;border-radius:10px;background:#fff;padding:9px;color:#66566d;font-size:10px}.lrum-volume{display:flex;align-items:center;gap:9px;margin-top:7px;color:#9c8fa2;font-size:9px}.lrum-volume input{flex:1;min-width:0;accent-color:#a789b7}.lrum-volume output{width:31px;text-align:right}.lrum-empty{text-align:center;color:#a092a7;font-size:10px;padding:13px}.lrum-footnote{margin-top:11px}
 #lr-space-user-music{position:fixed;z-index:90;right:14px;bottom:calc(82px + env(safe-area-inset-bottom));pointer-events:none}#lr-space-user-music button{pointer-events:auto;width:42px;height:42px;border:1px solid rgba(255,255,255,.8);border-radius:50%;background:rgba(255,255,255,.84);color:#9a7fa7;box-shadow:0 5px 18px rgba(70,50,80,.18);font-size:19px}#lr-space-user-music button.is-playing{background:#a98bb8;color:#fff}
 .dark-mode .lr-user-music-panel{background:rgba(38,31,43,.94);border-color:rgba(255,255,255,.12);color:#eee5f2}.dark-mode .lrum-head h2,.dark-mode .lrum-scene-heading b,.dark-mode .lrum-assignment-title b{color:#f1e9f4}.dark-mode .lrum-scene{background:rgba(55,44,62,.78);border-color:rgba(255,255,255,.1)}.dark-mode .lrum-scene select{background:#302838;color:#eee5f2;border-color:#51445a}
 `;document.head.append(style);
 window.LRUserMusic={ready,scenes:SCENES,list:()=>tracks.slice(),getAssignment:scene=>pref(scene).trackId||'',getTrack:scene=>selectedTrack(scene),getTrackTitle:trackTitle,hasMusic,isPlaying,getVolume,setVolume,assign,addFiles,removeTrack,play,stop,toggle,stopAll:()=>stop(),
  exportBackup:async()=>{await ready;const rows=tracks.map(t=>({id:t.id,title:t.title,fileName:t.fileName,mime:t.mime,blob:t.blob}));return {version:1,tracks:rows,assignments:SCENES.map(s=>pref(s.id))}}
 };
 ready.catch(error=>{console.error('[LR user music] initialization failed',error);notify('本地音乐库无法初始化，请检查浏览器储存设置')});
 window.addEventListener('pagehide',()=>stop());
})();
