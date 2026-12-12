/* LOVE RECORD MUSIC V7 · built-in shared music service · immersive player, synced LRC lyrics, listen together */
(()=>{'use strict';
const DB='love-record-music-v1',STORE='tracks',META='meta';
const SOURCES=['netease','joox','bilibili'];
const MUSIC_API='https://music-api.gdstudio.xyz/api.php';
// Shared LOVE RECORD music proxy. Change this single constant only when the developer migrates the service.
const MUSIC_PROXY_API='https://love-record-music-proxy.vercel.app/api/music';
let db,audio,tracks=[],current=null,queue=[],history=[],objectUrl=null,onlineResults=[],coverData='',lyricsLines=[],activeLyricIndex=-1,togetherIds=[],playRequestId=0,fallbackNoticeShown=false;
let resolveMusicLibraryReady;const musicLibraryReady=new Promise(resolve=>{resolveMusicLibraryReady=resolve});
const $=id=>document.getElementById(id);
function req(r){return new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:'id'});if(!d.objectStoreNames.contains(META))d.createObjectStore(META,{keyPath:'key'})};r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
async function all(){tracks=await req(db.transaction(STORE).objectStore(STORE).getAll());tracks.sort((a,b)=>b.added-a.added);renderLocal()}
async function put(t){await req(db.transaction(STORE,'readwrite').objectStore(STORE).put(t))}
async function del(id){await req(db.transaction(STORE,'readwrite').objectStore(STORE).delete(id));if(current?.id===id){audio.pause();audio.removeAttribute('src');current=null;updateLabels(null);saveState()}await all()}
async function saveState(){try{await req(db.transaction(META,'readwrite').objectStore(META).put({key:'player',current:current?serialTrack(current):null,queue:queue.map(serialTrack)}))}catch{}}
function serialTrack(t){return {id:t.id,remoteId:t.remoteId||'',remoteUrlId:t.remoteUrlId||t.url_id||'',title:t.title||'',artist:t.artist||'',source:t.source||'',kind:t.kind||'local',album:t.album||'',url:t.url||'',urlResolvedAt:Number(t.urlResolvedAt||0)}}
async function loadState(){const s=await req(db.transaction(META).objectStore(META).get('player'));if(s){queue=Array.isArray(s.queue)?s.queue:[];return s.current||null}return null}
function fmt(n){if(!Number.isFinite(n))return '0:00';return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
function toast(s){const el=$('musicToast');if(!el)return;el.textContent=s;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600)}
async function saveVinylCover(data){try{await req(db.transaction(META,'readwrite').objectStore(META).put({key:'playerCover',data}))}catch(e){toast('封面保存失败，请换一张较小的图片')}}
async function loadVinylCover(){try{const x=await req(db.transaction(META).objectStore(META).get('playerCover'));if(x?.data){coverData=x.data;applyPlayerCover(coverData)}}catch{}}
function applyPlayerCover(data){
 const art=$('musicMainArt'),img=$('musicMainCover');
 if(!art||!img)return;
 if(data){img.src=data;art.classList.add('has-cover')}
 else{img.removeAttribute('src');art.classList.remove('has-cover')}
}
function chooseVinylCover(file){if(!file||!file.type.startsWith('image/'))return;const reader=new FileReader();reader.onload=async()=>{coverData=reader.result;applyPlayerCover(coverData);publishMusicState();await saveVinylCover(coverData);toast('歌曲封面已更新 ♡')};reader.onerror=()=>toast('图片读取失败，请重试');reader.readAsDataURL(file)}
function showPlayerView(){const page=$('music');if(page)page.classList.add('is-player-view');$('musicPlaybackView').hidden=false;renderLyrics()}
function showLibraryView(){const page=$('music');if(page)page.classList.remove('is-player-view');$('musicPlaybackView').hidden=true}
const HOME_APPEARANCE_DB='love-record-appearance-assets-v2',HOME_APPEARANCE_STORE='assets';
async function readHomeWallpaper(){
 const request=indexedDB.open(HOME_APPEARANCE_DB);
 const appearanceDb=await new Promise((resolve,reject)=>{
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(HOME_APPEARANCE_STORE))request.result.createObjectStore(HOME_APPEARANCE_STORE)};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('主页背景存储读取失败'));
 });
 try{return await new Promise((resolve,reject)=>{
  if(!appearanceDb.objectStoreNames.contains(HOME_APPEARANCE_STORE)){resolve(null);return}
  const tx=appearanceDb.transaction(HOME_APPEARANCE_STORE,'readonly'),get=tx.objectStore(HOME_APPEARANCE_STORE).get('homepage-background');
  get.onsuccess=()=>resolve(typeof get.result==='string'?get.result:null);get.onerror=()=>reject(get.error);
 })}finally{appearanceDb.close()}
}
let lastMusicWallpaper='';
let wallpaperSyncRunning=false;
async function syncMusicBackground(){
 const page=$('music');if(!page||wallpaperSyncRunning)return;
 wallpaperSyncRunning=true;
 try{
  const image=await readHomeWallpaper();
  const next=typeof image==='string'&&image?image:'';
  if(next!==lastMusicWallpaper){
   if(next)page.style.setProperty('--lr-music-home-bg','url('+JSON.stringify(next)+')');
   else page.style.removeProperty('--lr-music-home-bg');
   lastMusicWallpaper=next;
   page.dataset.homeWallpaperSynced=next?'true':'false';
  }
 }catch(error){console.warn('[LOVE RECORD MUSIC] homepage wallpaper sync failed:',error)}
 finally{wallpaperSyncRunning=false}
}
window.LRMusicSyncBackground=syncMusicBackground;
window.addEventListener('lr-home-wallpaper-updated',()=>syncMusicBackground());
window.addEventListener('storage',event=>{if(event.key==='lr-home-wallpaper-revision')syncMusicBackground()});
try{if('BroadcastChannel'in window){const wallpaperChannel=new BroadcastChannel('lr-home-wallpaper');wallpaperChannel.addEventListener('message',event=>{if(event.data?.type==='updated')syncMusicBackground()})}}catch(_){}
function publishMusicState(){
 const cover=$('musicMainCover');
 const state={title:current?.title||'还没有播放歌曲',artist:current?(current.artist||current.source||'音乐'):'从你的音乐库选择一首歌',playing:!!(audio&&!audio.paused),cover:cover&&cover.getAttribute('src')?cover.src:'',currentTime:audio?.currentTime||0,duration:audio?.duration||0};
 window.LRMusicSnapshot=state;
 if(audio){audio.dataset.title=state.title;audio.dataset.artist=state.artist}
 // Android Chrome's system media controls can keep controlling the same
 // document-level audio element while LOVE RECORD switches between SPA apps.
 if('mediaSession' in navigator){
  try{
   if(current && 'MediaMetadata' in window){
    navigator.mediaSession.metadata=new MediaMetadata({
     title:state.title,
     artist:state.artist,
     album:current.album||'LOVE RECORD',
     artwork:state.cover?[{src:state.cover,sizes:'512x512',type:'image/png'}]:[]
    });
   }else navigator.mediaSession.metadata=null;
   navigator.mediaSession.playbackState=state.playing?'playing':'paused';
  }catch(_){}
 }
 window.dispatchEvent(new CustomEvent('lr-music-state-change',{detail:state}));
}
function updateLabels(t){
 $('musicNowTitle').textContent=t?.title||'还没有播放歌曲';
 $('musicNowArtist').textContent=t?(t.artist||t.source||'音乐'):'从你的音乐库选择一首歌';
 applyPlayerCover(coverData);
 publishMusicState();
}
function setButtons(){
 const playing=!audio.paused;
 $('musicPlay').textContent=playing?'Ⅱ':'▶';
 $('musicPlay').setAttribute('aria-label',playing?'暂停':'播放');
 $('musicMainArt').classList.toggle('is-playing',playing);
 publishMusicState();
}
function renderAccountProviderGroups(){
 const providers=[['spotify','musicSpotifyLibraryGroup','musicSpotifyLibraryCount','musicSpotifyLibraryTracks','Spotify'],['netease','musicNeteaseLibraryGroup','musicNeteaseLibraryCount','musicNeteaseLibraryTracks','网易云']];
 providers.forEach(([provider,groupId,countId,listId,label])=>{
  const group=$(groupId),count=$(countId),list=$(listId);if(!group||!count||!list)return;
  const rows=tracks.filter(t=>t&&t.kind==='account'&&t.provider===provider);
  group.hidden=!rows.length;count.textContent=rows.length+' TRACKS';list.innerHTML='';
  if(!rows.length)return;
  rows.forEach(track=>{
   const row=document.createElement('div');row.className='music-provider-track';
   const meta=document.createElement('div');meta.className='music-provider-track-meta';
   const title=document.createElement('strong');title.textContent=track.title||'未知歌曲';
   const sub=document.createElement('span');sub.textContent=[track.artist,track.album,label].filter(Boolean).join(' · ');meta.append(title,sub);
   const open=document.createElement('a');open.textContent='打开 ↗';open.href=track.externalUrl||track.url|| (provider==='spotify'?'https://open.spotify.com/':'https://music.163.com/');open.target='_blank';open.rel='noopener noreferrer';
   row.append(meta,open);list.append(row);
  });
  const note=document.createElement('div');note.className='music-provider-track-count-note';note.textContent='歌曲资料保存在本机 Library；音频由 '+label+' 官方平台提供。';list.append(note);
 });
}
window.LRMusicLibrary={
 async syncAccountTracks(provider,items){
  await musicLibraryReady;
  if(!['spotify','netease'].includes(provider))throw new Error('不支持的音乐账号来源');
  const incoming=Array.isArray(items)?items:[];let saved=0;
  for(const item of incoming){
   const remoteId=String(item?.id||item?.remoteId||'');if(!remoteId)continue;
   const id='account-'+provider+'-'+remoteId;
   const previous=tracks.find(t=>t.id===id);
   await put({id,kind:'account',provider,remoteId,title:String(item.name||item.title||'未知歌曲'),artist:String(item.artist||''),album:String(item.album||''),cover:String(item.image||item.cover||''),externalUrl:String(item.url||item.externalUrl||(provider==='spotify'?`https://open.spotify.com/track/${encodeURIComponent(remoteId)}`:`https://music.163.com/song?id=${encodeURIComponent(remoteId)}`)),added:previous?.added||Date.now(),syncedAt:Date.now()});
   saved++;
  }
  await all();return saved;
 },
 async removeAccountTracks(provider){
  await musicLibraryReady;const ids=tracks.filter(t=>t.kind==='account'&&t.provider===provider).map(t=>t.id);
  for(const id of ids)await req(db.transaction(STORE,'readwrite').objectStore(STORE).delete(id));
  await all();return ids.length;
 }
};
function renderLocal(){
 const q=($('musicSearch')?.value||'').trim().toLowerCase(),list=$('musicTrackList');if(!list)return;
 const localRows=tracks.filter(t=>t.kind!=='account');
 const arr=localRows.filter(t=>(t.title+' '+(t.artist||'')+' '+(t.album||'')).toLowerCase().includes(q));
 $('musicLibraryCount').textContent=tracks.length+' TRACKS';list.innerHTML='';
 if(!arr.length){list.innerHTML='<div class="music-empty">'+(localRows.length?'没有找到相关歌曲。':tracks.length?'账号歌曲已收纳在下方折叠分组中。':'这里还没有歌曲。点击「添加音乐」上传你的第一首歌吧。')+'</div>'}
 arr.forEach(t=>{
  const row=document.createElement('div');row.className='music-track';row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-label','播放 '+t.title);
  const play=document.createElement('button');play.className='music-track-play';play.type='button';play.textContent=current?.id===t.id&&!audio.paused?'Ⅱ':'▶';
  const open=()=>current?.id===t.id&&!audio.paused?showPlayerView():playTrack(t.kind==='online'?t:{...t,kind:'local'});
  play.onclick=e=>{e.stopPropagation();open()};
  const meta=document.createElement('div');meta.className='music-track-meta';const name=document.createElement('strong');name.textContent=t.title;const artist=document.createElement('span');artist.textContent=t.kind==='online'?[t.artist,t.source||'在线音乐'].filter(Boolean).join(' · '):(t.artist||'本地音乐');meta.append(name,artist);
  const remove=document.createElement('button');remove.className='music-track-delete';remove.type='button';remove.textContent='⋯';remove.title='从我的歌单移除';remove.onclick=e=>{e.stopPropagation();if(confirm('从我的歌单移除「'+t.title+'」？'))del(t.id)};
  row.onclick=open;row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
  row.append(play,meta,remove);list.append(row);
 });
 renderAccountProviderGroups();
}
function normalizeList(data,source){
 let a=Array.isArray(data)?data:(data?.data?.list||data?.data?.songs||data?.data?.result||data?.list||data?.songs||data?.result||data?.data||[]);
 if(!Array.isArray(a)&&a&&typeof a==='object')a=Object.values(a);
 return (Array.isArray(a)?a:[]).map((x,i)=>{
  const trackId=String(x.id??x.track_id??x.song_id??x.songmid??x.mid??x.hash??x.rid??i);
  const artists=Array.isArray(x.artist)?x.artist.map(v=>typeof v==='string'?v:(v?.name||v?.artist||'')).filter(Boolean).join(' / '):String(x.artist??x.singer??x.author??x.artists?.map?.(v=>v.name).join(' / ')??x.SingerName??'');
  return {id:trackId,remoteId:trackId,remoteUrlId:trackId,title:String(x.name??x.title??x.songname??x.songName??x.SongName??'未知歌曲'),artist:artists,album:String(x.album??x.album_name??x.AlbumName??''),source:x.source||source,url:x.url||x.music_url||x.play_url||'',cover:x.pic||x.cover||x.pic_url||'',kind:'online'};
 }).filter(x=>x.title!=='未知歌曲'&&x.id);
}
async function apiJson(url,{timeoutMs=20000,retries=1}={}){
 const original=new URL(url);
 const type=original.searchParams.get('types');
 const action=type==='search'?'search':type==='url'?'url':'';
 if(!action)throw new Error('不支持的音乐请求类型');
 const target=new URL(MUSIC_PROXY_API);
 target.searchParams.set('action',action);
 for(const key of ['source','name','count','pages','id','br']){
  const value=original.searchParams.get(key);
  if(value!==null)target.searchParams.set(key,value);
 }
 let lastError=null;
 for(let attempt=0;attempt<=retries;attempt++){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetch(target.toString(),{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',headers:{'Accept':'application/json'},signal:controller.signal});
   const text=await response.text();
   let data;
   try{data=JSON.parse(text)}catch{
    const error=new Error('内置音乐服务返回的数据格式无法识别');error.status=response.status;throw error;
   }
   if(data?.failedOver&&!fallbackNoticeShown){fallbackNoticeShown=true;toast('主音乐线路暂时不可用，已自动切换 GD Studio 备用域名 ♡')}
   if(!response.ok||data?.ok===false||data?.error){
    const detail=data?.error||data?.message||`音乐服务 HTTP ${response.status}`;
    const error=new Error(typeof detail==='string'?detail:JSON.stringify(detail));
    error.status=response.status;
    error.upstreamStatus=Number(data?.upstreamStatus||0);
    throw error;
   }
   return data?.data??data;
  }catch(error){
   if(error.name==='AbortError'){
    lastError=new Error('内置音乐服务请求超时，请稍后重试');lastError.status=504;
   }else if(error instanceof TypeError){
    lastError=new Error('暂时无法连接 LOVE RECORD 内置音乐服务，请检查网络后重试');lastError.status=0;
   }else lastError=error;
   const status=Number(lastError.status||lastError.upstreamStatus||0);
   const retryable=[0,503,504].includes(status);
   if(attempt<retries&&retryable){await new Promise(resolve=>setTimeout(resolve,650*(attempt+1)));continue;}
   throw lastError;
  }finally{clearTimeout(timer)}
 }
 throw lastError||new Error('音乐服务暂时不可用，请稍后重试');
}
async function searchOnline(){
 const input=$('musicOnlineSearch'),keyword=input.value.trim();
 if(!keyword){toast('先输入歌名或歌手');return}
 const box=$('musicOnlineResults'),list=$('musicOnlineList'),btn=$('musicOnlineGo');
 box.hidden=false;list.innerHTML='<div class="music-empty">正在搜索音乐资源……</div>';$('musicOnlineCount').textContent='SEARCHING';btn.disabled=true;
 const selected=$('musicOnlineSource').value,sources=selected==='all'?SOURCES:[selected];
 try{
  const batches=[];
  for(const source of sources){
   const u=new URL(MUSIC_API);u.searchParams.set('types','search');u.searchParams.set('source',source);u.searchParams.set('name',keyword);u.searchParams.set('count','20');u.searchParams.set('pages','1');
   try{batches.push({source,items:normalizeList(await apiJson(u.toString()),source),error:null})}
   catch(error){
    batches.push({source,items:[],error});
    if(/暂时无法连接 LOVE RECORD 内置音乐服务|内置音乐服务请求超时|请求过于频繁|GD Studio 的官方音乐接口暂时都无法连接/.test(error.message))break;
   }
  }
  onlineResults=batches.flatMap(x=>x.items);
  const seen=new Set();onlineResults=onlineResults.filter(t=>{const k=t.source+':'+t.id;if(seen.has(k))return false;seen.add(k);return true});
  renderOnline();
  const failed=batches.filter(x=>x.error);
  if(!onlineResults.length){
   list.innerHTML=failed.length>0
    ?'<div class="music-empty">在线音乐服务暂时无法完成搜索。已尝试：'+failed.map(x=>escapeHtml(x.source)).join('、')+'。<br><small>'+escapeHtml(failed.map(x=>x.error.message).join('；'))+'</small></div>'
    :'<div class="music-empty">没有找到这首歌。可以换一个音乐来源或调整关键词。</div>';
  }else if(failed.length){
   const warning=document.createElement('div');warning.className='music-empty';warning.textContent='部分音乐来源暂不可用，已显示其他来源的结果：'+failed.map(x=>x.source).join('、');list.prepend(warning);
  }
 }catch(error){list.innerHTML='<div class="music-empty">搜索失败：'+escapeHtml(error.message)+'</div>'}
 finally{btn.disabled=false}
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderOnline(){const list=$('musicOnlineList');list.innerHTML='';$('musicOnlineCount').textContent=onlineResults.length+' SONGS';if(!onlineResults.length)return;onlineResults.forEach((t,i)=>{const row=document.createElement('div');row.className='music-result-row';const cb=document.createElement('input');cb.type='checkbox';cb.className='music-result-check';cb.dataset.index=i;const meta=document.createElement('div');meta.className='music-result-meta';const title=document.createElement('strong');title.textContent=t.title;const sub=document.createElement('span');sub.textContent=[t.artist,t.album,t.source].filter(Boolean).join(' · ');meta.append(title,sub);const play=document.createElement('button');play.className='music-result-play';play.type='button';play.textContent='▶';play.title='试听';play.onclick=()=>playTrack(t);row.append(cb,meta,play);list.append(row)})}
async function rememberResolvedOnlineUrl(track, playableUrl){
 const resolvedAt=Date.now();
 if(current){current.url=playableUrl;current.urlResolvedAt=resolvedAt}
 const source=String(track?.source||current?.source||'netease');
 const remoteId=String(track?.remoteId||track?.id||current?.remoteId||current?.id||'');
 const saved=tracks.find(x=>x&&x.kind==='online'&&String(x.source||'')===source&&String(x.remoteId||x.id||'')===remoteId);
 if(saved){saved.url=playableUrl;saved.urlResolvedAt=resolvedAt;try{await put(saved)}catch(e){console.warn('[LOVE RECORD MUSIC] playable URL cache save skipped:',e)}}
}

async function resolveOnline(t){
 // A saved stream URL is reusable only when we recorded its resolution time.
 // Older versions persisted URLs without an expiry timestamp; refresh those.
 const resolvedAt=Number(t.urlResolvedAt||0);
 if(t.url&&/^https?:\/\//i.test(t.url)&&resolvedAt>0&&Date.now()-resolvedAt<=15000)return t.url;
 // Current GD Studio docs identify `id` as track_id and mark `url_id` deprecated.
 const trackId=t.remoteId||t.id;
 if(!trackId)throw new Error('缺少歌曲编号，请重新搜索后再试');
 let lastError=null;
 for(const bitrate of ['320','192','128','740','999']){
  const u=new URL(MUSIC_API);u.searchParams.set('types','url');u.searchParams.set('source',t.source||'netease');u.searchParams.set('id',trackId);u.searchParams.set('br',bitrate);
  try{
   const data=await apiJson(u.toString());
   const url=data?.url||data?.data?.url||data?.data?.play_url||data?.music_url||data?.data?.music_url||(typeof data==='string'?data:'');
   if(url&&/^https?:\/\//i.test(url))return url;
   lastError=new Error('该来源暂时没有可用的播放地址');
  }catch(error){lastError=error;if(/无法连接音乐服务|连接音乐服务超时|请求过于频繁|暂时不可用|官方音乐接口暂时都无法连接|HTTP \d{3}/.test(error.message))throw error;}
 }
 throw lastError||new Error('该来源暂时没有可用的播放地址');
}
async function playTrack(t){
 const requestId=++playRequestId;
 try{
  audio.pause();
  if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}
  current=t;
  updateLabels(t);showPlayerView();
  if(t.kind!=='online'){
   if(!t.blob)throw new Error('本地音频文件没有读取到，请重新上传这首歌');
   objectUrl=URL.createObjectURL(t.blob);audio.src=objectUrl;
  }else{
   toast('正在获取播放地址……');
   const playableUrl=await resolveOnline(t);
   if(requestId!==playRequestId)return;
   await rememberResolvedOnlineUrl(t,playableUrl);
   if(requestId!==playRequestId)return;
   // Do not set crossOrigin here: direct audio playback does not require CORS,
   // and forcing anonymous CORS can make otherwise playable streams fail.
   audio.removeAttribute('crossorigin');
   audio.src=playableUrl;
  }
  if(requestId!==playRequestId)return;
  audio.load();updateLabels(t);await saveState();
  await audio.play();
  if(requestId!==playRequestId)return;
  setButtons();renderLocal();await loadLyricsForCurrent();
 }catch(error){
  if(requestId!==playRequestId)return;
  showPlayerView();audio.pause();
  const message=error?.message||String(error);
  if(error?.name==='NotAllowedError'||/user didn't interact|not allowed to start/i.test(message)){
   toast('播放地址已获取。浏览器需要再一次点击，请再按一下播放键。');
  }else{
   toast('暂时无法播放：'+message);
  }
  setButtons();await loadLyricsForCurrent();
 }
}
function toggle(){
 if(!current){if(tracks[0])playTrack(tracks[0].kind==='online'?tracks[0]:{...tracks[0],kind:'local'});else if(queue.length)next();else toast('请先添加或搜索歌曲');return}
 if(audio.paused){
  const expiredOnline=current.kind==='online'&&(!audio.src||!current.url||Date.now()-Number(current.urlResolvedAt||0)>15000);
  if(expiredOnline){playTrack(current);return}
  audio.play().then(setButtons).catch(error=>{
   if(current?.kind==='online'&&(audio.error?.code===4||error?.name==='NotSupportedError')){
    current.url='';current.urlResolvedAt=0;audio.removeAttribute('src');playTrack(current);
   }else if(error?.name==='NotAllowedError')toast('浏览器需要确认播放，请再点一次播放键');
   else toast('播放失败：'+(error?.message||'请稍后重试'));
  });
 }else audio.pause();
}
function addFiles(files){return (async()=>{let count=0;for(const f of [...files]){if(!f.type.startsWith('audio/'))continue;const id='track-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);await put({id,title:f.name.replace(/\.[^.]+$/,''),artist:'',blob:f,mime:f.type,size:f.size,added:Date.now(),duration:0});count++}await all();toast('已添加 '+count+' 首本地歌曲 ♡')})()}
async function addSelected(){const ids=[...document.querySelectorAll('.music-result-check:checked')].map(x=>Number(x.dataset.index));if(!ids.length){toast('请先勾选歌曲');return}const chosen=ids.map(i=>onlineResults[i]).filter(Boolean);let added=0;for(const t of chosen){const key='online-'+t.source+'-'+t.id;const saved={id:key,remoteId:t.remoteId||t.id,remoteUrlId:t.remoteUrlId||t.url_id||t.id,title:t.title,artist:t.artist||'',album:t.album||'',source:t.source,url:t.url||'',kind:'online',added:Date.now()};const exists=tracks.some(x=>x.id===key);if(!exists){await put(saved);added++}if(!queue.some(x=>x.kind==='online'&&x.source===t.source&&String(x.id)===String(t.id)))queue.push({...t,kind:'online'})}await all();await saveState();$('musicSelectAll').checked=false;document.querySelectorAll('.music-result-check').forEach(x=>x.checked=false);toast('已加入我的歌单 '+added+' 首，并加入播放队列 ♡');if(!current&&queue.length)next();}
function next(){if(queue.length){let t=queue.shift();if(t.kind==='local'){const found=tracks.find(x=>x.id===t.id);if(found)t={...found,kind:'local'}}history.push(current);saveState();if(t?.blob||t?.kind==='online')playTrack(t);else next();return}if(current?.kind==='local'&&tracks.length){const i=tracks.findIndex(t=>t.id===current.id);playTrack({...tracks[(i+1)%tracks.length],kind:'local'});return}audio.pause();toast('播放队列已结束')}
function prev(){if(audio.currentTime>3){audio.currentTime=0;return}const t=history.pop();if(t)playTrack(t);else if(current?.kind==='local'&&tracks.length){const i=tracks.findIndex(x=>x.id===current.id);playTrack({...tracks[(i-1+tracks.length)%tracks.length],kind:'local'})}}

// Read-only state + control bridge for the fixed home music surface.
// All commands reuse this module's existing audio element and playback state.
window.LRMusicController={
 toggle,
 previous:prev,
 next,
 seek(seconds){if(audio&&Number.isFinite(Number(seconds))){audio.currentTime=Math.max(0,Math.min(audio.duration||Infinity,Number(seconds)));}}
};

function parseLRC(text){
 const out=[];
 String(text||'').split(/\r?\n/).forEach(line=>{
  const tags=[...line.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
  const lyric=line.replace(/^\s*(?:\[\d{1,2}:\d{2}(?:\.\d{1,3})?\])+/,'').trim();
  if(!lyric)return;
  tags.forEach(m=>{const sec=Number(m[1])*60+Number(m[2])+Number(('0.'+(m[3]||'0')).replace('0.','0.'));out.push({time:sec,text:lyric})});
 });
 return out.sort((a,b)=>a.time-b.time);
}
function lyricKey(){return 'lyrics:'+String(current?.id||'none')}
async function loadLyricsForCurrent(){
 lyricsLines=[];activeLyricIndex=-1;
 if(!current){renderLyrics();return}
 try{
  if(current.kind==='local'&&current.lrc){lyricsLines=parseLRC(current.lrc)}
  else{const saved=await req(db.transaction(META).objectStore(META).get(lyricKey()));if(saved?.text)lyricsLines=parseLRC(saved.text)}
 }catch{}
 renderLyrics();
}
function renderLyrics(){
 const box=$('musicLyrics');if(!box)return;box.innerHTML='';
 if(!lyricsLines.length){box.innerHTML='<div class="music-lyrics-empty">还没有歌词<br><small>可以导入这首歌的 .LRC 歌词文件</small></div>';return}
 lyricsLines.forEach((line,i)=>{const el=document.createElement('div');el.className='music-lyrics-line'+(i===activeLyricIndex?' active':'');el.textContent=line.text;el.dataset.index=i;box.append(el)});
}
function updateLyrics(){
 if(!lyricsLines.length)return;
 let idx=-1;for(let i=0;i<lyricsLines.length;i++){if(lyricsLines[i].time<=audio.currentTime)idx=i;else break}
 if(idx===activeLyricIndex)return;activeLyricIndex=idx;
 const box=$('musicLyrics');box?.querySelectorAll('.music-lyrics-line').forEach((el,i)=>el.classList.toggle('active',i===idx));
 const active=box?.querySelector('.music-lyrics-line.active');if(active)active.scrollIntoView({block:'center',behavior:'smooth'});
}
async function importLyrics(file){
 if(!file||!current){toast('请先选择一首歌曲');return}
 try{
  const text=await file.text();const parsed=parseLRC(text);
  if(!parsed.length){toast('没有识别到 LRC 时间轴，请检查歌词文件');return}
  if(current.kind==='local'){
   const t=tracks.find(x=>x.id===current.id);if(t){t.lrc=text;await put(t);current=t}
  }else{await req(db.transaction(META,'readwrite').objectStore(META).put({key:lyricKey(),text}))}
  lyricsLines=parsed;activeLyricIndex=-1;renderLyrics();toast('歌词已保存，可以跟随歌曲滚动 ♡');
 }catch(e){toast('歌词导入失败：'+e.message)}
}
function readPeopleForMusic(){
 let people=[];
 // The main app already keeps contacts in memory. Do not parse the entire
 // settings payload on every invite tap unless the in-memory list is absent.
 try{if(typeof state!=='undefined'&&Array.isArray(state.people))people=state.people}catch{}
 if(!people.length){
  try{
   const saved=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');
   if(Array.isArray(saved.people))people=saved.people;
  }catch{}
 }
 let ids=[];
 try{if(typeof readChatContacts==='function')ids=readChatContacts()}catch{}
 if(!Array.isArray(ids)||!ids.length){
  try{
   const savedIds=JSON.parse(localStorage.getItem('love-record-chat-contacts-v2')||'[]');
   if(Array.isArray(savedIds))ids=savedIds;
  }catch{}
 }
 // Read contact metadata once, rather than reparsing the same storage item
 // separately for every person.
 let metas={};
 try{metas=JSON.parse(localStorage.getItem('love-record-chat-meta-v1')||'{}')||{}}catch{}
 const idSet=new Set((Array.isArray(ids)?ids:[]).map(String));
 return people.filter(p=>p&&p.id!=null&&(!idSet.size||idSet.has(String(p.id)))).map(p=>({
  id:String(p.id),name:metas[p.id]?.remark||p.name||'未命名联系人',
  role:p.role||p.personality||'联系人',avatar:metas[p.id]?.avatar||p.avatar||''
 }));
}
function renderTogetherPicker(){
 const box=$('musicTogetherContacts');if(!box)return;
 const people=readPeopleForMusic();box.innerHTML='';
 if(!people.length){
  box.innerHTML='<div class="listening-empty"><span>♡</span><strong>还没有可以邀请的人</strong><small>先去「联系人」添加一位角色，再回来和 TA 一起听歌吧。</small></div>';
  return;
 }
 people.forEach(p=>{
  const label=document.createElement('label');label.className='music-together-contact listening-contact';
  const avatar=document.createElement('span');avatar.className='music-together-avatar listening-contact-avatar';
  if(p.avatar){const img=document.createElement('img');img.src=p.avatar;img.alt='';avatar.append(img)}
  else avatar.textContent=(p.name||'♡').slice(0,1);
  const info=document.createElement('span');info.className='listening-contact-info';
  const strong=document.createElement('strong');strong.textContent=p.name;
  const small=document.createElement('small');small.textContent=p.role;
  info.append(strong,small);
  const check=document.createElement('input');check.type='radio';check.name='musicTogetherPerson';check.value=p.id;check.checked=togetherIds.map(String).includes(p.id);
  label.append(avatar,info,check);box.append(label);
 });
}

function getMusicUserName(){
 try{if(typeof state!=='undefined'&&state.name)return String(state.name).trim()||'我'}catch{}
 try{const saved=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');if(saved.name)return String(saved.name).trim()||'我'}catch{}
 return '我';
}
function renderTogetherActive(){
 const box=$('musicTogetherActive'),buttonText=$('musicTogetherButtonText');
 if(!box)return;box.innerHTML='';
 const people=readPeopleForMusic(),person=people.find(p=>togetherIds.map(String).includes(p.id));
 if(!person){box.hidden=true;if(buttonText)buttonText.textContent='邀请 TA 进入听歌房间';return}
 box.hidden=false;if(buttonText)buttonText.textContent='更换一起听的对象';
 const pair=document.createElement('div');pair.className='listening-pair';
 const you=document.createElement('div');you.className='listening-person';
 const myName=getMusicUserName();
 const youAvatar=document.createElement('span');youAvatar.className='listening-avatar listening-you';youAvatar.textContent=(myName||'我').slice(0,1);
 const youName=document.createElement('strong');youName.textContent=myName;
 you.append(youAvatar,youName);
 const center=document.createElement('div');center.className='listening-heart-center';center.innerHTML='<span>♡</span><i></i>';
 const them=document.createElement('div');them.className='listening-person';
 const themAvatar=document.createElement('span');themAvatar.className='listening-avatar listening-them';
 if(person.avatar){const img=document.createElement('img');img.src=person.avatar;img.alt='';themAvatar.append(img)}else themAvatar.textContent=(person.name||'♡').slice(0,1);
 const themName=document.createElement('strong');themName.textContent=person.name;
 them.append(themAvatar,themName);pair.append(you,center,them);box.append(pair);
 const status=document.createElement('div');status.className='listening-room-status';
 status.innerHTML='<span class="listening-live-dots"><i></i><i></i><i></i></span><span>你们正在共享这段音乐时光</span>';
 box.append(status);
 const song=document.createElement('div');song.className='listening-room-song';
 song.textContent=current?`${current.title||'正在播放'}${current.artist?' · '+current.artist:''}`:'等待一首歌开始';
 box.append(song);
 const actions=document.createElement('div');actions.className='listening-room-actions';
 const change=document.createElement('button');change.type='button';change.textContent='更换 TA';change.onclick=()=>openTogetherModal();
 const stop=document.createElement('button');stop.type='button';stop.textContent='结束一起听';stop.onclick=()=>{togetherIds=[];saveTogether();renderTogetherActive();toast('已结束你们的听歌时光')};
 actions.append(change,stop);box.append(actions);
}
async function saveTogether(){
 try{localStorage.setItem('love-record-together-listen-v2',JSON.stringify(togetherIds))}catch{}
 try{if(db)await req(db.transaction(META,'readwrite').objectStore(META).put({key:'togetherListen',ids:togetherIds}))}catch{}
}
async function loadTogether(){
 try{
  if(db){const x=await req(db.transaction(META).objectStore(META).get('togetherListen'));togetherIds=Array.isArray(x?.ids)?x.ids:[]}
 }catch{}
 if(!togetherIds.length){try{const x=JSON.parse(localStorage.getItem('love-record-together-listen-v2')||'[]');if(Array.isArray(x))togetherIds=x.map(String)}catch{}}
 renderTogetherActive();
}
function closeTogetherModal(){
 const modal=$('musicTogetherModal');if(modal)modal.hidden=true;
 document.body.classList.remove('music-listening-modal-open');
}
function openTogetherModal(){
 const modal=$('musicTogetherModal');if(!modal||!modal.hidden)return;
 const song=$('musicTogetherCurrentSong');
 if(song&&current){
  const strong=song.querySelector('strong');if(strong)strong.textContent=current.title||'正在播放';
  const small=song.querySelector('small');if(small)small.textContent=current.artist||'NOW PLAYING';
 }
 // Render the picker in the same interaction so the user never has to
 // leave and re-enter Music to make the contact list appear.
 modal.hidden=false;document.body.classList.add('music-listening-modal-open');
 try{renderTogetherPicker()}
 catch(err){console.error('Listening room contact render failed:',err);toast('联系人列表暂时无法读取，请稍后再试')}
}
function init(){
 audio=$('lrGlobalAudio');if(!audio)return;
 // Keep one player outside the app panels: hiding/switching an SPA page must
 // never pause or recreate this element.
 audio.preload='auto';
 audio.setAttribute('playsinline','');
 audio.setAttribute('webkit-playsinline','');
 if('mediaSession' in navigator){
  const actions={
   play:()=>{if(current)audio.play().then(setButtons).catch(()=>{});else toggle()},
   pause:()=>{audio.pause();setButtons()},
   previoustrack:prev,
   nexttrack:next,
   seekbackward:details=>{audio.currentTime=Math.max(0,audio.currentTime-(details.seekOffset||10))},
   seekforward:details=>{audio.currentTime=Math.min(audio.duration||Infinity,audio.currentTime+(details.seekOffset||10))},
   seekto:details=>{if(Number.isFinite(details.seekTime))audio.currentTime=details.seekTime}
  };
  for(const [name,handler] of Object.entries(actions)){try{navigator.mediaSession.setActionHandler(name,handler)}catch(_){}}
 }
 window.refreshLoveRecordListeningRoom=renderTogetherActive;
 syncMusicBackground();
 publishMusicState();
 window.addEventListener('pageshow',syncMusicBackground);
 window.addEventListener('focus',syncMusicBackground);
 audio.addEventListener('play',()=>{setButtons();renderLocal()});
 audio.addEventListener('pause',()=>{setButtons();renderLocal()});
 audio.addEventListener('loadedmetadata',publishMusicState);
 audio.addEventListener('timeupdate',()=>{const p=audio.duration?audio.currentTime/audio.duration*100:0;$('musicProgress').value=p;$('musicCurrentTime').textContent=fmt(audio.currentTime);$('musicDuration').textContent=fmt(audio.duration);publishMusicState();updateLyrics()});
 audio.addEventListener('error',()=>{
  if(!current)return;
  const code=audio.error?.code;
  const reason=code===2?'音源连接中断，请换一个来源或稍后重试':code===3?'音频解码失败，可能是音源文件异常':code===4?'播放地址已失效，请再点播放键刷新音源':'音频加载失败，请换一个来源重试';
  if(current?.kind==='online'){
   current.url='';current.urlResolvedAt=0;
   audio.removeAttribute('src');
  }
  toast(reason);setButtons();
 });
 audio.addEventListener('ended',next);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){publishMusicState();setButtons();syncMusicBackground()}});
 $('musicUpload').onclick=()=>$('musicFiles').click();
 $('musicFiles').onchange=e=>{addFiles(e.target.files).catch(()=>toast('歌曲保存失败，请检查浏览器储存空间'));e.target.value=''};
 $('musicSearch').oninput=renderLocal;$('musicPlay').onclick=toggle;$('musicPrev').onclick=prev;$('musicNext').onclick=next;
 $('musicProgress').oninput=()=>{if(audio.duration)audio.currentTime=audio.duration*Number($('musicProgress').value)/100};
 $('musicVolume').oninput=()=>audio.volume=Number($('musicVolume').value);
 $('musicShuffle').onclick=()=>{queue=tracks.filter(t=>t.kind!=='account').map(t=>t.kind==='online'?{...t,kind:'online'}:{...t,kind:'local'}).sort(()=>Math.random()-.5);saveState();toast('已将可直接播放的歌曲加入随机队列')};
 $('musicRepeat').onclick=()=>{audio.loop=!audio.loop;$('musicRepeat').classList.toggle('active',audio.loop)};
 $('musicClearSearch').onclick=()=>{$('musicSearch').value='';renderLocal()};
 $('musicCoverChoose').onclick=()=>$('musicCoverFile').click();
 $('musicCoverFile').onchange=e=>{chooseVinylCover(e.target.files?.[0]);e.target.value=''};
 $('musicOnlineGo').onclick=searchOnline;$('musicOnlineSearch').addEventListener('keydown',e=>{if(e.key==='Enter')searchOnline()});
 $('musicAddSelected').onclick=addSelected;$('musicSelectAll').onchange=e=>document.querySelectorAll('.music-result-check').forEach(x=>x.checked=e.target.checked);
 $('musicBackToLibrary').onclick=showLibraryView;
 
 
 // Keep the dialog at document level: the music page has its own scrolling
 // and stacking contexts, which can otherwise trap a fixed-position sheet.
 const togetherModal=$('musicTogetherModal');if(togetherModal&&togetherModal.parentElement!==document.body)document.body.appendChild(togetherModal);
 const togetherOpen=$('musicTogetherOpen');if(togetherOpen)togetherOpen.onclick=e=>{e.preventDefault();openTogetherModal()};
 document.querySelectorAll('[data-music-together-close]').forEach(el=>el.addEventListener('click',closeTogetherModal));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('musicTogetherModal')?.hidden)closeTogetherModal()});
 $('musicTogetherStart').onclick=async()=>{
  const selected=$('musicTogetherContacts')?.querySelector('input[name="musicTogetherPerson"]:checked');
  if(!selected){toast('先选择一位联系人吧 ♡');return}
  togetherIds=[String(selected.value)];await saveTogether();renderTogetherActive();closeTogetherModal();toast('你们的专属听歌时间开始啦 ♡')
 };
 openDB().then(async()=>{
  await loadVinylCover();const saved=await loadState();await all();resolveMusicLibraryReady();await loadTogether();
  if(saved){if(saved.kind==='local'){const t=tracks.find(x=>x.id===saved.id);if(t){current={...t,kind:'local'};objectUrl=URL.createObjectURL(t.blob);audio.src=objectUrl;updateLabels(current)}}else{current={...saved,kind:'online'};const fresh=!!saved.url&&Date.now()-Number(saved.urlResolvedAt||0)<=15000;if(fresh)audio.src=saved.url;else{current.url='';current.urlResolvedAt=0}updateLabels(current)}}
 }).catch(()=>toast('音乐库初始化失败'));
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();