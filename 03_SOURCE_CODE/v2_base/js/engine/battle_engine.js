(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var CFG = window.SVKQ.Config;

  function BattleEngine(planner) {
    this.planner = planner;
    this.active = false;
    this.hero = null;
    this.allies = [];
    this.enemies = [];
    this.projectiles = [];
    this.fxRings = [];
    this.spawnQueue = [];
    this.battleTime = 0;
    this.keys = {};
    this.towerTimers = {};
    this.onWaveEnd = null;
  }

  BattleEngine.prototype.spawnHero = function () {
    var ug = window.SVKQ.World.getUnitsGroup();
    if (this.hero && this.hero.mesh) ug.remove(this.hero.mesh);
    var mesh = window.SVKQ.AssetLoader.createHeroMesh();
    mesh.position.set(0, 0, -10);
    ug.add(mesh);
    this.hero = {
      mesh: mesh,
      x: 0,
      z: -10,
      hp: 360,
      maxHp: 360,
      speed: 14.5,
      range: 24,
      damage: 30,
      fireRate: 0.72,
      fireCd: 0,
      skillQCd: 0,
      skillECd: 0,
      buffTimer: 0
    };
  };

  BattleEngine.prototype.clearBattleMeshes = function () {
    var ug = window.SVKQ.World.getUnitsGroup();
    var vg = window.SVKQ.World.getVfxGroup();
    this.allies.forEach(function (u) { if (u.mesh) ug.remove(u.mesh); });
    this.enemies.forEach(function (u) { if (u.mesh) ug.remove(u.mesh); });
    this.projectiles.forEach(function (p) { if (p.mesh) vg.remove(p.mesh); });
    this.fxRings.forEach(function (r) { if (r.mesh) vg.remove(r.mesh); });
    this.allies = [];
    this.enemies = [];
    this.projectiles = [];
    this.fxRings = [];
  };

  BattleEngine.prototype.startWave = function (waveDef, onWaveEnd) {
    this.clearBattleMeshes();
    this.onWaveEnd = onWaveEnd;
    this.active = true;
    this.battleTime = 0;
    this.towerTimers = {};

    if (!this.hero) this.spawnHero();
    this.hero.hp = this.hero.maxHp;
    this.hero.x = 0;
    this.hero.z = -12;
    this.hero.mesh.position.set(0, 0, -12);
    this.hero.mesh.visible = true;

    // Sinh quân Âu Lạc từ các Doanh trại
    var ug = window.SVKQ.World.getUnitsGroup();
    var self = this;
    Object.keys(this.planner.buildings).forEach(function (id) {
      var b = self.planner.buildings[id];
      if (b.type !== "barracks") return;
      var lv = CFG.BUILDINGS.barracks.levels[b.level - 1];
      var uDef = CFG.UNITS_AULAC[lv.spawnType];
      for (var i = 0; i < lv.spawnCount; i++) {
        var ang = (i / lv.spawnCount) * Math.PI * 2;
        var sx = b.x + Math.cos(ang) * 3.8;
        var sz = b.z + Math.sin(ang) * 3.8;
        var m = window.SVKQ.AssetLoader.createUnitMesh(uDef.id, false);
        m.position.set(sx, 0, sz);
        ug.add(m);
        self.allies.push({
          mesh: m,
          def: uDef,
          homeX: sx,
          homeZ: sz,
          x: sx,
          z: sz,
          hp: uDef.maxHp,
          maxHp: uDef.maxHp,
          cd: Math.random() * 0.4
        });
      }
    });

    // Chuẩn bị hàng đợi sinh quân địch theo từng mũi
    this.spawnQueue = [];
    waveDef.spawns.forEach(function (sp) {
      var tAcc = 0.5;
      sp.groups.forEach(function (g) {
        for (var i = 0; i < g.count; i++) {
          self.spawnQueue.push({ time: tAcc, lane: sp.lane, type: g.type });
          tAcc += g.interval;
        }
      });
    });
    this.spawnQueue.sort(function (a, b) { return a.time - b.time; });
  };

  BattleEngine.prototype.triggerSkillQ = function () {
    if (!this.active || !this.hero || this.hero.hp <= 0 || this.hero.skillQCd > 0) return false;
    this.hero.skillQCd = 9.0;
    window.SVKQ.Audio.playMagicCrossbow();
    // Bắn 12 mũi tên Nỏ Thần tỏa quạt hoặc nhắm cụm địch gần nhất
    var targets = this.enemies.slice().sort(function (a, b) {
      var da = Math.hypot(a.x - this.hero.x, a.z - this.hero.z);
      var db = Math.hypot(b.x - this.hero.x, b.z - this.hero.z);
      return da - db;
    }.bind(this));
    for (var i = 0; i < 12; i++) {
      var tgt = targets[i % Math.max(1, targets.length)];
      var tx = tgt ? tgt.x + (Math.random() - 0.5) * 4 : this.hero.x + Math.cos(i * 0.5) * 16;
      var tz = tgt ? tgt.z + (Math.random() - 0.5) * 4 : this.hero.z + Math.sin(i * 0.5) * 16;
      this.spawnProjectile(this.hero.x, 2.2, this.hero.z, tx, tz, 46, true);
    }
    return true;
  };

  BattleEngine.prototype.triggerSkillE = function () {
    if (!this.active || !this.hero || this.hero.hp <= 0 || this.hero.skillECd > 0) return false;
    this.hero.skillECd = 12.0;
    this.hero.buffTimer = 5.0;
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + 95);
    this.allies.forEach(function (a) {
      if (Math.hypot(a.x - this.hero.x, a.z - this.hero.z) < 28) {
        a.hp = Math.min(a.maxHp, a.hp + 55);
      }
    }.bind(this));
    window.SVKQ.Audio.playBronzeDrum();
    this.spawnRingVfx(this.hero.x, this.hero.z, "#f4d678", 22);
    return true;
  };

  BattleEngine.prototype.spawnRingVfx = function (x, z, colorHex, maxRadius) {
    var vg = window.SVKQ.World.getVfxGroup();
    var geo = new THREE.RingGeometry(0.8, 1.3, 24);
    var mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.25, z);
    vg.add(mesh);
    this.fxRings.push({ mesh: mesh, mat: mat, age: 0, dur: 0.65, maxR: maxRadius });
  };

  BattleEngine.prototype.spawnProjectile = function (sx, sy, sz, tx, tz, dmg, isMagic) {
    var vg = window.SVKQ.World.getVfxGroup();
    var geo = new THREE.BoxGeometry(isMagic ? 0.22 : 0.14, isMagic ? 0.22 : 0.14, isMagic ? 1.8 : 1.2);
    var mat = new THREE.MeshBasicMaterial({ color: isMagic ? "#ffe46b" : "#f5d780" });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(sx, sy, sz);
    mesh.lookAt(tx, 1.0, tz);
    vg.add(mesh);
    this.projectiles.push({
      mesh: mesh,
      x: sx,
      y: sy,
      z: sz,
      tx: tx,
      tz: tz,
      dmg: dmg,
      isMagic: !!isMagic,
      speed: isMagic ? 44 : 36,
      done: false
    });
  };

  BattleEngine.prototype.step = function (dt) {
    if (!this.active) return;
    this.battleTime += dt;

    // 1. Sinh địch theo hàng đợi
    var ug = window.SVKQ.World.getUnitsGroup();
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.battleTime) {
      var item = this.spawnQueue.shift();
      var path = CFG.LANE_PATHS[item.lane];
      var eDef = CFG.ENEMIES[item.type];
      var start = path[0];
      var ox = (Math.random() - 0.5) * 4.5;
      var oz = (Math.random() - 0.5) * 4.5;
      var m = window.SVKQ.AssetLoader.createUnitMesh(item.type, true);
      m.position.set(start.x + ox, 0, start.z + oz);
      ug.add(m);
      this.enemies.push({
        mesh: m,
        def: eDef,
        path: path,
        wpIndex: 1,
        x: start.x + ox,
        z: start.z + oz,
        hp: eDef.maxHp,
        maxHp: eDef.maxHp,
        cd: 0.3,
        slowTimer: 0,
        slowFactor: 1.0
      });
    }

    // 2. Điều khiển Tướng An Dương Vương theo phím WASD (cùng hướng camera)
    var h = this.hero;
    if (h && h.hp > 0) {
      if (h.skillQCd > 0) h.skillQCd = Math.max(0, h.skillQCd - dt);
      if (h.skillECd > 0) h.skillECd = Math.max(0, h.skillECd - dt);
      if (h.buffTimer > 0) h.buffTimer = Math.max(0, h.buffTimer - dt);
      h.fireCd = Math.max(0, h.fireCd - dt);

      var inX = (this.keys["KeyD"] || this.keys["ArrowRight"] ? 1 : 0) - (this.keys["KeyA"] || this.keys["ArrowLeft"] ? 1 : 0);
      var inZ = (this.keys["KeyS"] || this.keys["ArrowDown"] ? 1 : 0) - (this.keys["KeyW"] || this.keys["ArrowUp"] ? 1 : 0);
      if (inX !== 0 || inZ !== 0) {
        var yaw = window.SVKQ.World.getCamYaw();
        var fwdX = -Math.sin(yaw);
        var fwdZ = -Math.cos(yaw);
        var rightX = Math.cos(yaw);
        var rightZ = -Math.sin(yaw);
        var mvX = rightX * inX - fwdX * inZ;
        var mvZ = rightZ * inX - fwdZ * inZ;
        var len = Math.hypot(mvX, mvZ) || 1;
        h.x = Math.max(-96, Math.min(96, h.x + (mvX / len) * h.speed * dt));
        h.z = Math.max(-96, Math.min(96, h.z + (mvZ / len) * h.speed * dt));
        h.mesh.position.set(h.x, 0, h.z);
        h.mesh.rotation.y = Math.atan2(mvX, mvZ);
      }

      // Tự bắn Nỏ cá nhân vào kẻ địch gần nhất trong tầm
      if (h.fireCd <= 0 && this.enemies.length > 0) {
        var bestE = null, bestD = h.range;
        for (var ei = 0; ei < this.enemies.length; ei++) {
          var d = Math.hypot(this.enemies[ei].x - h.x, this.enemies[ei].z - h.z);
          if (d < bestD) { bestD = d; bestE = this.enemies[ei]; }
        }
        if (bestE) {
          h.fireCd = h.buffTimer > 0 ? h.fireRate * 0.65 : h.fireRate;
          this.spawnProjectile(h.x, 2.2, h.z, bestE.x, bestE.z, h.damage, false);
          window.SVKQ.Audio.playArrow();
        }
      }
    }

    // 3. Tháp Nỏ Liên Châu, Điện Chính & Bẫy Chông hoạt động
    var self = this;
    Object.keys(this.planner.buildings).forEach(function (id) {
      var b = self.planner.buildings[id];
      if (b.hp <= 0) return;
      var lv = CFG.BUILDINGS[b.type].levels[b.level - 1];
      if (b.type === "trap") {
        for (var i = 0; i < self.enemies.length; i++) {
          var en = self.enemies[i];
          if (Math.hypot(en.x - b.x, en.z - b.z) <= lv.radius) {
            en.slowFactor = lv.slowFactor;
            en.slowTimer = 0.35;
            en.hp -= lv.dps * dt;
          }
        }
        return;
      }
      if (b.type === "tower" || b.type === "palace") {
        self.towerTimers[id] = Math.max(0, (self.towerTimers[id] || 0) - dt);
        if (self.towerTimers[id] <= 0 && self.enemies.length > 0) {
          var inRange = self.enemies.filter(function (en) {
            return Math.hypot(en.x - b.x, en.z - b.z) <= lv.range;
          });
          if (inRange.length > 0) {
            inRange.sort(function (a, c) {
              return Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z);
            });
            self.towerTimers[id] = lv.fireRate;
            var shots = lv.multiShot || 1;
            var bMesh = window.SVKQ.World.getBuildingMesh(id);
            if (bMesh) {
              var turret = bMesh.getObjectByName("turret");
              if (turret) turret.lookAt(inRange[0].x, turret.position.y, inRange[0].z);
            }
            for (var s = 0; s < shots; s++) {
              var tgt = inRange[s % inRange.length];
              self.spawnProjectile(b.x, 6.2, b.z, tgt.x, tgt.z, lv.damage, shots >= 3);
            }
            window.SVKQ.Audio.playArrow();
          }
        }
      }
    });

    // 4. Quân Âu Lạc di chuyển & chiến đấu
    this.allies.forEach(function (a) {
      if (a.hp <= 0) return;
      a.cd = Math.max(0, a.cd - dt);
      var nearest = null, bestDist = 26;
      for (var i = 0; i < self.enemies.length; i++) {
        var d = Math.hypot(self.enemies[i].x - a.x, self.enemies[i].z - a.z);
        if (d < bestDist) { bestDist = d; nearest = self.enemies[i]; }
      }
      var speedMul = (h && h.buffTimer > 0) ? 1.35 : 1.0;
      if (nearest) {
        if (bestDist <= a.def.range) {
          if (a.cd <= 0) {
            a.cd = a.def.fireRate / speedMul;
            if (a.def.isRanged) {
              self.spawnProjectile(a.x, 1.5, a.z, nearest.x, nearest.z, a.def.damage, false);
            } else {
              nearest.hp -= a.def.damage;
            }
          }
        } else {
          var dx = nearest.x - a.x, dz = nearest.z - a.z;
          a.x += (dx / bestDist) * a.def.speed * speedMul * dt;
          a.z += (dz / bestDist) * a.def.speed * speedMul * dt;
          a.mesh.rotation.y = Math.atan2(dx, dz);
        }
      } else {
        var hd = Math.hypot(a.homeX - a.x, a.homeZ - a.z);
        if (hd > 1.2) {
          a.x += ((a.homeX - a.x) / hd) * a.def.speed * dt;
          a.z += ((a.homeZ - a.z) / hd) * a.def.speed * dt;
        }
      }
      a.mesh.position.set(a.x, 0, a.z);
    });

    // 5. Quân địch di chuyển & đánh công trình/tướng/quân
    var buildingList = Object.values(this.planner.buildings).filter(function (b) { return b.hp > 0 && b.type !== "trap"; });
    this.enemies.forEach(function (en) {
      if (en.hp <= 0) return;
      en.cd = Math.max(0, en.cd - dt);
      if (en.slowTimer > 0) en.slowTimer -= dt;
      else en.slowFactor = 1.0;

      // Tìm mục tiêu ưu tiên gần nhất: Quân Âu Lạc / Tướng hoặc Công trình trên đường
      var targetObj = null;
      var targetKind = "";
      var minD = en.def.range + 4.5;

      for (var ai = 0; ai < self.allies.length; ai++) {
        var al = self.allies[ai];
        if (al.hp <= 0) continue;
        var dA = Math.hypot(al.x - en.x, al.z - en.z);
        if (dA < minD) { minD = dA; targetObj = al; targetKind = "unit"; }
      }
      if (h && h.hp > 0) {
        var dH = Math.hypot(h.x - en.x, h.z - en.z);
        if (dH < minD) { minD = dH; targetObj = h; targetKind = "hero"; }
      }
      for (var bi = 0; bi < buildingList.length; bi++) {
        var bl = buildingList[bi];
        var dB = Math.hypot(bl.x - en.x, bl.z - en.z) - (bl.type === "gate" ? 4.2 : 3.2);
        if (dB < minD) { minD = dB; targetObj = bl; targetKind = "building"; }
      }

      if (targetObj && minD <= en.def.range) {
        if (en.cd <= 0) {
          en.cd = en.def.fireRate;
          var dmg = en.def.damage * (targetKind === "building" && en.def.siegeBonus ? en.def.siegeBonus : 1);
          if (targetKind === "building" && targetObj.type === "gate") {
            var gLv = CFG.BUILDINGS.gate.levels[targetObj.level - 1];
            dmg = Math.max(3, dmg - (gLv.armor || 0));
          }
          targetObj.hp -= dmg;
          if (targetKind === "building" && targetObj.hp <= 0) {
            window.SVKQ.World.setBuildingMesh(targetObj.slotId, null, 1);
          }
        }
      } else {
        // Tiến theo waypoint tới tâm Cổ Loa
        var wp = en.path[Math.min(en.wpIndex, en.path.length - 1)];
        var dx = wp.x - en.x, dz = wp.z - en.z;
        var distWp = Math.hypot(dx, dz);
        if (distWp < 2.2 && en.wpIndex < en.path.length - 1) {
          en.wpIndex++;
          wp = en.path[en.wpIndex];
          dx = wp.x - en.x; dz = wp.z - en.z;
          distWp = Math.hypot(dx, dz) || 1;
        }
        if (distWp > 0.5) {
          var spd = en.def.speed * en.slowFactor;
          en.x += (dx / distWp) * spd * dt;
          en.z += (dz / distWp) * spd * dt;
          en.mesh.position.set(en.x, 0, en.z);
          en.mesh.rotation.y = Math.atan2(dx, dz);
        }
      }
    });

    // 6. Cập nhật đạn tên & hiệu ứng vòng sóng
    for (var pi = this.projectiles.length - 1; pi >= 0; pi--) {
      var p = this.projectiles[pi];
      var pdx = p.tx - p.x, pdz = p.tz - p.z;
      var pd = Math.hypot(pdx, pdz);
      if (pd < 1.6) {
        // Gây sát thương AoE nhỏ quanh điểm chạm
        var hitRad = p.isMagic ? 5.2 : 3.2;
        for (var ei2 = 0; ei2 < this.enemies.length; ei2++) {
          var en2 = this.enemies[ei2];
          if (Math.hypot(en2.x - p.tx, en2.z - p.tz) <= hitRad) {
            en2.hp -= p.dmg;
            if (!p.isMagic) break;
          }
        }
        window.SVKQ.World.getVfxGroup().remove(p.mesh);
        this.projectiles.splice(pi, 1);
      } else {
        p.x += (pdx / pd) * p.speed * dt;
        p.z += (pdz / pd) * p.speed * dt;
        p.y = Math.max(0.8, p.y - dt * 2.4);
        p.mesh.position.set(p.x, p.y, p.z);
      }
    }

    for (var ri = this.fxRings.length - 1; ri >= 0; ri--) {
      var r = this.fxRings[ri];
      r.age += dt;
      var tRatio = r.age / r.dur;
      if (tRatio >= 1) {
        window.SVKQ.World.getVfxGroup().remove(r.mesh);
        this.fxRings.splice(ri, 1);
      } else {
        r.mesh.scale.setScalar(1 + tRatio * r.maxR);
        r.mat.opacity = 1 - tRatio;
      }
    }

    // Dọn xác quân đã chết
    for (var ai2 = this.allies.length - 1; ai2 >= 0; ai2--) {
      if (this.allies[ai2].hp <= 0) {
        ug.remove(this.allies[ai2].mesh);
        this.allies.splice(ai2, 1);
      }
    }
    for (var ei3 = this.enemies.length - 1; ei3 >= 0; ei3--) {
      if (this.enemies[ei3].hp <= 0) {
        ug.remove(this.enemies[ei3].mesh);
        this.enemies.splice(ei3, 1);
      }
    }

    // Kiểm tra điều kiện Thắng / Thua Đợt
    var palace = this.planner.buildings["S00"];
    if (!palace || palace.hp <= 0) {
      this.active = false;
      if (this.onWaveEnd) this.onWaveEnd(false);
      return;
    }
    if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.active = false;
      if (this.onWaveEnd) this.onWaveEnd(true);
    }
  };

  window.SVKQ.BattleEngine = BattleEngine;
})();
