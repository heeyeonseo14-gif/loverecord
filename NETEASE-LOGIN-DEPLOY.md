# LOVE RECORD 网易云账号登录（同域后台）

本补丁把网易云扫码登录改为 LOVE RECORD 内直接扫码，不再要求用户在音乐页面填写 API 地址。

## 需要的运行环境

`api/netease.js` 是 Node.js Serverless Function，依赖 `@mf-creations/neteasecloudmusicapi`（Node.js 22+）。它通过同域 `/api/netease` 路由响应扫码、登录状态、收藏同步和歌曲音源请求。

- 若 LOVE RECORD 已经部署在 Vercel：覆盖本补丁文件并重新部署即可。
- 若当前站点仅使用 GitHub Pages、Firebase Hosting Spark 或其他纯静态托管：这些平台不会执行 `api/netease.js`。需要将项目部署到支持 Node.js API Functions 的托管环境（例如 Vercel），或把此路由部署到现有 Node.js 后端并将前端路由指向同域代理。

## 安全与数据

- 浏览器把网易云 Cookie 通过 HTTPS POST 请求体发送给同域后台，不放在 URL 查询参数中。
- 后台只在单次请求内处理 Cookie，不写入服务器数据库、不记录请求体。
- 登录 Cookie 仍保存在当前设备的 IndexedDB 中；不会存进 LOVE RECORD 云端。
- 后台接口只开放本应用用到的扫码、账号资料、收藏列表、歌曲详情和歌曲 URL 操作。

## 部署完成后的使用

用户只需打开「音乐账号 → 网易云音乐 → 扫码登录」，用网易云 App 扫描 LOVE RECORD 页面内的二维码并确认。成功后可同步「我喜欢的音乐」。

> 网易云没有给第三方网页应用提供与 Spotify PKCE 类似的公开 OAuth 登录流程；因此扫码登录仍需一个能执行 Node.js 的服务端接口。此补丁把该接口集成到应用同域，不再让用户在 UI 中手动填写 API 地址。
