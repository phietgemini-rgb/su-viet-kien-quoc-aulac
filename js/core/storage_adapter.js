(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var PREFIX = "svkq_aulac_v1_";
  var SLOT_COUNT = 3;

  function hasElectronStorage() {
    return typeof window.electronAPI === "object" && window.electronAPI && typeof window.electronAPI.saveSlot === "function";
  }

  function saveSlot(slotIndex, payload) {
    var key = PREFIX + "slot_" + slotIndex;
    var data = {
      slot: slotIndex,
      savedAt: new Date().toISOString(),
      payload: payload
    };
    if (slotIndex && hasElectronStorage()) {
      window.electronAPI.saveSlot(slotIndex, data);
    }
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadSlot(slotIndex) {
    var key = PREFIX + "slot_" + slotIndex;
    try {
      if (slotIndex && hasElectronStorage() && typeof window.electronAPI.loadSlot === "function") {
        var ext = window.electronAPI.loadSlot(slotIndex);
        if (ext) return ext;
      }
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function listSlots() {
    var out = [];
    for (var i = 1; i <= SLOT_COUNT; i++) {
      out.push({ slot: i, record: loadSlot(i) });
    }
    return out;
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(PREFIX + "settings", JSON.stringify(settings));
    } catch (e) {}
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(PREFIX + "settings");
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { shadows: true, volume: 0.7, followHero: true };
  }

  window.SVKQ.Storage = {
    saveSlot: saveSlot,
    loadSlot: loadSlot,
    listSlots: listSlots,
    clearAuto: function(){try{localStorage.removeItem(PREFIX+"slot_0");}catch(e){}},
    saveSettings: saveSettings,
    loadSettings: loadSettings
  };
})();
