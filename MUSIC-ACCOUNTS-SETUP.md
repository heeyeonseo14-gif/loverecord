# LOVE RECORD Music Accounts

## Spotify connection

The Music page includes a Spotify account connector using Spotify's Authorization Code with PKCE flow. No Client Secret is used or requested by the browser app.

1. Create a Spotify app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2. In Spotify app settings, add the exact Redirect URI shown inside LOVE RECORD → MUSIC → 音乐账号 → Spotify → 设置.
3. Copy the app's **Client ID** only. Do not paste a Client Secret into LOVE RECORD.
4. In LOVE RECORD, choose 设置, paste the Client ID, save it, then choose 连接 Spotify.
5. After authorization, choose 同步我的音乐 to import playlist metadata, saved tracks, names, artists, artwork references and official Spotify URLs.
6. Click a synced track or playlist to open it on Spotify's official service. LOVE RECORD does not download Spotify audio or stream-rip tracks.

The Spotify access token and refresh token are stored in this browser's IndexedDB. They are not sent to LOVE RECORD's server. Clearing this site's browser data removes the saved connection and requires reconnecting.

The connector requests these scopes: `user-read-private`, `playlist-read-private`, `playlist-read-collaborative`, and `user-library-read`.

Spotify's current Personal access tier is intended for personal, non-commercial projects. The app owner needs Spotify Premium; the owner can add up to five other Spotify users in User Management. A product offered to general users requires Business access and Spotify approval. See [Spotify access tiers](https://developer.spotify.com/documentation/web-api/concepts/access-tiers).

## NetEase Cloud Music

The NetEase button opens the official NetEase Cloud Music website for account login. It does **not** send the NetEase password or cookies to LOVE RECORD and does not claim that the account is connected. Automatic account-library sync remains disabled until an official developer authorization route and approved API access are available. Do not enter a NetEase password or cookie into LOVE RECORD.

## Homepage wallpaper sync

The Music page reads the exact `homepage-background` asset from the shared `love-record-appearance-assets-v2` / `assets` IndexedDB store. Changes made in Appearance notify Music through a BroadcastChannel and a storage revision; Music also re-reads the wallpaper on app navigation, `pageshow`, focus, and foreground visibility. The Music page displays that same homepage photo with a grayscale treatment to match its monochrome design.
