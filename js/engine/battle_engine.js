(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var CFG = window.SVKQ.Config;
  var TAU = Math.PI * 2;
  var glyphTex, smokeTex;
  function reduced() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function bronzeTexture() {
    if (glyphTex) return glyphTex;
    var c=document.createElement("canvas"); c.width=c.height=256;
    var x=c.getContext("2d"); x.translate(128,128);
    x.strokeStyle="#ffd279"; x.fillStyle="#ffd279"; x.lineWidth=2;
    [32,43,68,88,109,115].forEach(function(r){x.beginPath();x.arc(0,0,r,0,TAU);x.stroke();});
    for(var i=0;i<12;i++){
      x.save();x.rotate(i*TAU/12);
      x.beginPath();x.moveTo(-6,10);x.lineTo(0,39);x.lineTo(6,10);x.closePath();x.fill();
      x.beginPath();x.moveTo(-15,70);x.quadraticCurveTo(-3,62,5,79);x.lineTo(17,78);x.lineTo(9,83);x.lineTo(1,80);x.lineTo(-1,88);x.stroke();x.restore();
    }
    for(var j=0;j<72;j++){var q=j*TAU/72;x.fillRect(99*Math.cos(q)-1,99*Math.sin(q)-1,2,2);}
    glyphTex=new THREE.CanvasTexture(c); glyphTex.encoding=THREE.sRGBEncoding; return glyphTex;
  }
  function puffTexture() {
    if(smokeTex)return smokeTex;
    var c=document.createElement("canvas"); c.width=c.height=64;var x=c.getContext("2d"),g=x.createRadialGradient(31,31,5,32,32,31);
    g.addColorStop(0,"rgba(255,255,255,.93)");g.addColorStop(.43,"rgba(255,255,255,.58)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,64,64);
    return smokeTex=new THREE.CanvasTexture(c);
  }
  function release(o) {
    if(o.parent)o.parent.remove(o);
    o.traverse(function(c){if(c.geometry&&!c.isSprite)c.geometry.dispose(); if(c.material)c.material.dispose();});
  }
  function animateActor(u, dt, t) {
    var m=u.mesh, moved=(u.lastX!==undefined && Math.hypot(u.x-u.lastX,u.z-u.lastZ)>.012), swing=u.act||0;
    u.lastX=u.x; u.lastZ=u.z;u.act=Math.max(0,swing-dt);u.hit=Math.max(0,(u.hit||0)-dt);
    var phase=t*13+u.x*.29+u.z*.23;
    m.position.y=moved?.065*Math.abs(Math.sin(phase)):0;
    m.rotation.x=(moved ? .055 : 0) - .16*Math.sin(Math.min(1,swing/.23)*Math.PI);
    m.rotation.z=moved?.06*Math.sin(phase):0;
    if(u.hit>0)m.rotation.x+=.16*(u.hit/.12);
    var torso=m.getObjectByName("BodyMotion");
    if(torso){torso.rotation.z=moved?.08*Math.sin(phase):0;}
  }
  function finishFx(fx) { if(fx.mesh)release(fx.mesh); }


  // Các cấp chiến thuật được gắn với hồ sơ chiến dịch.
  function rank(planner, kind) {
    return Math.min(4, Math.max(0, Math.floor(Number((planner.perks || {})[kind]) || 0)));
  }
  function BattleEngine(planner) {
    this.planner = planner;
    this.active = false;
    this.hero = null;
    this.field = null;
    this.allies = [];
    this.enemies = [];
    this.projectiles = [];
    this.fxRings = [];
    this.decorFx = [];
    this.floatTexts = [];
    this.palaceHitFlash = 0;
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
      skillRCd: 0,
      reviveIn: 0,
      buffTimer: 0
    };
  };

  BattleEngine.prototype.clearBattleMeshes = function () {
    var ug = window.SVKQ.World.getUnitsGroup();
    this.active = false;
    this.spawnQueue = [];
    this.field = null;
    this.allies.forEach(function (u) { if (u.mesh) ug.remove(u.mesh); });
    this.enemies.forEach(function (u) { if (u.mesh) ug.remove(u.mesh); });
    this.projectiles.forEach(finishFx);
    this.fxRings.forEach(finishFx);
    this.decorFx.forEach(finishFx);
    this.decorFx = [];
    this.allies = [];
    this.enemies = [];
    this.projectiles = [];
    this.fxRings = [];
    this.floatTexts = [];
    this.palaceHitFlash = 0;
  };

  BattleEngine.prototype.startWave = function (waveDef, onWaveEnd) {
    this.clearBattleMeshes();
    this.onWaveEnd = onWaveEnd;
    this.active = true;
    this.battleTime = 0;
    this.towerTimers = {};

    if (!this.hero) this.spawnHero();
    this.power = 1 + .15 * rank(this.planner,"power");
    this.guard = 1 - .12 * rank(this.planner,"guard");
    this.hero.skillQCd = this.hero.skillECd = this.hero.skillRCd = 0;
    this.hero.buffTimer = this.hero.fireCd = this.hero.reviveIn = 0;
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
    const targets=this.enemies.filter(e=>Math.hypot(e.x-this.hero.x,e.z-this.hero.z)<=(this.planner.skillRange||Infinity));
    if(!targets.length){
      if(SVKQ.HUD) SVKQ.HUD.showToast(this.enemies.length?"Tiến gần địch trong phạm vi 55 m.":"Chờ địch xuất hiện để bắn Nỏ thần.");
      return false;
    }
    this.hero.skillQCd = this.cooldown("Q");
    window.SVKQ.Audio.playMagicCrossbow();
    this.addSigil(this.hero.x,this.hero.z,7.2,"#ffd25b",.92);
    this.spawnRingVfx(this.hero.x,this.hero.z,"#ffe28a",10);
    this.spawnRingVfx(this.hero.x,this.hero.z,"#58ffe0",6.5);
    this.spawnMuzzleFlash(this.hero.x, 2.35, this.hero.z, "#ffe896", 2.2);
    if (!reduced() && SVKQ.World.kickCamera) SVKQ.World.kickCamera(.18,.32);
    this.hero.act=.23;
    // Bắn 12 mũi tên Nỏ Thần tỏa quạt hoặc nhắm cụm địch gần nhất
    targets.sort(function (a, b) {
      var da = Math.hypot(a.x - this.hero.x, a.z - this.hero.z);
      var db = Math.hypot(b.x - this.hero.x, b.z - this.hero.z);
      return da - db;
    }.bind(this));
    for (var i = 0; i < 12; i++) {
      var tgt = targets[i % targets.length];
      var tx = tgt ? tgt.x + (Math.random() - 0.5) * 4 : this.hero.x + Math.cos(i * 0.5) * 16;
      var tz = tgt ? tgt.z + (Math.random() - 0.5) * 4 : this.hero.z + Math.sin(i * 0.5) * 16;
      this.spawnProjectile(this.hero.x, 2.2, this.hero.z, tx, tz, 46 * this.power, true, tgt);
    }
    return true;
  };

  BattleEngine.prototype.triggerSkillE = function () {
    if (!this.active || !this.hero || this.hero.hp <= 0 || this.hero.skillECd > 0) return false;
    this.hero.skillECd = this.cooldown("E");
    this.hero.buffTimer = 5.0;
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + 95);
    this.allies.forEach(function (a) {
      if (Math.hypot(a.x - this.hero.x, a.z - this.hero.z) < 28) {
        a.hp = Math.min(a.maxHp, a.hp + 55);
        this.softBurst(a.x,a.z,"#82d8a2",1.3,3);
      }
    }.bind(this));
    window.SVKQ.Audio.playBronzeDrum();
    this.spawnRingVfx(this.hero.x, this.hero.z, "#f4d678", 22);
    this.spawnRingVfx(this.hero.x, this.hero.z, "#82d8a2", 16);
    this.addSigil(this.hero.x,this.hero.z,11.6,"#8fe2b7",1.15);
    this.softBurst(this.hero.x,this.hero.z,"#9bd8a3",2.4,9);
    return true;
  };

  BattleEngine.prototype.cooldown = function(key) {
    return ({Q:9, E:12, R:24})[key] * (1 - .10 * rank(this.planner,"haste"));
  };

  // Vành trận giữ nguyên vị trí đặt, kể cả khi tướng rời đi.
  BattleEngine.prototype.triggerSkillR = function() {
    var h=this.hero;
    if (!this.active || !h || h.hp<=0 || h.skillRCd>0) return false;
    h.skillRCd = this.cooldown("R");
    h.act = .23;
    this.field = {x:h.x, z:h.z, radius:18, left:6};
    var radius=this.field.radius, group=new THREE.Group();
    var etch = new THREE.MeshBasicMaterial({map:bronzeTexture(), color:0x48fff0,
      transparent:true, opacity:.48, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending});
    var center=new THREE.Mesh(new THREE.PlaneGeometry(radius*2.18,radius*2.18),etch);
    center.rotation.x=-Math.PI/2; group.add(center);
    var edge = new THREE.MeshBasicMaterial({color:0x45ffd6,transparent:true,
      opacity:.8,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
    var border=new THREE.Mesh(new THREE.RingGeometry(radius-.32,radius,80),edge);
    border.rotation.x=-Math.PI/2;group.add(border);
    var veil=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,1.65,80,1,true),edge.clone());
    veil.position.y=.82;group.add(veil);
    group.position.set(h.x,.3,h.z);
    this.queueDecor(group,6,function(k) {
      if (!reduced()) center.rotation.z=k*1.45;
      var fade=Math.min(1,(1-k)*7);
      edge.opacity=fade*.86; etch.opacity=fade*(.34+.10*Math.cos(6*k*TAU));
      veil.material.opacity=fade*.15;
    },true);
    this.spawnRingVfx(h.x,h.z,"#75fff0",14);
    SVKQ.Audio.playBronzeDrum();
    return true;
  };

  // Tia va chạm theo hướng đánh, dùng chung một lượt vẽ cho cả chùm tia.
  BattleEngine.prototype.sparks = function(x,z,color,scale) {
    if(reduced() || this.decorFx.length>100) return;
    var coords=[];
    for(var i=0;i<8;i++){
      var a=TAU*i/8+z, dx=Math.cos(a), dz=Math.sin(a), dy=.25+(i%3)*.48;
      coords.push(.34*dx,.34*dy,.34*dz,dx,dy,dz);
    }
    var geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(coords,3));
    var mesh=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({
      color:color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    mesh.position.set(x,1,z);
    this.queueDecor(mesh,.31,function(k) {
      mesh.scale.setScalar(scale*(.25+k));mesh.material.opacity=1-k*k;
      mesh.position.y=1+Math.sin(k*Math.PI)*.38-.6*k;
    });
  };

  // Cú giáng cờ của chủ tướng: khóa vị trí trước khi đánh để người chơi né.
  BattleEngine.prototype.warnStrike = function(en, target) {
    var mark=en.mark={x:target.x,z:target.z,radius:8,left:1.4};
    en.heavyCd=8; en.cd=2;
    var red=new THREE.MeshBasicMaterial({color:0xff492a,transparent:true,
      side:THREE.DoubleSide,depthWrite:false,opacity:.9});
    var ring=new THREE.Mesh(new THREE.RingGeometry(7.6,8,48),red);
    ring.rotation.x=-Math.PI/2;ring.position.set(mark.x,.35,mark.z);
    var disc=new THREE.Mesh(new THREE.CircleGeometry(8,48),red.clone());
    ring.add(disc);
    this.queueDecor(ring,1.4,function(k) {
      ring.visible=en.hp>0;
      disc.scale.setScalar(k);disc.material.opacity=.16+.32*k;
    },true);
  };

  BattleEngine.prototype.queueDecor = function(mesh,dur,fn,pinned) {
    if(this.decorFx.length>=130) {
      var pos=this.decorFx.findIndex(function(f){return !f.pinned;});
      if(pos>=0) finishFx(this.decorFx.splice(pos,1)[0]);
    }
    SVKQ.World.getVfxGroup().add(mesh);
    this.decorFx.push({mesh:mesh,age:0,dur:dur,fn:fn,pinned:!!pinned});
  };
  BattleEngine.prototype.addSigil = function(x,z,d,color,dur) {
    var mat=new THREE.MeshBasicMaterial({map:bronzeTexture(),color:color,side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2});
    var mesh=new THREE.Mesh(new THREE.PlaneGeometry(d,d),mat);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.19,z);
    this.queueDecor(mesh,dur,function(k){ var v=.7+.36*Math.sin(k*Math.PI*.8);mesh.scale.set(v,v,1);if(!reduced())mesh.rotation.z=k*.63;mat.opacity=Math.min(1,k*10)*(1-k)*1.2;});
  };
  BattleEngine.prototype.softBurst = function(x,z,color,r,count) {
    for(var i=0;i<count;i++){
      var angle=i/Math.max(1,count)*TAU, d=r*(.2+(i%4)*.2);
      var mat=new THREE.SpriteMaterial({map:puffTexture(),color:color,transparent:true,depthWrite:false,opacity:0.55});
      var sp=new THREE.Sprite(mat); var sx=x+Math.cos(angle)*d, sz=z+Math.sin(angle)*d;
      sp.position.set(sx,.28,sz);
      (function(self,sp,mat,sx,sz,angle){
        self.queueDecor(sp,.45+(count>1?.22:1.35),function(k){
          sp.position.set(sx+Math.cos(angle)*k*1.3,.28+k*(count>1?1.9:5.2),sz+Math.sin(angle)*k*1.3);
          sp.scale.setScalar(.22+k*(count>1?1.5:2.4));mat.opacity=.48*(1-k)*(1-k*.35);
        });
      })(this,sp,mat,sx,sz,angle);
    }
  };
  BattleEngine.prototype.updateDecor = function(dt) {
    for(var i=this.decorFx.length-1;i>=0;i--){
      var f=this.decorFx[i];f.age+=dt;
      if(f.age>=f.dur){finishFx(f);this.decorFx.splice(i,1);}else f.fn(f.age/f.dur);
    }
  };
  BattleEngine.prototype.spawnFloatText = function (x, z, text, color, big) {
    if (!this.floatTexts) this.floatTexts = [];
    if (this.floatTexts.length >= 28) this.floatTexts.shift();
    this.floatTexts.push({
      x: x + (Math.random() - 0.5) * 1.6,
      y: big ? 4.4 : 3.4,
      z: z + (Math.random() - 0.5) * 1.2,
      text: String(text),
      color: color || "#ffe59c",
      big: !!big,
      age: 0,
      dur: big ? 0.95 : 0.72
    });
  };

  BattleEngine.prototype.spawnMuzzleFlash = function (x, y, z, colorHex, scale) {
    if (reduced() || this.decorFx.length > 110) return;
    var mat = new THREE.SpriteMaterial({
      map: puffTexture(),
      color: colorHex || "#ffe38d",
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.92
    });
    var sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.setScalar(scale || 1.6);
    this.queueDecor(sp, 0.16, function (k) {
      sp.scale.setScalar((scale || 1.6) * (0.7 + k * 1.35));
      mat.opacity = 0.92 * (1 - k);
    });
  };

  BattleEngine.prototype.spawnRingVfx = function (x, z, colorHex, maxRadius) {
    var vg = window.SVKQ.World.getVfxGroup();
    var geo = new THREE.RingGeometry(0.8, 1.3, 24);
    var mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.25, z);
    vg.add(mesh);
    this.fxRings.push({ mesh: mesh, mat: mat, age: 0, dur: 0.65, maxR: maxRadius });
  };

  BattleEngine.prototype.spawnProjectile = function (sx, sy, sz, tx, tz, dmg, isMagic, target) {
    var vg = window.SVKQ.World.getVfxGroup();
    var mesh=new THREE.Group();
    var mat=new THREE.MeshBasicMaterial({color:isMagic?"#fff2b2":"#ffc285"});
    var glow=new THREE.MeshBasicMaterial({color:isMagic?"#ffae2b":"#e48240",transparent:true,opacity:isMagic?.82:.61,depthWrite:false,blending:THREE.AdditiveBlending});
    var jade=isMagic?new THREE.MeshBasicMaterial({color:"#52ffe0",transparent:true,opacity:.48,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}):null;
    var core=new THREE.Mesh(new THREE.CylinderGeometry(isMagic?.055:.035,isMagic?.075:.05,isMagic?1.72:1.03,6),mat);
    core.rotation.x=Math.PI/2; mesh.add(core);
    var point=new THREE.Mesh(new THREE.ConeGeometry(isMagic?.24:.095,isMagic?.46:.38,6),mat);
    point.rotation.x=Math.PI/2; point.position.z=isMagic?.96:.62; mesh.add(point);
    for(var j=0;j<2;j++){
      var trail=new THREE.Mesh(new THREE.PlaneGeometry(isMagic?4.4:1.5,isMagic?.34:.11),glow.clone());
      trail.material.side=THREE.DoubleSide;trail.position.z=isMagic?-1.9:-.68;
      trail.rotation.set(j*Math.PI/2,Math.PI/2,0);mesh.add(trail);
    }
    if(jade){
      var halo=new THREE.Mesh(new THREE.PlaneGeometry(3.2,.52),jade);
      halo.position.z=-1.1; halo.rotation.set(Math.PI/4,Math.PI/2,0); mesh.add(halo);
    }
    glow.dispose(); mesh.position.set(sx,sy,sz);mesh.lookAt(tx,sy,tz);
    vg.add(mesh);
    this.projectiles.push({
      mesh: mesh,
      x: sx,
      originY:sy,
      distance: Math.hypot(tx-sx,tz-sz),
      y: sy,
      z: sz,
      target: target,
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
    if (h && h.hp<=0) {
      if(h.reviveIn<=0) {
        h.reviveIn=9;
        h.mesh.visible=false;
        h.buffTimer=0;
        this.softBurst(h.x,h.z,"#fdae6c",2,5);
      }
      h.reviveIn=Math.max(0,h.reviveIn-dt);
      if(h.reviveIn===0) {
        h.x=0;h.z=-9;h.mesh.position.set(h.x,0,h.z);h.mesh.visible=true;
        h.hp=h.maxHp;
        this.addSigil(h.x,h.z,8,"#b8ffe8",1);
      }
    }
    if (h) {
      if (h.skillQCd > 0) h.skillQCd = Math.max(0, h.skillQCd - dt);
      if (h.skillECd > 0) h.skillECd = Math.max(0, h.skillECd - dt);
      if (h.skillRCd > 0) h.skillRCd = Math.max(0, h.skillRCd - dt);
      if (h.buffTimer > 0) h.buffTimer = Math.max(0, h.buffTimer - dt);
      h.fireCd = Math.max(0, h.fireCd - dt);

    }
    if (h && h.hp>0) {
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
          h.act=.23;
          h.mesh.rotation.y=Math.atan2(bestE.x-h.x,bestE.z-h.z);
          h.fireCd = h.buffTimer > 0 ? h.fireRate * 0.65 : h.fireRate;
          this.spawnProjectile(h.x, 2.2, h.z, bestE.x, bestE.z, h.damage * this.power, false, bestE);
          window.SVKQ.Audio.playArrow();
        }
      }
    }

    // 3. Tháp Nỏ Liên Châu, Điện Chính & Bẫy Chông hoạt động
    var self = this;
    if(this.field) {
      var zone=this.field;
      this.enemies.forEach(function(en) {
        if(Math.hypot(en.x-zone.x,en.z-zone.z)<=zone.radius){
          en.hp-=8*self.power*Math.min(dt,zone.left);
          en.slowFactor=.35;
          en.slowTimer=dt;
        }
      });
      zone.left-=dt;
      if(zone.left<=0) this.field=null;
    }
    Object.keys(this.planner.buildings).forEach(function (id) {
      var b = self.planner.buildings[id];
      if (b.hp <= 0) return;
      var lv = CFG.BUILDINGS[b.type].levels[b.level - 1];
      var art=SVKQ.World.getBuildingMesh(id);b.hitFx=Math.max(0,(b.hitFx||0)-dt);
      if(art)art.rotation.z=.022*Math.sin(b.hitFx*65)*Math.min(1,b.hitFx/.14);
      b.smokeTime=Math.max(0,(b.smokeTime||0)-dt);
      if(b.hp<b.maxHp*.40 && b.smokeTime===0){b.smokeTime=.48;self.softBurst(b.x,b.z,"#352a25",1.2,1);}
      if (b.type === "trap") {
        var trapTriggered = false;
        for (var i = 0; i < self.enemies.length; i++) {
          var en = self.enemies[i];
          if (Math.hypot(en.x - b.x, en.z - b.z) <= lv.radius) {
            en.slowFactor = Math.min(en.slowFactor, lv.slowFactor);
            en.slowTimer = 0.35;
            en.hp -= lv.dps * dt;
            trapTriggered = true;
          }
        }
        if (trapTriggered) {
          b.trapFxCd = Math.max(0, (b.trapFxCd || 0) - dt);
          if (b.trapFxCd <= 0) {
            b.trapFxCd = 0.42;
            self.sparks(b.x, b.z, "#7effc6", 1.7);
            if (window.SVKQ.Audio.playTrapHit) window.SVKQ.Audio.playTrapHit();
          }
        }
        return;
      }
      if (b.type === "tower" || b.type === "palace") {
        self.towerTimers[id] = Math.max(0, (self.towerTimers[id] || 0) - dt);
        if (self.towerTimers[id] <= 0 && self.enemies.length > 0) {
          var inRange = self.enemies.filter(function (en) {
            return en.hp>0 && Math.hypot(en.x - b.x, en.z - b.z) <= lv.range;
          });
          if (inRange.length > 0) {
            var tMode = b.type === "tower" ? (b.targetMode || "nearest") : "closest_palace";
            inRange.sort(function (a, c) {
              if (tMode === "strongest") return c.hp - a.hp;
              if (tMode === "siege") {
                var sa = a.def.id === "boss" ? 3 : a.def.id === "ram" ? 2 : a.def.id === "shield" ? 1 : 0;
                var sc = c.def.id === "boss" ? 3 : c.def.id === "ram" ? 2 : c.def.id === "shield" ? 1 : 0;
                if (sa !== sc) return sc - sa;
              }
              if (tMode === "closest_palace") return Math.hypot(a.x, a.z) - Math.hypot(c.x, c.z);
              return Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z);
            });
            self.towerTimers[id] = lv.fireRate;
            var shots = lv.multiShot || 1;
            var bMesh = window.SVKQ.World.getBuildingMesh(id);
            if (bMesh) {
              var turret = bMesh.getObjectByName("turret");
              if (turret) turret.lookAt(inRange[0].x, turret.position.y, inRange[0].z);
            }
            if (shots >= 3) self.spawnMuzzleFlash(b.x, 6.4, b.z, "#ffe48f", 1.75);
            for (var s = 0; s < shots; s++) {
              var tgt = inRange[s % inRange.length];
              self.spawnProjectile(b.x, 6.2, b.z, tgt.x, tgt.z, lv.damage * (b.type==="tower"?self.power:1), shots >= 3, tgt);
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
        if (self.enemies[i].hp > 0 && d < bestDist) { bestDist = d; nearest = self.enemies[i]; }
      }
      var speedMul = (h && h.buffTimer > 0 && Math.hypot(a.x-h.x,a.z-h.z)<28) ? 1.35 : 1.0;
      if (nearest) {
        if (bestDist <= a.def.range) {
          if (a.cd <= 0) {
            a.mesh.rotation.y=Math.atan2(nearest.x-a.x,nearest.z-a.z);
            a.act=.23; a.cd = a.def.fireRate / speedMul;
            if (a.def.isRanged) {
              self.spawnProjectile(a.x, 1.5, a.z, nearest.x, nearest.z, a.def.damage, false, nearest);
            } else {
              nearest.hp -= a.def.damage; nearest.hit=.12;
              self.sparks(nearest.x,nearest.z,"#ffe282",1.8);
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
    function strike(en,targetObj,targetKind,multiplier) {
      if(targetObj.hp<=0) return;
      var dmg=en.def.damage*multiplier;
      if(targetKind==="building") {
        dmg*=en.def.siegeBonus || 1;
        if(targetObj.type==="gate") {
          var armor=CFG.BUILDINGS.gate.levels[targetObj.level-1].armor || 0;
          dmg=Math.max(3,dmg-armor);
        }
      }
      if(targetKind!=="unit") dmg*=self.guard;
      targetObj.hp=Math.max(0,targetObj.hp-dmg);
      self.sparks(targetObj.x,targetObj.z,"#ff8964",targetKind==="building"?3:1.6);
      if(targetKind==="building") {
        targetObj.hitFx=.14;
        if(targetObj.type==="palace"){
          self.palaceHitFlash = 0.65;
          if(window.SVKQ.Audio.playAlert) window.SVKQ.Audio.playAlert();
        }
        if(targetObj.hp<=0) {
          self.softBurst(targetObj.x,targetObj.z,"#9b7653",3,8);
          if(window.SVKQ.Audio.playCollapse) window.SVKQ.Audio.playCollapse();
          window.SVKQ.World.setBuildingMesh(targetObj.slotId,null,1);
        }
      }else targetObj.hit=.12;
    }
    this.enemies.forEach(function (en) {
      if (en.hp <= 0) return;
      en.cd = Math.max(0, en.cd - dt);
      if (en.slowTimer > 0) en.slowTimer -= dt;
      else en.slowFactor = 1.0;

      if (en.def.id==="boss") {
        en.heavyCd=Math.max(0,(en.heavyCd||0)-dt);
        if(en.mark) {
          var mark=en.mark;mark.left-=dt;
          if(mark.left<=0) {
            function hitArea(obj,kind) {
              if(obj && Math.hypot(obj.x-mark.x,obj.z-mark.z)<=mark.radius)
                strike(en,obj,kind,1.65);
            }
            hitArea(h,"hero");
            self.allies.forEach(function(obj){hitArea(obj,"unit");});
            buildingList.forEach(function(obj){hitArea(obj,"building");});
            self.spawnRingVfx(mark.x,mark.z,"#ff7036",6);
            self.softBurst(mark.x,mark.z,"#e39142",4,8);
            en.mark=null;en.act=.23;
          }
          return;
        }
      }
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
        if(bl.hp<=0)continue;
        var dB = Math.hypot(bl.x - en.x, bl.z - en.z) - (bl.type === "gate" ? 4.2 : 3.2);
        if (dB < minD) { minD = dB; targetObj = bl; targetKind = "building"; }
      }

      if (targetObj && minD <= en.def.range) {
        if (en.cd <= 0) {
          en.mesh.rotation.y=Math.atan2(targetObj.x-en.x,targetObj.z-en.z);
          if(en.def.id==="boss" && !en.heavyCd) {
            self.warnStrike(en,targetObj);
            return;
          }
          en.cd = en.def.fireRate;
          en.act=.23;
          strike(en,targetObj,targetKind,1);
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
      // Cập nhật mục tiêu còn sống để tên tháp không trượt mọi đơn vị đang đi.
      if(p.target && p.target.hp>0) {
        p.tx=p.target.x;p.tz=p.target.z;
      }
      var pdx = p.tx - p.x, pdz = p.tz - p.z;
      var pd = Math.hypot(pdx, pdz);
      if (pd < 1.6) {
        // Gây sát thương AoE nhỏ quanh điểm chạm
        var hitRad = p.isMagic ? 5.2 : 3.2;
        for (var ei2 = 0; ei2 < this.enemies.length; ei2++) {
          var en2 = this.enemies[ei2];
          if (!p.isMagic && p.target && p.target.hp>0 && p.target!==en2) continue;
          if (en2.hp>0 && Math.hypot(en2.x - p.tx, en2.z - p.tz) <= hitRad) {
            en2.hp -= p.dmg; en2.hit=.12;
            this.spawnFloatText(en2.x, en2.z, Math.round(p.dmg), p.isMagic ? "#ffe47a" : "#ffffff", p.isMagic);
            if (!p.isMagic) {
              this.sparks(en2.x,en2.z,"#ffdc75",1.55);
              break;
            }
          }
        }
        if(p.isMagic){
          this.spawnRingVfx(p.tx,p.tz,"#ffd063",4.4);
          this.spawnRingVfx(p.tx,p.tz,"#56ffe2",2.8);
          this.softBurst(p.tx,p.tz,"#ffb843",1.45,4);
          this.sparks(p.tx,p.tz,"#fff0a6",2.6);
          var beam=new THREE.Mesh(new THREE.CylinderGeometry(.05,.46,5.2,8,1,true),new THREE.MeshBasicMaterial({color:0xffc94f,side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
          beam.position.set(p.tx,2.6,p.tz);
          this.queueDecor(beam,.36,function(mesh){return function(k){ mesh.material.opacity=.28*(1-k);mesh.scale.set(1+k,.5+k,1+k);};}(beam));
        }
        release(p.mesh);
        this.projectiles.splice(pi, 1);
      } else {
        p.x += (pdx / pd) * p.speed * dt;
        p.z += (pdz / pd) * p.speed * dt;
        var k=Math.max(0,Math.min(1,1-pd/Math.max(.1,p.distance)));
        var elev=p.isMagic?Math.min(9,2.8+p.distance*.15):Math.min(3.5,p.distance*.08);
        var ny=p.originY+(1-p.originY)*k+4*elev*k*(1-k);
        p.mesh.position.set(p.x,ny,p.z);
        p.mesh.lookAt(p.x+pdx,ny+(ny-p.y)/Math.max(.007,dt)*pd/p.speed,p.z+pdz);
        p.y=ny;
      }
    }

    for (var ri = this.fxRings.length - 1; ri >= 0; ri--) {
      var r = this.fxRings[ri];
      r.age += dt;
      var tRatio = r.age / r.dur;
      if (tRatio >= 1) {
        release(r.mesh);
        this.fxRings.splice(ri, 1);
      } else {
        r.mesh.scale.setScalar(1 + tRatio * r.maxR);
        r.mat.opacity = .40 * (1 - tRatio);
      }
    }

    this.updateDecor(dt);
    if(this.palaceHitFlash>0) this.palaceHitFlash = Math.max(0, this.palaceHitFlash - dt);
    if(this.floatTexts){
      for(var fi=this.floatTexts.length-1;fi>=0;fi--){
        var ft=this.floatTexts[fi]; ft.age+=dt; ft.y+=dt*(ft.big?4.2:2.9);
        if(ft.age>=ft.dur) this.floatTexts.splice(fi,1);
      }
    }
    if(h&&h.mesh)animateActor(h,dt,this.battleTime);
    this.allies.forEach(function(u){animateActor(u,dt,self.battleTime);});
    this.enemies.forEach(function(u){animateActor(u,dt,self.battleTime);});

    // Dọn xác quân đã chết
    for (var ai2 = this.allies.length - 1; ai2 >= 0; ai2--) {
      if (this.allies[ai2].hp <= 0) {
        ug.remove(this.allies[ai2].mesh);
        this.allies.splice(ai2, 1);
      }
    }
    for (var ei3 = this.enemies.length - 1; ei3 >= 0; ei3--) {
      if (this.enemies[ei3].hp <= 0) {
        var deadE = this.enemies[ei3];
        if (deadE.def.id === "ram" || deadE.def.id === "boss") {
          this.softBurst(deadE.x, deadE.z, "#ffaa52", deadE.def.id === "boss" ? 5 : 3.2, 8);
          this.spawnRingVfx(deadE.x, deadE.z, "#ffd26a", deadE.def.id === "boss" ? 10 : 6);
          if (window.SVKQ.Audio.playCollapse) window.SVKQ.Audio.playCollapse();
        }
        ug.remove(deadE.mesh);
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
      // Trả lại mô hình công trình được sửa lúc bình minh.
      Object.keys(this.planner.buildings).forEach(function(id){
        var b=self.planner.buildings[id];
        if(b.hp<=0) SVKQ.World.setBuildingMesh(id,b.type,b.level);
        var root=SVKQ.World.getBuildingMesh(id);
        if(root)root.rotation.z=0;
        b.hitFx=b.smokeTime=0;
      });
      this.clearBattleMeshes();
      if(h) {
        h.hp=h.maxHp;h.reviveIn=0;h.mesh.visible=true;
        h.mesh.rotation.set(0,0,0);h.mesh.position.set(0,0,-12);h.x=0;h.z=-12;
      }
      if (this.onWaveEnd) this.onWaveEnd(true);
    }
  };

  BattleEngine.prototype.buildPreviewFx = function(b) {
    if(!b)return;
    this.spawnRingVfx(b.x,b.z,"#eaba73",4.4);
    this.addSigil(b.x,b.z,6.7,"#ecc588",.68);
    this.softBurst(b.x,b.z,"#bc9971",2.7,6);
  };
  BattleEngine.prototype.tickDayEffects = function(dt){
    this.updateDecor(dt);
    for(var i=this.fxRings.length-1;i>=0;i--){
      var r=this.fxRings[i];r.age+=dt;var t=r.age/r.dur;
      if(t>=1){release(r.mesh);this.fxRings.splice(i,1);}
      else{r.mesh.scale.setScalar(1+t*r.maxR);r.mat.opacity=.52*(1-t);}
    }
  };
  window.SVKQ.BattleEngine = BattleEngine;
})();
