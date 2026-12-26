/* LOVE RECORD MUSIC ACCOUNTS · Spotify PKCE + NetEase QR login (self-hosted community API) */
(()=>{'use strict';
const DB_NAME='lr-music-accounts-v1',STORE='providers',SPOTIFY='spotify',NETEASE='netease';
const SPOTIFY_AUTHORIZE='https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN='https://accounts.spotify.com/api/token';
const SPOTIFY_API='https://api.spotify.com/v1';
const SCOPES=['user-read-private','playlist-read-private','playlist-read-collaborative','user-library-read','streaming','user-read-playback-state','user-modify-playback-state'];
const $=id=>document.getElementById(id);
let db=null,spotifyRecord=null,neteaseRecord=null,playlistCache=new Map(),qrPollTimer=null,qrKey='',qrActive=false,spotifyPlayer=null,spotifyDeviceId='',spotifySdkPromise=null,spotifyPlayerPromise=null,spotifyProgressTimer=null;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function toast(message){const node=$('musicToast');if(node){node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),3400)}else alert(message)}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'id'})};req.onsuccess=()=>{db=req.result;resolve(db)};req.onerror=()=>reject(req.error||new Error('账号储存初始化失败'))})}
function getProvider(id){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).get(id);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error)})}
function saveProvider(record){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(record);tx.oncomplete=()=>resolve(record);tx.onerror=()=>reject(tx.error||new Error('账号信息保存失败'))})}
function deleteProvider(id){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function redirectUri(){return location.origin+location.pathname}
function randomToken(bytes=48){const a=new Uint8Array(bytes);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('')}
function base64url(bytes){let s='';for(const b of new Uint8Array(bytes))s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
async function challengeFor(verifier){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));return base64url(digest)}
function openExternal(url){if(!url)return;const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.style.display='none';document.body.appendChild(a);a.click();a.remove()}
function spotifyLink(id,type='track'){return `https://open.spotify.com/${type}/${encodeURIComponent(id)}`}
function showSetup(show=true){const box=$('musicSpotifySetup');if(box)box.hidden=!show;if(show){const input=$('musicSpotifyClientId');if(input&&spotifyRecord?.clientId)input.value=spotifyRecord.clientId;const uri=$('musicSpotifyRedirect');if(uri)uri.textContent=redirectUri()}}
function setSpotifyStatus(label,connected=false){const status=$('musicSpotifyStatus');if(status){status.textContent=label;status.classList.toggle('is-connected',connected)}}
function setNeteaseStatus(label,connected=false){const status=$('musicNeteaseStatus');if(status){status.textContent=label;status.classList.toggle('is-connected',connected);status.classList.toggle('is-pending',!connected)}}
function openAccountsPanel(){const panel=$('musicAccountsPanel');if(!panel)return;const backdrop=$('musicAccountsBackdrop');if(backdrop)backdrop.hidden=false;panel.hidden=false;document.body.classList.add('music-accounts-open');$('musicAccountsClose')?.focus({preventScroll:true})}
function closeAccountsPanel(){const panel=$('musicAccountsPanel'),backdrop=$('musicAccountsBackdrop');if(panel)panel.hidden=true;if(backdrop)backdrop.hidden=true;document.body.classList.remove('music-accounts-open');stopQrPolling()}
function toggleAccountsPanel(){if($('musicAccountsPanel')?.hidden)openAccountsPanel();else closeAccountsPanel()}
window.LRMusicAccounts={openPanel:openAccountsPanel,closePanel:closeAccountsPanel,togglePanel:toggleAccountsPanel,getNeteasePlayableUrl,playSpotifyTrack,toggleSpotifyPlayback,pauseSpotifyPlayback,resumeSpotifyPlayback,previousSpotifyTrack,nextSpotifyTrack,seekSpotify,volumeSpotify,getSpotifyState,activateSpotifyElement};

// Spotify Authorization Code + PKCE.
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
 spotifyRecord={...spotifyRecord,accessToken:data.access_token,refreshToken:data.refresh_token||spotifyRecord.refreshToken,expiresAt:Date.now()+Number(data.expires_in||3600)*1000,scope:data.scope||spotifyRecord.scope};await saveProvider(spotifyRecord);return spotifyRecord.accessToken;
}
async function spotifyApi(path,retry=true){
 const token=await ensureAccessToken();const response=await fetch(SPOTIFY_API+path,{headers:{Authorization:`Bearer ${token}`,Accept:'application/json'}});
 if(response.status===401&&retry){await ensureAccessToken(true);return spotifyApi(path,false)}
 const data=await response.json().catch(()=>({}));if(!response.ok){let message=data?.error?.message||`Spotify API HTTP ${response.status}`;if(response.status===403)message='Spotify 拒绝了请求：请检查应用权限、测试用户和 Premium 资格。';if(response.status===429)message='Spotify 请求过于频繁，请稍后同步。';throw new Error(message)}return data;
}
function hasSpotifyScope(scope){return String(spotifyRecord?.scope||'').split(/\s+/).includes(scope)}
function loadSpotifySdk(){
 if(window.Spotify?.Player)return Promise.resolve(window.Spotify);
 if(spotifySdkPromise)return spotifySdkPromise;
 const pending=new Promise((resolve,reject)=>{
  let settled=false;
  const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);if(error)reject(error);else resolve(value)};
  const timer=setTimeout(()=>finish(new Error('Spotify 播放组件加载超时，请检查网络后重试')),18000);
  const previous=window.onSpotifyWebPlaybackSDKReady;
  window.onSpotifyWebPlaybackSDKReady=()=>{try{if(typeof previous==='function')previous()}catch{}finish(null,window.Spotify)};
  let script=document.querySelector('script[data-lr-spotify-sdk]');
  if(!script){script=document.createElement('script');script.src='https://sdk.scdn.co/spotify-player.js';script.async=true;script.dataset.lrSpotifySdk='true';document.head.appendChild(script)}
  script.onerror=()=>finish(new Error('Spotify 官方播放组件加载失败'));
 });
 spotifySdkPromise=pending.catch(error=>{spotifySdkPromise=null;throw error});
 return spotifySdkPromise;
}
function emitSpotifyState(state){
 if(!state){window.dispatchEvent(new CustomEvent('lr-spotify-playback-state',{detail:null}));return}
 const track=state.track_window?.current_track||null;
 const detail={paused:!!state.paused,position:Number(state.position||0),duration:Number(state.duration||0),track:track?{id:track.id,uri:track.uri,name:track.name,artist:(track.artists||[]).map(x=>x.name).join(' / '),album:track.album?.name||'',cover:track.album?.images?.[0]?.url||''}:null,volume:Number(state.volume??0.85)};
 window.dispatchEvent(new CustomEvent('lr-spotify-playback-state',{detail}));
}
async function initializeSpotifyPlayer(){
 if(spotifyPlayer&&spotifyDeviceId)return spotifyPlayer;
 if(spotifyPlayerPromise)return spotifyPlayerPromise;
 if(spotifyPlayer){try{spotifyPlayer.disconnect()}catch{}spotifyPlayer=null}
 if(!hasSpotifyScope('streaming'))throw new Error('Spotify 需要新的播放授权。请点「重新连接 Spotify」，并同意播放权限。');
 spotifyPlayerPromise=(async()=>{
  const sdk=await loadSpotifySdk();
  if(!sdk?.Player)throw new Error('Spotify 播放组件没有正确初始化');
  return new Promise((resolve,reject)=>{
   let settled=false;
   const finishError=message=>{if(settled)return;settled=true;clearTimeout(timer);spotifyPlayerPromise=null;reject(new Error(message||'Spotify 播放器连接失败'))};
   const timer=setTimeout(()=>finishError('连接 Spotify 播放设备超时，请重新点播放'),22000);
   const player=new sdk.Player({name:'LOVE RECORD',volume:0.85,getOAuthToken:cb=>ensureAccessToken().then(cb).catch(error=>{console.warn('[LR Spotify token]',error);finishError(error.message)})});
   spotifyPlayer=player;
   player.addListener('ready',({device_id})=>{spotifyDeviceId=device_id;window.dispatchEvent(new CustomEvent('lr-spotify-device-state',{detail:{ready:true,deviceId:device_id}}));if(!settled){settled=true;clearTimeout(timer);resolve(player)}spotifyPlayerPromise=null;if(!spotifyProgressTimer)spotifyProgressTimer=setInterval(()=>{if(!spotifyPlayer)return;spotifyPlayer.getCurrentState().then(emitSpotifyState).catch(()=>{})},1000)});
   player.addListener('not_ready',({device_id})=>{if(spotifyDeviceId===device_id){spotifyDeviceId='';spotifyPlayerPromise=null}window.dispatchEvent(new CustomEvent('lr-spotify-device-state',{detail:{ready:false}}))});
   player.addListener('player_state_changed',emitSpotifyState);
   player.addListener('initialization_error',({message})=>finishError('Spotify 播放组件初始化失败：'+message));
   player.addListener('authentication_error',({message})=>finishError('Spotify 授权失效：'+message+'，请重新连接'));
   player.addListener('account_error',({message})=>finishError('Spotify 账号无法启用网页播放：'+message+'。请确认 Premium 会员状态'));
   player.addListener('playback_error',({message})=>toast('Spotify 播放失败：'+message));
   player.addListener('autoplay_failed',()=>toast('浏览器需要确认播放，请再点一次播放键'));
   player.connect().then(ok=>{if(!ok)finishError('Spotify 播放设备连接失败，请检查网络或重新连接账号')}).catch(error=>finishError(error.message));
  });
 })();
 try{return await spotifyPlayerPromise}catch(error){spotifyPlayerPromise=null;throw error}
}
async function spotifyPlaybackRequest(path,body,retry=true){
 const token=await ensureAccessToken();
 const response=await fetch(SPOTIFY_API+path,{method:'PUT',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body||{})});
 if(response.status===401&&retry){await ensureAccessToken(true);return spotifyPlaybackRequest(path,body,false)}
 if(!response.ok){const data=await response.json().catch(()=>({}));let message=data?.error?.message||`Spotify 播放控制失败（HTTP ${response.status}）`;if(response.status===403)message='Spotify 拒绝播放请求：请重新授权播放权限，并确认 Premium 会员状态。';if(response.status===404)message='Spotify 没有找到可用的播放设备，请重新连接后再试。';if(response.status===429)message='Spotify 请求过于频繁，请稍后再试。';throw new Error(message)}
 return true;
}
async function activateSpotifyElement(){if(spotifyPlayer?.activateElement)return spotifyPlayer.activateElement();return false}
async function playSpotifyTrack(trackId){
 const id=String(trackId||'').trim();if(!/^[A-Za-z0-9]{10,64}$/.test(id))throw new Error('Spotify 歌曲编号无效，请重新同步收藏歌曲');
 if(!hasSpotifyScope('streaming')||!hasSpotifyScope('user-modify-playback-state'))throw new Error('请先重新连接 Spotify，并同意「网页播放」权限');
 // The SDK is pre-warmed after login. Keep activateElement inside the tap handler
 // so mobile browsers can associate playback with the user's gesture.
 const activation=spotifyPlayer?.activateElement?.();
 await initializeSpotifyPlayer();
 if(!spotifyDeviceId)throw new Error('Spotify 播放设备尚未就绪，请再点一次播放键');
 if(activation)await activation.catch(()=>{});
 await spotifyPlaybackRequest('/me/player/play?device_id='+encodeURIComponent(spotifyDeviceId),{uris:['spotify:track:'+id]});
 return true;
}
async function toggleSpotifyPlayback(){const p=await initializeSpotifyPlayer();await p.activateElement?.();return p.togglePlay()}
async function pauseSpotifyPlayback(){if(!spotifyPlayer)return;return spotifyPlayer.pause()}
async function resumeSpotifyPlayback(){const p=await initializeSpotifyPlayer();await p.activateElement?.();return p.resume()}
async function previousSpotifyTrack(){const p=await initializeSpotifyPlayer();return p.previousTrack()}
async function nextSpotifyTrack(){const p=await initializeSpotifyPlayer();return p.nextTrack()}
async function seekSpotify(seconds){if(!spotifyPlayer)return;const ms=Math.max(0,Number(seconds)||0)*1000;return spotifyPlayer.seek(ms)}
async function volumeSpotify(value){if(!spotifyPlayer)return;return spotifyPlayer.setVolume(Math.min(1,Math.max(0,Number(value)||0)))}
async function getSpotifyState(){if(!spotifyPlayer)return null;const state=await spotifyPlayer.getCurrentState();emitSpotifyState(state);return state}
async function startSpotifyAuth(){
 if(!spotifyRecord?.clientId){showSetup(true);toast('先填写 Spotify Developer App 的 Client ID');return}
 const verifier=randomToken(48),state=randomToken(16),challenge=await challengeFor(verifier);sessionStorage.setItem('lr_spotify_pkce_verifier',verifier);sessionStorage.setItem('lr_spotify_oauth_state',state);
 const params=new URLSearchParams({client_id:spotifyRecord.clientId,response_type:'code',redirect_uri:redirectUri(),code_challenge_method:'S256',code_challenge:challenge,state,scope:SCOPES.join(' ')});location.assign(`${SPOTIFY_AUTHORIZE}?${params.toString()}`);
}
async function handleSpotifyCallback(){
 const url=new URL(location.href),code=url.searchParams.get('code'),state=url.searchParams.get('state'),error=url.searchParams.get('error');if(!code&&!error)return false;
 const expected=sessionStorage.getItem('lr_spotify_oauth_state'),verifier=sessionStorage.getItem('lr_spotify_pkce_verifier');
 if(!expected||!state||state!==expected){cleanOAuthParams(url);toast('Spotify 授权状态校验失败，请重新连接');return true}
 cleanOAuthParams(url);sessionStorage.removeItem('lr_spotify_oauth_state');if(error){sessionStorage.removeItem('lr_spotify_pkce_verifier');toast('Spotify 授权未完成：'+error);return true}if(!verifier){toast('找不到 Spotify PKCE 验证信息，请重新连接');return true}
 try{const record=spotifyRecord||await getProvider(SPOTIFY)||{id:SPOTIFY};if(!record.clientId)throw new Error('找不到 Spotify Client ID，请重新设置');const body=new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:redirectUri(),client_id:record.clientId,code_verifier:verifier});const response=await fetch(SPOTIFY_TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error_description||data.error||`Spotify 授权失败（${response.status}）`);spotifyRecord={...record,accessToken:data.access_token,refreshToken:data.refresh_token||'',expiresAt:Date.now()+Number(data.expires_in||3600)*1000,scope:data.scope||SCOPES.join(' '),connectedAt:Date.now()};await saveProvider(spotifyRecord);sessionStorage.removeItem('lr_spotify_pkce_verifier');await loadSpotifyProfile();toast('Spotify 已连接成功，正在准备 LOVE RECORD 播放器…');if(typeof window.nav==='function')window.nav('music');openAccountsPanel();initializeSpotifyPlayer().catch(err=>toast(err.message));}
 catch(err){toast('Spotify 连接失败：'+err.message)}return true;
}
function cleanOAuthParams(url){url.searchParams.delete('code');url.searchParams.delete('state');url.searchParams.delete('error');url.searchParams.delete('error_description');try{history.replaceState({},document.title,url.pathname+url.search+url.hash)}catch{}}
async function loadSpotifyProfile(){const profile=await spotifyApi('/me');spotifyRecord={...spotifyRecord,profile:{id:profile.id,displayName:profile.display_name||profile.id,uri:profile.uri,externalUrl:profile.external_urls?.spotify||'https://open.spotify.com',country:profile.country||'',product:profile.product||''}};await saveProvider(spotifyRecord);renderSpotify();return profile}
async function fetchPaged(path,maxItems=300){let next=path,all=[];while(next&&all.length<maxItems){const page=next.startsWith('https://api.spotify.com')?await fetchSpotifyUrl(next):await spotifyApi(next);const items=Array.isArray(page.items)?page.items:[];all.push(...items);next=page.next||null}return all.slice(0,maxItems)}
async function fetchSpotifyUrl(url){const token=await ensureAccessToken();const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`}});if(response.status===401){await ensureAccessToken(true);return fetchSpotifyUrl(url)}const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data?.error?.message||`Spotify API HTTP ${response.status}`);return data}
function normalizeSpotifyTrack(item){const t=item?.track||item?.item||item;if(!t||t.type!=='track'||!t.id)return null;return {id:t.id,name:t.name||'未知歌曲',artist:(t.artists||[]).map(a=>a.name).filter(Boolean).join(' / '),album:t.album?.name||'',image:t.album?.images?.[0]?.url||'',url:t.external_urls?.spotify||spotifyLink(t.id),addedAt:item?.added_at||''}}
async function syncSpotify(){
 const sync=$('musicSpotifySync');if(sync){sync.disabled=true;sync.textContent='同步中…'}
 try{await loadSpotifyProfile();const [playlists,savedTracks]=await Promise.all([fetchPaged('/me/playlists?limit=50&offset=0',300),fetchPaged('/me/tracks?limit=50&offset=0',300)]);const normalized=savedTracks.map(normalizeSpotifyTrack).filter(Boolean);spotifyRecord={...spotifyRecord,playlists:playlists.map(p=>({id:p.id,name:p.name||'未命名歌单',image:p.images?.[0]?.url||'',total:Number(p.items?.total??p.tracks?.total??0),url:p.external_urls?.spotify||spotifyLink(p.id,'playlist'),owner:p.owner?.display_name||p.owner?.id||''})),savedTracks:normalized,syncedAt:Date.now()};await saveProvider(spotifyRecord);const count=await window.LRMusicLibrary?.syncAccountTracks('spotify',normalized);renderSpotify();toast(`Spotify 已同步到 My Library：${count??normalized.length} 首收藏歌曲`)}
 catch(err){toast('Spotify 同步失败：'+err.message)}finally{if(sync){sync.disabled=false;sync.textContent='同步到 My Library'}}
}
function renderSpotify(){
 const profile=spotifyRecord?.profile,connected=!!(spotifyRecord?.accessToken||spotifyRecord?.refreshToken);setSpotifyStatus(connected?(profile?.displayName||'已连接'):'未连接',connected);
 const connect=$('musicSpotifyConnect'),sync=$('musicSpotifySync'),disconnect=$('musicSpotifyDisconnect');if(connect){connect.textContent=connected?'重新连接':'连接 Spotify';connect.hidden=false}if(sync)sync.hidden=!connected;if(disconnect)disconnect.hidden=!connected;
 const details=$('musicSpotifyProfile');if(details){details.hidden=!connected;details.innerHTML='';if(connected){const meta=el('div','music-account-profile-meta');const hasStreaming=hasSpotifyScope('streaming')&&hasSpotifyScope('user-modify-playback-state');meta.append(el('strong','',profile?.displayName||'Spotify 用户'),el('span','',`${spotifyRecord.playlists?.length||0} 个歌单 · ${spotifyRecord.savedTracks?.length||0} 首收藏已同步到 My Library${hasStreaming?'':' · 需要重新授权完整播放'}`));details.append(meta)}}
 const setup=$('musicSpotifySetup');if(setup)setup.hidden=true;
}

// NetEase QR login via a user-configured, self-hosted community NeteaseCloudMusicApi endpoint.
function normalizeApiBase(value){let u;try{u=new URL(String(value||'').trim())}catch{throw new Error('请输入完整的 HTTPS API 地址')};if(!['https:','http:'].includes(u.protocol))throw new Error('API 地址必须使用 HTTP 或 HTTPS');return u.href.replace(/\/$/,'')}
function setNeteaseApiSetup(show=true){const box=$('musicNeteaseSetup');if(box)box.hidden=!show;if(show&&$('musicNeteaseApiBase'))$('musicNeteaseApiBase').value=neteaseRecord?.apiBase||''}
async function neteaseJson(path,params={}){
 if(!neteaseRecord?.apiBase)throw new Error('请先设置你自己部署的网易云 API 地址');
 const url=new URL(neteaseRecord.apiBase.replace(/\/$/, '')+'/'+String(path).replace(/^\//,''));
 Object.entries({...params,timestamp:Date.now()}).forEach(([k,v])=>{if(v!==undefined&&v!==null)url.searchParams.set(k,String(v))});
 const response=await fetch(url.toString(),{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'follow',headers:{Accept:'application/json'}});
 if(response.redirected)throw new Error('网易云 API 把扫码请求重定向到了网页。请检查「API 地址」是否填写为自建 API 服务根地址，而不是网易云官网或前端页面。');
 const text=await response.text();let data;try{data=JSON.parse(text)}catch{throw new Error(`网易云 API 没有返回 JSON（HTTP ${response.status}），请确认填写的是 API 服务根地址`)}
 if(!response.ok)throw new Error(data?.message||`网易云 API HTTP ${response.status}`);
 if(data?.code===301||(data?.code===502&&!String(path).replace(/^\/+/, '').startsWith('login/qr/check')))throw new Error(data.message||'网易云登录状态无效，请重新扫码');
 return data;
}
function apiData(data){return data?.data??data?.result??data??{}}
function findNestedValue(root,keys,maxDepth=5){
 const wanted=new Set(keys),queue=[{value:root,depth:0}],seen=new Set();
 while(queue.length){const {value,depth}=queue.shift();if(!value||typeof value!=='object'||seen.has(value)||depth>maxDepth)continue;seen.add(value);
  for(const [key,item] of Object.entries(value)){if(wanted.has(key)&&item!==undefined&&item!==null&&item!=='')return item}
  for(const item of Object.values(value))if(item&&typeof item==='object')queue.push({value:item,depth:depth+1});
 }
 return '';
}
async function getNeteasePlayableUrl(songId){
 if(!neteaseRecord?.apiBase)throw new Error('请先在音乐账号设置中保存网易云 API 地址');
 if(!neteaseRecord?.cookie)throw new Error('网易云登录状态已失效，请重新扫码登录');
 const id=String(songId||'').trim();if(!/^\d+$/.test(id))throw new Error('网易云歌曲编号无效，请重新同步这首歌');
 const cookie=[neteaseRecord.cookie,'os=pc'].filter(Boolean).join('; ');
 let lastError=null;
 for(const level of ['exhigh','higher','standard']){
  try{
   const result=await neteaseJson('/song/url/v1',{id,level,cookie});
   const payload=apiData(result);
   const item=Array.isArray(payload)?payload[0]:(Array.isArray(payload?.data)?payload.data[0]:(payload?.data||payload));
   const url=String(item?.url||item?.urlInfo?.url||result?.url||'');
   if(/^https?:\/\//i.test(url))return url;
   lastError=new Error(item?.message||item?.msg||'网易云没有返回可播放音源');
  }catch(error){lastError=error}
 }
 // Compatibility fallback for self-hosted API deployments that still expose the legacy route.
 try{
  const result=await neteaseJson('/song/url',{id,br:320000,cookie});
  const payload=apiData(result);
  const item=Array.isArray(payload)?payload[0]:(Array.isArray(payload?.data)?payload.data[0]:(payload?.data||payload));
  const url=String(item?.url||item?.urlInfo?.url||result?.url||'');
  if(/^https?:\/\//i.test(url))return url;
  if(item?.message||item?.msg)lastError=new Error(item.message||item.msg);
 }catch(error){lastError=error}
 throw new Error(lastError?.message||'网易云没有返回可播放音源，歌曲可能受版权、会员或地区限制');
}
function showNeteaseQr(show){const box=$('musicNeteaseQr');if(box)box.hidden=!show}
function loadQrRenderer(){
 if(window.QRCode)return Promise.resolve(window.QRCode);
 if(window.__lrQrRendererPromise)return window.__lrQrRendererPromise;
 const pending=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';script.async=true;script.referrerPolicy='no-referrer';
  script.onload=()=>window.QRCode?resolve(window.QRCode):reject(new Error('二维码组件没有正确加载'));
  script.onerror=()=>reject(new Error('二维码组件加载失败；请检查网络后刷新二维码'));
  document.head.appendChild(script);
 });
 window.__lrQrRendererPromise=pending.catch(error=>{window.__lrQrRendererPromise=null;throw error});
 return window.__lrQrRendererPromise;
}
async function renderNeteaseQr(image,qrurl){
 const img=$('musicNeteaseQrImage'),fallback=$('musicNeteaseQrFallback');
 if(fallback){fallback.replaceChildren();fallback.hidden=true}
 if(image){if(img){img.hidden=false;const value=String(image).trim();img.src=/^(?:data:image\/|https?:\/\/)/i.test(value)?value:'data:image/png;base64,'+value}return}
 if(qrurl&&fallback){
  if(img){img.removeAttribute('src');img.hidden=true}
  const QR=await loadQrRenderer();fallback.hidden=false;new QR(fallback,{text:String(qrurl),width:220,height:220,colorDark:'#111111',colorLight:'#ffffff',correctLevel:QR.CorrectLevel.M});return;
 }
 throw new Error('API 没有返回二维码图片或二维码内容，请检查 API 版本');
}
function stopQrPolling(){qrActive=false;if(qrPollTimer){clearTimeout(qrPollTimer);qrPollTimer=null}}
function cookieFromQrResult(result){let value=result?.cookie||result?.cookies||result?.data?.cookie||result?.data?.cookies||result?.data?.data?.cookie||result?.data?.data?.cookies||'';if(Array.isArray(value))value=value.map(x=>typeof x==='string'?x:(x?.name&&x?.value?`${x.name}=${x.value}`:'')).filter(Boolean).join('; ');if(typeof value==='object'&&value!==null)value=Object.entries(value).map(([k,v])=>`${k}=${v}`).join('; ');return String(value||'').trim()}
async function startNeteaseQr(){
 if(!neteaseRecord?.apiBase){setNeteaseApiSetup(true);toast('先填写你自己部署的网易云 API 地址');return}
 stopQrPolling();showNeteaseQr(true);$('musicNeteaseQrStatus').textContent='正在向你的 API 申请二维码…';$('musicNeteaseQrImage').removeAttribute('src');
 try{
  const keyResp=await neteaseJson('/login/qr/key');qrKey=String(findNestedValue(keyResp,['unikey','key'])||'');if(!qrKey)throw new Error(keyResp.message||'没有取得二维码 Key');
  const qrResp=await neteaseJson('/login/qr/create',{key:qrKey,qrimg:'true'});const image=findNestedValue(qrResp,['qrimg','qrImage'])||findNestedValue(qrResp,['image']);const qrurl=findNestedValue(qrResp,['qrurl','qrUrl'])||findNestedValue(qrResp,['url']);
  await renderNeteaseQr(image,qrurl);
  $('musicNeteaseQrStatus').textContent='二维码已生成，请使用网易云音乐 APP 扫描';qrActive=true;let checks=0;
  const poll=async()=>{if(!qrActive)return;checks++;try{let result=await neteaseJson('/login/qr/check',{key:qrKey});let status=Number(result.code??result.data?.code??apiData(result).code??0);if(status===502){result=await neteaseJson('/login/qr/check',{key:qrKey,noCookie:'true'});status=Number(result.code??result.data?.code??apiData(result).code??0)}
    if(status===803){stopQrPolling();const cookie=cookieFromQrResult(result);if(!cookie)throw new Error('网易云返回登录成功，但没有返回 Cookie；请刷新二维码重试');neteaseRecord={...(neteaseRecord||{id:NETEASE}),cookie,connectedAt:Date.now()};await saveProvider(neteaseRecord);await loadNeteaseProfile();$('musicNeteaseQrStatus').textContent='登录成功！现在可以同步歌曲了。';toast('网易云扫码登录成功');return}
    if(status===800){stopQrPolling();$('musicNeteaseQrStatus').textContent='二维码已过期，请点击刷新二维码。';return}
    $('musicNeteaseQrStatus').textContent=status===802?'已扫码，请在网易云 APP 确认登录…':'等待使用网易云 APP 扫码…';
   }catch(error){$('musicNeteaseQrStatus').textContent='检查登录状态失败：'+error.message;if(checks>4){stopQrPolling();return}}
   if(qrActive&&checks<90)qrPollTimer=setTimeout(poll,2500);else if(qrActive){stopQrPolling();$('musicNeteaseQrStatus').textContent='二维码等待超时，请刷新二维码。'}
  };qrPollTimer=setTimeout(poll,1800);
 }catch(error){stopQrPolling();$('musicNeteaseQrStatus').textContent='二维码生成失败：'+error.message;toast('网易云扫码初始化失败：'+error.message)}
}
async function loadNeteaseProfile(){
 if(!neteaseRecord?.cookie)throw new Error('网易云尚未登录');
 let data=await neteaseJson('/login/status',{cookie:neteaseRecord.cookie});let d=apiData(data);let profile=d.profile||d.account?.profile||data.profile||null;
 if(!profile?.userId){const fallback=await neteaseJson('/user/account',{cookie:neteaseRecord.cookie});const f=apiData(fallback);profile=f.profile||f.account?.profile||fallback.profile||null}
 if(!profile?.userId)throw new Error('登录成功，但 API 没有返回用户 ID；请确认网易云 API 版本');
 neteaseRecord={...neteaseRecord,profile:{userId:String(profile.userId),nickname:profile.nickname||profile.name||'网易云用户'},validatedAt:Date.now()};await saveProvider(neteaseRecord);renderNetease();return neteaseRecord.profile;
}
function normalizeNeteaseSong(song){const id=String(song?.id||song?.songId||'');if(!id)return null;return {id,name:song.name||song.title||'未知歌曲',artist:(song.ar||song.artists||[]).map(x=>x.name||x).filter(Boolean).join(' / '),album:song.al?.name||song.album?.name||'',image:song.al?.picUrl||song.album?.picUrl||'',url:`https://music.163.com/song?id=${encodeURIComponent(id)}`}}
async function getNeteaseLikedTracks(){
 const uid=neteaseRecord?.profile?.userId;if(!uid||!neteaseRecord?.cookie)throw new Error('网易云账号未连接');
 const liked=await neteaseJson('/likelist',{id:uid,cookie:neteaseRecord.cookie});const likedData=apiData(liked);let ids=Array.isArray(likedData)?likedData:(likedData.ids||liked.ids||likedData.list||[]);
 ids=Array.isArray(ids)?ids.map(x=>String(typeof x==='object'?x.id:x)).filter(Boolean):[];if(!ids.length)throw new Error('未读取到「我喜欢的音乐」歌曲 ID，请确认 API 权限和登录状态');
 const songs=[];for(let i=0;i<Math.min(ids.length,600);i+=100){const chunk=ids.slice(i,i+100);const detail=await neteaseJson('/song/detail',{ids:chunk.join(','),cookie:neteaseRecord.cookie});const detailData=apiData(detail);const items=Array.isArray(detailData)?detailData:(detailData.songs||detail.songs||[]);songs.push(...items.map(normalizeNeteaseSong).filter(Boolean))}
 return songs;
}
async function syncNetease(){
 const btn=$('musicNeteaseSync');if(btn){btn.disabled=true;btn.textContent='同步中…'}
 try{if(!neteaseRecord?.cookie)throw new Error('请先扫码登录网易云');if(!neteaseRecord.profile?.userId)await loadNeteaseProfile();const songs=await getNeteaseLikedTracks();const count=await window.LRMusicLibrary?.syncAccountTracks('netease',songs);neteaseRecord={...neteaseRecord,syncedAt:Date.now(),syncedTracks:Number(count??songs.length)};await saveProvider(neteaseRecord);renderNetease();toast(`网易云已同步到 My Library：${count??songs.length} 首喜欢的歌曲`)}catch(error){toast('网易云同步失败：'+error.message)}finally{if(btn){btn.disabled=false;btn.textContent='同步到 My Library'}}
}
function renderNetease(){
 const connected=!!neteaseRecord?.cookie;setNeteaseStatus(connected?(neteaseRecord.profile?.nickname||'已连接'):'未连接',connected);
 const connect=$('musicNeteaseConnect'),sync=$('musicNeteaseSync'),disconnect=$('musicNeteaseDisconnect');if(connect){connect.textContent=connected?'重新扫码登录':'扫码登录';connect.hidden=false}if(sync)sync.hidden=!connected;if(disconnect)disconnect.hidden=!connected;
 const profile=$('musicNeteaseProfile');if(profile){profile.hidden=!connected;profile.innerHTML='';if(connected){const meta=el('div','music-account-profile-meta');meta.append(el('strong','',neteaseRecord.profile?.nickname||'网易云用户'),el('span','',`${neteaseRecord.syncedTracks||0} 首已同步到 My Library`));profile.append(meta)}}
 if($('musicNeteaseApiBase')&&neteaseRecord?.apiBase)$('musicNeteaseApiBase').value=neteaseRecord.apiBase;
}
async function syncCachedAccountTracks(){
 try{if(spotifyRecord?.savedTracks?.length)await window.LRMusicLibrary?.syncAccountTracks('spotify',spotifyRecord.savedTracks)}catch(e){console.warn('[LR MUSIC] Spotify library restore:',e)}
}
async function init(){
 const panel=$('musicAccountsPanel');if(!panel)return;
 // Move modal to body to avoid page scrolling/transform clipping, then create its backdrop.
 const backdrop=document.createElement('div');backdrop.id='musicAccountsBackdrop';backdrop.hidden=true;document.body.appendChild(backdrop);document.body.appendChild(panel);
 panel.hidden=true;
 backdrop.addEventListener('click',closeAccountsPanel);$('musicAccountsClose')?.addEventListener('click',closeAccountsPanel);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)closeAccountsPanel()});
 try{await openDB();spotifyRecord=await getProvider(SPOTIFY)||{id:SPOTIFY};
  // NetEase account integration has been removed from the Music settings UI.
  // Clear its saved local login/API record; online NetEase search remains available.
  await deleteProvider(NETEASE);
  // Remove only tracks previously imported from a NetEase account. Local uploads and Spotify tracks remain untouched.
  await window.LRMusicLibrary?.removeAccountTracks('netease');
  neteaseRecord=null;
  renderSpotify();await syncCachedAccountTracks();}
 catch(err){console.warn('[LOVE RECORD MUSIC ACCOUNTS]',err);setSpotifyStatus('本地储存不可用',false)}
 $('musicSpotifyConfigure')?.addEventListener('click',()=>showSetup(!$('musicSpotifySetup')?.hidden));
 $('musicSpotifySaveClient')?.addEventListener('click',async()=>{const value=$('musicSpotifyClientId')?.value.trim()||'';if(!/^[A-Za-z0-9_-]{16,128}$/.test(value)){toast('Client ID 格式不正确，请复制 Spotify Dashboard 中的 Client ID');return}spotifyRecord={...(spotifyRecord||{id:SPOTIFY}),clientId:value};await saveProvider(spotifyRecord);showSetup(false);toast('Spotify Client ID 已保存');renderSpotify()});
 $('musicSpotifyCopyRedirect')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(redirectUri());toast('Redirect URI 已复制')}catch{toast('当前浏览器不允许自动复制，请长按地址复制')}});
 $('musicSpotifyConnect')?.addEventListener('click',()=>startSpotifyAuth().catch(err=>toast('Spotify 授权启动失败：'+err.message)));
 $('musicSpotifySync')?.addEventListener('click',syncSpotify);
 $('musicSpotifyDisconnect')?.addEventListener('click',async()=>{if(!confirm('解除 Spotify 连接？这会清除本设备保存的授权和同步资料，但不会删除已导入的 Library 歌曲。'))return;await deleteProvider(SPOTIFY);spotifyRecord={id:SPOTIFY};renderSpotify();toast('Spotify 已解除连接；已导入的曲目仍保留在 Library')});
 $('musicNeteaseConfigure')?.addEventListener('click',()=>setNeteaseApiSetup($('musicNeteaseSetup')?.hidden));
 $('musicNeteaseSaveApi')?.addEventListener('click',async()=>{try{const value=normalizeApiBase($('musicNeteaseApiBase')?.value);neteaseRecord={...(neteaseRecord||{id:NETEASE}),apiBase:value};await saveProvider(neteaseRecord);setNeteaseApiSetup(false);toast('网易云 API 地址已保存')}catch(e){toast(e.message)}});
 // Capture these actions at document level so older delegated handlers cannot
 // turn the QR button into a navigation to the provider's web login page.
 document.addEventListener('click',e=>{
  const trigger=e.target?.closest?.('#musicNeteaseConnect, #musicNeteaseQrRefresh');
  if(!trigger)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  startNeteaseQr().catch(err=>toast('网易云二维码失败：'+err.message));
 },true);
 $('musicNeteaseSync')?.addEventListener('click',syncNetease);
 $('musicNeteaseDisconnect')?.addEventListener('click',async()=>{if(!confirm('解除网易云连接？这会删除本设备保存的登录 Cookie，但不会删除已导入的 Library 歌曲。'))return;stopQrPolling();neteaseRecord={id:NETEASE,apiBase:neteaseRecord?.apiBase||''};await saveProvider(neteaseRecord);renderNetease();showNeteaseQr(false);toast('网易云已解除连接')});
 const handled=await handleSpotifyCallback();if(!handled&&spotifyRecord?.refreshToken&&Number(spotifyRecord.expiresAt||0)<Date.now()){try{await ensureAccessToken(true);await saveProvider(spotifyRecord)}catch{}}if(spotifyRecord?.accessToken&&hasSpotifyScope('streaming'))initializeSpotifyPlayer().catch(error=>console.warn('[LR Spotify player warm-up]',error.message));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
