/* LOVE RECORD · Invite-only anonymous entry gate
 * Checks an existing Firebase anonymous UID while the opening animation plays.
 * Returning visitors go straight to the app; only first-time visitors see the form.
 * The shared passphrase is verified by Firestore Security Rules against
 * privateConfig/entryGate and is deliberately NOT shipped in this file.
 */
(() => {
  'use strict';
  if (window.__LR_ENTRY_GATE_V1__) return;
  window.__LR_ENTRY_GATE_V1__ = true;

  const SESSION_KEY = 'lr-entry-session-v1';
  const NICKNAME_KEY = 'lr-entry-nickname-v1';
  const $ = (id) => document.getElementById(id);
  let currentUser = null;
  let busy = false;
  let gateRoot = null;
  let gateSheet = null;

  const validNickname = (value) => {
    const name = String(value || '').trim();
    return name.length > 0 && [...name].length <= 24;
  };
  const readSession = () => {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
    catch (_) { return null; }
  };
  const saveSession = (uid, nickname) => {
    const name = String(nickname || '').trim();
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ uid, nickname: name, acceptedAt: Date.now() }));
      localStorage.setItem(NICKNAME_KEY, name);
    } catch (error) { console.warn('[LOVE RECORD] entry session cache unavailable', error); }
    const nameNode = $('lrIdentityNickname');
    if (nameNode) nameNode.textContent = name;
  };
  const removeGate = () => {
    if (!gateRoot) return;
    // Capture a stable reference before clearing the shared variable.
    const closingRoot = gateRoot;
    gateRoot = null;
    gateSheet = null;
    closingRoot.setAttribute('aria-hidden', 'true');
    closingRoot.style.pointerEvents = 'none';
    closingRoot.classList.remove('is-visible');
    window.setTimeout(() => {
      if (closingRoot.isConnected) closingRoot.remove();
    }, 280);
  };
  const signalAccepted = (uid, nickname) => {
    saveSession(uid, nickname);
    removeGate();
    window.dispatchEvent(new CustomEvent('lr:entry-accepted', { detail: { uid, nickname } }));
  };
  const waitForOpening = () => {
    if (document.documentElement.dataset.lrOpeningFinished === '1') return Promise.resolve();
    return new Promise((resolve) => window.addEventListener('lr:opening-finished', resolve, { once: true }));
  };
  const waitForBackground = async () => {
    for (let i = 0; i < 120; i += 1) {
      if (window.LRBackground?.ensureIdentity) return window.LRBackground;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('匿名身份模块尚未加载，请刷新页面重试。');
  };
  const getIdentity = async () => {
    const background = await waitForBackground();
    const user = await background.ensureIdentity();
    const actual = user || background.getCurrentUser?.();
    if (!actual?.uid) throw new Error('当前设备尚未建立 Firebase 身份，请刷新页面后重试。');
    currentUser = actual;
    return actual;
  };
  const getDb = () => {
    if (!window.firebase?.firestore) throw new Error('Firebase 数据库模块尚未就绪。');
    return window.firebase.firestore();
  };
  const setStatus = (message, kind = '') => {
    const node = $('lrEntryStatus');
    if (!node) return;
    node.textContent = message;
    node.className = 'lr-entry-status' + (kind ? ' ' + kind : '');
  };
  const saveNicknameToUserProfile = async (uid, nickname) => {
    try {
      await getDb().collection('users').doc(uid).set({ nickname, displayName: nickname, nicknameUpdatedAt: window.firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
    } catch (error) {
      console.warn('[LOVE RECORD] could not mirror entry nickname to user root', error);
    }
  };
  const validExistingProfile = (uid, data) => {
    const nickname = String(data?.nickname || '').trim();
    return !!data?.uid && data.uid === uid && validNickname(nickname) ? nickname : '';
  };

  // This runs immediately after the page scripts load, in parallel with the
  // 7.2-second opening animation. It prevents the entry form flashing for
  // visitors who have already been admitted on this device.
  const identityCheckPromise = (async () => {
    try {
      const user = await getIdentity();
      const db = getDb();
      const snap = await db.collection('entryAccess').doc(user.uid).get();
      if (snap.exists) {
        const nickname = validExistingProfile(user.uid, snap.data() || {});
        if (nickname) return { user, accepted: { uid: user.uid, nickname }, error: null };
      }
      const cached = readSession();
      if (cached?.uid === user.uid && validNickname(cached.nickname)) {
        return { user, accepted: { uid: user.uid, nickname: cached.nickname }, error: null };
      }
      return { user, accepted: null, error: null };
    } catch (error) {
      console.warn('[LOVE RECORD] entry preflight check failed', error);
      const cached = readSession();
      if (currentUser?.uid && cached?.uid === currentUser.uid && validNickname(cached.nickname)) {
        return { user: currentUser, accepted: { uid: currentUser.uid, nickname: cached.nickname }, error: null };
      }
      return { user: currentUser, accepted: null, error };
    }
  })();

  const buildGate = () => {
    if (gateRoot?.isConnected) return;
    if (!document.getElementById('lr-entry-gate-style-v2')) {
      const style = document.createElement('style');
      style.id = 'lr-entry-gate-style-v2';
      style.textContent = `
        #lrEntryGate{position:fixed;inset:0;z-index:100500;display:flex;align-items:center;justify-content:center;padding:22px 16px calc(22px + env(safe-area-inset-bottom));background:radial-gradient(circle at 18% 10%,rgba(226,208,239,.72),transparent 38%),radial-gradient(circle at 90% 90%,rgba(204,184,222,.6),transparent 40%),rgba(31,20,42,.94);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);opacity:1;transition:opacity .26s ease;pointer-events:auto;overscroll-behavior:contain}
        #lrEntryGate .lr-entry-sheet{width:min(100%,430px);max-height:calc(100dvh - 44px - env(safe-area-inset-top) - env(safe-area-inset-bottom));overflow:auto;border:1px solid rgba(255,255,255,.94);border-radius:29px;padding:27px 23px 23px;background:linear-gradient(155deg,rgba(255,255,255,.97),rgba(248,241,251,.96));box-shadow:0 24px 80px rgba(21,11,34,.26),inset 0 1px 0 #fff;color:#45394d;text-align:center}
        #lrEntryGate .lr-entry-kicker{font:10px/1.7 Georgia,serif;letter-spacing:.27em;color:#a08eaa}
        #lrEntryGate .lr-entry-mark{width:62px;height:62px;display:grid;place-items:center;margin:16px auto 13px;border-radius:22px;background:linear-gradient(145deg,#d8c1e5,#9877ab);box-shadow:0 9px 23px rgba(143,105,166,.25);color:white;font:36px Georgia,serif}
        #lrEntryGate h1{margin:0;font:400 25px/1.4 Georgia,'Noto Serif SC',serif;letter-spacing:.08em;color:#5a4765}
        #lrEntryGate .lr-entry-sub{margin:8px 0 22px;color:#988a9e;font:12px/1.85 Georgia,'Noto Serif SC',serif}
        #lrEntryGate .lr-entry-field{text-align:left;margin:14px 0}
        #lrEntryGate label{display:block;margin:0 3px 7px;font-size:12px;letter-spacing:.08em;color:#817487}
        #lrEntryGate input{display:block;width:100%;height:50px;box-sizing:border-box;border:1px solid rgba(145,119,158,.2);border-radius:16px;padding:0 15px;background:rgba(255,255,255,.94);color:#45394d;font:14px system-ui,sans-serif;outline:none}
        #lrEntryGate input:focus{border-color:#ac8dbd;box-shadow:0 0 0 3px rgba(172,141,189,.13)}
        #lrEntryGate .lr-entry-submit{display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;margin-top:17px;border:0;border-radius:999px;background:linear-gradient(105deg,#9270a5,#b08cbe);box-shadow:0 9px 21px rgba(148,111,166,.2);color:#fff;font:14px Georgia,'Noto Serif SC',serif;letter-spacing:.08em;cursor:pointer}
        #lrEntryGate .lr-entry-submit:disabled{opacity:.55;cursor:wait}
        #lrEntryGate .lr-entry-status{min-height:22px;margin:13px 2px 0;color:#95879a;font-size:11px;line-height:1.75;text-align:center;overflow-wrap:anywhere}
        #lrEntryGate .lr-entry-status.error{padding:9px 11px;border-radius:12px;background:#fbefef;color:#a4515b}
        #lrEntryGate .lr-entry-status.success{color:#4e8062}
        #lrEntryGate .lr-entry-foot{margin:17px 3px 0;color:#a59aaa;font-size:10px;line-height:1.8}
        #lrEntryGate .lr-entry-loading{min-height:220px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;color:#988a9e;font:12px/1.8 Georgia,'Noto Serif SC',serif}
        #lrEntryGate .lr-entry-loading h1{font-size:17px;letter-spacing:.05em}
        #lrEntryGate .lr-entry-spinner{width:25px;height:25px;border:2px solid rgba(151,119,171,.2);border-top-color:#9877ab;border-radius:50%;animation:lrEntrySpin .8s linear infinite}
        @keyframes lrEntrySpin{to{transform:rotate(360deg)}}
        @media(prefers-reduced-motion:reduce){#lrEntryGate{transition:none}#lrEntryGate .lr-entry-spinner{animation:none}}
      `;
      document.head.appendChild(style);
    }
    const root = document.createElement('section');
    root.id = 'lrEntryGate';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'lrEntryTitle');
    root.classList.add('is-visible');
    root.innerHTML = `
      <div class="lr-entry-sheet">
        <div class="lr-entry-kicker">LOVE RECORD · YOUR LITTLE WORLD</div>
        <div class="lr-entry-mark" aria-hidden="true">♡</div>
        <div class="lr-entry-loading" role="status" aria-live="polite">
          <span class="lr-entry-spinner" aria-hidden="true"></span>
          <h1 id="lrEntryTitle">正在确认你的专属空间</h1>
          <span>即将进入 LOVE RECORD…</span>
        </div>
      </div>`;
    document.body.appendChild(root);
    gateRoot = root;
    gateSheet = root.querySelector('.lr-entry-sheet');
  };

  const showEntryForm = (error) => {
    if (!gateRoot?.isConnected || !gateSheet) return;
    gateSheet.innerHTML = `
      <div class="lr-entry-kicker">LOVE RECORD · YOUR LITTLE WORLD</div>
      <div class="lr-entry-mark" aria-hidden="true">♡</div>
      <h1 id="lrEntryTitle">欢迎来到 LOVE RECORD</h1>
      <p class="lr-entry-sub">填写昵称与入场文字，开启属于你的小世界。</p>
      <form id="lrEntryForm" novalidate>
        <div class="lr-entry-field">
          <label for="lrEntryNickname">你的昵称</label>
          <input id="lrEntryNickname" name="nickname" type="text" maxlength="24" autocomplete="nickname" placeholder="请输入想使用的昵称" required>
        </div>
        <div class="lr-entry-field">
          <label for="lrEntryPhrase">入场验证文字</label>
          <input id="lrEntryPhrase" name="entryPhrase" type="text" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="请输入群内公布的入场文字" required>
        </div>
        <button class="lr-entry-submit" id="lrEntrySubmit" type="submit">进入 LOVE RECORD ♡</button>
        <div id="lrEntryStatus" class="lr-entry-status" role="status" aria-live="polite">请输入昵称与入场验证文字。</div>
      </form>
      <p class="lr-entry-foot">无需邮箱或密码。你的匿名 UID 会保存在当前设备，用于识别你的 LOVE RECORD 空间。</p>`;
    $('lrEntryForm').addEventListener('submit', submitEntry);
    $('lrEntryNickname').addEventListener('input', () => {
      $('lrEntryNickname').value = $('lrEntryNickname').value.slice(0, 24);
      updateSubmitState();
    });
    $('lrEntryPhrase').addEventListener('input', updateSubmitState);
    if (error) setStatus('暂时无法连接入场服务。请检查网络后输入验证文字重试。', 'error');
    updateSubmitState();
  };
  const updateSubmitState = () => {
    const button = $('lrEntrySubmit');
    const nickname = String($('lrEntryNickname')?.value || '').trim();
    const phrase = String($('lrEntryPhrase')?.value || '').trim();
    if (button) button.disabled = busy || !validNickname(nickname) || !phrase;
  };

  async function submitEntry(event) {
    event.preventDefault();
    if (busy) return;
    const nickname = String($('lrEntryNickname')?.value || '').trim();
    const phrase = String($('lrEntryPhrase')?.value || '').trim();
    if (!validNickname(nickname)) return setStatus('昵称不能为空，最多 24 个字符。', 'error');
    if (!phrase) return setStatus('请输入群内公布的入场验证文字。', 'error');
    busy = true;
    const button = $('lrEntrySubmit');
    if (button) { button.disabled = true; button.textContent = '正在验证并进入…'; }
    setStatus('正在验证入场文字，请稍候…');
    try {
      if (!currentUser?.uid) currentUser = await getIdentity();
      const db = getDb();
      const ref = db.collection('entryAccess').doc(currentUser.uid);
      const existing = await ref.get();
      if (existing.exists) {
        const savedNickname = validExistingProfile(currentUser.uid, existing.data() || {});
        if (savedNickname) {
          await saveNicknameToUserProfile(currentUser.uid, nickname);
          setStatus('已识别你的匿名身份，正在进入…', 'success');
          signalAccepted(currentUser.uid, nickname);
          return;
        }
      }
      const stamp = window.firebase.firestore.FieldValue.serverTimestamp();
      await ref.set({
        uid: currentUser.uid,
        nickname,
        phrase,
        createdAt: stamp,
        updatedAt: stamp
      });
      // Remove the one-time phrase immediately after the Security Rules accept it.
      try { await ref.update({ phrase: window.firebase.firestore.FieldValue.delete(), updatedAt: window.firebase.firestore.FieldValue.serverTimestamp() }); }
      catch (cleanupError) { console.warn('[LOVE RECORD] entry phrase cleanup deferred', cleanupError); }
      await saveNicknameToUserProfile(currentUser.uid, nickname);
      setStatus('验证成功，正在打开你的 LOVE RECORD…', 'success');
      signalAccepted(currentUser.uid, nickname);
    } catch (error) {
      console.error('[LOVE RECORD] entry gate validation failed', error);
      const code = String(error?.code || '');
      if (code.includes('permission-denied') || code.includes('permission_denied')) {
        setStatus('验证文字不正确，或管理员尚未完成入场服务配置。请核对文字，稍后重试。', 'error');
      } else if (code.includes('unavailable') || code.includes('network')) {
        setStatus('网络连接暂时不可用，请检查网络后重试。', 'error');
      } else {
        setStatus('暂时无法完成入场：' + String(error?.message || '请稍后重试。').slice(0, 120), 'error');
      }
      if (button?.isConnected) button.textContent = '重新验证并进入';
    } finally {
      busy = false;
      updateSubmitState();
    }
  }

  async function openGate() {
    if (document.documentElement.dataset.lrEntryGateStarted === '1') return;
    document.documentElement.dataset.lrEntryGateStarted = '1';

    // Give the preflight check the full opening animation to finish. If it is
    // still pending, show a neutral loading sheet rather than flashing the
    // actual registration form on every returning visitor.
    const preflight = await Promise.race([
      identityCheckPromise,
      new Promise((resolve) => window.setTimeout(() => resolve(null), 420))
    ]);
    if (preflight?.accepted) {
      void saveNicknameToUserProfile(preflight.accepted.uid, preflight.accepted.nickname);
      signalAccepted(preflight.accepted.uid, preflight.accepted.nickname);
      return;
    }

    buildGate();
    let result = preflight;
    if (!result) result = await identityCheckPromise;
    if (result?.accepted) {
      void saveNicknameToUserProfile(result.accepted.uid, result.accepted.nickname);
      signalAccepted(result.accepted.uid, result.accepted.nickname);
      return;
    }
    currentUser = result?.user || currentUser;
    showEntryForm(result?.error || null);
  }

  // Start checking the anonymous UID immediately; do not wait for the opening
  // animation before contacting Firebase.
  waitForOpening().then(openGate).catch((error) => console.error('[LOVE RECORD] opening sequence failed', error));
})();
