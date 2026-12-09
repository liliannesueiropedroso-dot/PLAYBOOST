(function (global) {
  'use strict';

  const SDK_VERSION = '0.9.0-stub';
  let config = {
    gameId: 'unknown',
    platformUrl: '*',
    sdkVersion: SDK_VERSION,
    locale: 'es',
    consent: false,
  };

  function post(type, payload) {
    try {
      if (global.parent && global.parent !== global) {
        global.parent.postMessage(
          {
            source: 'nexus-portal-sdk',
            type: type,
            gameId: config.gameId,
            payload: payload || {},
            timestamp: Date.now(),
          },
          '*'
        );
      }
    } catch (_) {
      // Isolated sandbox guard
    }
  }

  global.__NEXUS_PORTAL__ = {
    get gameId() {
      return config.gameId;
    },
    get platformUrl() {
      return config.platformUrl;
    },
    sdkVersion: SDK_VERSION,
  };

  global.NexusPortal = {
    init: function (opts) {
      config = Object.assign({}, config, opts || {});
      post('portal:init', { locale: config.locale, sdkVersion: SDK_VERSION });
      return Promise.resolve({
        user: null,
        locale: config.locale,
        consent: config.consent,
        flags: { sdk: false, ads: false, payments: false },
      });
    },
    gameplayStart: function () {
      post('portal:gameplayStart', {});
    },
    gameplayStop: function () {
      post('portal:gameplayStop', {});
    },
    showAd: function (adType) {
      post('portal:adRequest', { adType: adType || 'interstitial', stub: true });
      return Promise.resolve({ rewarded: adType === 'rewarded', reason: 'sdk_stub_phase_0' });
    },
    save: function (key, value) {
      post('portal:save', { key: String(key), value: value });
      return Promise.resolve(true);
    },
    load: function (key) {
      post('portal:load', { key: String(key) });
      return Promise.resolve(null);
    },
    unlockAchievement: function (id) {
      post('portal:achievement', { id: String(id) });
    },
    getUser: function () {
      return null;
    },
    getLang: function () {
      return config.locale || 'es';
    },
    track: function (event, data) {
      post('portal:track', { event: String(event), data: data || {} });
    },
  };
})(window);
