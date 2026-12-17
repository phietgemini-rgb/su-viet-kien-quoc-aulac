(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var loadedModels = {};
  var manifestData = null;

  function enhanceGltfMaterials(root) {
    root.traverse(function (obj) {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach(function (m) {
        if (!m) return;
        m.envMapIntensity = 1.25;
        if (m.map) m.map.encoding = THREE.sRGBEncoding;
        if (m.emissiveMap) m.emissiveMap.encoding = THREE.sRGBEncoding;
        m.needsUpdate = true;
      });
    });
  }

  function init() {
    return fetch("assets/manifest.json")
      .then(function (r) {
        if (!r.ok) return null;
        return r.json();
      })
      .then(function (data) {
        manifestData = data || { models: {} };
        var entries = Object.keys(manifestData.models || {});
        if (!entries.length || typeof THREE.GLTFLoader !== "function") {
          return manifestData;
        }
        var loader = new THREE.GLTFLoader();
        if (typeof THREE.DRACOLoader === "function") {
          var draco = new THREE.DRACOLoader();
          draco.setDecoderPath("vendor/draco/");
          loader.setDRACOLoader(draco);
        }
        var tasks = entries.map(function (key) {
          var relUrl = manifestData.models[key];
          return new Promise(function (resolve) {
            loader.load(
              relUrl,
              function (gltf) {
                if (gltf && gltf.scene) {
                  enhanceGltfMaterials(gltf.scene);
                  loadedModels[key] = gltf.scene;
                }
                resolve();
              },
              undefined,
              function () {
                resolve();
              }
            );
          });
        });
        return Promise.all(tasks).then(function () {
          return manifestData;
        });
      })
      .catch(function () {
        manifestData = { models: {} };
        return manifestData;
      });
  }

  function createBuildingMesh(type, level) {
    var key = "bld_" + type + "_l" + level;
    var baseKey = "bld_" + type;
    if (loadedModels[key]) {
      var direct = loadedModels[key].clone(true);
      direct.position.set(0, 0, 0);
      return direct;
    }
    if (loadedModels[baseKey]) {
      var root = loadedModels[baseKey].clone(true);
      var nodeName = "Level_" + level;
      var matched = root.getObjectByName(nodeName);
      if (matched) {
        var clonedLevel = matched.clone(true);
        clonedLevel.position.set(0, 0, 0);
        var holder = new THREE.Group();
        holder.add(clonedLevel);
        return holder;
      }
      return root;
    }
    return window.SVKQ.ProceduralAssets.buildBuilding(type, level);
  }

  function createHeroMesh() {
    if (loadedModels["char_hero_an_duong_vuong"]) {
      var h = loadedModels["char_hero_an_duong_vuong"].clone(true);
      h.position.set(0, 0, 0);
      return h;
    }
    return window.SVKQ.ProceduralAssets.buildHeroAnDuongVuong();
  }

  function createUnitMesh(type, isEnemy) {
    var key = (isEnemy ? "enemy_" : "unit_aulac_") + type;
    if (loadedModels[key]) return loadedModels[key].clone(true);
    return window.SVKQ.ProceduralAssets.buildUnit(type, isEnemy);
  }

  window.SVKQ.AssetLoader = {
    init: init,
    createBuildingMesh: createBuildingMesh,
    createHeroMesh: createHeroMesh,
    createUnitMesh: createUnitMesh
  };
})();
