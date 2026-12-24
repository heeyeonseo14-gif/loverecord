/* LOVE RECORD · Chat settings accordions
   Collapses long single/group chat settings without recreating controls or changing storage IDs. */
(function () {
  'use strict';
  if (window.__lrChatSettingsAccordionV1) return;
  window.__lrChatSettingsAccordionV1 = true;

  const STYLE_ID = 'lr-chat-settings-accordion-style-v2';
  const byId = id => document.getElementById(id);

  function addStyles() {
    if (byId(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      /* The single-chat settings screen hid the app bar but kept its 52px top offset,
         exposing the wallpaper in the empty strip above the settings surface. */
      #chatSettingsScreen.chat-settings-screen {
        top:0!important;right:0!important;bottom:0!important;left:0!important;inset:0!important;
        z-index:130!important;box-sizing:border-box!important;
        background:var(--bg,#f3eff5)!important;background-image:none!important;
        padding-top:20px!important;
        padding-bottom:calc(26px + env(safe-area-inset-bottom))!important;
      }
      #chatSettingsScreen .lr-settings-accordion,
      #lrGroupSettingsPage .lr-settings-accordion {
        display:block;width:100%;min-width:0;box-sizing:border-box;
        margin:10px 0;border:1px solid rgba(171,153,181,.22);
        border-radius:19px;background:rgba(255,255,255,.78);
        box-shadow:0 5px 16px rgba(89,70,102,.035);overflow:hidden;
      }
      .lr-settings-accordion>summary {
        min-height:54px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;
        gap:12px;padding:14px 16px;color:var(--ink,#514758);font-size:15px;line-height:1.4;
        font-weight:500;letter-spacing:.035em;cursor:pointer;list-style:none;-webkit-tap-highlight-color:transparent;
      }
      .lr-settings-accordion>summary::-webkit-details-marker{display:none}
      .lr-settings-accordion>summary::after {
        content:'＋';display:grid;place-items:center;flex:none;width:25px;height:25px;
        border-radius:50%;background:rgba(185,155,199,.15);color:var(--lr-accent,#a88bb8);
        font-size:16px;line-height:1;transition:transform .18s ease,background .18s ease;
      }
      .lr-settings-accordion[open]>summary{border-bottom:1px solid rgba(171,153,181,.13)}
      .lr-settings-accordion[open]>summary::after{content:'－';background:rgba(185,155,199,.23)}
      .lr-settings-accordion-body{min-width:0;box-sizing:border-box;padding:13px 15px 15px}
      #chatSettingsScreen .lr-chat-settings-group .lr-settings-accordion-body>.card,
      #chatSettingsScreen .lr-chat-settings-group .lr-settings-accordion-body>.lr-setting-card,
      #chatSettingsScreen .lr-chat-settings-group .lr-settings-accordion-body>.lr-v9-card {
        display:block!important;width:100%;min-width:0;box-sizing:border-box;
        margin:0!important;padding:13px 0!important;border:0!important;border-bottom:1px solid rgba(171,153,181,.16)!important;
        border-radius:0!important;background:transparent!important;box-shadow:none!important;
      }
      #chatSettingsScreen .lr-chat-settings-group .lr-settings-accordion-body> :last-child {border-bottom:0!important}
      #chatSettingsScreen .lr-chat-settings-group .lr-settings-accordion-body h3 {
        display:block!important;margin:0 0 9px!important;font-size:14px!important;line-height:1.5;
        color:var(--ink,#514758);font-weight:600;letter-spacing:.025em;
      }
      #chatSettingsScreen .lr-chat-settings-profile-block{display:flex;flex-direction:column;align-items:center;gap:8px;padding:6px 0 14px;border-bottom:1px solid rgba(171,153,181,.16)}
      #chatSettingsScreen .lr-chat-settings-profile-block .chat-settings-avatar{margin:0 auto 4px}
      #chatSettingsScreen .lr-chat-settings-profile-block .chat-settings-avatar-actions{text-align:center}
      #chatSettingsScreen .lr-chat-settings-profile-block .chat-settings-avatar-actions .btn{min-width:132px}
      #chatSettingsScreen .lr-chat-settings-group .lr-setting-card label{display:block;margin:10px 0 6px;color:var(--muted,#94889c);font-size:12px}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch{display:flex!important;align-items:center;gap:8px;padding:8px 10px;border-radius:99px;background:rgba(185,154,199,.14);color:var(--muted,#8b7396);font-size:11px;white-space:normal;flex:none;cursor:pointer;width:max-content;max-width:100%;box-sizing:border-box}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch input{position:absolute;opacity:0;width:1px;height:1px}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch-track{width:43px;height:25px;border-radius:30px;background:#d8d0dc;position:relative;transition:.2s;flex:none}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch-track:after{content:'';position:absolute;width:19px;height:19px;left:3px;top:3px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0002;transition:.2s}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch input:checked+.lr-switch-track{background:var(--lr-accent,#b796c5)}
      #chatSettingsScreen .lr-chat-settings-group .lr-switch input:checked+.lr-switch-track:after{transform:translateX(18px)}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-interval-setting{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;margin-top:8px}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-interval-setting select,
      #chatSettingsScreen .lr-chat-settings-group input:not([type=checkbox]):not([type=file]):not([hidden]),
      #chatSettingsScreen .lr-chat-settings-group select,
      #chatSettingsScreen .lr-chat-settings-group textarea{display:block;width:100%;max-width:100%;min-width:0;min-height:44px;box-sizing:border-box;border:1px solid var(--line,rgba(120,100,130,.2));border-radius:13px;background:rgba(255,255,255,.86);padding:10px 12px;color:var(--ink,#514758);font:inherit}
      #chatSettingsScreen .lr-chat-settings-group textarea{min-height:120px;resize:vertical}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-card .lr-switch{margin-left:auto}
      #chatSettingsScreen .lr-chat-settings-group .lr-chat-voice-setting-toggle{display:flex!important;align-items:center;justify-content:space-between;gap:14px;margin:0!important}
      #chatSettingsScreen .lr-chat-settings-group .lr-avatar-row{display:flex;align-items:center;gap:13px;flex-wrap:wrap}
      #chatSettingsScreen .lr-chat-settings-group .lr-my-avatar{width:58px;height:58px;border-radius:19px;background:rgba(185,154,199,.16);display:grid;place-items:center;overflow:hidden;color:var(--lr-accent,#8c7597);font-size:20px;flex:none}
      #chatSettingsScreen .lr-chat-settings-group .lr-my-avatar img{width:100%;height:100%;object-fit:cover}
      #chatSettingsScreen .lr-chat-settings-group .lr-background-chat-card{display:flex!important;flex-wrap:wrap;align-items:flex-start;gap:12px!important}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-card{display:flex!important;align-items:center;gap:12px}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-heading{gap:8px}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-icon{display:none}
      #chatSettingsScreen .lr-chat-settings-group .lr-narration-heading p{font-size:12px}
      #chatSettingsScreen .lr-settings-accordion-body label,
      #lrGroupSettingsPage .lr-settings-accordion-body>label{display:block;margin:10px 0 6px;color:var(--muted,#94889c);font-size:12px}
      #chatSettingsScreen .lr-settings-accordion-body>.card label{margin-top:0}
      #chatSettingsScreen #lr-chat-settings-extra:empty,#chatSettingsScreen #lrChatV9Settings:empty{display:none!important}
      #lrGroupSettingsPage .lr-settings-accordion-body .lr-group-setting-card .lr-group-background-toggle{margin-top:0!important}
      #lrGroupSettingsPage .lr-settings-accordion-body>.lr-group-settings-section{margin:0!important;padding:0!important;border:0!important;background:transparent!important}
      #lrGroupSettingsPage .lr-settings-accordion-body>.lr-group-settings-section>strong,
      #lrGroupSettingsPage .lr-settings-accordion-body>.lr-group-settings-section .lr-group-section-head>strong{display:none!important}
      #lrGroupSettingsPage .lr-settings-accordion-body .lr-group-section-head{margin:0 0 10px}
      #lrGroupSettingsPage .lr-settings-accordion-body .lr-group-image-fields{margin-top:10px}
      #lrGroupSettingsPage .lr-settings-accordion-body .lr-group-modal-actions{margin-top:10px}
      #chatSettingsScreen .lr-settings-accordion[data-lr-accordion-key="chat-history"],
      #chatSettingsScreen .lr-settings-accordion[data-lr-accordion-key="contact-management"],
      #lrGroupSettingsPage .lr-settings-accordion[data-lr-accordion-key="group-history"] {border-color:rgba(180,148,163,.28)}
      #chatSettingsScreen .lr-settings-accordion[data-lr-accordion-key="contact-management"]>summary::after,
      #chatSettingsScreen .lr-settings-accordion[data-lr-accordion-key="chat-history"]>summary::after,
      #lrGroupSettingsPage .lr-settings-accordion[data-lr-accordion-key="group-history"]>summary::after{color:#a16e80;background:rgba(201,153,170,.13)}
      @media(max-width:420px){
        #chatSettingsScreen.chat-settings-screen{padding-left:15px!important;padding-right:15px!important}
        .lr-settings-accordion{border-radius:17px!important}
        .lr-settings-accordion>summary{min-height:51px;padding:12px 14px;font-size:14px}
        .lr-settings-accordion-body{padding:11px 13px 13px}
      }
      @media(prefers-reduced-motion:reduce){.lr-settings-accordion>summary::after{transition:none}}
    `;
    document.head.appendChild(style);
  }

  function makeAccordion(parent, nodes, title, key, className) {
    const list = (Array.isArray(nodes) ? nodes : [nodes]).filter(Boolean).filter(node => node.parentNode === parent);
    if (!list.length) return null;
    const existing = parent.querySelector(':scope > details[data-lr-accordion-key="' + key + '"]');
    if (existing) return existing;
    const ordered = list.sort((a, b) => {
      if (a === b) return 0;
      return Array.prototype.indexOf.call(parent.children, a) - Array.prototype.indexOf.call(parent.children, b);
    });
    const details = document.createElement('details');
    details.className = 'lr-settings-accordion' + (className ? ' ' + className : '');
    details.dataset.lrAccordionKey = key;
    const summary = document.createElement('summary');
    summary.textContent = title;
    const body = document.createElement('div');
    body.className = 'lr-settings-accordion-body';
    parent.insertBefore(details, ordered[0]);
    details.append(summary, body);
    ordered.forEach(node => body.appendChild(node));
    return details;
  }

  function cardTitle(card, fallback) {
    const heading = card.querySelector('h3');
    if (heading && heading.textContent.trim()) return heading.textContent.trim();
    const copyHeading = card.querySelector('.lr-background-chat-copy h3');
    return copyHeading?.textContent?.trim() || fallback;
  }

  function wrapCard(card, title, key) {
    if (!card || card.closest('details.lr-settings-accordion')) return card?.closest('details.lr-settings-accordion') || null;
    const parent = card.parentElement;
    if (!parent) return null;
    const label = title || cardTitle(card, '设置');
    const wrapper = makeAccordion(parent, card, label, key);
    if (!wrapper) return null;
    const heading = card.querySelector('h3');
    if (heading) heading.remove();
    card.classList.add('lr-settings-accordion-inner');
    return wrapper;
  }

  function directCard(parent, predicate) {
    return Array.from(parent?.children || []).find(node => node.classList?.contains('card') && predicate(node)) || null;
  }

  function sectionCard(parent, predicate, className) {
    return Array.from(parent?.children || []).find(node => node.matches?.('section.' + className) && predicate(node)) || null;
  }

  function headingText(node) {
    return node?.querySelector('h3')?.textContent?.trim() || '';
  }

  function sectionByHeading(parent, className, pattern) {
    return Array.from(parent?.children || []).find(node =>
      node.matches?.('section.' + className) && pattern.test(headingText(node))
    ) || null;
  }

  function createSingleGroup(screen, title, key, nodes) {
    const items = nodes.filter(Boolean);
    if (!items.length) return null;
    const details = document.createElement('details');
    details.className = 'lr-settings-accordion lr-chat-settings-group';
    details.dataset.lrAccordionKey = key;
    const summary = document.createElement('summary');
    summary.textContent = title;
    const body = document.createElement('div');
    body.className = 'lr-settings-accordion-body';
    details.append(summary, body);
    const save = byId('chatSaveSettings');
    screen.insertBefore(details, save || null);
    items.forEach(node => body.appendChild(node));
    return details;
  }

  function groupSingleChatSettings(screen) {
    if (!screen || screen.dataset.lrGroupedAccordionsV2 === '1') return;

    const avatar = screen.querySelector(':scope > .chat-settings-avatar');
    const avatarActions = avatar?.nextElementSibling;
    const remarkCard = directCard(screen, node => !!node.querySelector('#chatRemarkInput'));
    const voiceCard = directCard(screen, node => !!node.querySelector('#chatAllowVoiceMessages'));
    const backgroundCard = directCard(screen, node => !!node.querySelector('#chatChooseBackground, #chatClearBackground, .chat-bg-options'));
    const extra = byId('lr-chat-settings-extra');
    const v9 = byId('lrChatV9Settings');
    if (!avatar || !avatarActions?.querySelector('#chatChooseAvatar') || !remarkCard || !voiceCard || !backgroundCard || !extra || !v9) return;

    const myProfile = sectionCard(extra, node => !!node.querySelector('#lrMyAvatarPreview, #lrPersonaSelect'), 'lr-setting-card');
    const backgroundActivity = sectionCard(extra, node => node.id === 'lrChatBackgroundActivityCard', 'lr-setting-card');
    const autonomous = sectionCard(extra, node => node.id === 'lrChatForegroundAutonomousCard', 'lr-setting-card');
    const timeAwareness = sectionCard(extra, node => node.id === 'lrChatTimeAwarenessCard', 'lr-setting-card');
    const narration = sectionCard(extra, node => node.id === 'lrChatNarrationCard', 'lr-setting-card');
    const replyCount = sectionCard(extra, node => node.id === 'lrReplyCountCard', 'lr-setting-card');
    const aiReading = sectionByHeading(extra, 'lr-setting-card', /AI\s*阅读设置/);
    const history = sectionByHeading(extra, 'lr-setting-card', /聊天记录/);
    const contacts = sectionByHeading(extra, 'lr-setting-card', /联系人管理/);

    const autoMemory = sectionByHeading(v9, 'lr-v9-card', /自动总结长期记忆/);
    const longMemory = sectionByHeading(v9, 'lr-v9-card', /^长期记忆$/);
    const customCss = sectionByHeading(v9, 'lr-v9-card', /自定义聊天\s*CSS|聊天界面自定义\s*CSS/);

    // Wait until both lazy-loaded settings modules have finished rendering. This keeps
    // controls in their original DOM and storage IDs; only their visual containers move.
    const required = [myProfile, backgroundActivity, autonomous, timeAwareness, narration, replyCount,
      aiReading, history, contacts, autoMemory, longMemory, customCss];
    if (required.some(node => !node)) return;

    avatarActions.classList.add('chat-settings-avatar-actions');
    const profileBlock = document.createElement('section');
    profileBlock.className = 'lr-chat-settings-profile-block';
    profileBlock.append(avatar, avatarActions);

    const groups = [
      { title: '资料与外观', key: 'profile-appearance', nodes: [profileBlock, remarkCard, myProfile, backgroundCard] },
      { title: '互动与活动', key: 'interaction-activity', nodes: [voiceCard, backgroundActivity, autonomous, timeAwareness] },
      { title: '回复与阅读', key: 'reply-reading', nodes: [narration, replyCount, aiReading] },
      { title: '记忆管理', key: 'memory-management', nodes: [autoMemory, longMemory] },
      { title: '聊天自定义 CSS', key: 'custom-css', nodes: [customCss] },
      { title: '聊天记录', key: 'chat-history', nodes: [history] },
      { title: '联系人管理', key: 'contact-management', nodes: [contacts] }
    ];

    groups.forEach(group => createSingleGroup(screen, group.title, group.key, group.nodes));

    // Keep the feature containers as stable, hidden anchors for lazy-render checks;
    // the controls themselves now live in the seven panels and keep their original IDs.
    extra.hidden = true;
    v9.hidden = true;
    screen.dataset.lrGroupedAccordionsV2 = '1';
  }

  function processSingle(screen) {
    if (!screen) return;
    groupSingleChatSettings(screen);
  }

  function wrapGroupBasicFields(sheet) {
    if (sheet.dataset.lrBasicAccordion === '1') return;
    const name = byId('lrGroupEditName'), announcement = byId('lrGroupEditAnnouncement');
    if (!name || !announcement || name.parentElement !== sheet || announcement.parentElement !== sheet) return;
    const labelFor = id => Array.from(sheet.children).find(node => node.tagName === 'LABEL' && node.htmlFor === id);
    const items = [labelFor('lrGroupEditName'), name, labelFor('lrGroupEditAnnouncement'), announcement].filter(Boolean);
    makeAccordion(sheet, items, '群聊名称与公告', 'group-basic');
    sheet.dataset.lrBasicAccordion = '1';
  }

  function wrapGroupMiscFields(sheet) {
    if (sheet.dataset.lrMiscAccordion === '1') return;
    const reply = byId('lrGroupReplyLimit'), background = byId('lrGroupBackground');
    const labelFor = id => Array.from(sheet.children).find(node => node.tagName === 'LABEL' && node.htmlFor === id);
    const images = Array.from(sheet.children).find(node => node.classList?.contains('lr-group-image-fields'));
    const items = [labelFor('lrGroupReplyLimit'), reply, labelFor('lrGroupBackground'), background, images].filter(Boolean);
    if (items.length) {
      makeAccordion(sheet, items, '消息与群聊外观', 'group-message-appearance');
      sheet.dataset.lrMiscAccordion = '1';
    }
  }

  function processGroup() {
    const page = byId('lrGroupSettingsPage');
    const sheet = page?.querySelector(':scope > .lr-group-sheet');
    if (!sheet) return;
    wrapGroupBasicFields(sheet);
    wrapGroupMiscFields(sheet);
    Array.from(sheet.children).forEach((card, index) => {
      if (card.matches('section.lr-group-setting-card')) {
        const heading = cardTitle(card, '群聊设置');
        const key = card.id === 'lrGroupHistorySettings' ? 'group-history'
          : card.id === 'lrGroupCssSettings' ? 'group-custom-css'
          : card.id === 'lrGroupAutoMemorySettings' ? 'group-auto-memory'
          : card.id === 'lrGroupLongMemorySettings' ? 'group-long-memory'
          : card.classList.contains('lr-group-my-profile') ? 'group-my-profile'
          : 'group-setting-' + (card.id || index);
        wrapCard(card, heading, key);
      } else if (card.classList?.contains('lr-group-settings-section')) {
        const title = card.querySelector('#lrGroupManageMembers') ? '群成员管理'
          : (card.querySelector(':scope > strong')?.textContent?.trim() || '添加成员');
        const key = card.querySelector('#lrGroupManageMembers') ? 'group-member-management' : 'group-add-members';
        if (!card.closest('details.lr-settings-accordion')) makeAccordion(sheet, card, title, key);
        const heading = card.querySelector(':scope > strong');
        if (heading) heading.style.display = 'none';
      }
    });
    moveGroupHistoryToBottom(sheet);
  }

  function moveGroupHistoryToBottom(sheet) {
    const history = sheet.querySelector('details[data-lr-accordion-key="group-history"]');
    const actions = sheet.querySelector(':scope > .lr-group-modal-actions');
    if (history && actions && history.parentElement === sheet && history.nextElementSibling !== actions) sheet.insertBefore(history, actions);
  }

  function start() {
    addStyles();
    const single = byId('chatSettingsScreen');
    if (single) {
      processSingle(single);
      const observer = new MutationObserver(() => processSingle(single));
      observer.observe(single, {childList:true, subtree:true});
    }
    processGroup();
    const groupPage = byId('lrGroupSettingsPage');
    if (groupPage) {
      const observer = new MutationObserver(() => processGroup());
      observer.observe(groupPage, {childList:true, subtree:true});
    }
    // The app can create the single-chat and group settings screens lazily in a future revision.
    const rootObserver = new MutationObserver(() => {
      if (!byId('lrChatSettingsAccordionRoot') && byId('chatSettingsScreen')) processSingle(byId('chatSettingsScreen'));
      processGroup();
    });
    rootObserver.observe(document.body, {childList:true, subtree:true});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
