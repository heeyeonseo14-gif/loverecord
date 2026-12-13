/* LOVE RECORD · MiniMax BYOK voice tools
 * Local-only configuration. Direct browser requests use the current user's own MiniMax key.
 * Includes TTS playback for character messages and microphone -> ASR -> editable text input.
 */
(function () {
  'use strict';
  if (window.__lrChatVoiceV1) return;
  window.__lrChatVoiceV1 = true;

  const DB_NAME = 'lr-minimax-voice-config-v1';
  const STORE = 'config';
  const RECORD_KEY = 'minimax';
  const FALLBACK_STORAGE_KEY = 'lr-minimax-voice-config-v1:fallback';
  const DEFAULTS = {
    apiKey: '',
    apiBase: 'https://api.minimax.io',
    ttsModel: 'speech-2.8-turbo',
    asrModel: 'asr-1.0',
    defaultVoiceId: 'male-qn-qingse',
    speed: 1,
    volume: 1,
    pitch: 0,
    autoSpeak: false,
    contactVoices: {}
  };
  let config = { ...DEFAULTS };
  let dbPromise = null;
  let recorder = null;
  let recordStream = null;
  let recordChunks = [];
  let recordLimitTimer = null;
  let activeAudio = null;
  let activeAudioUrl = '';
  let activePlayButton = null;
  let recordBusy = false;
  let recordingScope = 'single';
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

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('当前浏览器不支持本地配置储存'));
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('语音设置储存初始化失败'));
    });
    return dbPromise;
  }
  function readFallbackConfig() {
    try {
      const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (error) {
      console.warn('[LOVE RECORD voice] fallback settings read failed', error);
      return {};
    }
  }
  async function readConfig() {
    let indexedValue = null;
    try {
      const db = await openDb();
      indexedValue = await new Promise((resolve, reject) => {
        const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(RECORD_KEY);
        req.onsuccess = () => resolve(req.result || {});
        req.onerror = () => reject(req.error);
      });
    } catch (error) {
      console.warn('[LOVE RECORD voice] IndexedDB read failed; trying browser fallback', error);
    }
    const fallbackValue = readFallbackConfig();
    const indexedTime = Number(indexedValue?.updatedAt || 0);
    const fallbackTime = Number(fallbackValue?.updatedAt || 0);
    const value = fallbackTime > indexedTime ? fallbackValue : (indexedValue || fallbackValue || {});
    config = normalizeConfig(value);
    fillSettings();
    updateVoiceStatus();
  }
  function normalizeConfig(value) {
    const v = value && typeof value === 'object' ? value : {};
    const base = String(v.apiBase || DEFAULTS.apiBase).trim().replace(/\/+$/, '');
    const safeBase = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(base) ? base : DEFAULTS.apiBase;
    const voices = v.contactVoices && typeof v.contactVoices === 'object' ? v.contactVoices : {};
    return {
      apiKey: String(v.apiKey || ''),
      apiBase: safeBase,
      ttsModel: ['speech-2.8-hd','speech-2.8-turbo','speech-2.6-hd','speech-2.6-turbo','speech-02-hd','speech-02-turbo'].includes(v.ttsModel) ? v.ttsModel : DEFAULTS.ttsModel,
      asrModel: 'asr-1.0',
      defaultVoiceId: String(v.defaultVoiceId || DEFAULTS.defaultVoiceId).trim().slice(0,120),
      speed: clamp(v.speed, 0.5, 2, 1),
      volume: clamp(v.volume, 0.1, 2, 1),
      pitch: clamp(v.pitch, -12, 12, 0),
      autoSpeak: v.autoSpeak === true,
      contactVoices: Object.fromEntries(Object.entries(voices).map(([id, voice]) => [String(id), String(voice || '').trim().slice(0,120)]).filter(([,voice]) => !!voice)),
      updatedAt: Number(v.updatedAt || 0)
    };
  }
  async function saveConfig() {
    config = normalizeConfig({ ...config, updatedAt: Date.now() });
    let indexedSaved = false;
    let fallbackSaved = false;
    let indexedError = null;
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(config, RECORD_KEY);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error || new Error('IndexedDB 事务失败'));
        tx.onabort = () => reject(tx.error || new Error('IndexedDB 事务中止'));
      });
      indexedSaved = true;
    } catch (error) {
      indexedError = error;
      console.warn('[LOVE RECORD voice] IndexedDB save failed; using local fallback', error);
    }
    if (indexedSaved) {
      try { localStorage.removeItem(FALLBACK_STORAGE_KEY); } catch (_) {}
    } else {
      try {
        localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(config));
        fallbackSaved = true;
      } catch (error) {
        console.warn('[LOVE RECORD voice] local fallback save failed', error);
      }
    }
    if (!indexedSaved && !fallbackSaved) {
      throw new Error('浏览器拒绝保存语音设置。请退出无痕模式、允许网站储存空间后重试。' + (indexedError?.message ? '（' + indexedError.message + '）' : ''));
    }
    updateVoiceStatus(indexedSaved ? null : '已通过浏览器备用储存保存设置；建议允许本站使用 IndexedDB，以获得更稳定的本机储存。');
  }
  function updateVoiceStatus(message) {
    const el = $('lrMiniMaxVoiceStatus');
    if (!el) return;
    el.textContent = message || (config.apiKey ? '已保存 API Key · 仅保存在当前浏览器' : '尚未配置 MiniMax API Key');
    el.classList.toggle('is-ready', !!config.apiKey);
  }
  function contacts() {
    try {
      const bridge = window.LRGroupChatHost;
      return bridge && typeof bridge.getPeople === 'function' ? bridge.getPeople().filter(p => p && p.id != null) : [];
    } catch (_) { return []; }
  }
  function fillContactSelect() {
    const select = $('lrMiniMaxContactSelect');
    if (!select) return;
    const current = select.value;
    const items = contacts();
    select.innerHTML = '<option value="">选择聊天联系人…</option>' + items.map(p => `<option value="${esc(p.id)}">${esc(p.name || '未命名联系人')}</option>`).join('');
    if (items.some(p => String(p.id) === current)) select.value = current;
    syncContactVoiceInput();
  }
  function syncContactVoiceInput() {
    const select = $('lrMiniMaxContactSelect');
    const input = $('lrMiniMaxContactVoiceId');
    if (!select || !input) return;
    input.value = select.value ? (config.contactVoices[String(select.value)] || '') : '';
  }
  function fillSettings() {
    const base = $('lrMiniMaxApiBase'), model = $('lrMiniMaxTtsModel'), voice = $('lrMiniMaxDefaultVoice');
    const speed = $('lrMiniMaxSpeed'), volume = $('lrMiniMaxVolume'), pitch = $('lrMiniMaxPitch'), auto = $('lrMiniMaxAutoSpeak');
    if (base) base.value = config.apiBase;
    if (model) model.value = config.ttsModel;
    if (voice) voice.value = config.defaultVoiceId;
    if (speed) speed.value = String(config.speed);
    if (volume) volume.value = String(config.volume);
    if (pitch) pitch.value = String(config.pitch);
    if (auto) auto.checked = config.autoSpeak;
    const key = $('lrMiniMaxApiKey');
    if (key) key.value = '';
    const keyState = $('lrMiniMaxKeyState');
    if (keyState) keyState.textContent = config.apiKey ? '已保存 API Key（留空会保留原 Key）' : '尚未保存 API Key';
    fillContactSelect();
  }
  async function saveFromForm() {
    const key = $('lrMiniMaxApiKey');
    const newKey = String(key?.value || '').trim();
    if (newKey) config.apiKey = newKey;
    const baseInput = String($('lrMiniMaxApiBase')?.value || DEFAULTS.apiBase).trim().replace(/\/+$/, '');
    if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(baseInput)) throw new Error('API Host 必须是 HTTPS 域名，例如 https://api.minimax.io');
    config.apiBase = baseInput;
    config.ttsModel = $('lrMiniMaxTtsModel')?.value || DEFAULTS.ttsModel;
    config.defaultVoiceId = String($('lrMiniMaxDefaultVoice')?.value || DEFAULTS.defaultVoiceId).trim();
    config.speed = clamp($('lrMiniMaxSpeed')?.value, 0.5, 2, 1);
    config.volume = clamp($('lrMiniMaxVolume')?.value, 0.1, 2, 1);
    config.pitch = clamp($('lrMiniMaxPitch')?.value, -12, 12, 0);
    config.autoSpeak = !!$('lrMiniMaxAutoSpeak')?.checked;
    if (!config.apiKey) throw new Error('请先粘贴自己的 MiniMax API Key，再保存语音设置');
    if (!config.defaultVoiceId) throw new Error('请填写默认音色 Voice ID');
    await saveConfig();
    if (key) key.value = '';
    const keyState = $('lrMiniMaxKeyState');
    if (keyState) keyState.textContent = config.apiKey ? '已保存 API Key（留空会保留原 Key）' : '尚未保存 API Key';
    notify('MiniMax 语音设置已保存 ♡');
  }
  async function clearKey() {
    if (!config.apiKey) { notify('当前没有已保存的 API Key'); return; }
    if (!window.confirm('确定从当前浏览器删除 MiniMax API Key 吗？')) return;
    config.apiKey = '';
    await saveConfig();
    fillSettings();
    notify('已清除本机保存的 MiniMax API Key');
  }
  async function saveContactVoice(silent = false) {
    const id = String($('lrMiniMaxContactSelect')?.value || '');
    if (!id) { if (!silent) throw new Error('请先选择一个聊天联系人'); return; }
    const voice = String($('lrMiniMaxContactVoiceId')?.value || '').trim();
    if (voice) config.contactVoices[id] = voice;
    else delete config.contactVoices[id];
    await saveConfig();
    if (!silent) notify(voice ? '已保存该联系人的专属音色' : '已恢复该联系人使用默认音色');
  }
  function scheduleContactVoiceSave() {
    if (contactVoiceSaveTimer) clearTimeout(contactVoiceSaveTimer);
    contactVoiceSaveTimer = setTimeout(async () => {
      contactVoiceSaveTimer = null;
      try { await saveContactVoice(true); }
      catch (error) { notify('联系人音色保存失败：' + (error?.message || error)); }
    }, 450);
  }
  function voiceFor(contactId) {
    return String(config.contactVoices[String(contactId)] || config.defaultVoiceId || DEFAULTS.defaultVoiceId).trim();
  }
  function requireKey() {
    if (!config.apiKey) throw new Error('请先到「设置 → AI & API → MiniMax 语音」填写自己的 API Key');
  }
  async function readResponse(response) {
    const raw = await response.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch (_) { throw new Error('MiniMax 返回了无法解析的内容：' + raw.slice(0,160)); }
    if (!response.ok) {
      const message = data?.base_resp?.status_msg || data?.message || data?.detail || raw.slice(0,180) || ('HTTP ' + response.status);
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
    if (!clean) throw new Error('这条消息没有可朗读的文字');
    if (clean.length > 9900) throw new Error('这条消息太长，请先拆分后再朗读（单次最多 10,000 字符）');
    const response = await fetch(config.apiBase + '/v1/t2a_v2', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + config.apiKey, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        model: config.ttsModel,
        text: clean,
        stream: false,
        output_format: 'hex',
        language_boost: 'auto',
        voice_setting: { voice_id: voiceFor(contactId), speed: config.speed, vol: config.volume, pitch: config.pitch },
        audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 }
      })
    });
    const data = await readResponse(response);
    return hexToBlob(data?.data?.audio, 'audio/mpeg');
  }
  async function playBlob(blob, button) {
    stopPlayback();
    const audioUrl = URL.createObjectURL(blob);
    const audio = new Audio(audioUrl);
    activeAudioUrl = audioUrl;
    activeAudio = audio;
    activePlayButton = button || null;
    if (button) { button.classList.add('is-playing'); button.textContent = 'Ⅱ 正在播放'; }
    const finish = () => {
      // A delayed event from an older Audio instance must never stop a newer playback.
      audio.pause();
      if (activeAudio === audio) activeAudio = null;
      URL.revokeObjectURL(audioUrl);
      if (activeAudioUrl === audioUrl) activeAudioUrl = '';
      if (activePlayButton === button) {
        activePlayButton?.classList.remove('is-playing');
        if (activePlayButton) activePlayButton.textContent = '♫ 语音';
        activePlayButton = null;
      } else if (button) {
        button.classList.remove('is-playing');
        button.textContent = '♫ 语音';
      }
    };
    audio.addEventListener('ended', finish, { once: true });
    audio.addEventListener('error', finish, { once: true });
    try { await audio.play(); }
    catch (error) { finish(); throw new Error('浏览器无法播放这段语音：' + (error?.message || '请重试')); }
  }
  function stopPlayback() {
    if (activeAudio) { activeAudio.pause(); activeAudio.src = ''; activeAudio = null; }
    if (activeAudioUrl) { URL.revokeObjectURL(activeAudioUrl); activeAudioUrl = ''; }
    if (activePlayButton) { activePlayButton.classList.remove('is-playing'); activePlayButton.textContent = '♫ 语音'; activePlayButton = null; }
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
  async function playMessage(index, button) {
    if (activeAudio && activePlayButton === button) { stopPlayback(); return; }
    const bridge = window.LRGroupChatHost;
    const contactId = String(bridge?.getActiveChatContactId?.() || '');
    const thread = bridge?.getChatThreads?.()?.[contactId];
    const message = Array.isArray(thread) ? thread[Number(index)] : null;
    if (!message || message.role !== 'assistant') return;
    try {
      button.disabled = true;
      button.textContent = '正在合成…';
      const clean = cleanSpeechText(message.text);
      const blob = await synthesize(clean, contactId);
      await playBlob(blob, button);
    } catch (error) {
      button.textContent = '♫ 语音';
      notify('语音播放失败：' + (error?.message || error));
    } finally { button.disabled = false; }
  }
  async function playGroupMessage(messageId, button) {
    if (activeAudio && activePlayButton === button) { stopPlayback(); return; }
    try {
      const bridge = window.LRGroupChatActions;
      const groupId = String(bridge?.getActiveGroupId?.() || '');
      if (!groupId || typeof bridge?.getRecentMessages !== 'function') throw new Error('群聊消息读取接口尚未加载');
      const messages = await bridge.getRecentMessages(groupId, 120);
      const message = (Array.isArray(messages) ? messages : []).find(item => String(item.id) === String(messageId));
      if (!message || message.senderType === 'user' || (message.kind && message.kind !== 'text')) return;
      button.disabled = true;
      button.textContent = '正在合成…';
      const blob = await synthesize(cleanSpeechText(message.text), String(message.senderId || ''));
      await playBlob(blob, button);
    } catch (error) {
      button.textContent = '♫ 语音';
      notify('群聊语音播放失败：' + (error?.message || error));
    } finally { button.disabled = false; }
  }
  function decorateGroupMessages() {
    const root = $('lrGroupMessages');
    if (!root) return;
    root.querySelectorAll('.lr-group-message-row.is-character[data-group-message-id]').forEach(row => {
      const bubble = row.querySelector('.lr-group-message-bubble');
      if (!bubble || bubble.querySelector('.lr-group-tts-button') || bubble.querySelector('.lr-group-order-card,.lr-group-transfer-card,.lr-group-chat-image,.lr-group-sticker-image')) return;
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'lr-chat-tts-button lr-group-tts-button';
      button.dataset.lrGroupTtsId = row.dataset.groupMessageId;
      button.textContent = '♫ 语音'; button.setAttribute('aria-label', '播放这条群聊角色消息的语音');
      bubble.appendChild(button);
    });
  }

  async function testVoice() {
    try {
      await saveFromForm();
      const button = $('lrMiniMaxTestVoice');
      if (button) { button.disabled = true; button.textContent = '正在测试…'; }
      const blob = await synthesize('你好，这是一段 MiniMax 语音连接测试。', '');
      await playBlob(blob, null);
      notify('MiniMax 语音合成成功 ♡');
    } catch (error) {
      notify('测试失败：' + (error?.message || error));
    } finally {
      const button = $('lrMiniMaxTestVoice');
      if (button) { button.disabled = false; button.textContent = '试听并测试连接'; }
    }
  }
  function decorateAssistantMessages() {
    const root = $('chatMessages');
    if (!root) return;
    const seen = new Set();
    root.querySelectorAll('.chat-message-row.ai[data-lr-message-index]').forEach(row => {
      const index = String(row.dataset.lrMessageIndex || '');
      if (!index || row.classList.contains('lr-narration-row') || row.classList.contains('lr-chat-sticker-row') || seen.has(index)) return;
      seen.add(index);
      const bubble = row.querySelector('.chat-bubble.ai');
      if (!bubble || bubble.querySelector('.lr-chat-tts-button') || bubble.querySelector('.lr-order-card-compact')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lr-chat-tts-button';
      button.dataset.lrTtsIndex = index;
      button.textContent = '♫ 语音';
      button.setAttribute('aria-label', '播放这条角色消息的语音');
      bubble.appendChild(button);
    });
  }
  function showRecordState(state, message, scope = recordingScope) {
    const button = $(scope === 'group' ? 'lrGroupVoiceRecordBtn' : 'lrVoiceRecordBtn');
    const hint = $(scope === 'group' ? 'lrGroupVoiceRecordHint' : 'lrVoiceRecordHint');
    if (button) {
      button.disabled = state === 'transcribing';
      button.classList.toggle('is-recording', state === 'recording');
      button.classList.toggle('is-transcribing', state === 'transcribing');
      button.textContent = state === 'recording' ? '■ 完成' : state === 'transcribing' ? '识别中…' : '🎙';
      button.setAttribute('aria-label', state === 'recording' ? '结束录音' : '语音输入');
    }
    if (hint) hint.textContent = message || '点击麦克风说话，识别后会放入输入框供你检查。';
  }
  function audioContextCtor() { return window.AudioContext || window.webkitAudioContext || null; }
  async function convertToWav16k(blob) {
    const Ctx = audioContextCtor();
    if (!Ctx) throw new Error('当前浏览器不支持音频转换，请更新 Chrome 后重试');
    const context = new Ctx();
    try {
      const decoded = await context.decodeAudioData(await blob.arrayBuffer());
      const sourceRate = decoded.sampleRate;
      const targetRate = 16000;
      const length = Math.max(1, Math.floor(decoded.duration * targetRate));
      const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
      const pcm = new Int16Array(length);
      for (let i = 0; i < length; i++) {
        const pos = i * sourceRate / targetRate;
        const left = Math.floor(pos), right = Math.min(left + 1, decoded.length - 1), frac = pos - left;
        let sample = 0;
        for (const channel of channels) sample += (channel[left] || 0) * (1 - frac) + (channel[right] || 0) * frac;
        sample /= channels.length || 1;
        sample = Math.max(-1, Math.min(1, sample));
        pcm[i] = sample < 0 ? sample * 32768 : sample * 32767;
      }
      const buffer = new ArrayBuffer(44 + pcm.length * 2);
      const view = new DataView(buffer);
      const write = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
      write(0, 'RIFF'); view.setUint32(4, 36 + pcm.length * 2, true); write(8, 'WAVE'); write(12, 'fmt ');
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
      view.setUint32(24, targetRate, true); view.setUint32(28, targetRate * 2, true);
      view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, pcm.length * 2, true);
      for (let i = 0; i < pcm.length; i++) view.setInt16(44 + i * 2, pcm[i], true);
      return new Blob([buffer], { type: 'audio/wav' });
    } finally { try { await context.close(); } catch (_) {} }
  }
  async function transcribe(blob) {
    requireKey();
    const wav = await convertToWav16k(blob);
    if (wav.size > 50 * 1024 * 1024) throw new Error('录音文件超过 MiniMax 50 MB 限制');
    const form = new FormData();
    form.append('model', config.asrModel || 'asr-1.0');
    form.append('file', wav, 'love-record-voice.wav');
    form.append('response_format', 'json');
    form.append('stream', 'false');
    const response = await fetch(config.apiBase + '/v1/speech_to_text', {
      method: 'POST', headers: { 'Authorization': 'Bearer ' + config.apiKey, 'Accept': 'application/json' }, body: form
    });
    const data = await readResponse(response);
    const text = String(data.text || data.data?.text || '').trim();
    if (!text) throw new Error('没有识别到清晰语音，请靠近麦克风再试一次');
    return text;
  }
  async function toggleRecording(scope = 'single') {
    if (recorder && recorder.state === 'recording') {
      recorder.stop();
      return;
    }
    if (recordBusy) return;
    recordingScope = scope === 'group' ? 'group' : 'single';
    try {
      requireKey();
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('当前浏览器不支持麦克风录音，请使用最新版 Chrome 并通过 HTTPS 打开');
      recordBusy = true;
      recordStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const candidates = ['audio/ogg;codecs=opus','audio/webm;codecs=opus','audio/mp4'];
      const mimeType = candidates.find(type => window.MediaRecorder.isTypeSupported?.(type)) || '';
      recorder = mimeType ? new MediaRecorder(recordStream, { mimeType }) : new MediaRecorder(recordStream);
      recordChunks = [];
      recorder.ondataavailable = event => { if (event.data && event.data.size) recordChunks.push(event.data); };
      recorder.onerror = event => {
        console.error('[LOVE RECORD voice] microphone recording failed', event.error);
        cleanupRecorder(); recordBusy = false; showRecordState('idle'); notify('录音失败：' + (event.error?.message || '请检查麦克风权限'));
      };
      recorder.onstop = async () => {
        const audio = new Blob(recordChunks, { type: recorder?.mimeType || 'audio/webm' });
        cleanupRecorder();
        if (!audio.size) { recordBusy = false; showRecordState('idle'); notify('没有录到声音，请重试'); return; }
        showRecordState('transcribing', '正在转换音频并进行语音识别…');
        try {
          const text = await transcribe(audio);
          const input = $(recordingScope === 'group' ? 'lrGroupInput' : 'chatInput');
          if (input) {
            const old = String(input.value || '').trim();
            input.value = old ? old + ' ' + text : text;
            input.focus();
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
          notify('语音识别完成，检查文字后再点发送 ♡');
          showRecordState('idle');
        } catch (error) {
          console.error('[LOVE RECORD voice] transcription failed', error);
          showRecordState('idle');
          notify('语音识别失败：' + (error?.message || error));
        } finally { recordBusy = false; }
      };
      recorder.start(300);
      showRecordState('recording', '正在录音…再点一次「完成」结束，最长 120 秒。');
      recordLimitTimer = setTimeout(() => { if (recorder?.state === 'recording') recorder.stop(); }, 120000);
    } catch (error) {
      cleanupRecorder(); recordBusy = false; showRecordState('idle');
      notify('无法开始录音：' + (error?.message || error));
    }
  }
  function cleanupRecorder() {
    if (recordLimitTimer) { clearTimeout(recordLimitTimer); recordLimitTimer = null; }
    if (recordStream) { recordStream.getTracks().forEach(track => track.stop()); recordStream = null; }
    recorder = null; recordChunks = [];
  }
  function ensureVoiceToolbar({ scope, compose, buttonId, hintId, label, click }) {
    if (!compose || !compose.parentElement) return;
    const rowId = scope === 'group' ? 'lrGroupVoiceToolsRow' : 'lrVoiceToolsRow';
    let row = $(rowId);
    if (!row) {
      row = document.createElement('div');
      row.id = rowId;
      row.className = 'lr-voice-tools-row';
      const button = document.createElement('button');
      button.id = buttonId; button.type = 'button'; button.className = 'lr-voice-record-button';
      button.textContent = '🎙'; button.setAttribute('aria-label', label); button.title = label;
      button.addEventListener('click', click);
      const hint = document.createElement('span');
      hint.id = hintId; hint.className = 'lr-voice-record-hint';
      hint.textContent = label + '：识别后会放入输入框，检查后再发送。';
      row.append(button, hint);
    }
    if (row.parentElement !== compose.parentElement || row.nextElementSibling !== compose) {
      compose.parentElement.insertBefore(row, compose);
    }
  }
  function ensureRecorderButton() {
    const compose = document.querySelector('#chatConversation .chat-compose');
    if (!compose || !$('chatInput') || !$('chatSend')) return;
    ensureVoiceToolbar({ scope: 'single', compose, buttonId: 'lrVoiceRecordBtn', hintId: 'lrVoiceRecordHint', label: '语音输入', click: () => toggleRecording('single') });
  }
  function ensureGroupRecorderButton() {
    const compose = document.querySelector('#lrGroupConversation .lr-group-compose');
    if (!compose || !$('lrGroupSend')) return;
    ensureVoiceToolbar({ scope: 'group', compose, buttonId: 'lrGroupVoiceRecordBtn', hintId: 'lrGroupVoiceRecordHint', label: '群聊语音输入', click: () => toggleRecording('group') });
  }

  function setupSettingsAccordions() {
    const wrap = (card, title, subtitle, id) => {
      if (!card || card.querySelector(':scope > details.lr-settings-fold')) return;
      const details = document.createElement('details');
      details.className = 'lr-settings-fold';
      details.id = id;
      details.open = false;
      const summary = document.createElement('summary');
      summary.innerHTML = '<span class="lr-settings-fold-icon">⌄</span><span class="lr-settings-fold-copy"><strong>' + esc(title) + '</strong><small>' + esc(subtitle) + '</small></span><span class="lr-settings-fold-state">展开</span>';
      const content = document.createElement('div');
      content.className = 'lr-settings-fold-content';
      while (card.firstChild) content.appendChild(card.firstChild);
      details.append(summary, content);
      card.appendChild(details);
      details.addEventListener('toggle', () => {
        const state = details.querySelector('.lr-settings-fold-state');
        if (state) state.textContent = details.open ? '收起' : '展开';
      });
    };
    wrap($('apiCard'), '聊天 API 设置', '聊天模型 · API 站点 · 模型温度', 'lrChatApiFold');
    wrap($('lrMiniMaxVoiceCard'), 'MiniMax 语音 API', '语音合成 · 语音识别 · 联系人音色', 'lrMiniMaxVoiceFold');
  }

  function bindSettings() {
    const root = $('settingsAI');
    if (!root || root.dataset.lrMiniMaxBound) return;
    root.dataset.lrMiniMaxBound = '1';
    $('lrMiniMaxSave')?.addEventListener('click', async () => {
      const button = $('lrMiniMaxSave');
      try { if (button) { button.disabled = true; button.textContent = '保存中…'; } await saveFromForm(); }
      catch (error) { notify('保存失败：' + (error?.message || error)); }
      finally { if (button) { button.disabled = false; button.textContent = '保存语音设置'; } }
    });
    $('lrMiniMaxClearKey')?.addEventListener('click', clearKey);
    $('lrMiniMaxTestVoice')?.addEventListener('click', testVoice);
    $('lrMiniMaxContactSelect')?.addEventListener('change', () => { syncContactVoiceInput(); });
    $('lrMiniMaxContactVoiceId')?.addEventListener('input', scheduleContactVoiceSave);
    $('lrMiniMaxContactVoiceId')?.addEventListener('change', () => { if (contactVoiceSaveTimer) clearTimeout(contactVoiceSaveTimer); contactVoiceSaveTimer = null; saveContactVoice(true).catch(error => notify('联系人音色保存失败：' + (error?.message || error))); });
    $('lrMiniMaxContactVoiceId')?.addEventListener('blur', () => { if (contactVoiceSaveTimer) clearTimeout(contactVoiceSaveTimer); contactVoiceSaveTimer = null; saveContactVoice(true).catch(error => notify('联系人音色保存失败：' + (error?.message || error))); });
    [['lrMiniMaxSpeed','lrMiniMaxSpeedValue',v => Number(v).toFixed(1) + '×'],['lrMiniMaxVolume','lrMiniMaxVolumeValue',v => Number(v).toFixed(1)],['lrMiniMaxPitch','lrMiniMaxPitchValue',v => String(v)]].forEach(([inputId, outputId, format]) => {
      const input = $(inputId), output = $(outputId);
      if (input && output) input.addEventListener('input', () => { output.textContent = format(input.value); });
    });
    $('lrMiniMaxSaveContactVoice')?.addEventListener('click', async () => {
      try { await saveContactVoice(); } catch (error) { notify(error?.message || error); }
    });
    root.addEventListener('focusin', event => {
      if (event.target?.id === 'lrMiniMaxContactSelect') fillContactSelect();
    });
  }
  function injectStyles() {
    if ($('lrChatVoiceStyles')) return;
    const style = document.createElement('style'); style.id = 'lrChatVoiceStyles';
    style.textContent = `
      #settingsAI #apiCard{padding:0!important;overflow:hidden}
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
      #settingsAI .lr-voice-tools-row,#chat .lr-voice-tools-row{display:flex;align-items:center;gap:10px;padding:8px 13px;margin:0 0 8px;border:1px solid var(--lr-accent-border,rgba(180,157,192,.25));border-radius:16px;background:var(--card,rgba(255,255,255,.74));box-shadow:0 3px 12px rgba(70,50,85,.035)}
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
      #lrGroupConversation .lr-voice-tools-row{display:flex;align-items:center;gap:10px;margin:0 4px 8px;padding:7px 10px;border:1px solid var(--lr-accent-border,rgba(180,157,192,.25));border-radius:16px;background:rgba(255,255,255,.72);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
      #chat .lr-voice-tools-row{background:var(--card,rgba(255,255,255,.74))}
      #lrGroupConversation .lr-voice-record-button,#chat .lr-voice-record-button{width:38px;height:36px;min-width:38px;flex:0 0 38px;border:1px solid var(--lr-accent-border,rgba(180,157,192,.35));border-radius:12px;background:var(--lr-accent-soft,rgba(180,157,192,.12));color:var(--lr-accent,#9e83ad);font-size:16px;display:grid;place-items:center;cursor:pointer}
      #lrGroupConversation .lr-voice-record-button.is-recording,#chat .lr-voice-record-button.is-recording{background:#c94c68;color:#fff;border-color:#c94c68;width:auto;min-width:72px;padding:0 9px;font-size:11px;flex-basis:auto}
      #lrGroupConversation .lr-voice-record-button.is-transcribing,#chat .lr-voice-record-button.is-transcribing{width:auto;min-width:65px;padding:0 8px;font-size:10px;flex-basis:auto}
      #lrGroupConversation .lr-voice-record-button:disabled,#chat .lr-voice-record-button:disabled{opacity:.65}
      #lrGroupConversation .lr-voice-record-hint,#chat .lr-voice-record-hint{font-size:10px;line-height:1.45;color:var(--muted,#8f8792);text-align:left;flex:1;min-width:0;margin:0}
      #lrGroupConversation .lr-chat-tts-button{display:flex;align-items:center;gap:5px;margin-top:8px;padding:5px 10px;border:1px solid var(--lr-accent-border,rgba(180,157,192,.35));border-radius:999px;background:var(--lr-accent-soft,rgba(180,157,192,.12));color:var(--lr-accent,#9a7aaa);font-size:10px;line-height:1.2;cursor:pointer}
      #lrGroupConversation .lr-chat-tts-button.is-playing{background:var(--lr-accent,#a78db8);color:#fff}
      #chat .chat-bubble.ai .lr-chat-tts-button{display:flex;align-items:center;gap:5px;margin-top:9px;padding:5px 10px;border:1px solid var(--lr-accent-border,rgba(180,157,192,.35));border-radius:999px;background:var(--lr-accent-soft,rgba(180,157,192,.12));color:var(--lr-accent,#9a7aaa);font-size:10px;line-height:1.2;cursor:pointer}
      #chat .chat-bubble.ai .lr-chat-tts-button.is-playing{background:var(--lr-accent,#a78db8);color:#fff}
      #chat .chat-bubble.ai .lr-chat-tts-button:disabled{opacity:.6}
      body.lr-theme-dark #settingsAI .lr-minimax-card{background:rgba(25,23,29,.82);border-color:rgba(255,255,255,.12);color:#eee9f1}
      body.lr-theme-dark #chat .lr-voice-tools-row,body.lr-theme-dark #lrGroupConversation .lr-voice-tools-row{background:rgba(25,23,29,.76);border-color:rgba(255,255,255,.13);box-shadow:0 3px 12px rgba(0,0,0,.16)}
      body.lr-theme-dark #settingsAI .lr-minimax-card input:not([type=checkbox]),body.lr-theme-dark #settingsAI .lr-minimax-card select,body.lr-theme-dark #settingsAI .lr-minimax-status{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.14);color:#eee9f1}
      @media(max-width:380px){#settingsAI .lr-settings-fold>summary{padding:13px 14px}#settingsAI .lr-settings-fold-content{padding:0 14px 14px}.lr-voice-tools-row{padding:6px 9px!important}}
    `;
    document.head.appendChild(style);
  }
  function autoSpeakLatest(event) {
    if (!config.autoSpeak) return;
    const id = String(event?.detail?.contactId || '');
    const bridge = window.LRGroupChatHost;
    if (!id || String(bridge?.getActiveChatContactId?.() || '') !== id) return;
    setTimeout(async () => {
      try {
        const items = bridge?.getChatThreads?.()?.[id];
        const last = Array.isArray(items) ? [...items].reverse().find(item => item && item.role === 'assistant' && item.text && (!item.kind || item.kind === 'text')) : null;
        if (!last) return;
        const blob = await synthesize(cleanSpeechText(last.text), id);
        await playBlob(blob, null);
      } catch (error) { notify('自动语音播放失败：' + (error?.message || error)); }
    }, 280);
  }

  function init() {
    injectStyles(); setupSettingsAccordions(); bindSettings(); ensureRecorderButton(); ensureGroupRecorderButton(); readConfig();
    const messages = $('chatMessages');
    if (messages && window.MutationObserver) new MutationObserver(decorateAssistantMessages).observe(messages, { childList:true, subtree:true });
    const groupMessages = $('lrGroupMessages');
    if (groupMessages && window.MutationObserver) new MutationObserver(decorateGroupMessages).observe(groupMessages, { childList:true, subtree:true });
    decorateAssistantMessages(); decorateGroupMessages();
    const chat = $('chat');
    if (chat && window.MutationObserver) new MutationObserver(() => { ensureRecorderButton(); ensureGroupRecorderButton(); decorateAssistantMessages(); decorateGroupMessages(); }).observe(chat, { childList:true, subtree:true });
    document.addEventListener('click', event => {
      const groupButton = event.target.closest('[data-lr-group-tts-id]');
      if (groupButton) { event.preventDefault(); playGroupMessage(groupButton.dataset.lrGroupTtsId, groupButton); return; }
      const button = event.target.closest('[data-lr-tts-index]');
      if (button) { event.preventDefault(); playMessage(button.dataset.lrTtsIndex, button); }
    });
    window.addEventListener('lr-chat-response-complete', autoSpeakLatest);
    window.addEventListener('lr-group-chat-turn-complete', async event => {
      if (!config.autoSpeak) return;
      const groupId = String(event?.detail?.groupId || ''), bridge = window.LRGroupChatActions;
      if (!groupId || String(bridge?.getActiveGroupId?.() || '') !== groupId) return;
      setTimeout(async () => {
        try {
          const rows = await bridge.getRecentMessages(groupId, 120);
          const last = [...(Array.isArray(rows) ? rows : [])].reverse().find(message => message.senderType !== 'user' && (!message.kind || message.kind === 'text'));
          if (last) await playBlob(await synthesize(cleanSpeechText(last.text), String(last.senderId || '')), null);
        } catch (error) { notify('群聊自动语音播放失败：' + (error?.message || error)); }
      }, 300);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlayback(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once:true });
  else init();
  window.LRMiniMaxVoice = {
    getStatus: () => ({ configured: !!config.apiKey, model: config.ttsModel }),
    stop: stopPlayback,
    playText: async (text, contactId) => playBlob(await synthesize(text, contactId || ''), null)
  };
})();
