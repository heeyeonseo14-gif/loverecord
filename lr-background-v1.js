/* LOVE RECORD · Background push + cloud CHAR sync (Spark-compatible client)
 * Device registration/preferences/context use the user's own Firestore path.
 * No Firebase Cloud Functions are called by the web client.
 */
(() => {
  'use strict';
  if (window.__LR_BACKGROUND_V2__) return;
  window.__LR_BACKGROUND_V2__ = true;

  const KEY = 'lr-background-settings-v1';
  const CONTROL_KEY = 'lr-background-conversation-controls-v1';
  const $ = (id) => document.getElementById(id);
  const SDK_VERSION = '13.4.0';
  let firebaseCorePromise = null;
  let authObserverBound = false;
  let currentUser = null;
  let visibleStatus = '';
  let contextSyncTimer = null;
  let automaticContextSyncBusy = false;
  let contextSyncInFlight = false;
  const compatPromises = new Map();
  const cfg = () => window.LR_FIREBASE_CONFIG || {};
  const appConfigured = () => {
    const c = cfg();
    return !!(c.apiKey && c.authDomain && c.projectId && c.messagingSenderId && c.appId);
  };
  const isIOSDevice = () => /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIOSHomeScreenApp = () => isIOSDevice() && (window.matchMedia?.('(display-mode: standalone)')?.matches === true || navigator.standalone === true);
  const pushConfigured = () => appConfigured() && (isIOSDevice() ? !!window.LR_WEBPUSH_VAPID_PUBLIC_KEY : !!window.LR_FIREBASE_VAPID_KEY);
  function decodeBase64UrlKey(value) {
    const raw = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    const padded = raw + '='.repeat((4 - raw.length % 4) % 4);
    const decoded = atob(padded);
    return Uint8Array.from(decoded, ch => ch.charCodeAt(0));
  }
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
      // Keep cloud background activity distinct from per-chat foreground autonomy.
      const enabled = typeof value.backgroundEnabled === 'boolean'
        ? value.backgroundEnabled
        : value.activityEnabled === true;
      return { ...value, backgroundEnabled: enabled, activityEnabled: enabled };
    } catch { return { backgroundEnabled: false, activityEnabled: false }; }
  };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { console.warn('[LOVE RECORD] background local settings write failed', e); } };
  function status(message) {
    visibleStatus = String(message || '');
    const el = $('lrBackgroundStatus');
    if (el) el.textContent = visibleStatus;
  }
  const aiStatus = (message) => { const el = $('lrBackgroundAiStatus'); if (el) el.textContent = message; };
  const dbFor = () => firebase.firestore();
  const userRoot = (uid = currentUser?.uid) => {
    if (!uid) throw new Error('Firebase 用户身份尚未建立，请刷新页面后重试。');
    return dbFor().collection('users').doc(uid);
  };
  async function ensureUserDocument(user, db = dbFor()) {
    if (!user?.uid) throw new Error('Firebase 用户身份尚未建立。');
    // The scheduled runner enumerates /users, so create this parent document
    // before writing any nested device/background documents.
    await db.collection('users').doc(user.uid).set({
      uid: user.uid,
      accountType: user.isAnonymous ? 'anonymous' : 'registered',
      lastSeenAt: firebase.firestore.FieldValue.serverTimestamp(),
      client: 'love-record-web'
    }, { merge: true });
  }
  function render() {
    const settings = read();
    const card = $('lrBackgroundCard');
    if (!card) return;
    const button = $('lrBackgroundEnable');
    if (button) {
      button.disabled = !pushConfigured();
      button.textContent = settings.pushEnabled ? (isIOSDevice() ? '重新登记 iPhone / iPad 通知' : '重新登记 Android 通知') : (isIOSDevice() ? '启用 iPhone / iPad 通知' : '启用 Android 通知');
    }
    if (!visibleStatus) {
      if (!appConfigured()) visibleStatus = '等待填写 Firebase Web 配置';
      else if (isIOSDevice() && !window.LR_WEBPUSH_VAPID_PUBLIC_KEY) visibleStatus = 'iOS Web Push 公钥尚未配置';
      else if (isIOSDevice() && !isIOSHomeScreenApp()) visibleStatus = '请先用 Safari 添加到主屏幕，再从图标打开并启用通知';
      else if (!isIOSDevice() && !window.LR_FIREBASE_VAPID_KEY) visibleStatus = 'Firebase FCM VAPID 公钥尚未配置';
      else visibleStatus = settings.pushEnabled ? (settings.pushTransport === 'web-push' ? 'iOS Web Push 订阅已登记' : 'Android FCM 令牌已登记') : '配置完成，尚未登记本机通知';
    }
    const statusNode = $('lrBackgroundStatus');
    if (statusNode) statusNode.textContent = visibleStatus;
    const activity = $('lrBackgroundActivityEnabled'); if (activity) activity.checked = settings.backgroundEnabled === true;
    const mode = $('lrBackgroundMode'); if (mode) mode.value = 'interval';
    const interval = $('lrBackgroundInterval'); if (interval) interval.value = String(settings.intervalMinutes || 120);
    const timezone = $('lrBackgroundTimezone'); if (timezone) { const zone=settings.timezone||'Asia/Shanghai'; timezone.value=[...timezone.options].some(o=>o.value===zone)?zone:'Asia/Shanghai'; }
    const batch = $('lrBackgroundMessagesPerRun'); if (batch) batch.value = String(settings.messagesPerRun || '2-3');
    const quiet = $('lrBackgroundQuietEnabled'); if (quiet) quiet.checked = settings.quietHours?.enabled === true;
    const start = $('lrBackgroundQuietStart'); if (start) start.value = settings.quietHours?.start || '23:00';
    const end = $('lrBackgroundQuietEnd'); if (end) end.value = settings.quietHours?.end || '08:00';
    const save = $('lrBackgroundSavePrefs'); if (save) save.disabled = !appConfigured();
    const test = $('lrBackgroundTestPush'); if (test) test.disabled = !settings.pushEnabled || !appConfigured();
    const sync = $('lrBackgroundSyncContext'); if (sync) sync.disabled = !appConfigured();
    const syncError = String(settings.cloudLastSyncError || '');
    if (syncError) aiStatus('上次同步未完成：' + syncError.slice(0, 90));
    else if (settings.cloudContextSyncedAt && Number(settings.cloudConversationCount) > 0) aiStatus('已同步 ' + Number(settings.cloudConversationCount) + ' 个聊天 · 等待云端定时任务');
    else if (settings.cloudContextSyncedAt) aiStatus('同步流程已完成，但没有找到已开启后台保活的聊天');
    else aiStatus(settings.backgroundEnabled ? '后台开关已保存 · 尚未同步角色/记忆' : '尚未启用');
  }
  function loadCompat(src) {
    if (compatPromises.has(src)) return compatPromises.get(src);
    const existing = document.querySelector('script[data-lr-firebase="' + src + '"]');
    if (existing?.dataset.loaded === 'true') return Promise.resolve();
    const promise = new Promise((resolve, reject) => {
      const script = existing || document.createElement('script');
      if (!existing) { script.src = src; script.async = true; script.dataset.lrFirebase = src; }
      script.onload = () => { script.dataset.loaded = 'true'; resolve(); };
      script.onerror = () => { compatPromises.delete(src); reject(new Error('Firebase SDK 加载失败：' + src)); };
      if (!existing) document.head.appendChild(script);
    });
    compatPromises.set(src, promise);
    return promise;
  }
  function formatAuthDate(value) {
    if (!value) return '暂无记录';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '暂无记录';
    try { return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date); }
    catch { return date.toLocaleString(); }
  }
  function renderIdentity(user, message) {
    const statusNode = $('lrIdentityStatus'), uidNode = $('lrIdentityUid'), copy = $('lrIdentityCopy');
    const nicknameNode = $('lrIdentityNickname');
    const created = $('lrIdentityCreatedAt'), last = $('lrIdentityLastSeen');
    if (!statusNode && !uidNode && !copy && !nicknameNode) return;
    try {
      const entry = JSON.parse(localStorage.getItem('lr-entry-session-v1') || 'null');
      const nickname = user?.uid && entry?.uid === user.uid ? String(entry.nickname || '') : '';
      if (nicknameNode) nicknameNode.textContent = nickname || '尚未设置';
    } catch (_) { if (nicknameNode) nicknameNode.textContent = '尚未设置'; }
    if (message) {
      if (statusNode) statusNode.textContent = message;
      if (uidNode) uidNode.textContent = '暂不可用';
      if (copy) copy.disabled = true;
      if (created) created.textContent = '—';
      if (last) last.textContent = '—';
      return;
    }
    if (!user) {
      if (statusNode) statusNode.textContent = '正在建立匿名身份…';
      if (uidNode) uidNode.textContent = '正在获取…';
      if (copy) copy.disabled = true;
      return;
    }
    currentUser = user;
    if (statusNode) statusNode.textContent = user.isAnonymous ? '已连接 · 游客身份' : '已连接 · 正式账号';
    if (uidNode) uidNode.textContent = user.uid;
    if (copy) copy.disabled = !user.uid;
    if (created) created.textContent = formatAuthDate(user.metadata?.creationTime);
    if (last) last.textContent = formatAuthDate(user.metadata?.lastSignInTime);
  }
  async function initFirebase({ messaging = false } = {}) {
    if (!appConfigured()) throw new Error('请先在 firebase-config.js 填入 Firebase Web App 配置。');
    if (!firebaseCorePromise) {
      firebaseCorePromise = (async () => {
        const base = 'https://www.gstatic.com/firebasejs/' + SDK_VERSION + '/';
        await loadCompat(base + 'firebase-app-compat.js');
        await loadCompat(base + 'firebase-auth-compat.js');
        await loadCompat(base + 'firebase-firestore-compat.js');
        if (!firebase.apps.length) firebase.initializeApp(cfg());
        const auth = firebase.auth();
        await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
        let user = auth.currentUser;
        // Roll back the recently-added email/password link while preserving the
        // original anonymous UID. This only applies to password-only users;
        // other sign-in providers are never modified.
        if (user && user.isAnonymous === false) {
          const providers = (user.providerData || []).map(item => item.providerId).filter(Boolean);
          if (providers.length === 1 && providers[0] === 'password') {
            try {
              user = await user.unlink('password');
              await user.reload();
              user = auth.currentUser || user;
            } catch (error) {
              console.warn('[LOVE RECORD] email/password rollback could not be completed; keeping current Firebase identity', error);
            }
          }
        }
        if (!user) {
          const credential = await auth.signInAnonymously();
          user = credential?.user || auth.currentUser;
        }
        if (!authObserverBound) {
          authObserverBound = true;
          auth.onAuthStateChanged((nextUser) => {
            const previousUid = currentUser?.uid || '';
            currentUser = nextUser || null;
            renderIdentity(nextUser || null);
            if (nextUser?.uid && previousUid && previousUid !== nextUser.uid) {
              // Cloud consent belongs to a Firebase UID. Never carry one account's
              // consent over to a different account on the same browser.
              const prefs = read();
              if (prefs.cloudConsentGranted === true) write({ ...prefs, cloudConsentGranted: false, cloudContextSyncedAt: 0, cloudConversationCount: 0, cloudLastSyncError: '账号已切换，请在新账号下重新授权云端同步。' });
            }
            if (nextUser?.uid && previousUid !== nextUser.uid) {
              // When a guest switches to an existing registered account (or logs out
              // to a fresh guest), move this device's push registration to that UID.
              setTimeout(async () => {
                try {
                  await ensureUserDocument(nextUser, dbFor());
                  if (read().pushEnabled) await refreshRegisteredPushToken();
                } catch (error) { console.warn('[LOVE RECORD] auth identity follow-up failed', error); }
              }, 0);
            }
          });
        }
        currentUser = user || auth.currentUser || null;
        renderIdentity(currentUser);
        const db = firebase.firestore();
        if (currentUser?.uid) {
          try { await ensureUserDocument(currentUser, db); }
          catch (error) { console.warn('[LOVE RECORD] user index document is not writable yet; publish firestore.rules first', error); }
        }
        return { app: firebase.app(), auth, user: currentUser, db };
      })().catch((error) => { firebaseCorePromise = null; throw error; });
    }
    const core = await firebaseCorePromise;
    if (messaging) await loadCompat('https://www.gstatic.com/firebasejs/' + SDK_VERSION + '/firebase-messaging-compat.js');
    // Do not return the user snapshot captured at first initialization. Accounts
    // can be linked or switched later; always expose the current Auth user.
    return { ...core, user: core.auth.currentUser || null };
  }
  async function bootstrapIdentity() {
    if (!appConfigured()) { renderIdentity(null, '等待 Firebase Web 配置'); return null; }
    renderIdentity(null);
    try { const { user } = await initFirebase(); return user; }
    catch (error) {
      console.error('[LOVE RECORD] anonymous identity initialization failed', error);
      renderIdentity(null, '连接失败：' + (error?.message || String(error)));
      return null;
    }
  }
  async function prepareIdentitySwitch() {
    const settings = read();
    if (!currentUser?.uid || !settings.tokenHash) return true;
    await dbFor().collection('users').doc(currentUser.uid).collection('devices').doc(settings.tokenHash).set({
      active: false,
      signedOutAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    return true;
  }

  async function copyIdentity() {
    const uid = currentUser?.uid;
    if (!uid) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(uid);
      else {
        const field = document.createElement('textarea'); field.value = uid; field.style.position = 'fixed'; field.style.opacity = '0'; document.body.appendChild(field); field.select();
        const ok = document.execCommand('copy'); field.remove(); if (!ok) throw new Error('浏览器未允许复制');
      }
      if (typeof window.toast === 'function') window.toast('用户编号已复制');
      else { const node = $('lrIdentityStatus'); if (node) node.textContent = '用户编号已复制'; }
    } catch (error) {
      console.warn('[LOVE RECORD] copy UID failed', error);
      const node = $('lrIdentityStatus'); if (node) node.textContent = '复制失败，请长按 UID 手动复制';
    }
  }
  async function sha256Hex(value) {
    if (!crypto?.subtle) throw new Error('当前浏览器不支持安全摘要，无法生成设备登记编号。');
    const data = new TextEncoder().encode(String(value));
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  async function saveDeviceRecord(deviceId, data, transport) {
    const { user, db } = await initFirebase();
    if (!user?.uid) throw new Error('Firebase 用户身份尚未建立。');
    await ensureUserDocument(user, db);
    const collection = db.collection('users').doc(user.uid).collection('devices');
    const previousHash = read().tokenHash;
    if (previousHash && previousHash !== deviceId) {
      await collection.doc(previousHash).set({ active: false, rotatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
    }
    await collection.doc(deviceId).set({
      ...data, tokenHash: deviceId, transport, platform: transport === 'web-push' ? 'ios-home-screen-web-app' : 'android-web-fcm',
      userAgent: navigator.userAgent.slice(0, 180), active: true,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    write({ ...read(), pushEnabled: true, pushTransport: transport, tokenHash: deviceId, registeredAt: Date.now() });
  }
  async function enableIOSWebPush() {
    if (!isIOSHomeScreenApp()) {
      throw new Error('iPhone / iPad 需要先在 Safari 打开 LOVE RECORD，点「分享」→「添加到主屏幕」，再从主屏幕图标进入后启用通知。iOS / iPadOS 需为 16.4 或更新版本。');
    }
    if (!('serviceWorker' in navigator) || !('Notification' in window) || typeof PushManager === 'undefined') {
      throw new Error('当前 iOS 环境没有提供 Web Push 所需能力。请更新 iOS / iPadOS，并从主屏幕打开 LOVE RECORD。');
    }
    if (!window.LR_WEBPUSH_VAPID_PUBLIC_KEY) throw new Error('缺少 iOS Web Push 公钥配置，请检查 firebase-config.js。');
    status('正在确认 iPhone / iPad 通知权限…');
    // Request permission directly from the user's button interaction. iOS
    // requires Web Push to be initiated by an explicit user gesture.
    const registrationPromise = navigator.serviceWorker.ready;
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('你还没有允许通知。可以在 iPhone「设置 → 通知 → LOVE RECORD」中开启通知，再回来重新登记。');
    status('通知权限已允许，正在连接主屏幕 Web Push…');
    const registration = await registrationPromise;
    if (!registration.pushManager) throw new Error('当前 Service Worker 没有 PushManager。请从主屏幕重新打开 LOVE RECORD 后再试。');
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeBase64UrlKey(window.LR_WEBPUSH_VAPID_PUBLIC_KEY)
      });
    }
    const json = subscription.toJSON();
    if (!json?.endpoint || !json?.keys?.p256dh || !json?.keys?.auth) throw new Error('iOS 没有返回完整的 Web Push 订阅信息，请重新登记通知。');
    const subscriptionHash = await sha256Hex(json.endpoint);
    status('通知权限已确认，正在安全登记本机订阅…');
    await saveDeviceRecord(subscriptionHash, { subscription: json }, 'web-push');
    status('iPhone / iPad 通知登记成功。现在可以提交一次云端测试通知。');
    if (typeof window.toast === 'function') window.toast('iOS 通知已登记 ♡');
  }
  async function enablePush() {
    const ios = isIOSDevice();
    if (!appConfigured()) { status('请先完成 Firebase Web 配置。'); return; }
    if (ios && !window.LR_WEBPUSH_VAPID_PUBLIC_KEY) { status('缺少 iOS Web Push 公钥配置。'); return; }
    if (!ios && !window.LR_FIREBASE_VAPID_KEY) { status('请先填写 Firebase Web Push VAPID 公钥。'); return; }
    if (!('serviceWorker' in navigator) || !('Notification' in window)) { status('当前浏览器不支持网页通知。'); return; }
    if (!/^https:/.test(location.protocol) && location.hostname !== 'localhost') { status('网页通知需要 HTTPS 网站环境。'); return; }
    const button = $('lrBackgroundEnable'); if (button) button.disabled = true;
    try {
      if (ios) {
        await enableIOSWebPush();
        return;
      }
      // Android / desktop browsers use Firebase Cloud Messaging.
      status('正在确认通知权限…');
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('你还没有允许通知。请在 Android 设置 → 应用 → Chrome → 通知，或网站设置中允许 LOVE RECORD 发送通知。');
      status('通知权限已允许，正在连接 Firebase…');
      const { user } = await initFirebase({ messaging: true });
      if (!user?.uid) throw new Error('Firebase 匿名身份尚未建立。');
      const registration = await navigator.serviceWorker.ready;
      const messaging = firebase.messaging();
      bindForegroundMessaging(messaging);
      if (typeof messaging.isSupported === 'function' && !(await messaging.isSupported())) {
        throw new Error('当前浏览器不支持 Firebase Web Push。请使用最新版 Android Chrome，退出无痕模式后重试。');
      }
      status('正在向浏览器申请 FCM 推送令牌…');
      const token = await messaging.getToken({ vapidKey: window.LR_FIREBASE_VAPID_KEY, serviceWorkerRegistration: registration });
      if (!token) throw new Error('浏览器没有返回 FCM Token。请检查 Chrome 通知权限及 Firebase VAPID 公钥。');
      const tokenHash = await sha256Hex(token);
      status('已取得推送令牌，正在登记本机设备…');
      await saveDeviceRecord(tokenHash, { token }, 'fcm');
      status('本机通知登记成功。你可以提交云端测试通知。');
      if (typeof window.toast === 'function') window.toast('本机通知已登记 ♡');
    } catch (error) {
      console.error('[LOVE RECORD] push setup failed', error);
      const code = String(error?.code || '');
      if (code.includes('permission-denied')) status('设备登记被 Firestore 拒绝。请先发布 ZIP 内 firestore.rules，再重新登记。');
      else if (code.includes('failed-precondition') && /index/i.test(error?.message || '')) status('设备登记失败：Firestore 缺少索引。请把诊断信息截图发给我。');
      else status('通知登记未完成：' + (error?.message || String(error)));
      if (typeof window.toast === 'function') window.toast('通知登记未完成，请查看说明');
    } finally {
      if (button) button.disabled = false;
      render();
    }
  }
  function collectPreferences() {
    return {
      enabled: !!$('lrBackgroundActivityEnabled')?.checked,
      mode: $('lrBackgroundMode')?.value || 'interval',
      timezone: $('lrBackgroundTimezone')?.value || 'Asia/Shanghai',
      intervalMinutes: Math.max(15, Math.min(720, Number($('lrBackgroundInterval')?.value) || 120)),
      messagesPerRun: String($('lrBackgroundMessagesPerRun')?.value || '2-3') === '1' ? '1' : '2-3',
      quietHours: { enabled: !!$('lrBackgroundQuietEnabled')?.checked, start: $('lrBackgroundQuietStart')?.value || '23:00', end: $('lrBackgroundQuietEnd')?.value || '08:00' }
    };
  }
  async function savePreferences() {
    const button = $('lrBackgroundSavePrefs');
    const originalText = button?.textContent || '保存后台活动设置';
    if (button) { button.disabled = true; button.textContent = '保存中…'; }
    const prefs = collectPreferences();
    const old = read();
    const savedAt = Date.now();
    // `backgroundEnabled` is the authoritative cloud-background flag. It is
    // deliberately separate from each chat's `foregroundAutonomousEnabled`.
    write({ ...old, backgroundEnabled: prefs.enabled, activityEnabled: prefs.enabled, mode: prefs.mode, timezone: prefs.timezone, intervalMinutes: prefs.intervalMinutes, messagesPerRun: prefs.messagesPerRun, quietHours: prefs.quietHours, preferencesSavedAt: savedAt });
    try {
      const { user, db } = await initFirebase();
      await ensureUserDocument(user, db);
      await db.collection('users').doc(user.uid).collection('background').doc('settings').set({
        ...prefs,
        enabled: prefs.enabled,
        backgroundEnabled: prefs.enabled,
        settingsScope: 'cloud-background',
        syncingContext: false,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      aiStatus(prefs.enabled ? '后台保活总开关已同步 · 与前台自主发消息独立' : '云端后台保活已关闭 · 前台自主发消息不受影响');
      status('后台活动设置已保存到 Firebase。');
      if (typeof window.toast === 'function') window.toast('已保存 ♡');
      return { local: true, cloud: true };
    } catch (error) {
      console.error('[LOVE RECORD] save background preferences failed', error);
      const reason = error?.message || String(error);
      status('设置已保存在本机；云端同步失败：' + reason);
      if (typeof window.toast === 'function') window.toast('本机已保存，云端同步失败');
      return { local: true, cloud: false, reason };
    } finally {
      if (button) { button.disabled = false; button.textContent = originalText; }
      render();
    }
  }
  async function setConversationControl(type, conversationId, enabled, intervalMinutes = null) {
    const kind = type === 'group' ? 'group' : type === 'single' ? 'single' : '';
    const id = String(conversationId || '').trim();
    if (!kind || !id || id.length > 180) throw new Error('聊天类型或聊天 ID 无效。');
    let controls = {};
    try { controls = JSON.parse(localStorage.getItem(CONTROL_KEY) || '{}') || {}; } catch { controls = {}; }
    const key = kind + ':' + id;
    const interval = intervalMinutes == null || intervalMinutes === '' ? null : Math.max(15, Math.min(720, Number(intervalMinutes) || 120));
    controls[key] = { type: kind, conversationId: id, enabled: !!enabled, backgroundEnabled: !!enabled, intervalMinutes: interval, updatedAt: Date.now() };
    localStorage.setItem(CONTROL_KEY, JSON.stringify(controls));
    try {
      const { user, db } = await initFirebase();
      await ensureUserDocument(user, db);
      const controlId = await sha256Hex(kind + ':' + id);
      const stamp = firebase.firestore.FieldValue.serverTimestamp();
      await db.collection('users').doc(user.uid).collection('background').doc('settings').collection('conversations').doc(controlId).set({
        type: kind, conversationId: id, enabled: !!enabled, backgroundEnabled: !!enabled,
        deletedLocally: false, ...(enabled ? { removedAt: firebase.firestore.FieldValue.delete() } : {}),
        intervalMinutes: interval, updatedAt: stamp
      }, { merge: true });
      // Disabling a chat also disables its already-synced context immediately;
      // otherwise the cloud scheduler could continue generating after opt-out.
      const contextRef = db.collection('users').doc(user.uid).collection('background').doc('conversations').collection('items').doc(controlId);
      const contextSnap = await contextRef.get();
      if (contextSnap.exists) await contextRef.set({ enabled: !!enabled, deletedLocally: false, ...(enabled ? { removedAt: firebase.firestore.FieldValue.delete() } : {}), updatedAt: stamp }, { merge: true });
      if (enabled) scheduleCloudContextSync();
      status(enabled ? '已重新启用这条聊天的云端后台活动；旧的本地删除标记已清除，资料同步将在几秒后开始。' : '这条聊天的云端后台活动已暂停；不会再为它生成新消息。');
      return { local: true, cloud: true };
    } catch (error) {
      console.warn('[LOVE RECORD] background conversation control cloud sync pending', error);
      status('聊天后台开关已保存在本机；云端同步失败：' + (error?.message || String(error)));
      return { local: true, cloud: false, reason: error?.message || String(error) };
    }
  }
  async function removeConversation(type, conversationId) {
    const kind = type === 'group' ? 'group' : 'single';
    const id = String(conversationId || '').trim();
    if (!id) return { local: false, cloud: false };
    const key = kind + ':' + id;
    let controls = {}; try { controls = JSON.parse(localStorage.getItem(CONTROL_KEY) || '{}') || {}; } catch {}
    if (controls[key]) controls[key] = { ...controls[key], enabled: false, removedAt: Date.now(), updatedAt: Date.now() };
    localStorage.setItem(CONTROL_KEY, JSON.stringify(controls));
    try { window.LRMessageUX?.removeConversation?.(kind, id); } catch {}
    try { window.LRForegroundAutonomy?.removeConversation?.(kind, id); } catch {}
    try {
      const { user, db } = await initFirebase(); await ensureUserDocument(user, db);
      const controlId = await sha256Hex(kind + ':' + id);
      const stamp = firebase.firestore.FieldValue.serverTimestamp();
      const root = db.collection('users').doc(user.uid).collection('background');
      await root.doc('settings').collection('conversations').doc(controlId).set({ type:kind, conversationId:id, enabled:false, deletedLocally:true, removedAt:stamp, updatedAt:stamp }, { merge:true });
      await root.doc('conversations').collection('items').doc(controlId).set({ enabled:false, deletedLocally:true, removedAt:stamp, updatedAt:stamp }, { merge:true });
      const pending = await root.doc('messages').collection('items').where('conversationId','==',id).limit(100).get();
      const batch = db.batch(); const stale = pending.docs.filter(d => d.data()?.status === 'pending' && d.data()?.type === kind);
      stale.forEach(d => batch.update(d.ref,{ status:'discarded-deleted-conversation', discardedAt:stamp }));
      if (stale.length) await batch.commit();
      try { const reg = await navigator.serviceWorker?.ready; const shown = await reg?.getNotifications?.(); (shown || []).filter(n => String(n.data?.conversationId || '') === id).forEach(n => n.close()); } catch {}
      return { local:true, cloud:true, discarded:stale.length };
    } catch (error) {
      console.warn('[LOVE RECORD] cloud conversation removal queued for next reconciliation', error);
      scheduleCloudContextSync();
      return { local:true, cloud:false, reason:error?.message || String(error) };
    }
  }

  function getEnabledControls() {
    try {
      const controls = JSON.parse(localStorage.getItem(CONTROL_KEY) || '{}') || {};
      return Object.values(controls).filter((x) => x && x.enabled === true && x.backgroundEnabled !== false && ['single', 'group'].includes(x.type) && x.conversationId);
    } catch { return []; }
  }
  function isConversationEnabled(type, conversationId) {
    const settings = read();
    if (!settings.activityEnabled) return false;
    return getEnabledControls().some((x) => x.type === (type === 'group' ? 'group' : 'single') && String(x.conversationId) === String(conversationId));
  }
  async function setGlobalActivityEnabled(enabled) {
    const old = read(); write({ ...old, activityEnabled: !!enabled, backgroundEnabled: !!enabled });
    const input = $('lrBackgroundActivityEnabled'); if (input) input.checked = !!enabled;
    return savePreferences();
  }

  let foregroundMessagingBound = false;
  function bindForegroundMessaging(messagingInstance) {
    if (foregroundMessagingBound || !messagingInstance || typeof messagingInstance.onMessage !== 'function') return;
    foregroundMessagingBound = true;
    messagingInstance.onMessage(() => {
      syncIncomingMessages().catch((error) => console.warn('[LOVE RECORD] foreground push sync failed', error));
    });
  }
  async function refreshRegisteredPushToken() {
    const settings = read();
    if (!settings.pushEnabled || !('Notification' in window) || Notification.permission !== 'granted') return false;
    try {
      if (settings.pushTransport === 'web-push' || (isIOSDevice() && settings.tokenHash)) {
        if (!window.LR_WEBPUSH_VAPID_PUBLIC_KEY || !('serviceWorker' in navigator)) return false;
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager?.getSubscription();
        if (!subscription) return false;
        const json = subscription.toJSON();
        const tokenHash = await sha256Hex(json.endpoint);
        const { user, db } = await initFirebase();
        if (!user?.uid) return false;
        await ensureUserDocument(user, db);
        await saveDeviceRecord(tokenHash, { subscription: json }, 'web-push');
        return true;
      }
      if (!window.LR_FIREBASE_VAPID_KEY || !pushConfigured()) return false;
      const { user, db } = await initFirebase({ messaging: true });
      if (!user?.uid) return false;
      await ensureUserDocument(user, db);
      const registration = await navigator.serviceWorker.ready;
      const messagingInstance = firebase.messaging();
      bindForegroundMessaging(messagingInstance);
      const token = await messagingInstance.getToken({ vapidKey: window.LR_FIREBASE_VAPID_KEY, serviceWorkerRegistration: registration });
      if (!token) return false;
      const tokenHash = await sha256Hex(token);
      const deviceCollection = db.collection('users').doc(user.uid).collection('devices');
      const previousHash = settings.tokenHash;
      if (previousHash && previousHash !== tokenHash) {
        await deviceCollection.doc(previousHash).set({ active: false, rotatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
      }
      await deviceCollection.doc(tokenHash).set({
        token, tokenHash, transport: 'fcm', platform: 'android-web-fcm', userAgent: navigator.userAgent.slice(0, 180),
        active: true, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      write({ ...read(), pushEnabled: true, pushTransport: 'fcm', tokenHash, registeredAt: Date.now() });
      return true;
    } catch (error) {
      console.warn('[LOVE RECORD] silent FCM token refresh skipped', error);
      return false;
    }
  }
  async function sendTestPush() {
    const button = $('lrBackgroundTestPush'); if (button) button.disabled = true;
    try {
      const { user, db } = await initFirebase();
      await ensureUserDocument(user, db);
      const devices = await db.collection('users').doc(user.uid).collection('devices').where('active', '==', true).limit(10).get();
      if (devices.empty) throw new Error('还没有登记可用设备。请先点击上方的通知启用按钮，允许通知并完成设备登记。');
      const requestId = 'test-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      await db.collection('users').doc(user.uid).collection('background').doc('requests').collection('queue').doc(requestId).set({
        type: 'test-push', status: 'pending', createdAt: Date.now(), deviceCount: devices.size,
        requestedTransport: read().pushTransport || 'unknown'
      });
      const message = '测试请求已进入云端队列。请到 GitHub Actions 手动运行 LOVE RECORD Background CHAR；只有工作流日志显示推送成功后，手机才会收到「云端推送测试成功」。此处不会伪造本机通知。';
      status(message);
      if (typeof window.toast === 'function') window.toast('云端测试通知已排队 ♡');
    } catch (error) {
      console.error('[LOVE RECORD] test push enqueue failed', error);
      status('测试通知未能提交：' + (error?.message || String(error)));
      if (typeof window.toast === 'function') window.toast('测试请求没有提交，请查看提示');
    } finally { if (button) button.disabled = false; render(); }
  }
  async function syncCloudContext(options = {}) {
    const silent = options === true || options?.silent === true;
    const button = $('lrBackgroundSyncContext');
    if (contextSyncInFlight || (silent && automaticContextSyncBusy)) {
      if (!silent) status('云端资料正在同步，请等当前同步完成后再操作。');
      return { skipped: true, reason: 'sync-in-progress' };
    }
    contextSyncInFlight = true;
    if (button && !silent) { button.disabled = true; button.textContent = '正在同步云端资料…'; }
    if (silent) automaticContextSyncBusy = true;
    let activeRoot = null;
    let syncPauseStarted = false;
    let resumePreferences = null;
    try {
      if (typeof window.__LOVE_RECORD_GET_BACKGROUND_CONTEXT !== 'function') throw new Error('聊天资料读取模块尚未就绪，请刷新 LOVE RECORD 后重试。');
      const { user, db } = await initFirebase();
      await ensureUserDocument(user, db);
      const snapshot = await window.__LOVE_RECORD_GET_BACKGROUND_CONTEXT();
      const root = db.collection('users').doc(user.uid);
      activeRoot = root;
      const priorConsent = read().cloudConsentGranted === true;
      if (Array.isArray(snapshot?.unresolvedControls) && snapshot.unresolvedControls.length) {
        const ids = snapshot.unresolvedControls.slice(0, 3).map(x => String(x).slice(0, 48)).join('、');
        throw new Error('检测到 ' + snapshot.unresolvedControls.length + ' 条已开启后台保活的单聊，但暂时无法匹配对应人物资料（' + ids + '）。为避免误关闭云端聊天，本次同步已安全停止；请先确认联系人资料已加载完整，再重试。');
      }
      // The context getter only returns conversations selected by the local
      // per-chat background controls. Do not re-check the mirrored chat-meta
      // flag here: older builds could leave it stale and falsely revoke a live chat.
      const eligibleConversations = (Array.isArray(snapshot?.conversations) ? snapshot.conversations : [])
        .filter(c => ['single', 'group'].includes(c?.type) && String(c?.conversationId || '').trim());
      const desired = new Set(eligibleConversations.map(c => c.type + ':' + String(c.conversationId).trim()));
      // Revoke remote controls that no longer exist in the local contact/group list.
      let disabledRemoteCount = 0;
      if (priorConsent) {
        const oldControls = await root.collection('background').doc('settings').collection('conversations').get();
        for (const oldDoc of oldControls.docs) {
          const old = oldDoc.data() || {};
          const oldKey = (old.type === 'group' ? 'group' : 'single') + ':' + String(old.conversationId || '');
          if (old.enabled === true && !desired.has(oldKey)) {
            const stamp = firebase.firestore.FieldValue.serverTimestamp();
            await oldDoc.ref.set({ enabled:false, deletedLocally:true, removedAt:stamp, updatedAt:stamp }, { merge:true });
            await root.collection('background').doc('conversations').collection('items').doc(oldDoc.id).set({ enabled:false, deletedLocally:true, removedAt:stamp, updatedAt:stamp }, { merge:true });
            const pending = await root.collection('background').doc('messages').collection('items').where('conversationId','==',String(old.conversationId || '')).limit(100).get();
            const batch = db.batch(); const stale = pending.docs.filter(d => d.data()?.status === 'pending' && d.data()?.type === (old.type === 'group' ? 'group' : 'single'));
            stale.forEach(d => batch.update(d.ref,{ status:'discarded-deleted-conversation', discardedAt:stamp }));
            if (stale.length) await batch.commit();
            disabledRemoteCount++;
          }
        }
        let localControls = {}; try { localControls = JSON.parse(localStorage.getItem(CONTROL_KEY) || '{}') || {}; } catch {}
        let localChanged = false;
        Object.entries(localControls).forEach(([key,value]) => { if (value?.enabled === true && !desired.has(key)) { localControls[key] = { ...value, enabled:false, removedAt:Date.now(), updatedAt:Date.now() }; localChanged = true; } });
        if (localChanged) localStorage.setItem(CONTROL_KEY, JSON.stringify(localControls));
      }
      if (!eligibleConversations.length) {
        // No eligible chats must not switch off the user's global preference.
        // The global cloud switch remains exactly as selected; only per-chat
        // controls are disabled until the user enables a conversation again.
        if (priorConsent) await root.collection('background').doc('settings').set({
          ...collectPreferences(),
          enabled: !!collectPreferences().enabled,
          backgroundEnabled: !!collectPreferences().enabled,
          settingsScope: 'cloud-background',
          syncingContext: false,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge:true });
        const old = read(); write({ ...old, cloudContextSyncedAt:Date.now(), cloudConversationCount:0, cloudLastSyncError:'', cloudLastSyncStatus:'success' });
        aiStatus('暂未发现已开启后台保活的聊天；全局开关未改变。');
        if (!silent) status('本次未同步任何聊天：请先进入目标单聊设置，确认「允许后台保活」已开启，再重新同步。全局后台开关未改变。');
        return { ok:true, conversationCount:0, disabledRemoteCount };
      }
      if (!snapshot?.apiConfig?.apiBase || !snapshot?.apiConfig?.apiKey || !snapshot?.apiConfig?.apiModel) {
        throw new Error('请先在 LOVE RECORD 的 AI/API 设置中连接一个可用模型。');
      }

      const accepted = priorConsent || window.confirm(
        '开启 CHAR 云端后台活动前，请确认你了解以下内容：\n\n' +
        '1. 只同步已开启「允许后台保活」的聊天角色设定、世界书/长期记忆摘要，以及最近 20 条文字消息。\n' +
        '2. 当前 AI API 地址、模型与 API Key 会加密传输并保存在你自己的 Firebase UID 私有数据路径；GitHub Actions 会读取它们执行定时任务。\n' +
        '3. 图片、语音、表情包附件和完整本地备份不会上传。\n' +
        '4. AI 请求会发送到你选择的 API 服务商；Firebase 项目所有者及持有后台服务凭证的人也具备相应云端访问权限。\n\n' +
        '只有在你同意这些数据流向后，才会继续同步。是否授权？'
      );
      if (!accepted) { if (!silent) status('已取消云端同步；本机数据没有上传。'); return { cancelled: true }; }
      const now = Date.now();
      const api = snapshot.apiConfig;
      const prefs = collectPreferences();
      resumePreferences = prefs;
      // Pause the cloud runner while replacing a previously synced snapshot.
      await root.collection('background').doc('settings').set({ ...prefs, enabled: false, backgroundEnabled: false, settingsScope: 'cloud-background', syncingContext: true, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      syncPauseStarted = true;
      await root.collection('background').doc('private').collection('secrets').doc('apiConfig').set({
        apiBase: String(api.apiBase).replace(/\/+$/, '').slice(0, 500),
        apiKey: String(api.apiKey).slice(0, 4000),
        apiModel: String(api.apiModel).slice(0, 200),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      for (const conversation of eligibleConversations) {
        const kind = conversation.type === 'group' ? 'group' : 'single';
        const id = String(conversation.conversationId || '').trim();
        if (!id) continue;
        const refId = await sha256Hex(kind + ':' + id);
        const clean = {
          type: kind, conversationId: id, enabled: true, deletedLocally: false, removedAt: firebase.firestore.FieldValue.delete(),
          timeZone: String(conversation.timeZone || prefs.timezone || 'Asia/Shanghai').slice(0, 80),
          strongTimeAwarenessEnabled: conversation.strongTimeAwarenessEnabled !== false,
          intervalMinutes: conversation.intervalMinutes == null ? null : Math.max(15, Math.min(720, Number(conversation.intervalMinutes) || 120)),
          name: String(conversation.name || '').slice(0, 120),
          person: conversation.person || null,
          members: Array.isArray(conversation.members) ? conversation.members.slice(0, 12) : [],
          userPersona: conversation.userPersona || null,
          userProfile: conversation.userProfile ? { nickname: String(conversation.userProfile.nickname || '').slice(0, 80), avatar: conversation.userProfile.avatar ? '已设置' : '' } : null,
          worldContext: String(conversation.worldContext || '').slice(0, 12000),
          longMemory: String(conversation.longMemory || '').slice(0, 10000),
          announcement: String(conversation.announcement || '').slice(0, 2000),
          recentMessages: (Array.isArray(conversation.recentMessages) ? conversation.recentMessages : []).slice(-20).map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            name: String(m.name || '').slice(0, 80), text: String(m.text || '').slice(0, 1800), at: Number(m.at) || now
          })).filter((m) => m.text),
          syncedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        await root.collection('background').doc('conversations').collection('items').doc(refId).set(clean, { merge: true });
        await root.collection('background').doc('settings').collection('conversations').doc(refId).set({
          type: kind, conversationId: id, enabled: true, backgroundEnabled: true, deletedLocally: false, removedAt: firebase.firestore.FieldValue.delete(), intervalMinutes: clean.intervalMinutes, timeZone: clean.timeZone, strongTimeAwarenessEnabled: clean.strongTimeAwarenessEnabled, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      }
      await root.collection('background').doc('settings').set({ ...prefs, enabled: !!prefs.enabled, backgroundEnabled: !!prefs.enabled, settingsScope: 'cloud-background', syncingContext: false, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      syncPauseStarted = false;
      // Publish the consent flag only after settings, API config and all conversation snapshots are saved.
      await root.collection('background').doc('cloudProfile').set({
        consentToBackgroundAI: true, userName: String(snapshot.userName || '用户').slice(0, 80),
        syncedAt: firebase.firestore.FieldValue.serverTimestamp(), schemaVersion: 2
      }, { merge: true });
      const old = read(); write({ ...old, cloudConsentGranted: true, cloudContextSyncedAt: now, cloudConversationCount: eligibleConversations.length, cloudLastSyncError:'', cloudLastSyncStatus:'success' });
      aiStatus('已同步 ' + eligibleConversations.length + ' 个聊天 · 旧删除标记已清除 · 等待云端定时任务');
      if (!silent) { status('同步成功：已将 ' + eligibleConversations.length + ' 个后台聊天、角色资料、近期记忆及 API 配置更新到云端。旧的误删除标记已重置。'); if (typeof window.toast === 'function') window.toast('云端资料同步成功 · ' + eligibleConversations.length + ' 个聊天'); }
      return { ok: true, conversationCount: eligibleConversations.length };
    } catch (error) {
      console.error('[LOVE RECORD] cloud context sync failed', error);
      const reason = error?.message || String(error);
      const old = read(); write({ ...old, cloudLastSyncError: reason.slice(0, 220), cloudLastSyncStatus:'error' });
      if (syncPauseStarted && activeRoot) {
        try {
          const prefs = resumePreferences || collectPreferences();
          await activeRoot.collection('background').doc('settings').set({ ...prefs, enabled: !!prefs.enabled, backgroundEnabled: !!prefs.enabled, settingsScope: 'cloud-background', syncingContext: false, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge:true });
        } catch (resumeError) { console.warn('[LOVE RECORD] unable to release cloud sync pause after failure', resumeError); }
      }
      if (!silent) status('云端同步未完成：' + reason + '。后台任务已尝试恢复，不会把这次失败当作同步成功。');
      return { ok: false, error: reason };
    } finally {
      contextSyncInFlight = false;
      if (button && !silent) { button.disabled = false; button.textContent = '同步角色资料与近期记忆到云端'; }
      if (silent) automaticContextSyncBusy = false;
      render();
    }
  }
  function scheduleCloudContextSync() {
    if (read().cloudConsentGranted !== true || !navigator.onLine) return;
    clearTimeout(contextSyncTimer);
    contextSyncTimer = setTimeout(() => syncCloudContext({ silent: true }).catch((error) => console.warn('[LOVE RECORD] automatic context sync failed', error)), 5000);
  }
  async function syncIncomingMessages() {
    if (!appConfigured() || !currentUser?.uid || !navigator.onLine) return 0;
    try {
      const { db, user } = await initFirebase();
      const root = db.collection('users').doc(user.uid).collection('background').doc('messages').collection('items');
      const snap = await root.where('status', '==', 'pending').limit(20).get();
      if (snap.empty) return 0;
      let imported = 0;
      for (const doc of snap.docs) {
        const message = doc.data() || {};
        try {
          const conversationId = String(message.conversationId || '');
          let existsLocally = false;
          if (message.type === 'group') {
            const group = await window.LRGroupChatActions?.getGroup?.(conversationId);
            existsLocally = !!group;
          } else {
            const contacts = typeof window.readChatContacts === 'function' ? window.readChatContacts().map(String) : [];
            const person = typeof window.contactById === 'function' ? window.contactById(conversationId) : null;
            existsLocally = contacts.includes(conversationId) && !!person;
          }
          if (!existsLocally) {
            await doc.ref.update({ status:'discarded-deleted-conversation', discardedAt:firebase.firestore.FieldValue.serverTimestamp() });
            window.LRMessageUX?.removeConversation?.(message.type === 'group' ? 'group' : 'single', conversationId);
            continue;
          }
          if (message.type === 'group') {
            if (!window.LRGroupChatActions?.appendMessage) continue;
            await window.LRGroupChatActions.appendMessage({
              senderType: 'character', senderId: String(message.senderId || ''),
              senderNameSnapshot: String(message.senderName || '角色'), text: String(message.text || '')
            }, String(message.conversationId || ''));
          } else {
            const id = String(message.conversationId || '');
            if (!id || !String(message.text || '').trim()) continue;
            if (typeof window.readChatThreads !== 'function' || typeof window.writeChatThreads !== 'function') throw new Error('聊天记录模块尚未就绪，消息已保留在云端，稍后会重试导入。');
            const all = window.readChatThreads();
            const thread = Array.isArray(all[id]) ? all[id].slice() : [];
            if (!thread.some((m) => m.backgroundMessageId === doc.id)) {
              thread.push({ role: 'assistant', text: String(message.text).slice(0, 4000), at: Number(message.createdAt) || Date.now(), backgroundMessageId: doc.id });
              all[id] = thread;
              if (typeof window.writeChatThreads === 'function') await window.writeChatThreads(all);
            }
          }
          window.LRMessageUX?.recordIncoming?.(message.type === 'group' ? 'group' : 'single', String(message.conversationId || ''), doc.id, { title: String(message.type === 'group' ? (message.senderName ? message.senderName + ' · 群聊' : '群聊') : (message.senderName || '角色')), preview: String(message.text || '有新的消息') });
          await doc.ref.update({ status: 'imported', importedAt: firebase.firestore.FieldValue.serverTimestamp() });
          imported++;
        } catch (error) { console.warn('[LOVE RECORD] unable to import a cloud CHAR message', error); }
      }
      if (imported && typeof window.renderChat === 'function') window.renderChat();
      return imported;
    } catch (error) {
      console.warn('[LOVE RECORD] cloud message sync skipped', error);
      return 0;
    }
  }
  function escapeCheckHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  async function testBackgroundRuntime() {
    const button = $('lrBackgroundRunCheck');
    const summary = $('lrBackgroundCheckSummary');
    const details = $('lrBackgroundCheckDetails');
    if (button) button.disabled = true;
    if (summary) summary.textContent = '正在检测…';
    const checks = [];
    const add = (name, value, level = 'info') => checks.push({ name, value, level });
    try {
      const secure = location.protocol === 'https:' || location.hostname === 'localhost';
      add('HTTPS 安全环境', secure ? '当前环境符合要求' : '当前不是 HTTPS；推送功能需要 HTTPS', secure ? 'ok' : 'warn');
      const configured = appConfigured();
      add('Firebase Web 配置', configured ? '已检测到必要配置项' : '尚未填写完整配置', configured ? 'ok' : 'warn');
      if (configured) {
        const user = await bootstrapIdentity();
        if (user?.uid) {
          add('Firebase 用户身份', (user.isAnonymous ? '游客模式' : '正式账号') + ' · UID ' + user.uid.slice(0, 8) + '…', 'ok');
          try {
            const rootDoc = await dbFor().collection('users').doc(user.uid).get();
            add('Firestore 用户空间', rootDoc.exists ? '已建立用户索引' : '用户索引尚未建立；需检查 Firestore Rules', rootDoc.exists ? 'ok' : 'warn');
          } catch (error) { add('Firestore 用户空间', '访问失败：' + (error?.message || error), 'warn'); }
        } else add('Firebase 用户身份', '未能确认登录', 'warn');
      }
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration('./').catch(() => null);
        const worker = registration && (registration.active || registration.waiting || registration.installing);
        add('Service Worker', worker ? '已找到注册记录 · ' + worker.state : '尚未找到注册记录', worker?.state === 'activated' ? 'ok' : 'warn');
      } else add('Service Worker', '当前浏览器不支持', 'warn');
      const permission = 'Notification' in window ? Notification.permission : 'unsupported';
      add('通知权限', permission === 'granted' ? '已允许' : permission === 'denied' ? '已拒绝' : '尚未允许/不支持', permission === 'granted' ? 'ok' : 'warn');
      if (isIOSDevice()) {
        const installed = isIOSHomeScreenApp();
        add('iOS 主屏幕 Web App', installed ? '已从主屏幕独立运行' : '尚未安装；Safari → 分享 → 添加到主屏幕', installed ? 'ok' : 'warn');
        add('iOS Web Push 公钥', window.LR_WEBPUSH_VAPID_PUBLIC_KEY ? '已配置' : '尚未配置', window.LR_WEBPUSH_VAPID_PUBLIC_KEY ? 'ok' : 'warn');
      } else add('Firebase FCM VAPID 公钥', window.LR_FIREBASE_VAPID_KEY ? '已配置' : '尚未配置', window.LR_FIREBASE_VAPID_KEY ? 'ok' : 'warn');
      const settings = read();
      let registered = false;
      if (settings.tokenHash && currentUser?.uid && appConfigured()) {
        try {
          const doc = await dbFor().collection('users').doc(currentUser.uid).collection('devices').doc(settings.tokenHash).get();
          registered = doc.exists && doc.data()?.active === true;
        } catch (error) { add('Firestore 设备登记', '读取失败：' + (error?.message || error), 'warn'); }
      }
      add('本机推送登记', registered ? ('已登记 · ' + (settings.pushTransport === 'web-push' ? 'iOS 标准 Web Push' : 'Android Firebase FCM')) : '尚未在 Firestore 确认登记', registered ? 'ok' : 'warn');
      add('后台保活总开关', settings.backgroundEnabled ? '已开启（本机设置；独立于前台自主发消息）' : '未开启（本机设置）', settings.backgroundEnabled ? 'ok' : 'info');
      add('CHAR 云端同步', settings.cloudLastSyncError ? ('上次同步失败：' + String(settings.cloudLastSyncError).slice(0, 100)) : settings.cloudContextSyncedAt ? ('上次成功同步 ' + Number(settings.cloudConversationCount || 0) + ' 个聊天；仍需云端工作进程执行') : '尚未同步角色/记忆/API 配置', settings.cloudLastSyncError ? 'warn' : settings.cloudContextSyncedAt ? 'ok' : 'warn');
      try {
        const cloudSettingsSnap = await dbFor().collection('users').doc(currentUser.uid).collection('background').doc('settings').get();
        const cloudSettings = cloudSettingsSnap.exists ? (cloudSettingsSnap.data() || {}) : {};
        const lastWorkerCheckAt = Number(cloudSettings.lastWorkerCheckAt) || 0;
        const lastWorkerSource = String(cloudSettings.lastWorkerSource || '未知执行器');
        add('云端最近巡检', lastWorkerCheckAt ? (new Date(lastWorkerCheckAt).toLocaleString('zh-CN', { hour12: false }) + ' · ' + lastWorkerSource) : '尚未收到云端工作进程心跳', lastWorkerCheckAt ? 'ok' : 'warn');
      } catch (error) { add('云端最近巡检', '读取失败：' + (error?.message || error), 'warn'); }
      add('云端定时任务', 'GitHub Actions 免费模式约每 5 分钟巡检，可能延迟或漏触发；可选 Cloud Scheduler + Cloud Run 提高调度稳定性。', 'info');
      const passed = checks.filter((x) => x.level === 'ok').length;
      const pending = checks.filter((x) => x.level === 'warn').length;
      if (summary) summary.textContent = '检测完成 · ' + passed + ' 项通过 · ' + pending + ' 项待处理';
      if (details) details.innerHTML = checks.map((x) => '<div class="check-row"><span>' + escapeCheckHtml(x.name) + '</span><strong>' + escapeCheckHtml(x.value) + '</strong></div>').join('');
    } catch (error) {
      console.error('[LOVE RECORD] background runtime check failed', error);
      if (summary) summary.textContent = '检测未完成';
      if (details) details.textContent = '检测过程中发生错误：' + (error?.message || String(error));
    } finally { if (button) button.disabled = false; }
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('lrIdentityCopy')?.addEventListener('click', copyIdentity);
    if ($('lrBackgroundCard')) {
      $('lrBackgroundEnable')?.addEventListener('click', enablePush);
      $('lrBackgroundSavePrefs')?.addEventListener('click', savePreferences);
      $('lrBackgroundTestPush')?.addEventListener('click', sendTestPush);
      $('lrBackgroundSyncContext')?.addEventListener('click', syncCloudContext);
      $('lrBackgroundRunCheck')?.addEventListener('click', testBackgroundRuntime);
      render();
    }
    bootstrapIdentity().then(async () => {
      await refreshRegisteredPushToken();
      await syncIncomingMessages();
      if (read().cloudConsentGranted === true) scheduleCloudContextSync();
    });
  });
  window.addEventListener('lr-chat-threads-updated', scheduleCloudContextSync);
  window.addEventListener('lr-group-chat-updated', scheduleCloudContextSync);
  window.addEventListener('lr-self-personas-updated', scheduleCloudContextSync);
  window.addEventListener('lr-people-updated', scheduleCloudContextSync);
  window.addEventListener('lr-contacts-updated', scheduleCloudContextSync);
  window.addEventListener('lr-worldbooks-updated', scheduleCloudContextSync);
  window.addEventListener('lr-chat-meta-updated', scheduleCloudContextSync);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncIncomingMessages();
      if (read().cloudConsentGranted === true) scheduleCloudContextSync();
    }
  });
  window.addEventListener('online', () => { syncIncomingMessages(); scheduleCloudContextSync(); });
  setInterval(() => {
    if (document.visibilityState === 'visible') {
      syncIncomingMessages();
      if (read().cloudConsentGranted === true) scheduleCloudContextSync();
    }
  }, 5 * 60 * 1000);
  window.LRBackground = {
    render, enablePush, refreshRegisteredPushToken, savePreferences, sendTestPush, syncCloudContext, syncIncomingMessages,
    testBackgroundRuntime, setConversationControl, removeConversation, getEnabledControls, isConversationEnabled, prepareIdentitySwitch,
    setGlobalActivityEnabled, isConfigured: appConfigured, isPushConfigured: pushConfigured,
    ensureIdentity: bootstrapIdentity, getCurrentUser: () => currentUser
  };
})();
