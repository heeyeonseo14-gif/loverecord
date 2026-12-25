/* LOVE RECORD · Startup account prompt
 * Shows after the opening animation for anonymous users, with a guest path.
 * Authentication remains handled by lr-account-auth-v1.js.
 */
(() => {
  'use strict';
  if (window.__LR_ACCOUNT_STARTUP_PROMPT_V1__) return;
  window.__LR_ACCOUNT_STARTUP_PROMPT_V1__ = true;
  const $ = (id) => document.getElementById(id);
  const modal = $('lrAccountWelcomeModal');
  if (!modal) return;
  const sessionKey = 'lr-account-prompt-shown-session-v1';
  const dontAskKey = 'lr-account-startup-prompt-disabled-v1';
  let mode = 'register';
  let opening = false;

  function setFeedback(message, type = '') {
    const node = $('lrStartupFeedback');
    if (!node) return;
    node.textContent = String(message || '');
    node.classList.remove('is-error', 'is-success');
    if (type === 'error') node.classList.add('is-error');
    if (type === 'success') node.classList.add('is-success');
  }
  function setMode(next) {
    mode = next === 'login' ? 'login' : 'register';
    $('lrStartupTabRegister')?.classList.toggle('is-active', mode === 'register');
    $('lrStartupTabLogin')?.classList.toggle('is-active', mode === 'login');
    $('lrStartupTabRegister')?.setAttribute('aria-selected', String(mode === 'register'));
    $('lrStartupTabLogin')?.setAttribute('aria-selected', String(mode === 'login'));
    $('lrStartupRegisterFields').hidden = mode !== 'register';
    $('lrStartupConfirmFields').hidden = mode !== 'register';
    $('lrStartupPassword')?.setAttribute('autocomplete', mode === 'register' ? 'new-password' : 'current-password');
    $('lrStartupSubmit').textContent = mode === 'register' ? '注册并绑定当前游客' : '登录并进入 LOVE RECORD';
    $('lrStartupReset').hidden = mode !== 'login';
    setFeedback(mode === 'register' ? '注册会保留当前游客 UID；也可以先体验，之后再绑定邮箱。' : '输入已注册的邮箱和密码即可登录。', '');
  }
  function closePrompt({remember=false}={}) {
    modal.classList.remove('is-visible');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lr-account-prompt-open');
    if (remember && $('lrStartupDontAsk')?.checked) {
      try { localStorage.setItem(dontAskKey, '1'); } catch {}
    }
  }
  function copyToAccountCentre() {
    const pairs = [
      ['lrStartupDisplayName','lrAccountDisplayName'],
      ['lrStartupEmail','lrAccountEmail'],
      ['lrStartupPassword','lrAccountPassword'],
      ['lrStartupPasswordConfirm','lrAccountPasswordConfirm']
    ];
    pairs.forEach(([from,to]) => { const source=$(from), target=$(to); if (source&&target) target.value=source.value; });
  }
  function setBusy(value) {
    const button = $('lrStartupSubmit'); if (button) button.disabled = !!value;
    if (button) button.textContent = value ? '正在处理…' : (mode === 'register' ? '注册并绑定当前游客' : '登录并进入 LOVE RECORD');
    ['lrStartupTabRegister','lrStartupTabLogin','lrStartupReset'].forEach(id => { const node=$(id); if(node) node.disabled=!!value; });
    const guest=$('lrAccountWelcomeModal')?.querySelectorAll('[data-lr-account-guest]')||[];
    guest.forEach(node => node.disabled=!!value);
  }
  async function submit() {
    if (opening || !window.LRAccountAuth) return;
    opening = true; setBusy(true); copyToAccountCentre();
    try {
      if (mode === 'register') await window.LRAccountAuth.register();
      else await window.LRAccountAuth.login();
    } catch (error) {
      setFeedback(error?.message || '账号操作失败，请稍后重试。', 'error');
    } finally { opening = false; setBusy(false); }
  }
  async function reset() {
    if (!window.LRAccountAuth?.resetPassword) return;
    copyToAccountCentre(); setBusy(true);
    try { await window.LRAccountAuth.resetPassword(); }
    catch (error) { setFeedback(error?.message || '暂时无法发送重置邮件。', 'error'); }
    finally { setBusy(false); }
  }
  async function showAfterIntro() {
    if (modal.classList.contains('is-visible')) return;
    try { if (sessionStorage.getItem(sessionKey) === '1') return; } catch {}
    try { if (localStorage.getItem(dontAskKey) === '1') return; } catch {}
    let user = null;
    try {
      user = window.LRAccountAuth?.getCurrentUser?.() || null;
      if (!user && window.LRAccountAuth?.refresh) user = await window.LRAccountAuth.refresh();
      else if (window.LRAccountAuth?.refresh) user = await window.LRAccountAuth.refresh();
    } catch (error) {
      console.warn('[LOVE RECORD] startup account prompt could not refresh auth', error);
      setFeedback('账号服务暂时无法连接。请检查网络，也可以先以游客身份体验。', 'error');
    }
    if (user && user.isAnonymous === false) return;
    try { sessionStorage.setItem(sessionKey, '1'); } catch {}
    modal.classList.add('is-visible');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lr-account-prompt-open');
    setMode('register');
    window.setTimeout(() => $('lrStartupEmail')?.focus({preventScroll:true}), 180);
  }
  $('lrStartupTabRegister')?.addEventListener('click', () => setMode('register'));
  $('lrStartupTabLogin')?.addEventListener('click', () => setMode('login'));
  $('lrStartupSubmit')?.addEventListener('click', submit);
  $('lrStartupReset')?.addEventListener('click', reset);
  modal.querySelectorAll('[data-lr-account-guest]').forEach(node => node.addEventListener('click', () => closePrompt({remember:true})));
  window.addEventListener('lr:account-auth-success', () => {
    closePrompt();
    ['lrStartupPassword','lrStartupPasswordConfirm'].forEach(id => { const node=$(id); if(node) node.value=''; });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && modal.classList.contains('is-visible')) closePrompt({remember:true});
  });
  window.LRAccountPrompt = { showAfterIntro, close: closePrompt, open: showAfterIntro };
})();
