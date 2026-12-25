/* LOVE RECORD MUSIC V8 · interactive listening room · immersive player, synced LRC lyrics, listen together */
(()=>{'use strict';
const DB='love-record-music-v1',STORE='tracks',META='meta';
const SOURCES=['netease','tencent','kugou','kuwo','baidu'];
const METING_SOURCES=new Set([...SOURCES,'all']);
// Keep only legacy-only providers on GD Studio. NetEase now uses the Vercel aggregate
// so a blocked GD Studio 403/502 cannot break NetEase search or playback.
const LEGACY_GD_SOURCES=new Set(['joox','bilibili']);
// Query-parameter template only; apiJson routes independent providers to /api/aggregate.
const MUSIC_API='https://music-api.gdstudio.xyz/api.php';
// Shared LOVE RECORD music proxy. Change this single constant only when the developer migrates the service.
const MUSIC_PROXY_API='https://love-record-music-proxy.vercel.app/api/music';
const MUSIC_AGGREGATE_API='https://love-record-music-proxy.vercel.app/api/aggregate';
let db,audio,tracks=[],current=null,queue=[],history=[],objectUrl=null,onlineResults=[],coverData='',lyricsLines=[],activeLyricIndex=-1,togetherIds=[],togetherConfig={selfPersonaId:'',selfAvatar:'',contactAvatar:'',contactAvatarForId:'',syncContactAvatar:true},togetherMessages=[],togetherReplyBusy=false,togetherRoomNotice='',togetherRetryMessageId='',togetherQuickCategory='甜蜜',playRequestId=0,fallbackNoticeShown=false,spotifyPlaybackState=null;
let resolveMusicLibraryReady;const musicLibraryReady=new Promise(resolve=>{resolveMusicLibraryReady=resolve});
const $=id=>document.getElementById(id);
function req(r){return new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:'id'});if(!d.objectStoreNames.contains(META))d.createObjectStore(META,{keyPath:'key'})};r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
async function all(){tracks=await req(db.transaction(STORE).objectStore(STORE).getAll());tracks.sort((a,b)=>b.added-a.added);renderLocal()}
async function put(t){await req(db.transaction(STORE,'readwrite').objectStore(STORE).put(t))}
async function del(id){await req(db.transaction(STORE,'readwrite').objectStore(STORE).delete(id));if(current?.id===id){if(isSpotifyCurrent())window.LRMusicAccounts?.pauseSpotifyPlayback?.().catch(()=>{});audio.pause();audio.removeAttribute('src');clearProviderPlayer();spotifyPlaybackState=null;current=null;updateLabels(null);saveState()}await all()}
async function saveState(){try{await req(db.transaction(META,'readwrite').objectStore(META).put({key:'player',current:current?serialTrack(current):null,queue:queue.map(serialTrack)}))}catch{}}
function serialTrack(t){return {id:t.id,remoteId:t.remoteId||'',remoteUrlId:t.remoteUrlId||t.url_id||'',songId:t.songId||'',title:t.title||'',artist:t.artist||'',source:t.source||'',kind:t.kind||'local',provider:t.provider||'',album:t.album||'',cover:t.cover||'',url:t.url||'',externalUrl:t.externalUrl||'',urlResolvedAt:Number(t.urlResolvedAt||0)}}
async function loadState(){const s=await req(db.transaction(META).objectStore(META).get('player'));if(s){queue=Array.isArray(s.queue)?s.queue:[];return s.current||null}return null}
function fmt(n){if(!Number.isFinite(n))return '0:00';return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
function toast(s){const el=$('musicToast');if(!el)return;el.textContent=s;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600)}
async function saveVinylCover(data){try{await req(db.transaction(META,'readwrite').objectStore(META).put({key:'playerCover',data}))}catch(e){toast('封面保存失败，请换一张较小的图片')}}
async function loadVinylCover(){try{const x=await req(db.transaction(META).objectStore(META).get('playerCover'));if(x?.data){coverData=x.data;applyPlayerCover(coverData)}}catch{}}
function applyPlayerCover(data){
 const art=$('musicMainArt'),img=$('musicMainCover');
 if(!art||!img)return;
 const image=data||current?.cover||'';
 if(image){img.src=image;art.classList.add('has-cover')}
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
function isSpotifyCurrent(){return current?.kind==='account'&&current.provider==='spotify'}
function spotifyCurrentSeconds(){return spotifyPlaybackState?Number(spotifyPlaybackState.position||0)/1000:0}
function spotifyDurationSeconds(){return spotifyPlaybackState?Number(spotifyPlaybackState.duration||0)/1000:0}
function publishMusicState(){
 const cover=$('musicMainCover'),spotify=isSpotifyCurrent(),spotifyTrack=spotifyPlaybackState?.track;
 const trackTitle=spotifyTrack?.name||current?.title||'还没有播放歌曲';
 const trackArtist=spotifyTrack?.artist||current?.artist||current?.source||'音乐';
 const coverUrl=cover&&cover.getAttribute('src')?cover.src:(spotifyTrack?.cover||current?.cover||'');
 const state={title:trackTitle,artist:spotify?trackArtist:(current?(current.artist||current.source||'音乐'):'从你的音乐库选择一首歌'),playing:spotify?!!spotifyPlaybackState&&!spotifyPlaybackState.paused:!!(audio&&!audio.paused),cover:coverUrl,currentTime:spotify?spotifyCurrentSeconds():(audio?.currentTime||0),duration:spotify?spotifyDurationSeconds():(audio?.duration||0)};
 window.LRMusicSnapshot=state;
 if(audio){audio.dataset.title=state.title;audio.dataset.artist=state.artist}
 if('mediaSession' in navigator){
  try{
   if(current && 'MediaMetadata' in window){navigator.mediaSession.metadata=new MediaMetadata({title:state.title,artist:state.artist,album:current.album||'LOVE RECORD',artwork:state.cover?[{src:state.cover,sizes:'512x512',type:'image/png'}]:[]})}
   else navigator.mediaSession.metadata=null;
   navigator.mediaSession.playbackState=state.playing?'playing':'paused';
  }catch(_){ }
 }
 window.dispatchEvent(new CustomEvent('lr-music-state-change',{detail:state}));
}

function updateLabels(t){
 $('musicNowTitle').textContent=t?.title||'还没有播放歌曲';
 $('musicNowArtist').textContent=t?(t.artist||t.source||'音乐'):'从你的音乐库选择一首歌';
 applyPlayerCover(coverData);
 publishMusicState();
 updateTogetherPlaybackStatus();
}
function setButtons(){
 const playing=isSpotifyCurrent()?!!spotifyPlaybackState&&!spotifyPlaybackState.paused:!audio.paused;
 $('musicPlay').textContent=playing?'Ⅱ':'▶';
 $('musicPlay').setAttribute('aria-label',playing?'暂停':'播放');
 $('musicMainArt').classList.toggle('is-playing',playing);
 publishMusicState();
}
function clearProviderPlayer(){
 const mount=$('musicProviderPlayer');
 if(mount){mount.hidden=true;mount.replaceChildren()}
 $('musicPlaybackView')?.classList.remove('has-official-embed');
}
function showSpotifyPlayerNote(message){
 const mount=$('musicProviderPlayer');if(!mount)return;
 mount.textContent=message;mount.hidden=false;
}
window.addEventListener('lr-spotify-playback-state',event=>{
 spotifyPlaybackState=event.detail||null;
 if(!isSpotifyCurrent())return;
 const state=spotifyPlaybackState;
 if(state?.track){
  current.title=state.track.name||current.title;
  current.artist=state.track.artist||current.artist;
  current.album=state.track.album||current.album;
  current.cover=state.track.cover||current.cover;
  applyPlayerCover(coverData||current.cover);
 }
 if(state){
  $('musicProgress').value=state.duration?Math.min(100,Math.max(0,state.position/state.duration*100)):0;
  $('musicCurrentTime').textContent=fmt(Number(state.position||0)/1000);
  $('musicDuration').textContent=fmt(Number(state.duration||0)/1000);
  $('musicVolume').value=String(Math.max(0,Math.min(1,Number(state.volume??0.85))));
 }
 setButtons();renderLocal();updateLyrics();updateTogetherPlaybackStatus();
});
window.addEventListener('lr-spotify-device-state',event=>{
 if(!isSpotifyCurrent())return;
 if(event.detail?.ready===false)showSpotifyPlayerNote('Spotify 播放设备暂时断开，点播放键重新连接。');
});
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
   const play=document.createElement('button');play.type='button';play.className='music-provider-track-play';
   const isCurrent=current?.id===track.id;
   const isPlaying=isCurrent&&(isSpotifyCurrent()?!!spotifyPlaybackState&&!spotifyPlaybackState.paused:!!audio&&!audio.paused);
   play.classList.toggle('is-playing',isPlaying);
   play.textContent=isPlaying?'暂停':'播放';
   play.setAttribute('aria-label',(isPlaying?'暂停':'播放')+' '+(track.title||'歌曲'));
   play.onclick=()=>{
    if(isCurrent){
     if(isSpotifyCurrent()){
      const action=isPlaying?'pauseSpotifyPlayback':'resumeSpotifyPlayback';
      window.LRMusicAccounts?.[action]?.().catch(error=>toast(error.message||'Spotify 播放控制失败'));
     }else if(isPlaying){audio.pause()}else{audio.play().catch(error=>toast(error.message||'歌曲播放失败'))}
     return;
    }
    playTrack({...track,kind:'account'});
   };
   row.append(meta,play);list.append(row);
  });
  const note=document.createElement('div');note.className='music-provider-track-count-note';
  note.textContent=provider==='spotify'?'使用 Spotify Premium 在 LOVE RECORD 内完整播放。':'使用 LOVE RECORD 内置 GD Studio 网易云线路获取音源，无需登录；个别歌曲可能受上游版权或可用性限制。';
  list.append(note);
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
  const urlId=String(x.url_id??x.urlId??x.play_id??x.remoteUrlId??trackId);
  const artists=Array.isArray(x.artist)?x.artist.map(v=>typeof v==='string'?v:(v?.name||v?.artist||'')).filter(Boolean).join(' / '):String(x.artist??x.singer??x.author??x.artists?.map?.(v=>v.name).join(' / ')??x.SingerName??'');
  return {id:trackId,remoteId:trackId,remoteUrlId:urlId,url_id:urlId,songId:String(x.songId??x.songid??x.song_id??''),title:String(x.name??x.title??x.songname??x.songName??x.SongName??'未知歌曲'),artist:artists,album:String(x.album??x.album_name??x.AlbumName??''),source:x.source||source,url:x.url||x.music_url||x.play_url||'',cover:x.pic||x.cover||x.pic_url||'',kind:'online'};
 }).filter(x=>x.title!=='未知歌曲'&&x.id);
}
async function apiJson(url,options={}){
 const original=new URL(url);
 const type=original.searchParams.get('types');
 const action=type==='search'?'search':type==='url'?'url':'';
 if(!action)throw new Error('不支持的音乐请求类型');
 const retries=Number.isInteger(options.retries)?options.retries:1;
 // Playback uses nested upstream calls (e.g. QQ song detail + vkey); give
 // the Vercel resolver more time than a normal search request.
 const timeoutMs=Number(options.timeoutMs)||(action==='url'?28000:20000);
 const requestedSource=String(original.searchParams.get('source')||'netease').toLowerCase();
 const defaultEndpoint=LEGACY_GD_SOURCES.has(requestedSource)?MUSIC_PROXY_API:(METING_SOURCES.has(requestedSource)?MUSIC_AGGREGATE_API:MUSIC_PROXY_API);
 const target=new URL(options.endpoint||defaultEndpoint);
 target.searchParams.set('action',action);
 for(const key of ['source','name','count','pages','id','br','title','artist']){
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
   if(data?.failedOver&&!fallbackNoticeShown){fallbackNoticeShown=true;toast('GD Studio 主线路暂时不可用，已尝试备用线路 ♡')}
   if(Array.isArray(data?.warnings)&&data.warnings.length){const names=data.warnings.map(x=>x.provider).filter(Boolean).join('、');if(names)toast('部分音乐平台暂时不可用，已显示其他来源结果：'+names)}
   if(!response.ok||data?.ok===false||data?.error){
    let detail=data?.error||data?.message||`音乐服务 HTTP ${response.status}`;
    if(Array.isArray(data?.failures)&&data.failures.length){
     const diagnostics=data.failures.slice(0,5).map(item=>[item.provider,item.error].filter(Boolean).join(': ')).join('；');
     if(diagnostics&&!String(detail).includes(diagnostics))detail=String(detail)+'｜平台诊断：'+diagnostics;
    }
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
 const fold=$('musicOnlineFold');if(fold)fold.open=true;
 box.hidden=false;list.innerHTML='<div class="music-empty">正在搜索音乐资源……</div>';$('musicOnlineCount').textContent='SEARCHING';btn.disabled=true;
 const selected=$('musicOnlineSource').value,sources=selected==='all'?['all']:[selected];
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

function extractOnlinePlayableUrl(data){
 return data?.url||data?.data?.url||data?.data?.play_url||data?.music_url||data?.data?.music_url||(typeof data==='string'?data:'');
}
function buildOnlineResolveRequest(t,id,bitrate){
 const u=new URL(MUSIC_API);
 u.searchParams.set('types','url');
 u.searchParams.set('source',t.source||'netease');
 u.searchParams.set('id',String(id));
 u.searchParams.set('br',String(bitrate));
 if(t.title)u.searchParams.set('title',t.title);
 if(t.artist)u.searchParams.set('artist',t.artist);
 return u.toString();
}
async function resolveOnline(t){
 const resolvedAt=Number(t.urlResolvedAt||0);
 if(t.url&&/^https?:\/\//i.test(t.url)&&resolvedAt>0&&Date.now()-resolvedAt<=15000)return t.url;
 const source=String(t.source||'netease').toLowerCase();
 const diagnostics=[];

 // Legacy-only sources still use GD Studio. NetEase and the supported
 // domestic catalogue providers resolve through the Vercel aggregate.
 if(LEGACY_GD_SOURCES.has(source)){
  const legacyId=String(t.remoteId||t.id||'').trim();
  if(!legacyId)throw new Error('缺少歌曲编号，请重新搜索后再试');
  for(const bitrate of ['320','192','128','740','999']){
   try{
    const data=await apiJson(buildOnlineResolveRequest(t,legacyId,bitrate),{endpoint:MUSIC_PROXY_API,timeoutMs:22000,retries:0});
    const playableUrl=extractOnlinePlayableUrl(data);
    if(playableUrl&&/^https?:\/\//i.test(playableUrl))return playableUrl;
    diagnostics.push('GD Studio '+bitrate+' 音质未返回播放地址');
   }catch(error){
    diagnostics.push('GD Studio '+(error?.status?'HTTP '+error.status+'：':'')+(error?.message||'请求失败'));
    // A blocked HTML/403 response will not be fixed by trying another bitrate.
    if([400,401,403,404,429].includes(Number(error?.status))||/HTML|验证页|数据格式无法识别/i.test(String(error?.message||'')))break;
   }
  }
 }

 // Aggregate providers use their provider-specific playback IDs.
 if(source==='netease'||!LEGACY_GD_SOURCES.has(source)){
  const aggregateIds=source==='kugou'
   ?[t.remoteId||t.id]
   :[t.remoteUrlId||t.url_id,t.remoteId||t.id];
  const uniqueIds=[...new Set(aggregateIds.map(value=>String(value||'').trim()).filter(Boolean))];
  for(const id of uniqueIds){
   try{
    const data=await apiJson(buildOnlineResolveRequest(t,id,320),{endpoint:MUSIC_AGGREGATE_API,timeoutMs:28000,retries:0});
    const playableUrl=extractOnlinePlayableUrl(data);
    if(playableUrl&&/^https?:\/\//i.test(playableUrl)){
     const resolvedSource=String(data?.source||'');
     if(data?.fallback&&resolvedSource){
      const providerNames={netease:'网易云',tencent:'QQ 音乐',kugou:'酷狗',kuwo:'酷我',baidu:'百度'};
      toast('原平台暂时无法播放，已自动切换到'+(providerNames[resolvedSource]||resolvedSource)+' ♡');
      t.playbackSource=resolvedSource;
     }
     return playableUrl;
    }
    diagnostics.push('聚合解析没有返回有效播放地址');
   }catch(error){
    diagnostics.push('聚合解析'+(error?.status?'HTTP '+error.status+'：':'：')+(error?.message||'请求失败'));
    if(Number(error?.status)===429)throw error;
   }
  }
 }

 throw new Error('没有取得有效音源。'+diagnostics.slice(0,4).join('；'));
}
function normalizeEmbedText(value){return String(value||'').normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'')}
function officialEmbedConfig(track){
 const source=String(track?.source||track?.provider||'').toLowerCase();
 if(source==='netease'){
  const id=String(track.remoteId||track.id||'').trim();
  if(!/^\d+$/.test(id))return null;
  return {provider:'netease',label:'网易云音乐',id,src:`https://music.163.com/outchain/player?type=2&id=${encodeURIComponent(id)}&auto=0&height=66`,open:`https://music.163.com/song?id=${encodeURIComponent(id)}`,height:86};
 }
 if(source==='tencent'){
  const id=String(track.songId||'').trim();
  if(!/^\d+$/.test(id))return null;
  return {provider:'tencent',label:'QQ音乐',id,src:`https://i.y.qq.com/n2/m/outchain/player/index.html?songid=${encodeURIComponent(id)}&songtype=0`,open:`https://y.qq.com/n/ryqq/songDetail/${encodeURIComponent(track.remoteId||track.id||'')}`,height:86};
 }
 return null;
}
async function searchForOfficialEmbed(provider,track){
 const keyword=[track.title,track.artist].filter(Boolean).join(' ').trim();
 if(!keyword)return null;
 const u=new URL(MUSIC_API);u.searchParams.set('types','search');u.searchParams.set('source',provider);u.searchParams.set('name',keyword);u.searchParams.set('count','10');u.searchParams.set('pages','1');
 const data=await apiJson(u.toString(),{endpoint:MUSIC_AGGREGATE_API,timeoutMs:14000,retries:0});
 const wantedTitle=normalizeEmbedText(track.title),wantedArtist=normalizeEmbedText(track.artist);
 const candidates=normalizeList(data,provider).map(item=>{
  const title=normalizeEmbedText(item.title),artist=normalizeEmbedText(item.artist);
  const titleScore=title===wantedTitle?3:(title.includes(wantedTitle)||wantedTitle.includes(title)?1:0);
  const artistScore=!wantedArtist||!artist?1:(artist===wantedArtist||artist.includes(wantedArtist)||wantedArtist.includes(artist)?2:0);
  return {item,score:titleScore+artistScore};
 }).filter(x=>x.score>=4).sort((a,b)=>b.score-a.score);
 for(const candidate of candidates){const config=officialEmbedConfig(candidate.item);if(config)return config;}
 return null;
}
async function findOfficialEmbedFallback(track){
 const source=String(track?.source||track?.provider||'').toLowerCase();
 const direct=officialEmbedConfig(track);if(direct)return direct;
 // Chinese-market fallback: use only the domestic platforms that expose a
 // share/embed player. No YouTube or forced direct-stream extraction.
 const providers=source==='tencent'?['tencent','netease']:['netease','tencent'];
 for(const provider of providers){
  try{const config=await searchForOfficialEmbed(provider,track);if(config)return config;}catch(error){console.warn('[LOVE RECORD MUSIC] official embed lookup failed:',provider,error)}
 }
 return null;
}
function showOfficialProviderEmbed(config,track){
 const mount=$('musicProviderPlayer');if(!mount)return false;
 mount.replaceChildren();
 const heading=document.createElement('div');heading.className='music-provider-embed-heading';
 const name=document.createElement('strong');name.textContent=config.label+' · 平台分享播放器';
 const hint=document.createElement('span');hint.textContent='请在播放器内点击播放';heading.append(name,hint);
 const iframe=document.createElement('iframe');iframe.title=(track?.title||'音乐')+' - '+config.label+'播放器';iframe.src=config.src;iframe.width='100%';iframe.height=String(config.height||86);iframe.loading='eager';iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.setAttribute('frameborder','0');iframe.setAttribute('allowfullscreen','');
 const open=document.createElement('a');open.className='music-provider-embed-open';open.href=config.open;open.target='_blank';open.rel='noopener noreferrer';open.textContent='播放器无法显示？打开'+config.label+'歌曲页面';
 const note=document.createElement('p');note.className='music-provider-embed-note';note.textContent='播放、音量和进度由音乐平台控制；部分歌曲可能受版权或地区限制。';
 mount.append(heading,iframe,open,note);mount.hidden=false;$('musicPlaybackView')?.classList.add('has-official-embed');
 return true;
}
async function activateOfficialEmbedFallback(track,requestId){
 if(!track||requestId!==playRequestId||track._officialEmbedTried)return false;
 track._officialEmbedTried=true;
 const lookupTrack=track.kind==='account'&&track.provider==='netease'?{...track,source:'netease',remoteId:track.remoteId||track.id}:track;
 let config=null;
 try{config=await findOfficialEmbedFallback(lookupTrack)}catch(error){console.warn('[LOVE RECORD MUSIC] official player fallback failed:',error)}
 if(!config||requestId!==playRequestId)return false;
 audio.pause();audio.removeAttribute('src');audio.load();
 current.playbackMode='official-embed';current.embedProvider=config.provider;current.url='';current.urlResolvedAt=0;
 if(!showOfficialProviderEmbed(config,current))return false;
 await saveState();setButtons();renderLocal();
 toast('原生音源暂不可用，已切换到'+config.label+'播放器');
 return true;
}
async function playTrack(t){
 const requestId=++playRequestId;
 try{
  if(isSpotifyCurrent()&&!(t?.kind==='account'&&t.provider==='spotify'))window.LRMusicAccounts?.pauseSpotifyPlayback?.().catch(()=>{});
  audio.pause();
  clearProviderPlayer();
  if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}
  current={...t,_officialEmbedTried:false};
  updateLabels(current);showPlayerView();
  if(current.kind==='account'&&current.provider==='spotify'){
   const spotify=window.LRMusicAccounts;
   if(!spotify?.playSpotifyTrack)throw new Error('Spotify 播放模块尚未准备好，请刷新页面后重试');
   spotifyPlaybackState=null;showSpotifyPlayerNote('SPOTIFY CONNECT · 正在连接 LOVE RECORD 播放器…');
   await spotify.playSpotifyTrack(current.remoteId||current.id);
   if(requestId!==playRequestId)return;
   await saveState();renderLocal();
   const state=await spotify.getSpotifyState?.();if(state)spotifyPlaybackState={paused:!!state.paused,position:Number(state.position||0),duration:Number(state.duration||0),volume:Number(state.volume||0.85),track:state.track_window?.current_track?{id:state.track_window.current_track.id,name:state.track_window.current_track.name,artist:(state.track_window.current_track.artists||[]).map(a=>a.name).join(' / '),album:state.track_window.current_track.album?.name||'',cover:state.track_window.current_track.album?.images?.[0]?.url||''}:null};
   showSpotifyPlayerNote('SPOTIFY CONNECT · 完整歌曲由你的 Premium 账号播放');
   setButtons();await loadLyricsForCurrent();return;
  }
  if(current.kind==='account'&&current.provider==='netease'){
   // Old NetEase favorites already imported into My Library remain playable
   // without a NetEase account by resolving their track IDs through GD Studio.
   toast('正在通过内置音乐服务获取网易云播放地址……');
   const trackId=current.remoteId||current.id;
   const playableUrl=await resolveOnline({...current,kind:'online',source:'netease',id:trackId,remoteId:trackId,url:current.url||'',urlResolvedAt:Number(current.urlResolvedAt||0)});
   if(requestId!==playRequestId)return;
   current.url=playableUrl;current.urlResolvedAt=Date.now();
   audio.removeAttribute('crossorigin');audio.src=playableUrl;
  }else if(current.kind!=='online'){
   if(!current.blob)throw new Error('本地音频文件没有读取到，请重新上传这首歌');
   objectUrl=URL.createObjectURL(current.blob);audio.src=objectUrl;
  }else{
   toast('正在获取播放地址……');
   const playableUrl=await resolveOnline(current);
   if(requestId!==playRequestId)return;
   await rememberResolvedOnlineUrl(current,playableUrl);
   if(requestId!==playRequestId)return;
   // Do not set crossOrigin here: direct audio playback does not require CORS,
   // and forcing anonymous CORS can make otherwise playable streams fail.
   audio.removeAttribute('crossorigin');
   audio.src=playableUrl;
  }
  if(requestId!==playRequestId)return;
  audio.load();updateLabels(current);await saveState();
  await audio.play();
  if(requestId!==playRequestId)return;
  setButtons();renderLocal();await loadLyricsForCurrent();
 }catch(error){
  if(requestId!==playRequestId)return;
  showPlayerView();audio.pause();
  const message=error?.message||String(error);
  if(isSpotifyCurrent())showSpotifyPlayerNote('SPOTIFY · '+message);
  const canEmbedFallback=(current?.kind==='online'||(current?.kind==='account'&&current.provider==='netease'))&&error?.name!=='NotAllowedError';
  if(canEmbedFallback){
   const embedded=await activateOfficialEmbedFallback(current,requestId);
   if(embedded){await loadLyricsForCurrent();return;}
  }
  if(error?.name==='NotAllowedError'||/user didn't interact|not allowed to start/i.test(message)){
   toast('浏览器需要确认播放，请再点一次播放键。');
  }else{
   toast('暂时无法播放：'+message);
  }
  setButtons();await loadLyricsForCurrent();
 }
}
function toggle(){
 if(current?.playbackMode==='official-embed'){toast('请使用下方音乐平台播放器的播放控制');return}
 if(isSpotifyCurrent()){
  const spotify=window.LRMusicAccounts;if(!spotify){toast('Spotify 播放模块尚未准备好');return}
  const sameTrack=spotifyPlaybackState?.track?.id===String(current.remoteId||current.id);
  const action=spotifyPlaybackState&&!spotifyPlaybackState.paused?spotify.pauseSpotifyPlayback():sameTrack?spotify.resumeSpotifyPlayback():spotify.playSpotifyTrack(current.remoteId||current.id);
  Promise.resolve(action).then(()=>spotify.getSpotifyState?.()).catch(error=>{showSpotifyPlayerNote('SPOTIFY · '+(error?.message||'播放失败'));toast(error?.message||'Spotify 播放失败')});return;
 }
 if(!current){if(tracks[0])playTrack(tracks[0].kind==='online'?tracks[0]:{...tracks[0],kind:'local'});else if(queue.length)next();else toast('请先添加或搜索歌曲');return}
 if(audio.paused){
  const expiredOnline=current.kind==='online'&&(!audio.src||!current.url||Date.now()-Number(current.urlResolvedAt||0)>15000);
  const expiredNetease=current.kind==='account'&&current.provider==='netease'&&(!current.url||Date.now()-Number(current.urlResolvedAt||0)>15000);
  if(expiredOnline||expiredNetease){playTrack(current);return}
  audio.play().then(setButtons).catch(error=>{
   if((current?.kind==='online'&&(audio.error?.code===4||error?.name==='NotSupportedError'))||(current?.kind==='account'&&current.provider==='netease'&&(audio.error?.code===4||error?.name==='NotSupportedError'))||expiredNetease){current.url='';current.urlResolvedAt=0;audio.removeAttribute('src');playTrack(current)}
   else if(error?.name==='NotAllowedError')toast('浏览器需要确认播放，请再点一次播放键');
   else toast('播放失败：'+(error?.message||'请稍后重试'));
  });
 }else audio.pause();
}
function addFiles(files){return (async()=>{let count=0;for(const f of [...files]){if(!f.type.startsWith('audio/'))continue;const id='track-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);await put({id,title:f.name.replace(/\.[^.]+$/,''),artist:'',blob:f,mime:f.type,size:f.size,added:Date.now(),duration:0});count++}await all();toast('已添加 '+count+' 首本地歌曲 ♡')})()}
async function addSelected(){const ids=[...document.querySelectorAll('.music-result-check:checked')].map(x=>Number(x.dataset.index));if(!ids.length){toast('请先勾选歌曲');return}const chosen=ids.map(i=>onlineResults[i]).filter(Boolean);let added=0;for(const t of chosen){const key='online-'+t.source+'-'+t.id;const saved={id:key,remoteId:t.remoteId||t.id,remoteUrlId:t.remoteUrlId||t.url_id||t.id,songId:t.songId||'',title:t.title,artist:t.artist||'',album:t.album||'',source:t.source,url:t.url||'',kind:'online',added:Date.now()};const exists=tracks.some(x=>x.id===key);if(!exists){await put(saved);added++}if(!queue.some(x=>x.kind==='online'&&x.source===t.source&&String(x.id)===String(t.id)))queue.push({...t,kind:'online'})}await all();await saveState();$('musicSelectAll').checked=false;document.querySelectorAll('.music-result-check').forEach(x=>x.checked=false);toast('已加入我的歌单 '+added+' 首，并加入播放队列 ♡');if(!current&&queue.length)next();}
function next(){if(isSpotifyCurrent()){window.LRMusicAccounts?.nextSpotifyTrack?.().catch(error=>toast(error.message||'Spotify 无法切换下一首'));return}if(queue.length){let t=queue.shift();if(t.kind==='local'){const found=tracks.find(x=>x.id===t.id);if(found)t={...found,kind:'local'}}history.push(current);saveState();if(t?.blob||t?.kind==='online'||t?.kind==='account')playTrack(t);else next();return}if(current?.kind==='local'&&tracks.length){const i=tracks.findIndex(t=>t.id===current.id);playTrack({...tracks[(i+1)%tracks.length],kind:'local'});return}audio.pause();toast('播放队列已结束')}
function prev(){if(isSpotifyCurrent()){window.LRMusicAccounts?.previousSpotifyTrack?.().catch(error=>toast(error.message||'Spotify 无法切换上一首'));return}if(audio.currentTime>3){audio.currentTime=0;return}const t=history.pop();if(t)playTrack(t);else if(current?.kind==='local'&&tracks.length){const i=tracks.findIndex(x=>x.id===current.id);playTrack({...tracks[(i-1+tracks.length)%tracks.length],kind:'local'})}}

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
function safeMusicContactMeta(id){
 try{if(typeof window.chatMeta==='function')return window.chatMeta(String(id))||{}}catch{}
 try{
  const all=JSON.parse(localStorage.getItem('love-record-chat-meta-v2')||localStorage.getItem('love-record-chat-meta-v1')||'{}')||{};
  return all[String(id)]||{};
 }catch{return {}}
}
function readPeopleForMusic(){
 let people=[];
 try{const host=window.LRGroupChatHost;if(host&&typeof host.getPeople==='function')people=host.getPeople()}catch{}
 try{if(!people.length&&typeof state!=='undefined'&&Array.isArray(state.people))people=state.people}catch{}
 if(!people.length){try{const saved=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');if(Array.isArray(saved.people))people=saved.people}catch{}}
 let ids=[];
 try{if(typeof readChatContacts==='function')ids=readChatContacts()}catch{}
 if(!Array.isArray(ids)||!ids.length){try{const savedIds=JSON.parse(localStorage.getItem('love-record-chat-contacts-v2')||'[]');if(Array.isArray(savedIds))ids=savedIds}catch{}}
 const idSet=new Set((Array.isArray(ids)?ids:[]).map(String));
 return people.filter(p=>p&&p.id!=null&&(!idSet.size||idSet.has(String(p.id)))).map(p=>{
  const meta=safeMusicContactMeta(p.id);
  return {id:String(p.id),name:meta.remark||p.name||'未命名联系人',role:p.role||p.personality||p.persona||'联系人',avatar:meta.avatar||p.avatar||''};
 });
}
function readSelfPersonasForMusic(){
 try{const host=window.LRGroupChatHost;if(host&&typeof host.getSelfPersonas==='function'){const list=host.getSelfPersonas();if(Array.isArray(list))return list}}catch{}
 try{if(typeof state!=='undefined'&&Array.isArray(state.selfPersonas))return state.selfPersonas}catch{}
 try{const saved=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');if(Array.isArray(saved.selfPersonas))return saved.selfPersonas}catch{}
 return [];
}
function selectedMusicPersona(){
 const list=readSelfPersonasForMusic();
 return list.find(p=>String(p.id)===String(togetherConfig.selfPersonaId||''))||null;
}
function defaultMusicPersonaId(){
 if(togetherConfig.selfPersonaId&&readSelfPersonasForMusic().some(p=>String(p.id)===String(togetherConfig.selfPersonaId)))return String(togetherConfig.selfPersonaId);
 try{
  const host=window.LRGroupChatHost,activeId=host?.getActiveChatContactId?.(),meta=activeId?host?.getChatMeta?.(activeId):null;
  if(meta?.personaId&&readSelfPersonasForMusic().some(p=>String(p.id)===String(meta.personaId)))return String(meta.personaId);
 }catch{}
 const list=readSelfPersonasForMusic();return list.length===1?String(list[0].id):'';
}
function getMusicUserName(){
 const persona=selectedMusicPersona();if(persona?.name)return String(persona.name).trim()||'我';
 try{if(typeof state!=='undefined'&&state.name)return String(state.name).trim()||'我'}catch{}
 try{const saved=JSON.parse(localStorage.getItem('yanyan-love-settings-v5')||'{}');if(saved.name)return String(saved.name).trim()||'我'}catch{}
 return '我';
}
async function readPersonaAvatar(persona){
 if(!persona)return '';
 const direct=persona.avatar||persona.photo||persona.image||persona.profileImage||'';
 if(direct)return String(direct);
 try{await window.__lrChatStorageReady?.catch?.(()=>{});const ref=await window.LRChatImageAssets?.readReference?.('self:'+String(persona.id||''));if(typeof ref==='string'&&ref)return ref}catch{}
 return '';
}
async function readContactReferenceAvatar(person){
 if(!person)return '';
 try{await window.__lrChatStorageReady?.catch?.(()=>{});const ref=await window.LRChatImageAssets?.readReference?.(String(person.id));if(typeof ref==='string'&&ref)return ref}catch{}
 return '';
}
function fillListeningAvatar(node,src,fallback){
 if(!node)return;node.replaceChildren();
 if(src){const img=document.createElement('img');img.src=src;img.alt='';img.loading='lazy';node.append(img)}
 else node.textContent=String(fallback||'♡').trim().slice(0,1)||'♡';
}
function makeListeningAvatarButton(type,src,fallback,label){
 const button=document.createElement('button');button.type='button';button.className='listening-avatar-button';button.setAttribute('aria-label',label);
 const avatar=document.createElement('span');avatar.className='listening-avatar '+(type==='self'?'listening-you':'listening-them');fillListeningAvatar(avatar,src,fallback);
 const hint=document.createElement('span');hint.className='listening-avatar-edit';hint.textContent='✎';button.append(avatar,hint);
 button.addEventListener('click',()=>openTogetherProfileModal(type));return button;
}
function renderTogetherPicker(){
 const box=$('musicTogetherContacts');if(!box)return;
 const people=readPeopleForMusic();box.innerHTML='';
 if(!people.length){box.innerHTML='<div class="listening-empty"><span>♡</span><strong>还没有可以邀请的人</strong><small>先去「联系人」添加一位角色，再回来和 TA 一起听歌吧。</small></div>';return}
 people.forEach(p=>{
  const label=document.createElement('label');label.className='music-together-contact listening-contact';
  const avatar=document.createElement('span');avatar.className='music-together-avatar listening-contact-avatar';fillListeningAvatar(avatar,p.avatar,(p.name||'♡').slice(0,1));
  const info=document.createElement('span');info.className='listening-contact-info';
  const strong=document.createElement('strong');strong.textContent=p.name;
  const small=document.createElement('small');small.textContent=p.role;
  info.append(strong,small);
  const check=document.createElement('input');check.type='radio';check.name='musicTogetherPerson';check.value=p.id;check.checked=togetherIds.map(String).includes(p.id);
  label.append(avatar,info,check);box.append(label);
 });
 const summary=$('musicTogetherSelfSummary');if(summary)summary.textContent='以「'+getMusicUserName()+'」的身份进入听歌房间';
}
function appendListeningMessage(list,entry){
 const row=document.createElement('div');row.className='listening-chat-message '+(entry.role==='user'?'is-user':'is-character');
 const bubble=document.createElement('div');bubble.className='listening-chat-bubble';bubble.textContent=String(entry.text||'');
 const time=document.createElement('time');time.textContent=new Date(Number(entry.time)||Date.now()).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
 row.append(bubble,time);list.append(row);
}
function renderTogetherActive(){
 const box=$('musicTogetherActive'),buttonText=$('musicTogetherButtonText');
 if(!box)return;box.innerHTML='';
 const people=readPeopleForMusic(),person=people.find(p=>togetherIds.map(String).includes(p.id));
 if(!person){box.hidden=true;if(buttonText)buttonText.textContent='邀请 TA 进入听歌房间';return}
 box.hidden=false;if(buttonText)buttonText.textContent='更换一起听的对象';
 const persona=selectedMusicPersona(),myName=getMusicUserName();
 const pair=document.createElement('div');pair.className='listening-pair';
 const you=document.createElement('div');you.className='listening-person';
 const youAvatar=makeListeningAvatarButton('self',togetherConfig.selfAvatar,myName,'更换我的头像或自设');
 const youName=document.createElement('strong');youName.textContent=myName;you.append(youAvatar,youName);
 const center=document.createElement('div');center.className='listening-heart-center';center.innerHTML='<span>♡</span><i></i>';
 const them=document.createElement('div');them.className='listening-person';
 const hasContactOverride=togetherConfig.syncContactAvatar===false&&String(togetherConfig.contactAvatarForId||'')===person.id&&togetherConfig.contactAvatar;
 const contactSrc=hasContactOverride?togetherConfig.contactAvatar:person.avatar;
 const themAvatar=makeListeningAvatarButton('contact',contactSrc,'♡','更换 TA 的听歌房间头像');
 const themName=document.createElement('strong');themName.textContent=person.name;them.append(themAvatar,themName);
 pair.append(you,center,them);box.append(pair);
 // Persona/contact reference images are fetched from the same image stores as the app's editors.
 const selfAvatarNode=youAvatar.querySelector('.listening-avatar');
 if(!togetherConfig.selfAvatar&&persona)readPersonaAvatar(persona).then(src=>{if(src&&selfAvatarNode?.isConnected)fillListeningAvatar(selfAvatarNode,src,myName)});
 const contactAvatarNode=themAvatar.querySelector('.listening-avatar');
 if(!hasContactOverride&&!person.avatar)readContactReferenceAvatar(person).then(src=>{if(src&&contactAvatarNode?.isConnected)fillListeningAvatar(contactAvatarNode,src,person.name)});
 const status=document.createElement('div');status.className='listening-room-status';status.id='listeningRoomStatus';
 const playing=!!(audio&&!audio.paused);
 status.innerHTML='<span class="listening-live-dots"><i></i><i></i><i></i></span><span id="listeningRoomStatusText">'+(playing?'这首歌正在播放，你们一起听着 ♡':'房间已准备好，按下播放键开始听歌 ♡')+'</span>';
 box.append(status);
 const song=document.createElement('div');song.className='listening-room-song';song.id='listeningRoomSong';
 song.textContent=current?`${current.title||'正在播放'}${current.artist?' · '+current.artist:''}`:'等待一首歌开始';box.append(song);
 const progress=document.createElement('div');progress.className='listening-room-progress';progress.innerHTML='<i id="listeningRoomProgressFill"></i>';box.append(progress);
 const actions=document.createElement('div');actions.className='listening-room-actions';
 const change=document.createElement('button');change.type='button';change.textContent='更换 TA';change.onclick=()=>openTogetherModal();
 const profile=document.createElement('button');profile.type='button';profile.textContent='自设与头像';profile.onclick=()=>openTogetherProfileModal('self');
 const stop=document.createElement('button');stop.type='button';stop.textContent='结束一起听';stop.onclick=()=>{togetherIds=[];togetherMessages=[];saveTogether();renderTogetherActive();toast('已结束你们的听歌时光')};
 actions.append(change,profile,stop);box.append(actions);
 const chatPanel=document.createElement('section');chatPanel.className='listening-chat-panel';
 const chatHeading=document.createElement('div');chatHeading.className='listening-chat-heading';
 const chatTitle=document.createElement('strong');chatTitle.textContent='和 '+person.name+' 说说话';
 const chatSub=document.createElement('span');chatSub.textContent='让这首歌成为你们的共同话题';chatHeading.append(chatTitle,chatSub);chatPanel.append(chatHeading);
 const timeline=document.createElement('div');timeline.className='listening-chat-timeline';timeline.id='musicTogetherChatTimeline';
 if(!togetherMessages.length){const empty=document.createElement('div');empty.className='listening-chat-empty';empty.textContent='点一颗心，或告诉 TA 这首歌让你想起了什么。';timeline.append(empty)}
 else togetherMessages.slice(-24).forEach(entry=>appendListeningMessage(timeline,entry));
 chatPanel.append(timeline);
 const quickWrap=document.createElement('div');quickWrap.className='listening-quick-wrap';
 const quickLabel=document.createElement('div');quickLabel.className='listening-quick-label';quickLabel.textContent='一键互动 · 选一句告诉 TA';quickWrap.append(quickLabel);
 const quickGroups=[
  {name:'甜蜜',icon:'♡',phrases:['想你了','抱抱我','亲亲我','牵一下手','让我靠一会儿']},
  {name:'分享',icon:'♪',phrases:['这首歌送给你','这句歌词好像我们','今天有件事想告诉你','猜猜我想到谁了','你最喜欢哪一句？']},
  {name:'关心',icon:'✦',phrases:['今天累不累？','今天辛苦啦','记得好好休息','现在心情怎么样？','想听你说说今天']},
  {name:'浪漫',icon:'☾',phrases:['陪我听完整首歌','想和你一起看日落','给我一句晚安','如果现在见面就好了','说说你最喜欢我的地方']}
 ];
 const categoryBar=document.createElement('div');categoryBar.className='listening-quick-categories';
 quickGroups.forEach(group=>{const tab=document.createElement('button');tab.type='button';tab.className='listening-quick-category'+(togetherQuickCategory===group.name?' is-active':'');tab.textContent=group.icon+' '+group.name;tab.setAttribute('aria-pressed',String(togetherQuickCategory===group.name));tab.onclick=()=>{togetherQuickCategory=group.name;renderTogetherActive()};categoryBar.append(tab)});
 quickWrap.append(categoryBar);
 const phraseRow=document.createElement('div');phraseRow.className='listening-quick-phrases';
 const activeGroup=quickGroups.find(group=>group.name===togetherQuickCategory)||quickGroups[0];
 activeGroup.phrases.forEach(text=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=togetherReplyBusy;b.onclick=()=>sendTogetherMessage(text);phraseRow.append(b)});
 quickWrap.append(phraseRow);chatPanel.append(quickWrap);
 const form=document.createElement('form');form.className='listening-chat-composer';
 const input=document.createElement('input');input.id='musicTogetherMessageInput';input.maxLength=300;input.placeholder='写一句话给 TA…';input.autocomplete='off';input.disabled=togetherReplyBusy;
 const send=document.createElement('button');send.type='submit';send.textContent=togetherReplyBusy?'…':'发送';send.disabled=togetherReplyBusy;
 form.append(input,send);form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(!text)return;input.value='';sendTogetherMessage(text)};chatPanel.append(form);
 const notice=document.createElement('div');notice.className='listening-chat-notice';
 const noticeText=document.createElement('span');noticeText.textContent=togetherRoomNotice||'TA 会根据联系人设定和你们的聊天背景回应。';notice.append(noticeText);
 if(togetherRetryMessageId&&!togetherReplyBusy){const retry=document.createElement('button');retry.type='button';retry.className='listening-chat-retry';retry.textContent='重试上一句';retry.onclick=retryTogetherReply;notice.append(retry)}
 chatPanel.append(notice);
 box.append(chatPanel);
 if(timeline.scrollHeight>timeline.clientHeight)timeline.scrollTop=timeline.scrollHeight;
 updateTogetherPlaybackStatus();
}
function updateTogetherPlaybackStatus(){
 const status=$('listeningRoomStatusText');if(status)status.textContent=audio&&!audio.paused?'这首歌正在播放，你们一起听着 ♡':'房间已准备好，按下播放键开始听歌 ♡';
 const song=$('listeningRoomSong');if(song)song.textContent=current?`${current.title||'正在播放'}${current.artist?' · '+current.artist:''}`:'等待一首歌开始';
 const fill=$('listeningRoomProgressFill');if(fill){const ratio=audio&&Number.isFinite(audio.duration)&&audio.duration>0?audio.currentTime/audio.duration:0;fill.style.width=Math.max(0,Math.min(100,ratio*100))+'%'}
}
async function saveTogetherConfig(){
 try{if(db)await req(db.transaction(META,'readwrite').objectStore(META).put({key:'togetherConfig',config:togetherConfig}))}catch(error){console.warn('[LOVE RECORD MUSIC] together profile save failed:',error)}
}
async function saveTogetherRoomMessages(){
 const id=String(togetherIds[0]||'');if(!id)return;
 togetherMessages=togetherMessages.slice(-60);
 try{if(db)await req(db.transaction(META,'readwrite').objectStore(META).put({key:'togetherRoomMessages:'+id,messages:togetherMessages}))}catch(error){console.warn('[LOVE RECORD MUSIC] together messages save failed:',error)}
}
async function loadTogetherRoomMessages(id){
 togetherMessages=[];togetherRoomNotice='';togetherRetryMessageId='';if(!id||!db)return;
 try{const saved=await req(db.transaction(META).objectStore(META).get('togetherRoomMessages:'+String(id)));if(Array.isArray(saved?.messages))togetherMessages=saved.messages.slice(-60)}catch{}
 const last=togetherMessages[togetherMessages.length-1];
 if(last?.role==='user'){if(!last.id)last.id='listening-retry-'+String(last.time||Date.now());togetherRetryMessageId=String(last.id)}
}
async function compressTogetherAvatar(file){
 if(!file||!file.type.startsWith('image/'))throw new Error('请选择图片文件');
 const url=URL.createObjectURL(file);
 try{return await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{try{const scale=Math.min(1,640/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.84))}catch(e){reject(e)}finally{URL.revokeObjectURL(url)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('图片读取失败'))};img.src=url})}catch(error){URL.revokeObjectURL(url);throw error}
}
let profileDraftSelfAvatar='',profileDraftContactAvatar='',profileDraftSyncContact=true,profileContactTargetId='';
function setProfilePreview(id,src,fallback){const box=$(id);if(!box)return;box.replaceChildren();if(src){const img=document.createElement('img');img.src=src;img.alt='头像预览';box.append(img)}else box.textContent=(fallback||'♡').slice(0,1)}
async function profilePreviewForPersona(id){if(profileDraftSelfAvatar)return profileDraftSelfAvatar;const p=readSelfPersonasForMusic().find(x=>String(x.id)===String(id));return await readPersonaAvatar(p)}
async function profilePreviewForContact(){if(!profileDraftSyncContact&&profileDraftContactAvatar)return profileDraftContactAvatar;const p=readPeopleForMusic().find(x=>String(x.id)===String(profileContactTargetId||togetherIds[0]||''));if(!p)return '';if(p.avatar)return p.avatar;return await readContactReferenceAvatar(p)}
async function refreshTogetherProfilePreviews(){
 const selfSelect=$('musicTogetherSelfPersonaSelect');const personaId=selfSelect?.value||'';
 setProfilePreview('musicTogetherSelfAvatarPreview',await profilePreviewForPersona(personaId),readSelfPersonasForMusic().find(x=>String(x.id)===String(personaId))?.name||getMusicUserName());
 const person=readPeopleForMusic().find(p=>String(p.id)===String(profileContactTargetId||togetherIds[0]||''));
 setProfilePreview('musicTogetherContactAvatarPreview',await profilePreviewForContact(),person?.name||'TA');
 const label=$('musicTogetherContactAvatarMode');if(label)label.textContent=profileDraftSyncContact?'正在同步聊天联系人头像':'使用听歌房间单独头像';
}
function openTogetherProfileModal(focus='self'){
 const modal=$('musicTogetherProfileModal');if(!modal)return;
 const selectedRadio=$('musicTogetherContacts')?.querySelector('input[name="musicTogetherPerson"]:checked');
 profileContactTargetId=String(selectedRadio?.value||togetherIds[0]||'');
 const select=$('musicTogetherSelfPersonaSelect');if(select){const list=readSelfPersonasForMusic();select.innerHTML='<option value="">默认自己</option>'+list.map(p=>'<option value="'+escapeHtml(String(p.id))+'">'+escapeHtml(p.name||'未命名自设')+'</option>').join('');select.value=defaultMusicPersonaId()||''}
 profileDraftSelfAvatar=togetherConfig.selfAvatar||'';
 const hasSavedContactAvatar=togetherConfig.syncContactAvatar===false&&String(togetherConfig.contactAvatarForId||'')===profileContactTargetId&&!!togetherConfig.contactAvatar;
 profileDraftContactAvatar=hasSavedContactAvatar?togetherConfig.contactAvatar||'':'';profileDraftSyncContact=!hasSavedContactAvatar;
 modal.hidden=false;document.body.classList.add('music-listening-modal-open');refreshTogetherProfilePreviews();
 const title=$('musicTogetherProfileTitle');if(title)title.textContent=focus==='contact'?'更换 TA 的头像':'设置我的自设与头像';
}
function closeTogetherProfileModal(){const modal=$('musicTogetherProfileModal');if(modal)modal.hidden=true;if($('musicTogetherModal')?.hidden)document.body.classList.remove('music-listening-modal-open')}
async function saveTogetherProfile(){
 const selfSelect=$('musicTogetherSelfPersonaSelect');
 togetherConfig={...togetherConfig,selfPersonaId:String(selfSelect?.value||''),selfAvatar:profileDraftSelfAvatar||'',contactAvatar:profileDraftContactAvatar||'',contactAvatarForId:profileContactTargetId||'',syncContactAvatar:!!profileDraftSyncContact};
 await saveTogetherConfig();closeTogetherProfileModal();renderTogetherActive();renderTogetherPicker();toast('听歌房间资料已更新 ♡');
}
function formatListeningWait(seconds){
 const value=Math.max(0,Math.round(Number(seconds)||0));if(!value)return '';
 if(value>=3600){const hours=Math.floor(value/3600),minutes=Math.floor((value%3600)/60);return `约 ${hours} 小时${minutes?` ${minutes} 分钟`:''}后可再试`}
 if(value>=60)return `约 ${Math.ceil(value/60)} 分钟后可再试`;
 return `约 ${value} 秒后可再试`;
}
function describeListeningApiError(status,data,raw){
 const nested=data?.error;
 const message=String((typeof nested==='string'?nested:nested?.message)||data?.message||data?.error_description||raw||`HTTP ${status}`).trim();
 const details=[message,raw];try{details.push(JSON.stringify(data||{}))}catch{}
 const searchable=details.join(' '),lower=searchable.toLowerCase();
 const waitMatch=searchable.match(/(?:try again in|retry(?:\s+after|\s+in)?|retryDelay["']?\s*[:=]\s*["']?)\s*(\d+(?:\.\d+)?)\s*s(?:ec(?:ond)?s?)?/i);
 const waitHint=waitMatch?formatListeningWait(waitMatch[1]):'';
 if(status===429||/resource_exhausted|quota|rate.?limit|too many requests|exceeded.{0,30}(?:limit|quota)|requests per minute|tokens per minute/i.test(lower)){
  return `AI 服务商提示：当前模型的额度或请求频率已达到上限。${waitHint?`服务方提示${waitHint}。`:''}这不是一起听房间故障。请检查 API 配额/限流，或切换到有可用额度的模型或 Key；恢复后可点击「重试上一句」。`;
 }
 if(status===401)return 'API Key 未通过验证（HTTP 401）。请到 LOVE RECORD 的 API 设置检查 Key 是否正确、是否仍有效。';
 if(status===403)return '当前 API Key 没有访问这个模型的权限（HTTP 403）。请检查模型权限或更换可用模型。';
 if(status===404)return '找不到 API 接口或模型（HTTP 404）。请检查 API 地址末尾和模型名称。';
 if(status>=500)return `AI 服务商暂时发生故障（HTTP ${status}）。请稍后重试；原消息已保留。`;
 return message.length>260?message.slice(0,260)+'…':message;
}
async function requestTogetherCharacterReply(person,roomHistory){
 const host=window.LRGroupChatHost,api=host?.getApiConfig?.()||{};
 const apiBase=String(api.apiBase||'').trim().replace(/\/+$/,''),apiKey=String(api.apiKey||'').trim(),model=String(api.apiModel||'').trim();
 if(!apiBase||!model)throw new Error('请先在 LOVE RECORD 的 API 设置中填写 API 地址和模型名称');
 const sourcePeople=host?.getPeople?.()||[],character=sourcePeople.find(p=>String(p.id)===String(person.id))||{};
 const persona=selectedMusicPersona();
 const normalThreads=host?.getChatThreads?.()||{},recent=Array.isArray(normalThreads[person.id])?normalThreads[person.id].slice(-8):[];
 const characterProfile=[character.role,character.personality||character.persona,character.appearance,character.speech,character.background,character.instructions].filter(Boolean).join('\n');
 const selfProfile=persona?[persona.name,persona.role,persona.persona||persona.personality,persona.background].filter(Boolean).join('\n'):`用户称呼：${getMusicUserName()}`;
 const song=current?`${current.title}${current.artist?' - '+current.artist:''}`:'暂时没有播放歌曲';
 const recentReplies=roomHistory.filter(m=>m?.role==='assistant').slice(-3).map(m=>String(m.text||'').trim()).filter(Boolean);
 const antiRepeat=recentReplies.length?`\n最近你已经说过：${recentReplies.join('；').slice(0,260)}。请换一种自然表达，不要重复。`:'';
 const system=`你正在 LOVE RECORD 的「一起听」房间里与用户聊天。请以联系人「${person.name}」本人的身份、性格和关系自然回应，不提及 AI 或系统。
角色设定：\n${characterProfile||'保持联系人原本的性格和说话方式'}
用户自设：\n${selfProfile}
当前歌曲：${song}
聊天要求：像即时聊天一样口语、简短，通常只说 1 句话，约 8～35 个汉字，必要时最多 2 句。只回应用户当前说的话，不写歌曲鉴赏、歌词分析、心理总结或长篇情话；不要强行煽情，不要连续追问。保留角色原本的说话习惯，普通话题就普通地聊。不要编造同步播放事实。只输出角色说的话。${antiRepeat}`;
 const messages=[{role:'system',content:system}];
 recent.slice(-4).forEach(m=>{const content=String(m?.text||m?.content||'').trim();if(content)messages.push({role:m.role==='assistant'?'assistant':'user',content:content.slice(0,400)})});
 roomHistory.slice(-8).forEach(m=>messages.push({role:m.role==='assistant'?'assistant':'user',content:String(m.text||'').slice(0,220)}));
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
 try{
  const headers={'Content-Type':'application/json','Accept':'application/json'};if(apiKey)headers.Authorization='Bearer '+apiKey;
  // Keep the original OpenAI-compatible request shape; do not force max_tokens,
  // since some providers/models reject that parameter or require another name.
  const response=await fetch(apiBase+'/chat/completions',{method:'POST',headers,body:JSON.stringify({model,temperature:Number.isFinite(Number(api.temperature))?Number(api.temperature):0.8,messages,stream:false}),signal:controller.signal});
  const raw=await response.text();let data=null;try{data=JSON.parse(raw)}catch{}
  if(!response.ok||data?.error)throw new Error(describeListeningApiError(response.status,data,raw));
  if(!data)throw new Error('模型返回内容无法识别，请检查 API 服务的返回格式');
  let content=data?.choices?.[0]?.message?.content??data?.choices?.[0]?.text??'';
  if(Array.isArray(content))content=content.map(x=>x?.text||'').join('');
  content=String(content||'').replace(/^```[\s\S]*?\n|```$/g,'').replace(/^【?回复】?[:：]\s*/,'').trim();
  if(!content)throw new Error('角色暂时没有生成回复，请再试一次');
  // Safety net for providers that ignore max_tokens: keep the chat bubble conversational.
  content=content.replace(/\n{2,}/g,'\n').replace(/^[-*•]+\s*/gm,'').trim();
  if(content.length>100){const short=content.slice(0,100);const end=Math.max(short.lastIndexOf('。'),short.lastIndexOf('！'),short.lastIndexOf('？'),short.lastIndexOf('…'));content=end>=28?short.slice(0,end+1):short.slice(0,Math.max(28,short.lastIndexOf('，')))+'…';}
  return content;
 }catch(error){if(error.name==='AbortError')throw new Error('API 请求超过 45 秒仍未返回，请检查 API 地址、网络或服务商状态后重试');throw error}finally{clearTimeout(timer)}
}
async function retryTogetherReply(){
 if(togetherReplyBusy||!togetherRetryMessageId)return;
 const index=togetherMessages.findIndex(m=>String(m.id||'')===String(togetherRetryMessageId));
 const pending=index>=0?togetherMessages[index]:togetherMessages[togetherMessages.length-1];
 if(!pending||pending.role!=='user'){togetherRetryMessageId='';togetherRoomNotice='没有找到待重试的消息，请重新发送。';renderTogetherActive();return}
 const person=readPeopleForMusic().find(p=>togetherIds.map(String).includes(p.id));if(!person){toast('请先邀请一位联系人进入听歌房间');return}
 togetherReplyBusy=true;togetherRoomNotice='正在重新联系 TA…';renderTogetherActive();
 try{
  const reply=await requestTogetherCharacterReply(person,togetherMessages.slice(0,index>=0?index+1:undefined));
  togetherMessages.push({role:'assistant',text:reply,time:Date.now()});togetherRetryMessageId='';togetherRoomNotice='';await saveTogetherRoomMessages();
 }catch(error){togetherRoomNotice='这句话已经保留。TA 仍未能回复：'+error.message}
 finally{togetherReplyBusy=false;renderTogetherActive()}
}
async function sendTogetherMessage(text){
 const clean=String(text||'').trim().slice(0,300);if(!clean||togetherReplyBusy)return;
 const person=readPeopleForMusic().find(p=>togetherIds.map(String).includes(p.id));if(!person){toast('请先邀请一位联系人进入听歌房间');return}
 const entry={id:'listening-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),role:'user',text:clean,time:Date.now()};
 togetherMessages.push(entry);togetherMessages=togetherMessages.slice(-60);togetherRetryMessageId=entry.id;await saveTogetherRoomMessages();
 togetherReplyBusy=true;togetherRoomNotice='TA 正在听你说…';renderTogetherActive();
 try{
  const reply=await requestTogetherCharacterReply(person,togetherMessages);
  togetherMessages.push({role:'assistant',text:reply,time:Date.now()});togetherRetryMessageId='';togetherRoomNotice='';await saveTogetherRoomMessages();
 }catch(error){togetherRoomNotice='这句话已经留在房间里，但 TA 暂时没有回应：'+error.message;toast('暂时没有收到 TA 的回应')}
 finally{togetherReplyBusy=false;renderTogetherActive()}
}
async function saveTogether(){
 try{localStorage.setItem('love-record-together-listen-v2',JSON.stringify(togetherIds))}catch{}
 try{if(db)await req(db.transaction(META,'readwrite').objectStore(META).put({key:'togetherListen',ids:togetherIds}))}catch{}
}
async function loadTogether(){
 try{if(db){const x=await req(db.transaction(META).objectStore(META).get('togetherListen'));togetherIds=Array.isArray(x?.ids)?x.ids.map(String):[]}}catch{}
 if(!togetherIds.length){try{const x=JSON.parse(localStorage.getItem('love-record-together-listen-v2')||'[]');if(Array.isArray(x))togetherIds=x.map(String)}catch{}}
 try{if(db){const saved=await req(db.transaction(META).objectStore(META).get('togetherConfig'));if(saved?.config)togetherConfig={...togetherConfig,...saved.config}}}catch{}
 togetherConfig.selfPersonaId=defaultMusicPersonaId();
 await loadTogetherRoomMessages(String(togetherIds[0]||''));renderTogetherActive();
}
function closeTogetherModal(){
 const modal=$('musicTogetherModal');if(modal)modal.hidden=true;
 if($('musicTogetherProfileModal')?.hidden!==false)document.body.classList.remove('music-listening-modal-open');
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
   play:()=>{if(isSpotifyCurrent())window.LRMusicAccounts?.resumeSpotifyPlayback?.().catch(()=>{});else if(current)audio.play().then(setButtons).catch(()=>{});else toggle()},
   pause:()=>{if(isSpotifyCurrent())window.LRMusicAccounts?.pauseSpotifyPlayback?.().catch(()=>{});else audio.pause();setButtons()},
   previoustrack:prev,
   nexttrack:next,
   seekbackward:details=>{const offset=details.seekOffset||10;if(isSpotifyCurrent())window.LRMusicAccounts?.seekSpotify?.(Math.max(0,spotifyCurrentSeconds()-offset));else audio.currentTime=Math.max(0,audio.currentTime-offset)},
   seekforward:details=>{const offset=details.seekOffset||10;if(isSpotifyCurrent())window.LRMusicAccounts?.seekSpotify?.(Math.min(spotifyDurationSeconds(),spotifyCurrentSeconds()+offset));else audio.currentTime=Math.min(audio.duration||Infinity,audio.currentTime+offset)},
   seekto:details=>{if(Number.isFinite(details.seekTime)){if(isSpotifyCurrent())window.LRMusicAccounts?.seekSpotify?.(details.seekTime);else audio.currentTime=details.seekTime}}
  };
  for(const [name,handler] of Object.entries(actions)){try{navigator.mediaSession.setActionHandler(name,handler)}catch(_){}}
 }
 window.refreshLoveRecordListeningRoom=renderTogetherActive;
 syncMusicBackground();
 publishMusicState();
 window.addEventListener('pageshow',syncMusicBackground);
 window.addEventListener('focus',syncMusicBackground);
 audio.addEventListener('play',()=>{setButtons();renderLocal();renderTogetherActive()});
 audio.addEventListener('pause',()=>{setButtons();renderLocal();renderTogetherActive()});
 audio.addEventListener('loadedmetadata',()=>{publishMusicState();updateTogetherPlaybackStatus()});
 audio.addEventListener('timeupdate',()=>{const p=audio.duration?audio.currentTime/audio.duration*100:0;$('musicProgress').value=p;$('musicCurrentTime').textContent=fmt(audio.currentTime);$('musicDuration').textContent=fmt(audio.duration);publishMusicState();updateLyrics();updateTogetherPlaybackStatus()});
 audio.addEventListener('error',()=>{
  if(!current)return;
  const code=audio.error?.code;
  const reason=code===2?'音源连接中断，请换一个来源或稍后重试':code===3?'音频解码失败，可能是音源文件异常':code===4?'播放地址已失效，请再点播放键刷新音源':'音频加载失败，请换一个来源重试';
  const canEmbedFallback=(current.kind==='online'||(current.kind==='account'&&current.provider==='netease'))&&current.playbackMode!=='official-embed';
  if(current?.kind==='online'){
   current.url='';current.urlResolvedAt=0;
   audio.removeAttribute('src');
  }
  if(canEmbedFallback){
   const requestId=playRequestId;
   activateOfficialEmbedFallback(current,requestId).then(used=>{if(!used){toast(reason);setButtons()}}).catch(()=>{toast(reason);setButtons()});
   return;
  }
  toast(reason);setButtons();
 });
 audio.addEventListener('ended',next);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){publishMusicState();setButtons();syncMusicBackground()}});
 $('musicUpload').onclick=()=>$('musicFiles').click();
 $('musicFiles').onchange=e=>{addFiles(e.target.files).catch(()=>toast('歌曲保存失败，请检查浏览器储存空间'));e.target.value=''};
 $('musicSearch').oninput=renderLocal;$('musicPlay').onclick=toggle;$('musicPrev').onclick=prev;$('musicNext').onclick=next;
 $('musicProgress').oninput=()=>{if(isSpotifyCurrent()){if(spotifyDurationSeconds())window.LRMusicAccounts?.seekSpotify?.(spotifyDurationSeconds()*Number($('musicProgress').value)/100)}else if(audio.duration)audio.currentTime=audio.duration*Number($('musicProgress').value)/100};
 $('musicVolume').oninput=()=>{const value=Number($('musicVolume').value);if(isSpotifyCurrent())window.LRMusicAccounts?.volumeSpotify?.(value);else audio.volume=value};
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
 const profileModal=$('musicTogetherProfileModal');if(profileModal&&profileModal.parentElement!==document.body)document.body.appendChild(profileModal);
 const togetherOpen=$('musicTogetherOpen');if(togetherOpen)togetherOpen.onclick=e=>{e.preventDefault();openTogetherModal()};
 const editProfile=$('musicTogetherEditProfile');if(editProfile)editProfile.onclick=()=>openTogetherProfileModal('self');
 document.querySelectorAll('[data-music-together-close]').forEach(el=>el.addEventListener('click',closeTogetherModal));
 document.querySelectorAll('[data-music-together-profile-close]').forEach(el=>el.addEventListener('click',closeTogetherProfileModal));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('musicTogetherProfileModal')?.hidden)closeTogetherProfileModal();else if(!$('musicTogetherModal')?.hidden)closeTogetherModal()}});
 const startTogether=$('musicTogetherStart');if(startTogether)startTogether.onclick=async()=>{
  const selected=$('musicTogetherContacts')?.querySelector('input[name="musicTogetherPerson"]:checked');
  if(!selected){toast('先选择一位联系人吧 ♡');return}
  const nextId=String(selected.value),previousId=String(togetherIds[0]||'');
  if(nextId!==previousId){togetherMessages=[];togetherRoomNotice='';await loadTogetherRoomMessages(nextId)}
  togetherIds=[nextId];if(!togetherConfig.selfPersonaId)togetherConfig.selfPersonaId=defaultMusicPersonaId();
  await saveTogether();await saveTogetherConfig();closeTogetherModal();renderTogetherActive();toast('你们的专属听歌时间开始啦 ♡')
 };
 const selfSelect=$('musicTogetherSelfPersonaSelect');if(selfSelect)selfSelect.addEventListener('change',refreshTogetherProfilePreviews);
 const selfAvatarFile=$('musicTogetherSelfAvatarFile');if(selfAvatarFile)selfAvatarFile.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{profileDraftSelfAvatar=await compressTogetherAvatar(file);await refreshTogetherProfilePreviews()}catch(error){toast(error.message||'头像读取失败')}finally{e.target.value=''}});
 const contactAvatarFile=$('musicTogetherContactAvatarFile');if(contactAvatarFile)contactAvatarFile.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{profileDraftContactAvatar=await compressTogetherAvatar(file);profileDraftSyncContact=false;await refreshTogetherProfilePreviews()}catch(error){toast(error.message||'头像读取失败')}finally{e.target.value=''}});
 const chooseSelfAvatar=$('musicTogetherChooseSelfAvatar');if(chooseSelfAvatar)chooseSelfAvatar.onclick=()=>$('musicTogetherSelfAvatarFile')?.click();
 const clearSelfAvatar=$('musicTogetherClearSelfAvatar');if(clearSelfAvatar)clearSelfAvatar.onclick=async()=>{profileDraftSelfAvatar='';await refreshTogetherProfilePreviews()};
 const chooseContactAvatar=$('musicTogetherChooseContactAvatar');if(chooseContactAvatar)chooseContactAvatar.onclick=()=>$('musicTogetherContactAvatarFile')?.click();
 const syncContactAvatar=$('musicTogetherSyncContactAvatar');if(syncContactAvatar)syncContactAvatar.onclick=async()=>{profileDraftContactAvatar='';profileDraftSyncContact=true;await refreshTogetherProfilePreviews()};
 const saveProfile=$('musicTogetherProfileSave');if(saveProfile)saveProfile.onclick=saveTogetherProfile;
 const avatarLabel=$('musicTogetherSelfAvatarPreview');if(avatarLabel)avatarLabel.addEventListener('click',()=> $('musicTogetherSelfAvatarFile')?.click());
 const contactPreview=$('musicTogetherContactAvatarPreview');if(contactPreview)contactPreview.addEventListener('click',()=> $('musicTogetherContactAvatarFile')?.click());
 window.addEventListener('lr-contact-meta-ready',()=>{renderTogetherActive();renderTogetherPicker()});
 window.addEventListener('lr-contact-meta-updated',()=>{renderTogetherActive();renderTogetherPicker()});
 window.addEventListener('lr-self-personas-updated',()=>{renderTogetherActive();renderTogetherPicker()});
 window.addEventListener('lr-chat-contacts-updated',()=>renderTogetherPicker());
 openDB().then(async()=>{
  await Promise.all([window.__lrChatContactsReady,window.__lrChatStorageReady].filter(Boolean).map(p=>Promise.resolve(p).catch(()=>{})));
  await loadVinylCover();const saved=await loadState();await all();resolveMusicLibraryReady();await loadTogether();
  if(saved){if(saved.kind==='local'){const t=tracks.find(x=>x.id===saved.id);if(t){current={...t,kind:'local'};objectUrl=URL.createObjectURL(t.blob);audio.src=objectUrl;updateLabels(current)}}else if(saved.kind==='account'){current={...saved,kind:'account'};updateLabels(current);if(current.provider==='spotify'){showPlayerView();showSpotifyPlayerNote('SPOTIFY CONNECT · 点播放键开始完整播放')}}else{current={...saved,kind:'online'};const fresh=!!saved.url&&Date.now()-Number(saved.urlResolvedAt||0)<=15000;if(fresh)audio.src=saved.url;else{current.url='';current.urlResolvedAt=0}updateLabels(current)}}
 }).catch(()=>toast('音乐库初始化失败'));
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();