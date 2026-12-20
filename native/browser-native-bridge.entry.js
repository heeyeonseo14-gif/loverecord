import { Capacitor } from '@capacitor/core';
import { InAppBrowser } from '@capacitor/inappbrowser';

const isNative = () => Capacitor.isNativePlatform();

window.LRNativeBrowser = {
  isNative,
  getPlatform: () => Capacitor.getPlatform(),
  async openInApp(url) {
    if (!isNative()) return false;
    await InAppBrowser.openInWebView({
      url,
      options: {
        showURL: true,
        showToolbar: true,
        showNavigationButtons: true,
        closeButtonText: '返回 LOVE RECORD',
        toolbarPosition: 'TOP',
        mediaPlaybackRequiresUserAction: false,
        android: { allowZoom: true, hardwareBack: true, pauseMedia: true, isIsolated: true },
        iOS: { allowOverScroll: true, enableViewportScale: true, allowInLineMediaPlayback: true, allowsBackForwardNavigationGestures: true, viewStyle: 'FULL_SCREEN' }
      }
    });
    return true;
  },
  async openExternal(url) {
    if (!isNative()) return false;
    await InAppBrowser.openInExternalBrowser({ url });
    return true;
  },
  async close() {
    if (!isNative()) return false;
    await InAppBrowser.close();
    return true;
  },
  addListener(eventName, callback) {
    if (!isNative()) return Promise.resolve({ remove: async () => {} });
    return InAppBrowser.addListener(eventName, callback);
  }
};
