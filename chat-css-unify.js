/* LOVE RECORD V24 · unified chat CSS editor
   Removes the duplicate legacy CSS editor and expands the single V9 editor
   so one per-contact stylesheet can control all chat message types and tools.
*/
(function () {
  'use strict';
  if (window.__lrChatCssUnifiedV1) return;
  window.__lrChatCssUnifiedV1 = true;

  const EXAMPLE = `/* LOVE RECORD · COMPLETE SINGLE CHAT LIQUID GLASS THEME
   完整单聊示例模板：顶部资料栏、聊天画布、头像、昵称、时间戳、日期分割、系统提示、引用、气泡、旁白、图片/表情包、转账/位置/订单卡、输入栏、加号菜单遮罩与每一张功能卡、长按菜单及所有聊天工具弹窗。
   可以继续修改颜色、透明度、圆角、边框、阴影、模糊、字号、行高、宽度和间距。
   聊天壁纸图片仍由「聊天背景」设置管理；这里主要调整壁纸上层的颜色与组件。
*/
#chatConversation {
  --lr-css-accent:#b79bc7;
  --lr-css-ink:#55465f;
  --lr-css-muted:#a092aa;
  color:var(--lr-css-ink);
}

/* 顶部资料栏、头像、昵称和状态 */
#chatConversation .chat-person-head {
  background:rgba(250,247,252,.84)!important;
  color:#584765!important;
  border-bottom:1px solid rgba(255,255,255,.88)!important;
  box-shadow:0 5px 18px rgba(75,55,90,.05);
  backdrop-filter:blur(22px) saturate(145%);
  -webkit-backdrop-filter:blur(22px) saturate(145%);
  padding:12px 10px 15px;
}
#chatConversation .chat-person-avatar {
  border:1px solid rgba(255,255,255,.96)!important;
  box-shadow:0 6px 18px rgba(118,91,138,.13)!important;
  border-radius:16px!important;
}
#chatConversation .chat-person-meta strong { color:#584765!important;font-size:15px;letter-spacing:.04em; }
#chatConversation .chat-person-meta span { color:#a192aa!important;font-size:10px; }
#chatConversation .chat-person-head button { background:rgba(255,255,255,.82);color:#8e76a0;border:1px solid rgba(255,255,255,.96);border-radius:50%; }

/* 聊天主区域与消息排布：不覆盖用户选择的背景图片 */
#chatConversation { background:transparent!important; }
#chatConversation #chatMessages {
  background-color:rgba(247,242,250,.28)!important;
  color:#51445c;gap:15px;padding:18px 4px 22px;
}
#chatConversation .chat-message-row { gap:9px;margin-bottom:5px;align-items:flex-end; }
#chatConversation .chat-message-avatar {
  background:linear-gradient(145deg,#f5edf8,#dfd2e8)!important;
  color:#806b8a!important;border:1px solid rgba(255,255,255,.94);
  box-shadow:0 4px 12px rgba(80,60,95,.08);border-radius:50%!important;
}
#chatConversation .lr-message-time { color:#a092ab!important;font-size:10px;letter-spacing:.03em; }
#chatConversation .lr-chat-time-divider { color:#9b8aa5!important;margin:15px 0;font-size:10px;letter-spacing:.04em; }
#chatConversation .lr-chat-time-divider:before,
#chatConversation .lr-chat-time-divider:after { background:rgba(160,142,171,.22)!important;height:1px; }
#chatConversation .lr-chat-time-divider span {
  background:rgba(255,255,255,.72)!important;color:#9b8aa5!important;
  border:1px solid rgba(255,255,255,.94)!important;border-radius:999px!important;
  padding:4px 11px;box-shadow:0 3px 10px rgba(85,67,105,.04);
}
#chatConversation .chat-empty-inline { color:#a29aa6!important; }

/* 角色、用户气泡以及消息文字内部元素 */
#chatConversation .chat-message-row .chat-bubble:not(.lr-transfer-bubble) {
  box-sizing:border-box;border:1px solid rgba(255,255,255,.94)!important;
  border-radius:23px!important;padding:11px 14px;font-size:14px;line-height:1.75;
  box-shadow:0 8px 24px rgba(85,67,105,.08)!important;
  backdrop-filter:blur(22px) saturate(145%);-webkit-backdrop-filter:blur(22px) saturate(145%);
}
#chatConversation .chat-message-row.ai .chat-bubble:not(.lr-transfer-bubble) {
  background:rgba(255,255,255,.80)!important;color:#3e3546!important;
  border-radius:23px 23px 23px 7px!important;
}
#chatConversation .chat-message-row.user .chat-bubble:not(.lr-transfer-bubble) {
  background:linear-gradient(135deg,rgba(218,199,234,.88),rgba(199,178,220,.76))!important;
  color:#493957!important;border-radius:23px 23px 7px 23px!important;
}
#chatConversation .chat-bubble :is(strong,b,em,i,a,code,pre,blockquote,ul,ol,li) { color:inherit; }
#chatConversation .chat-bubble a { text-decoration:underline;text-underline-offset:2px; }
#chatConversation .chat-bubble code { background:rgba(130,105,145,.1);border-radius:5px;padding:1px 4px; }
#chatConversation .chat-bubble pre { padding:9px 11px;border-radius:10px;background:rgba(100,80,115,.08);overflow:auto; }
#chatConversation .lr-inline-narration,
#chatConversation .lr-chat-narration-text { color:#95869f!important;font-style:italic; }
#chatConversation .lr-quote-preview {
  background:rgba(236,228,241,.62)!important;color:#897895!important;
  border-left:3px solid #b99ac7!important;border-radius:0 11px 11px 0!important;
  padding:8px 10px;font-size:11px;line-height:1.55;
}

/* 图片和表情包 */
#chatConversation .lr-chat-image,
#chatConversation .lr-sticker-image {
  border:1px solid rgba(255,255,255,.94)!important;border-radius:18px!important;
  box-shadow:0 9px 25px rgba(79,61,99,.14)!important;
}
#chatConversation .chat-bubble:has(.lr-chat-image),
#chatConversation .chat-bubble:has(.lr-sticker-image) {
  background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important;
}

/* 转账卡、位置卡、生活集市订单卡及卡片内部文字 */
#chatConversation .lr-transfer-card,
#chatConversation .lr-location-card,
#chatConversation .lr-order-card-compact,
#chatConversation .lr-order-card {
  background:rgba(250,246,252,.94)!important;color:#6c5877!important;
  border:1px solid rgba(185,155,200,.34)!important;border-radius:20px!important;
  box-shadow:0 9px 24px rgba(110,83,128,.10)!important;
}
#chatConversation .lr-transfer-card :is(strong,b,span,small),
#chatConversation .lr-location-card :is(strong,b,span,small),
#chatConversation .lr-order-card-compact :is(strong,b,span,small),
#chatConversation .lr-order-card :is(strong,b,span,small) { color:inherit!important; }
#chatConversation .chat-bubble.lr-transfer-bubble { background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important; }

/* 输入栏、输入框、发送按钮、API 按钮、＋按钮 */
#chatConversation .chat-compose {
  background:rgba(255,255,255,.80)!important;
  border:1px solid rgba(255,255,255,.96)!important;border-radius:27px!important;
  box-shadow:0 10px 28px rgba(92,70,112,.10)!important;
  backdrop-filter:blur(24px) saturate(145%);-webkit-backdrop-filter:blur(24px) saturate(145%);
  padding:9px 10px;
}
#chatConversation .chat-compose textarea {
  background:rgba(255,255,255,.68)!important;color:#4d4057!important;
  border:1px solid rgba(255,255,255,.9)!important;border-radius:17px!important;
  font-size:14px;padding:10px 12px;
}
#chatConversation .chat-compose textarea::placeholder { color:#aa9eaf!important; }
#chatConversation #chatSend,
#chatConversation #lrAskAI,
#chatConversation #lrChatPlus {
  background:#a98ab9!important;color:#fff!important;border:1px solid #a98ab9!important;
  border-radius:17px!important;box-shadow:0 5px 15px rgba(109,82,128,.12)!important;
}
#chatConversation #lrChatPlus { background:rgba(255,255,255,.92)!important;color:#806b8a!important;border-color:rgba(255,255,255,.96)!important; }
#chatConversation .chat-hint { color:#a99eae!important;background:transparent!important; }

/* ＋ 菜单：遮罩、菜单底板、标题、关闭按钮、所有功能卡、图标及文字 */
#lrChatPlusMenu { background:rgba(49,37,58,.16)!important; }
#lrChatPlusMenu .lr-chat-action-sheet {
  background:rgba(255,252,255,.95)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.98)!important;border-radius:27px 27px 0 0!important;
  box-shadow:0 -14px 38px rgba(75,55,94,.18)!important;
  backdrop-filter:blur(25px) saturate(145%)!important;-webkit-backdrop-filter:blur(25px) saturate(145%)!important;
}
#lrChatPlusMenu .lr-chat-action-head { border-bottom:1px solid rgba(185,155,200,.18);padding-bottom:12px; }
#lrChatPlusMenu .lr-chat-action-title { color:#594a66!important;font-size:16px;letter-spacing:.04em; }
#lrChatPlusMenu .lr-chat-action-close { background:rgba(238,230,243,.9)!important;color:#806b8a!important;border-radius:50%!important; }
#lrChatPlusMenu .lr-chat-action-grid { gap:9px 8px!important; }
#lrChatPlusMenu .lr-chat-action-item {
  background:rgba(247,242,250,.80)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.96)!important;border-radius:17px!important;
  box-shadow:0 4px 13px rgba(85,67,105,.055)!important;
  min-height:82px!important;padding:10px 5px!important;
}
#lrChatPlusMenu .lr-chat-action-item:active { background:rgba(224,210,234,.75)!important; }
#lrChatPlusMenu .lr-chat-action-icon { background:rgba(220,205,232,.62)!important;color:#9175a2!important;border-radius:13px!important; }
#lrChatPlusMenu .lr-chat-action-label { color:#594a66!important;font-size:11px!important; }

/* 单聊长按消息操作菜单 */
.lr-message-menu {
  background:rgba(255,252,255,.96)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.98)!important;border-radius:17px!important;
  box-shadow:0 12px 32px rgba(58,43,67,.18)!important;
  backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
}
.lr-message-menu button { background:transparent!important;color:#594a66!important;border-radius:10px!important;padding:10px 14px; }
.lr-message-menu button:active { background:rgba(185,155,200,.18)!important; }

/* 心声、行程、转账、位置、表情包、通话等弹窗底板和内部表单 */
#lrThoughtModal .lr-thought-sheet,
#lrScheduleModal .lr-action-sheet,
#lrTransferModal .lr-action-sheet,
#lrLocationModal .lr-action-sheet,
#lrStickerModal .lr-sticker-sheet,
#lrChatCallInfoModal .lr-action-sheet {
  background:rgba(255,252,255,.95)!important;color:#594a66!important;
  border:1px solid rgba(255,255,255,.98)!important;border-radius:25px!important;
  box-shadow:0 20px 55px rgba(70,50,88,.18)!important;
  backdrop-filter:blur(24px) saturate(145%)!important;-webkit-backdrop-filter:blur(24px) saturate(145%)!important;
}
#lrThoughtModal .lr-action-title,#lrScheduleModal .lr-action-title,
#lrTransferModal .lr-action-title,#lrLocationModal .lr-action-title,
#lrChatCallInfoModal .lr-action-title { color:#594a66!important; }
#lrThoughtModal .lr-action-desc,#lrScheduleModal .lr-action-desc,
#lrTransferModal .lr-action-desc,#lrLocationModal .lr-action-desc,
#lrChatCallInfoModal .lr-action-desc { color:#95879e!important; }
#lrThoughtModal button,#lrScheduleModal button,#lrTransferModal button,
#lrLocationModal button,#lrStickerModal button,#lrChatCallInfoModal button { border-radius:999px; }
#lrTransferModal input,#lrLocationModal input,#lrLocationModal textarea {
  background:rgba(255,255,255,.88)!important;color:#51445c!important;
  border:1px solid rgba(185,155,200,.30)!important;border-radius:14px!important;
}

/* 更多聊天区域：行距、内容列、昵称、时间戳与滚动条 */
#chatConversation .chat-messages { background-color:rgba(247,242,250,.20)!important;scrollbar-color:rgba(165,142,180,.35) transparent; }
#chatConversation #chatMessages { background-color:rgba(247,242,250,.20)!important;background-image:none!important; }
#chatConversation .chat-message-row { align-items:flex-end;column-gap:9px; }
#chatConversation .chat-message-row .lr-message-time { color:#a092ab!important;font-size:10px!important;letter-spacing:.03em; }
#chatConversation .chat-message-row :is(.chat-message-content,.message-content) { min-width:0; }
#chatConversation .chat-message-row .chat-bubble :is(p,ul,ol,li,blockquote) { margin-block:4px;color:inherit; }
#chatConversation .chat-message-row .chat-bubble img { max-width:100%;border-radius:12px; }
#chatConversation .chat-message-row .chat-bubble :is(hr,pre) { border-color:rgba(150,125,168,.22); }
#chatConversation .chat-message-row .chat-bubble mark { background:rgba(230,207,145,.35);color:inherit; }
#chatConversation .chat-message-row .chat-bubble :is(s,del) { opacity:.72; }
#chatConversation .chat-message-row .chat-bubble.has-image,
#chatConversation .chat-message-row .chat-bubble.has-sticker { overflow:visible!important; }
#chatConversation .lr-inline-narration,
#chatConversation .lr-chat-narration-text { font-size:12px;letter-spacing:.015em; }
#chatConversation .lr-transfer-card,
#chatConversation .lr-location-card,
#chatConversation .lr-order-card-compact,
#chatConversation .lr-order-card { box-sizing:border-box; }
#chatConversation .lr-transfer-card :is(strong,b,span,small),
#chatConversation .lr-location-card :is(strong,b,span,small),
#chatConversation .lr-order-card-compact :is(strong,b,span,small),
#chatConversation .lr-order-card :is(strong,b,span,small) { color:inherit!important; }
#chatConversation .chat-compose textarea:focus { outline:2px solid rgba(173,145,190,.28);outline-offset:1px; }
#chatConversation .chat-compose button:disabled { opacity:.48;filter:saturate(.65); }

/* ＋ 菜单全屏遮罩与所有卡片；data-lr-action 可以单独修改某一项 */
#lrChatPlusMenu .lr-chat-action-backdrop { background:rgba(39,29,48,.28)!important;backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px); }
#lrChatPlusMenu .lr-chat-action-item :is(span,b,strong,small) { color:inherit; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="image"] { background:rgba(235,226,244,.86)!important; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="sticker"] { background:rgba(250,231,239,.82)!important; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="transfer"] { background:rgba(235,231,249,.86)!important; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="location"] { background:rgba(225,239,239,.84)!important; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="voice-call"],
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="video-call"] { background:rgba(229,236,247,.86)!important; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="schedule"],
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="thought"],
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="journal"] { background:rgba(244,238,229,.86)!important; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="market"] { background:rgba(231,242,232,.86)!important; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="shiyi"] { background:rgba(245,238,225,.88)!important; }
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="call-permission"],
#lrChatPlusMenu .lr-chat-action-item[data-lr-action="call-history"] { background:rgba(239,234,244,.86)!important; }
#lrChatPlusMenu .lr-chat-action-item :is(.lr-chat-action-icon) { width:42px;height:42px;display:grid;place-items:center; }
#lrChatPlusMenu .lr-chat-action-item:focus-visible,
.lr-message-menu button:focus-visible { outline:2px solid #a98ab9;outline-offset:2px; }

/* 独立挂载的转账确认、通话说明弹窗也属于当前单聊的可定制范围 */
#lrTransferDecision .lr-action-sheet,
#lrChatCallInfoModal .lr-action-sheet { background:rgba(255,252,255,.95)!important;color:#594a66!important;border:1px solid rgba(255,255,255,.98)!important;border-radius:25px!important;box-shadow:0 20px 55px rgba(70,50,88,.18)!important;backdrop-filter:blur(24px) saturate(145%)!important;-webkit-backdrop-filter:blur(24px) saturate(145%)!important; }
#lrTransferDecision .lr-action-title,#lrChatCallInfoModal .lr-action-title { color:#594a66!important; }
#lrTransferDecision .lr-action-desc,#lrChatCallInfoModal .lr-action-desc,#lrChatCallInfoModal .lr-call-info-note { color:#95879e!important; }
#lrChatCallInfoModal .lr-call-info-icon { background:linear-gradient(145deg,#eee4f3,#d9c6e2)!important;color:#8e70a1!important;border-radius:20px!important; }
#lrChatCallInfoModal .lr-call-info-note { background:#f7f3f9!important;border-radius:13px!important; }
`;


  function customizeEditor() {
    const legacy = document.getElementById('lr-chat-settings-extra');
    if (legacy) {
      legacy.querySelectorAll('section').forEach(section => {
        const heading = section.querySelector('h3');
        if (heading && /自定义聊天\s*CSS/i.test(heading.textContent || '')) {
          section.remove();
        }
      });
    }

    const v9 = document.getElementById('lrChatV9Settings');
    const section = Array.from(v9?.querySelectorAll('section') || []).find(item => {
      const heading = item.querySelector('h3');
      return heading && /自定义聊天\s*CSS|聊天界面自定义 CSS/.test(heading.textContent || '');
    }) || document.getElementById('lrChatCustomCss')?.closest('section.lr-v9-card');
    if (!section) return;
    if (section.dataset.lrUnifiedCss === '1') {
      ensurePresetUI(section);
      return;
    }
    section.dataset.lrUnifiedCss = '1';

    const heading = section.querySelector('h3');
    if (heading) heading.textContent = '聊天界面自定义 CSS';

    const desc = section.querySelector('.sub');
    if (desc) desc.textContent = '可自定义当前单聊的完整界面：顶部资料栏、聊天背景、消息排布、头像、时间戳与时间分割、引用预览、气泡、图片/表情包/转账/位置卡、输入栏、加号菜单、AI 按钮及聊天弹窗。样式只影响当前联系人。点击「填入完整示例 CSS」后可直接修改示例，保存设置生效。';

    const textarea = section.querySelector('#lrChatCustomCss');
    if (textarea) {
      textarea.placeholder = '可点击「填入完整示例 CSS」，再按自己的喜好修改。';
      textarea.style.minHeight = '230px';
      textarea.style.fontSize = '12px';
      textarea.style.lineHeight = '1.65';
    }

    const actions = section.querySelector('.lr-v9-actions');
    if (actions) {
      const reset = section.querySelector('#lrResetChatCss');
      if (reset) reset.textContent = '清空自定义样式';
      if (!section.querySelector('#lrUnifiedCssExample')) {
        const example = document.createElement('button');
        example.type = 'button';
        example.className = 'btn';
        example.id = 'lrUnifiedCssExample';
        example.textContent = '填入完整示例 CSS';
        if (reset) actions.insertBefore(example, reset);
        else actions.appendChild(example);
        example.addEventListener('click', () => {
          const box = section.querySelector('#lrChatCustomCss');
          if (box) {
            box.value = EXAMPLE;
            box.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      }
    }
    ensurePresetUI(section);
  }

  const PRESET_KEY = 'loveRecordChatCssPresetsV1';

  function readPresets() {
    try {
      const value = JSON.parse(localStorage.getItem(PRESET_KEY) || '[]');
      return Array.isArray(value) ? value.filter(item => item && typeof item.name === 'string' && typeof item.css === 'string') : [];
    } catch (_) { return []; }
  }

  function writePresets(items) {
    localStorage.setItem(PRESET_KEY, JSON.stringify(items));
  }

  function ensurePresetUI(section) {
    if (section.querySelector('#lrCssPresetManager')) return;
    const area = document.createElement('div');
    area.id = 'lrCssPresetManager';
    area.innerHTML = `
      <div class="lr-css-preset-heading">我的 CSS 主题预设</div>
      <input id="lrCssPresetName" type="text" maxlength="40" placeholder="输入预设名称，例如：薰衣草液态玻璃">
      <div class="lr-css-preset-row">
        <select id="lrCssPresetSelect"><option value="">选择已保存的主题</option></select>
        <button type="button" id="lrCssPresetApply">应用</button>
      </div>
      <div class="lr-css-preset-row lr-css-preset-actions">
        <button type="button" id="lrCssPresetSave">保存当前 CSS</button>
        <button type="button" id="lrCssPresetDelete">删除预设</button>
      </div>
      <div class="lr-css-preset-row lr-css-preset-actions">
        <button type="button" id="lrCssPresetExport">导出主题</button>
        <button type="button" id="lrCssPresetImport">导入主题</button>
        <input id="lrCssPresetFile" type="file" accept="application/json,.json" hidden>
      </div>
      <div class="lr-css-preset-hint">主题保存在当前浏览器。导出 JSON 后可备份或转移到其他设备。</div>`;
    const actions = section.querySelector('.lr-v9-actions');
    if (actions) actions.insertAdjacentElement('afterend', area);
    else section.appendChild(area);

    const style = document.createElement('style');
    style.id = 'lr-css-preset-style';
    style.textContent = `
      #lrCssPresetManager{margin-top:16px;padding:15px;border:1px solid #e9e0ec;border-radius:18px;background:rgba(250,247,252,.82)}
      #lrCssPresetManager .lr-css-preset-heading{font-size:14px;font-weight:600;color:#594b60;margin-bottom:10px}
      #lrCssPresetManager input,#lrCssPresetManager select{box-sizing:border-box;width:100%;min-width:0;min-height:43px;padding:9px 12px;border:1px solid #e6dce9;border-radius:12px;background:#fff;color:#514657;font:inherit}
      #lrCssPresetManager .lr-css-preset-row{display:flex;gap:8px;margin-top:9px}
      #lrCssPresetManager button{flex:1;min-height:40px;padding:7px 10px;border:1px solid #e5d9e9;border-radius:999px;background:#fff;color:#65536d;font:inherit;font-size:12px}
      #lrCssPresetManager #lrCssPresetSave,#lrCssPresetManager #lrCssPresetApply{background:#b99fc8;color:#fff;border-color:#b99fc8}
      #lrCssPresetManager .lr-css-preset-hint{margin-top:9px;color:#988b9d;font-size:11px;line-height:1.6}
      @media(max-width:380px){#lrCssPresetManager .lr-css-preset-row{gap:5px}#lrCssPresetManager button{font-size:11px;padding:6px}}
    `;
    if (!document.getElementById(style.id)) document.head.appendChild(style);

    const select = area.querySelector('#lrCssPresetSelect');
    const refresh = selected => {
      const items = readPresets();
      select.innerHTML = '<option value="">选择已保存的主题</option>';
      items.forEach((item, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = item.name;
        select.appendChild(option);
      });
      if (selected !== undefined && items[selected]) select.value = String(selected);
    };
    refresh();

    area.querySelector('#lrCssPresetSave').addEventListener('click', () => {
      const name = area.querySelector('#lrCssPresetName').value.trim();
      const box = section.querySelector('#lrChatCustomCss');
      const value = box ? box.value : '';
      if (!name) { alert('先给这套 CSS 主题起个名字哦'); return; }
      if (!value.trim()) { alert('CSS 内容为空，暂时不能保存'); return; }
      const items = readPresets();
      const existing = items.findIndex(item => item.name.toLowerCase() === name.toLowerCase());
      if (existing >= 0) {
        if (!confirm('已经有同名预设，要覆盖它吗？')) return;
        items[existing] = {name, css:value, updatedAt:new Date().toISOString()};
        writePresets(items); refresh(existing);
      } else {
        items.push({name, css:value, updatedAt:new Date().toISOString()});
        writePresets(items); refresh(items.length - 1);
      }
      alert('主题预设已保存 ♡');
    });
    area.querySelector('#lrCssPresetApply').addEventListener('click', () => {
      const index = Number(select.value), items = readPresets(), item = items[index];
      if (!item) { alert('请先选择一个已保存的主题'); return; }
      const box = section.querySelector('#lrChatCustomCss');
      if (box) {
        box.value = item.css;
        box.dispatchEvent(new Event('input', {bubbles:true}));
        box.dispatchEvent(new Event('change', {bubbles:true}));
      }
      area.querySelector('#lrCssPresetName').value = item.name;
      alert('已载入主题。记得点击页面底部「保存设置」哦 ♡');
    });
    area.querySelector('#lrCssPresetDelete').addEventListener('click', () => {
      const index = Number(select.value), items = readPresets();
      if (!items[index]) { alert('请先选择要删除的预设'); return; }
      if (!confirm('确定删除「' + items[index].name + '」吗？')) return;
      items.splice(index,1); writePresets(items); refresh();
    });
    area.querySelector('#lrCssPresetExport').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(readPresets(), null, 2)], {type:'application/json'});
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'love-record-css-presets.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    const file = area.querySelector('#lrCssPresetFile');
    area.querySelector('#lrCssPresetImport').addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const picked = file.files && file.files[0]; if (!picked) return;
      try {
        const parsed = JSON.parse(await picked.text());
        const incoming = Array.isArray(parsed) ? parsed : [parsed];
        const items = readPresets();
        incoming.forEach(item => {
          if (!item || typeof item.name !== 'string' || typeof item.css !== 'string') return;
          const index = items.findIndex(old => old.name.toLowerCase() === item.name.toLowerCase());
          if (index >= 0) items[index] = {name:item.name, css:item.css, updatedAt:new Date().toISOString()};
          else items.push({name:item.name, css:item.css, updatedAt:new Date().toISOString()});
        });
        writePresets(items); refresh();
        alert('主题导入完成 ♡');
      } catch (_) { alert('导入失败：请选择 LOVE RECORD 导出的 JSON 预设文件'); }
      file.value = '';
    });
  }

  function start() {
    if (!document.getElementById('lr-transfer-single-card-fix')) {
      const fix = document.createElement('style');
      fix.id = 'lr-transfer-single-card-fix';
      fix.textContent = `
        #chatMessages .chat-message-row .chat-bubble.lr-transfer-bubble{background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important;overflow:visible!important;max-width:min(78%,430px)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
        #chatMessages .chat-message-row .lr-transfer-bubble .lr-transfer-card{box-sizing:border-box;display:block;min-width:0;max-width:min(260px,68vw);padding:20px}
      `;
      document.head.appendChild(fix);
    }
    customizeEditor();
    const screen = document.getElementById('chatSettingsScreen');
    if (screen) {
      new MutationObserver(customizeEditor).observe(screen, { childList: true, subtree: true });
    } else {
      const observer = new MutationObserver(() => {
        const target = document.getElementById('chatSettingsScreen');
        if (target) {
          observer.disconnect();
          new MutationObserver(customizeEditor).observe(target, { childList: true, subtree: true });
          customizeEditor();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    [100, 350, 900, 1800].forEach(ms => setTimeout(customizeEditor, ms));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
