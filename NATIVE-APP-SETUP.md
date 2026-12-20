# LOVE RECORD 双系统原生壳（Capacitor 8）

这次加入的是可选的原生应用构建层；现有 PWA 继续保留。普通网页搜索直接使用搜索引擎 URL，不调用 AI API。

## 浏览器行为

- **Android / iOS 原生版本：** `@capacitor/inappbrowser` 的 `openInWebView` 在 LOVE RECORD 应用内部呈现原生 WebView，并提供网址显示、网页导航按钮和关闭返回 LR 的操作。
- **PWA 网页版：** 受浏览器跨域与 iframe 安全策略限制，外部网页交由手机/电脑系统浏览器打开，避免出现 Google 等站点的空白/损坏页面；书签、历史记录仍保存在 PWA 本地。
- **CHAR 陪逛 / 网页分享：** 继续使用 LOVE RECORD 当前 API 配置，只在用户主动发送互动时消耗模型 Token。原生网页视图不会自动把网页正文交给 CHAR，分享正文仍由用户粘贴。

## 平台要求

- Capacitor 8 官方支持 Android 7+、iOS 15+。
- `@capacitor/inappbrowser` v8 的 Android 项目要求 `minSdkVersion = 26`；项目脚本会在 Android 平台生成后自动尝试修改 `android/variables.gradle`。
- 生成 Android 包需要 Android Studio / Android SDK。生成 iOS 包需要 macOS、Xcode 和 CocoaPods；本项目的 ZIP 不包含已签名的 APK/IPA。

## 首次安装与生成平台

在项目根目录运行：

```bash
npm install
npm run cap:add:android
# 在 macOS 上另外运行：
npm run cap:add:ios
```

以后修改网页代码后运行：

```bash
npm run cap:sync
```

打开原生 IDE：

```bash
npm run cap:open:android
npm run cap:open:ios
```

首次发布前，请在 `capacitor.config.json` 中确认 `appId`（当前默认 `com.loverecord.app`）符合你的正式应用标识。

## 当前实现边界

- 原生 WebView 作为 LR 内部的网页浏览视图覆盖层打开；关闭后返回 LR 浏览器主页/标签状态。
- PWA 没有系统级 WebView 插件能力，因此对外部网址使用系统浏览器打开。
- 原生 InAppBrowser 的网站 Cookie/LocalStorage 与 LR 主应用隔离，这是插件的安全默认行为；部分需要跨应用共享登录状态的网站可能需要重新登录。
- 具体网站可能有地区、登录、DRM、支付或反自动化限制，不能承诺全部兼容。
