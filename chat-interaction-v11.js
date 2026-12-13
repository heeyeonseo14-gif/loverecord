/* LOVE RECORD V24 · Chat interaction v11
   Left-side attachment menu, image/location/transfer messages, timestamps,
   character schedule with foreground due checks, and private inner thoughts.
   Attachments are stored in a separate IndexedDB database, never localStorage.
*/
(function () {
  'use strict';
  if (window.__lrChatInteractionV11) return;
  window.__lrChatInteractionV11 = true;
  const $ = id => document.getElementById(id);
  const DB_NAME = 'love-record-chat-files-v1';
  const STORE = 'attachments';
  let dbPromise;
  let menuOpen = false;
  let scheduleBusy = false;
  let scheduleCheckBusy = false;
  let thoughtBusy = false;
  let actionMessageSink = null;
  let scheduleTargetId = '';
  let thoughtTargetId = '';
  let thoughtExtraContext = '';
  const objectUrls = new Map();

  const activeId = () => typeof activeChatContactId !== 'undefined' ? activeChatContactId : '';
  const threads = () => readChatThreads();
  const threadFor = id => Array.isArray(threads()[id]) ? threads()[id] : [];
  const metaFor = id => typeof chatMeta === 'function' ? chatMeta(id) : {};
  const persistMeta = async (id, value) => {
    if (typeof saveChatMetaSafely === 'function') return saveChatMetaSafely(id, value);
    writeChatMeta(id, value); return value;
  };
  const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const localNow = () => new Date();
  const timeText = value => {
    const d = new Date(Number(value));
    if (Number.isNaN(d.getTime())) return '';
    const now = localNow();
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('zh-CN', {hour:'2-digit',minute:'2-digit',hour12:false});
    return d.toLocaleDateString('zh-CN', {month:'2-digit',day:'2-digit'});
  };
  const dateTimeText = value => {
    const d = new Date(Number(value));
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('zh-CN', {hour12:false});
  };
  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, {keyPath:'id', autoIncrement:true}); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('图片储存初始化失败'));
    });
    return dbPromise;
  }
  async function saveAttachment(file, options = {}) {
    const database = await db();
    return new Promise((resolve, reject) => {
      let savedId = null;
      const tx = database.transaction(STORE, 'readwrite');
      const req = tx.objectStore(STORE).add({blob:file, name:options.name || file.name || 'image', type:file.type || 'image/*', createdAt:Date.now()});
      req.onsuccess = () => { savedId = req.result; };
      req.onerror = () => { try { tx.abort(); } catch (_) {} reject(req.error || new Error('图片保存失败')); };
      tx.oncomplete = () => savedId == null ? reject(new Error('图片保存未完成，请重试')) : resolve(savedId);
      tx.onerror = () => reject(tx.error || new Error('图片保存失败，浏览器可能没有可用储存空间'));
      tx.onabort = () => reject(tx.error || new Error('图片保存被中断，请检查浏览器储存空间'));
    });
  }
  async function loadAttachment(id) {
    const database = await db();
    return new Promise((resolve, reject) => {
      const req = database.transaction(STORE, 'readonly').objectStore(STORE).get(Number(id));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('图片读取失败'));
    });
  }
  async function attachmentDataUrl(id) {
    const record = await loadAttachment(id);
    if (!record || !record.blob) return '';
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('图片读取失败'));
      reader.readAsDataURL(record.blob);
    });
  }
  window.lrLoadChatAttachmentDataUrl = attachmentDataUrl;
  async function attachmentUrl(id) {
    if (objectUrls.has(id)) return objectUrls.get(id);
    const record = await loadAttachment(id);
    if (!record || !record.blob) return '';
    const url = URL.createObjectURL(record.blob);
    objectUrls.set(id, url);
    return url;
  }
  function pushMessage(message) {
    const id = activeId(); if (!id) return;
    const all = threads(); const list = Array.isArray(all[id]) ? all[id] : [];
    list.push(Object.assign({at:Date.now()}, message)); all[id] = list;
    writeChatThreads(all);
    if (typeof renderChat === 'function') renderChat();
  }
  function appendCallMessage(message) {
    const id=String(message?.contactId||activeId()||''); if(!id) throw new Error('没有指定通话联系人');
    const all=threads(),list=Array.isArray(all[id])?all[id]:[],callId=String(message?.callId||''),callMessageId=String(message?.callMessageId||'');
    if(callId&&callMessageId){const exists=list.find(m=>String(m.callId||'')===callId&&String(m.callMessageId||'')===callMessageId);if(exists)return exists;}
    list.push({role:message?.role==='user'?'user':'assistant',text:String(message?.text||''),at:Number(message?.at)||Date.now(),callId,callMode:String(message?.callMode||'voice'),callMessageId});
    all[id]=list;writeChatThreads(all);if(activeId()===id&&typeof renderChat==='function')renderChat();return list[list.length-1];
  }
  function appendCallSummary(message) {
    const id=String(message?.contactId||activeId()||''); if(!id) throw new Error('没有指定通话联系人');
    const all=threads(),list=Array.isArray(all[id])?all[id]:[],callId=String(message?.callId||'');
    const existing=callId?list.find(m=>String(m.callId||'')===callId&&m.kind==='call-summary'):null;
    const kept=callId?list.filter(m=>String(m.callId||'')!==callId||m.kind==='call-summary'):list.slice();
    if(existing){all[id]=kept;writeChatThreads(all);if(activeId()===id&&typeof renderChat==='function')renderChat();return existing;}
    kept.push({role:'assistant',kind:'call-summary',text:'已结束通话',at:Number(message?.at)||Date.now(),callId,callSummary:message?.callSummary||{}});
    all[id]=kept;writeChatThreads(all);if(activeId()===id&&typeof renderChat==='function')renderChat();return kept[kept.length-1];
  }
  function deliverActionMessage(message) {
    const sink = actionMessageSink;
    actionMessageSink = null;
    if (typeof sink === 'function') {
      try {
        const result = sink(Object.assign({at:Date.now()}, message));
        if (result && typeof result.then === 'function') result.catch(error => toast('发送失败：' + (error?.message || '群聊记录保存失败')));
      } catch (error) {
        toast('发送失败：' + (error?.message || '群聊记录保存失败'));
      }
      return;
    }
    pushMessage(message);
  }
  function setActionMessageSink(callback) { actionMessageSink = typeof callback === 'function' ? callback : null; }
  function addStyles() {
    if ($('lr-v10-style')) return;
    const style = document.createElement('style'); style.id = 'lr-v10-style';
    style.textContent = `
      #chatConversation .chat-compose{position:relative;display:flex;align-items:flex-end;gap:7px}
      #lrChatPlus{width:44px;height:44px;flex:0 0 44px;border:1px solid #e6dce9;border-radius:15px;background:#fff;color:#987ba5;font-size:27px;line-height:1;display:grid;place-items:center;padding:0}
      #chatConversation .chat-compose textarea{min-width:0;flex:1}
      #chatSend{flex:0 0 auto}
      #lrAskAI{flex:0 0 44px!important;width:44px!important;height:44px!important}
      .lr-chat-action-overlay{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-height:100dvh!important;overflow:visible!important;z-index:10080!important;display:flex!important;align-items:flex-end!important;justify-content:center!important;padding:0!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:rgba(49,37,58,.15)!important;backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);overscroll-behavior:contain}
      .lr-chat-action-overlay[hidden]{display:none!important}
      .lr-chat-action-backdrop{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;border:0!important;border-radius:0!important;background:transparent!important;padding:0!important}
      .lr-chat-action-sheet{position:relative!important;z-index:1!important;width:min(100%,640px)!important;max-height:min(72dvh,620px)!important;overflow-y:auto!important;overscroll-behavior:contain!important;padding:13px 16px calc(16px + env(safe-area-inset-bottom))!important;border:1px solid rgba(255,255,255,.92)!important;border-bottom:0!important;border-radius:27px 27px 0 0!important;background:rgba(255,252,255,.97)!important;box-shadow:0 -12px 42px rgba(69,48,82,.16)!important;backdrop-filter:blur(26px) saturate(145%)!important;-webkit-backdrop-filter:blur(26px) saturate(145%)!important;animation:lr-chat-sheet-enter .28s cubic-bezier(.2,.75,.25,1) both}
      .lr-chat-action-sheet:before{content:'';display:block;width:38px;height:4px;border-radius:99px;background:#d8cbdc;margin:0 auto 13px}
      .lr-chat-action-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 2px 12px}
      .lr-chat-action-title{font-size:14px;font-weight:600;letter-spacing:.12em;color:#6f5b79}
      .lr-chat-action-close{width:30px;height:30px;border:0!important;border-radius:50%!important;background:#f2edf4!important;color:#95839c!important;font-size:20px!important;line-height:1!important;padding:0!important;display:grid;place-items:center}
      .lr-chat-action-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:8px 7px!important}
      .lr-chat-action-overlay .lr-chat-action-item{box-sizing:border-box!important;width:auto!important;min-width:0!important;min-height:77px!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:7px!important;border:1px solid transparent!important;border-radius:17px!important;background:transparent!important;color:#67586e!important;padding:9px 4px!important;font:inherit!important;font-size:inherit!important;text-align:center!important;white-space:normal!important;}
      .lr-chat-action-overlay .lr-chat-action-item:active{background:#f3edf7!important;border-color:#eee4f1!important}
      .lr-chat-action-icon{width:42px;height:42px;display:grid;place-items:center;border:1px solid rgba(190,166,201,.32);border-radius:14px;background:linear-gradient(145deg,#fff,#f2eaf6);color:#987baa;font-size:22px;line-height:1;box-shadow:0 4px 12px rgba(102,76,116,.07)}
      .lr-chat-action-label{display:block;max-width:100%;font-size:11px!important;line-height:1.35!important;white-space:normal!important;overflow-wrap:anywhere!important;color:#6f6375!important}
      @keyframes lr-chat-sheet-enter{from{transform:translateY(32px);opacity:.65}to{transform:translateY(0);opacity:1}}
      @media(max-width:360px){.lr-chat-action-sheet{padding-left:10px!important;padding-right:10px!important}.lr-chat-action-grid{gap:6px 4px}.lr-chat-action-item{min-height:72px!important}.lr-chat-action-icon{width:38px;height:38px}}
      @media(prefers-reduced-motion:reduce){.lr-chat-action-sheet{animation:none!important}}
      .lr-message-time{position:absolute;top:0;left:43px;font-size:10px;color:#a49aa8;line-height:1.2;padding:0 2px;white-space:nowrap;z-index:1;pointer-events:none}
      .chat-message-row{position:relative;flex-wrap:nowrap;align-items:flex-end;gap:7px;padding-top:16px}
      .chat-message-row .chat-bubble{max-width:min(68%,430px)}
      .chat-message-row.user{justify-content:flex-end}
      .chat-message-row.ai{justify-content:flex-start}
      .chat-message-row.user .chat-message-avatar{order:3}
      .chat-message-row.user .lr-message-time{left:auto;right:43px;text-align:right}
      .chat-message-row.user .chat-bubble{order:1}
      .chat-message-row.ai .chat-message-avatar{order:1}
      .chat-message-row.ai .chat-bubble{order:2}
      .chat-message-row.ai .lr-message-time{left:43px;right:auto;text-align:left}
      /* Media messages are image-first: remove the decorative chat bubble frame. */
      #chatConversation .chat-message-row .chat-bubble.lrsc-image-message,
      #chatConversation .chat-message-row .chat-bubble.lrsc-sticker-message{
        box-sizing:border-box!important;padding:0!important;border:0!important;border-radius:0!important;
        background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important;overflow:visible!important;
      }
      .lr-chat-image{display:block;width:auto;max-width:min(58vw,220px);max-height:260px;border:0!important;border-radius:10px;box-shadow:none!important;object-fit:contain;background:transparent}
      .lr-sticker-image{display:block;width:auto;max-width:min(42vw,150px);max-height:150px;border:0!important;object-fit:contain;border-radius:8px;box-shadow:none!important;background:transparent}
      .chat-bubble.lrsc-sticker-bubble .lr-sticker-image{max-width:min(52vw,190px);max-height:205px}
      #lrStickerModal{position:fixed;inset:0;z-index:10050;background:rgba(40,30,46,.36);display:grid;place-items:center;padding:18px;backdrop-filter:blur(8px)}
      #lrStickerModal[hidden]{display:none!important}
      #lrStickerModal .lr-sticker-sheet{width:100%;max-width:440px;max-height:82vh;overflow:auto;padding:22px;border:1px solid rgba(255,255,255,.85);border-radius:28px;background:linear-gradient(145deg,rgba(255,255,255,.94),rgba(239,225,246,.9));box-shadow:0 22px 70px rgba(66,44,76,.2);color:#51445a}
      .lr-sticker-sync-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:14px 0 18px;padding:13px 14px;border:1px solid rgba(185,155,200,.4);border-radius:18px;background:rgba(255,255,255,.56)}.lr-sticker-sync-row strong{display:block;font-size:14px;font-weight:500}.lr-sticker-sync-row small{display:block;margin-top:5px;color:#998aa1;font-size:11px;line-height:1.5}.lr-sticker-sync-toggle{flex:0 0 auto;border:0;border-radius:99px;padding:9px 15px;background:#b99bc8;color:white;font:inherit;font-size:12px;min-width:78px;cursor:pointer;touch-action:manipulation;pointer-events:auto}.lr-sticker-sync-toggle:not(.is-on){background:#eee7f1;color:#8c7a94}
      .lr-sticker-head{display:flex;justify-content:space-between;align-items:center;gap:12px}.lr-sticker-title{font:24px Georgia,serif}.lr-sticker-upload{border:1px solid #e5d8eb;border-radius:14px;background:#fff;padding:10px 13px;color:#8c6d9b;font:inherit}
      .lr-sticker-cats{display:flex;gap:7px;overflow:auto;padding:14px 0}.lr-sticker-cats button{white-space:nowrap;border:1px solid #e6d9eb;border-radius:99px;background:rgba(255,255,255,.75);padding:8px 12px;color:#85728e;font:inherit;font-size:12px}.lr-sticker-cats button.active{background:#b99bc8;color:white;border-color:#b99bc8}
      .lr-sticker-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.lr-sticker-item{position:relative;min-height:100px;border:1px solid #eee4f1;border-radius:17px;background:rgba(255,255,255,.7);padding:9px;display:grid;place-items:center;gap:6px}.lr-sticker-item img{max-width:100%;height:76px;object-fit:contain}.lr-sticker-item small{font-size:10px;color:#8d7b96}.lr-sticker-item .lr-sticker-send{border:0;border-radius:99px;padding:5px 10px;background:#b99bc8;color:white;font:inherit;font-size:11px}.lr-sticker-empty{padding:28px 8px;text-align:center;color:#a294aa;font-size:13px;line-height:1.8}

      .lr-transfer-card{min-width:220px;max-width:260px;padding:19px 20px;border-radius:20px;background:linear-gradient(145deg,#c5a7d0,#9877a8);color:#fff;box-shadow:0 9px 22px rgba(126,93,143,.17)}
      .lr-transfer-card small{display:block;opacity:.72;font-size:9px;letter-spacing:2px;margin-bottom:10px}
      .lr-transfer-card strong{display:block;font:29px Georgia,serif;font-weight:400;margin-bottom:9px}
      .lr-transfer-card span{font-size:12px;opacity:.9}
      .lr-transfer-card{position:relative}
      .lr-transfer-card.lr-transfer-pending{cursor:pointer}
      .lr-transfer-card .lr-transfer-hint{display:block;margin-top:13px;padding-top:10px;border-top:1px solid rgba(255,255,255,.28);font-size:11px;opacity:.88}
      .lr-transfer-card .lr-transfer-state{display:inline-flex;margin-top:12px;padding:5px 10px;border-radius:99px;background:rgba(255,255,255,.2);font-size:11px}
      #lrTransferDecision{position:fixed;inset:0;z-index:10060;background:rgba(38,27,43,.42);display:grid;place-items:center;padding:22px;backdrop-filter:blur(7px)}
      #lrTransferDecision[hidden]{display:none!important}
      #lrTransferDecision .lr-decision-sheet{width:min(100%,380px);padding:25px 22px 20px;border:1px solid rgba(255,255,255,.8);border-radius:28px;background:linear-gradient(145deg,#fffaff,#f5edf8);box-shadow:0 24px 80px rgba(55,35,65,.24);text-align:center;color:#514258}
      #lrTransferDecision .lr-decision-mark{width:54px;height:54px;margin:0 auto 13px;border-radius:19px;display:grid;place-items:center;background:linear-gradient(145deg,#d9c0e2,#ad8cbb);color:white;font-size:25px}
      #lrTransferDecision h3{font-size:20px;font-weight:500;margin:0 0 7px}
      #lrTransferDecision .lr-decision-sub{font-size:12px;color:#9a8b9e;margin-bottom:18px}
      #lrTransferDecision .lr-decision-amount{font:34px Georgia,serif;color:#9c7aa9;margin:8px 0}
      #lrTransferDecision .lr-decision-note{font-size:13px;color:#827487;margin-bottom:22px}
      #lrTransferDecision .lr-decision-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      #lrTransferDecision button{border:0;border-radius:15px;padding:13px 10px;font:inherit;font-size:14px}
      #lrTransferDecision [data-decision="accept"]{background:linear-gradient(135deg,#b995c8,#9875a9);color:white}
      #lrTransferDecision [data-decision="refund"]{background:#eee7f0;color:#806b88}
      #lrTransferDecision .lr-decision-close{display:block;width:100%;margin-top:11px;background:transparent;color:#a295a8;font-size:12px}

      .lr-location-card{display:block;box-sizing:border-box;min-width:175px;max-width:min(280px,66vw);padding:13px 15px;border:1px solid rgba(185,155,200,.18);border-radius:16px;background:#f7f1fa;color:#6c5877;text-decoration:none;box-shadow:0 5px 16px rgba(110,83,128,.06)}
      .lr-location-card b,.lr-location-card span,.lr-location-card small{display:block}
      .lr-location-card b{font-size:12px;font-weight:600;letter-spacing:.03em}
      .lr-location-card span{margin-top:8px;font-size:13px;line-height:1.55;overflow-wrap:anywhere}
      .lr-location-card small{color:#9b8ba3;margin-top:6px;font-size:10px;line-height:1.5}
      .lr-location-card .lr-location-open{margin-top:9px;padding-top:7px;border-top:1px solid rgba(156,132,169,.18)}
      #lrThoughtModal{position:fixed;inset:0;z-index:10020;background:rgba(35,27,40,.35);display:grid;place-items:center;padding:22px}
      #lrThoughtModal[hidden]{display:none!important}
      #lrThoughtModal .lr-thought-sheet{width:100%;max-width:420px;background:#fff;border-radius:25px;padding:22px;box-shadow:0 18px 60px rgba(30,20,40,.2);color:#423748}
      #lrThoughtModal h3{font-weight:500;margin:0 0 12px;font-size:19px}
      #lrThoughtText{white-space:pre-wrap;line-height:1.85;color:#716778;min-height:65px}
      #lrThoughtModal button{margin-top:15px;width:100%}
      .lr-schedule-list{list-style:none;padding:0;margin:14px 0 0;display:grid;gap:10px}
      .lr-schedule-item{display:grid;grid-template-columns:58px 1fr;gap:12px;padding:13px 14px;border:1px solid #eee7f1;border-radius:17px;background:linear-gradient(135deg,#fff,#faf6fc)}
      .lr-schedule-time{font:19px Georgia,serif;color:#9676a4;padding-top:2px}
      .lr-schedule-title{font-size:14px;color:#44394a;font-weight:600}
      .lr-schedule-detail{font-size:12px;color:#8c8191;line-height:1.65;margin-top:4px}
      .lr-action-overlay{position:fixed;inset:0;z-index:10030;background:rgba(42,33,47,.38);display:grid;place-items:center;padding:18px;backdrop-filter:blur(5px)}
      .lr-action-overlay[hidden]{display:none!important}
      .lr-action-sheet{width:100%;max-width:430px;max-height:84vh;overflow:auto;background:#fff;border:1px solid rgba(255,255,255,.8);border-radius:28px;padding:23px 21px 20px;box-shadow:0 22px 70px rgba(43,31,52,.2);color:#403747}
      .lr-action-kicker{font-size:9px;letter-spacing:4px;color:#a493ad}
      .lr-action-title{font:25px Georgia,serif;margin:8px 0 7px;color:#3e3543}
      .lr-action-desc{font-size:12px;line-height:1.7;color:#968b9a;margin-bottom:15px}
      .lr-action-sheet label{display:block;font-size:12px;color:#8d8092;margin:13px 0 6px}
      .lr-action-sheet input,.lr-action-sheet textarea{width:100%;border:1px solid #e9e1ec;border-radius:15px;padding:13px 14px;background:#fcfafd;color:#403747;font:inherit;font-size:14px;outline:none}
      .lr-action-sheet textarea{min-height:78px;resize:vertical}
      .lr-action-buttons{display:flex;gap:9px;margin-top:18px}
      .lr-action-buttons button{flex:1;min-height:45px;border-radius:999px;border:1px solid #e7dfe9;background:#fff;color:#6e6174;font:inherit}
      .lr-action-buttons .primary{background:linear-gradient(135deg,#c5a9d0,#a989b8);border-color:transparent;color:#fff}
      .lr-transfer-preview{background:linear-gradient(145deg,#c5a7d0,#9877a8);border-radius:22px;padding:20px;color:#fff;margin:14px 0 5px}
      .lr-transfer-preview small{display:block;opacity:.8;letter-spacing:2px;font-size:9px}
      .lr-transfer-preview strong{display:block;font:32px Georgia,serif;margin:10px 0 4px}
      .lr-transfer-preview span{font-size:12px;opacity:.9}
      .lr-location-pin{width:42px;height:42px;border-radius:15px;background:#f0e7f4;color:#9a7ca8;display:grid;place-items:center;font-size:21px;float:right}
      .lr-thought-loading{display:flex;align-items:center;gap:9px;color:#9a8ba0;font-size:13px;padding:18px 0}
      .lr-thought-loading:before{content:'';width:7px;height:7px;border-radius:50%;background:#b99ac7;box-shadow:12px 0 #d7c4df,24px 0 #eadfee;margin-right:22px;animation:lrPulse 1s infinite alternate}
      @keyframes lrPulse{to{opacity:.35}}
      .lr-thought-error{color:#986879;background:#fbf2f5;border-radius:14px;padding:12px;font-size:12px;line-height:1.65}
      #lrThoughtModal .lr-thought-sheet{padding:25px 23px;border-radius:28px}
      #lrThoughtText{min-height:75px;font-size:14px}
      .lr-call-info-sheet{text-align:center}.lr-call-info-icon{width:58px;height:58px;margin:0 auto 13px;display:grid;place-items:center;border-radius:20px;background:linear-gradient(145deg,#eee4f3,#d9c6e2);color:#8e70a1;font-size:26px}.lr-call-info-note{margin:0 0 15px;padding:11px 12px;border-radius:13px;background:#f7f3f9;color:#998ba0;font-size:11px;line-height:1.7;text-align:left}
      .lr-call-info-sheet{text-align:center}.lr-call-info-icon{width:58px;height:58px;margin:0 auto 13px;display:grid;place-items:center;border-radius:20px;background:linear-gradient(145deg,#eee4f3,#d9c6e2);color:#8e70a1;font-size:26px}.lr-call-info-note{margin:0 0 15px;padding:11px 12px;border-radius:13px;background:#f7f3f9;color:#998ba0;font-size:11px;line-height:1.7;text-align:left}
      @media(max-width:420px){#lrChatPlus{width:42px;height:42px;flex-basis:42px}#lrAskAI{width:42px!important;height:42px!important;flex-basis:42px!important}.lr-action-sheet{padding:21px 18px}}
    `;
    document.head.appendChild(style);
  }
  function ensureMenu() {
    const compose = document.querySelector('#chatConversation .chat-compose');
    if (!compose) return;
    compose.querySelectorAll('.chat-compose-plus,.chat-plus-menu').forEach(node=>node.remove());
    let plus=$('lrChatPlus');
    if(!plus){
      plus=document.createElement('button');plus.type='button';plus.id='lrChatPlus';plus.textContent='＋';
      plus.setAttribute('aria-label','更多聊天功能');plus.setAttribute('aria-controls','lrChatPlusMenu');plus.setAttribute('aria-expanded','false');
    }
    plus.setAttribute('aria-controls','lrChatPlusMenu');
    let menu=$('lrChatPlusMenu');
    if(!menu){
      menu=document.createElement('div');menu.id='lrChatPlusMenu';menu.className='lr-chat-action-overlay';menu.hidden=true;
      const actions=[
        ['image','▧','发送图片'],['sticker','♡','发送表情包'],['transfer','↗','转账'],['location','⌖','发送位置'],
        ['voice-call','♬','语音通话'],['video-call','▣','视频通话'],['call-permission','♧','主动来电权限'],
        ['call-history','◷','通话记录'],['schedule','◷','角色行程'],['thought','♡','角色心声'],
        ['shiyi','✧','拾忆'],['journal','▤','日记'],['market','▣','生活集市']
      ];
      menu.innerHTML='<button type="button" class="lr-chat-action-backdrop" data-menu-close aria-label="关闭更多功能"></button>'+
        '<section class="lr-chat-action-sheet" role="dialog" aria-modal="true" aria-label="更多聊天功能">'+
        '<div class="lr-chat-action-head"><strong class="lr-chat-action-title">更多功能</strong><button type="button" class="lr-chat-action-close" data-menu-close aria-label="关闭">×</button></div>'+
        '<div class="lr-chat-action-grid">'+actions.map(([action,icon,label])=>`<button type="button" class="lr-chat-action-item" data-lr-action="${action}"><span class="lr-chat-action-icon" aria-hidden="true">${icon}</span><span class="lr-chat-action-label">${label}</span></button>`).join('')+
        '</div></section>';
    }
    if(plus.parentElement!==compose){
      const input=$('chatInput');
      compose.insertBefore(plus,input);
    }
    // Portal the sheet to body so it is never clipped by the chat scroll container.
    if(menu.parentElement!==document.body)document.body.appendChild(menu);
    const dedupeComposeControls=()=>{
      compose.querySelectorAll('.chat-compose-plus,.chat-plus-menu').forEach(node=>node.remove());
      compose.querySelectorAll('button').forEach(btn=>{
        if(btn===plus)return;
        const label=(btn.getAttribute('aria-label')||'').toLowerCase();
        if(/^[＋+×]$/.test((btn.textContent||'').trim())||label.includes('更多聊天功能'))btn.remove();
      });
    };
    dedupeComposeControls();
    if(!compose.__lrPlusObserver&&window.MutationObserver){
      compose.__lrPlusObserver=new MutationObserver(()=>{
        dedupeComposeControls();
        if(plus.parentElement!==compose){const input=$('chatInput');if(input)compose.insertBefore(plus,input)}
      });
      compose.__lrPlusObserver.observe(compose,{childList:true,subtree:true});
    }
    const closeMenu=()=>{
      menu.hidden=true;menuOpen=false;plus.textContent='＋';plus.setAttribute('aria-expanded','false');
    };
    plus.onclick=event=>{
      event.preventDefault();event.stopPropagation();
      menuOpen=!menuOpen;menu.hidden=!menuOpen;
      plus.textContent=menuOpen?'×':'＋';plus.setAttribute('aria-expanded',menuOpen?'true':'false');
      if(menuOpen){document.dispatchEvent(new CustomEvent('lr-chat-action-sheet-open',{detail:{scope:'single'}}))}
    };
    menu.onclick=event=>{
      if(event.target.closest('[data-menu-close]')){closeMenu();return}
      const button=event.target.closest('[data-lr-action]');if(!button)return;
      const action=button.dataset.lrAction;closeMenu();
      if(action==='image') $('lrChatImageInput').click();
      if(action==='sticker'){ if(window.LRStickerCenter?.open) window.LRStickerCenter.open(); else openStickerPicker(); }
      if(action==='transfer') sendTransfer();
      if(action==='location') sendLocation();
      if(action==='schedule') openSchedule();
      if(action==='thought') showInnerThought();
      if(action==='voice-call'||action==='video-call'){const person=contactById(activeId());openCallInfo(action==='video-call'?'video':'voice','single',person?.name||'当前联系人');}
      if(action==='shiyi'){if(typeof window.LROpenExternalApp==='function')window.LROpenExternalApp('./shiyi.html');else location.href='./shiyi.html';}
      if(action==='journal'){
        if(typeof window.openModule==='function') window.openModule('journal');
        else document.querySelector('[data-launch-module="journal"]')?.click();
      }
      if(action==='foodie'||action==='market'){
        const cid=activeId();
        const person=(window.state&&Array.isArray(window.state.people)?window.state.people:[]).find(p=>String(p.id)===String(cid));
        try{if(cid){sessionStorage.setItem('lr-life-active-contact',String(cid));sessionStorage.removeItem('lr-life-active-group')}}catch(e){console.warn('[LOVE RECORD] session context unavailable',e)}
        try{if(cid)localStorage.setItem('lr-life-chat-context-v1',JSON.stringify({contactId:String(cid),contactName:person?.name||'',groupId:'',groupName:'',chatContextType:'single',kind:'food',at:Date.now()}))}catch(e){console.warn('[LOVE RECORD] local context unavailable',e)}
        if(window.LoveRecordLifeApps&&typeof window.LoveRecordLifeApps.open==='function'){
          try{Promise.resolve(window.LoveRecordLifeApps.open('food')).catch(error=>{console.error('[LOVE RECORD] app open failed',error);toast('应用打开失败：'+(error?.message||'请检查应用数据'))})}
          catch(error){console.error('[LOVE RECORD] app open failed',error);toast('应用打开失败：'+(error?.message||'请稍后重试'))}
        }else toast('生活应用模块尚未加载，请刷新页面后再试');
      }
    };
    if(!document.__lrChatActionEscapeBound){
      document.__lrChatActionEscapeBound=true;
      document.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&menuOpen)closeMenu();
      });
    }
    const picker=$('lrChatImageInput')||document.createElement('input');
    if(!picker.id){picker.type='file';picker.accept='image/*';picker.hidden=true;picker.id='lrChatImageInput';compose.appendChild(picker)}
    picker.onchange=async()=>{
      const file=picker.files&&picker.files[0];if(!file)return;
      if(!file.type.startsWith('image/')){toast('请选择图片文件');picker.value='';return}
      try{const attachmentId=await saveAttachment(file);pushMessage({role:'user',kind:'image',attachmentId,text:'[图片]'})}
      catch(error){toast('图片发送失败：'+(error.message||'储存失败'))}
      picker.value='';
    };
    ensureActionModals();
  }
  const STICKER_META_KEY='love-record-stickers-v1';
  const STICKER_SYNC_KEY='love-record-ai-sticker-sync-v1';
  function stickerSyncEnabled(){try{const v=localStorage.getItem(STICKER_SYNC_KEY);return v===null||v==='1'}catch(_){return true}}
  function setStickerSyncEnabled(on){try{localStorage.setItem(STICKER_SYNC_KEY,on?'1':'0')}catch(e){console.warn('[LOVE RECORD] sticker sync preference save failed',e)} updateStickerSyncControl(); window.dispatchEvent(new CustomEvent('lr-sticker-sync-changed',{detail:{enabled:!!on}}));}
  function updateStickerSyncControl(){const b=$('lrStickerSyncToggle'),hint=$('lrStickerSyncHint');if(!b)return;const on=stickerSyncEnabled();b.textContent=on?'已开启':'已关闭';b.setAttribute('aria-pressed',on?'true':'false');b.classList.toggle('is-on',on);if(hint)hint.textContent=on?'开启后，AI 可根据聊天语境自动发送收藏图片':'已关闭自动同步；你仍可在收藏库手动发送图片';}
  const STICKER_META_ID='__love_record_sticker_meta__';
  const STICKER_CATEGORIES=['开心','伤心','生气','平静','可爱','撒娇','害羞','亲亲','疑惑','无奈','晚安','自定义'];
  let stickerCategory='全部';
  let stickerCache=[];
  function validStickerItems(x){return Array.isArray(x)?x.filter(v=>v&&v.id&&v.category):[]}
  function readStickers(){try{const x=JSON.parse(localStorage.getItem(STICKER_META_KEY)||'[]');if(Array.isArray(x)&&(x.length||!stickerCache.length))stickerCache=validStickerItems(x)}catch(_){}return stickerCache}
  async function loadStickerMeta(){
    // IndexedDB is the durable fallback when localStorage is full or unavailable.
    try{
      const database=await db();
      const record=await new Promise((resolve,reject)=>{const req=database.transaction(STORE,'readonly').objectStore(STORE).get(STICKER_META_ID);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)});
      if(record&&Array.isArray(record.items)){stickerCache=validStickerItems(record.items);return stickerCache}
    }catch(err){console.warn('[LOVE RECORD] sticker metadata read failed',err)}
    const localItems=readStickers();
    if(localItems.length){try{await saveStickerMeta(localItems)}catch(err){console.warn('[LOVE RECORD] sticker metadata backup failed',err)}}
    return localItems;
  }
  async function saveStickerMeta(items){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(STORE,'readwrite');
      tx.objectStore(STORE).put({id:STICKER_META_ID,kind:'sticker-meta',items,updatedAt:Date.now()});
      tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error||new Error('浏览器 IndexedDB 保存失败'));tx.onabort=()=>reject(tx.error||new Error('浏览器 IndexedDB 保存中断'));
    });
  }
  async function writeStickers(items){
    stickerCache=validStickerItems(items);
    let localSaved=false,dbSaved=false,localError=null,dbError=null;
    try{localStorage.setItem(STICKER_META_KEY,JSON.stringify(stickerCache));localSaved=true}catch(error){localError=error}
    // Keep both copies current because loadStickerMeta prefers the IndexedDB record on next launch.
    try{await saveStickerMeta(stickerCache);dbSaved=true}catch(error){dbError=error}
    if(localSaved||dbSaved)return true;
    console.error('[LOVE RECORD] sticker metadata save failed',localError,dbError);return false;
  }
  // Expose the same saved collection to the chat AI, including IndexedDB fallback metadata.
  window.lrGetStickerItems=async()=>{const items=await loadStickerMeta();return items.map(x=>({...x}));};
  window.lrGetStickerPrompt=()=>{const items=stickerCache.length?stickerCache:readStickers();return items.map(x=>`${x.id}（分类：${x.category}${x.name?'；名称：'+x.name:''}）`).join('；');};
  loadStickerMeta().then(()=>{window.dispatchEvent(new CustomEvent('lr-stickers-ready'));}).catch(err=>console.warn('[LOVE RECORD] sticker metadata init failed',err));
  function ensureStickerModal(){
    if($('lrStickerModal'))return;
    const modal=document.createElement('div');modal.id='lrStickerModal';modal.hidden=true;
    modal.innerHTML='<section class="lr-sticker-sheet"><div class="lr-sticker-head"><div><div class="lr-action-kicker">LOVE RECORD · STICKERS</div><div class="lr-sticker-title">表情包收藏</div></div><button type="button" id="lrStickerClose" class="lr-sticker-upload">完成</button></div><div class="lr-sticker-sync-row"><div><strong>AI 同步使用表情包图片</strong><small id="lrStickerSyncHint">开启后，AI 可根据聊天语境自动发送收藏图片</small></div><button type="button" id="lrStickerSyncToggle" class="lr-sticker-sync-toggle" aria-pressed="true">已开启</button></div><p class="lr-action-desc">上传并分类；AI 会根据角色心情和聊天语境自主选择合适的表情包。</p><div class="lr-sticker-head"><span style="font-size:12px;color:#9b8ba3">我的表情包</span><button type="button" id="lrStickerUpload" class="lr-sticker-upload">＋ 上传图片</button></div><div class="lr-sticker-cats" id="lrStickerCats"></div><div class="lr-sticker-grid" id="lrStickerGrid"></div><input id="lrStickerFiles" type="file" accept="image/*" multiple hidden></section>';
    document.body.appendChild(modal);
    $('lrStickerClose').onclick=()=>{modal.hidden=true;setActionMessageSink(null)};modal.addEventListener('click',e=>{if(e.target===modal){modal.hidden=true;setActionMessageSink(null)}});
    const syncButton=$('lrStickerSyncToggle');syncButton.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setStickerSyncEnabled(!stickerSyncEnabled())});updateStickerSyncControl();
    $('lrStickerUpload').onclick=()=>$('lrStickerFiles').click();
    $('lrStickerFiles').addEventListener('change',async e=>{
      const files=[...(e.target.files||[])];if(!files.length)return;
      let category=prompt('这些表情包属于哪个分类？\n'+STICKER_CATEGORIES.join(' / '),STICKER_CATEGORIES[0]);
      if(!category){e.target.value='';return}category=STICKER_CATEGORIES.includes(category.trim())?category.trim():'自定义';
      const items=readStickers();
      let savedCount=0; let lastError=null;
      for(const file of files){
        if(!file.type.startsWith('image/')) continue;
        try{
          const attachmentId=await saveAttachment(file);
          const saved=await loadAttachment(attachmentId);
          if(!saved || !saved.blob) throw new Error('图片写入后无法读取');
          items.push({id:String(attachmentId),attachmentId,category,name:file.name.replace(/\.[^.]+$/,'').slice(0,50),createdAt:Date.now()});
          savedCount++;
        }catch(err){lastError=err;console.error('[LOVE RECORD] sticker upload failed',err);}
      }
      if(savedCount>0){
        if(await writeStickers(items)){
          stickerCategory=category;
          await renderStickerPicker();
          toast('已保存 '+savedCount+' 张表情包 ♡');
        }else{
          toast('图片已上传，但收藏清单保存失败。请检查浏览器储存空间后重试。');
        }
      }else{
        toast('表情包没有保存成功：'+(lastError?.message||'请确认选择的是图片，并允许网站使用储存空间'));
      }
      e.target.value='';
    });
  }
  async function renderStickerPicker(){
    const cats=$('lrStickerCats'),grid=$('lrStickerGrid');if(!cats||!grid)return;const items=await loadStickerMeta();
    const choices=['全部',...new Set([...STICKER_CATEGORIES,...items.map(x=>x.category)])];
    cats.innerHTML=choices.map(c=>'<button type="button" data-sticker-cat="'+escapeHtml(c)+'" class="'+(c===stickerCategory?'active':'')+'">'+escapeHtml(c)+'</button>').join('');
    cats.querySelectorAll('button').forEach(b=>b.onclick=()=>{stickerCategory=b.dataset.stickerCat;renderStickerPicker()});
    const shown=items.filter(x=>stickerCategory==='全部'||x.category===stickerCategory);
    if(!shown.length){grid.innerHTML='<div class="lr-sticker-empty" style="grid-column:1/-1">这里还没有表情包。<br>点「上传图片」添加，再选择分类 ♡</div>';return}
    grid.innerHTML='';
    for(const item of shown){const card=document.createElement('div');card.className='lr-sticker-item';const img=document.createElement('img');img.alt=item.name||item.category;img.src=await attachmentUrl(item.attachmentId);const label=document.createElement('small');label.textContent=item.category+(item.name?' · '+item.name:'');const send=document.createElement('button');send.className='lr-sticker-send';send.type='button';send.textContent='发送';send.onclick=()=>{deliverActionMessage({role:'user',kind:'sticker',attachmentId:item.attachmentId,stickerId:item.id,stickerCategory:item.category,text:'[表情包：'+item.category+']'});$('lrStickerModal').hidden=true};const del=document.createElement('button');del.type='button';del.textContent='×';del.title='移除此表情包';del.style.cssText='position:absolute;right:5px;top:4px;border:0;background:#fff9;border-radius:50%;color:#947ba0;width:22px;height:22px';del.onclick=async()=>{if(!confirm('从表情包收藏中移除这张图片？'))return;const ok=await writeStickers(readStickers().filter(x=>x.id!==item.id));if(!ok){toast('移除失败：浏览器储存空间不可用');return}await renderStickerPicker()};card.append(img,label,send,del);grid.appendChild(card)}
  }
  function openStickerPicker(onSend){setActionMessageSink(onSend);ensureStickerModal();updateStickerSyncControl();stickerCategory='全部';renderStickerPicker();$('lrStickerModal').hidden=false}

  function ensureActionModals(){
    if(!$('lrThoughtModal')){
      const modal=document.createElement('div');modal.id='lrThoughtModal';modal.className='lr-action-overlay';modal.hidden=true;
      modal.innerHTML='<section class="lr-action-sheet"><div class="lr-action-kicker">INNER THOUGHTS</div><div class="lr-action-title">角色心声</div><div class="lr-action-desc">只属于此刻的他，正在想些什么。</div><div id="lrThoughtText" class="lr-thought-loading">正在连接角色的思绪…</div><div class="lr-action-buttons"><button type="button" id="lrThoughtRetry" class="primary" hidden>再试一次</button><button type="button" id="lrThoughtClose">关闭</button></div></section>';
      document.body.appendChild(modal);$('lrThoughtClose').addEventListener('click',()=>modal.hidden=true);$('lrThoughtRetry').addEventListener('click',showInnerThought);modal.addEventListener('click',e=>{if(e.target===modal)modal.hidden=true;});
    }
    if(!$('lrScheduleModal')){
      const modal=document.createElement('div');modal.id='lrScheduleModal';modal.className='lr-action-overlay';modal.hidden=true;
      modal.innerHTML='<section class="lr-action-sheet"><div class="lr-action-kicker">CHARACTER SCHEDULE</div><div class="lr-action-title">角色今日行程</div><div class="lr-action-desc">行程会保存在这位联系人的聊天设置中。再次打开时会显示上次保存的版本。</div><div id="lrScheduleEmpty" class="lr-action-desc" hidden>还没有生成过行程，点击下方按钮生成第一份。</div><ul id="lrScheduleList" class="lr-schedule-list"></ul><div class="lr-action-buttons"><button type="button" id="lrScheduleClose">关闭</button><button type="button" id="lrScheduleGenerate" class="primary">重新生成</button></div></section>';
      document.body.appendChild(modal);$('lrScheduleClose').addEventListener('click',()=>modal.hidden=true);$('lrScheduleGenerate').addEventListener('click',createSchedule);modal.addEventListener('click',e=>{if(e.target===modal)modal.hidden=true;});
    }
    if(!$('lrTransferModal')){
      const modal=document.createElement('div');modal.id='lrTransferModal';modal.className='lr-action-overlay';modal.hidden=true;
      modal.innerHTML='<section class="lr-action-sheet"><div class="lr-action-kicker">A LITTLE GIFT</div><div class="lr-action-title">转账</div><div class="lr-action-desc">制作一张聊天里的转账纪念卡，不会发生真实付款。</div><div class="lr-transfer-preview"><small>LOVE RECORD · TRANSFER</small><strong id="lrTransferPreviewAmount">￥0.00</strong><span id="lrTransferPreviewNote">给你的小心意</span></div><label for="lrTransferAmount">金额（￥）</label><input id="lrTransferAmount" inputmode="decimal" type="number" min="0.01" step="0.01" placeholder="例如 100.00"><label for="lrTransferNote">备注</label><input id="lrTransferNote" maxlength="60" placeholder="写一句小心意"><div class="lr-action-buttons"><button type="button" id="lrTransferCancel">取消</button><button type="button" id="lrTransferSend" class="primary">发送转账卡</button></div></section>';
      document.body.appendChild(modal);$('lrTransferCancel').addEventListener('click',()=>{modal.hidden=true;setActionMessageSink(null)});$('lrTransferAmount').addEventListener('input',updateTransferPreview);$('lrTransferNote').addEventListener('input',updateTransferPreview);$('lrTransferSend').addEventListener('click',()=>{const value=Number($('lrTransferAmount').value);if(!Number.isFinite(value)||value<=0){toast('请输入有效金额');return;}const note=$('lrTransferNote').value.trim()||'给你的小心意';deliverActionMessage({role:'user',kind:'transfer',amount:value.toFixed(2),note,currency:'￥',text:'转账 ￥'+value.toFixed(2)});modal.hidden=true;});modal.addEventListener('click',e=>{if(e.target===modal){modal.hidden=true;setActionMessageSink(null)}});
    }
    if(!$('lrLocationModal')){
      const modal=document.createElement('div');modal.id='lrLocationModal';modal.className='lr-action-overlay';modal.hidden=true;
      modal.innerHTML='<section class="lr-action-sheet"><div class="lr-action-kicker">SHARE A PLACE</div><div class="lr-action-title">发送位置</div><div class="lr-action-desc">手动填写你想分享的地点。不会读取 GPS，也不会获取当前设备位置。</div><label for="lrLocationInput">地点名称 / 地址</label><input id="lrLocationInput" maxlength="160" placeholder="例如：KLCC、吉隆坡国际机场"><label for="lrLocationNote">补充说明（选填）</label><textarea id="lrLocationNote" maxlength="120" placeholder="例如：我们在正门碰面"></textarea><div class="lr-action-buttons"><button type="button" id="lrLocationCancel">取消</button><button type="button" id="lrLocationSend" class="primary">发送地点</button></div></section>';
      document.body.appendChild(modal);$('lrLocationCancel').addEventListener('click',()=>{modal.hidden=true;setActionMessageSink(null)});$('lrLocationSend').addEventListener('click',()=>{const place=$('lrLocationInput').value.trim(),note=$('lrLocationNote').value.trim();if(!place){toast('请先填写地点');$('lrLocationInput').focus();return;}deliverActionMessage({role:'user',kind:'location',place,note,text:'位置：'+place+(note?'（'+note+'）':'')});modal.hidden=true;});modal.addEventListener('click',e=>{if(e.target===modal){modal.hidden=true;setActionMessageSink(null)}});
    }
  }


  let pendingTransferMessage = null;
  function ensureTransferDecision() {
    if ($('lrTransferDecision')) return;
    const modal=document.createElement('div');
    modal.id='lrTransferDecision';modal.hidden=true;
    modal.innerHTML='<section class="lr-decision-sheet"><div class="lr-decision-mark">♡</div><h3>收到一份小心意</h3><div class="lr-decision-sub">LOVE RECORD · A LITTLE GIFT</div><div class="lr-decision-amount" id="lrDecisionAmount">￥0.00</div><div class="lr-decision-note" id="lrDecisionNote">给你的小心意</div><div class="lr-decision-actions"><button type="button" data-decision="accept">✓　接收</button><button type="button" data-decision="refund">↩　退还</button></div><button type="button" class="lr-decision-close">暂时不处理</button></section>';
    document.body.appendChild(modal);
    modal.addEventListener('click',e=>{
      if(e.target===modal||e.target.closest('.lr-decision-close')){modal.hidden=true;pendingTransferMessage=null;return;}
      const action=e.target.closest('[data-decision]')?.dataset.decision;
      if(!action||!pendingTransferMessage)return;
      const msg=pendingTransferMessage;
      if(msg.transferStatus==='accepted'||msg.transferStatus==='refunded'){modal.hidden=true;return;}
      msg.transferStatus=action==='accept'?'accepted':'refunded';
      msg.transferResolvedAt=Date.now();
      const all=threads();writeChatThreads(all);
      modal.hidden=true;pendingTransferMessage=null;
      if(typeof window.renderChat==='function')window.renderChat();
      else decorateMessages();
    });
  }
  function openTransferDecision(msg) {
    if(!msg||msg.kind!=='transfer'||!['assistant','ai'].includes(msg.role)||msg.transferStatus==='accepted'||msg.transferStatus==='refunded')return;
    ensureTransferDecision();pendingTransferMessage=msg;
    $('lrDecisionAmount').textContent='￥'+(msg.amount||'0.00');
    $('lrDecisionNote').textContent=msg.note||'给你的小心意';
    $('lrTransferDecision').hidden=false;
  }

  function decorateMessages() {
    const id=activeId(), host=$('chatMessages');if(!id||!host)return;
    const all=threads();const list=Array.isArray(all[id])?all[id]:[];let normalizedTransfer=false;const rows=[...host.querySelectorAll('.chat-message-row')];
    rows.forEach((row,index)=>{
      const msg=list[index];if(!msg)return;
      /* AI 明确使用【向你转账 52000元】格式时，转换成真正的转账卡片数据。
         只识别独立的明确转账标记，避免把普通聊天中的金额误判为转账。 */
      if(!msg.kind&&(msg.role==='assistant'||msg.role==='ai')){
        const marker=String(msg.text||'').trim().match(/^[【\[]\s*(?:(?:向你|给你)\s*)?转账\s*[:：]?\s*(?:￥|¥|RMB)?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:元|人民币)?\s*[】\]]$/i);
        if(marker){const amount=Number((marker[1]||marker[2]).replace(/,/g,''));if(Number.isFinite(amount)&&amount>0){msg.kind='transfer';msg.amount=amount.toFixed(2);msg.currency='￥';msg.note=msg.note||'给你的小心意';msg.text='转账 ￥'+msg.amount;normalizedTransfer=true;}}
      }
      const bubble=row.querySelector('.chat-bubble');if(!bubble)return;
      if(msg.kind==='sticker'&&(msg.attachmentId!=null||/^https:\/\//i.test(String(msg.remoteUrl||'')))){
        bubble.classList.add('lrsc-sticker-message');
        bubble.textContent='表情包加载中…';
        const sourcePromise=/^https:\/\//i.test(String(msg.remoteUrl||''))?Promise.resolve(String(msg.remoteUrl)):attachmentUrl(msg.attachmentId);
        sourcePromise.then(url=>{
          if(!url||!bubble.isConnected){if(bubble.isConnected)bubble.textContent='表情包无法读取';return;}
          const image=document.createElement('img');image.className='lr-sticker-image';image.alt='表情包';
          image.onload=()=>{
            const compact=msg.stickerDisplayMode ? msg.stickerDisplayMode==='compact' : (image.naturalWidth>0&&image.naturalHeight>0&&Math.max(image.naturalWidth,image.naturalHeight)<=640&&image.naturalWidth*image.naturalHeight<=409600);
            bubble.classList.toggle('lrsc-sticker-compact',compact);bubble.classList.toggle('lrsc-sticker-bubble',!compact);
          };
          image.onerror=()=>{if(bubble.isConnected)bubble.textContent='表情包图片链接暂不可用';};
          image.src=url;bubble.replaceChildren(image);
        }).catch(()=>{bubble.textContent='表情包无法读取';});
      } else if(msg.kind==='image'&&msg.attachmentId){
        bubble.classList.add('lrsc-image-message');
        bubble.textContent='图片加载中…';
        attachmentUrl(msg.attachmentId).then(url=>{if(url&&bubble.isConnected)bubble.innerHTML='<img class="lr-chat-image" src="'+url+'" alt="聊天图片">';else if(bubble.isConnected)bubble.textContent='图片无法读取';}).catch(()=>{bubble.textContent='图片无法读取';});
      } else if(msg.kind==='transfer'){
        bubble.classList.add('lr-transfer-bubble');
        // All transfer cards in LOVE RECORD use the unified ￥ display, including old saved RM/MYR cards.
        if(msg.currency!=='￥'){msg.currency='￥';normalizedTransfer=true;}
        const resolved=msg.transferStatus==='accepted'?'已接受':msg.transferStatus==='refunded'?'已退还':'';
        const isIncoming=['assistant','ai'].includes(msg.role);
        const cardClass=isIncoming&&!resolved?' lr-transfer-pending':'';
        const state=resolved?'<em class="lr-transfer-state">'+resolved+'</em>':(isIncoming?'<span class="lr-transfer-hint">点击查看 · 接收或退还</span>':'');
        bubble.innerHTML='<div class="lr-transfer-card'+cardClass+'"><small>LOVE RECORD · A LITTLE GIFT</small><strong>'+escapeHtml(msg.currency||'￥')+escapeHtml(msg.amount||'0.00')+'</strong><span>'+escapeHtml(msg.note||'给你的小心意')+'</span>'+state+'</div>';
        const card=bubble.querySelector('.lr-transfer-card');
        if(isIncoming&&!resolved){card.setAttribute('role','button');card.setAttribute('tabindex','0');card.setAttribute('aria-label','处理收到的转账');card.onclick=()=>openTransferDecision(msg);card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openTransferDecision(msg);}};}
      } else if(msg.kind==='location'){
        const place=escapeHtml(msg.place||msg.text||'未填写地点');
        const note=msg.note?'<small class="lr-location-note">'+escapeHtml(msg.note)+'</small>':'';
        const url='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(msg.place||msg.text||'');
        bubble.innerHTML='<a class="lr-location-card" href="'+url+'" target="_blank" rel="noopener"><b>⌖　位置分享</b><span>'+place+'</span>'+note+'<small class="lr-location-open">点击打开地图搜索</small></a>';
      }
      let stamp=row.querySelector('.lr-message-time');if(!stamp){stamp=document.createElement('div');stamp.className='lr-message-time';row.appendChild(stamp);}stamp.textContent=msg.at?timeText(msg.at):'';
    });
    if(normalizedTransfer)writeChatThreads(all);
  }
  function localTimeContext() {
    const d=localNow(),h=d.getHours();
    let period=h<5?'凌晨':h<7?'清晨':h<11?'早上':h<12?'上午':h<14?'中午':h<18?'下午':h<22?'晚上':'深夜';
    return {now:d,period,text:`现在是用户所在地的真实本地时间：${dateTimeText(d.getTime())}（${period}）。必须按照这个时间段聊天：早上不能说晚安或描述深夜，晚上不能说早安或描述早餐；不要让角色声称已经发生尚未发生的事情，不要擅自跳过数小时或数天。若用户没有说明时间经过，就默认对话发生在当前时间附近。`};
  }
  function apiReady() { return !!(state.apiBase&&state.apiKey&&state.apiModel); }
  async function callModel(system, user, timeout=25000) {
    if(!apiReady())throw new Error('请先在设置中连接 API');
    const response=await fetchTimeout(state.apiBase.replace(/\/+$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+state.apiKey,'Accept':'application/json'},body:JSON.stringify({model:state.apiModel,messages:[{role:'system',content:system},{role:'user',content:user}],stream:false})},timeout);
    const raw=await response.text();if(!response.ok)throw new Error('HTTP '+response.status+' · '+raw.slice(0,160));
    const answer=extractAIText(JSON.parse(raw));if(!answer)throw new Error('AI 没有返回内容');return answer;
  }
  function sendTransfer(onSend) {
    setActionMessageSink(onSend);
    const modal=$('lrTransferModal'); if(!modal)return;
    $('lrTransferAmount').value=''; $('lrTransferNote').value='给你的小心意';
    modal.hidden=false; $('lrTransferAmount').focus(); updateTransferPreview();
  }
  function updateTransferPreview(){
    const value=Number(String($('lrTransferAmount')?.value||'').replace(/,/g,''));
    $('lrTransferPreviewAmount').textContent=Number.isFinite(value)&&value>0?'￥'+value.toFixed(2):'￥0.00';
    $('lrTransferPreviewNote').textContent=$('lrTransferNote')?.value.trim()||'给你的小心意';
  }
  function sendLocation(onSend) {
    setActionMessageSink(onSend);
    const modal=$('lrLocationModal');if(!modal)return;
    $('lrLocationInput').value='';$('lrLocationNote').value='';modal.hidden=false;$('lrLocationInput').focus();
  }
  function scheduleItemsFor(id){const items=metaFor(id).characterSchedule;return Array.isArray(items)?items:[];}
  function renderScheduleModal(){
    const id=scheduleTargetId||activeId(),items=scheduleItemsFor(id),list=$('lrScheduleList'),empty=$('lrScheduleEmpty');
    if(!list)return;
    list.innerHTML='';
    if(!items.length){empty.hidden=false;$('lrScheduleGenerate').textContent='生成行程';return;}
    empty.hidden=true;$('lrScheduleGenerate').textContent='重新生成';
    items.forEach(item=>{
      const li=document.createElement('li');li.className='lr-schedule-item';
      const time=document.createElement('div');time.className='lr-schedule-time';time.textContent=item.time||'--:--';
      const body=document.createElement('div');
      const title=document.createElement('div');title.className='lr-schedule-title';title.textContent=item.title||'日常安排';
      const detail=document.createElement('div');detail.className='lr-schedule-detail';detail.textContent=item.detail||'';
      body.append(title,detail);li.append(time,body);list.appendChild(li);
    });
  }
  function openSchedule(targetId=''){
    scheduleTargetId=String(targetId||activeId()||'');
    if(!$('lrScheduleModal'))return;
    renderScheduleModal();$('lrScheduleModal').hidden=false;
  }
  async function createSchedule(){
    const id=scheduleTargetId||activeId(),person=contactById(id);if(!id||!person||scheduleBusy)return;
    if(!apiReady()){toast('请先连接 API，再生成角色行程');return;}
    scheduleBusy=true;$('lrScheduleGenerate').disabled=true;$('lrScheduleGenerate').textContent='正在生成…';
    try{
      const time=localTimeContext();
      const system='你是角色日程规划器。只输出 JSON 数组，每项格式为 {"time":"HH:mm","title":"事项","detail":"简短说明"}。安排3至5项，时间必须从当前时间之后开始，符合现实生活节奏，不能安排过去的时间。';
      const user=`角色：${person.name}。身份：${person.role||''}。性格：${person.personality||''}。背景：${person.background||''}。${time.text}请为角色安排今天剩余时间的个人行程；如果已是深夜，则安排明天的行程，并在每项增加 date 字段 YYYY-MM-DD。只返回 JSON。`;
      const raw=await callModel(system,user,30000);let arr;
      try{arr=JSON.parse(raw.replace(/^```(?:json)?/i,'').replace(/```$/,'').trim())}catch{throw new Error('行程格式无法读取，请再试一次');}
      if(!Array.isArray(arr)||!arr.length)throw new Error('没有生成有效行程');
      const base=new Date();const items=arr.slice(0,6).map((x,i)=>{
        const match=String(x.time||'').match(/^(\d{1,2}):(\d{2})$/);if(!match)return null;
        const d=new Date(base);if(x.date&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)){const [y,m,day]=x.date.split('-').map(Number);d.setFullYear(y,m-1,day);}
        d.setHours(Number(match[1]),Number(match[2]),0,0);if(!x.date&&d.getTime()<=base.getTime())d.setDate(d.getDate()+1);
        return {id:'sched-'+Date.now()+'-'+i,at:d.getTime(),time:String(x.time),title:String(x.title||'日常安排'),detail:String(x.detail||''),fired:false};
      }).filter(Boolean);
      if(!items.length)throw new Error('行程时间格式不正确');
      const meta=metaFor(id);meta.characterSchedule=items;await persistMeta(id,meta);
      renderScheduleModal();toast('新行程已保存 ♡');checkDueSchedule();
    }catch(error){toast('行程生成失败：'+(error.message||'请重试'));}
    finally{$('lrScheduleGenerate').disabled=false;$('lrScheduleGenerate').textContent='重新生成';scheduleBusy=false;}
  }
  async function triggerSchedule(item, id) {
    // Character schedules are private role context, never a reason to send an unsolicited chat message.
    // Mark the item as elapsed so the 30-second scheduler does not repeatedly process it.
    return !!contactById(id);
  }
  async function checkDueSchedule() {
    if(scheduleCheckBusy)return;
    scheduleCheckBusy=true;
    try {
      const ids=typeof readChatContacts==='function'?readChatContacts():[activeId()];
      const now=Date.now();
      for(const id of ids){
        if(!id||!contactById(id))continue;
        const meta=metaFor(id),items=Array.isArray(meta.characterSchedule)?meta.characterSchedule:[];if(!items.length)continue;
        let changed=false;
        for(const item of items){if(!item.fired&&Number(item.at)<=now){const delivered=await triggerSchedule(item,id);if(delivered){item.fired=true;changed=true;}}}
        if(changed){meta.characterSchedule=items;try{await persistMeta(id,meta)}catch(error){console.warn('[LOVE RECORD] schedule state save failed',error)}}
      }
    } finally { scheduleCheckBusy=false; }
  }
  async function showInnerThought(targetId='', extraContext='') {
    if(targetId){thoughtTargetId=String(targetId);thoughtExtraContext=String(extraContext||'')}
    else if(activeId()){thoughtTargetId=String(activeId());thoughtExtraContext=''}
    const id=thoughtTargetId||activeId(),person=contactById(id);if(!id||!person||thoughtBusy)return;
    const modal=$('lrThoughtModal'),text=$('lrThoughtText');modal.hidden=false;
    text.className='lr-thought-loading';text.textContent='正在连接角色的思绪…';
    $('lrThoughtRetry').hidden=true;
    if(!apiReady()){text.className='lr-thought-error';text.textContent='还没有连接完整的 API。请检查 API 地址、密钥和模型设置后重试。';$('lrThoughtRetry').hidden=false;return;}
    thoughtBusy=true;
    try{
      const time=localTimeContext(),meta=metaFor(id),privateRecent=threadFor(id).slice(-12).map(m=>(m.role==='user'?'我：':'他：')+(m.text||'')).join('\n'),recent=[privateRecent,thoughtExtraContext].filter(Boolean).join('\n\n【当前群聊上下文】\n');
      const system=`你正在扮演角色「${person.name}」。身份：${person.role||''}；性格：${person.personality||''}；背景：${person.background||''}。${time.text}请根据最近聊天，写出角色此刻真实、克制、符合人设的内心独白。不要把内心想法说成用户已知事实，不要编造未发生的事件。只输出独白正文，不要标题。`;
      const answer=await callModel(system,`角色已有长期记忆：${String(meta.longTermMemory||'暂无')}\n最近聊天：\n${recent||'暂时没有聊天记录'}\n\n请写一段此刻的角色心声，80至180字。`,30000);
      text.className='';text.textContent=answer;
    }catch(error){text.className='lr-thought-error';text.textContent='这次没有成功读取到心声：'+(error.message||'未知错误')+'。你可以检查 API 设置后再试。';$('lrThoughtRetry').hidden=false;}
    finally{thoughtBusy=false;}
  }
  function openCallInfo(mode='voice',scope='single',displayName='') {
    if(window.LRCallSystem?.open){window.LRCallSystem.open(String(mode||'voice'),String(scope||'single'),String(displayName||''));return;}
    let modal=$('lrChatCallInfoModal');
    if(!modal){modal=document.createElement('div');modal.id='lrChatCallInfoModal';modal.className='lr-action-overlay';modal.hidden=true;modal.innerHTML='<section class="lr-action-sheet lr-call-info-sheet"><div class="lr-action-kicker">LOVE RECORD · CALL</div><div class="lr-call-info-icon" id="lrCallInfoIcon">♬</div><div class="lr-action-title" id="lrCallInfoTitle">语音通话</div><div class="lr-action-desc" id="lrCallInfoDesc"></div><div class="lr-call-info-note">通话入口已加入单聊与群聊菜单；当前版本尚未接入实时音视频连接服务，因此现在无法实际拨出或接通。</div><div class="lr-action-buttons"><button type="button" id="lrCallInfoClose" class="primary">知道了</button></div></section>';document.body.appendChild(modal);$('lrCallInfoClose').onclick=()=>{modal.hidden=true};modal.addEventListener('click',e=>{if(e.target===modal)modal.hidden=true});}
    const video=mode==='video';$('lrCallInfoIcon').textContent=video?'▣':'♬';$('lrCallInfoTitle').textContent=video?'视频通话':'语音通话';$('lrCallInfoDesc').textContent=(scope==='group'?'群聊「'+(displayName||'当前群聊')+'」':'与「'+(displayName||'当前联系人')+'」')+'的'+(video?'视频':'语音')+'通话入口。';modal.hidden=false;
  }
  function exposeGroupActionBridge() {
    window.LRChatInteractionV11 = {
      saveAttachment,
      loadAttachmentBlob: async id => (await loadAttachment(id))?.blob || null,
      closeActionSheet: () => {
        const menu=$('lrChatPlusMenu'),plus=$('lrChatPlus');
        if(menu)menu.hidden=true;
        menuOpen=false;
        if(plus){plus.textContent='＋';plus.setAttribute('aria-expanded','false')}
      },
      sendStickerForSingle: message => pushMessage(message),
      loadAttachmentDataUrl: attachmentDataUrl,
      openStickerPickerForGroup: onSend => window.LRStickerCenter?.open ? window.LRStickerCenter.open(onSend) : openStickerPicker(onSend),
      openTransferForGroup: onSend => sendTransfer(onSend),
      openLocationForGroup: onSend => sendLocation(onSend),
      openScheduleFor: contactId => openSchedule(String(contactId||'')),
      openInnerThoughtFor: (contactId, context) => showInnerThought(String(contactId||''), String(context||'')),
      openCallInfo: (mode, scope, displayName) => openCallInfo(String(mode||'voice'), String(scope||'single'), String(displayName||'')),
      appendCallMessage,
      appendCallSummary,
      getCallThread: contactId => threadFor(String(contactId||activeId()))
    };
    window.dispatchEvent(new CustomEvent('lr-chat-actions-ready'));
  }

  function wrapRender() {
    if(window.__lrV10RenderWrapped||typeof window.renderChat!=='function')return;
    window.__lrV10RenderWrapped=true;const original=window.renderChat;
    window.renderChat=function(){const result=original.apply(this,arguments);ensureMenu();decorateMessages();checkDueSchedule();return result;};
  }
  function install() {
    addStyles();ensureMenu();ensureTransferDecision();ensureActionModals();exposeGroupActionBridge();wrapRender();decorateMessages();checkDueSchedule();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDueSchedule();});
    window.addEventListener('focus',checkDueSchedule);
    setInterval(()=>{if(!document.hidden)checkDueSchedule();},30000);
    // If v9 has not wrapped renderChat yet, retry once the DOM settles.
    setTimeout(()=>{wrapRender();ensureMenu();ensureTransferDecision();decorateMessages();},300);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
