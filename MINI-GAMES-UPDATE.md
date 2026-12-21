# LOVE RECORD 小游戏修复更新 · V4

本次从 V3 修复小游戏入口和手机触控问题，未改动其他 APP 模块。

## 修复内容

- **斗地主 / 心计牌强制先选人：** 从游戏大厅点击任一牌类游戏，先进入玩家选择页；斗地主需选择 2 位 CHAR / NPC，心计牌需选择 3 位 CHAR / NPC。未选满不能开始，不会自动挑选玩家。
- **斗地主移动端按钮：** 为「叫地主」「不叫」增加 Pointer Events 触屏处理，并保留 click 作为兼容后备；按钮加大触控区域，避免依赖 Android WebView 的合成 click 事件。
- **斗地主首轮叫地主：** 每局由用户先叫地主，之后两位对手依次行动，确保开局时用户始终能看到并操作两个叫地主按钮。
- **缓存更新：** 改用新的 `mini-games-v2.js` 文件名，并同步更新 `index.html`、Service Worker 预缓存资源、缓存键和注册 URL，避免继续加载旧版小游戏脚本。

## 验证

- `mini-games-v2.js`、`sw.js` JavaScript 语法检查通过。
- 390×844 Android 尺寸、触屏模式下，验证斗地主入口 → 选两位 NPC → 确认 → 叫地主 / 不叫。
- 验证心计牌入口 → 选三位 NPC → 确认后进入四人牌局。
- 上述流程无页面 JavaScript 异常。

## 文件

- `mini-games-v2.js`：新增版本化小游戏脚本。
- `index.html`：改为加载 `mini-games-v2.js?v=1`。
- `sw.js`：更新缓存版本与预缓存脚本。
- `mini-games-v1.js`：保留兼容副本。
