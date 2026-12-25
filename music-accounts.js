/* LOVE RECORD MUSIC ACCOUNTS · Spotify PKCE + NetEase QR login (self-hosted community API) */
(()=>{'use strict';
const DB_NAME='lr-music-accounts-v1',STORE='providers',SPOTIFY='spotify',NETEASE='netease';
const SPOTIFY_AUTHORIZE='https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN='https://accounts.spotify.com/api/token';
const SPOTIFY_API='https://api.spotify.com/v1';
const SCOPES=['user-read-private','playlist-read-private','playlist-read-collaborative','user-library-read'];
const $=id=>document.getElementById(id);
let db=null,spotifyRecord=null,neteaseRecord=null,playlistCache=new Map(),qrPollTimer=null,qrKey='',qrActive=false;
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
window.LRMusicAccounts={openPanel:openAccountsPanel,closePanel:closeAccountsPanel,togglePanel:toggleAccountsPanel,getNeteasePlayableUrl};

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
 try{const record=spotifyRecord||await getProvider(SPOTIFY)||{id:SPOTIFY};if(!record.clientId)throw new Error('找不到 Spotify Client ID，请重新设置');const body=new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:redirectUri(),client_id:record.clientId,code_verifier:verifier});const response=await fetch(SPOTIFY_TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error_description||data.error||`Spotify 授权失败（${response.status}）`);spotifyRecord={...record,accessToken:data.access_token,refreshToken:data.refresh_token||'',expiresAt:Date.now()+Number(data.expires_in||3600)*1000,scope:data.scope||SCOPES.join(' '),connectedAt:Date.now()};await saveProvider(spotifyRecord);sessionStorage.removeItem('lr_spotify_pkce_verifier');await loadSpotifyProfile();toast('Spotify 已连接成功');if(typeof window.nav==='function')window.nav('music');openAccountsPanel();}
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
 const details=$('musicSpotifyProfile');if(details){details.hidden=!connected;details.innerHTML='';if(connected){const meta=el('div','music-account-profile-meta');meta.append(el('strong','',profile?.displayName||'Spotify 用户'),el('span','',`${spotifyRecord.playlists?.length||0} 个歌单 · ${spotifyRecord.savedTracks?.length||0} 首收藏已同步到 My Library`));details.append(meta)}}
 const setup=$('musicSpotifySetup');if(setup)setup.hidden=true;
}

// NetEase QR login via a user-configured, self-hosted community NeteaseCloudMusicApi endpoint.
function normalizeApiBase(value){let u;try{u=new URL(String(value||'').trim())}catch{throw new Error('请输入完整的 HTTPS API 地址')};if(!['https:','http:'].includes(u.protocol))throw new Error('API 地址必须使用 HTTP 或 HTTPS');return u.href.replace(/\/$/,'')}
function setNeteaseApiSetup(show=true){const box=$('musicNeteaseSetup');if(box)box.hidden=!show;if(show&&$('musicNeteaseApiBase'))$('musicNeteaseApiBase').value=neteaseRecord?.apiBase||''}
async function neteaseJson(path,params={}){
 if(!neteaseRecord?.apiBase)throw new Error('请先设置你自己部署的网易云 API 地址');
 const url=new URL(neteaseRecord.apiBase.replace(/\/$/, '')+'/'+String(path).replace(/^\//,''));
 Object.entries({...params,timestamp:Date.now()}).forEach(([k,v])=>{if(v!==undefined&&v!==null)url.searchParams.set(k,String(v))});
 const response=await fetch(url.toString(),{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',headers:{Accept:'application/json'}});
 const text=await response.text();let data;try{data=JSON.parse(text)}catch{throw new Error(`网易云 API 返回非 JSON（HTTP ${response.status}）`)}
 if(!response.ok)throw new Error(data?.message||`网易云 API HTTP ${response.status}`);
 if(data?.code===301||(data?.code===502&&!String(path).replace(/^\/+/, '').startsWith('login/qr/check')))throw new Error(data.message||'网易云登录状态无效，请重新扫码');
 return data;
}
function apiData(data){return data?.data??data?.result??data??{}}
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
function stopQrPolling(){qrActive=false;if(qrPollTimer){clearTimeout(qrPollTimer);qrPollTimer=null}}
function cookieFromQrResult(result){let value=result?.cookie||result?.cookies||result?.data?.cookie||result?.data?.cookies||'';if(Array.isArray(value))value=value.map(x=>typeof x==='string'?x:(x?.name&&x?.value?`${x.name}=${x.value}`:'')).filter(Boolean).join('; ');if(typeof value==='object'&&value!==null)value=Object.entries(value).map(([k,v])=>`${k}=${v}`).join('; ');return String(value||'').trim()}
async function startNeteaseQr(){
 if(!neteaseRecord?.apiBase){setNeteaseApiSetup(true);toast('先填写你自己部署的网易云 API 地址');return}
 stopQrPolling();showNeteaseQr(true);$('musicNeteaseQrStatus').textContent='正在向你的 API 申请二维码…';$('musicNeteaseQrImage').removeAttribute('src');
 try{
  const keyResp=await neteaseJson('/login/qr/key');const keyData=apiData(keyResp);qrKey=String(keyData.unikey||keyData.key||keyResp.unikey||'');if(!qrKey)throw new Error(keyResp.message||'没有取得二维码 Key');
  const qrResp=await neteaseJson('/login/qr/create',{key:qrKey,qrimg:'true'});const qrData=apiData(qrResp);let image=qrData.qrimg||qrResp.qrimg||'';
  if(image&&!/^data:image\//i.test(image))image='data:image/png;base64,'+image;
  if(image)$('musicNeteaseQrImage').src=image;else if(qrData.qrurl){$('musicNeteaseQrImage').alt='二维码图片未返回，请查看扫码链接';$('musicNeteaseQrStatus').textContent='API 未返回二维码图片，请检查 API 版本。'}else throw new Error('API 未返回二维码图片，请确认该接口支持 qrimg=true');
  $('musicNeteaseQrStatus').textContent='请使用网易云音乐 APP 扫描二维码';qrActive=true;let checks=0;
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
 try{if(neteaseRecord?.cachedTracks?.length)await window.LRMusicLibrary?.syncAccountTracks('netease',neteaseRecord.cachedTracks)}catch(e){console.warn('[LR MUSIC] NetEase library restore:',e)}
}
async function init(){
 const panel=$('musicAccountsPanel');if(!panel)return;
 // Move modal to body to avoid page scrolling/transform clipping, then create its backdrop.
 const backdrop=document.createElement('div');backdrop.id='musicAccountsBackdrop';backdrop.hidden=true;document.body.appendChild(backdrop);document.body.appendChild(panel);
 panel.hidden=true;
 backdrop.addEventListener('click',closeAccountsPanel);$('musicAccountsClose')?.addEventListener('click',closeAccountsPanel);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)closeAccountsPanel()});
 try{await openDB();spotifyRecord=await getProvider(SPOTIFY)||{id:SPOTIFY};neteaseRecord=await getProvider(NETEASE)||{id:NETEASE};renderSpotify();renderNetease();await syncCachedAccountTracks();}
 catch(err){console.warn('[LOVE RECORD MUSIC ACCOUNTS]',err);setSpotifyStatus('本地储存不可用',false)}
 $('musicSpotifyConfigure')?.addEventListener('click',()=>showSetup(!$('musicSpotifySetup')?.hidden));
 $('musicSpotifySaveClient')?.addEventListener('click',async()=>{const value=$('musicSpotifyClientId')?.value.trim()||'';if(!/^[A-Za-z0-9_-]{16,128}$/.test(value)){toast('Client ID 格式不正确，请复制 Spotify Dashboard 中的 Client ID');return}spotifyRecord={...(spotifyRecord||{id:SPOTIFY}),clientId:value};await saveProvider(spotifyRecord);showSetup(false);toast('Spotify Client ID 已保存');renderSpotify()});
 $('musicSpotifyCopyRedirect')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(redirectUri());toast('Redirect URI 已复制')}catch{toast('当前浏览器不允许自动复制，请长按地址复制')}});
 $('musicSpotifyConnect')?.addEventListener('click',()=>startSpotifyAuth().catch(err=>toast('Spotify 授权启动失败：'+err.message)));
 $('musicSpotifySync')?.addEventListener('click',syncSpotify);
 $('musicSpotifyDisconnect')?.addEventListener('click',async()=>{if(!confirm('解除 Spotify 连接？这会清除本设备保存的授权和同步资料，但不会删除已导入的 Library 歌曲。'))return;await deleteProvider(SPOTIFY);spotifyRecord={id:SPOTIFY};renderSpotify();toast('Spotify 已解除连接；已导入的曲目仍保留在 Library')});
 $('musicNeteaseConfigure')?.addEventListener('click',()=>setNeteaseApiSetup($('musicNeteaseSetup')?.hidden));
 $('musicNeteaseSaveApi')?.addEventListener('click',async()=>{try{const value=normalizeApiBase($('musicNeteaseApiBase')?.value);neteaseRecord={...(neteaseRecord||{id:NETEASE}),apiBase:value};await saveProvider(neteaseRecord);setNeteaseApiSetup(false);toast('网易云 API 地址已保存')}catch(e){toast(e.message)}});
 $('musicNeteaseConnect')?.addEventListener('click',()=>startNeteaseQr());$('musicNeteaseQrRefresh')?.addEventListener('click',()=>startNeteaseQr());$('musicNeteaseSync')?.addEventListener('click',syncNetease);
 $('musicNeteaseDisconnect')?.addEventListener('click',async()=>{if(!confirm('解除网易云连接？这会删除本设备保存的登录 Cookie，但不会删除已导入的 Library 歌曲。'))return;stopQrPolling();neteaseRecord={id:NETEASE,apiBase:neteaseRecord?.apiBase||''};await saveProvider(neteaseRecord);renderNetease();showNeteaseQr(false);toast('网易云已解除连接')});
 const handled=await handleSpotifyCallback();if(!handled&&spotifyRecord?.refreshToken&&Number(spotifyRecord.expiresAt||0)<Date.now()){try{await ensureAccessToken(true);await saveProvider(spotifyRecord)}catch{}}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
