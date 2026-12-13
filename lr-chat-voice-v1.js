/* LOVE RECORD · MiniMax BYOK character voice messages
 * Character replies may interleave text bubbles and native voice-message bubbles.
 * Audio blobs are stored in this browser's IndexedDB; chat records keep only audio IDs.
 * BYOK requests are sent directly from this user's browser to MiniMax with their own key.
 */
(function () {
  'use strict';
  if (window.__lrChatVoiceV2) return;
  window.__lrChatVoiceV2 = true;

  const DB_NAME = 'lr-minimax-voice-config-v1';
  const DB_VERSION = 2;
  const CONFIG_STORE = 'config';
  const AUDIO_STORE = 'audio';
  const RECORD_KEY = 'minimax';
  const FALLBACK_STORAGE_KEY = 'lr-minimax-voice-config-v1:fallback';
  const SINGLE_CHAT_PERMISSION_KEY = 'lr-single-chat-voice-permissions-v1';
  const SAVED_KEY_MASK = '••••••••••••••••';
  const DEFAULTS = {
    apiKey: '', apiBase: 'https://api.minimax.io', ttsModel: 'speech-2.8-turbo', asrModel: 'asr-1.0',
    defaultVoiceId: 'male-qn-qingse', speed: 1, volume: 1, pitch: 0, autoSpeak: false, contactVoices: {}
  };
  let config = { ...DEFAULTS };
  let dbPromise = null;
  let configReady = Promise.resolve();
  let activeAudio = null;
  let activeAudioUrl = '';
  let activePlayButton = null;
  let contactVoiceSaveTimer = null;

  const $ = id => document.getElementById(id);
  const notify = message => {
    if (typeof window.toast === 'function') window.toast(message);
    else console.info('[LOVE RECORD voice]', message);
  };
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const clamp = (value, min, max, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  const makeId = prefix => prefix + '_' + (window.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10));

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('当前浏览器不支持 IndexedDB 本地储存'));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(CONFIG_STORE)) db.createObjectStore(CONFIG_STORE);
        if (!db.objectStoreNames.contains(AUDIO_STORE)) db.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('语音数据库打开失败'));
      request.onblocked = () => reject(new Error('语音数据库正在被其他页面占用，请关闭重复的 LOVE RECORD 页面后重试'));
    });
    return dbPromise;
  }
  function readFallbackConfig() {
    try { const raw = localStorage.getItem(FALLBACK_STORAGE_KEY); return raw ? JSON.parse(raw) : {}; }
    catch (error) { console.warn('[LOVE RECORD voice] fallback read failed', error); return {}; }
  }
  function normalizeConfig(value) {
    const v = value && typeof value === 'object' ? value : {};
    const base = String(v.apiBase || DEFAULTS.apiBase).trim().replace(/\/+$/, '');
    const safeBase = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(base) ? base : DEFAULTS.apiBase;
    const voices = v.contactVoices && typeof v.contactVoices === 'object' ? v.contactVoices : {};
    return {
      apiKey: String(v.apiKey || ''), apiBase: safeBase,
      ttsModel: ['speech-2.8-hd','speech-2.8-turbo','speech-2.6-hd','speech-2.6-turbo','speech-02-hd','speech-02-turbo'].includes(v.ttsModel) ? v.ttsModel : DEFAULTS.ttsModel,
      asrModel: 'asr-1.0', defaultVoiceId: String(v.defaultVoiceId || DEFAULTS.defaultVoiceId).trim().slice(0, 120),
      speed: clamp(v.speed, 0.5, 2, 1), volume: clamp(v.volume, 0.1, 2, 1), pitch: clamp(v.pitch, -12, 12, 0),
      autoSpeak: v.autoSpeak === true,
      contactVoices: Object.fromEntries(Object.entries(voices).map(([id, voice]) => [String(id), String(voice || '').trim().slice(0, 120)]).filter(([, voice]) => !!voice)),
      updatedAt: Number(v.updatedAt || 0)
    };
  }
  async function readConfig() {
    let indexedValue = null;
    try {
      const db = await openDb();
      indexedValue = await new Promise((resolve, reject) => {
        const req = db.transaction(CONFIG_STORE, 'readonly').objectStore(CONFIG_STORE).get(RECORD_KEY);
        req.onsuccess = () => resolve(req.result || {}); req.onerror = () => reject(req.error);
      });
    } catch (error) { console.warn('[LOVE RECORD voice] IndexedDB read failed; trying local fallback', error); }
    const fallbackValue = readFallbackConfig();
    const indexedTime = Number(indexedValue?.updatedAt || 0), fallbackTime = Number(fallbackValue?.updatedAt || 0);
    config = normalizeConfig(fallbackTime > indexedTime ? fallbackValue : (indexedValue || fallbackValue || {}));
    fillSettings(); updateVoiceStatus();
  }
  async function saveConfig() {
    config = normalizeConfig({ ...config, updatedAt: Date.now() });
    let indexedSaved = false, fallbackSaved = false, indexedError = null;
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(CONFIG_STORE, 'readwrite');
        tx.objectStore(CONFIG_STORE).put(config, RECORD_KEY);
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error || new Error('IndexedDB 事务失败')); tx.onabort = () => reject(tx.error || new Error('IndexedDB 事务中止'));
      });
      indexedSaved = true;
    } catch (error) { indexedError = error; console.warn('[LOVE RECORD voice] IndexedDB save failed', error); }
    if (indexedSaved) { try { localStorage.removeItem(FALLBACK_STORAGE_KEY); } catch (_) {} }
    else {
      try { localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(config)); fallbackSaved = true; }
      catch (error) { console.warn('[LOVE RECORD voice] fallback save failed', error); }
    }
    if (!indexedSaved && !fallbackSaved) throw new Error('浏览器拒绝保存语音设置。请退出无痕模式并允许本站使用储存空间。' + (indexedError?.message ? '（' + indexedError.message + '）' : ''));
    updateVoiceStatus(indexedSaved ? null : '已通过浏览器备用储存保存设置；建议允许本站使用 IndexedDB。');
  }
  function updateVoiceStatus(message) {
    const el = $('lrMiniMaxVoiceStatus'); if (!el) return;
    el.textContent = message || (config.apiKey ? '已保存 API Key · 仅保存在当前浏览器' : '尚未配置 MiniMax API Key');
    el.classList.toggle('is-ready', !!config.apiKey);
  }
  function contacts() {
    try { const bridge = window.LRGroupChatHost; return bridge && typeof bridge.getPeople === 'function' ? bridge.getPeople().filter(p => p && p.id != null) : []; }
    catch (_) { return []; }
  }
  function fillContactSelect() {
    const select = $('lrMiniMaxContactSelect'); if (!select) return;
    const current = select.value, items = contacts();
    select.innerHTML = '<option value="">选择聊天联系人…</option>' + items.map(p => `<option value="${esc(p.id)}">${esc(p.name || '未命名联系人')}</option>`).join('');
    if (items.some(p => String(p.id) === current)) select.value = current;
    syncContactVoiceInput();
  }
  function syncContactVoiceInput() {
    const select = $('lrMiniMaxContactSelect'), input = $('lrMiniMaxContactVoiceId');
    if (!select || !input) return;
    input.value = select.value ? (config.contactVoices[String(select.value)] || '') : '';
  }
  function fillSettings() {
    const base = $('lrMiniMaxApiBase'), model = $('lrMiniMaxTtsModel'), voice = $('lrMiniMaxDefaultVoice');
    const speed = $('lrMiniMaxSpeed'), volume = $('lrMiniMaxVolume'), pitch = $('lrMiniMaxPitch'), auto = $('lrMiniMaxAutoSpeak');
    if (base) base.value = config.apiBase; if (model) model.value = config.ttsModel; if (voice) voice.value = config.defaultVoiceId;
    if (speed) speed.value = String(config.speed); if (volume) volume.value = String(config.volume); if (pitch) pitch.value = String(config.pitch);
    if (auto) auto.checked = config.autoSpeak;
    const key = $('lrMiniMaxApiKey');
    if (key) { key.value = config.apiKey ? SAVED_KEY_MASK : ''; key.dataset.lrSavedMask = config.apiKey ? '1' : '0'; key.placeholder = config.apiKey ? '已保存 Key；点此输入可更换' : '粘贴你自己的 MiniMax API Key'; }
    const keyState = $('lrMiniMaxKeyState');
    if (keyState) keyState.textContent = config.apiKey ? 'API Key 已保存在本机 · 输入框以圆点遮罩显示' : '尚未保存 API Key';
    fillContactSelect();
  }
  async function saveFromForm() {
    await configReady;
    const key = $('lrMiniMaxApiKey'), fieldValue = String(key?.value || '').trim();
    const newKey = key?.dataset.lrSavedMask === '1' && fieldValue === SAVED_KEY_MASK ? '' : fieldValue;
    if (newKey) config.apiKey = newKey;
    const baseInput = String($('lrMiniMaxApiBase')?.value || DEFAULTS.apiBase).trim().replace(/\/+$/, '');
    if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(baseInput)) throw new Error('API Host 必须是 HTTPS 域名，例如 https://api.minimax.io');
    config.apiBase = baseInput;
    config.ttsModel = $('lrMiniMaxTtsModel')?.value || DEFAULTS.ttsModel;
    config.defaultVoiceId = String($('lrMiniMaxDefaultVoice')?.value || DEFAULTS.defaultVoiceId).trim();
    config.speed = clamp($('lrMiniMaxSpeed')?.value, 0.5, 2, 1); config.volume = clamp($('lrMiniMaxVolume')?.value, 0.1, 2, 1);
    config.pitch = clamp($('lrMiniMaxPitch')?.value, -12, 12, 0); config.autoSpeak = !!$('lrMiniMaxAutoSpeak')?.checked;
    if (!config.apiKey) throw new Error('请先粘贴自己的 MiniMax API Key，再保存语音设置');
    if (!config.defaultVoiceId) throw new Error('请填写默认音色 Voice ID');
    await saveConfig();
    if (key) { key.value = SAVED_KEY_MASK; key.dataset.lrSavedMask = '1'; key.placeholder = '已保存 Key；点此输入可更换'; }
    const keyState = $('lrMiniMaxKeyState'); if (keyState) keyState.textContent = 'API Key 已成功保存到本机 · 已用圆点遮罩';
    notify('MiniMax 语音设置已保存 ♡');
  }
  async function clearKey() {
    if (!config.apiKey) { notify('当前没有已保存的 API Key'); return; }
    if (!window.confirm('确定从当前浏览器删除 MiniMax API Key 吗？')) return;
    config.apiKey = ''; await saveConfig(); fillSettings(); notify('已清除本机保存的 MiniMax API Key');
  }
  async function saveContactVoice(silent = false) {
    const id = String($('lrMiniMaxContactSelect')?.value || '');
    if (!id) { if (!silent) throw new Error('请先选择一个聊天联系人'); return; }
    const voice = String($('lrMiniMaxContactVoiceId')?.value || '').trim();
    if (voice) config.contactVoices[id] = voice; else delete config.contactVoices[id];
    await saveConfig(); if (!silent) notify(voice ? '已保存该联系人的专属音色' : '已恢复该联系人使用默认音色');
  }
  function scheduleContactVoiceSave() {
    if (contactVoiceSaveTimer) clearTimeout(contactVoiceSaveTimer);
    contactVoiceSaveTimer = setTimeout(() => {
      contactVoiceSaveTimer = null;
      saveContactVoice(true).catch(error => notify('联系人音色保存失败：' + (error?.message || error)));
    }, 450);
  }
  function voiceFor(contactId) { return String(config.contactVoices[String(contactId)] || config.defaultVoiceId || DEFAULTS.defaultVoiceId).trim(); }
  function requireKey() { if (!config.apiKey) throw new Error('请先到「设置 → AI & API → MiniMax 语音」填写自己的 API Key'); }
  async function readResponse(response) {
    const raw = await response.text(); let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch (_) { throw new Error('MiniMax 返回了无法解析的内容：' + raw.slice(0, 160)); }
    if (!response.ok) {
      const message = data?.base_resp?.status_msg || data?.message || data?.detail || raw.slice(0, 180) || ('HTTP ' + response.status);
      throw new Error('MiniMax HTTP ' + response.status + '：' + message);
    }
    if (data?.base_resp && Number(data.base_resp.status_code) !== 0) throw new Error('MiniMax：' + (data.base_resp.status_msg || ('错误码 ' + data.base_resp.status_code)));
    return data;
  }
  function hexToBlob(hex, mime) {
    const clean = String(hex || '').replace(/\s+/g, '');
    if (!clean || clean.length % 2 || !/^[0-9a-f]+$/i.test(clean)) throw new Error('MiniMax 没有返回有效音频数据');
    const bytes = new Uint8Array(clean.length / 2);
    for (let i = 0; i < clean.length; i += 2) bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
    return new Blob([bytes], { type: mime || 'audio/mpeg' });
  }
  async function synthesize(text, contactId) {
    requireKey();
    const clean = String(text || '').trim();
    if (!clean) throw new Error('语音内容为空');
    if (clean.length > 3000) throw new Error('单条语音超过 3000 字符，请让角色拆成较短的语音消息');
    const response = await fetch(config.apiBase + '/v1/t2a_v2', {
      method: 'POST', cache: 'no-store',
      headers: { 'Authorization': 'Bearer ' + config.apiKey, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        model: config.ttsModel, text: clean, stream: false, output_format: 'hex', language_boost: 'auto',
        voice_setting: { voice_id: voiceFor(contactId), speed: config.speed, vol: config.volume, pitch: config.pitch },
        audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 }
      })
    });
    const data = await readResponse(response);
    const blob = hexToBlob(data?.data?.audio, 'audio/mpeg');
    const reportedDuration = Number(data?.extra_info?.audio_length || data?.data?.extra_info?.audio_length || 0);
    const durationMs = reportedDuration > 0 ? reportedDuration : Math.max(500, Math.round(blob.size * 8 / 128000 * 1000));
    return { blob, durationMs, traceId: String(data?.trace_id || '') };
  }
  async function storeAudioBlob(blob, meta = {}) {
    // Prefer the app's shared attachment database: the existing full-backup flow already exports it.
    const attachmentBridge = window.LRChatInteractionV11;
    if (typeof attachmentBridge?.saveAttachment === 'function') {
      const attachmentId = await attachmentBridge.saveAttachment(blob, { name: 'LOVE_RECORD-voice.mp3' });
      return { id: 'att:' + String(attachmentId), attachmentId, blob, durationMs: Number(meta.durationMs) || 0, createdAt: Date.now(), contactId: String(meta.contactId || ''), voiceText: String(meta.voiceText || '') };
    }
    // Fallback for an unusual startup order where the shared attachment bridge is unavailable.
    const db = await openDb(), id = makeId('voice');
    const record = { id, blob, mime: blob.type || 'audio/mpeg', durationMs: Number(meta.durationMs) || 0, createdAt: Date.now(), contactId: String(meta.contactId || ''), voiceText: String(meta.voiceText || '') };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).put(record);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error || new Error('语音文件本机保存失败')); tx.onabort = () => reject(tx.error || new Error('语音文件保存中断'));
    });
    return record;
  }
  async function getAudioRecord(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(AUDIO_STORE, 'readonly').objectStore(AUDIO_STORE).get(String(id || ''));
      req.onsuccess = () => resolve(req.result || null); req.onerror = () => reject(req.error || new Error('语音文件读取失败'));
    });
  }
  async function createVoiceMessage(text, contactId) {
    await configReady;
    const clean = cleanSpeechText(text);
    const result = await synthesize(clean, contactId);
    const record = await storeAudioBlob(result.blob, { durationMs: result.durationMs, contactId, voiceText: clean });
    return { kind: 'voice', voiceAudioId: record.id, voiceDurationMs: record.durationMs, voiceText: clean, text: '[语音消息]' };
  }
  function cleanSpeechText(value) {
    return String(value || '')
      .replace(/\[\[NARRATION\]\][\s\S]*?\[\[\/NARRATION\]\]/gi, '')
      .replace(/\[\[LR_[A-Z_]+:[^\]]+\]\]/g, '')
      .replace(/【\s*消息(?:真实)?时间\s*[：:][^】]*】/g, '')
      .replace(/\[\s*消息(?:真实)?时间\s*[：:][^\]]*\]/g, '')
      .replace(/^\s*消息(?:真实)?时间\s*[：:][^\r\n]*$/gm, '')
      .trim();
  }
  function splitVoiceSegments(value, forceVoice = false) {
    const raw = String(value == null ? '' : value).replace(/\r\n?/g, '\n');
    const hasExplicitVoiceMarkers = /\[\[LR_VOICE\]\][\s\S]*?\[\[\/LR_VOICE\]\]/i.test(raw);
    if (forceVoice && !hasExplicitVoiceMarkers) { const text = cleanSpeechText(raw); return text ? [{ kind: 'voice', text }] : []; }
    const out = [], re = /\[\[LR_VOICE\]\]([\s\S]*?)\[\[\/LR_VOICE\]\]/gi;
    let last = 0, match;
    while ((match = re.exec(raw))) {
      const before = cleanSpeechText(raw.slice(last, match.index));
      const spoken = cleanSpeechText(match[1]);
      if (before) out.push({ kind: 'text', text: before });
      if (spoken) out.push({ kind: 'voice', text: spoken });
      last = re.lastIndex;
    }
    const tail = cleanSpeechText(raw.slice(last));
    if (tail) out.push({ kind: 'text', text: tail });
    return out.length ? out : (cleanSpeechText(raw) ? [{ kind: 'text', text: cleanSpeechText(raw) }] : []);
  }
  async function buildSingleAssistantMessages(rawText, contactId, enabled) {
    await configReady;
    const segments = splitVoiceSegments(rawText);
    if (!enabled) return [{ role: 'assistant', text: segments.map(s => s.text).join('\n\n'), at: Date.now() }].filter(m => m.text);
    const out = [], voiceBatchId = makeId('voice_reply'); let voiceCount = 0, failure = '';
    for (const segment of segments) {
      if (segment.kind === 'voice' && voiceCount < 1 && config.apiKey) {
        try {
          const payload = await createVoiceMessage(segment.text, contactId);
          out.push({ role: 'assistant', ...payload, voiceBatchId, at: Date.now() }); voiceCount++;
        } catch (error) {
          failure = failure || String(error?.message || error);
          out.push({ role: 'assistant', text: segment.text, voiceBatchId, at: Date.now() });
        }
      } else {
        out.push({ role: 'assistant', text: segment.text, voiceBatchId, at: Date.now() });
        if (segment.kind === 'voice' && !config.apiKey) failure = failure || '尚未配置 MiniMax API Key';
      }
    }
    return { messages: out, voiceFailure: failure };
  }
  function formatDuration(durationMs) {
    const seconds = Math.max(0, Math.round((Number(durationMs) || 0) / 1000));
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  function renderVoicePlayer(audioId, durationMs) {
    if (!audioId) return '<span class="lr-voice-file-missing">语音文件不可用</span>';
    return `<button type="button" class="lr-voice-player" data-lr-voice-audio-id="${esc(audioId)}" aria-label="播放角色语音"><span class="lr-voice-play-icon">▶</span><span class="lr-voice-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="lr-voice-player-label">语音消息</span><span class="lr-voice-duration">${formatDuration(durationMs)}</span></button>`;
  }
  function resetPlayerButton(button) {
    if (!button) return;
    button.disabled = false; button.classList.remove('is-playing');
    const icon = button.querySelector('.lr-voice-play-icon'); if (icon) icon.textContent = '▶';
    const label = button.querySelector('.lr-voice-player-label'); if (label) label.textContent = '语音消息';
  }
  function stopPlayback() {
    if (activeAudio) { activeAudio.pause(); activeAudio.src = ''; activeAudio = null; }
    if (activeAudioUrl) { URL.revokeObjectURL(activeAudioUrl); activeAudioUrl = ''; }
    resetPlayerButton(activePlayButton); activePlayButton = null;
  }
  async function playBlob(blob, button) {
    stopPlayback();
    const url = URL.createObjectURL(blob), audio = new Audio(url);
    activeAudioUrl = url; activeAudio = audio; activePlayButton = button || null;
    if (button) {
      button.classList.add('is-playing'); button.disabled = false;
      const icon = button.querySelector('.lr-voice-play-icon'); if (icon) icon.textContent = 'Ⅱ';
      const label = button.querySelector('.lr-voice-player-label'); if (label) label.textContent = '正在播放';
    }
    const finish = () => {
      if (activeAudio === audio) activeAudio = null;
      try { audio.pause(); } catch (_) {}
      URL.revokeObjectURL(url); if (activeAudioUrl === url) activeAudioUrl = '';
      if (activePlayButton === button) activePlayButton = null;
      resetPlayerButton(button);
    };
    audio.addEventListener('ended', finish, { once: true }); audio.addEventListener('error', finish, { once: true });
    try { await audio.play(); } catch (error) { finish(); throw new Error('浏览器无法播放语音：' + (error?.message || '请重试')); }
  }
  async function playStoredVoice(audioId, button) {
    if (activeAudio && activePlayButton === button) { stopPlayback(); return; }
    try {
      button.disabled = true;
      let blob = null;
      if (String(audioId || '').startsWith('att:')) {
        blob = await window.LRChatInteractionV11?.loadAttachmentBlob?.(String(audioId).slice(4));
      } else {
        const record = await getAudioRecord(audioId); blob = record?.blob || null;
      }
      if (!blob) throw new Error('找不到这段语音文件。请确认仍在生成它的浏览器，或从包含语音附件的完整备份恢复。');
      await playBlob(blob, button);
    } catch (error) { resetPlayerButton(button); notify('语音播放失败：' + (error?.message || error)); }
  }
  function readSingleChatPermissions() {
    try { const raw = localStorage.getItem(SINGLE_CHAT_PERMISSION_KEY), value = raw ? JSON.parse(raw) : {}; return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; }
    catch (error) { console.warn('[LOVE RECORD voice] single permission read failed', error); return {}; }
  }
  function singleChatVoiceAllowed(contactId) {
    const id = String(contactId || ''); if (!id) return false;
    const meta = window.LRGroupChatHost?.getChatMeta?.(id);
    if (typeof meta?.allowVoiceMessages === 'boolean') return meta.allowVoiceMessages;
    const permissions = readSingleChatPermissions();
    return Object.prototype.hasOwnProperty.call(permissions, id) && permissions[id] === true;
  }
  function setChatVoicePermission(contactId, allowed) {
    const id = String(contactId || ''); if (!id) throw new Error('没有选择聊天联系人');
    const permissions = readSingleChatPermissions(); permissions[id] = allowed === true;
    try { localStorage.setItem(SINGLE_CHAT_PERMISSION_KEY, JSON.stringify(permissions)); }
    catch (error) { console.warn('[LOVE RECORD voice] permission mirror save failed; contact metadata is canonical', error); }
    return permissions[id];
  }
  async function testVoice() {
    try {
      await saveFromForm();
      const button = $('lrMiniMaxTestVoice'); if (button) { button.disabled = true; button.textContent = '正在测试…'; }
      const result = await synthesize('你好，这是一段 MiniMax 语音连接测试。', '');
      await playBlob(result.blob, null); notify('MiniMax 语音合成成功 ♡');
    } catch (error) { notify('测试失败：' + (error?.message || error)); }
    finally { const button = $('lrMiniMaxTestVoice'); if (button) { button.disabled = false; button.textContent = '试听并测试连接'; } }
  }
  function setupSettingsAccordions() {
    const wrap = (card, title, subtitle, id) => {
      if (!card || card.querySelector(':scope > details.lr-settings-fold')) return;
      const details = document.createElement('details'); details.className = 'lr-settings-fold'; details.id = id; details.open = false;
      const summary = document.createElement('summary');
      summary.innerHTML = '<span class="lr-settings-fold-icon">⌄</span><span class="lr-settings-fold-copy"><strong>' + esc(title) + '</strong><small>' + esc(subtitle) + '</small></span><span class="lr-settings-fold-state">展开</span>';
      const content = document.createElement('div'); content.className = 'lr-settings-fold-content';
      while (card.firstChild) content.appendChild(card.firstChild);
      details.append(summary, content); card.appendChild(details);
      details.addEventListener('toggle', () => { const state = details.querySelector('.lr-settings-fold-state'); if (state) state.textContent = details.open ? '收起' : '展开'; });
    };
    wrap($('apiCard'), '聊天 API 设置', '聊天模型 · API 站点 · 模型温度', 'lrChatApiFold');
    wrap($('lrMiniMaxVoiceCard'), 'MiniMax 语音 API', '角色语音生成 · 联系人专属音色', 'lrMiniMaxVoiceFold');
  }
  function bindSettings() {
    const root = $('settingsAI'); if (!root || root.dataset.lrMiniMaxBound) return;
    root.dataset.lrMiniMaxBound = '1';
    $('lrMiniMaxSave')?.addEventListener('click', async () => {
      const button = $('lrMiniMaxSave');
      try { if (button) { button.disabled = true; button.textContent = '保存中…'; } await saveFromForm(); }
      catch (error) { notify('保存失败：' + (error?.message || error)); }
      finally { if (button) { button.disabled = false; button.textContent = '保存语音设置'; } }
    });
    $('lrMiniMaxClearKey')?.addEventListener('click', clearKey);
    const keyInput = $('lrMiniMaxApiKey');
    keyInput?.addEventListener('focus', () => { if (keyInput.dataset.lrSavedMask === '1' && keyInput.value === SAVED_KEY_MASK) { keyInput.value = ''; keyInput.dataset.lrSavedMask = '0'; keyInput.placeholder = '粘贴新的 MiniMax API Key'; } });
    keyInput?.addEventListener('input', () => { keyInput.dataset.lrSavedMask = '0'; });
    keyInput?.addEventListener('blur', () => { if (!keyInput.value.trim() && config.apiKey) { keyInput.value = SAVED_KEY_MASK; keyInput.dataset.lrSavedMask = '1'; keyInput.placeholder = '已保存 Key；点此输入可更换'; } });
    $('lrMiniMaxTestVoice')?.addEventListener('click', testVoice);
    $('lrMiniMaxContactSelect')?.addEventListener('change', syncContactVoiceInput);
    $('lrMiniMaxContactVoiceId')?.addEventListener('input', scheduleContactVoiceSave);
    ['change', 'blur'].forEach(type => $('lrMiniMaxContactVoiceId')?.addEventListener(type, () => {
      if (contactVoiceSaveTimer) clearTimeout(contactVoiceSaveTimer); contactVoiceSaveTimer = null;
      saveContactVoice(true).catch(error => notify('联系人音色保存失败：' + (error?.message || error)));
    }));
    [['lrMiniMaxSpeed','lrMiniMaxSpeedValue',v => Number(v).toFixed(1) + '×'],['lrMiniMaxVolume','lrMiniMaxVolumeValue',v => Number(v).toFixed(1)],['lrMiniMaxPitch','lrMiniMaxPitchValue',v => String(v)]].forEach(([inputId, outputId, format]) => {
      const input = $(inputId), output = $(outputId); if (input && output) input.addEventListener('input', () => { output.textContent = format(input.value); });
    });
    $('lrMiniMaxSaveContactVoice')?.addEventListener('click', async () => { try { await saveContactVoice(); } catch (error) { notify(error?.message || error); } });
    root.addEventListener('focusin', event => { if (event.target?.id === 'lrMiniMaxContactSelect') fillContactSelect(); });
  }
  function injectStyles() {
    if ($('lrChatVoiceStyles')) return;
    const style = document.createElement('style'); style.id = 'lrChatVoiceStyles';
    style.textContent = `
      #settingsAI #apiCard{padding:0!important;overflow:hidden}
      #chatSettingsScreen .lr-settings-accordion-body>.lr-chat-voice-setting-card{margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}
      #chatSettingsScreen .lr-chat-voice-setting-toggle{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:0!important;color:var(--ink,#574b60)}
      #chatSettingsScreen .lr-chat-voice-setting-toggle span{display:grid;gap:5px;flex:1;min-width:0}
      #chatSettingsScreen .lr-chat-voice-setting-toggle strong{font-size:13px;font-weight:600}
      #chatSettingsScreen .lr-chat-voice-setting-toggle small{font-size:11px;line-height:1.6;color:var(--muted,#92859a)}
      #chatSettingsScreen .lr-chat-voice-setting-toggle input{width:44px;height:25px;min-width:44px;appearance:none;-webkit-appearance:none;border:0;border-radius:99px;background:#d8d0dc;position:relative;cursor:pointer;flex:none}
      #chatSettingsScreen .lr-chat-voice-setting-toggle input:after{content:'';position:absolute;width:19px;height:19px;left:3px;top:3px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0002;transition:transform .2s}
      #chatSettingsScreen .lr-chat-voice-setting-toggle input:checked{background:var(--lr-accent,#b79bc7)}
      #chatSettingsScreen .lr-chat-voice-setting-toggle input:checked:after{transform:translateX(19px)}
      #settingsAI .lr-settings-fold{width:100%}
      #settingsAI .lr-settings-fold>summary{list-style:none;display:flex;align-items:center;gap:12px;min-height:70px;padding:15px 17px;cursor:pointer;user-select:none}
      #settingsAI .lr-settings-fold>summary::-webkit-details-marker{display:none}
      #settingsAI .lr-settings-fold-icon{width:34px;height:34px;display:grid;place-items:center;border-radius:12px;background:var(--lr-accent-soft,rgba(167,141,184,.13));color:var(--lr-accent,#a78db8);font-size:20px;transform:rotate(-90deg);transition:transform .2s}
      #settingsAI .lr-settings-fold[open]>summary .lr-settings-fold-icon{transform:rotate(0)}
      #settingsAI .lr-settings-fold-copy{display:grid;gap:4px;flex:1;min-width:0}
      #settingsAI .lr-settings-fold-copy strong{font-size:13px;font-weight:600;color:var(--ink,#302b33)}
      #settingsAI .lr-settings-fold-copy small{font-size:10px;color:var(--muted,#8f8792)}
      #settingsAI .lr-settings-fold-state{font-size:10px;color:var(--lr-accent,#a78db8)}
      #settingsAI .lr-settings-fold-content{padding:0 17px 17px}
      #settingsAI #lrMiniMaxVoiceCard{padding:0!important;overflow:hidden}
      #settingsAI #lrMiniMaxVoiceCard>.lr-settings-fold>summary{padding:15px 17px}
      #settingsAI .lr-minimax-card{margin-top:15px;padding:17px;border:1px solid var(--line,#e2dce4);border-radius:22px;background:var(--card,#fff);color:var(--ink,#302b33)}
      #settingsAI .lr-minimax-eyebrow{font-size:10px;letter-spacing:2px;color:var(--lr-accent,#a78db8);margin-bottom:7px}
      #settingsAI .lr-minimax-card h3{margin:0 0 7px;font-size:16px}
      #settingsAI .lr-minimax-card .lr-minimax-description{font-size:11px;line-height:1.75;color:var(--muted,#8f8792);margin:0 0 13px}
      #settingsAI .lr-minimax-card label{display:block;font-size:11px;color:var(--muted,#8f8792);margin:12px 0 6px}
      #settingsAI .lr-minimax-card input:not([type=checkbox]),#settingsAI .lr-minimax-card select{width:100%;min-height:42px;padding:10px 12px;border:1px solid var(--line,#e2dce4);border-radius:13px;background:var(--bg,#f7f3f9);color:var(--ink,#302b33);font:inherit;font-size:12px;box-sizing:border-box}
      #settingsAI .lr-minimax-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:13px}
      #settingsAI .lr-minimax-actions .btn{flex:1;min-width:125px;margin:0!important}
      #settingsAI .lr-minimax-status{margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--bg,#f7f3f9);font-size:11px;color:var(--muted,#8f8792);line-height:1.55}
      #settingsAI .lr-minimax-status.is-ready{color:var(--lr-accent,#9473a5)}
      #settingsAI .lr-minimax-range{display:grid;grid-template-columns:1fr auto;gap:6px 10px;align-items:center;margin-top:11px}
      #settingsAI .lr-minimax-range label{margin:0}
      #settingsAI .lr-minimax-range output{font-size:11px;color:var(--lr-accent,#9473a5);font-variant-numeric:tabular-nums}
      #settingsAI .lr-minimax-range input{grid-column:1/-1;width:100%;accent-color:var(--lr-accent,#a78db8)}
      #settingsAI .lr-minimax-toggle{display:flex!important;align-items:center;gap:9px;margin-top:14px!important;color:var(--ink,#302b33)!important}
      #settingsAI .lr-minimax-toggle input{width:17px;height:17px;accent-color:var(--lr-accent,#a78db8)}
      #settingsAI .lr-minimax-note{font-size:10px;line-height:1.75;color:var(--muted,#8f8792);margin:12px 0 0}
      .lr-voice-player{display:inline-flex;align-items:center;gap:10px;min-width:154px;max-width:230px;width:auto;padding:9px 12px;border:1px solid var(--lr-accent-border,rgba(180,157,192,.35));border-radius:14px;background:var(--lr-accent-soft,rgba(180,157,192,.12));color:var(--lr-accent,#8d709d);font:inherit;cursor:pointer;text-align:left;box-shadow:none}
      .lr-voice-player:disabled{opacity:.65;cursor:wait}.lr-voice-player.is-playing{background:var(--lr-accent,#a78db8);border-color:var(--lr-accent,#a78db8);color:#fff}
      .lr-voice-play-icon{width:25px;height:25px;flex:none;display:grid;place-items:center;border-radius:50%;background:rgba(255,255,255,.75);color:var(--lr-accent,#8d709d);font-size:11px}
      .lr-voice-wave{display:flex;align-items:center;gap:2px;height:18px;flex:none}.lr-voice-wave i{display:block;width:2px;border-radius:3px;background:currentColor;height:6px;opacity:.75}.lr-voice-wave i:nth-child(2),.lr-voice-wave i:nth-child(5){height:12px}.lr-voice-wave i:nth-child(3){height:16px}.lr-voice-wave i:nth-child(4){height:9px}
      .lr-voice-player.is-playing .lr-voice-wave i{animation:lrVoiceWave .7s ease-in-out infinite alternate}.lr-voice-player.is-playing .lr-voice-wave i:nth-child(2n){animation-delay:.2s}.lr-voice-player.is-playing .lr-voice-wave i:nth-child(3n){animation-delay:.35s}
      @keyframes lrVoiceWave{to{transform:scaleY(.45);opacity:.5}}
      .lr-voice-player-label{font-size:12px;font-weight:600;white-space:nowrap}.lr-voice-duration{margin-left:auto;font-size:10px;opacity:.75;font-variant-numeric:tabular-nums;white-space:nowrap}
      .lr-voice-file-missing{font-size:11px;color:var(--muted,#92859a)}
      #chat .chat-bubble.ai:has(.lr-voice-player){padding:7px 9px!important}.lr-group-message-bubble:has(.lr-voice-player){padding:7px 9px!important}
      body.lr-theme-dark .lr-voice-player{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.18);color:#e8dcef}body.lr-theme-dark .lr-voice-play-icon{background:rgba(255,255,255,.16);color:inherit}
      @media(prefers-reduced-motion:reduce){.lr-voice-player.is-playing .lr-voice-wave i{animation:none}}
    `;
    document.head.appendChild(style);
  }
  function autoPlayLatestSingle(event) {
    if (!config.autoSpeak) return;
    const id = String(event?.detail?.contactId || ''), bridge = window.LRGroupChatHost;
    if (!id || String(bridge?.getActiveChatContactId?.() || '') !== id || !singleChatVoiceAllowed(id)) return;
    const items = bridge?.getChatThreads?.()?.[id];
    if (!Array.isArray(items)) return;
    const latestBatch = [...items].reverse().find(item => item?.role === 'assistant' && item.voiceBatchId)?.voiceBatchId;
    const last = latestBatch
      ? [...items].reverse().find(item => item?.role === 'assistant' && item.voiceBatchId === latestBatch && item.kind === 'voice' && item.voiceAudioId)
      : ([...items].reverse().find(item => item?.role === 'assistant')?.kind === 'voice' ? [...items].reverse().find(item => item?.role === 'assistant') : null);
    if (last) setTimeout(() => playStoredVoice(last.voiceAudioId, null).catch(() => {}), 250);
  }
  function init() {
    injectStyles(); setupSettingsAccordions(); bindSettings(); configReady = readConfig();
    document.addEventListener('click', event => {
      const button = event.target?.closest?.('[data-lr-voice-audio-id]');
      if (!button) return;
      event.preventDefault(); event.stopPropagation();
      playStoredVoice(button.dataset.lrVoiceAudioId || button.getAttribute('data-lr-voice-audio-id'), button);
    });
    window.addEventListener('lr-chat-response-complete', autoPlayLatestSingle);
    window.addEventListener('lr-group-chat-turn-complete', async event => {
      if (!config.autoSpeak) return;
      const groupId = String(event?.detail?.groupId || ''), bridge = window.LRGroupChatActions;
      if (!groupId || String(bridge?.getActiveGroupId?.() || '') !== groupId) return;
      const group = await bridge.getGroup?.(groupId); if (group?.allowVoiceMessages !== true) return;
      const fetchedRows = await bridge.getRecentMessages?.(groupId, 120);
      const rows = Array.isArray(fetchedRows) ? fetchedRows : [];
      const requestedTurnId = String(event?.detail?.turnId || '');
      const latestTurnId = requestedTurnId || rows.at(-1)?.turnId;
      const latest = latestTurnId
        ? [...rows].reverse().find(m => m.senderType === 'character' && m.kind === 'voice' && m.voiceAudioId && m.turnId === latestTurnId)
        : null;
      if (latest) setTimeout(() => playStoredVoice(latest.voiceAudioId, null).catch(() => {}), 250);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlayback(); });
  }

  window.LRMiniMaxVoice = {
    ready: () => configReady,
    getStatus: () => ({ configured: !!config.apiKey, model: config.ttsModel }),
    isConfigured: () => !!config.apiKey,
    isSingleVoiceEnabled: contactId => singleChatVoiceAllowed(contactId),
    setChatVoicePermission,
    splitVoiceSegments,
    createVoiceMessage,
    buildSingleAssistantMessages,
    renderVoicePlayer,
    playStoredVoice,
    decorateChatMessages: () => {},
    stop: stopPlayback,
    playText: async (text, contactId) => { const result = await synthesize(text, contactId || ''); await playBlob(result.blob, null); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
