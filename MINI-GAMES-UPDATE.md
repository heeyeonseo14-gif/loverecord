# LOVE RECORD 小游戏更新说明

## 本次版本

- 小游戏脚本统一为唯一正式文件：`mini-games.js`。
- 斗地主 BGM 已提升整体响度，默认音量 65%，滑杆范围 0–80%。
- 心计牌新增独立的原创“诡计马戏团”风格 BGM、音量控制，以及出牌、质疑、揭牌、惩罚、淘汰、胜利音效。
- 两款牌类游戏继续使用本地 Web Audio 合成，不加载外部音频、不调用 API。

## 部署时需要覆盖

1. `mini-games.js`
2. `index.html`
3. `sw.js`

## 可以删除的旧小游戏脚本

确认上传并生效后，可以从服务器删除：

- `mini-games-v1.js`
- `mini-games-v2.js`
- `mini-games-v3.js`

不要删除 `games-v1.js`，它是 LOVE RECORD 其他游戏模块，不属于本次小游戏脚本清理范围。

## 缓存

`index.html` 和 `sw.js` 已同步指向 `mini-games.js?v=1`，Service Worker 缓存键更新为 `love-record-20261221-mini-games-v76`，首页缓存查询参数更新为 `index.html?v=275`。

请先上传覆盖三个正式文件，确认手机端新 BGM 生效后，再删除旧小游戏脚本。
