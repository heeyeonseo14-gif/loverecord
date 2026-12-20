/* PWA fallback. The Capacitor build replaces www/browser-native-bridge.js with the native plugin bridge. */
(function(){
  if (window.LRNativeBrowser) return;
  window.LRNativeBrowser = {
    isNative: function(){ return false; },
    getPlatform: function(){ return 'web'; },
    openInApp: async function(){ return false; },
    openExternal: async function(url){ var w=window.open(url,'_blank'); if(w){ try{w.opener=null;}catch(_){} return true; } return false; },
    addListener: async function(){ return { remove: async function(){} }; },
    close: async function(){ return false; }
  };
})();
