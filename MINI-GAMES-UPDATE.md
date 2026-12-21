# LOVE RECORD 小游戏更新说明

## 本次版本

- 小游戏脚本继续统一为唯一正式文件：`mini-games.js`，没有新增版本号脚本。
- 心计牌中央牌面修复：每次新出牌时清除上次质疑揭牌的残留状态；新一轮开始时也清空上一轮揭牌，中央区域会显示最新一位出牌者。
- 心计牌保留原有专属音乐 `assets/audio/heart-bgm-old-school.mp3`。
- 斗地主 BGM 改为用户提供的 Kenny G《Going Home》：`assets/audio/ddz-bgm-kenny-g-going-home.mp3`，循环播放并支持独立开关及音量滑杆。
- 两款游戏 BGM 互斥播放，不会同时响起；心计牌原有事件音效保留。

## 部署时需要覆盖 / 上传

1. 覆盖 `mini-games.js`
2. 覆盖 `index.html`
3. 覆盖 `sw.js`
4. 新增上传 `assets/audio/ddz-bgm-kenny-g-going-home.mp3`
5. 保留原有 `assets/audio/heart-bgm-old-school.mp3`

## 旧文件清理

本次 ZIP 内只包含一个小游戏脚本 `mini-games.js`，没有包含 `mini-games-v1.js`、`mini-games-v2.js` 或 `mini-games-v3.js`。

如果服务器上仍残留这些旧脚本，先部署并确认新版本正常加载，再删除它们。不要删除 `games-v1.js`，它是 LOVE RECORD 其他游戏模块。

## 缓存

`index.html` 已更新为引用 `mini-games.js?v=3`；Service Worker 已更新为缓存键 `love-record-20261221-mini-games-v78`，并预缓存 Kenny G 和心计牌两首 MP3。
