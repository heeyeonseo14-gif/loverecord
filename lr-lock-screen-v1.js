/* LOVE RECORD click-to-unlock lock screen.
   No passcode: tap the unlock card. With a passcode: tap to reveal verification.
   Successful tap and successful password verification share the same dissolve transition.
   Local entry protection only; it is not database encryption. */
(()=>{'use strict';
const CONFIG_KEY='lr-lock-screen-settings-v1',DB='love-record-appearance-assets-v2',STORE='assets';
const root=document.getElementById('lrLockScreen');if(!root)return;
const form=document.getElementById('lrLockForm'),input=document.getElementById('lrLockPassword'),status=document.getElementById('lrLockStatus'),submit=document.getElementById('lrLockSubmit');
const unlockButton=document.getElementById('lrLockSwipe'),unlockLabel=document.getElementById('lrLockSwipeLabel'),hint=document.getElementById('lrLockHint');
let config=null,busy=false,hasPasscode=false,isUnlocking=false;
function fromB64(value){const raw=atob(String(value||''));const out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out}
function readBackground(){return new Promise(resolve=>{let req;try{req=indexedDB.open(DB)}catch(e){resolve(null);return}req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>{const db=req.result;try{const r=db.transaction(STORE,'readonly').objectStore(STORE).get('lock-screen-background');r.onsuccess=()=>{const value=typeof r.result==='string'?r.result:null;db.close();resolve(value)};r.onerror=()=>{db.close();resolve(null)}}catch(e){db.close();resolve(null)}};req.onerror=()=>resolve(null)})}
async function verify(password){
 if(!crypto?.subtle)throw new Error('此浏览器不支持密码校验，请使用 HTTPS 或安装版应用');
 const salt=fromB64(config.salt),expected=fromB64(config.hash),iterations=Math.min(500000,Math.max(100000,Number(config.iterations)||180000));
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,256));
 if(bits.length!==expected.length)return false;let diff=0;for(let i=0;i<bits.length;i++)diff|=bits[i]^expected[i];return diff===0;
}
function unlock(){
 if(isUnlocking)return;isUnlocking=true;busy=true;
 if(unlockButton)unlockButton.disabled=true;if(submit)submit.disabled=true;
 if(status)status.textContent='解锁成功，欢迎回来';
 root.classList.add('is-unlocking');root.setAttribute('aria-hidden','true');
 // Keep the lock screen rendered during the animation; only release the lock afterwards.
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 window.setTimeout(()=>{
   root.remove();document.documentElement.classList.remove('lr-lock-active');
   document.dispatchEvent(new Event('lr:lock-unlocked'));
 },reduced?90:780);
}
function activateUnlock(){
 if(busy||isUnlocking)return;
 if(hasPasscode){
   if(form)form.hidden=false;
   if(unlockButton)unlockButton.hidden=true;
   if(hint)hint.textContent='请输入锁屏密码，继续你的私人小世界';
   if(status)status.textContent='已打开密码验证';
   window.setTimeout(()=>input?.focus({preventScroll:true}),100);
   return;
 }
 unlock();
}
function start(){
 try{config=JSON.parse(localStorage.getItem(CONFIG_KEY)||'null')}catch(e){config=null}
 const lockOn=!!(config&&(config.lockEnabled===true||(config.lockEnabled!==false&&config.enabled&&config.salt&&config.hash)));
 if(!lockOn){document.documentElement.classList.remove('lr-lock-active');root.remove();return}
 hasPasscode=!!(config.salt&&config.hash&&config.passwordEnabled!==false);
 document.documentElement.classList.add('lr-lock-active');root.classList.remove('is-unlocking');root.setAttribute('aria-hidden','false');
 if(hasPasscode){unlockLabel.textContent='点击解锁并验证密码';hint.textContent='点击下方按钮，输入密码后进入';}
 else{if(form)form.hidden=true;unlockLabel.textContent='点击解锁';hint.textContent='无需密码，点击下方按钮即可进入';}
 readBackground().then(bg=>{if(bg&&root.isConnected)root.style.backgroundImage=`linear-gradient(180deg,rgba(25,18,33,.18),rgba(25,18,33,.52)),url("${bg}")`});
}
unlockButton?.addEventListener('click',activateUnlock);
form?.addEventListener('submit',async event=>{event.preventDefault();if(busy||isUnlocking)return;const password=String(input?.value||'');if(!password){if(status)status.textContent='请输入锁屏密码。';return}busy=true;if(submit)submit.disabled=true;if(status)status.textContent='正在验证…';
 try{if(await verify(password)){unlock()}else{if(input)input.value='';if(status)status.textContent='密码不正确，请重新输入。';input?.focus()}}
 catch(error){if(status)status.textContent=error?.message||'验证失败，请重试。'}
 finally{if(!isUnlocking){busy=false;if(submit?.isConnected)submit.disabled=false}}
});
start();
})();
