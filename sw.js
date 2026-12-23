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
const CACHE='love-record-20261223-user-music-v95';
const ASSETS=['./browser.html','./browser-native-bridge.js?v=1','./browser-app.js?v=6','./mail.html','./mail-app.js?v=3','./album-room.html','./album-room.css?v=4','./album-room.js?v=4','./zodiac.html','./zodiac.css?v=1','./zodiac.js?v=2','./dream-fate.html','./dream-fate.css?v=2','./dream-fate.js?v=3','./weather-calendar.html','./weather-calendar.css?v=1','./weather-calendar.js?v=1','./lr-store.html','./lr-store.js?v=7','./lr-store-runtime.js?v=3','./global-font.js?v=101','./chat-interaction-v10.js?v=99','./','./index.html?v=284','./appearance.html?v=139','./checkin.html','./album-room.html','./zodiac.html','./weather-calendar.html','./lr-store.html','./home-fixed-layout-v1.css?v=11','./home-fixed-layout-v1.js?v=9','./lr-appearance-enhancements-v1.js?v=5','./lr-lock-screen-v1.js?v=3','./lr-global-accent-v1.js?v=1','./checkin.html','./checkin-v1.js?v=20','./manifest.json?v=120','./icon-192.png','./icon-512.png','./music.js?v=113','./music-accounts.js?v=2','./lr-user-music.js?v=4','./chat-storage-v6.js?v=17','./chat-settings-upgrade.js?v=34','./chat-save-fix.js?v=101','./chat-bubble-split.js?v=19','./chat-interaction-v9.js?v=42','./chat-interaction-v11.js?v=56','./chat-long-storage.js?v=100','./lr-full-backup-v1.js?v=6','./chat-ux-v13.js?v=106','./lr-group-chat-v1.js?v=55','./life-apps.js?v=13','./lr-call-system-v1.js?v=9','./lr-sticker-center-v1.js?v=11','./diary-v1.js?v=3','./chat-background-picker-v1.js?v=24','./chat-css-unify.js?v=20','./community-v1.js?v=8','./space-v2.js?v=68','./space-story-v1.js?v=22','./space-date-mode.js?v=9','./space-eternal-vows.js?v=9','./assets/wedding/eternal-chapel.jpg','./assets/wedding/invitation-desk.jpg','./assets/wedding/ring-box-scene.webp','./assets/wedding/ring-to-bride-scene.webp','./assets/wedding/ring-to-groom-scene.webp','./assets/wedding/ring-promise-hands-portrait.webp','./assets/date-scenes/seaside-sunset.jpg','./assets/date-scenes/rainy-cafe.jpg','./assets/date-scenes/night-walk.jpg','./assets/date-scenes/cozy-home.jpg','./assets/date-scenes/cherry-park.jpg','./assets/date-scenes/garden-avenue.jpg','./assets/date-scenes/art-gallery.jpg','./assets/date-scenes/flower-shop.jpg','./assets/date-scenes/seasons/seaside-spring.jpg','./assets/date-scenes/seasons/seaside-summer.jpg','./assets/date-scenes/seasons/seaside-autumn.jpg','./assets/date-scenes/seasons/seaside-winter.jpg','./assets/date-scenes/seasons/cafe-spring.jpg','./assets/date-scenes/seasons/cafe-summer.jpg','./assets/date-scenes/seasons/cafe-autumn.jpg','./assets/date-scenes/seasons/cafe-winter.jpg','./assets/date-scenes/seasons/night-spring.jpg','./assets/date-scenes/seasons/night-summer.jpg','./assets/date-scenes/seasons/night-autumn.jpg','./assets/date-scenes/seasons/night-winter.jpg','./assets/date-scenes/seasons/home-spring.jpg','./assets/date-scenes/seasons/home-summer.jpg','./assets/date-scenes/seasons/home-autumn.jpg','./assets/date-scenes/seasons/home-winter.jpg','./assets/date-scenes/seasons/park-spring.jpg','./assets/date-scenes/seasons/park-summer.jpg','./assets/date-scenes/seasons/park-autumn.jpg','./assets/date-scenes/seasons/park-winter.jpg','./assets/date-scenes/seasons/gallery-spring.jpg','./assets/date-scenes/seasons/gallery-summer.jpg','./assets/date-scenes/seasons/gallery-autumn.jpg','./assets/date-scenes/seasons/gallery-winter.jpg','./assets/date-scenes/seasons/flower-spring.jpg','./assets/date-scenes/seasons/flower-summer.jpg','./assets/date-scenes/seasons/flower-autumn.jpg','./assets/date-scenes/seasons/flower-winter.jpg','./assets/date-scenes/seasons/avenue-spring.jpg','./assets/date-scenes/seasons/avenue-summer.jpg','./assets/date-scenes/seasons/avenue-autumn.jpg','./assets/date-scenes/seasons/avenue-winter.jpg','./games-v1.js?v=110','./mini-games.js?v=6','./moments-v1.js?v=107', './welcome-tour-v1.js?v=8','./star-assistant.html','./star-assistant.css?v=7','./star-assistant.js?v=12','./star-guide-knowledge.json?v=13','./firebase-config.js?v=9','./lr-background-v1.js?v=17','./lr-messaging-enhancements-v1.js?v=5','./lr-chat-settings-accordion-v1.js?v=3','./lr-chat-voice-v1.js?v=6','./lr-chat-visual-editor-v1.js?v=5','./chat-settings-upgrade.js?v=34','./lr-group-chat-v1.js?v=55'];



function inject(html,file){
 const escaped=file.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const tag=new RegExp("<script\\b[^>]*src=[\"']\\./"+escaped+"(?:\\?[^\"']*)?[\"'][^>]*>\\s*<\\/script>",'i');
 const versions={'checkin-v1.js':'20','lr-lock-screen-v1.js':'3','lr-background-v1.js':'17','lr-messaging-enhancements-v1.js':'5','chat-settings-upgrade.js':'34','lr-group-chat-v1.js':'55','lr-sticker-center-v1.js':'11','music.js':'113','music-accounts.js':'2','chat-long-storage.js':'100','chat-storage-v6.js':'17','chat-save-fix.js':'101','chat-interaction-v11.js':'56','chat-interaction-v9.js':'42','chat-background-picker-v1.js':'24','community-v1.js':'8','space-v2.js':'68','space-story-v1.js':'22','space-date-mode.js':'9','space-eternal-vows.js':'9','mini-games.js':'6','lr-user-music.js':'4','life-apps.js':'13','chat-ux-v13.js':'106','moments-v1.js':'107','lr-full-backup-v1.js':'6','lr-call-system-v1.js':'9','chat-css-unify.js':'20','lr-chat-settings-accordion-v1.js':'2','lr-chat-visual-editor-v1.js':'5'};
 const version=versions[file]||'19';
 const replacement='<script src="./'+file+'?v='+version+'"></script>';
 return tag.test(html)?html.replace(tag,replacement):html.replace('</body>',replacement+'</body>')
}
function patch(html){html=inject(html,'chat-storage-v6.js');html=inject(html,'chat-settings-upgrade.js');html=inject(html,'chat-save-fix.js');html=inject(html,'chat-bubble-split.js');html=html.replace(/<script\b[^>]*src=["']\.\/chat-interaction-v8\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>/ig,'');html=html.replace(/<script\b[^>]*src=["']\.\/chat-interaction-v10\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>/ig,'');html=inject(html,'chat-interaction-v9.js');html=inject(html,'chat-interaction-v11.js');html=inject(html,'chat-long-storage.js');html=inject(html,'lr-full-backup-v1.js');html=inject(html,'chat-ux-v13.js');html=inject(html,'chat-css-unify.js');html=inject(html,'chat-background-picker-v1.js');html=inject(html,'music.js');html=inject(html,'community-v1.js');html=inject(html,'space-v13.js');html=inject(html,'lr-background-v1.js');html=inject(html,'lr-messaging-enhancements-v1.js');html=inject(html,'lr-sticker-center-v1.js');
 const fresh=['chat-interaction-v10.js','chat-interaction-v11.js','chat-long-storage.js','chat-save-fix.js','chat-storage-v6.js','chat-ux-v13.js','global-font.js','moments-v1.js','lr-call-system-v1.js','music.js','lr-full-backup-v1.js'];
 html=html.replace(/(src=["']\.\/(?:app|games-v1|chat-interaction-v10|chat-long-storage|chat-save-fix|chat-storage-v6|chat-ux-v13|global-font-v1|music)\.js\?v=)\d+/g,'$1'+'99');
 html=html.replace(/(src=["']\.\/games-v1\.js\?v=)\d+/g,'$1'+'110');
 html=html.replace(/(src=["']\.\/life-apps\.js\?v=)\d+/g,'$1'+'13');
 html=html.replace(/(src=["']\.\/chat-interaction-v11\.js\?v=)\d+/g,'$1'+'56');
 html=html.replace(/(src=["']\.\/lr-group-chat-v1\.js\?v=)\d+/g,'$1'+'55');
 html=html.replace(/(src=["']\.\/chat-long-storage\.js\?v=)\d+/g,'$1'+'100');
 html=html.replace(/(src=["']\.\/music\.js\?v=)\d+/g,'$1'+'113');
 html=html.replace(/(src=["']\.\/lr-full-backup-v1\.js\?v=)\d+/g,'$1'+'6');
 html=html.replace(/(src=["']\.\/lr-call-system-v1\.js\?v=)\d+/g,'$1'+'9');
 html=html.replace(/(src=["']\.\/moments-v1\.js\?v=)\d+/g,'$1'+'107');
 html=html.replace(/(src=["']\.\/chat-save-fix\.js\?v=)\d+/g,'$1'+'101');
 html=html.replace(/(src=["']\.\/chat-ux-v13\.js\?v=)\d+/g,'$1'+'106');
 html=html.replace(/(src=["']\.\/chat-settings-upgrade\.js\?v=)\d+/g,'$1'+'34');
 html=html.replace(/(src=["']\.\/chat-bubble-split\.js\?v=)\d+/g,'$1'+'19');
 html=html.replace(/$111/g,'$1'+'10');
 html=html.replace(/(src=["']\.\/community-v1\.js\?v=)\d+/g,'$1'+'8');
 return html}
function response(html,source){const h=new Headers(source?.headers||{});['content-length','content-encoding','etag'].forEach(x=>h.delete(x));return new Response(patch(html),{status:source?.status||200,statusText:source?.statusText||'OK',headers:h})}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('love-record-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url),isIndex=u.pathname.endsWith('/')||u.pathname.endsWith('/index.html');if(u.pathname.endsWith('/shiyi.html')){e.respondWith(fetch(e.request,{cache:'no-store'}));return}e.respondWith(fetch(e.request).then(r=>{if(!r.ok||!isIndex){if(r.ok)caches.open(CACHE).then(c=>c.put(e.request,r.clone())).catch(()=>{});return r}return r.text().then(t=>{const p=response(t,r);caches.open(CACHE).then(c=>c.put(e.request,p.clone())).catch(()=>{});return p})}).catch(()=>caches.match(e.request).then(c=>!c||!isIndex?c:c.text().then(t=>response(t,c)))))});
