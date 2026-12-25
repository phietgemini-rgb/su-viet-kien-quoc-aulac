(function () {
  "use strict";
  var S = window.SVKQ = window.SVKQ || {};
  var models = { high: Object.create(null), lite: Object.create(null) };
  var pending = { high: null, lite: null }, errors = { high: [], lite: [] }, data = null, current = "high";
  var PRIORITY_KEYS = [
    "bld_palace", "bld_tower", "bld_house", "bld_farm", "bld_barracks",
    "bld_foundry", "bld_gate", "bld_trap", "char_hero_an_duong_vuong",
    "unit_aulac_spearman", "unit_aulac_crossbowman", "unit_aulac_axeman",
    "enemy_infantry", "enemy_archer", "enemy_shield", "enemy_ram", "enemy_boss", "env_warboat_coloa"
  ];
  var sharedDraco = null;

  function keyForTier(tier) { return tier === "low" ? "lite" : "high"; }
  function entries(kind) { return kind === "lite" ? (data.lite_models || {}) : (data.models || {}); }

  function getDracoLoader() {
    if (typeof THREE.DRACOLoader !== "function") return null;
    if (!sharedDraco) {
      sharedDraco = new THREE.DRACOLoader();
      sharedDraco.setDecoderPath("vendor/draco/");
      if (typeof sharedDraco.preload === "function") {
        try { sharedDraco.preload(); } catch (_) {}
      }
    }
    return sharedDraco;
  }

  function enhance(root, tier) {
    var cast = tier !== "lite";
    root.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = cast;
      o.receiveShadow = true;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        if (!m) continue;
        m.envMapIntensity = cast ? 1.25 : 0.92;
        if (m.map && m.map.encoding !== THREE.sRGBEncoding) m.map.encoding = THREE.sRGBEncoding;
        if (m.emissiveMap && m.emissiveMap.encoding !== THREE.sRGBEncoding) m.emissiveMap.encoding = THREE.sRGBEncoding;
      }
    });
  }

  function sortByPriority(keys) {
    return keys.slice().sort(function (a, b) {
      var ia = PRIORITY_KEYS.indexOf(a), ib = PRIORITY_KEYS.indexOf(b);
      if (ia === -1) ia = 999;
      if (ib === -1) ib = 999;
      return ia - ib;
    });
  }

  function loadOneWithRetry(loader, url, retriesLeft) {
    return new Promise(function (resolve) {
      loader.load(
        url,
        function (res) { resolve(res && res.scene ? res.scene : null); },
        undefined,
        function () {
          if (retriesLeft > 0) {
            setTimeout(function () {
              loadOneWithRetry(loader, url, retriesLeft - 1).then(resolve);
            }, 350);
          } else {
            resolve(null);
          }
        }
      );
    });
  }

  function ensure(tier, progress) {
    if (S.mapMode || (S.mobile && tier !== "low")) return Promise.resolve(false);
    var kind = keyForTier(tier);
    if (!data) return Promise.resolve(false);
    var paths = entries(kind), keys = Object.keys(paths);
    if (!keys.length || (kind === "lite" && keys.length !== Object.keys(entries("high")).length)) return Promise.resolve(false);
    if (keys.every(function (k) { return !!models[kind][k]; })) return Promise.resolve(true);
    if (pending[kind]) return pending[kind];
    errors[kind] = [];
    var loader = new THREE.GLTFLoader();
    var draco = getDracoLoader();
    if (draco) loader.setDRACOLoader(draco);
    var queue = sortByPriority(keys.filter(function (k) { return !models[kind][k]; }));
    var total = queue.length, count = 0;

    function next() {
      if (!queue.length || S.mapMode) return Promise.resolve();
      var k = queue.shift();
      return loadOneWithRetry(loader, paths[k], 1).then(function (sceneObj) {
        if (!S.mapMode && sceneObj) {
          enhance(sceneObj, kind);
          models[kind][k] = sceneObj;
        } else if (!S.mapMode) {
          errors[kind].push(k);
        }
        count++;
        if (progress && !S.mapMode) progress(count, total);
        return next();
      });
    }

    var concurrency = S.mobile ? Math.min(6, total) : Math.min(8, total);
    var jobs = [];
    for (var j = 0; j < concurrency; j++) jobs.push(next());

    pending[kind] = Promise.all(jobs).then(function () {
      pending[kind] = null;
      // Chỉ coi là thất bại hoàn toàn nếu không tải được mô hình nào; còn lại tự fallback riêng từng mô hình.
      var loadedCount = Object.keys(models[kind]).length;
      return errors[kind].length === 0 || (S.mobile && loadedCount >= Math.min(6, keys.length));
    });
    return pending[kind];
  }

  function init(tier, progress) {
    if (S.mobile) tier = "low";
    var wanted = tier === "high" || tier === "medium" || tier === "low" ? tier : "high";
    getDracoLoader();
    return fetch("assets/manifest.json").then(function (r) {
      if (!r.ok) throw new Error("Manifest HTTP " + r.status);
      return r.json();
    }).then(function (item) {
      data = item;
      return ensure(wanted, progress).then(function (ok) {
        if (ok) { current = wanted; return data; }
        if (S.mobile && Object.keys(models.lite).length > 0) {
          current = "low";
          return data;
        }
        if (S.mobile) throw new Error("Thiếu mô hình nhẹ");
        current = "high";
        return ensure("high").then(function () { return data; });
      });
    }).catch(function (e) {
      if (S.mobile) throw e;
      data = { models: {}, lite_models: {} }; current = "high"; return data;
    });
  }

  function turret(root) {
    if (root.getObjectByName("turret")) return;
    var match = null;
    root.traverse(function (o) { if (!match && /^turret(?:[._]?\d+)?$/i.test(o.name || "")) match = o; });
    if (match) match.name = "turret";
  }

  function newChild(desc, kind) {
    var pack = models[kind], direct = desc.level && pack[desc.key + "_l" + desc.level];
    var source = direct || pack[desc.key];
    if (!source) return null;
    if (desc.level && !direct) source = source.getObjectByName("Level_" + desc.level) || source;
    var o = source.clone(true); o.position.set(0, 0, 0);
    if (desc.type === "tower") turret(o);
    return o;
  }

  function updateVariant(root, tier) {
    var info = root.userData.svkqVariant, kind = keyForTier(tier);
    if (!info || info.kind === kind) return true;
    var child = newChild(info, kind);
    if (!child) return false;
    var old = root.children[0], from = old && old.getObjectByName("turret"), to = child.getObjectByName("turret");
    if (from && to) to.quaternion.copy(from.quaternion);
    if (old) root.remove(old);
    root.add(child);
    info.kind = kind;
    return true;
  }

  function wrap(desc, fallback) {
    var g = new THREE.Group();
    if (S.mapMode) return g;
    desc.kind = ""; g.userData.svkqVariant = desc;
    if (!updateVariant(g, current) && fallback) { g.add(fallback()); desc.kind = "fallback"; }
    return g;
  }

  S.AssetLoader = {
    init: init,
    ensureTier: ensure,
    updateVariant: updateVariant,
    getTier: function () { return current; },
    setTier: function (tier) { if (!["high", "medium", "low"].includes(tier)) return false; current = tier; return true; },
    getLoadReport: function () {
      var kind = keyForTier(current);
      return {
        active: kind,
        expected: Object.keys(data && data.models || {}),
        loaded: Object.keys(models[kind]).sort(),
        failures: errors[kind].slice(),
        cache: { high: Object.keys(models.high).length, lite: Object.keys(models.lite).length }
      };
    },
    createBuildingMesh: function (type, level) {
      return wrap({ key: "bld_" + type, type: type, level: level }, function () { return S.ProceduralAssets.buildBuilding(type, level); });
    },
    createHeroMesh: function () {
      return wrap({ key: "char_hero_an_duong_vuong" }, function () { return S.ProceduralAssets.buildHeroAnDuongVuong(); });
    },
    createUnitMesh: function (type, isEnemy) {
      return wrap({ key: (isEnemy ? "enemy_" : "unit_aulac_") + type }, function () { return S.ProceduralAssets.buildUnit(type, isEnemy); });
    },
    createEnvironmentMesh: function (key) {
      if (!models[keyForTier(current)][key]) return null;
      return wrap({ key: key });
    }
  };
})();
