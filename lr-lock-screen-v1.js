/* LOVE RECORD local lock screen. This protects entry on this browser; it is not database encryption. */
(()=>{'use strict';
const CONFIG_KEY='lr-lock-screen-settings-v1',DB='love-record-appearance-assets-v2',STORE='assets';
const root=document.getElementById('lrLockScreen');if(!root)return;
const form=document.getElementById('lrLockForm'),input=document.getElementById('lrLockPassword'),status=document.getElementById('lrLockStatus'),submit=document.getElementById('lrLockSubmit');
let config=null,busy=false;
function fromB64(value){const raw=atob(String(value||''));const out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out}
function readBackground(){return new Promise(resolve=>{let req;try{req=indexedDB.open(DB)}catch(e){resolve(null);return}req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>{const db=req.result;try{const r=db.transaction(STORE,'readonly').objectStore(STORE).get('lock-screen-background');r.onsuccess=()=>{const value=typeof r.result==='string'?r.result:null;db.close();resolve(value)};r.onerror=()=>{db.close();resolve(null)}}catch(e){db.close();resolve(null)}};req.onerror=()=>resolve(null)})}
async function verify(password){
 if(!crypto?.subtle)throw new Error('此浏览器不支持密码校验，请使用 HTTPS 或安装版应用');
 const salt=fromB64(config.salt),expected=fromB64(config.hash),iterations=Math.min(500000,Math.max(100000,Number(config.iterations)||180000));
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,256));
 if(bits.length!==expected.length)return false;let diff=0;for(let i=0;i<bits.length;i++)diff|=bits[i]^expected[i];return diff===0;
}
function unlock(){document.documentElement.classList.remove('lr-lock-active');root.classList.add('is-unlocking');root.setAttribute('aria-hidden','true');window.setTimeout(()=>root.remove(),260)}
async function start(){try{config=JSON.parse(localStorage.getItem(CONFIG_KEY)||'null')}catch(e){config=null}
 if(!config||!config.enabled||!config.salt||!config.hash){document.documentElement.classList.remove('lr-lock-active');root.remove();return}
 document.documentElement.classList.add('lr-lock-active');root.setAttribute('aria-hidden','false');input?.focus({preventScroll:true});
 const bg=await readBackground();if(bg)root.style.backgroundImage=`linear-gradient(180deg,rgba(25,18,33,.18),rgba(25,18,33,.52)),url("${bg}")`;
}
form?.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;const password=String(input.value||'');if(!password){status.textContent='请输入锁屏密码。';return}busy=true;submit.disabled=true;status.textContent='正在验证…';
 try{if(await verify(password)){status.textContent='验证成功';unlock()}else{input.value='';status.textContent='密码不正确，请重新输入。';input.focus()}}
 catch(error){status.textContent=error?.message||'验证失败，请重试。'}
 finally{busy=false;if(submit.isConnected)submit.disabled=false}
});
start();
})();
