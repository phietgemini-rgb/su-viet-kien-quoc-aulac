(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var CFG = window.SVKQ.Config;

  function CityPlanner() {
    this.resources = {
      rice: CFG.INITIAL_RESOURCES.rice,
      bronze: CFG.INITIAL_RESOURCES.bronze,
      wood: CFG.INITIAL_RESOURCES.wood
    };
    this.buildings = {}; // slotId -> { slotId, type, level, hp, maxHp }
    this.selectedSlotId = null;
    this.reset();
  }

  CityPlanner.prototype.reset = function () {
    this.resources = {
      rice: CFG.INITIAL_RESOURCES.rice,
      bronze: CFG.INITIAL_RESOURCES.bronze,
      wood: CFG.INITIAL_RESOURCES.wood
    };
    this.buildings = {};
    this.selectedSlotId = null;

    var self = this;
    CFG.BUILD_SLOTS.forEach(function (s) {
      window.SVKQ.World.setBuildingMesh(s.id, null, 1);
      if (s.defaultBuilding) {
        var bDef = CFG.BUILDINGS[s.defaultBuilding];
        var lv1 = bDef.levels[0];
        self.buildings[s.id] = {
          slotId: s.id,
          type: s.defaultBuilding,
          level: 1,
          hp: lv1.maxHp,
          maxHp: lv1.maxHp,
          x: s.x,
          z: s.z
        };
        window.SVKQ.World.setBuildingMesh(s.id, s.defaultBuilding, 1);
      }
    });
  };

  CityPlanner.prototype.getPopulationStats = function () {
    var popMax = 0;
    var popUsed = 0;
    var self = this;
    Object.keys(this.buildings).forEach(function (id) {
      var b = self.buildings[id];
      var lv = CFG.BUILDINGS[b.type].levels[b.level - 1];
      if (lv.popBonus) popMax += lv.popBonus;
      if (lv.popUse) popUsed += lv.popUse;
    });
    return { used: popUsed, max: popMax };
  };

  CityPlanner.prototype.canAfford = function (cost) {
    return (
      this.resources.rice >= (cost.rice || 0) &&
      this.resources.bronze >= (cost.bronze || 0) &&
      this.resources.wood >= (cost.wood || 0)
    );
  };

  CityPlanner.prototype.spend = function (cost) {
    this.resources.rice -= (cost.rice || 0);
    this.resources.bronze -= (cost.bronze || 0);
    this.resources.wood -= (cost.wood || 0);
  };

  CityPlanner.prototype.buildOnSlot = function (slotId, buildingType) {
    var slot = CFG.BUILD_SLOTS.find(function (s) { return s.id === slotId; });
    if (!slot || this.buildings[slotId]) return { ok: false, msg: "Ô đất không hợp lệ hoặc đã có công trình" };
    if (slot.allowed && slot.allowed.indexOf(buildingType) === -1) {
      return { ok: false, msg: "Vị trí này không phù hợp loại công trình này" };
    }
    var bDef = CFG.BUILDINGS[buildingType];
    var lv1 = bDef.levels[0];
    if (!this.canAfford(lv1.cost)) return { ok: false, msg: "Chưa đủ Lúa / Đồng / Gỗ" };
    if (lv1.popUse) {
      var pop = this.getPopulationStats();
      if (pop.used + lv1.popUse > pop.max) {
        return { ok: false, msg: "Thiếu Dân số! Hãy dựng thêm Nhà Sàn Âu Lạc." };
      }
    }
    this.spend(lv1.cost);
    this.buildings[slotId] = {
      slotId: slotId,
      type: buildingType,
      level: 1,
      hp: lv1.maxHp,
      maxHp: lv1.maxHp,
      x: slot.x,
      z: slot.z
    };
    window.SVKQ.World.setBuildingMesh(slotId, buildingType, 1);
    window.SVKQ.Audio.playBuild();
    return { ok: true, msg: "Đã dựng " + bDef.name + " (Cấp 1)" };
  };

  CityPlanner.prototype.upgradeSlot = function (slotId) {
    var b = this.buildings[slotId];
    if (!b) return { ok: false, msg: "Chưa có công trình" };
    var bDef = CFG.BUILDINGS[b.type];
    if (b.level >= bDef.levels.length) return { ok: false, msg: "Đã đạt cấp tối đa" };
    var palace = this.buildings["S00"];
    if (b.type !== "palace" && palace && b.level + 1 > palace.level) {
      return { ok: false, msg: "Cần nâng Điện An Dương Vương lên Cấp " + (b.level + 1) + " trước!" };
    }
    var nextLv = bDef.levels[b.level];
    var prevLv = bDef.levels[b.level - 1];
    if (!this.canAfford(nextLv.cost)) return { ok: false, msg: "Chưa đủ tài nguyên nâng cấp" };
    var extraPop = (nextLv.popUse || 0) - (prevLv.popUse || 0);
    if (extraPop > 0) {
      var pop = this.getPopulationStats();
      if (pop.used + extraPop > pop.max) return { ok: false, msg: "Thiếu Dân số! Hãy dựng thêm Nhà Sàn." };
    }
    this.spend(nextLv.cost);
    b.level += 1;
    b.maxHp = nextLv.maxHp;
    b.hp = nextLv.maxHp;
    window.SVKQ.World.setBuildingMesh(slotId, b.type, b.level);
    window.SVKQ.Audio.playUpgrade();
    return { ok: true, msg: "Đã nâng " + bDef.name + " lên Cấp " + b.level };
  };

  CityPlanner.prototype.demolishSlot = function (slotId) {
    var b = this.buildings[slotId];
    if (!b || b.type === "palace") return { ok: false, msg: "Không thể phá Điện An Dương Vương" };
    var def=CFG.BUILDINGS[b.type], pop=this.getPopulationStats();
    if ((def.levels[b.level-1].popBonus || 0)>pop.max-pop.used) return {ok:false,msg:"Cần giữ nhà sàn để đủ chỗ cho quân."};
    var lv={cost:{rice:0,bronze:0,wood:0}};
    def.levels.slice(0,b.level).forEach(t=>Object.keys(lv.cost).forEach(k=>lv.cost[k]+=t.cost[k]||0));
    this.resources.rice += Math.floor((lv.cost.rice || 0) * 0.5);
    this.resources.bronze += Math.floor((lv.cost.bronze || 0) * 0.5);
    this.resources.wood += Math.floor((lv.cost.wood || 0) * 0.5);
    delete this.buildings[slotId];
    window.SVKQ.World.setBuildingMesh(slotId, null, 1);
    return { ok: true, msg: "Đã tháo dỡ & hoàn 50% vật tư" };
  };

  CityPlanner.prototype.collectDailyIncomeAndRepair = function (waveReward) {
    var gainRice = waveReward ? waveReward.rice : 0;
    var gainBronze = waveReward ? waveReward.bronze : 0;
    var gainWood = waveReward ? waveReward.wood : 0;
    var self = this;
    Object.keys(this.buildings).forEach(function (id) {
      var b = self.buildings[id];
      var lv = CFG.BUILDINGS[b.type].levels[b.level - 1];
      gainRice += lv.incomeRice || 0;
      gainBronze += lv.incomeBronze || 0;
      gainWood += lv.incomeWood || 0;
      b.hp = b.maxHp; // Tự sửa chữa vào bình minh
    });
    this.resources.rice += gainRice;
    this.resources.bronze += gainBronze;
    this.resources.wood += gainWood;
    return { rice: gainRice, bronze: gainBronze, wood: gainWood };
  };

  CityPlanner.prototype.setTowerMode = function (slotId, mode) {
    var b = this.buildings[slotId];
    if (!b || b.type !== "tower") return { ok: false, msg: "Chỉ áp dụng cho Tháp Nỏ Liên Châu" };
    var allowed = ["nearest", "strongest", "siege", "closest_palace"];
    if (allowed.indexOf(mode) === -1) return { ok: false, msg: "Chế độ không hợp lệ" };
    b.targetMode = mode;
    if (window.SVKQ.Audio && window.SVKQ.Audio.playUiClick) window.SVKQ.Audio.playUiClick();
    var labels = { nearest: "Gần nhất", strongest: "Máu cao", siege: "Xe công thành", closest_palace: "Gần Điện" };
    return { ok: true, msg: "Tháp ưu tiên: " + labels[mode] };
  };

  CityPlanner.prototype.exportState = function () {
    return {
      resources: Object.assign({}, this.resources),
      buildings: JSON.parse(JSON.stringify(this.buildings))
    };
  };

  CityPlanner.prototype.importState = function (data) {
    this.resources = Object.assign({}, data.resources);
    this.buildings = {};
    var self = this;
    CFG.BUILD_SLOTS.forEach(function (s) { window.SVKQ.World.setBuildingMesh(s.id, null, 1); });
    Object.keys(data.buildings || {}).forEach(function (id) {
      var b = data.buildings[id];
      self.buildings[id] = Object.assign({}, b);
      window.SVKQ.World.setBuildingMesh(id, b.type, b.level);
    });
  };

  window.SVKQ.CityPlanner = CityPlanner;
})();
