/* LOVE RECORD MUSIC V7 · signed GD Studio API, resilient playback, immersive player */
(()=>{'use strict';
const DB='love-record-music-v1',STORE='tracks',META='meta';
const SOURCES=['netease','joox','bilibili'];
// GD Studio's current API uses a time-based `s` signature. The previous
// unsigned music-api.gdstudio.xyz endpoint now returns HTTP 401.
const GD_API_HOSTS=['music.gdstudio.xyz','music.gdstudio.org'];
const GD_API_VERSION='2026.09.25';
const GD_API_TIMEOUT=10000;
const gdTimeCache=new Map();
let db,audio,tracks=[],current=null,queue=[],history=[],objectUrl=null,onlineResults=[],coverData='',lyricsLines=[],activeLyricIndex=-1,togetherIds=[],playRequestId=0;
const $=id=>document.getElementById(id);
function req(r){return new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:'id'});if(!d.objectStoreNames.contains(META))d.createObjectStore(META,{keyPath:'key'})};r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
async function all(){tracks=await req(db.transaction(STORE).objectStore(STORE).getAll());tracks.sort((a,b)=>b.added-a.added);renderLocal()}
async function put(t){await req(db.transaction(STORE,'readwrite').objectStore(STORE).put(t))}
async function del(id){await req(db.transaction(STORE,'readwrite').objectStore(STORE).delete(id));if(current?.id===id){audio.pause();audio.removeAttribute('src');current=null;updateLabels(null);saveState()}await all()}
async function saveState(){try{await req(db.transaction(META,'readwrite').objectStore(META).put({key:'player',current:current?serialTrack(current):null,queue:queue.map(serialTrack)}))}catch{}}
function serialTrack(t){return {id:t.id,remoteId:t.remoteId||t.id||'',remoteUrlId:t.remoteUrlId||t.url_id||t.remoteId||t.id||'',title:t.title||'',artist:t.artist||'',source:t.source||'',kind:t.kind||'local',album:t.album||'',url:t.url||''}}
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
async function syncMusicBackground(){
 const page=$('music');if(!page)return;
 try{
  const image=await readHomeWallpaper();
  if(image)page.style.setProperty('--lr-music-home-bg','url('+JSON.stringify(image)+')');
  else page.style.removeProperty('--lr-music-home-bg');
 }catch(error){console.warn('[LOVE RECORD MUSIC] homepage wallpaper sync failed:',error)}
}
window.LRMusicSyncBackground=syncMusicBackground;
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
function renderLocal(){
 const q=($('musicSearch')?.value||'').trim().toLowerCase(),list=$('musicTrackList');if(!list)return;
 const arr=tracks.filter(t=>(t.title+' '+(t.artist||'')+' '+(t.album||'')).toLowerCase().includes(q));
 $('musicLibraryCount').textContent=tracks.length+' TRACKS';list.innerHTML='';
 if(!arr.length){list.innerHTML='<div class="music-empty">'+(tracks.length?'没有找到相关歌曲。':'这里还没有歌曲。点击「添加音乐」上传你的第一首歌吧。')+'</div>';return}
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
}
function normalizeList(data,source){
 let a=Array.isArray(data)?data:(data?.data?.list||data?.data?.songs||data?.data?.result||data?.list||data?.songs||data?.result||data?.data||[]);
 if(!Array.isArray(a)&&a&&typeof a==='object')a=Object.values(a);
 return (Array.isArray(a)?a:[]).map((x,i)=>({
  id:String(x.id??x.song_id??x.songmid??x.mid??x.hash??x.rid??i),
  remoteUrlId:String(x.url_id??x.urlId??x.id??x.song_id??x.songmid??x.mid??x.hash??x.rid??i),
  title:String(x.name??x.title??x.songname??x.songName??x.SongName??'未知歌曲'),
  artist:Array.isArray(x.artist)?x.artist.join(' / '):String(x.artist??x.singer??x.author??x.artists?.map?.(v=>v.name).join(' / ')??x.SingerName??''),
  album:String(x.album??x.album_name??x.AlbumName??''),source:x.source||source,
  url:x.url||x.music_url||x.play_url||'',cover:x.pic||x.cover||x.pic_url||'',kind:'online'
 })).filter(x=>x.title!=='未知歌曲');
}
function gdUtf8Bytes(text){return new TextEncoder().encode(String(text))}
function gdMd5(text){
 const input=gdUtf8Bytes(text),len=input.length,padded=((len+8>>>6)+1)*64,data=new Uint8Array(padded);
 data.set(input);data[len]=0x80;
 const bitLo=(len*8)>>>0,bitHi=Math.floor(len/0x20000000)>>>0;
 for(let i=0;i<4;i++){data[padded-8+i]=(bitLo>>>(i*8))&255;data[padded-4+i]=(bitHi>>>(i*8))&255}
 const shifts=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];
 const k=Array.from({length:64},(_,i)=>Math.floor(Math.abs(Math.sin(i+1))*0x100000000)>>>0);
 let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
 const add=(x,y)=>(x+y)|0,rol=(x,n)=>(x<<n)|(x>>>(32-n));
 for(let offset=0;offset<padded;offset+=64){
  const m=new Int32Array(16);
  for(let i=0;i<16;i++){const p=offset+i*4;m[i]=(data[p]|(data[p+1]<<8)|(data[p+2]<<16)|(data[p+3]<<24))|0}
  let a=a0,b=b0,c=c0,d=d0;
  for(let i=0;i<64;i++){
   let f,g,shift;
   if(i<16){f=(b&c)|(~b&d);g=i;shift=shifts[i%4]}
   else if(i<32){f=(d&b)|(~d&c);g=(5*i+1)%16;shift=shifts[4+i%4]}
   else if(i<48){f=b^c^d;g=(3*i+5)%16;shift=shifts[8+i%4]}
   else{f=c^(b|~d);g=(7*i)%16;shift=shifts[12+i%4]}
   const next=add(b,rol(add(add(a,f),add(k[i],m[g])),shift));
   a=d;d=c;c=b;b=next;
  }
  a0=add(a0,a);b0=add(b0,b);c0=add(c0,c);d0=add(d0,d);
 }
 const words=[a0,b0,c0,d0];
 return words.map(v=>[0,8,16,24].map(n=>((v>>>n)&255).toString(16).padStart(2,'0')).join('')).join('');
}
function gdEncodeURIComponent(value){return encodeURIComponent(String(value)).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase())}
function gdNormalizeVersion(version){return String(version).split('.').map(part=>part.length===1?'0'+part:part).join('')}
function gdSignature(payload,serverTime,host){
 const timePrefix=String(serverTime).slice(0,9);
 const source=`${timePrefix}|${host}|${gdNormalizeVersion(GD_API_VERSION)}|${payload}`;
 return gdMd5(source).slice(-8).toUpperCase();
}
async function gdFetchText(url,timeoutMs=GD_API_TIMEOUT){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetch(url,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',headers:{'Accept':'application/json, text/plain, */*'},signal:controller.signal});
  const body=await response.text();
  if(!response.ok){const error=new Error(`HTTP ${response.status}${body?': '+body.slice(0,160):''}`);error.status=response.status;throw error}
  return body.trim();
 }catch(error){
  if(error.name==='AbortError')throw new Error('请求超时（服务端未及时响应）');
  if(error instanceof TypeError)throw new Error('浏览器无法读取该音乐站点响应（网络或跨域限制）');
  throw error;
 }finally{clearTimeout(timer)}
}
async function gdServerTime(host){
 // The signature endpoint exposes server time. Refresh often so the signed
 // request follows the provider clock instead of relying on the phone clock.
 const cached=gdTimeCache.get(host);
 if(cached&&Date.now()-cached.savedAt<5000)return cached.value;
 let value;
 try{
  const raw=await gdFetchText(`https://${host}/time`,7000);
  const match=raw.match(/-?\d{9,16}/);
  if(!match)throw new Error('服务器时间格式无法识别');
  value=match[0];
 }catch(error){
  // Follow the published client behaviour: use the local Unix clock only
  // when the time endpoint itself is unavailable.
  value=String(Math.floor(Date.now()/1000));
 }
 gdTimeCache.set(host,{value,savedAt:Date.now()});
 return value;
}
async function parseGdResponse(raw){
 try{return JSON.parse(raw)}catch{}
 // Accept a JSONP wrapper if the provider enables it for a response.
 const match=String(raw).match(/^[\w$.]+\((.*)\);?$/s);
 if(match){try{return JSON.parse(match[1])}catch{}}
 if(/^https?:\/\//i.test(String(raw).trim()))return String(raw).trim();
 throw new Error('GD Studio 返回的数据格式无法识别');
}
async function apiJson(params,payload){
 let lastError=null;
 for(const host of GD_API_HOSTS){
  try{
   const serverTime=await gdServerTime(host);
   const query=new URLSearchParams();
   for(const [key,value] of Object.entries(params))query.set(key,String(value));
   query.set('s',gdSignature(gdEncodeURIComponent(payload),serverTime,host));
   const raw=await gdFetchText(`https://${host}/api.php?${query.toString()}`);
   return await parseGdResponse(raw);
  }catch(error){
   lastError=error;
   // A 401/403 on the primary host may indicate host-specific protection;
   // try the official .org mirror once with its own time and signature.
   continue;
  }
 }
 const detail=lastError?.message||'未知网络错误';
 const error=new Error(`GD Studio 官方主站与备用站均未成功：${detail}`);
 error.cause=lastError;error.status=lastError?.status||0;
 throw error;
}
async function searchOnline(){
 const input=$('musicOnlineSearch'),keyword=input.value.trim();
 if(!keyword){toast('先输入歌名或歌手');return}
 const box=$('musicOnlineResults'),list=$('musicOnlineList'),btn=$('musicOnlineGo');
 box.hidden=false;list.innerHTML='<div class="music-empty">正在搜索音乐资源……</div>';$('musicOnlineCount').textContent='SEARCHING';btn.disabled=true;
 const selected=$('musicOnlineSource').value,sources=selected==='all'?SOURCES:[selected];
 try{
  const batches=[];
  // Sequential requests are kinder to GD Studio's documented rate limit.
  for(const source of sources){
   try{
    const data=await apiJson({types:'search',source,name:keyword,count:'20',pages:'1'},keyword);
    batches.push({source,items:normalizeList(data,source),error:null});
   }catch(error){
    batches.push({source,items:[],error});
    // A host-level authorization, server, timeout, or CORS failure affects
    // every source; do not multiply requests or burn through the provider limit.
    if(error.status===401||error.status===403||error.status>=500||/请求超时|无法读取该音乐站点响应/.test(error.message))break;
   }
  }
  onlineResults=batches.flatMap(x=>x.items);
  const seen=new Set();onlineResults=onlineResults.filter(t=>{const k=t.source+':'+t.id;if(seen.has(k))return false;seen.add(k);return true});
  renderOnline();
  if(!onlineResults.length){
   const failed=batches.filter(x=>x.error);
   list.innerHTML=failed.length
    ?'<div class="music-empty">暂时连接不上在线音乐服务。当前已尝试 GD Studio 官方 .xyz 与 .org 站点，并使用新版时间签名请求；请稍后重试。<br><small>'+escapeHtml(failed[0].error.message)+'</small></div>'
    :'<div class="music-empty">没有找到这首歌。可以换一个音乐来源或调整关键词。</div>';
  }
 }catch(error){list.innerHTML='<div class="music-empty">搜索失败：'+escapeHtml(error.message)+'</div>'}
 finally{btn.disabled=false}
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderOnline(){const list=$('musicOnlineList');list.innerHTML='';$('musicOnlineCount').textContent=onlineResults.length+' SONGS';if(!onlineResults.length)return;onlineResults.forEach((t,i)=>{const row=document.createElement('div');row.className='music-result-row';const cb=document.createElement('input');cb.type='checkbox';cb.className='music-result-check';cb.dataset.index=i;const meta=document.createElement('div');meta.className='music-result-meta';const title=document.createElement('strong');title.textContent=t.title;const sub=document.createElement('span');sub.textContent=[t.artist,t.album,t.source].filter(Boolean).join(' · ');meta.append(title,sub);const play=document.createElement('button');play.className='music-result-play';play.type='button';play.textContent='▶';play.title='试听';play.onclick=()=>playTrack(t);row.append(cb,meta,play);list.append(row)})}
async function resolveOnline(t){
 if(t.url&&/^https?:\/\//i.test(t.url))return t.url;
 // GD Studio search results may include a separate url_id; the current
 // playback resolver must use that value when present, not blindly reuse id.
 const trackId=t.remoteUrlId||t.url_id||t.remoteId||t.id;
 if(!trackId)throw new Error('缺少歌曲播放编号，请重新搜索后再试');
 let lastError=null;
 for(const bitrate of ['320','192','128']){
  try{
   const data=await apiJson({types:'url',source:t.source||'netease',id:trackId,br:bitrate},trackId);
   const url=data?.url||data?.data?.url||data?.data?.play_url||data?.music_url||data?.data?.music_url||(typeof data==='string'?data:'');
   if(url&&/^https?:\/\//i.test(url))return url;
   lastError=new Error('GD Studio 已响应，但该音源没有返回可用播放地址');
  }catch(error){lastError=error;throw error}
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
  toast('暂时无法播放：'+message);
  setButtons();await loadLyricsForCurrent();
 }
}
function toggle(){if(!current){if(tracks[0])playTrack(tracks[0].kind==='online'?tracks[0]:{...tracks[0],kind:'local'});else if(queue.length)next();else toast('请先添加或搜索歌曲');return}if(audio.paused){if(!audio.src||current.kind==='online'&&!audio.src)playTrack(current);else audio.play().then(setButtons).catch(()=>toast('浏览器阻止播放，请再点一次'))}else audio.pause()}
function addFiles(files){return (async()=>{let count=0;for(const f of [...files]){if(!f.type.startsWith('audio/'))continue;const id='track-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);await put({id,title:f.name.replace(/\.[^.]+$/,''),artist:'',blob:f,mime:f.type,size:f.size,added:Date.now(),duration:0});count++}await all();toast('已添加 '+count+' 首本地歌曲 ♡')})()}
async function addSelected(){const ids=[...document.querySelectorAll('.music-result-check:checked')].map(x=>Number(x.dataset.index));if(!ids.length){toast('请先勾选歌曲');return}const chosen=ids.map(i=>onlineResults[i]).filter(Boolean);let added=0;for(const t of chosen){const key='online-'+t.source+'-'+t.id;const saved={id:key,remoteId:t.id,remoteUrlId:t.remoteUrlId||t.id,title:t.title,artist:t.artist||'',album:t.album||'',source:t.source,url:t.url||'',kind:'online',added:Date.now()};const exists=tracks.some(x=>x.id===key);if(!exists){await put(saved);added++}if(!queue.some(x=>x.kind==='online'&&x.source===t.source&&String(x.id)===String(t.id)))queue.push({...t,kind:'online'})}await all();await saveState();$('musicSelectAll').checked=false;document.querySelectorAll('.music-result-check').forEach(x=>x.checked=false);toast('已加入我的歌单 '+added+' 首，并加入播放队列 ♡');if(!current&&queue.length)next();}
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
  const reason=code===2?'音源连接中断，请换一个来源或稍后重试':code===3?'音频解码失败，可能是音源文件异常':code===4?'这个音源格式不受支持或地址已经失效':'音频加载失败，请换一个来源重试';
  toast(reason);setButtons();
 });
 audio.addEventListener('ended',next);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){publishMusicState();setButtons();syncMusicBackground()}});
 $('musicUpload').onclick=()=>$('musicFiles').click();
 $('musicFiles').onchange=e=>{addFiles(e.target.files).catch(()=>toast('歌曲保存失败，请检查浏览器储存空间'));e.target.value=''};
 $('musicSearch').oninput=renderLocal;$('musicPlay').onclick=toggle;$('musicPrev').onclick=prev;$('musicNext').onclick=next;
 $('musicProgress').oninput=()=>{if(audio.duration)audio.currentTime=audio.duration*Number($('musicProgress').value)/100};
 $('musicVolume').oninput=()=>audio.volume=Number($('musicVolume').value);
 $('musicShuffle').onclick=()=>{queue=tracks.map(t=>t.kind==='online'?{...t,kind:'online'}:{...t,kind:'local'}).sort(()=>Math.random()-.5);saveState();toast('已将本地歌曲加入随机队列')};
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
  await loadVinylCover();const saved=await loadState();await all();await loadTogether();
  if(saved){if(saved.kind==='local'){const t=tracks.find(x=>x.id===saved.id);if(t){current={...t,kind:'local'};objectUrl=URL.createObjectURL(t.blob);audio.src=objectUrl;updateLabels(current)}}else{current=saved;updateLabels(current);if(saved.url)audio.src=saved.url}}
 }).catch(()=>toast('音乐库初始化失败'));
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();