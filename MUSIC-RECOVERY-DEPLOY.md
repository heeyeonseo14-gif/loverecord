# LOVE RECORD Music Recovery v1.3.0

## What changed

- Music search and play-URL requests still use the existing `https://love-record-music-proxy.vercel.app/api/music` URL.
- The Vercel proxy tries GD Studio International (`music-api.gdstudio.xyz/api.php`) first.
- On host/gateway failures, including Cloudflare 521–526, it falls back to GD Studio's alternate official site host (`music.gdstudio.org/api.php`).
- This is same-provider, two-domain failover. It is not an independent second music provider, so a whole GD Studio outage can still stop online playback.
- The player reuses resolved online play URLs for at most 15 seconds to reduce expired-link playback failures.
- The Service Worker cache and script query version are bumped so the updated music script is fetched.
- Existing local music upload/playback remains available when online music is unavailable.

## Deploy order

1. Deploy the `love-record-music-proxy` ZIP to the existing Vercel project. Keep the same project and deployment URL.
2. Deploy the LOVE RECORD main project ZIP to the existing static hosting/GitHub deployment.
3. Open the app once, wait for the new Service Worker to activate, then fully close and reopen the installed PWA/browser tab.
4. Check `https://love-record-music-proxy.vercel.app/api/music?action=health`. It should report version `1.3.0` and list both official GD Studio endpoints.
5. Check `https://love-record-music-proxy.vercel.app/api/music?action=diagnose`. A successful result should show `upstreamSearchReachable: true` and `playback.available: true`. `searchFailedOver` indicates the alternate host was used.

## Limits and expectations

- The health endpoint only confirms the proxy function is running. The diagnose endpoint checks the upstream search and one playback URL.
- The `.org` host is GD Studio's alternate official edition, not a different licensed catalogue/provider. It improves resilience to one domain being unavailable but cannot guarantee perpetual uptime.
- A free third-party source with guaranteed availability and the same Netease/JOOX/Bilibili catalogue has not been verified. Respect provider terms and music rights.
- The existing IndexedDB music library is not replaced. Songs uploaded by the user remain playable locally.
