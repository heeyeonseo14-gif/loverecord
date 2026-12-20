# LOVE RECORD Browser update notes

- Search engine is selectable on the new-tab page: Baidu, Google, Bing, DuckDuckGo.
- For Chinese-language browser locales, new installs default to Baidu. Existing saved preferences are preserved and can be changed in the selector.
- Search does not call the AI API. In PWA mode, external websites are handed to the system browser; native Capacitor builds use the in-app browser bridge.
- CHAR stroll and webpage-share conversations are now stored in separate local threads. Existing legacy companion history is migrated into the stroll thread on first use.
- Both modes still sync their turns into the selected CHAR's main chat history, tagged as `browser-stroll` or `browser-share`.
- Default CHAR replies are prompted to stay around 1-3 short sentences (roughly 20-80 Chinese characters); longer explanations are reserved for explicit requests.
