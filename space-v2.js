/* LOVE RECORD · SPACE STORY HOME
 * City / map / resident-simulation UI retired.
 * This file now supplies only the homepage source bridge and the SPACE story landing shell.
 */
(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const SETTINGS_KEY='yanyan-love-settings-v5';
  const toast=message=>{
    if(typeof window.toast==='function')window.toast(message);
    else console.info('[SPACE]',message);
  };
  function settings(){
    try{return JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}')||{}}catch(_){return {}}
  }
  function getLiveState(){try{return typeof state!=='undefined'&&state?state:null}catch(_){return null}}
  function getContacts(){
    const byId=new Map();
    const saved=settings();
    (Array.isArray(saved.people)?saved.people:[]).forEach(person=>{
      if(person?.id&&String(person.name||'').trim())byId.set(String(person.id),person);
    });
    const live=getLiveState();
    (Array.isArray(live?.people)?live.people:[]).forEach(person=>{
      if(person?.id&&String(person.name||'').trim())byId.set(String(person.id),person);
    });
    return [...byId.values()].filter(person=>String(person.id)!=='p-yanyan');
  }
  function getSelfPersonas(){
    const live=getLiveState();
    if(Array.isArray(live?.selfPersonas))return live.selfPersonas;
    const saved=settings();
    return Array.isArray(saved.selfPersonas)?saved.selfPersonas:[];
  }
  function getWorldBooks(){
    const live=getLiveState();
    if(Array.isArray(live?.worlds))return live.worlds;
    const saved=settings();
    return Array.isArray(saved.worlds)?saved.worlds:[];
  }
  function apiConfig(){
    const saved=settings(),live=getLiveState()||{};
    return {
      base:String(live.apiBase||saved.apiBase||$('apiBase')?.value||'').trim().replace(/\/+$/,''),
      key:String(live.apiKey||saved.apiKey||$('apiKey')?.value||'').trim(),
      model:String(live.apiModel||saved.apiModel||$('apiModel')?.value||'').trim(),
      temperature:Math.max(0,Math.min(2,Number(live.temperature??saved.temperature??window.LRGetModelTemperature?.()??0.8)||0))
    };
  }
  async function callAPI(system,user,loadingText='正在生成…',inline=false,timeoutMs=30000,options={}){
    const {base,key,model,temperature}=apiConfig();
    if(!base||!key||!model){toast('请先在 LOVE RECORD 的 API 设置里连接模型。');return null;}
    const stream=options?.stream===true;
    const safeTimeout=Math.max(10000,Math.min(180000,Number(timeoutMs)||30000));
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),safeTimeout);
    const status=$('lrStoryLiveStatus');
    if(inline&&status)status.textContent=loadingText;
    try{
      const response=await fetch(base+'/chat/completions',{
        method:'POST',signal:controller.signal,
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+key,'Accept':stream?'text/event-stream, application/json':'application/json'},
        body:JSON.stringify({model,messages:[{role:'system',content:String(system||'')},{role:'user',content:String(user||'')}],temperature,stream})
      });
      if(!response.ok){
        const raw=await response.text();let detail=raw;
        try{const parsed=JSON.parse(raw);detail=parsed.error?.message||parsed.message||raw}catch(_){}
        throw new Error('HTTP '+response.status+' · '+String(detail).slice(0,220));
      }
      const contentType=String(response.headers.get('content-type')||'').toLowerCase();
      if(stream&&response.body?.getReader&&contentType.includes('text/event-stream')){
        const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',content='';
        const consume=line=>{
          const trimmed=line.trim();if(!trimmed.startsWith('data:'))return;
          const payload=trimmed.slice(5).trim();if(!payload||payload==='[DONE]')return;
          let packet;try{packet=JSON.parse(payload)}catch(_){return;}
          if(packet.error)throw new Error(packet.error.message||'流式 API 返回错误');
          const delta=packet.choices?.[0]?.delta?.content??packet.choices?.[0]?.text??packet.choices?.[0]?.message?.content??'';
          const piece=Array.isArray(delta)?delta.map(part=>part?.text||'').join(''):String(delta||'');
          if(piece){content+=piece;try{options?.onDelta?.(piece)}catch(error){console.warn('[SPACE stream callback]',error)}}
        };
        while(true){
          const {value,done}=await reader.read();if(done)break;
          buffer+=decoder.decode(value,{stream:true});let index;
          while((index=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,index).replace(/\r$/,'');buffer=buffer.slice(index+1);consume(line)}
        }
        buffer+=decoder.decode();if(buffer.trim())consume(buffer);
        if(!content.trim())throw new Error('流式 API 返回为空');
        return content.trim();
      }
      const raw=await response.text();let parsed;
      try{parsed=JSON.parse(raw)}catch(_){throw new Error('API 返回不是有效 JSON')}
      let content=parsed?.choices?.[0]?.message?.content??parsed?.choices?.[0]?.text??'';
      if(Array.isArray(content))content=content.map(part=>part?.text||'').join('');
      content=String(content||'').trim();if(!content)throw new Error('API 返回为空');
      if(stream&&options?.onDelta)options.onDelta(content);
      return content;
    }catch(error){
      const message=error?.name==='AbortError'?'API 请求超时（'+Math.round(safeTimeout/1000)+'秒），本次剧情未生成；已保存的故事不会被删除。可以稍后重试。':'API 请求失败：'+(error?.message||'未知错误');
      toast(message);return null;
    }finally{
      clearTimeout(timer);
      if(inline&&status)status.textContent='';
    }
  }
  window.LRSpaceStoryBridge={
    getContacts:()=>getContacts().map(item=>JSON.parse(JSON.stringify(item))),
    getSelfPersonas:()=>getSelfPersonas().map(item=>JSON.parse(JSON.stringify(item))),
    getWorldBooks:()=>getWorldBooks().map(item=>JSON.parse(JSON.stringify(item))),
    callAPI,
    toast
  };
  function openSpaceStoryHome(entryMode='space'){
    const root=$('space');if(!root)return;
    const heartClub=String(entryMode||'space')==='heart-club';
    window.__LR_SPACE_ENTRY_MODE__=heartClub?'heart-club':'space';
    // Clear stale screen modes before activating SPACE. This matters when the
    // entry is opened from a launcher/settings state restored by mobile browsers.
    document.body.classList.remove('launcher-open','settings-open','chat-directory-open','music-open','chat-conversation-open');
    document.querySelectorAll('.page').forEach(page=>{
      const active=page===root;
      page.classList.toggle('active',active);
      if(page.id==='space'){
        page.inert=false;
        page.removeAttribute('aria-hidden');
      }
    });
    root.className='page active lr-space-v2';
    root.style.backgroundImage='none';
    root.style.backgroundColor='var(--space-page-bg, #f7f1f8)';
    root.style.minHeight='calc(100dvh - 52px)';
    root.inert=false;
    root.removeAttribute('aria-hidden');
    root.innerHTML=`
      <div id="lrSpaceV2Directory" class="lr-space-v2-screen">
        <header class="lr-space-v2-head">
          <div>
            <div class="lr-space-v2-kicker">${heartClub?'LOVE RECORD · HEART & PROMISES':'LOVE RECORD · SPACE'}</div>
            <h1>${heartClub?'心动俱乐部':'SPACE'}</h1>
            ${heartClub?'<p class="lr-space-v2-subtitle">把相遇、约会与郑重的承诺，珍藏在同一个地方。</p>':''}
          </div>
        </header>
      </div>`;
    document.querySelectorAll('.page').forEach(page=>{
      const active=page.id==='space';
      page.classList.toggle('active',active);
      if(page.id==='space'){
        page.inert=false;
        page.removeAttribute('aria-hidden');
      }
    });
    document.body.classList.add('lr-space-standalone');
    const nav=document.querySelector('.nav');if(nav){nav.style.setProperty('display','none','important');nav.style.setProperty('visibility','hidden','important');nav.style.setProperty('pointer-events','none','important');nav.setAttribute('aria-hidden','true');}
    $('systemAppbar')?.classList.add('show');
    const appTitle=$('systemAppTitle');if(appTitle)appTitle.textContent=heartClub?'心动俱乐部':'SPACE';
    window.scrollTo(0,0);
    window.dispatchEvent(new CustomEvent('lr-space-v2-ready'));
  }
  window.openLoveRecordSpaceV2=openSpaceStoryHome;
})();
