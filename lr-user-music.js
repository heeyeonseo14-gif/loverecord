/* LOVE RECORD · USER SCENE MUSIC
 * Scene-local MP3 controls. Upload happens inside each scene's own settings.
 * Audio blobs and assignments stay in this browser's IndexedDB; no cloud upload.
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
 $('#lrUserSceneMusicPanel')?.remove(); // Remove the old global scene-assignment panel from prior cached builds.
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fire=()=>window.dispatchEvent(new CustomEvent('lr-user-music-state',{detail:{scene:activeScene,playing:!!audio&&!audio.paused}}));
 const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||new Error('本地音乐数据库读取失败'))});
 const ready=new Promise((resolve,reject)=>{
  if(!('indexedDB'in window)){reject(new Error('当前浏览器不支持本地音乐储存'));return}
  const r=indexedDB.open(DB,1);
  r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains(TRACKS))d.createObjectStore(TRACKS,{keyPath:'id'});if(!d.objectStoreNames.contains(PREFS))d.createObjectStore(PREFS,{keyPath:'scene'})};
  r.onsuccess=async()=>{db=r.result;try{tracks=await req(db.transaction(TRACKS).objectStore(TRACKS).getAll());settings={};for(const p of await req(db.transaction(PREFS).objectStore(PREFS).getAll()))settings[p.scene]=p;initialized=true;refreshAllControls();resolve(true)}catch(e){reject(e)}};
  r.onerror=()=>reject(r.error||new Error('无法开启本地音乐数据库'));
 });
 function transact(store,mode,operation){return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),out=operation(tx.objectStore(store));tx.oncomplete=()=>resolve(out);tx.onerror=()=>reject(tx.error||new Error('本地音乐储存失败'));tx.onabort=()=>reject(tx.error||new Error('本地音乐储存已取消'))})}
 function pref(scene){return settings[scene]||{scene,trackId:'',volume:.55}}
 function selectedTrack(scene){const id=pref(scene).trackId;return tracks.find(t=>t.id===id)||null}
 function getScene(scene){return SCENES.find(x=>x.id===scene)||null}
 function notify(message){const target=$('#musicToast')||$('#mgToast');if(target){target.textContent=message;target.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>target.classList.remove('show'),2600)}else if(typeof window.toast==='function')window.toast(message);else console.info('[LR user music]',message)}
 function setControlStatus(scene,message,kind='info'){
  document.querySelectorAll(`[data-lrum-control=\"${CSS.escape(scene)}\"] [data-lrum-status]`).forEach(el=>{
   el.textContent=message||'';el.dataset.kind=message?kind:'';el.hidden=!message;
  });
 }
 function releaseUrl(){if(objectUrl){try{URL.revokeObjectURL(objectUrl)}catch(_){}objectUrl=''}}
 function ensureAudio(){if(!audio){audio=new Audio();audio.preload='auto';audio.loop=true;audio.playsInline=true;audio.addEventListener('play',fire);audio.addEventListener('pause',fire);audio.addEventListener('ended',fire);audio.addEventListener('error',()=>{notify('这首 MP3 无法解码或播放，请换一首文件。');fire()})}return audio}
 function stop(scene){if(scene&&activeScene!==scene)return;const el=ensureAudio();el.pause();try{el.currentTime=0}catch(_){}el.removeAttribute('src');try{el.load()}catch(_){}releaseUrl();activeScene='';fire()}
 function isPlaying(scene){return !!audio&&!audio.paused&&(!scene||activeScene===scene)}
 function hasMusic(scene){return !!selectedTrack(scene)}
 function trackTitle(scene){return selectedTrack(scene)?.title||''}
 function getVolume(scene){return Number(pref(scene).volume??.55)}
 function setVolume(scene,value){if(!getScene(scene))return;const p={...pref(scene),volume:Math.max(0,Math.min(1,Number(value)||0))};settings[scene]=p;if(db)transact(PREFS,'readwrite',s=>s.put(p)).catch(e=>console.warn('[LR user music] save volume failed',e));if(activeScene===scene&&audio)audio.volume=p.volume;refreshControls(scene)}
 async function assign(scene,trackId){if(!getScene(scene))throw new Error('未知音乐场景');const p={...pref(scene),trackId:String(trackId||'')};settings[scene]=p;await transact(PREFS,'readwrite',s=>s.put(p));if(activeScene===scene)stop(scene);refreshControls(scene);fire();return p}
 async function play(scene){
  if(!getScene(scene))return false;
  if(!initialized){await ready;}
  const track=selectedTrack(scene);if(!track?.blob){stop();fire();return false}
  const el=ensureAudio();if(activeScene!==scene||!objectUrl){el.pause();releaseUrl();objectUrl=URL.createObjectURL(track.blob);el.src=objectUrl;activeScene=scene;el.loop=true}
  el.volume=getVolume(scene);try{await el.play();fire();return true}catch(error){console.warn('[LR user music] playback blocked',error);fire();return false}
 }
 async function toggle(scene){if(isPlaying(scene)){stop(scene);return false}return play(scene)}
 async function addFiles(fileList,scene){
  // Snapshot FileList synchronously. On mobile, clearing input.value clears input.files;
  // awaiting IndexedDB readiness before copying it causes a silent empty upload.
  const files=Array.from(fileList||[]);
  if(!files.length)return 0;
  await ready;
  if(!getScene(scene))throw new Error('无法识别当前音乐场景');
  const file=files[0],name=String(file.name||'').trim();
  if(!/\.mp3$/i.test(name))throw new Error('只支持 MP3 文件，请选择扩展名为 .mp3 的音乐。');
  if(!Number(file.size))throw new Error('这个文件是空的，请重新选择 MP3。');
  const previous=pref(scene).trackId;
  const id='scene-mp3-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
  const row={id,title:name.replace(/\.mp3$/i,''),fileName:name,mime:'audio/mpeg',size:Number(file.size)||0,added:Date.now(),blob:file};
  await transact(TRACKS,'readwrite',s=>s.put(row));tracks.unshift(row);await assign(scene,id);
  if(previous&&previous!==id&&!SCENES.some(s=>s.id!==scene&&pref(s.id).trackId===previous)){await transact(TRACKS,'readwrite',s=>s.delete(previous));tracks=tracks.filter(t=>t.id!==previous)}
  refreshControls(scene);notify('已为「'+getScene(scene).name+'」保存并设置专属 MP3 ♡');return 1;
 }
 async function removeTrack(id){await ready;const row=tracks.find(t=>t.id===id);if(!row)return false;const linked=SCENES.filter(s=>pref(s.id).trackId===id);for(const s of linked)await assign(s.id,'');await transact(TRACKS,'readwrite',s=>s.delete(id));tracks=tracks.filter(t=>t.id!==id);if(activeScene&&linked.some(s=>s.id===activeScene))stop(activeScene);refreshAllControls();return true}
 async function clearScene(scene){const id=pref(scene).trackId;if(!id){refreshControls(scene);return}await removeTrack(id);notify('已移除该场景音乐，当前保持静音。')}
 function renderControl(scene,variant='default'){
  const meta=getScene(scene);if(!meta)return '';
  const track=selectedTrack(scene),volume=Math.round(getVolume(scene)*100),playing=isPlaying(scene);
  return `<section class="lrum-control lrum-${esc(variant)}" data-lrum-control="${esc(scene)}"><div class="lrum-control-head"><div><b>${esc(meta.name)}专属音乐</b><small data-lrum-current>当前曲目：${esc(track?.title||'未上传 · 默认静音')}</small></div><span class="lrum-local-tag">本机 MP3</span></div><div class="lrum-control-actions"><button type="button" class="lrum-upload-action" data-lrum-upload="${esc(scene)}">${track?'更换 MP3':'上传 MP3'}</button><input type="file" accept=".mp3,audio/mpeg" hidden data-lrum-file="${esc(scene)}"><button type="button" data-lrum-preview="${esc(scene)}" ${track?'':'disabled'}>${playing?'暂停音乐':'试听 / 开启音乐'}</button>${track?`<button type="button" class="lrum-clear-action" data-lrum-clear="${esc(scene)}">移除</button>`:''}</div><p class="lrum-control-status" data-lrum-status role="status" aria-live="polite" hidden></p><label class="lrum-control-volume"><span>音量</span><input type="range" min="0" max="100" step="1" value="${volume}" data-lrum-volume="${esc(scene)}"><output>${volume}%</output></label><p class="lrum-control-note">上传的 MP3 仅保存在当前浏览器；没有歌曲时，本场景默认静音。</p></section>`;
 }
 function refreshControls(scene){
  const roots=document.querySelectorAll(scene?`[data-lrum-control="${CSS.escape(scene)}"]`:'[data-lrum-control]');
  roots.forEach(root=>{const id=root.dataset.lrumControl,track=selectedTrack(id),playing=isPlaying(id),title=root.querySelector('[data-lrum-current]'),upload=root.querySelector('[data-lrum-upload]'),preview=root.querySelector('[data-lrum-preview]'),clear=root.querySelector('[data-lrum-clear]'),range=root.querySelector('[data-lrum-volume]'),output=root.querySelector('output');if(title)title.textContent='当前曲目：'+(track?.title||'未上传 · 默认静音');if(upload)upload.textContent=track?'更换 MP3':'上传 MP3';if(preview){preview.disabled=!track;preview.textContent=playing?'暂停音乐':'试听 / 开启音乐'}if(clear&&!track)clear.remove();if(track&&!clear){const wrap=root.querySelector('.lrum-control-actions');if(wrap){const b=document.createElement('button');b.type='button';b.className='lrum-clear-action';b.dataset.lrumClear=id;b.textContent='移除';wrap.append(b)}}if(range)range.value=String(Math.round(getVolume(id)*100));if(output)output.textContent=Math.round(getVolume(id)*100)+'%'})
 }
 function refreshAllControls(){SCENES.forEach(s=>refreshControls(s))}
 function onClick(e){
  const b=e.target.closest?.('[data-lrum-upload],[data-lrum-preview],[data-lrum-clear],#lr-space-user-music [data-lrum-space-toggle]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
  if(b.hasAttribute('data-lrum-upload')){const root=b.closest('[data-lrum-control]');root?.querySelector(`[data-lrum-file="${CSS.escape(b.dataset.lrumUpload)}"]`)?.click();return}
  if(b.hasAttribute('data-lrum-preview')){const scene=b.dataset.lrumPreview;toggle(scene).then(ok=>{if(!ok&&!hasMusic(scene))notify('请先在「'+getScene(scene).name+'」页面上传 MP3；目前默认静音。');refreshControls(scene)});return}
  if(b.hasAttribute('data-lrum-clear')){const scene=b.dataset.lrumClear;if(confirm('确定移除「'+getScene(scene).name+'」当前的音乐吗？该 MP3 文件也会从本机音乐库删除。'))clearScene(scene).catch(err=>notify(err.message||'移除失败'));return}
  if(b.hasAttribute('data-lrum-space-toggle')){toggle('space').then(()=>updateSpaceButton());return}
 }
 function onChange(e){
  const input=e.target.closest?.('[data-lrum-file]');if(!input)return;
  const scene=input.dataset.lrumFile;
  // Copy immediately before any await or clearing the input element.
  const files=Array.from(input.files||[]);
  if(!files.length)return;
  const root=input.closest('[data-lrum-control]');
  const upload=root?.querySelector('[data-lrum-upload]');
  if(upload){upload.disabled=true;upload.textContent='正在保存…'}
  input.disabled=true;
  setControlStatus(scene,'正在把 MP3 保存到本机，请不要关闭页面…','loading');
  addFiles(files,scene).then(count=>{
   if(count){const title=selectedTrack(scene)?.title||files[0].name;setControlStatus(scene,'保存成功：'+title,'success');}
   else setControlStatus(scene,'没有检测到文件，请重新选择 MP3。','error');
  }).catch(err=>{
   const message=err?.message||'MP3 保存失败，请检查浏览器储存空间后重试。';
   setControlStatus(scene,message,'error');notify(message);
  }).finally(()=>{
   input.value='';input.disabled=false;
   if(upload){upload.disabled=false;upload.textContent=selectedTrack(scene)?'更换 MP3':'上传 MP3'}
   refreshControls(scene);
  });
 }
 function onInput(e){const el=e.target.closest?.('[data-lrum-volume]');if(!el)return;const value=Number(el.value)/100;setVolume(el.dataset.lrumVolume,value);const out=el.parentElement?.querySelector('output');if(out)out.textContent=el.value+'%'}
 function updateSpaceButton(){const b=$('#lr-space-user-music [data-lrum-space-toggle]');if(!b)return;b.textContent=isPlaying('space')?'♫':'♪';b.classList.toggle('is-playing',isPlaying('space'));b.setAttribute('aria-label',isPlaying('space')?'关闭 SPACE 背景音乐':'开启 SPACE 背景音乐')}
 function mountSpaceButton(){const root=$('#space');if(!root)return;if(window.__LR_SPACE_ENTRY_MODE__!=='space'){stop('space');$('#lr-space-user-music')?.remove();return}let wrap=$('#lr-space-user-music');if(!wrap){wrap=document.createElement('div');wrap.id='lr-space-user-music';wrap.innerHTML='<button type="button" data-lrum-space-toggle aria-label="SPACE 背景音乐">♪</button>';root.appendChild(wrap)}updateSpaceButton();if(hasMusic('space'))play('space');else stop('space')}
 function mountSpaceControl(){const dir=$('#lrSpaceV2Directory');if(!dir||window.__LR_SPACE_ENTRY_MODE__!=='space'){$('#lrSpaceMusicSettings')?.remove();return}let panel=$('#lrSpaceMusicSettings');if(!panel){panel=document.createElement('section');panel.id='lrSpaceMusicSettings';panel.className='lr-space-music-settings';const anchor=$('#lrSpaceStoryHub')||dir.querySelector('.lr-space-v2-head');if(anchor)anchor.insertAdjacentElement('afterend',panel);else dir.appendChild(panel)}panel.innerHTML=`<div class="lrum-space-caption"><span>SPACE · YOUR SOUNDTRACK</span><b>城市专属音乐</b></div>${renderControl('space')}`}
 document.addEventListener('click',onClick);document.addEventListener('change',onChange);document.addEventListener('input',onInput);
 document.addEventListener('lr-space-v2-ready',()=>{setTimeout(()=>{mountSpaceButton();mountSpaceControl();const root=$('#space');if(root&&!root.dataset.lrumObserve){root.dataset.lrumObserve='1';new MutationObserver(()=>{if(!root.classList.contains('active'))stop('space');else if(window.__LR_SPACE_ENTRY_MODE__==='space')mountSpaceControl()}).observe(root,{attributes:true,attributeFilter:['class']})}},40)});
 window.addEventListener('lr-user-music-state',()=>{refreshAllControls();updateSpaceButton()});
 const style=document.createElement('style');style.textContent=`
 .lrum-control{margin:10px 0 2px;padding:12px 13px;border:1px solid rgba(205,187,213,.68);border-radius:17px;background:rgba(248,243,250,.72);color:#62516a;box-sizing:border-box}.lrum-control-head{display:flex;align-items:flex-start;justify-content:space-between;gap:9px}.lrum-control-head b,.lrum-control-head small{display:block}.lrum-control-head b{font:500 13px Georgia,'Noto Serif SC',serif;color:#6a5673}.lrum-control-head small{margin-top:4px;font-size:10px;line-height:1.5;color:#9b8da2;overflow-wrap:anywhere}.lrum-local-tag{flex:none;padding:5px 8px;border-radius:99px;background:#f1e8f4;color:#9b80a6;font-size:9px}.lrum-control-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:10px}.lrum-control-actions button{min-height:33px;padding:6px 11px;border:1px solid #dfd2e4;border-radius:99px;background:rgba(255,255,255,.86);color:#856d91;font-size:10px}.lrum-control-actions button:disabled{opacity:.42}.lrum-control-actions .lrum-upload-action{background:#eee3f2;border-color:#d7c2df;color:#795e87}.lrum-control-actions .lrum-clear-action{margin-left:auto;color:#a38eaa}.lrum-control-volume{display:flex;align-items:center;gap:9px;margin-top:10px;color:#9b8da2;font-size:9px}.lrum-control-volume input{flex:1;min-width:0;accent-color:#a789b7}.lrum-control-volume output{width:34px;text-align:right}.lrum-control-status{margin:8px 0 0;padding:7px 9px;border-radius:9px;background:rgba(242,235,246,.8);color:#806b89;font-size:10px;line-height:1.5;overflow-wrap:anywhere}.lrum-control-status[hidden]{display:none}.lrum-control-status[data-kind=\"success\"]{color:#497b61;background:rgba(232,246,237,.9)}.lrum-control-status[data-kind=\"error\"]{color:#a64e61;background:rgba(255,237,241,.9)}.lrum-control-status[data-kind=\"loading\"]{color:#79618a;background:rgba(240,232,247,.95)}.lrum-control-note{margin:8px 0 0;color:#a497aa;font-size:9px;line-height:1.55}.lrum-game{padding:10px 11px;margin:0 0 12px;background:rgba(250,247,251,.94)}.lrum-game .lrum-control-note{margin-top:5px}.lr-space-music-settings{margin:14px 12px 110px;padding:12px;border:1px solid rgba(207,189,216,.65);border-radius:17px;background:rgba(255,255,255,.62)}.lr-space-music-settings .lrum-control{background:rgba(248,243,250,.82)}.lrum-space-caption{display:flex;flex-direction:column;gap:4px;padding:2px 3px 0}.lrum-space-caption span{font-size:8px;letter-spacing:1.5px;color:#a58dad}.lrum-space-caption b{font:400 19px Georgia,'Noto Serif SC',serif;color:#6a5673}
 #lr-space-user-music{position:fixed;z-index:90;right:14px;bottom:calc(82px + env(safe-area-inset-bottom));pointer-events:none}#lr-space-user-music button{pointer-events:auto;width:42px;height:42px;border:1px solid rgba(255,255,255,.8);border-radius:50%;background:rgba(255,255,255,.84);color:#9a7fa7;box-shadow:0 5px 18px rgba(70,50,80,.18);font-size:19px}#lr-space-user-music button.is-playing{background:#a98bb8;color:#fff}
 .dark-mode .lrum-control{background:rgba(45,36,51,.9);border-color:rgba(255,255,255,.12);color:#eee5f2}.dark-mode .lrum-control-head b,.dark-mode .lrum-space-caption b{color:#f1e9f4}.dark-mode .lrum-control-actions button{background:#392e40;border-color:#594963;color:#e8dced}.dark-mode .lrum-local-tag{background:#4a3b51;color:#e4d5eb}.dark-mode .lr-space-music-settings{background:rgba(38,31,43,.8);border-color:rgba(255,255,255,.12)}
 `;document.head.append(style);
 window.LRUserMusic={ready,scenes:SCENES,list:()=>tracks.slice(),getAssignment:scene=>pref(scene).trackId||'',getTrack:scene=>selectedTrack(scene),getTrackTitle:trackTitle,hasMusic,isPlaying,getVolume,setVolume,assign,addFiles,removeTrack,play,stop,toggle,stopAll:()=>stop(),renderControl,clearScene,
  exportBackup:async()=>{await ready;const rows=tracks.map(t=>({id:t.id,title:t.title,fileName:t.fileName,mime:t.mime,blob:t.blob}));return {version:1,tracks:rows,assignments:SCENES.map(s=>pref(s.id))}}
 };
 ready.catch(error=>{console.error('[LR user music] initialization failed',error);notify('本地音乐库无法初始化，请检查浏览器储存设置')});
 window.addEventListener('pagehide',()=>stop());
})();
