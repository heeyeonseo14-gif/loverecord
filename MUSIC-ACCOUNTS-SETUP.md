# LOVE RECORD Music Accounts

## Spotify

LOVE RECORD uses Spotify Authorization Code with PKCE. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), add the exact Redirect URI shown in MUSIC → 右上角音乐符号 → Spotify → 设置, then save the Client ID only. Never paste a Client Secret into the browser app.

After authorization, choose **同步到 My Library**. Saved tracks are stored as metadata in the device-local LOVE RECORD music IndexedDB and appear under the collapsed **Spotify · 收藏歌曲** group. Tapping a track opens Spotify's official track page; LOVE RECORD does not download or stream-rip Spotify audio. Spotify playback/availability is subject to the user's account, app access tier, and Spotify's playback rules.

## NetEase Cloud Music QR login

The QR connector uses the community-maintained, unofficial [NeteaseCloudMusicApiEnhanced](https://github.com/NeteaseCloudMusicApiEnhanced/api-enhanced) endpoints (`/login/qr/key`, `/login/qr/create`, `/login/qr/check`, `/login/status`, `/likelist`, and `/song/detail`). It is **not an official NetEase OAuth integration**. Do not use an unknown public API host. Deploy your own API instance and use its HTTPS base URL in MUSIC → 右上角音乐符号 → 网易云音乐 → 设置 API.

Recommended setup:

1. Fork or deploy the community API project to your own Vercel project using its published Vercel deployment instructions.
2. Set `CORS_ALLOW_ORIGIN` to your LOVE RECORD site's exact origin (for example `https://your-love-record.vercel.app`) where the API project supports the setting.
3. Deploy the API and copy its base URL (do not append `/login/qr/key`).
4. In LOVE RECORD, open the music-account drawer, choose 网易云音乐 → 设置 API, paste the base URL and save.
5. Choose **扫码登录**, scan the QR code with the official NetEase Music app, and confirm the login on the phone.
6. Choose **同步到 My Library**. The connector imports your liked-song metadata (up to 600 songs per sync) into the collapsed **网易云音乐 · 我喜欢的歌曲** group. Tracks open on the official NetEase web/app page.

The NetEase session cookie is stored only in this browser's IndexedDB and sent to the API host you configured when requesting account data. This is still a sensitive login credential: protect your self-hosted API, keep it private, and disconnect on shared devices. Disconnecting removes the local session but leaves already-imported Library metadata intact.

The QR login endpoints and response codes are documented by the community API: 801 means waiting for scan, 802 means scanned and awaiting confirmation, 803 means successful login, and 800 means the QR code expired. API behavior and NetEase anti-bot/risk controls can change; successful login and library sync must be verified against your own deployed API.

## My Library

Local uploads and GD Studio online tracks remain in the normal Library list. Account-synced tracks are stored as metadata records in the same music IndexedDB and grouped into separate collapsed Spotify and NetEase sections. They are not copied into audio files. Provider tracks open through their official platform URLs.

## Homepage wallpaper

The Music page keeps reading the shared homepage wallpaper from the `love-record-appearance-assets-v2` / `assets` IndexedDB store. This update does not replace or hard-code the Music background.
