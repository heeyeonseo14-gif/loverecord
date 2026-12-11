/* Notification click handler is registered before importing Firebase Messaging. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './index.html', self.registration.scope || self.location.href).href;
  event.waitUntil((async () => {
    const wins = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of wins) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target);
        return;
      }
    }
    if (clients.openWindow) await clients.openWindow(target);
  })());
});

/* Standard Web Push fallback for iOS/iPadOS Home Screen web apps. */
self.addEventListener('push', (event) => {
  let payload = null;
  try { payload = event.data ? event.data.json() : null; } catch { payload = null; }
  if (!payload || payload.lrWebPush !== true) return;
  const d = payload.data || payload;
  event.waitUntil(self.registration.showNotification(String(d.title || 'LOVE RECORD'), {
    body: String(d.body || '你有一条新的角色消息。'),
    icon: './icon-192.png', badge: './icon-192.png',
    tag: String(d.tag || ('lr-' + (d.conversationId || Date.now()))),
    data: { url: String(d.url || './index.html'), conversationId: String(d.conversationId || ''), conversationType: String(d.conversationType || 'single') }
  }));
});

/* Firebase Cloud Messaging receives data-only pushes while the PWA is backgrounded. */
try {
  importScripts('./firebase-config.js');
  const fc = self.LR_FIREBASE_CONFIG || {};
  if (fc.apiKey && fc.projectId && fc.messagingSenderId && fc.appId) {
    importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js');
    importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js');
    firebase.initializeApp(fc);
    const lrMessaging = firebase.messaging();
    lrMessaging.onBackgroundMessage((payload) => {
      const d = payload.data || {};
      const title = (payload.notification && payload.notification.title) || d.title || 'LOVE RECORD';
      const options = {
        body: (payload.notification && payload.notification.body) || d.body || '有新的消息。',
        icon: './icon-192.png', badge: './icon-192.png',
        tag: d.tag || ('lr-' + (d.conversationId || Date.now())),
        data: { url: d.url || './index.html', conversationId: d.conversationId || '', conversationType: d.conversationType || 'single' }
      };
      return self.registration.showNotification(title, options);
    });
  }
} catch (e) { console.warn('[LOVE RECORD] Firebase Messaging is not configured.', e); }
const CACHE='love-record-our-little-farm-20261211-v248-space-city-doll-v5';
const ASSETS=['./album-room.html','./album-room.css?v=4','./album-room.js?v=4','./zodiac.html','./zodiac.css?v=1','./zodiac.js?v=1','./dream-fate.html','./dream-fate.css?v=2','./dream-fate.js?v=2','./weather-calendar.html','./weather-calendar.css?v=1','./weather-calendar.js?v=1','./lr-store.html','./lr-store.js?v=7','./lr-store-runtime.js?v=3','./global-font.js?v=101','./chat-interaction-v10.js?v=99','./','./index.html?v=238','./appearance.html?v=132','./checkin.html','./album-room.html','./zodiac.html','./weather-calendar.html','./lr-store.html','./home-fixed-layout-v1.css?v=11','./home-fixed-layout-v1.js?v=9','./lr-appearance-enhancements-v1.js?v=5','./lr-lock-screen-v1.js?v=3','./lr-global-accent-v1.js?v=1','./checkin.html','./checkin-v1.js?v=11','./manifest.json?v=120','./icon-192.png','./icon-512.png','./music.js?v=107','./chat-storage-v6.js?v=99','./chat-settings-upgrade.js?v=30','./chat-save-fix.js?v=100','./chat-bubble-split.js?v=19','./chat-interaction-v9.js?v=34','./chat-interaction-v11.js?v=55','./chat-long-storage.js?v=100','./lr-full-backup-v1.js?v=5','./chat-ux-v13.js?v=100','./lr-group-chat-v1.js?v=46','./life-apps.js?v=12','./lr-call-system-v1.js?v=8','./lr-sticker-center-v1.js?v=6','./diary-v1.js?v=2','./chat-background-picker-v1.js?v=24','./chat-css-unify.js?v=20','./community-v1.js?v=6','./space-v2.js?v=62','./space-story-v1.js?v=18','./space-city-avatar-art.js?v=2','./space-city-v1.js?v=19','./games-v1.js?v=28','./farm-home-3d.js?v=28','./moments-v1.js?v=106', './welcome-tour-v1.js?v=6','./star-assistant.html','./star-assistant.css?v=7','./star-assistant.js?v=9','./star-guide-knowledge.json?v=12','./firebase-config.js?v=9','./lr-background-v1.js?v=17','./lr-messaging-enhancements-v1.js?v=4','./lr-chat-settings-accordion-v1.js?v=2','./lr-chat-visual-editor-v1.js?v=5','./chat-settings-upgrade.js?v=30','./lr-group-chat-v1.js?v=46'];
ASSETS.push(...['./assets/space-city/buildings/home.png', './assets/space-city/buildings/cafe.png', './assets/space-city/buildings/shop.png', './assets/space-city/buildings/flower.png', './assets/space-city/buildings/bakery.png', './assets/space-city/buildings/library.png', './assets/space-city/buildings/school.png', './assets/space-city/buildings/gallery.png', './assets/space-city/buildings/boutique.png', './assets/space-city/buildings/cinema.png', './assets/space-city/buildings/teahouse.png', './assets/space-city/buildings/pier.png', './assets/space-city/buildings/plaza.png', './assets/space-city/buildings/market.png', './assets/space-city/buildings/studio.png', './assets/space-city/buildings/apartment.png']);
ASSETS.push(...['./assets/space-city/furniture/0b6c0832f2.png', './assets/space-city/furniture/2073dda1de.png', './assets/space-city/furniture/b93a4eb1b3.png', './assets/space-city/furniture/6fb50f0033.png', './assets/space-city/furniture/dcc34dfae1.png', './assets/space-city/furniture/abc13b3183.png', './assets/space-city/furniture/778f3d1636.png', './assets/space-city/furniture/5fc4313e10.png', './assets/space-city/furniture/2352f2ee9e.png', './assets/space-city/furniture/e9c16d4431.png', './assets/space-city/furniture/4e0e19b34c.png', './assets/space-city/furniture/897a29609d.png', './assets/space-city/furniture/1bb3393452.png', './assets/space-city/furniture/1696a59602.png', './assets/space-city/furniture/8e5eb4c58d.png', './assets/space-city/furniture/13f14f5d37.png', './assets/space-city/furniture/5cbddd0ea2.png', './assets/space-city/furniture/c951e2ac6a.png', './assets/space-city/furniture/937dcc4bc9.png', './assets/space-city/furniture/4993171831.png', './assets/space-city/furniture/9ffb45209e.png', './assets/space-city/furniture/f8e865fe9d.png', './assets/space-city/furniture/eca1921ba9.png', './assets/space-city/furniture/afec353179.png', './assets/space-city/furniture/b9c1d462d0.png', './assets/space-city/furniture/ca1a964d38.png', './assets/space-city/furniture/eb13976dfe.png', './assets/space-city/furniture/8883b50c26.png', './assets/space-city/furniture/476a87408c.png', './assets/space-city/furniture/4120c3c9ad.png', './assets/space-city/furniture/479aa686eb.png', './assets/space-city/furniture/ec3d1013c7.png', './assets/space-city/furniture/823f7f4009.png', './assets/space-city/furniture/b1c48c4874.png', './assets/space-city/furniture/9155e9b00d.png', './assets/space-city/furniture/3bd02f7218.png', './assets/space-city/furniture/d82f44d199.png', './assets/space-city/furniture/8e838e772f.png', './assets/space-city/furniture/70df693351.png', './assets/space-city/furniture/de4ea37336.png', './assets/space-city/furniture/c6691d2ef9.png', './assets/space-city/furniture/8cd24c67e9.png', './assets/space-city/furniture/e233c6e250.png', './assets/space-city/furniture/df4abd4519.png', './assets/space-city/furniture/f81c8fc92b.png', './assets/space-city/furniture/648b0296ab.png', './assets/space-city/furniture/f875f6b5a9.png', './assets/space-city/furniture/f3f007964e.png', './assets/space-city/furniture/49f6a6f943.png', './assets/space-city/furniture/b0b9af90e5.png', './assets/space-city/furniture/83260ced35.png', './assets/space-city/furniture/3b4e34ad0b.png', './assets/space-city/furniture/1afc6c1f77.png', './assets/space-city/furniture/68f0b63a4b.png', './assets/space-city/furniture/bdd8f7bb0d.png']);

ASSETS.push(...['./assets/space-city/characters/garments/outer-cardigan.png','./assets/space-city/characters/garments/top-frill-blouse.png','./assets/space-city/characters/garments/top-vest-lace.png','./assets/space-city/characters/garments/top-offshoulder.png','./assets/space-city/characters/garments/top-ribbon-blouse.png','./assets/space-city/characters/garments/top-sailor.png','./assets/space-city/characters/garments/top-dark-knit.png','./assets/space-city/characters/garments/top-lace-knit.png','./assets/space-city/characters/garments/top-offshoulder-dark.png','./assets/space-city/characters/garments/top-puff-blouse.png','./assets/space-city/characters/garments/top-bow-blouse.png','./assets/space-city/characters/garments/top-lace-shirt.png','./assets/space-city/characters/garments/top-bardot.png','./assets/space-city/characters/garments/outer-knit-coat.png','./assets/space-city/characters/garments/outer-blazer-vest.png','./assets/space-city/characters/garments/top-crop-knit.png','./assets/space-city/characters/garments/top-argyle-vest.png','./assets/space-city/characters/garments/top-bow-cardigan.png','./assets/space-city/characters/garments/top-frill-shirt.png','./assets/space-city/characters/garments/top-collar-blouse.png']);
ASSETS.push(...['./assets/space-city/characters/base-doll-skin-0.png','./assets/space-city/characters/base-doll-skin-1.png','./assets/space-city/characters/base-doll-skin-2.png','./assets/space-city/characters/base-doll-skin-3.png','./assets/space-city/characters/base-doll-skin-4.png','./assets/space-city/characters/base-doll-skin-5.png']);
ASSETS.push(...['./assets/space-city/rooms/home.png', './assets/space-city/rooms/cafe.png', './assets/space-city/rooms/shop.png', './assets/space-city/rooms/park.png', './assets/space-city/rooms/school.png', './assets/space-city/rooms/studio.png', './assets/space-city/rooms/bakery.png', './assets/space-city/rooms/library.png', './assets/space-city/rooms/flower.png', './assets/space-city/rooms/teahouse.png', './assets/space-city/rooms/pier.png', './assets/space-city/rooms/plaza.png', './assets/space-city/rooms/boutique.png', './assets/space-city/rooms/gallery.png', './assets/space-city/rooms/cinema.png', './assets/space-city/rooms/market.png', './assets/space-city/rooms/apartment.png']);
function inject(html,file){
 const escaped=file.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const tag=new RegExp("<script\\b[^>]*src=[\"']\\./"+escaped+"(?:\\?[^\"']*)?[\"'][^>]*>\\s*<\\/script>",'i');
 const versions={'lr-lock-screen-v1.js':'3','lr-background-v1.js':'17','lr-messaging-enhancements-v1.js':'4','chat-settings-upgrade.js':'30','lr-group-chat-v1.js':'46','lr-sticker-center-v1.js':'6','music.js':'107','chat-long-storage.js':'100','chat-storage-v6.js':'16','chat-save-fix.js':'100','chat-interaction-v11.js':'55','chat-interaction-v9.js':'34','chat-background-picker-v1.js':'24','community-v1.js':'6','space-v2.js':'62','space-city-v1.js':'19','space-city-avatar-art.js':'2','life-apps.js':'12','chat-ux-v13.js':'100','moments-v1.js':'106','lr-full-backup-v1.js':'5','lr-call-system-v1.js':'8','chat-css-unify.js':'20','lr-chat-settings-accordion-v1.js':'2','lr-chat-visual-editor-v1.js':'5'};
 const version=versions[file]||'19';
 const replacement='<script src="./'+file+'?v='+version+'"></script>';
 return tag.test(html)?html.replace(tag,replacement):html.replace('</body>',replacement+'</body>')
}
function patch(html){html=inject(html,'chat-storage-v6.js');html=inject(html,'chat-settings-upgrade.js');html=inject(html,'chat-save-fix.js');html=inject(html,'chat-bubble-split.js');html=html.replace(/<script\b[^>]*src=["']\.\/chat-interaction-v8\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>/ig,'');html=html.replace(/<script\b[^>]*src=["']\.\/chat-interaction-v10\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>/ig,'');html=inject(html,'chat-interaction-v9.js');html=inject(html,'chat-interaction-v11.js');html=inject(html,'chat-long-storage.js');html=inject(html,'lr-full-backup-v1.js');html=inject(html,'chat-ux-v13.js');html=inject(html,'chat-css-unify.js');html=inject(html,'chat-background-picker-v1.js');html=inject(html,'music.js');html=inject(html,'community-v1.js');html=inject(html,'space-v2.js');html=inject(html,'lr-background-v1.js');html=inject(html,'lr-messaging-enhancements-v1.js');html=inject(html,'lr-sticker-center-v1.js');
 const fresh=['chat-interaction-v10.js','chat-interaction-v11.js','chat-long-storage.js','chat-save-fix.js','chat-storage-v6.js','chat-ux-v13.js','global-font.js','moments-v1.js','lr-call-system-v1.js','music.js','lr-full-backup-v1.js'];
 html=html.replace(/(src=["']\.\/(?:app|games-v1|chat-interaction-v10|chat-long-storage|chat-save-fix|chat-storage-v6|chat-ux-v13|global-font-v1|music)\.js\?v=)\d+/g,'$1'+'99');
 html=html.replace(/(src=["']\.\/life-apps\.js\?v=)\d+/g,'$1'+'12');
 html=html.replace(/(src=["']\.\/chat-interaction-v11\.js\?v=)\d+/g,'$1'+'54');
 html=html.replace(/(src=["']\.\/lr-group-chat-v1\.js\?v=)\d+/g,'$1'+'46');
 html=html.replace(/(src=["']\.\/chat-long-storage\.js\?v=)\d+/g,'$1'+'100');
 html=html.replace(/(src=["']\.\/music\.js\?v=)\d+/g,'$1'+'107');
 html=html.replace(/(src=["']\.\/lr-full-backup-v1\.js\?v=)\d+/g,'$1'+'5');
 html=html.replace(/(src=["']\.\/lr-call-system-v1\.js\?v=)\d+/g,'$1'+'8');
 html=html.replace(/(src=["']\.\/moments-v1\.js\?v=)\d+/g,'$1'+'106');
 html=html.replace(/(src=["']\.\/chat-save-fix\.js\?v=)\d+/g,'$1'+'100');
 html=html.replace(/(src=["']\.\/chat-ux-v13\.js\?v=)\d+/g,'$1'+'100');
 html=html.replace(/(src=["']\.\/community-v1\.js\?v=)\d+/g,'$1'+'6');
 return html}
function response(html,source){const h=new Headers(source?.headers||{});['content-length','content-encoding','etag'].forEach(x=>h.delete(x));return new Response(patch(html),{status:source?.status||200,statusText:source?.statusText||'OK',headers:h})}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('love-record-our-little-farm-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url),isIndex=u.pathname.endsWith('/')||u.pathname.endsWith('/index.html');if(u.pathname.endsWith('/shiyi.html')){e.respondWith(fetch(e.request,{cache:'no-store'}));return}e.respondWith(fetch(e.request).then(r=>{if(!r.ok||!isIndex){if(r.ok)caches.open(CACHE).then(c=>c.put(e.request,r.clone())).catch(()=>{});return r}return r.text().then(t=>{const p=response(t,r);caches.open(CACHE).then(c=>c.put(e.request,p.clone())).catch(()=>{});return p})}).catch(()=>caches.match(e.request).then(c=>!c||!isIndex?c:c.text().then(t=>response(t,c)))))});
