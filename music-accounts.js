/* LOVE RECORD MUSIC ACCOUNTS V3 · top-right drawer + Spotify PKCE + NetEase QR + LR Library import */
(()=>{'use strict';
const DB_NAME='lr-music-accounts-v1', STORE='providers', SPOTIFY='spotify';
const SPOTIFY_AUTHORIZE='https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN='https://accounts.spotify.com/api/token';
const SPOTIFY_API='https://api.spotify.com/v1';
const SCOPES=['user-read-private','playlist-read-private','playlist-read-collaborative','user-library-read'];
const $=id=>document.getElementById(id);
let db=null,spotifyRecord=null,playlistCache=new Map();
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function escText(value){return String(value??'')}
function toast(message){const node=$('musicToast');if(node){node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),3200)}else alert(message)}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'id'})};req.onsuccess=()=>{db=req.result;resolve(db)};req.onerror=()=>reject(req.error||new Error('账号储存初始化失败'))})}
function getProvider(id){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).get(id);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error)})}
function saveProvider(record){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(record);tx.oncomplete=()=>resolve(record);tx.onerror=()=>reject(tx.error||new Error('账号信息保存失败'))})}
function deleteProvider(id){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function redirectUri(){return location.origin+location.pathname}
function randomToken(bytes=48){const a=new Uint8Array(bytes);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('')}
function base64url(bytes){let s='';for(const b of new Uint8Array(bytes))s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
async function challengeFor(verifier){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));return base64url(digest)}
function showSetup(show=true){const box=$('musicSpotifySetup');if(box)box.hidden=!show;if(show){const input=$('musicSpotifyClientId');if(input&&spotifyRecord?.clientId)input.value=spotifyRecord.clientId;const uri=$('musicSpotifyRedirect');if(uri)uri.textContent=redirectUri()}}
function setSpotifyStatus(label,connected=false){const status=$('musicSpotifyStatus');if(status){status.textContent=label;status.classList.toggle('is-connected',connected)}}
function openExternal(url){if(!url)return;const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.style.display='none';document.body.appendChild(a);a.click();a.remove()}
function spotifyLink(id,type='track'){return `https://open.spotify.com/${type}/${encodeURIComponent(id)}`}
function spotifyContentLink(item,type){return item?.external_urls?.spotify||spotifyLink(item?.id,type)}
async function ensureAccessToken(forceRefresh=false){
 if(!spotifyRecord?.clientId)throw new Error('请先设置 Spotify Client ID');
 if(!spotifyRecord?.refreshToken&&!spotifyRecord?.accessToken)throw new Error('Spotify 尚未连接，请先登录');
 const now=Date.now();
 if(!forceRefresh&&spotifyRecord.accessToken&&now<(Number(spotifyRecord.expiresAt||0)-90000))return spotifyRecord.accessToken;
 if(!spotifyRecord.refreshToken){if(spotifyRecord.accessToken&&now<Number(spotifyRecord.expiresAt||0))return spotifyRecord.accessToken;throw new Error('Spotify 登录已过期，请重新连接')}
 const body=new URLSearchParams({grant_type:'refresh_token',refresh_token:spotifyRecord.refreshToken,client_id:spotifyRecord.clientId});
 const response=await fetch(SPOTIFY_TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error_description||data.error||`Spotify 刷新授权失败（${response.status}）`);
 spotifyRecord={...spotifyRecord,accessToken:data.access_token,refreshToken:data.refresh_token||spotifyRecord.refreshToken,expiresAt:Date.now()+Number(data.expires_in||3600)*1000,scope:data.scope||spotifyRecord.scope};
 await saveProvider(spotifyRecord);return spotifyRecord.accessToken;
}
async function spotifyApi(path, retry=true){
 const token=await ensureAccessToken();
 const response=await fetch(SPOTIFY_API+path,{headers:{Authorization:`Bearer ${token}`,Accept:'application/json'}});
 if(response.status===401&&retry){await ensureAccessToken(true);return spotifyApi(path,false)}
 const data=await response.json().catch(()=>({}));
 if(!response.ok){
  let message=data?.error?.message||`Spotify API HTTP ${response.status}`;
  if(response.status===403)message='Spotify 拒绝了此请求：请检查开发者应用权限、测试用户名单及账号资格。';
  if(response.status===429)message='Spotify 请求过于频繁，请稍后再同步。';
  throw new Error(message);
 }
 return data;
}
async function startSpotifyAuth(){
 if(!spotifyRecord?.clientId){showSetup(true);toast('先填写 Spotify Developer App 的 Client ID');return}
 const verifier=randomToken(48),state=randomToken(16),challenge=await challengeFor(verifier);
 sessionStorage.setItem('lr_spotify_pkce_verifier',verifier);sessionStorage.setItem('lr_spotify_oauth_state',state);
 const params=new URLSearchParams({client_id:spotifyRecord.clientId,response_type:'code',redirect_uri:redirectUri(),code_challenge_method:'S256',code_challenge:challenge,state,scope:SCOPES.join(' ')});
 location.assign(`${SPOTIFY_AUTHORIZE}?${params.toString()}`);
}
async function handleSpotifyCallback(){
 const url=new URL(location.href),code=url.searchParams.get('code'),state=url.searchParams.get('state'),error=url.searchParams.get('error');
 if(!code&&!error)return false;
 const expected=sessionStorage.getItem('lr_spotify_oauth_state');
 const verifier=sessionStorage.getItem('lr_spotify_pkce_verifier');
 if(!expected||!state||state!==expected){cleanOAuthParams(url);toast('Spotify 授权状态校验失败，请重新连接');return true}
 cleanOAuthParams(url);sessionStorage.removeItem('lr_spotify_oauth_state');
 if(error){sessionStorage.removeItem('lr_spotify_pkce_verifier');toast('Spotify 授权未完成：'+error);return true}
 if(!verifier){toast('找不到 Spotify PKCE 验证信息，请重新连接');return true}
 try{
  const record=spotifyRecord||await getProvider(SPOTIFY)||{id:SPOTIFY};
  if(!record.clientId)throw new Error('找不到 Spotify Client ID，请重新设置');
  const body=new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:redirectUri(),client_id:record.clientId,code_verifier:verifier});
  const response=await fetch(SPOTIFY_TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error_description||data.error||`Spotify 授权失败（${response.status}）`);
  spotifyRecord={...record,accessToken:data.access_token,refreshToken:data.refresh_token||'',expiresAt:Date.now()+Number(data.expires_in||3600)*1000,scope:data.scope||SCOPES.join(' '),connectedAt:Date.now()};
  await saveProvider(spotifyRecord);sessionStorage.removeItem('lr_spotify_pkce_verifier');
  await loadSpotifyProfile();toast('Spotify 已连接成功');
  if(typeof window.nav==='function')window.nav('music');
 }catch(err){toast('Spotify 连接失败：'+err.message)}
 return true;
}
function cleanOAuthParams(url){url.searchParams.delete('code');url.searchParams.delete('state');url.searchParams.delete('error');url.searchParams.delete('error_description');try{history.replaceState({},document.title,url.pathname+url.search+url.hash)}catch{}}
async function loadSpotifyProfile(){
 const profile=await spotifyApi('/me');
 spotifyRecord={...spotifyRecord,profile:{id:profile.id,displayName:profile.display_name||profile.id,uri:profile.uri,externalUrl:profile.external_urls?.spotify||'https://open.spotify.com',images:profile.images||[],country:profile.country||'',product:profile.product||''}};
 await saveProvider(spotifyRecord);renderSpotify();return profile;
}
async function fetchPaged(path,maxItems=300){
 let next=path,all=[];
 while(next&&all.length<maxItems){const page=next.startsWith('https://api.spotify.com')?await fetchSpotifyUrl(next):await spotifyApi(next);const items=Array.isArray(page.items)?page.items:[];all.push(...items);next=page.next||null}
 return all.slice(0,maxItems);
}
async function fetchSpotifyUrl(url){const token=await ensureAccessToken();const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`}});if(response.status===401){await ensureAccessToken(true);return fetchSpotifyUrl(url)}const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data?.error?.message||`Spotify API HTTP ${response.status}`);return data}
function normalizeSpotifyTrack(item){const t=item?.track||item?.item||item;if(!t||t.type!=='track'||!t.id)return null;return {id:t.id,name:t.name||'未知歌曲',artist:(t.artists||[]).map(a=>a.name).filter(Boolean).join(' / '),album:t.album?.name||'',image:t.album?.images?.[0]?.url||'',url:t.external_urls?.spotify||spotifyLink(t.id),addedAt:item?.added_at||''}}
async function syncSpotify(){
 const sync=$('musicSpotifySync');if(sync){sync.disabled=true;sync.textContent='正在同步…'}
 try{
  await loadSpotifyProfile();
  const [playlists,savedTracks]=await Promise.all([fetchPaged('/me/playlists?limit=50&offset=0',300),fetchPaged('/me/tracks?limit=50&offset=0',300)]);
  spotifyRecord={...spotifyRecord,playlists:playlists.map(p=>({id:p.id,name:p.name||'未命名歌单',image:p.images?.[0]?.url||'',total:Number(p.items?.total??p.tracks?.total??0),url:p.external_urls?.spotify||spotifyLink(p.id,'playlist'),owner:p.owner?.display_name||p.owner?.id||''})),savedTracks:savedTracks.map(normalizeSpotifyTrack).filter(Boolean),syncedAt:Date.now()};
  await saveProvider(spotifyRecord);renderSpotify();
  const imported=await importTracksToLibrary('spotify',spotifyRecord.savedTracks.map(t=>({...t,title:t.name,cover:t.image,url:t.url})));
  toast(`Spotify 已同步：${spotifyRecord.playlists.length} 个歌单 · ${spotifyRecord.savedTracks.length} 首收藏歌曲已进入 LR Library（新增 ${imported.added} 首）`);
 }catch(err){toast('同步失败：'+err.message)}
 finally{if(sync){sync.disabled=false;sync.textContent='同步我的音乐'}}
}
async function loadPlaylistTracks(playlistId,host){
 if(playlistCache.has(playlistId)){renderPlaylistTracks(host,playlistCache.get(playlistId));return}
 host.textContent='正在读取歌单…';
 try{const items=await fetchPaged(`/playlists/${encodeURIComponent(playlistId)}/items?limit=50&offset=0`,150);const tracks=items.map(normalizeSpotifyTrack).filter(Boolean);playlistCache.set(playlistId,tracks);renderPlaylistTracks(host,tracks)}catch(err){host.textContent='暂时无法读取歌单内容：'+err.message}
}
function renderPlaylistTracks(host,tracks){host.innerHTML='';if(!tracks.length){host.append(el('div','music-account-empty','这个歌单没有可显示的歌曲。'));return}
 const importBtn=el('button','music-account-expand','将此歌单导入 LR Library');importBtn.type='button';importBtn.addEventListener('click',async()=>{try{const result=await importTracksToLibrary('spotify',tracks.map(t=>({...t,title:t.name,cover:t.image,url:t.url})));toast(`已导入 Spotify 歌单（新增 ${result.added} 首）`)}catch(error){toast('导入失败：'+error.message)}});host.append(importBtn);
 tracks.forEach(track=>{const row=el('div','music-account-track');const meta=el('div','music-account-track-meta');meta.append(el('strong','',track.name),el('span','',track.artist));const link=el('a','music-account-open','在 Spotify 播放 ↗');link.href=track.url;link.target='_blank';link.rel='noopener noreferrer';row.append(meta,link);host.append(row)})}
function renderSpotify(){
 const card=$('musicSpotifyCard'),profile=spotifyRecord?.profile,connected=!!(spotifyRecord?.accessToken||spotifyRecord?.refreshToken);
 setSpotifyStatus(connected?(profile?.displayName||'已连接'):'未连接',connected);
 const connect=$('musicSpotifyConnect'),sync=$('musicSpotifySync'),disconnect=$('musicSpotifyDisconnect');
 if(connect){connect.textContent=connected?'重新连接':'连接 Spotify';connect.hidden=false}
 if(sync)sync.hidden=!connected;if(disconnect)disconnect.hidden=!connected;
 const details=$('musicSpotifyProfile');if(details){details.hidden=!connected;details.innerHTML='';if(connected){const image=profile?.images?.[0]?.url;if(image){const img=el('img','music-account-avatar');img.src=image;img.alt='Spotify profile';details.append(img)}const meta=el('div','music-account-profile-meta');meta.append(el('strong','',profile?.displayName||'Spotify 用户'),el('span','',`${spotifyRecord.playlists?.length||0} 个已同步歌单 · ${spotifyRecord.savedTracks?.length||0} 首已收藏歌曲`));details.append(meta)}}
 const cached=$('musicSpotifyCached');if(cached){cached.hidden=!connected;cached.innerHTML='';if(connected){
  const head=el('div','music-account-subhead');head.append(el('strong','','我的 Spotify 歌单'),el('span','',`${spotifyRecord.playlists?.length||0} PLAYLISTS`));cached.append(head);
  (spotifyRecord.playlists||[]).forEach(p=>{const row=el('div','music-account-playlist');if(p.image){const img=el('img','music-account-playlist-art');img.src=p.image;img.alt=p.name;img.loading='lazy';row.append(img)}else row.append(el('span','music-account-playlist-art music-account-playlist-fallback','♫'));const meta=el('div','music-account-playlist-meta');meta.append(el('strong','',p.name),el('span','',`${p.total||0} 首 · ${p.owner||'Spotify'}`));const open=el('a','music-account-open','打开 ↗');open.href=p.url;open.target='_blank';open.rel='noopener noreferrer';meta.append(open);const toggle=el('button','music-account-expand','查看歌曲');toggle.type='button';const items=el('div','music-account-playlist-items');items.hidden=true;toggle.addEventListener('click',()=>{items.hidden=!items.hidden;if(!items.hidden)loadPlaylistTracks(p.id,items)});row.append(meta,toggle);cached.append(row,items)});
  const likedHead=el('div','music-account-subhead');likedHead.append(el('strong','','我喜欢的歌曲'),el('span','',`${spotifyRecord.savedTracks?.length||0} TRACKS`));cached.append(likedHead);
  (spotifyRecord.savedTracks||[]).slice(0,100).forEach(t=>{const row=el('div','music-account-track');const meta=el('div','music-account-track-meta');meta.append(el('strong','',t.name),el('span','',t.artist));const link=el('a','music-account-open','播放 ↗');link.href=t.url;link.target='_blank';link.rel='noopener noreferrer';row.append(meta,link);cached.append(row)});
  if(spotifyRecord.syncedAt)cached.append(el('p','music-account-sync-time','上次同步：'+new Date(spotifyRecord.syncedAt).toLocaleString()));
 }}
}

const NETEASE='netease';
let neteaseRecord=null,neteaseLoginCancelled=false,neteasePollBusy=false;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function setupAccountsDrawer(){
 const page=$('music'),panel=$('musicAccountsPanel');if(!page||!panel||$('lrMusicAccountsOverlay'))return;
 const overlay=el('div','lr-music-accounts-overlay');overlay.id='lrMusicAccountsOverlay';overlay.hidden=true;
 const shell=el('section','lr-music-accounts-drawer');shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');shell.setAttribute('aria-labelledby','lrMusicAccountsDrawerTitle');
 const head=el('header','lr-music-accounts-drawer-head');
 const copy=el('div','lr-music-accounts-drawer-heading');copy.append(el('span','', 'CONNECTED MUSIC'),el('strong','', '音乐账号'));copy.lastChild.id='lrMusicAccountsDrawerTitle';
 const close=el('button','lr-music-accounts-drawer-close','×');close.type='button';close.setAttribute('aria-label','关闭音乐账号管理');
 head.append(copy,close);shell.append(head,panel);overlay.append(shell);page.append(overlay);
 const closeDrawer=()=>{overlay.hidden=true;document.body.classList.remove('lr-music-accounts-open');};
 close.addEventListener('click',closeDrawer);
 overlay.addEventListener('click',e=>{if(e.target===overlay)closeDrawer()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)closeDrawer()});
 const actionButton=$('systemAppbarAction');
 const syncAction=()=>{if(page.classList.contains('active')&&actionButton){actionButton.textContent='♫';actionButton.setAttribute('aria-label','音乐账号管理');actionButton.style.cursor='pointer'}};
 syncAction();
 if('MutationObserver'in window){const observer=new MutationObserver(syncAction);observer.observe(page,{attributes:true,attributeFilter:['class']});}
 document.addEventListener('click',e=>{
  const action=e.target.closest?.('#systemAppbarAction');
  if(!action||!$('music')?.classList.contains('active'))return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  overlay.hidden=false;document.body.classList.add('lr-music-accounts-open');
  panel.scrollTop=0;close.focus({preventScroll:true});
 },true);
 window.LRMusicOpenAccounts=()=>{overlay.hidden=false;document.body.classList.add('lr-music-accounts-open');close.focus({preventScroll:true})};
}
function neteaseApiBase(){return String(neteaseRecord?.apiBase||'').trim().replace(/\/+$/,'')}
async function neteaseApi(path,params={},options={}){
 const base=neteaseApiBase();if(!base)throw new Error('请先设置你自己部署的网易云 API 地址');
 let url;try{url=new URL(path.replace(/^\/+/, '')+'',base+'/')}catch{throw new Error('网易云 API 地址不正确')}
 Object.entries(params||{}).forEach(([key,value])=>{if(value!==undefined&&value!==null)url.searchParams.set(key,String(value))});
 if(options.cookie)url.searchParams.set('cookie',options.cookie);
 url.searchParams.set('timestamp',String(Date.now()));
 const response=await fetch(url.toString(),{method:'GET',cache:'no-store',credentials:'omit',headers:{Accept:'application/json'}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(`网易云 API HTTP ${response.status}`);
 if(options.allowQrStatus)return data;
 const code=Number(data.code??data.data?.code??200);
 if(code!==200&&code!==0)throw new Error(data.message||data.msg||`网易云 API 返回 ${code}`);
 return data;
}
function ncmData(result){return result?.data&&typeof result.data==='object'?result.data:result||{}}
function normalizeNeteaseSong(song){
 const id=String(song?.id??song?.songId??'');if(!id)return null;
 const artists=Array.isArray(song.ar)?song.ar.map(x=>x?.name).filter(Boolean).join(' / '):
  Array.isArray(song.artists)?song.artists.map(x=>x?.name).filter(Boolean).join(' / '):String(song.artist||'');
 const album=song.al||song.album||{};
 return {id,title:String(song.name||song.title||'未知歌曲'),artist:artists,album:String(album.name||song.albumName||''),cover:String(album.picUrl||song.picUrl||song.cover||''),url:`https://music.163.com/#/song?id=${encodeURIComponent(id)}`};
}
async function startNeteaseQr(){
 if(neteasePollBusy)return;
 if(!neteaseApiBase()){showNeteaseSetup(true);toast('请先设置你自己部署的网易云 API 地址');return}
 neteasePollBusy=true;neteaseLoginCancelled=false;
 const connect=$('musicNeteaseConnect');if(connect){connect.disabled=true;connect.textContent='正在生成二维码…'}
 const box=$('musicNeteaseQrBox'),image=$('musicNeteaseQrImage'),hint=$('musicNeteaseQrHint');if(box)box.hidden=false;if(image)image.removeAttribute('src');
 try{
  const keyResponse=await neteaseApi('/login/qr/key',{}, {allowQrStatus:true});
  const keyData=ncmData(keyResponse),key=keyData.unikey||keyData.key||keyResponse.unikey;
  if(!key)throw new Error(keyResponse.message||'没有取得登录二维码 Key');
  const qrResponse=await neteaseApi('/login/qr/create',{key,qrimg:'true'},{allowQrStatus:true});
  const qrData=ncmData(qrResponse),qrimg=qrData.qrimg||qrResponse.qrimg,qrurl=qrData.qrurl||qrResponse.qrurl;
  if(image){
   if(qrimg){image.src=String(qrimg).startsWith('data:')?qrimg:`data:image/png;base64,${qrimg}`}
   else if(qrurl){throw new Error('API 仅返回二维码链接而未返回二维码图片；请确认社区 API 支持 qrimg=true。为保护一次性登录码，LOVE RECORD 不会把二维码交给外部二维码网站代绘。')}
   else throw new Error('网易云没有返回二维码图片');
  }
  if(hint)hint.textContent='请用网易云音乐 APP 扫描并确认登录。二维码约 5 分钟有效。';
  if(connect)connect.textContent='等待扫码…';
  for(let attempt=0;attempt<145&&!neteaseLoginCancelled;attempt++){
   await sleep(2100);if(neteaseLoginCancelled)break;
   const check=await neteaseApi('/login/qr/check',{key},{allowQrStatus:true});
   const payload=ncmData(check),status=Number(check.code??payload.code??0);
   if(status===801){if(hint)hint.textContent='等待网易云 APP 扫描…';continue}
   if(status===802){if(hint)hint.textContent='已扫描，请在网易云 APP 确认登录…';continue}
   if(status===800){throw new Error('二维码已过期，请重新生成')}
   if(status===803){
    const cookie=String(check.cookie||payload.cookie||check.data?.cookie||'');
    if(!cookie)throw new Error('扫码成功，但 API 没有返回登录会话。请检查 API 部署版本。');
    neteaseRecord={...(neteaseRecord||{id:NETEASE}),cookie,apiBase:neteaseApiBase(),connectedAt:Date.now()};
    await saveProvider(neteaseRecord);
    await loadNeteaseProfile();
    if(box)box.hidden=true;
    if(hint)hint.textContent='网易云已连接。';
    if(connect)connect.textContent='重新扫码';
    renderNetease();toast('网易云账号已连接');return;
   }
   if(status&&status!==200)throw new Error(check.message||payload.message||`二维码登录状态异常：${status}`);
  }
  if(neteaseLoginCancelled){if(hint)hint.textContent='已取消扫码。';}
  else throw new Error('等待超时，请重新扫码');
 }catch(error){if(hint)hint.textContent=error.message||'二维码登录失败';toast('网易云登录失败：'+(error.message||error));}
 finally{neteasePollBusy=false;if(connect){connect.disabled=false;connect.textContent=neteaseRecord?.cookie?'重新扫码':'扫码登录'}}
}
function showNeteaseSetup(show=true){
 const box=$('musicNeteaseSetup');if(box)box.hidden=!show;
 if(show){const input=$('musicNeteaseApiBase');if(input)input.value=neteaseRecord?.apiBase||''}
}
async function loadNeteaseProfile(){
 if(!neteaseRecord?.cookie)return null;
 const result=await neteaseApi('/login/status',{}, {cookie:neteaseRecord.cookie});
 const data=ncmData(result),profile=data.profile||result.profile||{},account=data.account||result.account||{};
 neteaseRecord={...neteaseRecord,profile:{id:String(account.id||profile.userId||''),nickname:profile.nickname||account.userName||'网易云用户',avatar:profile.avatarUrl||profile.avatar||'',signature:profile.signature||''}};
 await saveProvider(neteaseRecord);renderNetease();return neteaseRecord.profile;
}
async function fetchNeteaseSongs(ids){
 const all=[];for(let i=0;i<ids.length;i+=100){
  const part=ids.slice(i,i+100);if(!part.length)continue;
  const result=await neteaseApi('/song/detail',{ids:part.join(',')},{cookie:neteaseRecord.cookie});
  const data=ncmData(result),songs=data.songs||result.songs||[];all.push(...songs);
 }
 return all.map(normalizeNeteaseSong).filter(Boolean);
}
async function syncNetease(){
 const button=$('musicNeteaseSync');if(button){button.disabled=true;button.textContent='正在同步…'}
 try{
  const profile=await loadNeteaseProfile(),uid=profile?.id;if(!uid)throw new Error('没有读取到网易云用户 ID，请重新扫码');
  const [likedResult,playlistResult]=await Promise.all([
   neteaseApi('/likelist',{uid},{cookie:neteaseRecord.cookie}),
   neteaseApi('/user/playlist',{uid,limit:100,offset:0},{cookie:neteaseRecord.cookie})
  ]);
  const likedData=ncmData(likedResult),rawLiked=likedData.songs||likedResult.songs||[];
  let liked=rawLiked.map(normalizeNeteaseSong).filter(Boolean);
  if(!liked.length){
   const ids=(likedData.ids||likedResult.ids||[]).map(String).filter(Boolean);
   liked=await fetchNeteaseSongs(ids.slice(0,500));
  }
  const playlistData=ncmData(playlistResult),playlists=(playlistData.playlist||playlistData.playlists||playlistResult.playlist||[]).map(p=>({
   id:String(p.id),name:p.name||'未命名歌单',cover:p.coverImgUrl||p.coverUrl||'',count:Number(p.trackCount||0),creator:p.creator?.nickname||''
  })).filter(p=>p.id);
  neteaseRecord={...neteaseRecord,likedTracks:liked,playlists,syncedAt:Date.now()};
  await saveProvider(neteaseRecord);
  const imported=await importTracksToLibrary('netease',liked);
  renderNetease();
  toast(`网易云同步完成：${playlists.length} 个歌单 · ${liked.length} 首喜欢的歌曲已加入 LR Library（新增 ${imported.added} 首）`);
 }catch(error){toast('网易云同步失败：'+(error.message||error))}
 finally{if(button){button.disabled=false;button.textContent='同步我的音乐'}}
}
async function importNeteasePlaylist(playlistId){
 try{
  const result=await neteaseApi('/playlist/track/all',{id:playlistId,limit:500,offset:0},{cookie:neteaseRecord.cookie});
  const data=ncmData(result),songs=(data.songs||result.songs||[]).map(normalizeNeteaseSong).filter(Boolean);
  const imported=await importTracksToLibrary('netease',songs);
  toast(`已导入歌单：${songs.length} 首（新增 ${imported.added} 首）`);
 }catch(error){toast('歌单导入失败：'+(error.message||error))}
}
async function importTracksToLibrary(provider,songs){
 const normalized=(songs||[]).map(s=>({
  id:String(s.id||s.remoteId||''),title:s.title||s.name||'',artist:s.artist||'',album:s.album||'',cover:s.cover||s.image||'',
  url:s.url||s.platformUrl|| (provider==='spotify'?spotifyLink(s.id):`https://music.163.com/#/song?id=${encodeURIComponent(s.id)}`)
 })).filter(s=>s.id&&s.title);
 if(typeof window.LRMusicImportTracks!=='function')throw new Error('LOVE RECORD Library 尚未初始化，请重新进入音乐页面');
 return window.LRMusicImportTracks(normalized,provider);
}
function renderNetease(){
 const connected=!!neteaseRecord?.cookie,status=$('musicNeteaseStatus'),connect=$('musicNeteaseConnect'),sync=$('musicNeteaseSync'),disconnect=$('musicNeteaseDisconnect');
 if(status){status.textContent=connected?(neteaseRecord.profile?.nickname||'已连接'):'未连接';status.classList.toggle('is-connected',connected);status.classList.toggle('is-pending',!connected)}
 if(connect){connect.textContent=connected?'重新扫码':'扫码登录'}
 if(sync)sync.hidden=!connected;if(disconnect)disconnect.hidden=!connected;
 const profile=$('musicNeteaseProfile');if(profile){profile.hidden=!connected;profile.innerHTML='';if(connected){if(neteaseRecord.profile?.avatar){const img=el('img','music-account-avatar');img.src=neteaseRecord.profile.avatar;img.alt='网易云头像';profile.append(img)}const meta=el('div','music-account-profile-meta');meta.append(el('strong','',neteaseRecord.profile?.nickname||'网易云用户'),el('span','',`${neteaseRecord.playlists?.length||0} 个歌单 · ${neteaseRecord.likedTracks?.length||0} 首已同步喜欢歌曲`));profile.append(meta)}}
 const cached=$('musicNeteaseCached');if(cached){cached.hidden=!connected;cached.innerHTML='';if(connected){
  const head=el('div','music-account-subhead');head.append(el('strong','','我的网易云歌单'),el('span','',`${neteaseRecord.playlists?.length||0} PLAYLISTS`));cached.append(head);
  (neteaseRecord.playlists||[]).forEach(p=>{const row=el('div','music-account-playlist');if(p.cover){const img=el('img','music-account-playlist-art');img.src=p.cover;img.alt=p.name;row.append(img)}const meta=el('div','music-account-playlist-meta');meta.append(el('strong','',p.name),el('span','',`${p.count} 首 · ${p.creator||'网易云'}`));const open=el('a','music-account-open','打开 ↗');open.href=`https://music.163.com/#/playlist?id=${encodeURIComponent(p.id)}`;open.target='_blank';open.rel='noopener noreferrer';const imp=el('button','music-account-expand','导入到 LR');imp.type='button';imp.addEventListener('click',()=>importNeteasePlaylist(p.id));meta.append(open,imp);row.append(meta);cached.append(row)});
  const likedHead=el('div','music-account-subhead');likedHead.append(el('strong','','我喜欢的音乐'),el('span','',`${neteaseRecord.likedTracks?.length||0} TRACKS`));cached.append(likedHead);
  (neteaseRecord.likedTracks||[]).slice(0,80).forEach(t=>{const row=el('div','music-account-track');const meta=el('div','music-account-track-meta');meta.append(el('strong','',t.title),el('span','',t.artist));const link=el('a','music-account-open','官方播放 ↗');link.href=t.url;link.target='_blank';link.rel='noopener noreferrer';row.append(meta,link);cached.append(row)});
  if(neteaseRecord.syncedAt)cached.append(el('p','music-account-sync-time','上次同步：'+new Date(neteaseRecord.syncedAt).toLocaleString()));
 }}
}
async function init(){
 if(!$('musicAccountsPanel'))return;
 setupAccountsDrawer();
 try{
  await openDB();
  spotifyRecord=await getProvider(SPOTIFY)||{id:SPOTIFY};
  neteaseRecord=await getProvider(NETEASE)||{id:NETEASE};
  renderSpotify();renderNetease();
 }catch(err){console.warn('[LOVE RECORD MUSIC ACCOUNTS]',err);setSpotifyStatus('本地储存不可用',false)}
 $('musicSpotifyConfigure')?.addEventListener('click',()=>showSetup(true));
 $('musicSpotifySaveClient')?.addEventListener('click',async()=>{const value=$('musicSpotifyClientId')?.value.trim()||'';if(!/^[A-Za-z0-9_-]{16,128}$/.test(value)){toast('Client ID 格式不正确，请复制 Spotify Dashboard 中的 Client ID');return}spotifyRecord={...(spotifyRecord||{id:SPOTIFY}),clientId:value};await saveProvider(spotifyRecord);showSetup(false);toast('Spotify Client ID 已保存');renderSpotify()});
 $('musicSpotifyCopyRedirect')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(redirectUri());toast('Redirect URI 已复制')}catch{toast('当前浏览器不允许自动复制，请长按地址复制')}});
 $('musicSpotifyConnect')?.addEventListener('click',()=>startSpotifyAuth().catch(err=>toast('Spotify 授权启动失败：'+err.message)));
 $('musicSpotifySync')?.addEventListener('click',syncSpotify);
 $('musicSpotifyDisconnect')?.addEventListener('click',async()=>{if(!confirm('解除 Spotify 连接？这会清除本设备保存的授权和同步资料；如需撤销 Spotify 端授权，请到 Spotify 账号 Apps 页面处理。'))return;await deleteProvider(SPOTIFY);spotifyRecord={id:SPOTIFY};playlistCache.clear();renderSpotify();toast('Spotify 已解除连接')});
 $('musicNeteaseConfigure')?.addEventListener('click',()=>showNeteaseSetup(true));
 $('musicNeteaseSaveApi')?.addEventListener('click',async()=>{
  const value=String($('musicNeteaseApiBase')?.value||'').trim().replace(/\/+$/,'');
  let parsed;try{parsed=new URL(value)}catch{toast('请填写有效的 HTTPS API 地址');return}
  if(parsed.protocol!=='https:'&&parsed.hostname!=='localhost'&&parsed.hostname!=='127.0.0.1'){toast('为了保护登录凭据，请使用 HTTPS 地址');return}
  neteaseRecord={...(neteaseRecord||{id:NETEASE}),apiBase:value};
  await saveProvider(neteaseRecord);showNeteaseSetup(false);toast('网易云 API 地址已保存');renderNetease();
 });
 $('musicNeteaseConnect')?.addEventListener('click',()=>{if(!neteaseApiBase()){showNeteaseSetup(true);toast('先设置你自己部署的网易云 API 地址');return}startNeteaseQr()});
 $('musicNeteaseSync')?.addEventListener('click',syncNetease);
 $('musicNeteaseDisconnect')?.addEventListener('click',async()=>{if(!confirm('解除网易云连接？这会清除此浏览器保存的网易云登录会话和同步资料。'))return;neteaseLoginCancelled=true;await deleteProvider(NETEASE);neteaseRecord={id:NETEASE};renderNetease();toast('网易云已解除连接')});
 $('musicNeteaseCancelQr')?.addEventListener('click',()=>{neteaseLoginCancelled=true;$('musicNeteaseQrBox').hidden=true;toast('已取消扫码')});
 const handled=await handleSpotifyCallback();if(!handled&&spotifyRecord?.refreshToken&&Number(spotifyRecord.expiresAt||0)<Date.now()){
  try{await ensureAccessToken(true);await saveProvider(spotifyRecord)}catch{}
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
