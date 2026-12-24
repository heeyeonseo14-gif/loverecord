/* LOVE RECORD LR17 · visual chat UI editor
   Visual configuration is persisted separately from hand-written chatCustomCss.
   The preview is pinned while the editor controls scroll independently.
*/
(function () {
  'use strict';
  if (window.__lrChatVisualEditorV1) return;
  window.__lrChatVisualEditorV1 = true;

  const $ = id => document.getElementById(id);
  const VISUAL_BLOCK_RE = /\/\*\s*LR_VISUAL_EDITOR_START[\s\S]*?LR_VISUAL_EDITOR_END\s*\*\//g;
  const GROUP_PRESET_KEY = 'loveRecordGroupChatCssPresetsV1';
  const DEFAULTS = {
    aiBg:'#ffffff', aiText:'#403747', userBg:'#cdb4de', userText:'#4a3a55',
    headerBg:'#f8f4fa', headerText:'#51445c', timestamp:'#a092aa', messageArea:'#f4eff7', messageAreaOpacity:14,
    composerBg:'#ffffff', inputBg:'#faf7fc', inputText:'#514758',
    primaryBg:'#a98bbc', primaryText:'#ffffff', secondaryBg:'#f1eaf5', secondaryText:'#65536f',
    accent:'#b99bc8', border:'#ffffff', menuBg:'#fffdfd', menuText:'#5b4e62', cardBg:'#f7f1fa', cardText:'#6c5877', announcementBg:'#efe7f4', announcementText:'#81718b', quoteBg:'#efe8f2', avatarBg:'#e8dfed', avatarText:'#806b8a', systemBg:'#ffffff', systemText:'#a094a5', divider:'#e6dce9', mediaBg:'#f4eff7', mediaBorder:'#ffffff',
    radius:22, paddingX:14, paddingY:10, bubbleWidth:82, fontSize:14, lineHeight:17,
    shadowBlur:22, shadowOpacity:10, blur:16, borderWidth:1, buttonRadius:16, menuRadius:16, cardRadius:16, avatarRadius:50, mediaRadius:12, mediaShadowBlur:12, messageGap:14,
    transferBg:'#c5a7d0', transferText:'#ffffff', transferBorder:'#ffffff', transferBorderWidth:1, transferRadius:20, transferPadding:18, transferShadowBlur:20, transferShadowOpacity:16,
    orderBg:'#eadff0', orderTitle:'#51405b', orderText:'#76677f', orderMuted:'#998ba1', orderBorder:'#ffffff', orderBorderWidth:1, orderRadius:17, orderPadding:11, orderShadowBlur:18, orderShadowOpacity:10,
    locationBg:'#f7f1fa', locationText:'#6c5877', locationMuted:'#9b8ba3', locationBorder:'#e0d2e8', locationBorderWidth:1, locationRadius:16, locationPadding:14, locationShadowBlur:16, locationShadowOpacity:8
  };
  const FIELDS = [
    {title:'消息气泡', items:[
      ['aiBg','角色气泡背景','color'],['aiText','角色气泡文字','color'],['userBg','我的气泡背景','color'],['userText','我的气泡文字','color'],
      ['radius','气泡圆角','range',8,36,'px'],['paddingX','气泡左右内边距','range',8,26,'px'],['paddingY','气泡上下内边距','range',6,22,'px'],
      ['shadowBlur','气泡阴影范围','range',0,40,'px'],['shadowOpacity','气泡阴影浓度','range',0,35,'%'],['blur','毛玻璃模糊','range',0,30,'px'],['border','气泡边框颜色','color'],['borderWidth','边框粗细','range',0,4,'px'],['bubbleWidth','气泡最大宽度','range',48,90,'%'],['fontSize','气泡文字大小','range',11,20,'px'],['lineHeight','气泡行高','range',12,22,'/10']
    ]},
    {title:'顶部与聊天区域', items:[
      ['headerBg','顶部导航背景','color'],['headerText','顶部昵称文字','color'],['timestamp','时间与辅助文字','color'],
      ['messageArea','聊天区域底色','color'],['messageAreaOpacity','聊天区域底色透明度','range',0,65,'%'],['accent','全局强调色','color'],['quoteBg','引用预览背景','color'],['announcementBg','群公告背景','color'],['announcementText','群公告文字','color'],['avatarBg','头像底色','color'],['avatarText','头像文字','color'],['systemBg','系统提示背景','color'],['systemText','系统提示文字','color'],['divider','分割线颜色','color'],['avatarRadius','头像圆角','range',8,50,'%'],['messageGap','消息之间的间距','range',4,28,'px']
    ]},
    {title:'输入栏与操作按钮', items:[
      ['composerBg','输入栏外框背景','color'],['inputBg','输入框背景','color'],['inputText','输入文字颜色','color'],
      ['primaryBg','主按钮背景（发送 / API）','color'],['primaryText','主按钮文字','color'],['secondaryBg','辅助按钮背景（＋ / @）','color'],['secondaryText','辅助按钮图标','color'],['menuBg','菜单与弹窗背景','color'],['menuText','菜单与弹窗文字','color'],['menuRadius','菜单圆角','range',8,30,'px'],['cardBg','信息卡片背景','color'],['cardText','信息卡片文字','color'],['cardRadius','信息卡片圆角','range',8,30,'px'],['mediaBg','图片 / 表情包底色','color'],['mediaBorder','图片 / 表情包边框','color'],['mediaRadius','图片 / 表情包圆角','range',0,28,'px'],['mediaShadowBlur','图片 / 表情包阴影','range',0,32,'px'],['buttonRadius','按钮圆角','range',6,28,'px']
    ]}
  ];
  const CARD_FIELDS = {
    transfer:[{title:'转账卡片样式',items:[
      ['transferBg','转账卡背景','color'],['transferText','转账卡文字','color'],['transferBorder','转账卡边框','color'],
      ['transferBorderWidth','边框粗细','range',0,4,'px'],['transferRadius','卡片圆角','range',8,36,'px'],['transferPadding','卡片内边距','range',8,28,'px'],
      ['transferShadowBlur','阴影范围','range',0,40,'px'],['transferShadowOpacity','阴影浓度','range',0,35,'%']
    ]}],
    order:[{title:'外卖 / 购物卡片样式',items:[
      ['orderBg','订单卡背景','color'],['orderTitle','订单标题文字','color'],['orderText','订单内容文字','color'],['orderMuted','订单辅助文字','color'],['orderBorder','订单卡边框','color'],
      ['orderBorderWidth','边框粗细','range',0,4,'px'],['orderRadius','卡片圆角','range',8,36,'px'],['orderPadding','卡片内边距','range',8,24,'px'],
      ['orderShadowBlur','阴影范围','range',0,40,'px'],['orderShadowOpacity','阴影浓度','range',0,35,'%']
    ]}],
    location:[{title:'位置卡片样式',items:[
      ['locationBg','位置卡背景','color'],['locationText','地点文字','color'],['locationMuted','辅助文字','color'],['locationBorder','位置卡边框','color'],
      ['locationBorderWidth','边框粗细','range',0,4,'px'],['locationRadius','卡片圆角','range',8,36,'px'],['locationPadding','卡片内边距','range',8,24,'px'],
      ['locationShadowBlur','阴影范围','range',0,40,'px'],['locationShadowOpacity','阴影浓度','range',0,35,'%']
    ]}]
  };
  const TAB_LABELS = {message:'消息',transfer:'转账',order:'外卖/购物',location:'位置'};

  function clamp(value, min, max) { return Math.max(min, Math.min(max, Number(value) || min)); }
  function cleanColor(value, fallback) { return /^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : fallback; }
  const NUMBER_LIMITS = {
    radius:[8,36], paddingX:[8,26], paddingY:[6,22], bubbleWidth:[48,90], fontSize:[11,20], lineHeight:[12,22],
    shadowBlur:[0,40], shadowOpacity:[0,35], blur:[0,30], borderWidth:[0,4], buttonRadius:[6,28], menuRadius:[8,30], cardRadius:[8,30], avatarRadius:[8,50], mediaRadius:[0,28], mediaShadowBlur:[0,32],
    messageAreaOpacity:[0,65], messageGap:[4,28],
    transferBorderWidth:[0,4], transferRadius:[8,36], transferPadding:[8,28], transferShadowBlur:[0,40], transferShadowOpacity:[0,35],
    orderBorderWidth:[0,4], orderRadius:[8,36], orderPadding:[8,24], orderShadowBlur:[0,40], orderShadowOpacity:[0,35],
    locationBorderWidth:[0,4], locationRadius:[8,36], locationPadding:[8,24], locationShadowBlur:[0,40], locationShadowOpacity:[0,35]
  };
  function normalizeConfig(input) {
    const out = {...DEFAULTS};
    Object.keys(DEFAULTS).forEach(key => {
      if (typeof DEFAULTS[key] === 'number') {
        const [min,max] = NUMBER_LIMITS[key] || [0,100];
        out[key] = clamp(input?.[key] ?? DEFAULTS[key], min, max);
      } else out[key] = cleanColor(input?.[key], DEFAULTS[key]);
    });
    return out;
  }
  function encodeConfig(config) {
    const bytes = new TextEncoder().encode(JSON.stringify(config));
    let binary = '';
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary);
  }
  function decodeConfig(value) {
    try {
      const binary = atob(value);
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (_) { return null; }
  }
  function configFromCss(css) {
    const match = String(css || '').match(/LR_VISUAL_EDITOR_CONFIG:([A-Za-z0-9+/=]+)/);
    return match ? decodeConfig(match[1]) : null;
  }
  function removeVisualBlock(css) { return String(css || '').replace(VISUAL_BLOCK_RE, '').trim(); }
  function rgba(hex, opacity) {
    const raw = String(hex || '#ffffff').replace('#','');
    const r = parseInt(raw.slice(0,2),16), g = parseInt(raw.slice(2,4),16), b = parseInt(raw.slice(4,6),16);
    return `rgba(${r},${g},${b},${clamp(opacity,0,100)/100})`;
  }
  function shadow(config) { return `0 7px ${config.shadowBlur}px ${rgba('#4d3a5b', config.shadowOpacity)}`; }

  function rulesFor(scope, c) {
    const single = scope === 'single';
    const root = single ? '#chatConversation' : '#lrGroupConversation';
    // The core chat stylesheet sets bubble colors with !important on #chatMessages.
    // Use the real rendered message tree and a stronger scoped selector so the
    // visual editor changes win for the properties it owns, without touching
    // hand-written CSS rules for unrelated elements.
    const aiBubble = single
      ? `#chatConversation #chatMessages .chat-message-row.ai .chat-bubble.ai:not(.lr-transfer-bubble):not(.lr-chat-sticker-bubble):not(.lr-order-bubble-host):not(.lrsc-image-message):not(.lrsc-sticker-message)`
      : `#lrGroupConversation .lr-group-message-row.is-character .lr-group-message-content .lr-group-message-bubble:not(.lr-transfer-bubble):not(.lr-order-bubble-host):not(.has-image):not(.has-sticker)`;
    const userBubble = single
      ? `#chatConversation #chatMessages .chat-message-row.user .chat-bubble.user:not(.lr-transfer-bubble):not(.lr-chat-sticker-bubble):not(.lr-order-bubble-host):not(.lrsc-image-message):not(.lrsc-sticker-message)`
      : `#lrGroupConversation .lr-group-message-row.is-user .lr-group-message-content .lr-group-message-bubble:not(.lr-transfer-bubble):not(.lr-order-bubble-host):not(.has-image):not(.has-sticker)`;
    const timeSelector = single ? `${root} .lr-message-time, ${root} .lr-chat-time-divider` : `${root} .lr-group-message-name, ${root} .lr-group-message-name time, ${root} .lr-group-time-divider`;
    const composer = single ? `${root} .chat-compose` : `${root} .lr-group-compose`;
    const input = single ? `${root} .chat-compose textarea` : `${root} .lr-group-compose textarea`;
    const primary = single ? `${root} #chatSend, ${root} #lrAskAI` : `${root} .lr-group-send, ${root} .lr-group-ai-call`;
    const secondary = single ? `${root} .chat-compose-plus, ${root} #lrChatPlus` : `${root} .lr-group-plus, ${root} .lr-group-at`;
    const head = single ? `${root} .chat-person-head` : `${root} .lr-group-head`;
    const title = single ? `${root} .chat-person-meta strong, ${root} .chat-person-meta span` : `${root} .lr-group-head-copy strong, ${root} .lr-group-head-copy small`;
    const messageArea = single ? `${root} #chatMessages` : `${root} .lr-group-messages`;
    const menus = single ? `#lrChatPlusMenu .lr-chat-action-sheet, #lrThoughtModal .lr-thought-sheet, #lrScheduleModal .lr-action-sheet, #lrTransferModal .lr-action-sheet, #lrLocationModal .lr-action-sheet, #lrStickerModal .lr-sticker-sheet, #lrChatCallInfoModal .lr-action-sheet, .lr-message-menu` : `html[data-lr-group-chat-mode="conversation"] #lrGroupPlusMenu .lr-chat-action-sheet, ${root} .lr-group-mention-menu, html[data-lr-group-chat-mode="conversation"] #lrGroupMessageActionMenu, html[data-lr-group-chat-mode="conversation"] #lrGroupCharacterToolModal .lr-action-sheet, html[data-lr-group-chat-mode="conversation"] #lrGroupDiaryModal .lr-action-sheet, html[data-lr-group-chat-mode="conversation"] #lrGroupTransferDecision .lr-action-sheet`;
    const cards = single ? `${root} .lr-location-card, ${root} .lr-order-card-compact, ${root} .lr-transfer-card` : `${root} .lr-group-location-card, ${root} .lr-group-transfer-card, ${root} .lr-group-order-card, ${root} .lr-order-card-compact`;
    const quotes = single ? `${root} .lr-quote-preview` : `${root} .lr-group-quoted-message`;
    const announcement = single ? '' : `${root} .lr-group-announcement`;
    const media = single ? `${root} .lr-chat-image,${root} .lr-sticker-image` : `${root} .lr-group-chat-image,${root} .lr-group-sticker-image`;
    const transferCard = single ? `${root} #chatMessages .lr-transfer-card` : `${root} .lr-group-transfer-card`;
    const orderCard = single ? `${root} #chatMessages .lr-order-card-compact` : `${root} .lr-order-card-compact.lr-group-order-card`;
    const locationCard = single ? `${root} #chatMessages .lr-location-card` : `${root} .lr-group-location-card`;
    return `
${root}{--lr-ve-accent:${c.accent};--lr-accent:${c.accent};}
${head}{background:${rgba(c.headerBg,94)};color:${c.headerText};border-color:${rgba(c.border,82)};backdrop-filter:blur(${c.blur}px) saturate(145%);-webkit-backdrop-filter:blur(${c.blur}px) saturate(145%);}
${title}{color:${c.headerText};}
${timeSelector}{color:${c.timestamp};}
${messageArea}{background-color:${rgba(c.messageArea,c.messageAreaOpacity)} !important;gap:${c.messageGap}px;}
${single ? `#chatConversation #chatMessages .chat-message-row .chat-bubble:not(.lr-transfer-bubble):not(.lr-chat-sticker-bubble):not(.lr-order-bubble-host):not(.lrsc-image-message):not(.lrsc-sticker-message)` : `#lrGroupConversation .lr-group-message-content`}{max-width:min(${c.bubbleWidth}%,430px)!important;}
${root} .chat-message-avatar,${root} .lr-group-message-avatar{background:${c.avatarBg};color:${c.avatarText};border-radius:${c.avatarRadius}%;}
${single ? `${root} .chat-time-divider,${root} .lr-chat-time-divider` : `${root} .lr-group-system-message span`}{background:${rgba(c.systemBg,72)};color:${c.systemText};border-color:${c.divider};}
${root} .chat-message-row,${root} .lr-group-message-row{border-color:${c.divider};}
${root} .lr-group-message-name,${root} .lr-group-message-name time{color:${c.timestamp};}
${aiBubble}{box-sizing:border-box!important;background:${c.aiBg}!important;color:${c.aiText}!important;border:${c.borderWidth}px solid ${rgba(c.border,78)}!important;border-radius:${c.radius}px!important;padding:${c.paddingY}px ${c.paddingX}px!important;font-size:${c.fontSize}px!important;line-height:${c.lineHeight/10}!important;box-shadow:${shadow(c)}!important;backdrop-filter:blur(${c.blur}px) saturate(145%)!important;-webkit-backdrop-filter:blur(${c.blur}px) saturate(145%)!important;}
${userBubble}{box-sizing:border-box!important;background:${c.userBg}!important;color:${c.userText}!important;border:${c.borderWidth}px solid ${rgba(c.border,78)}!important;border-radius:${c.radius}px!important;padding:${c.paddingY}px ${c.paddingX}px!important;font-size:${c.fontSize}px!important;line-height:${c.lineHeight/10}!important;box-shadow:${shadow(c)}!important;backdrop-filter:blur(${c.blur}px) saturate(145%)!important;-webkit-backdrop-filter:blur(${c.blur}px) saturate(145%)!important;}
${composer}{background:${rgba(c.composerBg,94)} !important;border:1px solid ${rgba(c.border,92)} !important;border-radius:${Math.min(32,c.buttonRadius+9)}px;box-shadow:0 6px 22px ${rgba('#4d3a5b',Math.max(3,c.shadowOpacity-3))};backdrop-filter:blur(${c.blur}px) saturate(145%);-webkit-backdrop-filter:blur(${c.blur}px) saturate(145%);}
${input}{background:${c.inputBg} !important;color:${c.inputText} !important;border-color:${rgba(c.border,90)} !important;border-radius:${Math.max(10,c.buttonRadius)}px;}
${primary}{background:${c.primaryBg} !important;color:${c.primaryText} !important;border-color:${c.primaryBg} !important;border-radius:${c.buttonRadius}px;box-shadow:0 5px 15px ${rgba(c.primaryBg,Math.max(4,c.shadowOpacity))};}
${secondary}{background:${c.secondaryBg};color:${c.secondaryText};border-color:${rgba(c.border,95)};border-radius:${c.buttonRadius}px;}
${menus}{background:${c.menuBg};color:${c.menuText};border-color:${rgba(c.border,88)};border-radius:${c.menuRadius}px;}
${menus} button{color:${c.menuText};border-color:${rgba(c.border,70)};}
${single ? '#lrChatPlusMenu .lr-chat-action-item, .lr-message-menu button' : `html[data-lr-group-chat-mode="conversation"] #lrGroupPlusMenu .lr-chat-action-item,${root} .lr-chat-action-item,html[data-lr-group-chat-mode="conversation"] #lrGroupMessageActionMenu button`}{background:transparent;color:${c.menuText};border-color:${rgba(c.border,65)};}
${cards}{background:${c.cardBg};color:${c.cardText};border-color:${rgba(c.border,90)};border-radius:${c.cardRadius}px;}
${cards} :is(strong,b,span,small,p){color:inherit;}
${transferCard}{box-sizing:border-box!important;background:${c.transferBg}!important;color:${c.transferText}!important;border:${c.transferBorderWidth}px solid ${c.transferBorder}!important;border-radius:${c.transferRadius}px!important;padding:${c.transferPadding}px!important;box-shadow:0 8px ${c.transferShadowBlur}px ${rgba('#4d3a5b',c.transferShadowOpacity)}!important;}
${transferCard} :is(strong,b,span,small,em){color:${c.transferText}!important;}
${orderCard}{box-sizing:border-box!important;background:${c.orderBg}!important;color:${c.orderText}!important;border:${c.orderBorderWidth}px solid ${c.orderBorder}!important;border-radius:${c.orderRadius}px!important;padding:${c.orderPadding}px!important;box-shadow:0 7px ${c.orderShadowBlur}px ${rgba('#4d3a5b',c.orderShadowOpacity)}!important;}
${orderCard} .lr-order-card-head{color:${c.orderMuted}!important;border-color:${rgba(c.orderBorder,72)}!important;text-shadow:none!important;}
${orderCard} .lr-order-card-title,${orderCard} .lr-order-card-footer b{color:${c.orderTitle}!important;}
${orderCard} .lr-order-card-items{color:${c.orderText}!important;}
${orderCard} .lr-order-card-footer,${orderCard} .lr-order-card-footer span,${orderCard} .lr-order-card-note{color:${c.orderMuted}!important;border-color:${rgba(c.orderBorder,65)}!important;}
${locationCard}{box-sizing:border-box!important;background:${c.locationBg}!important;color:${c.locationText}!important;border:${c.locationBorderWidth}px solid ${c.locationBorder}!important;border-radius:${c.locationRadius}px!important;padding:${c.locationPadding}px!important;box-shadow:0 6px ${c.locationShadowBlur}px ${rgba('#4d3a5b',c.locationShadowOpacity)}!important;text-decoration:none!important;}
${locationCard} b,${locationCard} span{color:${c.locationText}!important;}
${locationCard} small{color:${c.locationMuted}!important;}
${quotes}{background:${c.quoteBg};border-left-color:${c.accent};color:${c.cardText};}
${media}{background:${c.mediaBg};outline:1px solid ${rgba(c.mediaBorder,78)};border-radius:${c.mediaRadius}px;box-shadow:0 5px ${c.mediaShadowBlur}px ${rgba('#4d3a5b',Math.max(3,c.shadowOpacity-2))};}
${root} .chat-hint,${root} .lr-group-hint{color:${c.timestamp};background:transparent;}
${root} .lr-group-message-toolbar{background:${rgba(c.composerBg,94)};color:${c.inputText};border-color:${rgba(c.border,90)};}
${root} .lr-group-time-divider span{background:${rgba(c.systemBg,72)};color:${c.systemText};border-color:${c.divider};}
${single ? '#lrChatPlusMenu .lr-chat-action-item' : `html[data-lr-group-chat-mode="conversation"] #lrGroupPlusMenu .lr-chat-action-item,${root} .lr-group-message-toolbar button`}{color:${c.menuText};}
${single ? '#lrChatPlusMenu .lr-chat-action-item:active, .lr-message-menu button:active' : `html[data-lr-group-chat-mode="conversation"] #lrGroupPlusMenu .lr-chat-action-item:active,${root} .lr-group-mention-menu button:active,html[data-lr-group-chat-mode="conversation"] #lrGroupMessageActionMenu button:active`}{background:${rgba(c.accent,16)};}
${single ? '#lrChatPlusMenu .lr-chat-action-icon' : `${root} .lr-chat-action-icon,html[data-lr-group-chat-mode="conversation"] #lrGroupPlusMenu .lr-chat-action-icon`}{color:${c.accent};}
${announcement ? `${announcement}{background:${c.announcementBg};color:${c.announcementText};}` : ''}
${root} .lr-group-announcement, ${root} .lr-quote-preview, ${root} .lr-group-quoted-message{border-color:${rgba(c.accent,50)};}
`;
  }
  function generatedBlock(scope, config) {
    const c = normalizeConfig(config);
    return `/* LR_VISUAL_EDITOR_START\nLR_VISUAL_EDITOR_CONFIG:${encodeConfig(c)}\n*/\n${rulesFor(scope,c)}\n/* LR_VISUAL_EDITOR_END */`;
  }
  function composedCss(existing, scope, config) {
    const manual = removeVisualBlock(existing);
    const result = [generatedBlock(scope, config), manual].filter(Boolean).join('\n\n');
    if (result.length > 30000) throw new Error('当前自定义 CSS 已接近 30000 字符上限，请先精简手写 CSS，再应用可视化样式。');
    return result;
  }

  function ensureStyles() {
    if ($('lr-chat-visual-editor-style')) return;
    const style = document.createElement('style');
    style.id = 'lr-chat-visual-editor-style';
    style.textContent = `
      .lr-ve-launch-row{display:grid;grid-template-columns:1fr;gap:8px;margin:12px 0}
      .lr-ve-launch{width:100%;min-height:44px;border:1px solid rgba(180,154,193,.34);border-radius:14px;background:linear-gradient(135deg,#c5acd2,#a98ab9);color:#fff;font:inherit;font-size:13px;letter-spacing:.02em;box-shadow:0 6px 15px rgba(115,86,133,.12)}
      .lr-group-css-presets{display:grid;gap:9px;margin:13px 0 4px;padding:13px;border:1px solid rgba(180,154,193,.24);border-radius:16px;background:rgba(249,245,251,.88)}
      .lr-group-css-presets-title{font-size:13px;font-weight:600;color:#665571}
      .lr-group-css-presets input,.lr-group-css-presets select{width:100%;min-width:0;min-height:42px;box-sizing:border-box;border:1px solid #e5dce9;border-radius:12px;background:#fff;color:#574b60;padding:9px 11px;font:inherit;font-size:12px}
      .lr-group-css-presets-row{display:grid;grid-template-columns:1fr 1fr;gap:7px}
      .lr-group-css-presets button{min-height:39px;padding:7px 9px;border:1px solid #e3d8e9;border-radius:999px;background:#fff;color:#65556d;font:inherit;font-size:11px}
      .lr-group-css-presets button.primary{background:#b89bc7;color:#fff;border-color:#b89bc7}
      .lr-group-css-presets small{color:#9b8da3;font-size:10px;line-height:1.55}
      #lrVisualEditorModal{position:fixed;inset:0;z-index:2147483600;display:none;align-items:flex-end;justify-content:center;padding:0;background:rgba(37,28,43,.42);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}
      #lrVisualEditorModal.is-open{display:flex}
      #lrVisualEditorModal .lr-ve-sheet{width:min(100%,720px);height:min(92dvh,900px);max-height:min(92dvh,900px);display:flex;flex-direction:column;overflow:hidden;border-radius:25px 25px 0 0;background:#faf7fc;color:#514758;box-shadow:0 -12px 45px rgba(44,31,54,.18);padding:14px 15px calc(14px + env(safe-area-inset-bottom))}
      .lr-ve-head{flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:2px 2px 12px;border-bottom:1px solid rgba(166,146,178,.19)}
      .lr-ve-head-copy{flex:1;min-width:0}.lr-ve-head-copy small{display:block;color:#a091aa;font-size:9px;letter-spacing:2.5px}.lr-ve-head-copy strong{display:block;margin-top:3px;font:500 20px Georgia,serif;color:#51445c}
      .lr-ve-close{width:36px;height:36px;border:0;border-radius:50%;background:#eee7f2;color:#776681;font-size:22px}
      .lr-ve-preview{position:relative;z-index:2;flex:0 0 auto;max-height:32dvh;min-height:176px;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;margin-top:10px;padding:10px;border:1px solid rgba(184,163,195,.32);border-radius:18px;background:#f2edf5;scrollbar-width:thin;scrollbar-color:rgba(164,137,180,.48) transparent}
      .lr-ve-tabs{flex:0 0 auto;display:flex;gap:6px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;padding:9px 0 2px;-webkit-overflow-scrolling:touch}
      .lr-ve-tabs button{flex:1 0 auto;min-width:0;min-height:36px;padding:7px 12px;border:1px solid rgba(178,155,190,.35);border-radius:999px;background:#fff;color:#786982;font:inherit;font-size:11px;white-space:nowrap;touch-action:manipulation}
      .lr-ve-tabs button.active{background:#ad90bd;border-color:#ad90bd;color:#fff;box-shadow:0 4px 12px rgba(115,86,133,.16)}
      .lr-ve-scroll{flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:10px 1px 12px;-webkit-overflow-scrolling:touch}
      .lr-ve-preview::-webkit-scrollbar{width:4px}.lr-ve-preview::-webkit-scrollbar-thumb{border-radius:99px;background:rgba(164,137,180,.42)}
      .lr-ve-preview-label{margin:0 0 8px;color:#9b8da3;font-size:9px;letter-spacing:2px}
      .lr-ve-preview-announcement{margin:0 0 8px;padding:8px 10px;border-radius:10px;background:#efe7f4;color:#81718b;font-size:10px;line-height:1.45}
      .lr-ve-preview-head{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:13px 13px 0 0;font-size:11px;font-weight:600}.lr-ve-preview-avatar{width:26px;height:26px;display:grid;place-items:center;flex:none;background:#e8dfed;color:#806b8a;border-radius:50%;font-size:10px}
      .lr-ve-preview-area{display:grid;gap:8px;padding:10px;min-height:116px;border-radius:0 0 13px 13px;background:#f4eff7}
      .lr-ve-preview-bubble{width:fit-content;max-width:86%;padding:10px 13px;font-size:12px;line-height:1.6;white-space:normal;overflow-wrap:anywhere}
      .lr-ve-preview-bubble.user{justify-self:end}
      .lr-ve-preview-system{justify-self:center;padding:4px 9px;border-radius:99px;background:rgba(255,255,255,.72);color:#a094a5;font-size:9px}
      .lr-ve-preview-quote{padding:6px 8px;border-left:3px solid #b99bc8;border-radius:0 8px 8px 0;background:#efe8f2;color:#6c5877;font-size:10px}
      .lr-ve-preview-card{box-sizing:border-box;width:fit-content;max-width:100%;padding:9px 11px;border:1px solid rgba(255,255,255,.75);border-radius:11px;background:#f7f1fa;color:#6c5877;font-size:10px;line-height:1.5}.lr-ve-preview-card:empty{display:none}.lr-ve-preview-card .lr-ve-special-head{display:flex;justify-content:space-between;gap:8px;margin-bottom:7px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,.55);font-size:8px;letter-spacing:.12em}.lr-ve-preview-card .lr-ve-special-title{display:block;font-size:12px;font-weight:650}.lr-ve-preview-card .lr-ve-special-main{display:block;margin-top:5px;font-size:10px}.lr-ve-preview-card .lr-ve-special-muted{display:block;margin-top:5px;font-size:9px}.lr-ve-preview-media{width:54px;height:48px;display:grid;place-items:center;margin-left:auto;border:1px solid #fff;border-radius:12px;background:#f4eff7;color:#897495;font-size:20px}
      .lr-ve-preview-menu{display:flex;gap:6px;margin-top:7px;padding:7px;border-radius:12px;background:#fffdfd;color:#5b4e62;font-size:9px}
      .lr-ve-preview-bottom{display:flex;align-items:center;gap:7px;margin-top:9px;padding:8px;border-radius:15px;background:#fff}
      .lr-ve-preview-input{flex:1;min-width:0;padding:8px 10px;border-radius:11px;background:#faf7fc;color:#514758;font-size:11px}
      .lr-ve-preview-button{padding:8px 13px;border-radius:12px;font-size:11px;white-space:nowrap}
      .lr-ve-group{margin-top:13px;padding:12px;border:1px solid rgba(179,159,190,.25);border-radius:17px;background:rgba(255,255,255,.8)}
      .lr-ve-group h4{margin:0 0 10px;font:500 14px Georgia,serif;color:#695a73}
      .lr-ve-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .lr-ve-field{min-width:0;display:grid;gap:6px}.lr-ve-field label{font-size:11px;color:#81748a;line-height:1.35}
      .lr-ve-color-row{display:flex;align-items:center;gap:7px;min-width:0}.lr-ve-color-row input[type=color]{width:39px;height:34px;flex:none;padding:2px;border:1px solid #e5dce9;border-radius:9px;background:#fff}
      .lr-ve-color-row code{min-width:0;color:#97899f;font-size:10px}
      .lr-ve-range-row{display:flex;align-items:center;gap:8px}.lr-ve-range-row input{flex:1;min-width:0;accent-color:#ac8fbd}.lr-ve-range-row output{min-width:38px;text-align:right;color:#806e8b;font-size:10px;font-variant-numeric:tabular-nums}
      .lr-ve-actions{flex:0 0 auto;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:10px;border-top:1px solid rgba(166,146,178,.18)}
      .lr-ve-actions button{min-height:43px;border:1px solid #e2d7e8;border-radius:999px;background:#fff;color:#685873;font:inherit;font-size:12px}
      .lr-ve-actions .primary{background:#ad90bd;color:#fff;border-color:#ad90bd}
      .lr-ve-hint{margin:8px 2px 0;color:#9a8da2;font-size:10px;line-height:1.55}
      @media(min-width:680px){#lrVisualEditorModal{align-items:center;padding:20px}#lrVisualEditorModal .lr-ve-sheet{height:min(90dvh,900px);max-height:90dvh;border-radius:25px}.lr-ve-preview{max-height:32dvh}.lr-ve-fields{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:380px){#lrVisualEditorModal .lr-ve-sheet{padding-left:11px;padding-right:11px}.lr-ve-fields{gap:8px}.lr-ve-group{padding:10px}}
    `;
    document.head.appendChild(style);
  }

  function makeModal() {
    if ($('lrVisualEditorModal')) return $('lrVisualEditorModal');
    const modal = document.createElement('div');
    modal.id = 'lrVisualEditorModal';
    modal.setAttribute('aria-hidden','true');
    modal.innerHTML = `
      <section class="lr-ve-sheet" role="dialog" aria-modal="true" aria-label="可视化聊天界面编辑器">
        <header class="lr-ve-head"><div class="lr-ve-head-copy"><small>LOVE RECORD · LIVE DESIGN</small><strong>可视化聊天界面编辑器</strong></div><button class="lr-ve-close" type="button" data-lr-ve-close aria-label="关闭">×</button></header>
        <section class="lr-ve-preview" id="lrVePreview">
          <div class="lr-ve-preview-label">实时预览 · 保存后应用到当前聊天</div>
          <div class="lr-ve-preview-head" id="lrVePreviewHead"><span class="lr-ve-preview-avatar" id="lrVePreviewAvatar">沈</span><span id="lrVePreviewContactName">沈序　在线</span></div>
          <div class="lr-ve-preview-announcement" id="lrVePreviewAnnouncement">群公告 · 今晚记得早点休息 ♡</div>
          <div class="lr-ve-preview-area" id="lrVePreviewArea">
            <div class="lr-ve-preview-system" id="lrVePreviewSystem">今天 22:00</div>
            <div class="lr-ve-preview-quote" id="lrVePreviewQuote">引用 · 明天一起去吃饭吗？</div>
            <div class="lr-ve-preview-bubble ai" id="lrVePreviewAi">今天晚上想吃什么？我来安排。</div>
            <div class="lr-ve-preview-bubble user" id="lrVePreviewUser">想吃番茄牛肉意面～</div>
            <div class="lr-ve-preview-card" id="lrVePreviewCard">生活集市 · 番茄牛肉意面　¥28.00</div><div class="lr-ve-preview-media" id="lrVePreviewMedia">♡</div>
          </div>
          <div class="lr-ve-preview-menu" id="lrVePreviewMenu"><span>＋ 图片</span><span>♡ 表情</span><span>↗ 转账</span></div>
          <div class="lr-ve-preview-bottom" id="lrVePreviewBottom"><div class="lr-ve-preview-input" id="lrVePreviewInput">发送一条消息……</div><span class="lr-ve-preview-button" id="lrVePreviewAlt">＋</span><span class="lr-ve-preview-button" id="lrVePreviewPrimary">发送</span></div>
        </section>
        <nav class="lr-ve-tabs" id="lrVeTabs" aria-label="卡片样式分类">
          <button type="button" data-lr-ve-tab="message" class="active">消息</button>
          <button type="button" data-lr-ve-tab="transfer">转账</button>
          <button type="button" data-lr-ve-tab="order">外卖/购物</button>
          <button type="button" data-lr-ve-tab="location">位置</button>
        </nav>
        <div class="lr-ve-scroll">
          <div id="lrVeFields"></div>
          <p class="lr-ve-hint">可视化样式单独保存，不会改动或覆盖原来的手写自定义 CSS。调整时会即时预览当前聊天；点击「应用并保存」后正式生效。</p>
        </div>
        <footer class="lr-ve-actions"><button type="button" data-lr-ve-close>完成</button><button type="button" class="primary" id="lrVeSave">应用并保存</button></footer>
      </section>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', event => {
      if (event.target === modal || event.target.closest('[data-lr-ve-close]')) closeModal();
    });
    modal.querySelector('#lrVeSave').addEventListener('click', saveCurrent);
    modal.querySelector('#lrVeTabs').addEventListener('click', event => {
      const button = event.target.closest('[data-lr-ve-tab]');
      if (button) switchTab(button.dataset.lrVeTab);
    });
    return modal;
  }

  let currentScope = 'single';
  let currentConfig = normalizeConfig(DEFAULTS);
  let currentTextarea = null;
  let currentContactId = '';
  let currentGroupId = '';
  let currentTab = 'message';
  let originalConfig = null;
  let draftActive = false;
  let savedThisSession = false;

  function buildFields() {
    const host = $('lrVeFields');
    if (!host) return;
    renderCurrentFields();
    if (host.dataset.bound === '1') return;
    host.dataset.bound = '1';
    host.addEventListener('input', event => {
      const field = event.target.closest('[data-lr-ve-field]');
      if (!field) return;
      const key = field.dataset.lrVeField;
      currentConfig[key] = field.type === 'range' ? Number(field.value) : field.value;
      syncFieldValues();
      updatePreview();
      draftActive = true;
      applyVisualConfig(currentScope, currentConfig);
    });
  }

  function renderCurrentFields() {
    const host = $('lrVeFields');
    if (!host) return;
    const groups = currentTab === 'message' ? FIELDS : (CARD_FIELDS[currentTab] || []);
    host.innerHTML = groups.map(group => `<section class="lr-ve-group"><h4>${group.title}</h4><div class="lr-ve-fields">${group.items.map(item => {
      const [id,label,type,min,max,unit] = item;
      if (type === 'color') return `<div class="lr-ve-field"><label for="lrVe_${id}">${label}</label><div class="lr-ve-color-row"><input id="lrVe_${id}" type="color" data-lr-ve-field="${id}"><code id="lrVe_${id}_value"></code></div></div>`;
      return `<div class="lr-ve-field"><label for="lrVe_${id}">${label}</label><div class="lr-ve-range-row"><input id="lrVe_${id}" type="range" min="${min}" max="${max}" step="1" data-lr-ve-field="${id}"><output id="lrVe_${id}_value"></output></div></div>`;
    }).join('')}</div></section>`).join('');
    if (currentTab === 'message' && currentScope === 'single') {
      ['announcementBg','announcementText'].forEach(key => {
        const input = host.querySelector(`[data-lr-ve-field="${key}"]`);
        if (input) input.closest('.lr-ve-field').hidden = true;
      });
    }
    syncFieldValues();
  }

  function switchTab(tab) {
    if (!TAB_LABELS[tab]) return;
    currentTab = tab;
    document.querySelectorAll('#lrVeTabs [data-lr-ve-tab]').forEach(button => button.classList.toggle('active', button.dataset.lrVeTab === tab));
    renderCurrentFields();
    updatePreview();
  }

  function syncFieldValues() {
    document.querySelectorAll('#lrVeFields [data-lr-ve-field]').forEach(input => {
      const value = currentConfig[input.dataset.lrVeField];
      input.value = String(value);
      const output = $('lrVe_' + input.dataset.lrVeField + '_value');
      if (output) output.textContent = input.type === 'range' ? `${input.dataset.lrVeField==='lineHeight'?(Number(value)/10).toFixed(1)+'×':value}${['shadowOpacity','messageAreaOpacity','bubbleWidth','avatarRadius','transferShadowOpacity','orderShadowOpacity','locationShadowOpacity'].includes(input.dataset.lrVeField)?'%':input.dataset.lrVeField==='lineHeight'?'':'px'}` : value;
      const code = output;
      if (code && input.type === 'color') code.textContent = value;
    });
  }

  function updatePreview() {
    const c = currentConfig;
    const head = $('lrVePreviewHead'), area = $('lrVePreviewArea'), ai = $('lrVePreviewAi'), user = $('lrVePreviewUser');
    const bottom = $('lrVePreviewBottom'), input = $('lrVePreviewInput'), alt = $('lrVePreviewAlt'), primary = $('lrVePreviewPrimary');
    if (!head || !area || !ai || !user || !bottom) return;
    const isMessage = currentTab === 'message';
    head.style.cssText = `background:${rgba(c.headerBg,94)};color:${c.headerText};border:1px solid ${rgba(c.border,82)};backdrop-filter:blur(${c.blur}px);`;
    area.style.cssText = `background:${rgba(c.messageArea,c.messageAreaOpacity)};gap:${c.messageGap}px;`;
    const avatar = $('lrVePreviewAvatar');
    if (avatar) avatar.style.cssText = `background:${c.avatarBg};color:${c.avatarText};border-radius:${c.avatarRadius}%;`;
    const media = $('lrVePreviewMedia');
    if (media) { media.hidden = !isMessage; media.style.cssText = `background:${c.mediaBg};border:1px solid ${c.mediaBorder};border-radius:${c.mediaRadius}px;box-shadow:0 5px ${c.mediaShadowBlur}px ${rgba('#4d3a5b',Math.max(3,c.shadowOpacity-2))};`; }
    const announcement = $('lrVePreviewAnnouncement');
    if (announcement) announcement.style.cssText = `background:${c.announcementBg};color:${c.announcementText};`;
    const system = $('lrVePreviewSystem');
    if (system) { system.hidden = !isMessage; system.style.cssText = `background:${rgba(c.systemBg,72)};color:${c.systemText};border:1px solid ${c.divider};`; }
    const quote = $('lrVePreviewQuote');
    if (quote) { quote.hidden = !isMessage; quote.style.cssText = `background:${c.quoteBg};color:${c.cardText};border-left:3px solid ${c.accent};`; }
    [ai,user].forEach(node => { node.hidden = !isMessage; node.style.cssText = `max-width:${c.bubbleWidth}%;padding:${c.paddingY}px ${c.paddingX}px;border:${c.borderWidth}px solid ${rgba(c.border,78)};border-radius:${c.radius}px;box-shadow:${shadow(c)};backdrop-filter:blur(${c.blur}px);font-size:${c.fontSize}px;line-height:${c.lineHeight/10};` });
    ai.style.background = c.aiBg; ai.style.color = c.aiText;
    user.style.background = c.userBg; user.style.color = c.userText;
    const card = $('lrVePreviewCard');
    if (card) {
      card.hidden = isMessage;
      if (currentTab === 'transfer') {
        card.innerHTML = '<div class="lr-ve-special-head"><span>LOVE RECORD</span><span>✦ 转账</span></div><strong class="lr-ve-special-title">￥520.00</strong><span class="lr-ve-special-main">给你的一点小心意</span><small class="lr-ve-special-muted">点击查看 · 接收或退还</small>';
        card.style.cssText = `display:block;background:${c.transferBg};color:${c.transferText};border:${c.transferBorderWidth}px solid ${c.transferBorder};border-radius:${c.transferRadius}px;padding:${c.transferPadding}px;box-shadow:0 8px ${c.transferShadowBlur}px ${rgba('#4d3a5b',c.transferShadowOpacity)};`;
        card.querySelectorAll('*').forEach(node => { node.style.color = c.transferText; });
      } else if (currentTab === 'order') {
        card.innerHTML = '<div class="lr-ve-special-head"><span>LOVE RECORD</span><span>✦ 外卖订单</span></div><strong class="lr-ve-special-title">沈序为你安排了外卖</strong><span class="lr-ve-special-main">番茄牛肉意面 × 1</span><small class="lr-ve-special-muted">TA 请客 · 无需付款</small>';
        card.style.cssText = `display:block;background:${c.orderBg};color:${c.orderText};border:${c.orderBorderWidth}px solid ${c.orderBorder};border-radius:${c.orderRadius}px;padding:${c.orderPadding}px;box-shadow:0 7px ${c.orderShadowBlur}px ${rgba('#4d3a5b',c.orderShadowOpacity)};`;
        const title = card.querySelector('.lr-ve-special-title'); if (title) title.style.color = c.orderTitle;
        card.querySelectorAll('.lr-ve-special-head,.lr-ve-special-muted').forEach(node => { node.style.color = c.orderMuted; });
        card.querySelectorAll('.lr-ve-special-main').forEach(node => { node.style.color = c.orderText; });
      } else if (currentTab === 'location') {
        card.innerHTML = '<div class="lr-ve-special-head"><span>⌖ 位置分享</span></div><strong class="lr-ve-special-title">星光咖啡馆</strong><small class="lr-ve-special-muted">点击打开地图搜索</small>';
        card.style.cssText = `display:block;background:${c.locationBg};color:${c.locationText};border:${c.locationBorderWidth}px solid ${c.locationBorder};border-radius:${c.locationRadius}px;padding:${c.locationPadding}px;box-shadow:0 6px ${c.locationShadowBlur}px ${rgba('#4d3a5b',c.locationShadowOpacity)};`;
        card.querySelector('.lr-ve-special-title').style.color = c.locationText;
        card.querySelector('.lr-ve-special-muted').style.color = c.locationMuted;
      }
    }
    const menu = $('lrVePreviewMenu');
    if (menu) { menu.hidden = !isMessage; menu.style.cssText = `background:${c.menuBg};color:${c.menuText};border:1px solid ${rgba(c.border,88)};`; }
    bottom.style.cssText = `background:${rgba(c.composerBg,94)};border:1px solid ${rgba(c.border,92)};border-radius:${Math.min(32,c.buttonRadius+9)}px;`;
    input.style.cssText = `background:${c.inputBg};color:${c.inputText};border-radius:${Math.max(10,c.buttonRadius)}px;`;
    alt.style.cssText = `background:${c.secondaryBg};color:${c.secondaryText};border-radius:${c.buttonRadius}px;`;
    primary.style.cssText = `background:${c.primaryBg};color:${c.primaryText};border-radius:${c.buttonRadius}px;`;
  }

  function getTextarea(scope) { return scope === 'single' ? $('lrChatCustomCss') : $('lrGroupCustomCss'); }
  function dispatchTextarea(textarea) {
    if (!textarea) return;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function stripLegacyVisualBlock(textarea) {
    const source = String(textarea?.value || '');
    if (!source.includes('LR_VISUAL_EDITOR_START')) return source;
    const cleaned = removeVisualBlock(source);
    if (textarea && textarea.value !== cleaned) { textarea.value = cleaned; dispatchTextarea(textarea); }
    return cleaned;
  }
  function getActiveContactId() {
    return String(window.__lrGetActiveChatContactId?.() || window.LRGroupChatHost?.getActiveChatContactId?.() || '');
  }
  function getVisualStyleElement(scope) {
    const id = scope === 'single' ? 'lr-chat-visual-config-style' : 'lr-group-visual-config-style';
    let style = $(id);
    if (!style) {
      style = document.createElement('style');
      style.id = id;
      document.head.appendChild(style);
    }
    // Keep the visual layer after the manual stylesheet. This gives the visual
    // editor priority only for the properties represented by its controls;
    // hand-written CSS remains intact and continues to style everything else.
    // Re-appending also restores the intended cascade after chat settings rerender.
    if (style.parentNode !== document.head || style !== document.head.lastElementChild) {
      document.head.appendChild(style);
    }
    return style;
  }
  function applyVisualConfig(scope, config) {
    const style = getVisualStyleElement(scope);
    style.textContent = config && typeof config === 'object' ? rulesFor(scope, normalizeConfig(config)) : '';
  }
  function configIsValid(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }

  async function openModal(scope) {
    const textarea = getTextarea(scope);
    if (!textarea) return;
    try {
      currentScope = scope;
      currentTextarea = textarea;
      currentContactId = '';
      currentGroupId = '';
      let stored = null;
      if (scope === 'single') {
        currentContactId = getActiveContactId();
        if (!currentContactId) throw new Error('没有识别到当前联系人，请重新打开聊天设置。');
        const meta = window.LRGroupChatHost?.getChatMeta?.(currentContactId) || {};
        stored = configIsValid(meta.chatVisualConfig) ? meta.chatVisualConfig : configFromCss(textarea.value || meta.chatCustomCss || '');
      } else {
        const actions = window.LRGroupChatActions;
        currentGroupId = String(actions?.getActiveGroupId?.() || '');
        if (!currentGroupId || !actions?.getGroup) throw new Error('没有识别到当前群聊，请重新打开群聊设置。');
        const group = await actions.getGroup(currentGroupId);
        if (!group) throw new Error('无法读取当前群聊设置，请刷新后重试。');
        stored = configIsValid(group.chatVisualConfig) ? group.chatVisualConfig : configFromCss(textarea.value || group.chatCustomCss || '');
      }
      originalConfig = configIsValid(stored) ? normalizeConfig(stored) : null;
      currentConfig = normalizeConfig(originalConfig || DEFAULTS);
      draftActive = false;
      savedThisSession = false;
      currentTab = 'message';
      makeModal(); buildFields();
      switchTab('message');
      const announcementFields = ['announcementBg','announcementText'];
      announcementFields.forEach(key => { const input = document.querySelector(`#lrVeFields [data-lr-ve-field="${key}"]`); if (input) input.closest('.lr-ve-field').hidden = scope === 'single'; });
      const announcementPreview = $('lrVePreviewAnnouncement');
      if (announcementPreview) announcementPreview.hidden = scope === 'single';
      const previewContactName = $('lrVePreviewContactName');
      if (previewContactName) previewContactName.textContent = scope === 'single' ? (window.LRGroupChatHost?.contactName?.(currentContactId) || '当前联系人') + '　在线' : '当前群聊　成员在线';
      const previewAvatar = $('lrVePreviewAvatar'); if (previewAvatar) previewAvatar.textContent = scope === 'single' ? '♡' : '群';
      const previewLabel = document.querySelector('#lrVePreview .lr-ve-preview-label');
      if (previewLabel) previewLabel.textContent = scope === 'single' ? '单聊实时预览 · 保存后应用至当前联系人' : '群聊实时预览 · 保存后应用至当前群聊';
      syncFieldValues(); updatePreview();
      applyVisualConfig(scope, originalConfig);
      const modal = $('lrVisualEditorModal');
      modal.classList.add('is-open'); modal.setAttribute('aria-hidden','false');
      document.body.style.overflow = 'hidden';
    } catch (error) {
      notify(error?.message || '无法打开可视化聊天界面编辑器');
    }
  }
  function closeModal() {
    const modal = $('lrVisualEditorModal');
    if (!modal) return;
    if (!savedThisSession) applyVisualConfig(currentScope, originalConfig);
    modal.classList.remove('is-open'); modal.setAttribute('aria-hidden','true');
    document.body.style.overflow = '';
  }

  function notify(text) {
    if (typeof window.toast === 'function') window.toast(text);
    else if (typeof window.notify === 'function') window.notify(text);
    else alert(text);
  }
  async function saveCurrent() {
    const button = $('lrVeSave');
    if (!button || button.disabled) return;
    const config = normalizeConfig(currentConfig);
    button.disabled = true;
    const oldText = button.textContent;
    button.textContent = '正在保存…';
    try {
      if (currentScope === 'single') {
        const id = currentContactId || getActiveContactId();
        if (!id) throw new Error('没有识别到当前联系人，请重新打开单聊设置。');
        const host = window.LRGroupChatHost;
        if (!host?.saveChatMeta || !host?.getChatMeta) throw new Error('聊天存储接口尚未就绪，请刷新页面重试。');
        const before = host.getChatMeta(id) || {};
        // Migrate only the previous editor's generated block out of chatCustomCss;
        // every hand-written CSS rule is kept byte-for-byte.
        const manualCss = stripLegacyVisualBlock(currentTextarea);
        const saved = await host.saveChatMeta(id, { ...before, chatCustomCss: manualCss, chatVisualConfig: config });
        const verify = saved?.chatVisualConfig || host.getChatMeta(id)?.chatVisualConfig;
        if (!configIsValid(verify) || JSON.stringify(normalizeConfig(verify)) !== JSON.stringify(config)) {
          throw new Error('可视化样式保存校验失败，请重试。');
        }
        if (typeof editingChatMeta !== 'undefined' && editingChatMeta) { editingChatMeta.chatCustomCss = manualCss; editingChatMeta.chatVisualConfig = config; }
        applyVisualConfig('single', config);
      } else {
        const actions = window.LRGroupChatActions;
        if (!actions?.saveSettings || !actions?.getGroup) throw new Error('群聊保存接口尚未就绪，请刷新页面重试。');
        const id = currentGroupId || String(actions.getActiveGroupId?.() || '');
        if (!id) throw new Error('没有识别到当前群聊，请重新打开群聊设置。');
        // Strip only a legacy generated visual block; preserve any manual group CSS.
        stripLegacyVisualBlock(currentTextarea);
        window.__lrGroupVisualStyleDraft = { groupId: id, config };
        await actions.saveSettings();
        window.__lrGroupVisualStyleDraft = null;
        const savedGroup = await actions.getGroup(id);
        if (!savedGroup?.chatVisualConfig || JSON.stringify(normalizeConfig(savedGroup.chatVisualConfig)) !== JSON.stringify(config)) {
          throw new Error('群聊设置未完成保存，请检查群聊设置页提示后重试。');
        }
        applyVisualConfig('group', config);
      }
      savedThisSession = true;
      originalConfig = config;
      draftActive = false;
      const savedScope = currentScope;
      closeModal();
      // Match the group editor flow: after a successful single-chat save,
      // close the underlying chat settings sheet and return to the conversation.
      if (savedScope === 'single' && typeof window.closeChatSettings === 'function') {
        window.closeChatSettings();
      }
      notify('可视化聊天样式已保存 ♡');
    } catch (error) {
      window.__lrGroupVisualStyleDraft = null;
      notify('保存失败：' + (error?.message || '请重试'));
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  }

  function ensureSingleTools() {
    const textarea = $('lrChatCustomCss');
    if (!textarea) return false;
    const section = textarea.closest('section');
    if (!section || section.querySelector('#lrSingleVisualEditorButton')) return true;
    const row = document.createElement('div'); row.className = 'lr-ve-launch-row';
    row.innerHTML = '<button id="lrSingleVisualEditorButton" class="lr-ve-launch" type="button">✦ 打开可视化气泡与界面编辑器</button>';
    const label = section.querySelector('label[for="lrChatCustomCss"]');
    (label || textarea).insertAdjacentElement('beforebegin',row);
    row.querySelector('button').addEventListener('click',()=>{ openModal('single').catch(error=>notify(error?.message||'无法打开编辑器')); });
    return true;
  }

  function readGroupPresets() {
    try { const value = JSON.parse(localStorage.getItem(GROUP_PRESET_KEY) || '[]'); return Array.isArray(value) ? value.filter(item => item && typeof item.name === 'string' && typeof item.css === 'string') : []; }
    catch (_) { return []; }
  }
  function writeGroupPresets(items) { localStorage.setItem(GROUP_PRESET_KEY,JSON.stringify(items)); }
  function ensureGroupTools() {
    const textarea = $('lrGroupCustomCss'), section = $('lrGroupCssSettings');
    if (!textarea || !section) return false;
    if (!section.querySelector('#lrGroupVisualEditorButton')) {
      const row = document.createElement('div'); row.className = 'lr-ve-launch-row';
      row.innerHTML = '<button id="lrGroupVisualEditorButton" class="lr-ve-launch" type="button">✦ 打开可视化气泡与界面编辑器</button>';
      const label = section.querySelector('label[for="lrGroupCustomCss"]');
      (label || textarea).insertAdjacentElement('beforebegin',row);
      row.querySelector('button').addEventListener('click',()=>{ openModal('group').catch(error=>notify(error?.message||'无法打开编辑器')); });
    }
    if (!section.querySelector('#lrGroupCssPresetManager')) {
      const manager = document.createElement('div');
      manager.id = 'lrGroupCssPresetManager'; manager.className = 'lr-group-css-presets';
      manager.innerHTML = `
        <div class="lr-group-css-presets-title">群聊 CSS 主题预设</div>
        <input id="lrGroupCssPresetName" maxlength="40" type="text" placeholder="输入预设名称，例如：奶油紫玻璃">
        <div class="lr-group-css-presets-row"><select id="lrGroupCssPresetSelect"><option value="">选择已保存的主题</option></select><button type="button" id="lrGroupCssPresetApply" class="primary">应用主题</button></div>
        <div class="lr-group-css-presets-row"><button type="button" id="lrGroupCssPresetSave" class="primary">保存当前 CSS</button><button type="button" id="lrGroupCssPresetDelete">删除预设</button></div>
        <div class="lr-group-css-presets-row"><button type="button" id="lrGroupCssPresetExport">导出主题</button><button type="button" id="lrGroupCssPresetImport">导入主题</button><input id="lrGroupCssPresetFile" type="file" accept="application/json,.json" hidden></div>
        <small>群聊主题预设保存在当前浏览器，与单聊预设分开管理；应用后请点击页面底部「保存设置」。</small>`;
      const actions = section.querySelector('.lr-group-setting-actions');
      (actions || textarea).insertAdjacentElement('afterend',manager);
      const select = manager.querySelector('#lrGroupCssPresetSelect');
      const refresh = selected => {
        const items = readGroupPresets(); select.innerHTML = '<option value="">选择已保存的主题</option>';
        items.forEach((item,index)=>{const option=document.createElement('option');option.value=String(index);option.textContent=item.name;select.appendChild(option)});
        if (selected !== undefined && items[selected]) select.value=String(selected);
      };
      refresh();
      manager.querySelector('#lrGroupCssPresetSave').addEventListener('click',()=>{
        const name=manager.querySelector('#lrGroupCssPresetName').value.trim(), css=textarea.value||'';
        if(!name||!css.trim()){notify('请填写预设名称，并确保 CSS 内容不为空');return}
        const items=readGroupPresets(),index=items.findIndex(x=>x.name.toLowerCase()===name.toLowerCase());
        if(index>=0&&!confirm('同名预设已存在，是否覆盖？'))return;
        const item={name,css,updatedAt:Date.now()}; if(index>=0)items[index]=item;else items.push(item);
        writeGroupPresets(items);refresh(index>=0?index:items.length-1);notify('群聊 CSS 主题已保存 ♡');
      });
      manager.querySelector('#lrGroupCssPresetApply').addEventListener('click',()=>{
        const item=readGroupPresets()[Number(select.value)]; if(!item){notify('请先选择一个预设');return}
        textarea.value=item.css;dispatchTextarea(textarea);manager.querySelector('#lrGroupCssPresetName').value=item.name;notify('主题已载入，请点击页面底部「保存设置」');
      });
      manager.querySelector('#lrGroupCssPresetDelete').addEventListener('click',()=>{
        const items=readGroupPresets(),index=Number(select.value);if(!items[index]){notify('请先选择一个预设');return}
        if(!confirm('确定删除「'+items[index].name+'」吗？'))return;items.splice(index,1);writeGroupPresets(items);refresh();
      });
      manager.querySelector('#lrGroupCssPresetExport').addEventListener('click',()=>{
        const blob=new Blob([JSON.stringify(readGroupPresets(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='love-record-group-css-presets.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      });
      const file=manager.querySelector('#lrGroupCssPresetFile');
      manager.querySelector('#lrGroupCssPresetImport').addEventListener('click',()=>file.click());
      file.addEventListener('change',async()=>{
        const picked=file.files?.[0];if(!picked)return;
        try{const incoming=JSON.parse(await picked.text()),arr=Array.isArray(incoming)?incoming:[incoming],items=readGroupPresets();arr.forEach(item=>{if(!item||typeof item.name!=='string'||typeof item.css!=='string')return;const i=items.findIndex(x=>x.name.toLowerCase()===item.name.toLowerCase());const normalized={name:item.name.slice(0,40),css:item.css.slice(0,30000),updatedAt:Date.now()};if(i>=0)items[i]=normalized;else items.push(normalized)});writeGroupPresets(items);refresh();notify('群聊 CSS 主题导入完成 ♡')}catch(error){notify('导入失败：请选择 LOVE RECORD 导出的 JSON 文件')}finally{file.value=''}
      });
    }
    return true;
  }

  function installTopBackgroundFix() {
    if ($('lr-group-settings-wallpaper-fix')) return;
    const style=document.createElement('style');style.id='lr-group-settings-wallpaper-fix';
    style.textContent=`
      /* Settings is a solid work surface; never let the active chat wallpaper bleed into its top gap. */
      body.chat-conversation-open.lr-group-settings-open::before{background-color:var(--bg,#f3eff5)!important;background-image:none!important;}
      body.chat-conversation-open.lr-group-settings-open .app{background-color:var(--bg,#f3eff5)!important;background-image:none!important;}
      body.chat-conversation-open.lr-group-settings-open #systemAppbar{background:rgba(250,247,252,.99)!important;background-color:rgba(250,247,252,.99)!important;background-image:none!important;border-bottom:1px solid rgba(169,151,179,.14)!important;box-shadow:0 3px 12px rgba(70,50,80,.04)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}
      body.chat-conversation-open.lr-group-settings-open #chat.chat-page.is-group-settings,
      body.chat-conversation-open.lr-group-settings-open #chat.chat-page.is-group-settings::before,
      body.chat-conversation-open.lr-group-settings-open #lrGroupSettingsPage{background-color:var(--bg,#f3eff5)!important;background-image:none!important;}
      /* The settings view is an independent, bounded scroll surface. The outer #chat
         remains fixed to the viewport, while the settings page fills it absolutely. */
      body.chat-conversation-open.lr-group-settings-open #chat.chat-page.is-group-settings{
        position:fixed!important;top:52px!important;right:0!important;bottom:0!important;left:0!important;
        width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;
        display:block!important;overflow:hidden!important;isolation:isolate!important;
        box-sizing:border-box!important;padding:0!important;margin:0!important;
      }
      body.chat-conversation-open.lr-group-settings-open #chat.chat-page.is-group-settings::before{
        content:'';position:absolute;inset:0;z-index:0;pointer-events:none;background:var(--bg,#f3eff5)!important;
      }
      body.chat-conversation-open.lr-group-settings-open #lrGroupSettingsPage{
        position:absolute!important;inset:0!important;z-index:2!important;isolation:isolate!important;
        display:block!important;width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;
        overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior-y:contain!important;
        -webkit-overflow-scrolling:touch!important;touch-action:pan-y!important;box-sizing:border-box!important;
        padding:14px 14px calc(22px + env(safe-area-inset-bottom))!important;
        scrollbar-width:thin;pointer-events:auto!important;
      }
      body.chat-conversation-open.lr-group-settings-open #lrGroupSettingsPage::before{content:'';position:fixed;top:52px;right:0;bottom:0;left:0;z-index:-1;pointer-events:none;background:var(--bg,#f3eff5)!important;}
      body.chat-conversation-open.lr-group-settings-open #lrGroupSettingsPage>.lr-group-sheet{
        position:relative!important;z-index:1!important;display:block!important;width:min(100%,680px)!important;
        height:auto!important;min-height:100%!important;max-height:none!important;overflow:visible!important;
        margin:0 auto!important;box-sizing:border-box!important;
      }
    `;
    document.head.appendChild(style);
  }

  window.LRChatVisualEditorV1 = {
    applySingleConfig: config => applyVisualConfig('single', config),
    applyGroupConfig: config => applyVisualConfig('group', config)
  };

  function init() {
    ensureStyles(); makeModal(); installTopBackgroundFix();
    ensureSingleTools(); ensureGroupTools();
    const rootObserver = new MutationObserver(() => { ensureSingleTools(); ensureGroupTools(); });
    rootObserver.observe(document.body,{childList:true,subtree:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
