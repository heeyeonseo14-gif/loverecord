# LR STORE · Spark 公共商店部署步骤

本版使用现有 Firebase 项目、Anonymous / Email-Password Authentication 和 Firestore。无需启用 Blaze、Cloud Storage 或 Cloud Functions。

## 一次性 Firebase 设置

1. 打开 Firebase Console，选择 `love-record-0928`。
2. 进入 **Authentication → Sign-in method**，保持 **Anonymous** 登录方式启用，并额外启用 **Email/Password** 登录方式。新用户可在 LOVE RECORD「设置 → 隐私与安全 → 账号与登录」把当前游客 UID 绑定到邮箱密码，保留原 LR STORE 作者身份。
3. 进入 **Firestore Database → Rules**，将本压缩包中的 `firestore.rules` 全文替换控制台当前规则，然后点击 **Publish**。
4. 不要删除或放宽 `/users/{uid}` 的私有数据规则；本文件已经保留该隔离规则，并增加 `lrStoreApps` 公共目录和应用版本包权限。

## 更新 LOVE RECORD

1. 将本压缩包内 `loverecord-main/` 文件夹中的项目文件部署到原 GitHub 仓库，覆盖对应旧文件并新增本版文件。
2. 等待 GitHub Pages 部署完成；重新打开 LOVE RECORD。若仍显示旧页面，完全关闭浏览器标签后重新进入，等待 Service Worker 更新。
3. 打开 **LR STORE → 我的应用**，选择一个已保存的作品，点击 **发布** 并确认。作品会立即公开。
4. 在另一台设备或另一个浏览器打开 **LR STORE → 应用**，即可搜索、查看并获取公开作品。

## 本版边界

- 单个应用包上限 650 KB（UTF-8 JSON 字节数）。
- 公共目录每次最多读取最近 50 个应用的轻量资料；点击获取时才读取对应版本包。
- 每个版本包保存在 `lrStoreApps/{appId}/packages/v{version}`；应用资料保存在 `lrStoreApps/{appId}`。
- 上传即公开，没有人工审核。发布前请确认没有密码、API Key、聊天记录、私人资料或未获授权内容。
- 已安装应用在用户自己的 IndexedDB 内运行，应用数据不会与作者或其他安装者共享。
- 作者可发布新版本或下架。下架会阻止新下载，但不会删除其他用户已安装的本地副本。
- Firebase 匿名身份保存在当前浏览器。若游客身份尚未绑定邮箱，清除浏览器站点数据可能导致原发布者失去管理旧作品的身份。请在清除数据或更换设备前，先在账号中心绑定邮箱账号；绑定会保留当前 UID。若直接登录另一个已存在的账号，旧游客 UID 下的作品作者归属不会自动合并。
- Spark 免费额度有限，公开目录访问和应用下载会消耗 Firestore 读取及存储配额。请在 Firebase Console 监控使用量。

## 故障排查

- 显示匿名登录失败：确认 Authentication 中 Anonymous 与 Email/Password 均已启用；登录邮箱账号时还需确认正式网站域名已加入 Authorized domains。
- 显示 `permission-denied`：确认已发布本压缩包内完整 `firestore.rules`。
- 公共列表为空：可能是目前还没有用户发布作品；若页面显示连接错误，检查 Firebase 配置、网络和规则。
- 发布失败并提示包过大：压缩或移除图片/资源，确保应用包小于 650 KB。
