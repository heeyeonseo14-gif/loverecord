/* LOVE RECORD V28 · Chat settings upgrade
   Adds per-contact profile, persona/world context, memory limit, search,
   confirmed deletion and reversible blocking. Existing app storage is preserved. */
(function () {
  'use strict';
  const STYLE_ID = 'lr-chat-settings-upgrade-style';
  const EXTRA_ID = 'lr-chat-settings-extra';
  const clampMemory = value => Math.min(100, Math.max(1, parseInt(value, 10) || 16));
  const clampReplyCount = value => Math.min(10, Math.max(1, parseInt(value, 10) || 4));
  function splitReplyBubbles(value, limit) {
    const text = String(value || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return [];
    let parts = text.split(/\s*(?:\|\|\||\n\s*\n+)\s*/g).map(x => x.trim()).filter(Boolean);
    if (parts.length === 1 && /\n/.test(text)) parts = text.split(/\n+/).map(x => x.trim()).filter(Boolean);
    if (parts.length === 1 && text.length > 55 && !/\[\[NARRATION\]\]|\[\[\/NARRATION\]\]/i.test(text)) {
      const sentences = text.match(/[^。！？!?；;]+[。！？!?；;]?/g)?.map(x => x.trim()).filter(Boolean) || [text];
      if (sentences.length > 1) { const grouped=[]; let chunk=''; for (const sentence of sentences) { if (chunk && chunk.length + sentence.length > 58) { grouped.push(chunk.trim()); chunk=''; } chunk += sentence; } if (chunk.trim()) grouped.push(chunk.trim()); if (grouped.length > 1) parts=grouped; }
    }
    const max = clampReplyCount(limit);
    if (parts.length > max) parts = [...parts.slice(0, max - 1), parts.slice(max - 1).join(' ')];
    return parts.length ? parts : [text];
  }
  const currentMeta = () => (typeof activeChatContactId !== 'undefined' && activeChatContactId) ? chatMeta(activeChatContactId) : {};
  const safeText = value => String(value == null ? '' : value);
  const DEFAULT_TIME_ZONE = 'Asia/Shanghai';
  function validTimeZone(zone){try{new Intl.DateTimeFormat('zh-CN',{timeZone:zone}).format(new Date());return zone}catch(_){return DEFAULT_TIME_ZONE}}
  function localChatTime(value,zone=DEFAULT_TIME_ZONE){const n=Number(value);if(!Number.isFinite(n)||n<=0)return '时间未知';return new Intl.DateTimeFormat('zh-CN',{timeZone:validTimeZone(zone),year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(n))}
  function localChatClock(meta={}){const zone=validTimeZone(meta.timeZone||DEFAULT_TIME_ZONE),strong=meta.strongTimeAwarenessEnabled!==false;const now=localChatTime(Date.now(),zone);return `当前真实时间（必须采用）：${now}；指定时区：${zone}。${strong?'强烈时间感知已开启：当前时间只代表现在；每条历史消息必须按它自己的时间戳判断事件发生日期；“今天/昨天/明天/前天/上周”等词必须基于对应消息时间戳和指定时区计算。不得把旧事说成今天刚发生，不得凭空推断过了几小时/几天，不得把消息写入时间当成事件发生时间；时间证据不足就自然询问，不可编造。':'强烈时间感知已关闭，但仍须以指定时区当前时间为准，不得伪造时间或篡改历史日期。'}`}
  function stripInternalMessageTime(value){return String(value||'').replace(/【\s*消息(?:真实)?时间\s*[：:][^】]*】/g,'').replace(/\[\s*消息(?:真实)?时间\s*[：:][^\]]*\]/g,'').replace(/^\s*消息(?:真实)?时间\s*[：:][^\r\n]*$/gm,'').replace(/\n{3,}/g,'\n\n').trim()}
  function splitNarrationParts(value){
    const text=String(value||'').replace(/\r\n?/g,'\n');const out=[];const re=/\[\[NARRATION\]\]([\s\S]*?)\[\[\/NARRATION\]\]/gi;let last=0,m;
    const addText=t=>{const v=stripInternalMessageTime(t);if(!v)return;const lines=v.split('\n');let plain=[];const flush=()=>{const block=plain.join('\n').trim();if(block)out.push({kind:'text',text:block});plain=[]};for(const line of lines){const aside=line.trim().match(/^[（(]([^）)]{2,180})[）)]$/);if(aside){flush();out.push({kind:'narration',text:aside[1].trim()})}else plain.push(line)}flush()};
    while((m=re.exec(text))){addText(text.slice(last,m.index));const narration=String(m[1]||'').trim();if(narration)out.push({kind:'narration',text:narration});last=re.lastIndex;}
    addText(text.slice(last));return out.length?out:[{kind:'text',text:stripInternalMessageTime(text)}].filter(x=>x.text);
  }

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${EXTRA_ID}{margin-top:14px}
      #chatSettingsScreen .lr-chat-settings-group .lr-setting-card{background:rgba(255,255,255,.78);border:1px solid var(--line);border-radius:22px;padding:16px;margin:14px 0}
      #chatSettingsScreen .lr-chat-settings-group .lr-setting-card h3{margin:0 0 12px;font-size:17px;font-weight:500}
      /* Mobile-first layout: keep explanatory copy full-width; never squeeze it beside the switch. */
      #chatSettingsScreen .lr-chat-settings-group .lr-background-chat-card{display:flex;flex-direction:column;align-items:stretch;gap:12px;width:100%;min-width:0;box-sizing:border-box;}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-chat-copy{display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-chat-card>.lr-switch{display:flex!important;align-self:flex-start;width:max-content;max-width:100%;min-width:0;box-sizing:border-box;}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-chat-copy h3{margin:0 0 6px;font-size:16px;font-weight:500;color:var(--ink)}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-chat-copy p{margin:0;color:var(--muted);font-size:12px;line-height:1.6;overflow-wrap:anywhere;word-break:normal}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-card{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:19px!important;border:1px solid rgba(183,150,197,.28)!important;background:linear-gradient(135deg,#fff 0%,#faf5fc 58%,#f4edf8 100%)!important;box-shadow:0 9px 24px rgba(113,85,128,.07)}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-heading{display:flex;align-items:center;gap:11px}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-heading h3{margin:0 0 5px;font-size:17px;font-weight:500;color:#594a62}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-heading p{margin:0;color:#988b9e;font-size:12px;line-height:1.5}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-icon{width:36px;height:36px;display:grid;place-items:center;border-radius:13px;background:#eee3f3;color:#9b7cab;font-size:22px;flex:none}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-footnote{margin:12px 0 0 47px;color:#aa9eaf;font-size:11px;line-height:1.5}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch{display:flex!important;align-items:center;gap:8px;padding:8px 10px;border-radius:99px;background:#f0e8f4;color:#8b7396;font-size:11px;white-space:nowrap;flex:none;cursor:pointer}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch input{position:absolute;opacity:0;width:1px;height:1px}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch-track{width:43px;height:25px;border-radius:30px;background:#d8d0dc;position:relative;transition:.2s;flex:none}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch-track:after{content:'';position:absolute;width:19px;height:19px;left:3px;top:3px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0002;transition:.2s}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch input:checked+.lr-switch-track{background:#b796c5}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch input:checked+.lr-switch-track:after{transform:translateX(18px)}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-card.is-off{background:linear-gradient(135deg,#fff,#faf8fb)!important}
      @media(max-width:390px){#chatSettingsScreen .lr-chat-settings-group .lr-narration-card{align-items:flex-start;flex-direction:column}#chatSettingsScreen .lr-chat-settings-group .lr-narration-footnote{margin-left:0}}

      #chatSettingsScreen .lr-chat-settings-group label{display:block;margin:10px 0 7px;color:var(--muted);font-size:13px}
      #chatSettingsScreen .lr-chat-settings-group input,#chatSettingsScreen .lr-chat-settings-group select{width:100%;min-height:46px;border:1px solid var(--line);border-radius:14px;background:#fff;padding:10px 13px;color:var(--ink);font:inherit;box-sizing:border-box}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-interval-setting{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;margin-top:2px}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-interval-setting select{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-interval-setting p{margin:5px 0 0;color:var(--muted);font-size:11px;line-height:1.55}
      #chatSettingsScreen .lr-chat-settings-group .lr-avatar-row{display:flex;align-items:center;gap:13px}
      #chatSettingsScreen .lr-chat-settings-group .lr-my-avatar{width:58px;height:58px;border-radius:19px;background:#e9deef;display:grid;place-items:center;overflow:hidden;color:#8c7597;font-size:20px;flex:none}
      #chatSettingsScreen .lr-chat-settings-group .lr-my-avatar img{width:100%;height:100%;object-fit:cover}
      #chatSettingsScreen .lr-chat-settings-group .lr-action-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
      #chatSettingsScreen .lr-chat-settings-group .lr-action-row .btn{flex:1;min-width:115px}
      #chatSettingsScreen .lr-chat-settings-group .lr-danger{border-color:#d9bfc7;color:#9a5365}
      #chatSettingsScreen .lr-chat-settings-group .lr-search-results{display:grid;gap:8px;margin-top:10px}
      #chatSettingsScreen .lr-chat-settings-group .lr-search-hit{width:100%;text-align:left;border:1px solid var(--line);background:#fff;border-radius:13px;padding:11px 12px;color:var(--ink);font:inherit}
      #chatSettingsScreen .lr-chat-settings-group .lr-search-hit small{display:block;color:var(--muted);margin-bottom:4px}
      #chatSettingsScreen .lr-chat-settings-group .lr-empty{font-size:13px;color:var(--muted);padding:8px 0}
      #chatSettingsScreen .lr-chat-settings-group textarea.lr-custom-css{width:100%;min-height:190px;box-sizing:border-box;border:1px solid var(--line);border-radius:15px;background:#fbf9fc;color:var(--ink);padding:12px;font:12px/1.65 ui-monospace,SFMono-Regular,Consolas,monospace;resize:vertical}
      .chat-message-row.lr-search-highlight .chat-bubble{outline:2px solid #b99ac7;box-shadow:0 0 0 5px rgba(185,154,199,.16)}
      .chat-message-avatar img{width:100%;height:100%;object-fit:cover;border-radius:inherit}
      .lr-inline-narration{font-style:italic;color:inherit;opacity:.78}
      .lr-blocked-tag{font-size:10px;color:#9a5365;border:1px solid #dfc6ce;border-radius:99px;padding:2px 7px;margin-left:6px}
      @media(max-width:420px){#chatSettingsScreen .lr-chat-settings-group .lr-setting-card{padding:14px}}
      body.chat-conversation-open #toast{max-width:calc(100vw - 40px);width:max-content;box-sizing:border-box;text-align:center;line-height:1.45;white-space:normal;border-radius:16px;padding:9px 14px}
    `;
    document.head.appendChild(style);
  }

  function ensureExtraUI() {
    const screen = document.getElementById('chatSettingsScreen');
    if (!screen || document.getElementById(EXTRA_ID)) return;
    const saveButton = document.getElementById('chatSaveSettings');
    const extra = document.createElement('div');
    extra.id = EXTRA_ID;
    extra.innerHTML = `
      <section class="lr-setting-card">
        <h3>我的资料</h3>
        <div class="lr-avatar-row"><div class="lr-my-avatar" id="lrMyAvatarPreview">我</div><div style="flex:1"><div style="font-size:14px">我的头像</div><div class="sub" style="margin-top:4px">只影响我在这位联系人的聊天气泡旁显示的头像。</div><button class="btn" id="lrChooseMyAvatar" type="button" style="margin-top:9px">更换我的头像</button><input id="lrMyAvatarFile" type="file" accept="image/*" hidden></div></div>
        <label for="lrPersonaSelect">我的人设</label><select id="lrPersonaSelect"></select>
        <div class="sub" style="margin-top:7px">从「我的自设」中选择；没有建立自设时会使用默认的我。</div>
      </section>
      <section class="lr-setting-card lr-background-chat-card" id="lrChatBackgroundActivityCard">
        <div class="lr-background-chat-copy"><h3>后台活动</h3><p>允许这位 CHAR 在后台主动联系你。需要同时开启全局「后台活动总开关」；关闭其他聊天不会影响这里。</p></div>
        <label class="lr-switch" for="lrChatBackgroundActivity" aria-label="允许此单聊后台保活">
          <span class="lr-switch-state">后台保活关闭</span>
          <input id="lrChatBackgroundActivity" type="checkbox">
          <span class="lr-switch-track"></span>
        </label>
        <div class="lr-background-interval-setting">
          <label for="lrChatBackgroundInterval">这位角色的主动联系间隔</label>
          <select id="lrChatBackgroundInterval">
            <option value="">跟随全局默认</option><option value="15">每 15 分钟</option><option value="30">每 30 分钟</option><option value="45">每 45 分钟</option>
            <option value="60">每 1 小时</option><option value="90">每 1.5 小时</option><option value="120">每 2 小时</option>
            <option value="180">每 3 小时</option><option value="240">每 4 小时</option><option value="360">每 6 小时</option><option value="720">每 12 小时</option>
          </select>
          <p>选择「跟随全局默认」时，使用设置中心的默认主动联系间隔。</p>
        </div>
      </section>
      <section class="lr-setting-card lr-foreground-autonomous-card" id="lrChatForegroundAutonomousCard">
        <h3>自主发消息</h3>
        <p class="sub">LOVE RECORD 保持打开、你正在使用其他功能时，这位 CHAR 可以按设定间隔主动延续之前的话题。关闭页面或切到后台后，此前台计时会暂停；网页关闭后的消息仍由上面的后台保活负责。</p>
        <label class="lr-switch" for="lrChatForegroundAutonomous" aria-label="允许这位角色在前台自主发消息">
          <span class="lr-switch-state">自主发消息关闭</span>
          <input id="lrChatForegroundAutonomous" type="checkbox">
          <span class="lr-switch-track"></span>
        </label>
        <div class="lr-background-interval-setting">
          <label for="lrChatForegroundInterval">自主发消息间隔</label>
          <select id="lrChatForegroundInterval"><option value="1">每 1 分钟</option><option value="2" selected>每 2 分钟</option><option value="3">每 3 分钟</option><option value="5">每 5 分钟</option><option value="10">每 10 分钟</option><option value="15">每 15 分钟</option><option value="20">每 20 分钟</option><option value="30">每 30 分钟</option></select>
        </div>
        <div class="lr-background-interval-setting">
          <label for="lrChatForegroundCount">每轮消息数</label>
          <select id="lrChatForegroundCount"><option value="2-3" selected>自然发送 2–3 条</option><option value="1">每轮 1 条</option></select>
        </div>
      </section>
      <section class="lr-setting-card" id="lrChatTimeAwarenessCard">
        <h3>时间感知</h3>
        <label class="lr-switch" for="lrChatStrongTimeAwareness"><span class="lr-switch-state">强烈时间感知开启</span><input id="lrChatStrongTimeAwareness" type="checkbox" checked><span class="lr-switch-track"></span></label>
        <label for="lrChatTimeZone">这段单聊使用的时区</label>
        <select id="lrChatTimeZone">
          <option value="Asia/Shanghai" selected>中国 · 上海（UTC+8）</option><option value="Asia/Kuala_Lumpur">马来西亚 · 吉隆坡（UTC+8）</option><option value="Asia/Singapore">新加坡（UTC+8）</option><option value="Asia/Hong_Kong">中国香港（UTC+8）</option><option value="Asia/Taipei">中国台湾 · 台北（UTC+8）</option><option value="Asia/Tokyo">日本 · 东京（UTC+9）</option><option value="Asia/Seoul">韩国 · 首尔（UTC+9）</option><option value="Asia/Bangkok">泰国 · 曼谷（UTC+7）</option><option value="Asia/Dubai">阿联酋 · 迪拜（UTC+4）</option><option value="Europe/London">英国 · 伦敦</option><option value="Europe/Paris">法国 · 巴黎</option><option value="America/New_York">美国 · 纽约</option><option value="America/Los_Angeles">美国 · 洛杉矶</option><option value="Australia/Sydney">澳大利亚 · 悉尼</option><option value="UTC">UTC</option>
        </select>
        <p class="sub">开启后，AI 必须以所选时区的当前日期和时刻为准，并逐条核对历史消息时间戳；不得把旧事说成今天刚发生，也不得擅自跳过时间。</p>
      </section>
      <section class="lr-setting-card lr-narration-card" id="lrChatNarrationCard">
        <div class="lr-narration-copy">
          <div class="lr-narration-heading"><span class="lr-narration-icon">✧</span><div><h3>旁白模式</h3><p>让对话带上动作、神态与环境描写</p></div></div>
          <div class="lr-narration-footnote">关闭后只保留角色对话，不生成旁白。</div>
        </div>
        <label class="lr-switch" for="lrChatNarration" aria-label="旁白模式开关">
          <span class="lr-switch-state">旁白开启</span>
          <input id="lrChatNarration" type="checkbox" checked>
          <span class="lr-switch-track"></span>
        </label>
      </section>
      <section class="lr-setting-card" id="lrReplyCountCard">
        <h3>回复条数</h3>
        <label for="lrReplyCount">单次回复最多几条（1–10）</label>
        <input id="lrReplyCount" type="number" inputmode="numeric" min="1" max="10" step="1" value="4">
        <div class="sub" style="margin-top:7px">每次只调用一次 API。AI 会按自然聊天节奏分成多条消息，最多不超过设定条数。</div>
      </section>
      <section class="lr-setting-card">
        <h3>AI 阅读设置</h3>
        <label for="lrWorldSelect">世界书</label><select id="lrWorldSelect"></select>
        <div class="sub" style="margin-top:7px">选中的世界书会随聊天请求一起发送给 AI。</div>
        <label for="lrMemoryCount">短期记忆条数（1–100）</label><input id="lrMemoryCount" type="number" inputmode="numeric" min="1" max="100" step="1" value="16">
        <div class="sub" style="margin-top:7px">每次请求会带上最近指定条数的聊天消息。</div>
      </section>
      <section class="lr-setting-card">
        <h3>聊天记录</h3>
        <label for="lrSearchKeyword">查找聊天记录</label><input id="lrSearchKeyword" type="search" placeholder="输入关键词搜索这段聊天">
        <div class="lr-action-row"><button class="btn" id="lrSearchButton" type="button">搜索记录</button></div>
        <div class="lr-search-results" id="lrSearchResults"></div>
        <div class="lr-action-row"><button class="btn lr-danger" id="lrDeleteHistory" type="button">删除聊天记录</button></div>
      </section>
      <section class="lr-setting-card">
        <h3>联系人管理</h3>
        <div class="sub">删除只会将联系人从聊天列表移除，并清除这段聊天及聊天设置；人物资料仍保留在「联系人」中，可再次添加。</div>
        <div class="lr-action-row"><button class="btn lr-danger" id="lrDeleteContact" type="button">删除联系人</button><button class="btn" id="lrToggleBlock" type="button">拉黑联系人</button></div>
      </section>`;
    if (saveButton) screen.insertBefore(extra, saveButton);
    else screen.appendChild(extra);
    document.getElementById('lrChooseMyAvatar').onclick = () => document.getElementById('lrMyAvatarFile').click();
    document.getElementById('lrMyAvatarFile').onchange = async event => {
      const file = event.target.files && event.target.files[0]; if (!file) return;
      try {
        const data = await imageToChatData(file, 512);
        editingChatMeta.myAvatar = data;
        document.getElementById('lrMyAvatarPreview').innerHTML = '<img src="' + data + '" alt="我的头像">';
      } catch (_) { toast('我的头像读取失败'); }
      event.target.value = '';
    };
    document.getElementById('lrSearchButton').onclick = searchCurrentThread;
    document.getElementById('lrSearchKeyword').addEventListener('keydown', e => { if (e.key === 'Enter') searchCurrentThread(); });
    document.getElementById('lrDeleteHistory').onclick = deleteCurrentThread;
    document.getElementById('lrDeleteContact').onclick = deleteCurrentContact;
    document.getElementById('lrToggleBlock').onclick = toggleCurrentBlock;
    document.getElementById('lrSearchResults').addEventListener('click', e => {
      const hit = e.target.closest('[data-lr-hit]'); if (!hit) return;
      const index = Number(hit.dataset.lrHit);
      const row = document.querySelectorAll('#chatMessages .chat-message-row')[index];
      if (row) { row.scrollIntoView({behavior:'smooth', block:'center'}); row.classList.add('lr-search-highlight'); setTimeout(() => row.classList.remove('lr-search-highlight'), 2200); }
    });
  }

  function fillExtraUI() {
    ensureExtraUI();
    const meta = currentMeta();
    const timeAwareness = document.getElementById('lrChatStrongTimeAwareness');
    const timeZone = document.getElementById('lrChatTimeZone');
    if (timeAwareness) { timeAwareness.checked = meta.strongTimeAwarenessEnabled !== false; const label=timeAwareness.closest('label')?.querySelector('.lr-switch-state'); if(label)label.textContent=timeAwareness.checked?'强烈时间感知开启':'强烈时间感知关闭'; }
    if (timeZone) { const zone=validTimeZone(meta.timeZone||DEFAULT_TIME_ZONE); timeZone.value=[...timeZone.options].some(o=>o.value===zone)?zone:DEFAULT_TIME_ZONE; }
    const narration = document.getElementById('lrChatNarration');
    const narrationCard = document.getElementById('lrChatNarrationCard');
    if (narration) { narration.checked = meta.narrationEnabled !== false; if (narrationCard) { narrationCard.classList.toggle('is-off', !narration.checked); const label=narrationCard.querySelector('.lr-switch-state'); if(label) label.textContent=narration.checked?'旁白开启':'旁白关闭'; } }
    if (narration && !narration.dataset.lrBound) { narration.dataset.lrBound='1'; narration.addEventListener('change',()=>{ if(narrationCard){narrationCard.classList.toggle('is-off',!narration.checked);const label=narrationCard.querySelector('.lr-switch-state');if(label)label.textContent=narration.checked?'旁白开启':'旁白关闭';} const id=activeChatContactId;if(id){const latest=chatMeta(id);latest.narrationEnabled=!!narration.checked;writeChatMeta(id,latest);editingChatMeta={...editingChatMeta,narrationEnabled:!!narration.checked};} }); }
    const backgroundInterval = document.getElementById('lrChatBackgroundInterval');
    if (backgroundInterval) backgroundInterval.value = meta.backgroundIntervalMinutes ? String(meta.backgroundIntervalMinutes) : '';
    const foregroundActivity = document.getElementById('lrChatForegroundAutonomous');
    const foregroundInterval = document.getElementById('lrChatForegroundInterval');
    const foregroundCount = document.getElementById('lrChatForegroundCount');
    if (foregroundActivity) {
      foregroundActivity.checked = meta.foregroundAutonomousEnabled === true;
      const label = document.querySelector('#lrChatForegroundAutonomousCard .lr-switch-state');
      if (label) label.textContent = foregroundActivity.checked ? '自主发消息开启' : '自主发消息关闭';
      if (!foregroundActivity.dataset.lrBound) {
        foregroundActivity.dataset.lrBound = '1';
        foregroundActivity.addEventListener('change', () => {
          const enabled = !!foregroundActivity.checked;
          const stateLabel = document.querySelector('#lrChatForegroundAutonomousCard .lr-switch-state');
          if (stateLabel) stateLabel.textContent = enabled ? '自主发消息开启' : '自主发消息关闭';
          editingChatMeta = { ...editingChatMeta, foregroundAutonomousEnabled: enabled };
        });
      }
    }
    if (foregroundInterval) foregroundInterval.value = String(Math.min(30, Math.max(1, Number(meta.foregroundIntervalMinutes) || 2)));
    if (foregroundCount) foregroundCount.value = String(meta.foregroundMessagesPerRun || '2-3');
    const backgroundActivity = document.getElementById('lrChatBackgroundActivity');
    const backgroundCard = document.getElementById('lrChatBackgroundActivityCard');
    if (backgroundActivity) {
      backgroundActivity.checked = meta.backgroundActivityEnabled === true;
      const stateLabel = backgroundCard?.querySelector('.lr-switch-state');
      if (stateLabel) stateLabel.textContent = backgroundActivity.checked ? '后台保活开启' : '后台保活关闭';
      if (!backgroundActivity.dataset.lrBound) {
        backgroundActivity.dataset.lrBound = '1';
        backgroundActivity.addEventListener('change', () => {
          const enabled = !!backgroundActivity.checked;
          const label = backgroundCard?.querySelector('.lr-switch-state');
          if (label) label.textContent = enabled ? '后台保活开启' : '后台保活关闭';
          editingChatMeta = { ...editingChatMeta, backgroundActivityEnabled: enabled };
        });
      }
    }
    const avatar = document.getElementById('lrMyAvatarPreview');
    if (avatar) avatar.innerHTML = meta.myAvatar ? '<img src="' + meta.myAvatar + '" alt="我的头像">' : '我';
    const persona = document.getElementById('lrPersonaSelect');
    if (persona) {
      const list = Array.isArray(state.selfPersonas) ? state.selfPersonas : [];
      persona.innerHTML = '<option value="">默认的我</option>' + list.map(p => '<option value="' + esc(p.id) + '">' + esc(p.name || '未命名人设') + '</option>').join('');
      persona.value = meta.personaId || '';
    }
    const world = document.getElementById('lrWorldSelect');
    if (world) {
      const list = Array.isArray(state.worlds) ? state.worlds : [];
      world.innerHTML = '<option value="">不选择世界书</option>' + list.map(w => '<option value="' + esc(w.id) + '">' + esc(w.name || '未命名世界') + '</option>').join('');
      world.value = meta.worldId || '';
    }
    const count = document.getElementById('lrMemoryCount'); if (count) count.value = clampMemory(meta.memoryCount || 16);
    const replyCount = document.getElementById('lrReplyCount'); if (replyCount) { replyCount.value = clampReplyCount(meta.replyCount || 4); if (!replyCount.dataset.lrBound) { replyCount.dataset.lrBound = '1'; replyCount.addEventListener('change', () => { const id = activeChatContactId; if (!id) return; const value = clampReplyCount(replyCount.value); replyCount.value = value; const latest = chatMeta(id); latest.replyCount = value; writeChatMeta(id, latest); editingChatMeta = {...editingChatMeta, replyCount:value}; }); } }
    const blocked = document.getElementById('lrToggleBlock'); if (blocked) { blocked.textContent = meta.blocked ? '取消拉黑' : '拉黑联系人'; blocked.classList.toggle('lr-danger', !meta.blocked); }
    const results = document.getElementById('lrSearchResults'); if (results) results.innerHTML = '';
  }

  function applyMessageAvatars() {
    if (!activeChatContactId) return;
    const meta = chatMeta(activeChatContactId);
    document.querySelectorAll('#chatMessages .chat-message-row').forEach(row => {
      const avatar = row.querySelector('.chat-message-avatar'); if (!avatar) return;
      if (row.classList.contains('user')) avatar.innerHTML = meta.myAvatar ? '<img src="' + meta.myAvatar + '" alt="我">' : '我';
    });
    const headAvatar = document.getElementById('chatPersonAvatar');
    if (headAvatar) {
      const p = contactById(activeChatContactId), src = meta.avatar;
      headAvatar.innerHTML = src ? '<img src="' + src + '" alt="' + esc(p?.name || '联系人') + '">' : esc((p?.name || '♡').slice(0,1));
    }
  }

  function searchCurrentThread() {
    const keyword = document.getElementById('lrSearchKeyword').value.trim().toLocaleLowerCase();
    const box = document.getElementById('lrSearchResults');
    if (!keyword) { box.innerHTML = '<div class="lr-empty">先输入要查找的关键词。</div>'; return; }
    const items = (readChatThreads()[activeChatContactId] || []);
    const hits = [];
    items.forEach((m, index) => { if (safeText(m.text).toLocaleLowerCase().includes(keyword)) hits.push({m,index}); });
    box.innerHTML = hits.length ? hits.slice(-30).reverse().map(({m,index}) => '<button class="lr-search-hit" type="button" data-lr-hit="' + index + '"><small>' + (m.role === 'user' ? '我' : esc(contactById(activeChatContactId)?.name || '联系人')) + ' · ' + esc(m.at ? new Date(m.at).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}) : '') + '</small>' + esc(safeText(m.text).slice(0,180)) + '</button>').join('') : '<div class="lr-empty">没有找到包含「' + esc(keyword) + '」的消息。</div>';
  }

  async function deleteCurrentThread() {
    if (!activeChatContactId) return;
    if (!confirm('确定要删除与「' + (chatShownName(contactById(activeChatContactId)) || '这位联系人') + '」的全部聊天记录吗？聊天消息、该联系人对应的外卖/购物订单卡，以及语音/视频通话记录都会清除；生活集市订单账本和联系人资料会保留。')) return;
    const contactId = String(activeChatContactId);
    try {
      window.LRChatHistoryTombstones?.markCleared('single', contactId);
      if(!window.LRCallSystem?.clearConversation)throw new Error('通话记录模块尚未就绪，请刷新后重试');
      if(!window.LoveRecordLifeApps?.clearConversationChatHistory)throw new Error('生活集市订单模块尚未就绪，请刷新后重试');
      await Promise.all([
        window.LRCallSystem.clearConversation('single',contactId),
        Promise.resolve(window.LoveRecordLifeApps.clearConversationChatHistory('single',contactId))
      ]);
    } catch (error) {
      console.error('[LOVE RECORD] linked single-chat records cleanup failed',error);
      toast('关联订单或通话记录清理失败，聊天记录尚未删除：'+(error.message||'请重试'));
      return;
    }
    const all = readChatThreads(); all[contactId] = []; writeChatThreads(all);
    document.getElementById('lrSearchResults').innerHTML = '<div class="lr-empty">聊天记录已删除。</div>';
    renderChat(); toast('聊天记录、关联订单卡及语音/视频通话记录已全部删除');
  }

  async function deleteCurrentContact() {
    if (!activeChatContactId) return;
    const id = activeChatContactId, p = contactById(id);
    if (!confirm('确定要从聊天列表删除「' + (chatShownName(p) || '这位联系人') + '」吗？这会同时删除聊天记录、关联订单卡和语音/视频通话记录及聊天设置；人物资料仍会保留，可之后重新添加。')) return;
    try {
      window.LRChatHistoryTombstones?.markCleared('single',id);
      if(!window.LRCallSystem?.clearConversation||!window.LoveRecordLifeApps?.clearConversationChatHistory)throw new Error('聊天关联清理模块尚未就绪，请刷新后重试');
      await Promise.all([window.LRCallSystem.clearConversation('single',id),window.LoveRecordLifeApps.clearConversationChatHistory('single',id)]);
    } catch(error){toast('关联记录清理失败，联系人尚未删除：'+(error.message||'请重试'));return;}
    writeChatContacts(readChatContacts().filter(x => x !== id));
    const threads = readChatThreads(); delete threads[id]; writeChatThreads(threads);
    const metas = readChatMeta(); delete metas[id]; localStorage.setItem('love-record-chat-meta-v2', JSON.stringify(metas));
    activeChatContactId = ''; closeChatSettings(); renderChat(); toast('联系人已从聊天列表移除');
  }

  function toggleCurrentBlock() {
    if (!activeChatContactId) return;
    const meta = chatMeta(activeChatContactId); meta.blocked = !meta.blocked; writeChatMeta(activeChatContactId, meta);
    fillExtraUI(); renderChat();
    toast(meta.blocked ? '已拉黑该联系人；可以随时取消拉黑' : '已取消拉黑');
  }

  async function upgradedSendChatMessage() {
    const input = $('chatInput'), textValue = input.value.trim();
    if (!textValue || !activeChatContactId) return;
    const id = activeChatContactId, p = contactById(id), meta = chatMeta(id);
    const narrationOn = meta.narrationEnabled !== false;
    if (!p) return;
    if (meta.blocked) { toast('这位联系人已被拉黑，请先取消拉黑'); return; }
    const threads = readChatThreads(), items = threads[id] || [];
    let quoteItems=[];
    try { quoteItems=window.LRSingleQuoteDraft?.get?.(id)||JSON.parse(input.dataset.lrQuoteDraft||'[]'); } catch (_) { quoteItems=[]; }
    quoteItems=Array.isArray(quoteItems)?quoteItems.slice(0,8).map(q=>({messageId:String(q?.messageId||''),senderName:String(q?.senderName||'引用消息').slice(0,40),text:String(q?.text||'[消息]').replace(/\s+/g,' ').slice(0,240),kind:String(q?.kind||'text'),role:String(q?.role||'assistant')})):[];
    items.push({id:'msg-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),role:'user', text:textValue, at:Date.now(), ...(quoteItems.length?{quoteItems,quotedItems:quoteItems,quoteText:quoteItems[0].text,quoteSenderName:quoteItems[0].senderName,quoteMessageId:quoteItems[0].messageId,quotedText:quoteItems[0].text,quotedSenderName:quoteItems[0].senderName}: {})}); threads[id] = items; await writeChatThreads(threads);
    try { window.LRSingleQuoteDraft?.clear?.(id); } catch (_) {}
    const quotePreview=$('lrSingleQuotePreview');if(quotePreview)quotePreview.hidden=true;
    delete input.dataset.lrQuoteDraft;delete input.dataset.lrQuoteDraftContactId;delete input.dataset.quoteText;delete input.dataset.quoteIndex;
    input.value = ''; renderChat();
    if (!state.apiBase || !state.apiKey || !state.apiModel) { toast('请先在设置中连接 API'); return; }
    const send = $('chatSend'); send.disabled = true; send.textContent = '…'; aiBusy = true;
    try {
      const memoryCount = clampMemory(meta.memoryCount || 16);
      const timeZone = validTimeZone(meta.timeZone || DEFAULT_TIME_ZONE);
      const recent = items.slice(-memoryCount).map(m => ({role:m.role === 'assistant' ? 'assistant' : 'user', content:`【消息时间：${localChatTime(m.at, timeZone)}】\n${m.text}`}));
      const persona = (state.selfPersonas || []).find(x => x.id === meta.personaId) || null;
      const world = (state.worlds || []).find(x => x.id === meta.worldId) || null;
      const hasContactWorldBookReader = typeof window.LRGroupChatHost?.getWorldBookPromptForContact === 'function';
      const contactWorldBookPrompt = hasContactWorldBookReader ? (window.LRGroupChatHost.getWorldBookPromptForContact(id) || '') : '';
      const userNickname = String(persona?.nickname || persona?.name || state.name || '用户').trim() || '用户';
      const personaText = persona ? `用户当前自设：${persona.name || ''}；用户昵称（需要称呼或 @ 用户时使用）：${userNickname}；身份：${persona.role || ''}；人设：${persona.persona || [persona.personality,persona.appearance,persona.speech].filter(Boolean).join('；') || ''}；背景故事：${persona.background || ''}。如需直接称呼或 @ 用户，只能使用这个用户昵称；不得猜测或使用固定姓名。请尊重该人设，但不要替用户决定行动、台词或情绪。` : `用户当前账号昵称：${userNickname}。如需称呼或 @ 用户，只能使用这个账号昵称，不要臆造姓名。不要替用户决定行动、台词或情绪。`;
      const worldText = hasContactWorldBookReader ? (contactWorldBookPrompt ? `当前联系人适用的世界书（全局共享 + 分配给该联系人的专属书）：\n${contactWorldBookPrompt}\n请严格遵守这些设定。` : '') : (world ? `当前启用世界书「${world.name || ''}」：${world.description || ''}；地点：${world.locations || ''}；规则：${world.rules || ''}。请将这些设定作为背景资料，保持一致。` : '');
      const narrationRule = narrationOn ? '旁白模式【开启】：可以比普通模式更充分地写动作、神态、语气、环境变化和细微反应。每轮在确实适合时通常写 1 段有画面感的旁白，约 25–90 个汉字；重要场景可有 2 段，但不要为了凑数强加。每段旁白必须单独用 [[NARRATION]]...[[/NARRATION]] 包裹，旁白会在聊天界面以独立无气泡的文字行显示；角色直接说出口的话放在标记外。旁白不得替用户决定动作、台词或感受。' : '旁白模式【关闭，最高优先级】：只输出角色直接说出口的台词；禁止动作、神态、心理、环境、舞台指示、括号内容、第三人称叙述，禁止输出任何 [[NARRATION]] 标记；不要模仿历史消息中的旁白。';
      const replyLimit = clampReplyCount(meta.replyCount || 4);
      const system = `你正在 LOVE RECORD 中扮演联系人「${p.name}」。身份：${p.role || ''}。性格：${p.personality || ''}。外貌：${p.appearance || ''}。说话方式：${p.speech || ''}。背景：${p.background || ''}。角色规则：${p.instructions || '保持人物一致，自然聊天，不要替用户决定行动或情绪。'}。${localChatClock(meta)}历史消息里的【消息时间】只用于理解上下文，不是回复内容；绝对不要输出、复述或伪造任何“消息时间”标签。${narrationRule}${personaText}${worldText}像熟悉的人一样自然聊天，优先回应重点，不复述、不客服式总结、不强迫反问；允许短句、停顿、玩笑和自然转移话题。不要输出 JSON。回复最多 ${replyLimit} 条独立消息；如需分段，用 ||| 分隔，绝不可超过上限，也不要为了凑数拆句。`;
      const response = await fetchTimeout(state.apiBase.replace(/\/+$/,'') + '/chat/completions', {
        method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer '+state.apiKey,'Accept':'application/json'},
        body:JSON.stringify({model:state.apiModel,messages:[{role:'system',content:system},...recent],stream:false,temperature:(typeof window.LRGetModelTemperature==='function'?window.LRGetModelTemperature():Number(state.temperature??0.8))})
      }, 90000);
      const raw = await response.text();
      if (!response.ok) throw new Error('HTTP ' + response.status + ' · ' + raw.slice(0,180));
      const data = JSON.parse(raw), reply = extractAIText(data);
      if (!reply) throw new Error('没有收到有效回复');
      let safeReply = stripInternalMessageTime(reply);
      if (!narrationOn) safeReply = safeReply.replace(/\[\[NARRATION\]\][\s\S]*?\[\[\/NARRATION\]\]/gi,'').replace(/[（(][^）)]{1,120}[）)]/g,'').trim();
      const latest = readChatThreads(), thread = latest[id] || [];
      const receivedAt = Date.now();
      const replyParts = splitReplyBubbles(safeReply, replyLimit);
      const transferPattern = /(?:【\s*)?(?:向你转账|给你转账|转账给你|给你转了|转给你)\s*(RM|MYR|RMB|CNY|人民币|¥|￥)?\s*([\d,]+(?:\.\d{1,2})?)\s*(RM|MYR|RMB|CNY|人民币|元|¥|￥)?\s*(?:】)?/i;
      replyParts.forEach(part => {
        for (const segment of (narrationOn ? splitNarrationParts(part) : [{kind:'text',text:stripInternalMessageTime(part)}])) {
          const segmentText=String(segment.text||'').trim();if(!segmentText)continue;
          if(segment.kind==='narration'){thread.push({role:'assistant',kind:'narration',text:segmentText,at:receivedAt});continue;}
          const match = segmentText.match(transferPattern);
          if (!match) { thread.push({role:'assistant',text:segmentText,at:receivedAt}); continue; }
          const before = segmentText.slice(0, match.index).trim();
          const after = segmentText.slice(match.index + match[0].length).trim();
          const currencyRaw = (match[1] || match[3] || 'RM').toUpperCase();
          const currency = /^(RMB|CNY|人民币|元|¥|￥)$/.test(currencyRaw) ? '¥' : 'RM';
          const amount = Number(match[2].replace(/,/g, ''));
          if (before) thread.push({role:'assistant',text:before,at:receivedAt});
          if (Number.isFinite(amount) && amount > 0) thread.push({role:'assistant',kind:'transfer',amount:amount.toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2}),currency,note:'给你的小心意',text:'转账 '+currency+' '+amount.toFixed(2),at:receivedAt});
          else thread.push({role:'assistant',text:segmentText,at:receivedAt});
          if (after) thread.push({role:'assistant',text:after,at:receivedAt});
        }
      });
      latest[id] = thread; writeChatThreads(latest);
      try { await window.LRChatMemorySummarize?.(id); } catch (memoryError) { console.warn('[LOVE RECORD] auto memory summary check failed after send:', memoryError); }
    } catch (error) { toast('发送失败：' + (typeof apiErrorText === 'function' ? apiErrorText(error) : (error.message || 'API 错误'))); }
    finally { aiBusy = false; send.disabled = false; send.textContent = '发送'; renderChat(); }
  }

  async function saveExtendedSettings() {
    const contactId = String(activeChatContactId || '');
    if (!contactId) return;
    editingChatMeta.remark = $('chatRemarkInput').value.trim();
    // This script replaces the base chatSaveSettings.onclick handler. Persist the
    // role-voice permission here as well, otherwise the old cached false value wins.
    const allowVoiceMessages = $('chatAllowVoiceMessages')?.checked === true;
    editingChatMeta.allowVoiceMessages = allowVoiceMessages;
    editingChatMeta.personaId = $('lrPersonaSelect').value;
    editingChatMeta.worldId = $('lrWorldSelect').value;
    editingChatMeta.memoryCount = clampMemory($('lrMemoryCount').value);
    editingChatMeta.chatCustomCss = String($('lrChatCustomCss')?.value || editingChatMeta.chatCustomCss || '').slice(0,30000);
    editingChatMeta.replyCount = clampReplyCount($('lrReplyCount')?.value || editingChatMeta.replyCount || 4);
    editingChatMeta.narrationEnabled = $('lrChatNarration').checked;
    editingChatMeta.strongTimeAwarenessEnabled = document.getElementById('lrChatStrongTimeAwareness')?.checked !== false;
    editingChatMeta.timeZone = validTimeZone(document.getElementById('lrChatTimeZone')?.value || DEFAULT_TIME_ZONE);
    editingChatMeta.backgroundActivityEnabled = !!document.getElementById('lrChatBackgroundActivity')?.checked;
    const intervalValue = document.getElementById('lrChatBackgroundInterval')?.value || '';
    editingChatMeta.backgroundIntervalMinutes = intervalValue ? Math.max(15, Math.min(720, Number(intervalValue))) : null;
    editingChatMeta.foregroundAutonomousEnabled = !!document.getElementById('lrChatForegroundAutonomous')?.checked;
    editingChatMeta.foregroundIntervalMinutes = Math.min(30, Math.max(1, Number(document.getElementById('lrChatForegroundInterval')?.value) || 2));
    editingChatMeta.foregroundMessagesPerRun = String(document.getElementById('lrChatForegroundCount')?.value || '2-3') === '1' ? '1' : '2-3';
    $('lrMemoryCount').value = editingChatMeta.memoryCount;
    let savedMeta;
    if (typeof window.saveChatMetaSafely === 'function') {
      savedMeta = await window.saveChatMetaSafely(contactId, editingChatMeta);
    } else {
      savedMeta = writeChatMeta(contactId, editingChatMeta);
    }
    if (savedMeta && savedMeta.allowVoiceMessages !== allowVoiceMessages) {
      throw new Error('角色语音权限保存校验失败，请重试。');
    }
    editingChatMeta = { ...(savedMeta || editingChatMeta), allowVoiceMessages };
    const voiceMirror = window.LRMiniMaxVoice?.setChatVoicePermission?.(contactId, allowVoiceMessages);
    if (voiceMirror !== undefined && voiceMirror !== allowVoiceMessages) {
      throw new Error('角色语音权限同步失败，请重试。');
    }
    let cloudMessage = '';
    if (window.LRBackground?.setConversationControl) {
      const result = await window.LRBackground.setConversationControl('single', contactId, editingChatMeta.backgroundActivityEnabled, editingChatMeta.backgroundIntervalMinutes);
      if (result?.cloud === false) cloudMessage = ' · 云端待同步';
    }
    closeChatSettings();
    window.LRMiniMaxVoice?.decorateChatMessages?.();
    toast('聊天设置已保存 ♡' + cloudMessage);
    window.LRForegroundAutonomy?.settingsChanged?.();
  }

  function init() {
    addStyles(); ensureExtraUI();
    const originalRender = renderChat;
    renderChat = function () { originalRender(); applyMessageAvatars(); document.querySelectorAll('[data-chat-open]').forEach(card => { const id = card.dataset.chatOpen; if (chatMeta(id).blocked) { const info = card.querySelector('.chat-contact-info'); if (info && !info.querySelector('.lr-blocked-tag')) { const tag = document.createElement('span'); tag.className='lr-blocked-tag'; tag.textContent='已拉黑'; info.appendChild(tag); } } }); };
    const originalOpenSettings = openChatSettings;
    openChatSettings = function () { originalOpenSettings(); fillExtraUI(); };
    $('chatSaveSettings').onclick = saveExtendedSettings;
    const timeToggle = document.getElementById('lrChatStrongTimeAwareness');
    if (timeToggle && !timeToggle.dataset.lrBound) { timeToggle.dataset.lrBound='1'; timeToggle.addEventListener('change',()=>{const label=timeToggle.closest('label')?.querySelector('.lr-switch-state');if(label)label.textContent=timeToggle.checked?'强烈时间感知开启':'强烈时间感知关闭';}); }
    sendChatMessage = upgradedSendChatMessage;
    $('chatSend').onclick = sendChatMessage;
    // Keep blocked state visible and prevent opening a new message flow from accidental send.
    fillExtraUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
