/* LOVE RECORD · Email/password account centre
 * Guest users can link credentials to preserve their Firebase UID.
 * Core app data remains local unless a separate sync feature explicitly uploads it.
 */
(() => {
  'use strict';
  if (window.__LR_ACCOUNT_AUTH_V1__) return;
  window.__LR_ACCOUNT_AUTH_V1__ = true;
  const $ = (id) => document.getElementById(id);
  const SDK_VERSION = '13.4.0';
  let auth = null, db = null, busy = false, observerBound = false, lastUser = null, initPromise = null;

  function feedback(message, type = '') {
    const text = String(message || '');
    ['lrAccountFeedback','lrStartupFeedback'].forEach((id) => {
      const node = $(id); if (!node) return;
      node.textContent = text;
      node.classList.remove('is-error', 'is-success');
      if (type === 'error') node.classList.add('is-error');
      if (type === 'success') node.classList.add('is-success');
    });
    if (type === 'success' && (/^注册成功/.test(text) || /^登录成功/.test(text))) {
      window.dispatchEvent(new CustomEvent('lr:account-auth-success'));
    }
  }
  function friendlyError(error, action) {
    const code = String(error?.code || '');
    if (code === 'auth/operation-not-allowed') return 'Firebase 尚未启用「电子邮件/密码」登录。请先在 Firebase Console → Authentication → Sign-in method 中启用 Email/Password。';
    if (code === 'auth/email-already-in-use' || code === 'auth/credential-already-in-use') return '这个邮箱已经注册过了。请使用「登录已有账号」；当前游客身份不会被覆盖。';
    if (code === 'auth/weak-password') return '密码至少需要 6 位，请重新设置。';
    if (code === 'auth/invalid-email') return '邮箱格式不正确，请检查后再试。';
    if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') return '邮箱或密码不正确，请检查后重试。';
    if (code === 'auth/too-many-requests') return '尝试次数过多，请稍后再试。';
    if (code === 'auth/network-request-failed') return '网络连接失败，请检查网络后重试。';
    if (code === 'auth/unauthorized-domain') return '当前网站域名尚未加入 Firebase Authentication 授权网域，请到 Firebase Console → Authentication → Settings → Authorized domains 添加当前域名。';
    if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') return '邮箱操作返回地址未获 Firebase 授权。请在 Authentication → Settings → Authorized domains 添加 LOVE RECORD 正式版域名。';
    if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') return '验证链接已过期或已被使用。若第一次点击就出现此提示，可能是邮箱安全扫描提前访问了链接；请检查验证状态，必要时重新发送。';
    if (code === 'auth/account-exists-with-different-credential') return '这个邮箱已使用其他登录方式注册，请使用原来的登录方式。';
    const message = String(error?.message || error || '').replace(/^Firebase: /, '').slice(0, 180);
    return (action ? action + '失败：' : '操作失败：') + (message || '请稍后重试。');
  }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = [...document.scripts].find((script) => script.src === src || script.dataset.lrFirebase === src);
      if (existing) {
        if (window.firebase?.auth && window.firebase?.firestore) return resolve();
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', () => reject(new Error('Firebase SDK 加载失败')), { once: true });
        return;
      }
      const script = document.createElement('script'); script.src = src; script.async = true; script.dataset.lrFirebase = src;
      script.onload = resolve; script.onerror = () => reject(new Error('Firebase SDK 加载失败')); document.head.appendChild(script);
    });
  }
  function emailActionSettings() {
    // Continue URL is the deployed LOVE RECORD origin. The Firebase Console email template
    // must point to this project's email-action.html custom handler.
    return { url: new URL('./index.html', window.location.href).href, handleCodeInApp: false };
  }
  async function getFirebase() {
    if (auth && db) return { auth, db };
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const config = window.LR_FIREBASE_CONFIG || {};
      if (!config.apiKey || !config.projectId || !config.authDomain) throw new Error('Firebase Web 配置不完整。');
      // Reuse the existing bootstrap: registering links the current guest UID.
      if (window.LRBackground?.ensureIdentity) await window.LRBackground.ensureIdentity();
      if (!window.firebase?.auth || !window.firebase?.firestore) {
        const base = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/`;
        await loadScript(base + 'firebase-app-compat.js');
        await loadScript(base + 'firebase-auth-compat.js');
        await loadScript(base + 'firebase-firestore-compat.js');
      }
      if (!window.firebase.apps.length) window.firebase.initializeApp(config);
      auth = window.firebase.auth(); db = window.firebase.firestore();
      await auth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);
      if (!auth.currentUser) {
        const guest = await auth.signInAnonymously(); lastUser = guest.user || auth.currentUser;
      } else lastUser = auth.currentUser;
      if (!observerBound) {
        observerBound = true;
        auth.onAuthStateChanged((user) => { lastUser = user || null; render(user || null); });
      }
      return { auth, db };
    })().catch((error) => { initPromise = null; auth = null; db = null; throw error; });
    return initPromise;
  }
  function setBusy(value) {
    busy = !!value;
    ['lrAccountRegister','lrAccountLogin','lrAccountResetPassword','lrAccountResendVerify','lrAccountRefreshVerify','lrAccountLogout'].forEach((id) => { const button = $(id); if (button) button.disabled = busy; });
    const register = $('lrAccountRegister'); if (register) register.textContent = busy ? '正在处理…' : '注册并绑定当前游客';
  }
  function dateText(value) {
    if (!value) return '—'; const date = new Date(value); if (Number.isNaN(date.getTime())) return '—';
    try { return new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(date); }
    catch { return date.toLocaleString(); }
  }
  function render(user) {
    const status=$('lrIdentityStatus'), emailValue=$('lrAccountEmailValue'), verifyValue=$('lrAccountVerifyValue');
    const created=$('lrIdentityCreatedAt'), last=$('lrIdentityLastSeen'), resend=$('lrAccountResendVerify'), refresh=$('lrAccountRefreshVerify'), logout=$('lrAccountLogout'), register=$('lrAccountRegister');
    if (!user) {
      if (status) status.textContent='暂未登录'; if (emailValue) emailValue.textContent='—'; if (verifyValue) verifyValue.textContent='—';
      if (created) created.textContent='—'; if (last) last.textContent='—'; if (resend) resend.hidden=true; if (refresh) refresh.hidden=true; if (logout) logout.hidden=true; if (register) register.disabled=busy; return;
    }
    const guest=user.isAnonymous===true;
    if (status) status.textContent=guest?'游客模式 · 尚未绑定邮箱':'已登录 · 正式账号';
    if (emailValue) emailValue.textContent=guest?'尚未绑定':(user.email||'已登录');
    if (verifyValue) verifyValue.textContent=guest?'未绑定':(user.emailVerified?'已验证':'待验证');
    if (created) created.textContent=dateText(user.metadata?.creationTime); if (last) last.textContent=dateText(user.metadata?.lastSignInTime);
    if (resend) resend.hidden=guest||user.emailVerified===true; if (refresh) refresh.hidden=guest; if (logout) logout.hidden=guest;
    if (register) { register.disabled=busy||!guest; register.textContent=guest?'注册并绑定当前游客':'当前已登录正式账号'; }
  }
  async function saveUserIndex(user,{registered=false,login=false}={}) {
    if (!user?.uid||!db) return;
    const f=window.firebase, data={uid:user.uid,accountType:user.isAnonymous?'anonymous':'registered',email:user.email||null,displayName:user.displayName||null,emailVerified:user.emailVerified===true,authProviderIds:(user.providerData||[]).map(x=>x.providerId).filter(Boolean),client:'love-record-web',lastSeenAt:f.firestore.FieldValue.serverTimestamp()};
    if (registered) data.registeredAt=f.firestore.FieldValue.serverTimestamp(); if (login) data.lastLoginAt=f.firestore.FieldValue.serverTimestamp();
    try { await db.collection('users').doc(user.uid).set(data,{merge:true}); }
    catch(error) { console.warn('[LOVE RECORD] account metadata write failed',error); feedback('账号认证已完成，但用户索引写入失败。请检查 Firestore Rules；登录本身没有被撤销。','error'); }
  }
  function formValues() {
    const email=String($('lrAccountEmail')?.value||'').trim().toLowerCase(), password=String($('lrAccountPassword')?.value||''), confirmPassword=String($('lrAccountPasswordConfirm')?.value||''), displayName=String($('lrAccountDisplayName')?.value||'').trim().slice(0,40);
    if (!email) throw new Error('请先填写邮箱。'); if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('邮箱格式不正确。'); if (!password) throw new Error('请填写密码。');
    return {email,password,confirmPassword,displayName};
  }
  async function registerAccount() {
    if (busy) return; setBusy(true);
    try {
      const {email,password,confirmPassword,displayName}=formValues();
      if (password.length<6) throw new Error('密码至少需要 6 位。'); if (password!==confirmPassword) throw new Error('两次输入的密码不一致。');
      const ctx=await getFirebase(), current=ctx.auth.currentUser;
      if (current&&!current.isAnonymous) throw new Error('当前设备已经登录正式账号。如需注册另一个账号，请先退出当前账号。');
      const credential=window.firebase.auth.EmailAuthProvider.credential(email,password);
      const result=current?.isAnonymous?await current.linkWithCredential(credential):await ctx.auth.createUserWithEmailAndPassword(email,password);
      const user=result.user||ctx.auth.currentUser; if (!user) throw new Error('注册成功后未能读取账号状态，请重新打开账号页面。'); lastUser=user;
      if (displayName&&user.updateProfile) await user.updateProfile({displayName});
      await saveUserIndex(user,{registered:true,login:true});
      let sent=false; try { await user.sendEmailVerification(emailActionSettings()); sent=true; } catch(error) { console.warn('[LOVE RECORD] verification email not sent',error); }
      $('lrAccountPassword').value=''; $('lrAccountPasswordConfirm').value=''; render(user);
      feedback(sent?'注册成功！当前游客身份已绑定正式账号，原 UID 保留。验证邮件已发送，请检查收件箱和垃圾邮件。':'注册成功！当前游客身份已绑定正式账号，原 UID 保留。验证邮件暂时未能发送，你可以稍后重新发送。','success');
    } catch(error) { console.error('[LOVE RECORD] registration failed',error); feedback(error?.code?friendlyError(error,'注册'):String(error?.message||error),'error'); }
    finally { setBusy(false); render(lastUser||auth?.currentUser||null); }
  }
  async function loginAccount() {
    if (busy) return; setBusy(true);
    try {
      const {email,password}=formValues(), ctx=await getFirebase();
      const activeUser = ctx.auth.currentUser;
      const switchingIdentity = !!activeUser && (activeUser.isAnonymous || String(activeUser.email || '').toLowerCase() !== email);
      if (switchingIdentity) {
        const proceed=window.confirm('当前设备正在使用另一个身份。登录已有账号后，Firebase UID 会切换到该账号；此设备中的本地聊天、角色和照片不会被删除，但当前 UID 下的云端后台资料及 LR STORE 已发布作品的作者归属不会自动合并。\n\n如果你想保留当前游客 UID 的云端资料和作品作者身份，建议用「注册并绑定当前游客」绑定一个尚未注册的邮箱。\n\n仍要切换并登录吗？');
        if (!proceed) return;
        try { await window.LRBackground?.prepareIdentitySwitch?.(); }
        catch (error) { console.warn('[LOVE RECORD] previous device token could not be deactivated', error); }
      }
      const result=await ctx.auth.signInWithEmailAndPassword(email,password), user=result.user||ctx.auth.currentUser; lastUser=user;
      await saveUserIndex(user,{login:true}); $('lrAccountPassword').value=''; $('lrAccountPasswordConfirm').value=''; render(user);
      feedback('登录成功，欢迎回来！当前设备的本地资料保持不变。','success');
    } catch(error) { console.error('[LOVE RECORD] sign-in failed',error); feedback(error?.code?friendlyError(error,'登录'):String(error?.message||error),'error'); }
    finally { setBusy(false); render(lastUser||auth?.currentUser||null); }
  }
  async function resetPassword() {
    if (busy) return; setBusy(true);
    try { const email=String($('lrAccountEmail')?.value||'').trim().toLowerCase(); if (!email||!/^\S+@\S+\.\S+$/.test(email)) throw new Error('请先填写正确的注册邮箱。'); const ctx=await getFirebase(); await ctx.auth.sendPasswordResetEmail(email,emailActionSettings()); feedback('密码重置邮件已发送，请检查收件箱和垃圾邮件。','success'); }
    catch(error) { console.error('[LOVE RECORD] password reset failed',error); feedback(error?.code?friendlyError(error,'发送重置邮件'):String(error?.message||error),'error'); }
    finally { setBusy(false); }
  }
  async function resendVerification() {
    if (busy) return; setBusy(true);
    try { const ctx=await getFirebase(), user=ctx.auth.currentUser; if (!user||user.isAnonymous||user.emailVerified) throw new Error('当前账号不需要重新验证邮箱。'); await user.sendEmailVerification(emailActionSettings()); feedback('验证邮件已重新发送，请检查收件箱和垃圾邮件。','success'); }
    catch(error) { console.error('[LOVE RECORD] resend verification failed',error); feedback(error?.code?friendlyError(error,'发送验证邮件'):String(error?.message||error),'error'); }
    finally { setBusy(false); }
  }
  async function refreshVerificationStatus() {
    if (busy) return; setBusy(true);
    try {
      const ctx=await getFirebase(); let user=ctx.auth.currentUser;
      if (!user || user.isAnonymous) throw new Error('当前游客账号尚未绑定邮箱。');
      await user.reload(); user=ctx.auth.currentUser || user;
      await user.getIdToken(true);
      render(user); await saveUserIndex(user);
      feedback(user.emailVerified ? '邮箱已验证成功！账号状态已刷新。' : '当前邮箱仍显示未验证。若你刚点击邮件链接，请确认使用的是最新邮件；也可以重新发送验证邮件。', user.emailVerified?'success':'error');
    } catch(error) {
      console.error('[LOVE RECORD] refresh email verification failed',error);
      feedback(error?.code?friendlyError(error,'刷新邮箱验证状态'):String(error?.message||error),'error');
    } finally { setBusy(false); render(lastUser||auth?.currentUser||null); }
  }
  async function logoutAccount() {
    if (busy||!window.confirm('确定退出当前正式账号吗？LOVE RECORD 会切换回游客模式。本设备本地数据不会被删除。')) return; setBusy(true);
    try { const ctx=await getFirebase();
      try { await window.LRBackground?.prepareIdentitySwitch?.(); }
      catch (error) { console.warn('[LOVE RECORD] device token could not be deactivated before sign-out', error); }
      await ctx.auth.signOut(); const guest=await ctx.auth.signInAnonymously(); lastUser=guest.user||ctx.auth.currentUser; render(lastUser); feedback('已退出正式账号，当前设备已切换为新的游客身份。本地资料仍保留在此浏览器。','success'); }
    catch(error) { console.error('[LOVE RECORD] sign-out failed',error); feedback(error?.code?friendlyError(error,'退出账号'):String(error?.message||error),'error'); }
    finally { setBusy(false); }
  }
  async function boot() {
    if (!$('lrAccountRegister')) return;
    $('lrAccountRegister').addEventListener('click',registerAccount); $('lrAccountLogin').addEventListener('click',loginAccount); $('lrAccountResetPassword').addEventListener('click',resetPassword); $('lrAccountResendVerify').addEventListener('click',resendVerification); $('lrAccountRefreshVerify')?.addEventListener('click',refreshVerificationStatus); $('lrAccountLogout').addEventListener('click',logoutAccount);
    try { const ctx=await getFirebase(); render(ctx.auth.currentUser); if (ctx.auth.currentUser&&!ctx.auth.currentUser.isAnonymous) await saveUserIndex(ctx.auth.currentUser); }
    catch(error) { console.warn('[LOVE RECORD] account centre not connected',error); const status=$('lrIdentityStatus'); if (status) status.textContent='暂时无法连接账号服务'; feedback(error?.message||'Firebase 连接失败，请检查网络与配置。','error'); }
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot,{once:true}); else boot();
  window.LRAccountAuth={getCurrentUser:()=>auth?.currentUser||lastUser||null,refresh:async()=>{const ctx=await getFirebase();const user=ctx.auth.currentUser;if(user)await user.reload();render(ctx.auth.currentUser);return ctx.auth.currentUser;},register:registerAccount,login:loginAccount,resetPassword,refreshVerificationStatus,logout:logoutAccount};
})();
