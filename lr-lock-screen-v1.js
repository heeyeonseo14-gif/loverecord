/* LOVE RECORD local swipe lock screen.
   Without a passcode, swipe up to enter. With a passcode, swipe up to reveal verification.
   Local entry protection only; it is not database encryption. */
(()=>{'use strict';
const CONFIG_KEY='lr-lock-screen-settings-v1',DB='love-record-appearance-assets-v2',STORE='assets';
const root=document.getElementById('lrLockScreen');if(!root)return;
const form=document.getElementById('lrLockForm'),input=document.getElementById('lrLockPassword'),status=document.getElementById('lrLockStatus'),submit=document.getElementById('lrLockSubmit');
const swipe=document.getElementById('lrLockSwipe'),swipeLabel=document.getElementById('lrLockSwipeLabel'),hint=document.getElementById('lrLockHint');
let config=null,busy=false,hasPasscode=false,passcodeRevealed=false,pointerStart=null,isUnlocking=false;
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
 if(isUnlocking)return;isUnlocking=true;
 document.documentElement.classList.remove('lr-lock-active');root.classList.add('is-unlocking');root.setAttribute('aria-hidden','true');
 window.setTimeout(()=>{root.remove();document.dispatchEvent(new Event('lr:lock-unlocked'))},270);
}
function revealPasscode(){if(!hasPasscode||passcodeRevealed)return;passcodeRevealed=true;form.hidden=false;hint.textContent='请输入锁屏密码，继续你的私人小世界';swipeLabel.textContent='已滑动 · 请验证密码';status.textContent='请完成密码验证。';window.setTimeout(()=>input?.focus({preventScroll:true}),80)}
function onSwipeComplete(){if(busy||isUnlocking)return;if(hasPasscode){revealPasscode();return}status.textContent='解锁成功';unlock()}
function start(){
 try{config=JSON.parse(localStorage.getItem(CONFIG_KEY)||'null')}catch(e){config=null}
 const lockOn=!!(config&&(config.lockEnabled===true||(config.lockEnabled!==false&&config.enabled&&config.salt&&config.hash)));
 if(!lockOn){document.documentElement.classList.remove('lr-lock-active');root.remove();return}
 hasPasscode=!!(config.salt&&config.hash&&config.passwordEnabled!==false);
 document.documentElement.classList.add('lr-lock-active');root.setAttribute('aria-hidden','false');
 if(hasPasscode){swipeLabel.textContent='向上滑动后输入密码';hint.textContent='向上滑动，唤出密码验证';}
 else{form.hidden=true;swipeLabel.textContent='向上滑动解锁';hint.textContent='无需密码，向上滑动即可进入';}
 readBackground().then(bg=>{if(bg&&root.isConnected)root.style.backgroundImage=`linear-gradient(180deg,rgba(25,18,33,.18),rgba(25,18,33,.52)),url("${bg}")`});
}
swipe?.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'&&event.button!==0)return;pointerStart={x:event.clientX,y:event.clientY};try{swipe.setPointerCapture(event.pointerId)}catch(e){}});
swipe?.addEventListener('pointerup',event=>{if(!pointerStart)return;const dx=event.clientX-pointerStart.x,dy=event.clientY-pointerStart.y;pointerStart=null;if(dy<-48&&Math.abs(dy)>Math.abs(dx)*1.1)onSwipeComplete()});
swipe?.addEventListener('pointercancel',()=>{pointerStart=null});
swipe?.addEventListener('click',()=>onSwipeComplete());
swipe?.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSwipeComplete()}});
form?.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;const password=String(input.value||'');if(!password){status.textContent='请输入锁屏密码。';return}busy=true;submit.disabled=true;status.textContent='正在验证…';
 try{if(await verify(password)){status.textContent='验证成功';unlock()}else{input.value='';status.textContent='密码不正确，请重新输入。';input.focus()}}
 catch(error){status.textContent=error?.message||'验证失败，请重试。'}
 finally{busy=false;if(submit.isConnected)submit.disabled=false}
});
start();
})();
