# LOVE RECORD Music Accounts V3

## Spotify

The Spotify connection uses Authorization Code with PKCE. It reads the user's playlists and saved tracks, then imports their metadata into the existing LOVE RECORD Library. Playlist and saved-track entries retain Spotify URLs; clicking them opens Spotify's official service. LOVE RECORD does not download or re-host Spotify audio.

1. Create a Spotify app in the Spotify Developer Dashboard.
2. Add the exact Redirect URI shown in LOVE RECORD → MUSIC → top-right music-note button → Spotify → Settings.
3. Enter the Client ID only. Do not paste a Client Secret.
4. Connect, authorize and choose Sync my music.
5. Saved tracks are imported into the same IndexedDB Library as local and online tracks. Tracks are identified as Spotify platform entries and open on Spotify when played.

Spotify access tier and playback requirements vary by account and developer access. Official playback through Spotify requires an eligible Premium account and supported playback environment.

## NetEase Cloud Music QR account connection

The NetEase connector in this build uses the community-maintained `NeteaseCloudMusicApi`-compatible QR-login endpoints. **This is not an official NetEase OAuth integration.** It can be affected by NetEase risk controls, network region, API changes, and the community API deployment.

For safety, do not enter your NetEase password or paste a cookie into LOVE RECORD. The interface uses QR login and stores the resulting session locally in this browser's IndexedDB. The session is sent only to the API base URL that you configure. Because the community API accepts the cookie as a request parameter, use a private API deployment you control; requests may be present in your own server logs. Never use a random public API endpoint.

### Required: deploy your own API

1. Open the community API project: https://github.com/KaiExec/Netease-API
2. Fork it to your own GitHub account.
3. In Vercel, create a new project by importing your fork. Keep the project private if your GitHub plan supports private repositories; do not add personal cookies or credentials to source files.
4. Deploy with the repository's Vercel configuration. Its README documents the required environment and deployment notes.
5. Copy the resulting `https://...vercel.app` domain.
6. In LOVE RECORD → MUSIC → top-right music-note button → NetEase → Settings, paste that domain as the API base URL and save.
7. Choose QR Login, scan using the official NetEase Music app, and confirm on the phone.
8. Choose Sync my music. The app imports liked tracks and playlist metadata. Each playlist also has an Import to LR action.

The NetEase API community project is separate from the GD Studio music proxy. It is not operated by LOVE RECORD or NetEase. Use only a deployment you control; do not configure an unknown public API because the QR login session is a private account credential.

Imported NetEase tracks are metadata entries in LR Library (title, artist, album, cover, official song link). Clicking them opens the official NetEase song page/app. Audio is not downloaded or copied by LOVE RECORD. Availability still depends on the user's NetEase account and NetEase's own service.

## Library storage

Platform imports are stored in the existing `love-record-music-v1` IndexedDB `tracks` store with IDs scoped by provider. Re-sync updates metadata for existing entries instead of duplicating the same track. Removing an item from LR Library does not remove it from the provider's account.

## Homepage wallpaper

The Music page continues to read the shared homepage wallpaper asset and display it with the monochrome treatment. Account management is now opened from the top-right MUSIC app-bar action and no longer occupies the main Music page.
