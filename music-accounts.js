/* LOVE RECORD MUSIC ACCOUNTS · Spotify PKCE + official-link playback · NetEase official handoff */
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
  await saveProvider(spotifyRecord);renderSpotify();toast(`Spotify 已同步：${spotifyRecord.playlists.length} 个歌单 · ${spotifyRecord.savedTracks.length} 首收藏歌曲`);
 }catch(err){toast('同步失败：'+err.message)}
 finally{if(sync){sync.disabled=false;sync.textContent='同步我的音乐'}}
}
async function loadPlaylistTracks(playlistId,host){
 if(playlistCache.has(playlistId)){renderPlaylistTracks(host,playlistCache.get(playlistId));return}
 host.textContent='正在读取歌单…';
 try{const items=await fetchPaged(`/playlists/${encodeURIComponent(playlistId)}/items?limit=50&offset=0`,150);const tracks=items.map(normalizeSpotifyTrack).filter(Boolean);playlistCache.set(playlistId,tracks);renderPlaylistTracks(host,tracks)}catch(err){host.textContent='暂时无法读取歌单内容：'+err.message}
}
function renderPlaylistTracks(host,tracks){host.innerHTML='';if(!tracks.length){host.append(el('div','music-account-empty','这个歌单没有可显示的歌曲。'));return}tracks.forEach(track=>{const row=el('div','music-account-track');const meta=el('div','music-account-track-meta');meta.append(el('strong','',track.name),el('span','',track.artist));const link=el('a','music-account-open','在 Spotify 播放 ↗');link.href=track.url;link.target='_blank';link.rel='noopener noreferrer';row.append(meta,link);host.append(row)})}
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
async function init(){
 if(!$('musicAccountsPanel'))return;
 try{await openDB();spotifyRecord=await getProvider(SPOTIFY)||{id:SPOTIFY};renderSpotify();}
 catch(err){console.warn('[LOVE RECORD MUSIC ACCOUNTS]',err);setSpotifyStatus('本地储存不可用',false)}
 $('musicSpotifyConfigure')?.addEventListener('click',()=>showSetup(true));
 $('musicSpotifySaveClient')?.addEventListener('click',async()=>{const value=$('musicSpotifyClientId')?.value.trim()||'';if(!/^[A-Za-z0-9_-]{16,128}$/.test(value)){toast('Client ID 格式不正确，请复制 Spotify Dashboard 中的 Client ID');return}spotifyRecord={...(spotifyRecord||{id:SPOTIFY}),clientId:value};await saveProvider(spotifyRecord);showSetup(false);toast('Spotify Client ID 已保存');renderSpotify()});
 $('musicSpotifyCopyRedirect')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(redirectUri());toast('Redirect URI 已复制')}catch{toast('当前浏览器不允许自动复制，请长按地址复制')}});
 $('musicSpotifyConnect')?.addEventListener('click',()=>startSpotifyAuth().catch(err=>toast('Spotify 授权启动失败：'+err.message)));
 $('musicSpotifySync')?.addEventListener('click',syncSpotify);
 $('musicSpotifyDisconnect')?.addEventListener('click',async()=>{if(!confirm('解除 Spotify 连接？这会清除本设备保存的授权和同步资料；如需撤销 Spotify 端授权，请到 Spotify 账号 Apps 页面处理。'))return;await deleteProvider(SPOTIFY);spotifyRecord={id:SPOTIFY};playlistCache.clear();renderSpotify();toast('Spotify 已解除连接')});
 $('musicNeteaseConnect')?.addEventListener('click',()=>{openExternal('https://music.163.com/');toast('已打开网易云官方页面。登录不会自动授权 LOVE RECORD；歌单同步仍需网易云官方开发者授权。')});
 const handled=await handleSpotifyCallback();if(!handled&&spotifyRecord?.refreshToken&&Number(spotifyRecord.expiresAt||0)<Date.now()){
  // A quiet refresh keeps the profile state current; failures are shown when the user next requests sync.
  try{await ensureAccessToken(true);await saveProvider(spotifyRecord)}catch{}
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
