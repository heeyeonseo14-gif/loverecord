/* LOVE RECORD · Sticker Center v1
   ZIP packages + shared category library for private and group chats.
   Images stay in the existing love-record-chat-files-v1 IndexedDB attachment store,
   so the current full-backup module automatically includes them. */
(function () {
  'use strict';
  if (window.__LRStickerCenterV1) return;
  window.__LRStickerCenterV1 = true;

  const DB_NAME = 'love-record-chat-files-v1';
  const STORE = 'attachments';
  const META_ID = '__love_record_sticker_meta__';
  const LEGACY_KEY = 'love-record-stickers-v1';
  const LIBRARY_KEY = 'love-record-sticker-library-v2';
  const BUILTIN_PACK_ID = 'lr-official-ferret-v1';
  // Official bundled sticker packs have been retired. Keep only user-imported assets.
  const BUILTIN_STICKERS = [];
  const BUILTIN_ASSET_DATA = Object.freeze({});
  const OFFICIAL_STICKER_ID_RE = /^(?:tuantuan|mianmian)-\d{2}$/i;

  const DEFAULT_CATEGORIES = ['可爱', '伤心', '平静', '生气', '搞笑', '撒娇', '委屈', '爱意', '其他'];
  const PSEUDO_CATEGORIES = ['最近使用', '全部'];
  const MAX_ZIP_BYTES = 180 * 1024 * 1024;
  const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
  const MAX_TOTAL_IMAGE_BYTES = 250 * 1024 * 1024;
  const $ = id => document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = prefix => prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  const notify = message => { if (typeof window.toast === 'function') window.toast(message); else console.info('[LOVE RECORD]', message); };

  let dbPromise = null;
  let library = { items: [], packages: [], categories: [...DEFAULT_CATEGORIES], recentIds: [] };
  let modal = null;
  let sendCallback = null;
  let activeView = 'stickers';
  let activeCategory = '全部';
  let activePackageId = '';
  let manageMode = false;
  let editingStickerId = '';
  let checkedCategories = new Set();
  let objectUrls = new Map();
  let importing = false;
  // Prevent one tap from being delivered twice while attachment preparation is async.
  const sendingStickerIds = new Set();

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('表情包数据库打开失败'));
    });
    return dbPromise;
  }
  async function readMetaRecord() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(META_ID);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('表情包清单读取失败'));
    });
  }
  async function writeMetaRecord(record) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('表情包清单保存失败'));
      tx.onabort = () => reject(tx.error || new Error('表情包清单保存中断'));
    });
  }
  async function getAttachment(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(Number(id));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('表情包图片读取失败'));
    });
  }
  async function imageUrl(itemOrId) {
    const item = itemOrId && typeof itemOrId === 'object' ? itemOrId : library.items.find(x => x.id === String(itemOrId));
    if (item && item.builtIn && item.assetKey && BUILTIN_ASSET_DATA[item.assetKey]) return 'data:image/png;base64,' + BUILTIN_ASSET_DATA[item.assetKey];
    if (item && isSafeRemoteImageUrl(item.remoteUrl)) return item.remoteUrl;
    const id = item ? item.attachmentId : itemOrId;
    if (id == null) return '';
    const key = String(id);
    if (objectUrls.has(key)) return objectUrls.get(key);
    const record = await getAttachment(id);
    if (!record || !record.blob) return '';
    const url = URL.createObjectURL(record.blob);
    objectUrls.set(key, url);
    return url;
  }
  function cleanCategories(value) {
    const input = Array.isArray(value) ? value : (value ? [value] : []);
    return [...new Set(input.map(x => String(x || '').trim()).filter(x => x && x !== '全部' && x !== '最近使用'))];
  }
  function isSafeRemoteImageUrl(value) {
    try {
      const url = new URL(String(value || '').trim());
      if (url.protocol !== 'https:') return false;
      const host = url.hostname.toLowerCase();
      const path = url.pathname.toLowerCase();
      const hasImageExtension = /\.(?:png|jpe?g|gif|webp)(?:$|\/)/i.test(path);
      const knownImageHost = host === 'i.postimg.cc' || host.endsWith('.postimg.cc');
      return hasImageExtension || knownImageHost;
    } catch (_) { return false; }
  }
  function normalizeItem(item) {
    const id = String(item.id || item.attachmentId || uid('sticker'));
    const builtinDefinition = BUILTIN_STICKERS.find(definition => definition[0] === id);
    const builtIn = !!item.builtIn || !!builtinDefinition;
    const legacyAssetName = String(item.assetSrc || '').split(/[?#]/)[0].split('/').pop();
    const assetKey = builtIn ? ((builtinDefinition && builtinDefinition[2]) || item.assetKey || legacyAssetName || '') : item.assetKey;
    const categories = cleanCategories(item.categories && item.categories.length ? item.categories : [item.category || '未分类']);
    if (!categories.length) categories.push('未分类');
    const normalized = {
      ...item,
      id,
      builtIn,
      assetKey,
      attachmentId: item.attachmentId,
      remoteUrl: isSafeRemoteImageUrl(item.remoteUrl) ? String(item.remoteUrl).trim() : '',
      packageId: String(item.packageId || (builtIn ? BUILTIN_PACK_ID : 'sticker-pack-legacy')),
      categories,
      category: categories[0],
      name: String(item.name || '表情包').slice(0, 100),
      createdAt: Number(item.createdAt) || Date.now()
    };
    // Do not keep stale relative URLs from V1.4 in persisted metadata.
    delete normalized.assetSrc;
    return normalized;
  }
  function normalizeLibrary(source) {
    const items = Array.isArray(source.items) ? source.items.map(normalizeItem).filter(x => x.attachmentId != null || (x.builtIn && x.assetKey && Object.prototype.hasOwnProperty.call(BUILTIN_ASSET_DATA, x.assetKey)) || isSafeRemoteImageUrl(x.remoteUrl)) : [];
    const packages = Array.isArray(source.packages) ? source.packages.filter(x => x && x.id).map(x => ({ ...x, id: String(x.id), name: String(x.name || '未命名表情包').slice(0, 80), createdAt: Number(x.createdAt) || Date.now() })) : [];
    if (items.some(x => x.packageId === 'sticker-pack-legacy') && !packages.some(x => x.id === 'sticker-pack-legacy')) {
      packages.unshift({ id: 'sticker-pack-legacy', name: '原有收藏', sourceName: '旧版表情包收藏', createdAt: Date.now(), legacy: true });
    }
    const categories = [...new Set([...DEFAULT_CATEGORIES, ...(Array.isArray(source.categories) ? source.categories : []), ...items.flatMap(x => x.categories)])]
      .map(x => String(x || '').trim()).filter(x => x && !PSEUDO_CATEGORIES.includes(x) && x !== '最近使用');
    const recentIds = Array.isArray(source.recentIds) ? source.recentIds.map(String).slice(0, 40) : [];
    return { items, packages, categories: [...new Set(categories)], recentIds };
  }
  function ensureBuiltinStickers() {
    // Migration: remove only LOVE RECORD's bundled official pack and its manifest entries.
    // Keep user-imported packages, categories, and attachment blobs. Historical chat messages
    // still reference their own attachment IDs, so their already-sent media remains intact.
    const isOfficialItem = item => !!item && (
      item.builtIn === true ||
      String(item.packageId || '') === BUILTIN_PACK_ID ||
      OFFICIAL_STICKER_ID_RE.test(String(item.id || ''))
    );
    const removedIds = new Set(library.items.filter(isOfficialItem).map(item => String(item.id)));
    library.items = library.items.filter(item => !isOfficialItem(item));
    library.packages = library.packages.filter(pack => {
      if (!pack) return false;
      const id = String(pack.id || '');
      const sourceName = String(pack.sourceName || '');
      const name = String(pack.name || '');
      return id !== BUILTIN_PACK_ID && pack.builtIn !== true &&
        sourceName !== 'LOVE RECORD 官方内置' &&
        name !== '团团 & 绵绵 · 官方表情包';
    });
    library.recentIds = library.recentIds.filter(id => !removedIds.has(String(id)));
    if (activePackageId === BUILTIN_PACK_ID) activePackageId = '';
  }

  async function loadLibrary() {
    let source = null;
    try {
      const record = await readMetaRecord();
      if (record && Array.isArray(record.items)) source = record;
    } catch (error) { console.warn('[LOVE RECORD] sticker IndexedDB metadata read failed', error); }
    if (!source) {
      try {
        const v2 = JSON.parse(localStorage.getItem(LIBRARY_KEY) || 'null');
        if (v2 && Array.isArray(v2.items)) source = v2;
      } catch (_) {}
    }
    if (!source) {
      try { const old = JSON.parse(localStorage.getItem(LEGACY_KEY) || '[]'); if (Array.isArray(old)) source = { items: old }; } catch (_) {}
    }
    library = normalizeLibrary(source || {});
    ensureBuiltinStickers();
    // Persist migration and keep the legacy array readable by older AI/chat code.
    await saveLibrary(false);
    return library;
  }
  async function saveLibrary(showError = true) {
    const payload = {
      id: META_ID, kind: 'sticker-meta', items: library.items, packages: library.packages,
      categories: library.categories, recentIds: library.recentIds, updatedAt: Date.now()
    };
    let dbSaved = false, localSaved = false;
    try { await writeMetaRecord(payload); dbSaved = true; } catch (error) { console.error('[LOVE RECORD] sticker library IndexedDB save failed', error); }
    try {
      localStorage.setItem(LEGACY_KEY, JSON.stringify(library.items.filter(x => !x.builtIn && x.attachmentId != null)));
      localStorage.setItem(LIBRARY_KEY, JSON.stringify({ items: library.items, packages: library.packages, categories: library.categories, recentIds: library.recentIds }));
      localSaved = true;
    } catch (error) { console.warn('[LOVE RECORD] sticker library localStorage mirror unavailable', error); }
    if (dbSaved || localSaved) {
      window.dispatchEvent(new CustomEvent('lr-stickers-ready'));
      return true;
    }
    if (showError) notify('表情包清单保存失败：浏览器储存空间可能不足');
    return false;
  }
  function packageItems(packageId) { return library.items.filter(x => String(x.packageId) === String(packageId)); }
  function currentItems() {
    let items = library.items.slice();
    if (activePackageId) items = items.filter(x => x.packageId === activePackageId);
    if (activeCategory === '最近使用') {
      const rank = new Map(library.recentIds.map((id, i) => [String(id), i]));
      return items.filter(x => rank.has(x.id)).sort((a, b) => rank.get(a.id) - rank.get(b.id));
    }
    if (activeCategory !== '全部') items = items.filter(x => x.categories.includes(activeCategory));
    return items.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  }
  function ensureModal() {
    if (modal) return;
    modal = document.createElement('div');
    modal.id = 'lrStickerModal';
    modal.hidden = true;
    modal.innerHTML = `
      <section class="lrsc-sheet" role="dialog" aria-modal="true" aria-label="表情包中心">
        <header class="lrsc-head"><div><div class="lrsc-kicker">LOVE RECORD · STICKER CENTER</div><h2>表情包中心</h2><p id="lrscSummary">整理你喜欢的每一张表情</p></div><button type="button" class="lrsc-close" data-lrsc="close" aria-label="关闭">完成</button></header>
        <div class="lrsc-toolbar"><button type="button" class="lrsc-primary" data-lrsc="zip">＋ 导入 ZIP</button><button type="button" data-lrsc="docx">＋ 导入 DOCX</button><button type="button" data-lrsc="manage">管理</button></div>
        <div class="lrsc-ai-sync"><span><b>AI 自动使用表情包</b><small id="lrscAiSyncHint">开启后，角色可根据聊天语境自主发送收藏表情</small></span><button type="button" data-lrsc="ai-sync" id="lrscAiSyncToggle">已开启</button></div>
        <div class="lrsc-ai-frequency"><label for="lrscAiStickerFrequency"><b>角色发送频率</b><small>默认偶尔发送；明确要求发送时不受频率限制</small></label><select id="lrscAiStickerFrequency"><option value="low">偶尔 · 低频（约每 8 条角色消息）</option><option value="normal">正常（约每 5 条角色消息）</option><option value="high">活跃（每条角色消息都可发送）</option></select></div>
        <nav class="lrsc-tabs"><button type="button" data-lrsc-tab="stickers" class="active">全部表情</button><button type="button" data-lrsc-tab="packs">表情包包</button></nav>
        <div id="lrscCategoryBar" class="lrsc-categories"></div>
        <div id="lrscPackageBar" class="lrsc-package-bar" hidden></div>
        <div id="lrscGrid" class="lrsc-grid"></div>
        <div id="lrscStatus" class="lrsc-status" role="status" aria-live="polite"></div>
        <input id="lrscZipInput" type="file" accept=".zip,application/zip,application/x-zip-compressed" hidden>
        <input id="lrscDocxInput" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden>
        <input id="lrscImageInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden>
      </section>
      <div id="lrscCategoryEditor" class="lrsc-editor" hidden><section class="lrsc-editor-panel" role="dialog" aria-modal="true" aria-labelledby="lrscEditorTitle"><div class="lrsc-editor-head"><strong id="lrscEditorTitle">选择分类</strong><button type="button" data-lrsc="editor-close" aria-label="关闭分类选择">×</button></div><p>一张表情包可以同时属于多个分类。</p><div id="lrscEditorChoices" class="lrsc-editor-choices"></div><div class="lrsc-editor-actions"><button type="button" data-lrsc="editor-cancel">取消</button><button type="button" class="lrsc-primary" data-lrsc="editor-save">保存分类</button></div></section></div>`;
    document.body.appendChild(modal);
    addStyles();
    modal.addEventListener('click', onModalClick);
    $('lrscZipInput').addEventListener('change', onZipSelected);
    $('lrscDocxInput').addEventListener('change', onDocxSelected);
    $('lrscImageInput').addEventListener('change', onImagesSelected);
    $('lrscAiStickerFrequency')?.addEventListener('change', event => { try { localStorage.setItem('love-record-ai-sticker-frequency-v1', ['low','normal','high'].includes(event.target.value) ? event.target.value : 'low'); } catch (_) { notify('频率设置保存失败，请检查浏览器储存空间'); } });
    updateAiSyncControl();
  }
  function addStyles() {
    if ($('lrsc-styles')) return;
    const style = document.createElement('style'); style.id = 'lrsc-styles';
    style.textContent = `
      #lrStickerModal{position:fixed;inset:0;z-index:10070;display:grid;place-items:center;padding:14px;background:rgba(40,30,46,.38);backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px)}
      #lrStickerModal[hidden]{display:none!important}
      #lrStickerModal .lrsc-sheet{position:relative;box-sizing:border-box;width:min(100%,480px);max-height:88dvh;overflow:auto;padding:20px;border:1px solid rgba(255,255,255,.92);border-radius:27px;background:linear-gradient(145deg,rgba(255,255,255,.97),rgba(242,234,247,.95));box-shadow:0 22px 70px rgba(66,44,76,.22);color:#51445a}
      .lrsc-head,.lrsc-toolbar,.lrsc-editor-head,.lrsc-editor-actions{display:flex;align-items:center;justify-content:space-between;gap:9px}
      .lrsc-ai-sync{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:11px;padding:11px 12px;border:1px solid rgba(185,155,200,.36);border-radius:15px;background:rgba(255,255,255,.6)}.lrsc-ai-sync span{display:grid;gap:4px}.lrsc-ai-sync b{font-size:11px;font-weight:500;color:#66596e}.lrsc-ai-sync small{font-size:10px;color:#9b8da2}.lrsc-ai-sync button{flex:none;border:0;border-radius:99px;padding:8px 13px;background:#b99bc8;color:#fff;font:inherit;font-size:10px}.lrsc-ai-sync button.off{background:#eee7f1;color:#8c7a94}.lrsc-ai-frequency{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;margin-top:9px;padding:11px 12px;border:1px solid rgba(185,155,200,.28);border-radius:15px;background:rgba(255,255,255,.48)}.lrsc-ai-frequency label{display:grid;gap:4px}.lrsc-ai-frequency b{font-size:11px;font-weight:500;color:#66596e}.lrsc-ai-frequency small{font-size:10px;color:#9b8da2}.lrsc-ai-frequency select{width:100%;box-sizing:border-box;border:1px solid #e6dce9;border-radius:12px;background:#fff;padding:10px 12px;color:#76677e;font:inherit;font-size:11px}
      .lrsc-kicker{font-size:9px;letter-spacing:2px;color:#a18cae}.lrsc-head h2{margin:5px 0 3px;font-size:22px;font-weight:500}.lrsc-head p{margin:0;color:#9b8da2;font-size:11px}.lrsc-close,.lrsc-toolbar button,.lrsc-editor button{border:1px solid #e7dcea;border-radius:13px;background:rgba(255,255,255,.85);padding:9px 12px;color:#806b8b;font:inherit;font-size:12px;cursor:pointer}.lrsc-toolbar{justify-content:flex-start;margin-top:16px}.lrsc-toolbar .lrsc-primary,.lrsc-primary{border-color:transparent;background:linear-gradient(135deg,#b99bc8,#9878aa);color:#fff}
      .lrsc-tabs{display:flex;gap:7px;margin-top:15px;padding-bottom:10px;border-bottom:1px solid #eee6f1}.lrsc-tabs button{border:0;border-radius:99px;background:#f4eef6;padding:9px 15px;color:#8d7c94;font:inherit;font-size:12px}.lrsc-tabs button.active{background:#b99bc8;color:#fff}
      .lrsc-categories{display:flex;gap:7px;overflow:auto;padding:12px 0;scrollbar-width:none}.lrsc-categories button{flex:none;border:1px solid #e8ddec;border-radius:99px;background:rgba(255,255,255,.82);padding:7px 11px;color:#85728e;font:inherit;font-size:11px}.lrsc-categories button.active{background:#b99bc8;color:#fff;border-color:#b99bc8}.lrsc-categories button .x{margin-left:5px;opacity:.75}
      .lrsc-package-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 10px;color:#82728a;font-size:12px}.lrsc-package-bar button{border:0;background:transparent;color:#9a7ba7;font:inherit;font-size:11px}
      .lrsc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.lrsc-card{position:relative;min-width:0;min-height:125px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:7px;padding:9px 7px;border:1px solid #eee5f1;border-radius:17px;background:rgba(255,255,255,.75);text-align:center}.lrsc-card img{display:block;width:100%;height:82px;object-fit:contain}.lrsc-card small{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#8e7d97;font-size:10px}.lrsc-card-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;width:100%}.lrsc-card-actions button,.lrsc-pack-actions button{border:1px solid #e9dfed;border-radius:99px;background:#fff;padding:5px 8px;color:#887492;font:inherit;font-size:10px}.lrsc-card-actions .send{background:#b99bc8;border-color:#b99bc8;color:#fff}.lrsc-empty{grid-column:1/-1;padding:30px 10px;text-align:center;color:#a294aa;font-size:12px;line-height:1.8}.lrsc-pack{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 8px;border:1px solid #eee5f1;border-radius:18px;background:rgba(255,255,255,.76);text-align:center}.lrsc-pack img{width:78px;height:78px;object-fit:contain}.lrsc-pack strong{font-size:12px;font-weight:500;color:#62556b}.lrsc-pack small{font-size:10px;color:#9b8da2}.lrsc-pack-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:5px}.lrsc-status{min-height:17px;margin-top:10px;color:#9c8ba4;font-size:10px;line-height:1.5;text-align:center}#lrStickerModal .lrsc-editor{position:fixed;inset:0;z-index:11020;display:grid;place-items:center;box-sizing:border-box;padding:16px;background:rgba(42,32,49,.34);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);overflow:hidden}#lrStickerModal .lrsc-editor[hidden]{display:none!important}#lrStickerModal .lrsc-editor-panel{box-sizing:border-box;display:flex;flex-direction:column;width:min(100%,520px);max-height:min(82dvh,720px);overflow:hidden;padding:20px;border:1px solid #e8deec;border-radius:22px;background:rgba(255,253,255,.99);box-shadow:0 18px 55px rgba(45,31,54,.24);color:#76677e}#lrStickerModal .lrsc-editor p{flex:none;margin:8px 0 14px;color:#98899e;font-size:12px;line-height:1.55}#lrStickerModal .lrsc-editor-head{flex:none;min-height:32px}#lrStickerModal .lrsc-editor-head strong{font-size:15px;font-weight:600}#lrStickerModal .lrsc-editor-head button{flex:none;width:34px;height:34px;padding:0;border:0;background:transparent;color:#9a87a2;font-size:24px;line-height:1}#lrStickerModal .lrsc-editor-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 1px 6px;scrollbar-width:thin}#lrStickerModal .lrsc-editor-choices label{box-sizing:border-box;display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:10px;width:100%;min-width:0;min-height:52px;padding:10px 12px;border:1px solid #eee6f1;border-radius:14px;color:#76677e;font-size:13px;line-height:1.35;writing-mode:horizontal-tb!important;text-orientation:mixed!important;white-space:normal!important;word-break:keep-all!important;overflow-wrap:normal!important}#lrStickerModal .lrsc-editor-choices label span{display:block;min-width:0;flex:1;text-align:left;writing-mode:horizontal-tb!important;white-space:nowrap!important}#lrStickerModal .lrsc-editor-choices input{flex:none;width:18px;height:18px;margin:0;accent-color:#a98ab7}#lrStickerModal .lrsc-editor-actions{flex:none;display:flex;gap:10px;margin-top:14px;padding-top:10px;border-top:1px solid #f0eaf2;background:rgba(255,253,255,.99)}#lrStickerModal .lrsc-editor-actions button{flex:1;min-height:44px}#lrStickerModal .lrsc-editor-panel *{writing-mode:horizontal-tb!important}
      #chatMessages .chat-message-row .chat-bubble.lrsc-sticker-compact{padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important;overflow:visible!important}
      #chatMessages .chat-message-row .chat-bubble.lrsc-sticker-compact .lr-sticker-image{max-width:min(42vw,150px)!important;max-height:150px!important;border:0!important;box-shadow:none!important}
      #chatMessages .chat-message-row .chat-bubble.lrsc-sticker-bubble .lr-sticker-image{max-width:min(52vw,190px)!important;max-height:205px!important;object-fit:contain}
      #lrGroupConversation .lr-group-message-bubble.has-image,#lrGroupConversation .lr-group-message-bubble.has-sticker{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;backdrop-filter:none!important;overflow:visible!important}
      #lrGroupConversation .lr-group-message-bubble.is-sticker-compact .lr-group-sticker-image{max-width:min(42vw,150px)!important;max-height:150px!important;border:0!important;box-shadow:none!important}
      #lrGroupConversation .lr-group-message-bubble.is-sticker-bubble .lr-group-sticker-image{max-width:min(52vw,190px)!important;max-height:205px!important;object-fit:contain}
      @media(max-width:380px){#lrStickerModal .lrsc-sheet{padding:16px}.lrsc-grid{gap:6px}.lrsc-card{padding:7px 5px}}
    `;
    document.head.appendChild(style);
  }
  function stickerSyncEnabled() { try { const value = localStorage.getItem('love-record-ai-sticker-sync-v1'); return value === null || value === '1'; } catch (_) { return true; } }
  function getAiStickerFrequency() { try { const value=localStorage.getItem('love-record-ai-sticker-frequency-v1'); return ['low','normal','high'].includes(value)?value:'low'; } catch (_) { return 'low'; } }
  function getAiStickerFrequencyThreshold() { return ({low:8,normal:5,high:1})[getAiStickerFrequency()]||8; }
  function shouldAutoSendAiSticker(messages, mode='single') {
    const list=Array.isArray(messages)?messages:[];let lastSticker=-1;
    for(let i=0;i<list.length;i++){const m=list[i]||{};const isAi=mode==='group'?m.senderType==='character':(m.role==='assistant'||m.senderType==='character');if(isAi&&m.kind==='sticker')lastSticker=i;}
    let count=0;for(let i=lastSticker+1;i<list.length;i++){const m=list[i]||{};const isAi=mode==='group'?m.senderType==='character':(m.role==='assistant'||m.senderType==='character');if(isAi&&m.kind!=='sticker'&&m.kind!=='call-summary')count++;}
    // The current model reply has not been appended to history yet. Include it to avoid a one-turn delay.
    return count+1>=getAiStickerFrequencyThreshold();
  }
  function updateAiSyncControl() { const button = $('lrscAiSyncToggle'), hint = $('lrscAiSyncHint'); if (button) { const on = stickerSyncEnabled(); button.textContent = on ? '已开启' : '已关闭'; button.classList.toggle('off', !on); button.setAttribute('aria-pressed', on ? 'true' : 'false'); if (hint) hint.textContent = on ? '开启后，角色可根据聊天语境自主发送收藏表情' : '已关闭自动同步；你仍可手动发送表情包'; } const frequency=$('lrscAiStickerFrequency');if(frequency)frequency.value=getAiStickerFrequency(); }
  function setStatus(message) { const el = $('lrscStatus'); if (el) el.textContent = String(message || ''); }
  function onModalClick(event) {
    const btn = event.target.closest('[data-lrsc],[data-lrsc-tab],[data-lrsc-category],[data-lrsc-package]');
    const editorOverlay = $('lrscCategoryEditor');
    if (editorOverlay && !editorOverlay.hidden && event.target === editorOverlay) { closeCategoryEditor(); return; }
    if (event.target === modal) { close(); return; }
    if (!btn) return;
    if (btn.hasAttribute('data-lrsc-tab')) { activeView = btn.dataset.lrscTab; activePackageId = ''; activeCategory = '全部'; render(); return; }
    if (btn.hasAttribute('data-lrsc-category')) { activeCategory = btn.dataset.lrscCategory; render(); return; }
    if (btn.hasAttribute('data-lrsc-package')) { activePackageId = btn.dataset.lrscPackage; activeView = 'stickers'; activeCategory = '全部'; render(); return; }
    const action = btn.dataset.lrsc;
    if (action === 'close') close();
    else if (action === 'zip') $('lrscZipInput').click();
    else if (action === 'docx') $('lrscDocxInput').click();
    else if (action === 'manage') { manageMode = !manageMode; btn.textContent = manageMode ? '完成管理' : '管理'; render(); }
    else if (action === 'ai-sync') { const enabled = !stickerSyncEnabled(); try { localStorage.setItem('love-record-ai-sticker-sync-v1', enabled ? '1' : '0'); updateAiSyncControl(); window.dispatchEvent(new CustomEvent('lr-sticker-sync-changed', { detail: { enabled } })); notify(enabled ? '已开启 AI 自动使用表情包' : '已关闭 AI 自动使用表情包'); } catch (_) { notify('设置保存失败，请检查浏览器储存空间'); } }
    else if (action === 'back-packages') { activePackageId = ''; activeView = 'packs'; render(); }
    else if (action === 'add-images') $('lrscImageInput').click();
    else if (action === 'category-add') addCategory();
    else if (action === 'category-delete') deleteCategory(btn.dataset.categoryName);
    else if (action === 'category-edit') openCategoryEditor(btn.dataset.stickerId);
    else if (action === 'set-cover') setPackageCover(btn.dataset.stickerId);
    else if (action === 'editor-close' || action === 'editor-cancel') closeCategoryEditor();
    else if (action === 'editor-save') saveCategoryEditor();
    else if (action === 'send') sendSticker(btn.dataset.stickerId);
    else if (action === 'remove-sticker') removeSticker(btn.dataset.stickerId);
    else if (action === 'rename-pack') renamePackage(btn.dataset.packageId);
    else if (action === 'delete-pack') deletePackage(btn.dataset.packageId);
    else if (action === 'open-pack') { activePackageId = btn.dataset.packageId; activeView = 'stickers'; activeCategory = '全部'; render(); }
  }
  function renderCategoryBar() {
    const bar = $('lrscCategoryBar');
    if (!bar) return;
    const cats = ['最近使用', '全部', '未分类', ...library.categories.filter(x => x !== '未分类')];
    bar.innerHTML = cats.map(cat => `<button type="button" data-lrsc-category="${esc(cat)}" class="${activeCategory === cat ? 'active' : ''}">${esc(cat)}${manageMode && !DEFAULT_CATEGORIES.includes(cat) && cat !== '未分类' ? `<span class="x" data-lrsc="category-delete" data-category-name="${esc(cat)}">×</span>` : ''}</button>`).join('') + (manageMode ? '<button type="button" data-lrsc="category-add">＋ 新分类</button>' : '');
  }
  async function renderCards() {
    const grid = $('lrscGrid'); if (!grid) return;
    const items = currentItems();
    if (!items.length) { grid.innerHTML = `<div class="lrsc-empty">${library.items.length ? '这个分类暂时没有表情包。' : '还没有表情包。<br>点击「导入 ZIP」或「导入 DOCX」添加你的第一包表情 ♡'}</div>`; return; }
    grid.innerHTML = '';
    for (const item of items) {
      const card = document.createElement('article'); card.className = 'lrsc-card';
      const img = document.createElement('img'); img.alt = item.name; img.loading = 'lazy';
      img.onerror = () => { img.removeAttribute('src'); img.alt = item.name + '（素材暂不可用）'; img.classList.add('lrsc-image-unavailable'); };
      try { const src = await imageUrl(item); if (src) img.src = src; else img.classList.add('lrsc-image-unavailable'); } catch (_) { img.classList.add('lrsc-image-unavailable'); }
      const label = document.createElement('small'); label.textContent = item.name + (item.builtIn ? ' · 官方内置' : '') + ' · ' + (item.categories || [item.category]).join(' / ');
      const actions = document.createElement('div'); actions.className = 'lrsc-card-actions';
      if (manageMode) {
        actions.innerHTML = item.builtIn
          ? `<button type="button" data-lrsc="category-edit" data-sticker-id="${esc(item.id)}">分类</button><button type="button" class="send" data-lrsc="send" data-sticker-id="${esc(item.id)}">发送</button>`
          : `<button type="button" data-lrsc="category-edit" data-sticker-id="${esc(item.id)}">分类</button><button type="button" data-lrsc="set-cover" data-sticker-id="${esc(item.id)}">设为封面</button><button type="button" data-lrsc="remove-sticker" data-sticker-id="${esc(item.id)}">移除</button>`;
      } else {
        actions.innerHTML = `<button type="button" class="send" data-lrsc="send" data-sticker-id="${esc(item.id)}">发送</button>`;
      }
      card.append(img, label, actions); grid.appendChild(card);
    }
  }
  async function renderPackages() {
    const grid = $('lrscGrid'); if (!grid) return;
    if (!library.packages.length) { grid.innerHTML = '<div class="lrsc-empty">还没有独立表情包包。<br>每次导入一个 ZIP，就会创建一个新的表情包包。</div>'; return; }
    grid.innerHTML = '';
    for (const pack of library.packages) {
      const items = packageItems(pack.id), card = document.createElement('article'); card.className = 'lrsc-pack';
      const img = document.createElement('img'); img.alt = pack.name;
      const cover = items.find(x => String(x.id) === String(pack.coverStickerId)) || items[0];
      if (cover) { try { const src = await imageUrl(cover); if (src) img.src = src; else img.classList.add('lrsc-image-unavailable'); } catch (_) { img.classList.add('lrsc-image-unavailable'); } img.onerror = () => { img.removeAttribute('src'); img.alt = pack.name + '（封面暂不可用）'; }; }
      const title = document.createElement('strong'); title.textContent = pack.name;
      const count = document.createElement('small'); count.textContent = `${items.length} 张表情`;
      const actions = document.createElement('div'); actions.className = 'lrsc-pack-actions';
      actions.innerHTML = `<button type="button" data-lrsc="open-pack" data-package-id="${esc(pack.id)}">${pack.builtIn ? '查看官方表情' : (manageMode ? '查看 / 整理' : '打开')}</button>${manageMode && !pack.builtIn ? `<button type="button" data-lrsc="rename-pack" data-package-id="${esc(pack.id)}">重命名</button><button type="button" data-lrsc="delete-pack" data-package-id="${esc(pack.id)}">删除整包</button>` : ''}`;
      card.append(img, title, count, actions); grid.appendChild(card);
    }
  }
  async function render() {
    ensureModal();
    $('lrscSummary').textContent = `${library.packages.length} 个表情包包 · ${library.items.length} 张自定义表情`;
    updateAiSyncControl();
    document.querySelectorAll('#lrStickerModal [data-lrsc-tab]').forEach(x => x.classList.toggle('active', x.dataset.lrscTab === activeView));
    const manageButton = modal.querySelector('[data-lrsc="manage"]'); if (manageButton) manageButton.textContent = manageMode ? '完成管理' : '管理';
    renderCategoryBar();
    const packageBar = $('lrscPackageBar');
    if (activePackageId) {
      const pack = library.packages.find(x => x.id === activePackageId);
      packageBar.hidden = false;
      packageBar.innerHTML = `<span>${pack?.builtIn ? '官方内置' : '自定义表情包'} · ${esc(pack?.name || '表情包包')} · ${packageItems(activePackageId).length} 张</span><div>${pack?.builtIn ? '' : '<button type="button" data-lrsc="add-images">＋ 添加图片</button>'}<button type="button" data-lrsc="back-packages">返回表情包包</button></div>`;
      $('lrscCategoryBar').hidden = false;
    } else { packageBar.hidden = true; packageBar.innerHTML = ''; }
    $('lrscCategoryBar').hidden = activeView === 'packs';
    if (activeView === 'packs' && !activePackageId) await renderPackages(); else await renderCards();
    setStatus('');
  }
  function openCategoryEditor(stickerId) {
    const item = library.items.find(x => x.id === String(stickerId)); if (!item) return;
    editingStickerId = item.id; checkedCategories = new Set(item.categories || [item.category || '未分类']);
    const editor = $('lrscCategoryEditor'), choices = $('lrscEditorChoices');
    choices.innerHTML = [...new Set(['未分类', ...library.categories])].map(cat => `<label><input type="checkbox" value="${esc(cat)}" ${checkedCategories.has(cat) ? 'checked' : ''}><span>${esc(cat)}</span></label>`).join('');
    choices.querySelectorAll('input').forEach(input => input.addEventListener('change', () => { input.checked ? checkedCategories.add(input.value) : checkedCategories.delete(input.value); }));
    editor.hidden = false;
  }
  function closeCategoryEditor() { const editor = $('lrscCategoryEditor'); if (editor) editor.hidden = true; editingStickerId = ''; }
  async function saveCategoryEditor() {
    const item = library.items.find(x => x.id === editingStickerId); if (!item) return closeCategoryEditor();
    let categories = [...checkedCategories]; if (!categories.length) categories = ['未分类'];
    item.categories = categories; item.category = categories[0];
    if (!library.categories.includes('未分类')) library.categories.unshift('未分类');
    categories.forEach(x => { if (x !== '未分类' && !library.categories.includes(x)) library.categories.push(x); });
    if (await saveLibrary()) { closeCategoryEditor(); await render(); notify('表情包分类已保存'); }
  }
  async function addCategory() {
    const name = prompt('输入新的表情包分类名称：');
    const value = String(name || '').trim().slice(0, 24);
    if (!value) return;
    if (PSEUDO_CATEGORIES.includes(value) || value === '未分类') { notify('这个名称已被系统分类使用'); return; }
    if (!library.categories.includes(value)) library.categories.push(value);
    await saveLibrary(); render();
  }
  async function deleteCategory(name) {
    if (!name || DEFAULT_CATEGORIES.includes(name) || name === '未分类') return;
    if (!confirm(`删除分类「${name}」？图片不会删除；如果某张图片没有其他分类，会自动转入「其他」。`)) return;
    library.categories = library.categories.filter(x => x !== name);
    library.items.forEach(item => { item.categories = item.categories.filter(x => x !== name); if (!item.categories.length) item.categories = ['其他']; item.category = item.categories[0]; });
    if (activeCategory === name) activeCategory = '全部';
    await saveLibrary(); render();
  }
  async function setPackageCover(stickerId) {
    const item = library.items.find(x => x.id === String(stickerId));
    const pack = item && library.packages.find(x => x.id === item.packageId);
    if (!item || !pack) return;
    pack.coverStickerId = item.id;
    await saveLibrary();
    notify('表情包封面已更新');
  }
  async function removeSticker(id) {
    const item = library.items.find(x => x.id === String(id)); if (!item || item.builtIn) return;
    if (!confirm(`从表情包库移除「${item.name}」？已经发送到聊天里的历史消息不会被删除。`)) return;
    library.items = library.items.filter(x => x.id !== item.id);
    library.packages.forEach(pack => { if (pack.coverStickerId === item.id) pack.coverStickerId = packageItems(pack.id)[0]?.id || ''; });
    library.recentIds = library.recentIds.filter(x => x !== item.id);
    await saveLibrary(); render();
  }
  async function renamePackage(id) {
    const pack = library.packages.find(x => x.id === String(id)); if (!pack || pack.builtIn) return;
    const name = prompt('修改表情包包名称：', pack.name);
    if (name == null) return;
    pack.name = String(name).trim().slice(0, 80) || pack.name;
    await saveLibrary(); render();
  }
  async function deletePackage(id) {
    const pack = library.packages.find(x => x.id === String(id)); if (!pack || pack.builtIn) return;
    if (!confirm(`删除表情包包「${pack.name}」及其中 ${packageItems(pack.id).length} 张收藏？已发送到聊天的历史消息仍会保留。`)) return;
    const removeIds = new Set(packageItems(pack.id).map(x => x.id));
    library.items = library.items.filter(x => x.packageId !== pack.id);
    library.packages = library.packages.filter(x => x.id !== pack.id);
    library.recentIds = library.recentIds.filter(x => !removeIds.has(x));
    if (activePackageId === pack.id) activePackageId = '';
    await saveLibrary(); render();
  }
  async function rememberUse(item) {
    library.recentIds = [item.id, ...library.recentIds.filter(x => x !== item.id)].slice(0, 40);
    item.lastUsedAt = Date.now();
    await saveLibrary(false);
  }
  async function getDimensions(id) {
    const item = library.items.find(x => x.id === String(id));
    if (item && item.width && item.height) return { width: item.width, height: item.height };
    if (item && item.builtIn && item.attachmentId == null) return { width: 512, height: 512 };
    if (item && isSafeRemoteImageUrl(item.remoteUrl)) return await new Promise(resolve => { const image = new Image(); image.onload = () => resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height }); image.onerror = () => resolve({ width: 0, height: 0 }); image.src = item.remoteUrl; });
    const record = await getAttachment(item?.attachmentId ?? id);
    if (!record?.blob) return { width: 0, height: 0 };
    const url = URL.createObjectURL(record.blob);
    try {
      const dimensions = await new Promise((resolve, reject) => {
        const img = new Image(); img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height }); img.onerror = () => reject(new Error('无法读取表情包尺寸')); img.src = url;
      });
      if (item) { item.width = dimensions.width; item.height = dimensions.height; await saveLibrary(false); }
      return dimensions;
    } finally { URL.revokeObjectURL(url); }
  }
  async function sendSticker(id) {
    const key = String(id || '');
    if (!key || sendingStickerIds.has(key)) return;
    const item = library.items.find(x => x.id === key);
    if (!item || item.builtIn || String(item.packageId || '') === BUILTIN_PACK_ID || OFFICIAL_STICKER_ID_RE.test(String(item.id || ''))) return;
    sendingStickerIds.add(key);
    try {
      if (item.attachmentId == null && !isSafeRemoteImageUrl(item.remoteUrl)) return;
      const callback = sendCallback;
      if (typeof callback !== 'function' && typeof window.LRChatInteractionV11?.sendStickerForSingle !== 'function') { notify('聊天消息模块尚未就绪'); return; }
      let mode = 'bubble';
      try { const d = await getDimensions(item.id); mode = d.width && d.height && Math.max(d.width, d.height) <= 640 && d.width * d.height <= 409600 ? 'compact' : 'bubble'; } catch (_) {}
      await rememberUse(item);
      const message = {
        role: 'user', kind: 'sticker', attachmentId: item.attachmentId ?? null, remoteUrl: item.remoteUrl || '', stickerId: item.id,
        stickerPackageId: item.packageId, stickerCategories: item.categories.slice(), stickerCategory: item.category || item.categories[0] || '未分类',
        stickerDisplayMode: mode, text: '[表情包：' + (item.categories || []).join(' / ') + ']'
      };
      // Deliver through exactly one route. A provided group callback takes precedence.
      if (typeof callback === 'function') callback(message);
      else window.LRChatInteractionV11.sendStickerForSingle(message);
      close();
    } finally {
      sendingStickerIds.delete(key);
    }
  }

  function addImageSignature(bytes) {
    if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes.length >= 6 && String.fromCharCode(...bytes.subarray(0, 3)) === 'GIF') return 'image/gif';
    if (bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return 'image/webp';
    return '';
  }
  function crc32(bytes) {
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) { crc ^= bytes[i]; for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
    return (crc ^ -1) >>> 0;
  }
  function zipNameVisible(name) {
    const parts = name.replace(/\\/g, '/').split('/').filter(Boolean);
    if (!parts.length || name.endsWith('/')) return false;
    if (parts.some(part => part.startsWith('.') || part === '__MACOSX' || part === 'Thumbs.db' || part === 'desktop.ini')) return false;
    return /\.(png|jpe?g|gif|webp)$/i.test(parts[parts.length - 1]);
  }
  async function inflateRaw(bytes) {
    if (typeof DecompressionStream !== 'function') throw new Error('当前浏览器不支持 ZIP 解压，请使用较新的 Chrome 浏览器');
    let stream;
    try { stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); }
    catch (error) { throw new Error('当前浏览器不支持 ZIP 的 DEFLATE 压缩格式'); }
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function extractZip(file) {
    if (file.size > MAX_ZIP_BYTES) throw new Error('ZIP 文件超过 180 MB，为避免手机内存不足，请拆分后导入');
    const buffer = await file.arrayBuffer(), view = new DataView(buffer), bytes = new Uint8Array(buffer);
    const min = Math.max(0, bytes.length - 65557); let eocd = -1;
    for (let i = bytes.length - 22; i >= min; i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('无法读取 ZIP 目录：文件可能损坏或格式不受支持');
    const disk = view.getUint16(eocd + 4, true), cdDisk = view.getUint16(eocd + 6, true), entries = view.getUint16(eocd + 10, true), cdOffset = view.getUint32(eocd + 16, true);
    if (disk || cdDisk || entries === 0xffff || cdOffset === 0xffffffff) throw new Error('暂不支持分卷 ZIP 或 ZIP64 压缩包');
    const decoder = new TextDecoder('utf-8'); let offset = cdOffset; const extracted = []; let totalImageBytes = 0;
    for (let i = 0; i < entries; i++) {
      if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) throw new Error('ZIP 文件目录不完整');
      const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true), crc = view.getUint32(offset + 16, true);
      const compressedSize = view.getUint32(offset + 20, true), uncompressedSize = view.getUint32(offset + 24, true);
      const nameLength = view.getUint16(offset + 28, true), extraLength = view.getUint16(offset + 30, true), commentLength = view.getUint16(offset + 32, true), localOffset = view.getUint32(offset + 42, true);
      const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLength);
      const name = decoder.decode(nameBytes);
      offset += 46 + nameLength + extraLength + commentLength;
      if ((flags & 1) || !zipNameVisible(name)) continue;
      if (uncompressedSize > MAX_IMAGE_BYTES) continue;
      if (compressedSize && uncompressedSize / compressedSize > 250) continue;
      if (method !== 0 && method !== 8) continue;
      if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) continue;
      const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength, dataEnd = dataStart + compressedSize;
      if (dataStart < 0 || dataEnd > bytes.length) continue;
      const compressed = bytes.subarray(dataStart, dataEnd);
      let content;
      try { content = method === 0 ? compressed.slice() : await inflateRaw(compressed); } catch (error) { if (method === 8) throw error; continue; }
      if (uncompressedSize && content.length !== uncompressedSize) continue;
      if (crc32(content) !== crc) continue;
      const mime = addImageSignature(content); if (!mime) continue;
      const filename = name.replace(/\\/g, '/').split('/').pop();
      extracted.push(new File([content], filename, { type: mime, lastModified: Date.now() }));
    }
    return extracted;
  }
  async function importFiles(files, packageName, sourceName) {
    const bridge = window.LRChatInteractionV11;
    if (!bridge?.saveAttachment) throw new Error('聊天图片储存模块尚未加载，请刷新页面后重试');
    const pack = { id: uid('sticker-pack'), name: String(packageName || '我的表情包').slice(0, 80), sourceName: String(sourceName || ''), createdAt: Date.now(), coverStickerId: '' };
    library.packages.unshift(pack);
    let saved = 0, failed = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setStatus(`正在导入图片 ${i + 1}/${files.length}…`);
      try {
        const attachmentId = await bridge.saveAttachment(file);
        const item = { id: String(attachmentId), attachmentId, packageId: pack.id, name: file.name.replace(/\.[^.]+$/, '').slice(0, 100) || '表情包', categories: ['未分类'], category: '未分类', mime: file.type, createdAt: Date.now() };
        library.items.push(item); saved++;
        if (!pack.coverStickerId) pack.coverStickerId = item.id;
      } catch (error) { failed++; console.warn('[LOVE RECORD] sticker image import failed', file.name, error); }
    }
    if (!saved) { library.packages = library.packages.filter(x => x.id !== pack.id); throw new Error('没有成功导入图片，请检查 ZIP 内容和浏览器储存空间'); }
    if (!await saveLibrary()) throw new Error('图片已写入，但表情包清单保存失败；请先检查浏览器空间，再重试备份');
    activeView = 'stickers'; activePackageId = pack.id; activeCategory = '全部'; manageMode = true;
    await render();
    setStatus(`已导入 ${saved} 张${failed ? `，${failed} 张未能保存` : ''}。新图片默认归入「未分类」，可逐张设置多个分类。`);
    notify(`表情包包已创建：${pack.name} · ${saved} 张`);
  }
  async function onZipSelected(event) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file || importing) return;
    importing = true; ensureModal(); setStatus('正在读取 ZIP 压缩包…');
    try {
      const files = await extractZip(file);
      if (!files.length) throw new Error('ZIP 中没有找到有效的 PNG、JPG、WEBP 或 GIF 图片');
      const defaultName = file.name.replace(/\.zip$/i, '').trim() || '我的表情包';
      const packName = prompt('为这组表情包命名：', defaultName);
      if (packName == null) { setStatus('已取消导入'); return; }
      await importFiles(files, packName.trim() || defaultName, file.name);
    } catch (error) { console.error('[LOVE RECORD] ZIP import failed', error); setStatus(error.message || 'ZIP 导入失败'); notify('ZIP 导入失败：' + (error.message || '请检查压缩包')); }
    finally { importing = false; }
  }

  function normalizeDocxPath(path) {
    const parts = String(path || '').replace(/\\/g, '/').split('/');
    const out = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') out.pop();
      else out.push(part);
    }
    return out.join('/');
  }
  function docxRelationshipTarget(target) {
    const value = String(target || '').trim();
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith('/')) return normalizeDocxPath(value.slice(1));
    return normalizeDocxPath('word/' + value);
  }
  function cleanDocxLabel(text) {
    return String(text || '')
      .replace(/https?:\/\/[^\s<>"']+/gi, '')
      .replace(/[\t\r\n]+/g, ' ')
      .replace(/^[\s:：|｜·•—–-]+|[\s:：|｜·•—–-]+$/g, '')
      .trim()
      .slice(0, 100);
  }
  function extractDocxUrls(text) {
    const matches = String(text || '').match(/https?:\/\/[^\s<>"'，。；、]+/gi) || [];
    return [...new Set(matches.map(value => value.replace(/[),.;!?\]】））》」』]+$/g, '').trim()).filter(isSafeRemoteImageUrl))];
  }
  async function readDocxEntries(file) {
    if (file.size > 40 * 1024 * 1024) throw new Error('DOCX 文件超过 40 MB，请先压缩图片或拆分文档');
    const buffer = await file.arrayBuffer(), bytes = new Uint8Array(buffer), view = new DataView(buffer);
    const min = Math.max(0, bytes.length - 65557);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= min; i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('无法读取 DOCX 文件目录；请确认它是标准 .docx 文件，而不是旧版 .doc');
    const disk = view.getUint16(eocd + 4, true), cdDisk = view.getUint16(eocd + 6, true);
    const entries = view.getUint16(eocd + 10, true), cdOffset = view.getUint32(eocd + 16, true);
    if (disk || cdDisk || entries === 0xffff || cdOffset === 0xffffffff) throw new Error('暂不支持分卷或 ZIP64 格式的 DOCX');
    const decoder = new TextDecoder('utf-8'), extracted = new Map();
    let offset = cdOffset, total = 0;
    for (let i = 0; i < entries; i++) {
      if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) throw new Error('DOCX 压缩包目录不完整');
      const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true);
      const crc = view.getUint32(offset + 16, true), compressedSize = view.getUint32(offset + 20, true);
      const uncompressedSize = view.getUint32(offset + 24, true), nameLength = view.getUint16(offset + 28, true);
      const extraLength = view.getUint16(offset + 30, true), commentLength = view.getUint16(offset + 32, true);
      const localOffset = view.getUint32(offset + 42, true);
      const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
      offset += 46 + nameLength + extraLength + commentLength;
      const isTarget = name === 'word/document.xml' || name === 'word/_rels/document.xml.rels' || /^word\/media\/[^/]+\.(?:png|jpe?g|gif|webp)$/i.test(name);
      if (!isTarget || (flags & 1) || uncompressedSize > 25 * 1024 * 1024 || (compressedSize && uncompressedSize / compressedSize > 250)) continue;
      if (method !== 0 && method !== 8) continue;
      if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) continue;
      const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLength + localExtraLength, end = start + compressedSize;
      if (start < 0 || end > bytes.length) continue;
      const compressed = bytes.subarray(start, end);
      let content;
      if (method === 0) content = compressed.slice();
      else content = await inflateRaw(compressed);
      if (uncompressedSize && content.length !== uncompressedSize) continue;
      if (crc32(content) !== crc) continue;
      total += content.length;
      if (total > 100 * 1024 * 1024) throw new Error('DOCX 解压后的内容超过 100 MB，请拆分文档');
      extracted.set(name, content);
    }
    if (!extracted.has('word/document.xml')) throw new Error('DOCX 中缺少 Word 正文，请检查文件是否损坏');
    return extracted;
  }
  async function extractDocxStickerRecords(file) {
    const entries = await readDocxEntries(file);
    const decoder = new TextDecoder('utf-8');
    const documentXml = new DOMParser().parseFromString(decoder.decode(entries.get('word/document.xml')), 'application/xml');
    if (documentXml.getElementsByTagName('parsererror').length) throw new Error('无法解析 DOCX 正文 XML');
    const relsXml = entries.has('word/_rels/document.xml.rels')
      ? new DOMParser().parseFromString(decoder.decode(entries.get('word/_rels/document.xml.rels')), 'application/xml')
      : null;
    if (relsXml && relsXml.getElementsByTagName('parsererror').length) throw new Error('无法解析 DOCX 图片关系表');
    const relationships = new Map();
    if (relsXml) {
      [...relsXml.getElementsByTagName('*')].filter(node => node.localName === 'Relationship').forEach(node => {
        const id = node.getAttribute('Id') || '';
        const target = node.getAttribute('Target') || '';
        const mode = node.getAttribute('TargetMode') || '';
        if (id && target) relationships.set(id, { target, mode, resolved: mode === 'External' ? target : docxRelationshipTarget(target) });
      });
    }
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
    const paragraphs = [...documentXml.getElementsByTagNameNS(W, 'p')];
    const records = [], usedMedia = new Set(), usedUrls = new Set();
    for (const paragraph of paragraphs) {
      const text = [...paragraph.getElementsByTagNameNS(W, 't')].map(node => node.textContent || '').join('');
      const relationIds = new Set();
      [...paragraph.getElementsByTagNameNS('*', 'hyperlink')].forEach(node => {
        const id = node.getAttributeNS(R, 'id') || node.getAttribute('r:id');
        if (id) relationIds.add(id);
      });
      const imageNodes = [...paragraph.getElementsByTagNameNS(A, 'blip')];
      imageNodes.forEach(node => {
        const id = node.getAttributeNS(R, 'embed') || node.getAttribute('r:embed') || node.getAttributeNS(R, 'link') || node.getAttribute('r:link');
        if (id) relationIds.add(id);
      });
      const relations = [...relationIds].map(id => relationships.get(id)).filter(Boolean);
      const label = cleanDocxLabel(text);
      const embedded = [];
      const remote = [];
      for (const relation of relations) {
        if (relation.mode === 'External' || /^https?:\/\//i.test(relation.resolved)) {
          if (isSafeRemoteImageUrl(relation.resolved)) remote.push(relation.resolved);
        } else if (entries.has(relation.resolved)) {
          embedded.push(relation.resolved);
        }
      }
      // Some Word files store the URL as ordinary visible text rather than a hyperlink relationship.
      extractDocxUrls(text).forEach(url => remote.push(url));
      let localIndex = 0;
      for (const path of [...new Set(embedded)]) {
        const content = entries.get(path);
        const mime = addImageSignature(content);
        if (!mime || usedMedia.has(path)) continue;
        usedMedia.add(path);
        const filename = path.split('/').pop() || ('sticker-' + (records.length + 1) + '.png');
        const name = label || filename.replace(/\.[^.]+$/, '');
        records.push({ name: name.slice(0, 100), file: new File([content], filename, { type: mime, lastModified: Date.now() }) });
        localIndex++;
      }
      if (!localIndex) {
        for (const url of [...new Set(remote)]) {
          if (usedUrls.has(url)) continue;
          usedUrls.add(url);
          const filename = url.split('/').pop().split(/[?#]/)[0] || '';
          let decodedName = filename.replace(/\.[^.]+$/, '');
          try { decodedName = decodeURIComponent(decodedName); } catch (_) {}
          const name = label || decodedName.slice(0, 100) || ('表情包 ' + (records.length + 1));
          records.push({ name, remoteUrl: url });
        }
      }
      if (records.length > 300) throw new Error('一个 DOCX 最多导入 300 张表情，请拆分文档');
    }
    // Include Word-embedded pictures even if the document's paragraph structure did not expose their relationship.
    for (const [path, content] of entries) {
      if (!/^word\/media\//i.test(path) || usedMedia.has(path)) continue;
      const mime = addImageSignature(content);
      if (!mime) continue;
      usedMedia.add(path);
      const filename = path.split('/').pop();
      records.push({ name: filename.replace(/\.[^.]+$/, '').slice(0, 100), file: new File([content], filename, { type: mime, lastModified: Date.now() }) });
      if (records.length > 300) throw new Error('一个 DOCX 最多导入 300 张表情，请拆分文档');
    }
    return records;
  }
  async function importDocxRecords(records, packageName, sourceName) {
    const bridge = window.LRChatInteractionV11;
    if (!bridge?.saveAttachment) throw new Error('聊天图片储存模块尚未加载，请刷新页面后重试');
    const pack = { id: uid('sticker-pack'), name: String(packageName || '我的表情包').slice(0, 80), sourceName: String(sourceName || ''), createdAt: Date.now(), coverStickerId: '' };
    library.packages.unshift(pack);
    let saved = 0, failed = 0, localCount = 0, remoteCount = 0;
    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      setStatus(`正在导入表情 ${i + 1}/${records.length}…`);
      try {
        let item;
        if (record.file instanceof File) {
          const attachmentId = await bridge.saveAttachment(record.file);
          item = { id: String(attachmentId), attachmentId, remoteUrl: '', mime: record.file.type, name: record.name || '表情包', categories: ['未分类'], category: '未分类', packageId: pack.id, createdAt: Date.now() };
          localCount++;
        } else if (isSafeRemoteImageUrl(record.remoteUrl)) {
          item = { id: uid('sticker-url'), attachmentId: null, remoteUrl: record.remoteUrl, mime: 'image/*', name: record.name || '表情包', categories: ['未分类'], category: '未分类', packageId: pack.id, createdAt: Date.now() };
          remoteCount++;
        } else continue;
        library.items.push(item);
        saved++;
        if (!pack.coverStickerId) pack.coverStickerId = item.id;
      } catch (error) {
        failed++;
        console.warn('[LOVE RECORD] DOCX sticker import failed', record.name, error);
      }
    }
    if (!saved) {
      library.packages = library.packages.filter(item => item.id !== pack.id);
      throw new Error('DOCX 中没有可导入的图片或 https 图片链接。支持 Word 内嵌 PNG/JPG/GIF/WEBP，以及每行「表情名称：图片 URL」的清单');
    }
    if (!await saveLibrary()) throw new Error('表情已经写入，但表情包清单保存失败；请检查浏览器空间后再试');
    activeView = 'stickers'; activePackageId = pack.id; activeCategory = '全部'; manageMode = true;
    await render();
    const summary = `已导入 ${saved} 张：本地图片 ${localCount} 张，外链图片 ${remoteCount} 张${failed ? `，${failed} 张失败` : ''}。新图片默认归入「未分类」。`;
    setStatus(summary);
    notify(`表情包包已创建：${pack.name} · ${saved} 张`);
  }
  async function onDocxSelected(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || importing) return;
    importing = true; ensureModal(); setStatus('正在读取 Word 文档…');
    try {
      const records = await extractDocxStickerRecords(file);
      if (!records.length) throw new Error('没有在 DOCX 中找到内嵌图片或 https 图片链接');
      const defaultName = file.name.replace(/\.docx$/i, '').trim() || '我的表情包';
      const packName = prompt('为这组表情包命名：', defaultName);
      if (packName == null) { setStatus('已取消导入'); return; }
      await importDocxRecords(records, packName.trim() || defaultName, file.name);
    } catch (error) {
      console.error('[LOVE RECORD] DOCX import failed', error);
      setStatus(error.message || 'DOCX 导入失败');
      notify('DOCX 导入失败：' + (error.message || '请检查 Word 文件'));
    } finally {
      importing = false;
    }
  }

  async function onImagesSelected(event) {
    const files = [...(event.target.files || [])]; event.target.value = ''; if (!files.length || importing) return;
    if (!activePackageId) { notify('请先打开一个表情包包，再添加图片'); return; }
    const pack = library.packages.find(x => x.id === activePackageId); if (!pack) return;
    importing = true;
    try {
      const bridge = window.LRChatInteractionV11; if (!bridge?.saveAttachment) throw new Error('图片储存模块尚未加载');
      let saved = 0;
      for (const file of files) {
        if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) continue;
        const attachmentId = await bridge.saveAttachment(file);
        const item = { id: String(attachmentId), attachmentId, packageId: pack.id, name: file.name.replace(/\.[^.]+$/, '').slice(0, 100), categories: ['未分类'], category: '未分类', mime: file.type, createdAt: Date.now() };
        library.items.push(item); saved++; if (!pack.coverStickerId) pack.coverStickerId = item.id;
      }
      await saveLibrary(); await render(); setStatus(`已向「${pack.name}」添加 ${saved} 张图片，默认归入未分类。`);
    } catch (error) { notify('添加图片失败：' + error.message); }
    finally { importing = false; }
  }
  function open(onSend) {
    sendCallback = typeof onSend === 'function' ? onSend : null;
    ensureModal();
    loadLibrary().then(() => { activeView = 'stickers'; activeCategory = '全部'; activePackageId = ''; manageMode = false; render(); modal.hidden = false; }).catch(error => { console.error('[LOVE RECORD] sticker center load failed', error); notify('表情包中心打开失败：' + error.message); });
  }
  function close() { if (modal) modal.hidden = true; sendCallback = null; closeCategoryEditor(); }
  async function getAiItems() {
    await loadLibrary();
    return library.items.filter(item => !item.builtIn && String(item.packageId || '') !== BUILTIN_PACK_ID && !OFFICIAL_STICKER_ID_RE.test(String(item.id || ''))).map(item => ({ ...item, categories: Array.isArray(item.categories) ? item.categories.slice() : [item.category || '未分类'] }));
  }
  async function prepareAiSticker(id) {
    await loadLibrary();
    const item = library.items.find(entry => String(entry.id) === String(id));
    if (!item || item.builtIn || String(item.packageId || '') === BUILTIN_PACK_ID || OFFICIAL_STICKER_ID_RE.test(String(item.id || ''))) return null;
    if (item.attachmentId == null && !isSafeRemoteImageUrl(item.remoteUrl)) return null;
    let mode = 'bubble';
    try {
      const dimensions = await getDimensions(item.id);
      if (dimensions.width && dimensions.height && Math.max(dimensions.width, dimensions.height) <= 640 && dimensions.width * dimensions.height <= 409600) mode = 'compact';
    } catch (_) {}
    await rememberUse(item);
    return {
      id: String(item.id), attachmentId: item.attachmentId ?? null, remoteUrl: item.remoteUrl || '',
      packageId: item.packageId || '', categories: (item.categories || [item.category || '未分类']).slice(),
      category: item.category || item.categories?.[0] || '未分类', name: item.name || '表情包',
      stickerDisplayMode: mode
    };
  }
  window.LRStickerCenter = { open, reload: loadLibrary, getAiItems, prepareAiSticker, getAiStickerFrequency, getAiStickerFrequencyThreshold, shouldAutoSendAiSticker };
})();
