(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var CFG = window.SVKQ.Config;

  function $(id) {
    return document.getElementById(id);
  }

  function formatCost(cost) {
    var parts = [];
    if (cost.rice) parts.push("🌾" + cost.rice);
    if (cost.bronze) parts.push("🪙" + cost.bronze);
    if (cost.wood) parts.push("🪵" + cost.wood);
    return parts.join(" ");
  }

  function formatEffect(bDef, lvObj) {
    var eff = [];
    if (lvObj.incomeRice) eff.push("+" + lvObj.incomeRice + " Lúa/đợt");
    if (lvObj.incomeBronze) eff.push("+" + lvObj.incomeBronze + " Đồng/đợt");
    if (lvObj.incomeWood) eff.push("+" + lvObj.incomeWood + " Gỗ/đợt");
    if (lvObj.popBonus && bDef.id !== "palace") eff.push("+" + lvObj.popBonus + " Dân");
    if (lvObj.spawnCount) eff.push(lvObj.spawnCount + " " + CFG.UNITS_AULAC[lvObj.spawnType].name);
    if (lvObj.damage && bDef.id === "tower") eff.push("Sát thương " + lvObj.damage + " • " + (lvObj.multiShot || 1) + " tia");
    if (lvObj.dps) eff.push("Làm chậm & " + lvObj.dps + " DPS");
    if (lvObj.armor) eff.push("Giáp " + lvObj.armor + " • HP " + lvObj.maxHp);
    return eff.join(" | ") || ("HP " + lvObj.maxHp);
  }

  function showToast(msg) {
    var el = $("toast-banner");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._timer);
    el._timer = setTimeout(function () {
      el.classList.add("hidden");
    }, 2600);
  }

  function updateHud(state) {
    window.SVKQ.Command.update(state);
    var planner = state.planner;
    var battle = state.battle;
    var pop = planner.getPopulationStats();

    $("res-rice").textContent = planner.resources.rice;
    $("res-bronze").textContent = planner.resources.bronze;
    $("res-wood").textContent = planner.resources.wood;
    $("res-pop").textContent = pop.used + "/" + pop.max;
    $("hud-wave").textContent = "Đợt " + state.waveIndex + " / " + CFG.WAVES.length;

    var badge = $("phase-badge");
    if (state.phase === "night") {
      badge.textContent = "PHA II: GIỮ THÀNH ĐÊM";
      badge.className = "phase-badge phase-night";
    } else {
      badge.textContent = "PHA I: KIẾN QUỐC BAN NGÀY";
      badge.className = "phase-badge phase-day";
    }

    var palace = planner.buildings["S00"];
    $("palace-hp-val").textContent = palace ? Math.max(0, Math.ceil(palace.hp)) + " / " + palace.maxHp : "0 / 0";

    var waveDef = CFG.WAVES[Math.min(state.waveIndex - 1, CFG.WAVES.length - 1)];
    if (waveDef) {
      $("next-wave-name").textContent = waveDef.name;
      $("next-wave-detail").textContent = waveDef.summary;
    }

    var btnWar = $("btn-start-wave");
    btnWar.disabled = state.phase !== "day";
    btnWar.textContent = state.phase === "night"
      ? "ĐỊCH CÒN LẠI　" + (battle.spawnQueue.length + battle.enemies.length) + " / " + waveDef.total
      : window.SVKQ.mobile ? "Xuất chiến" : "Xuất chiến　·　Space";

    if (battle && battle.hero) {
      var h = battle.hero;
      var pct = Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100));
      $("hero-hp-fill").style.width = pct.toFixed(1) + "%";
      $("hero-hp-text").textContent = Math.max(0, Math.ceil(h.hp)) + " / " + h.maxHp;

      var cdQ = $("cd-skill-q");
      if (h.skillQCd > 0) {
        cdQ.textContent = Math.ceil(h.skillQCd) + "s";
        cdQ.classList.remove("hidden");
      } else {
        cdQ.classList.add("hidden");
      }

      var cdE = $("cd-skill-e");
      if (h.skillECd > 0) {
        cdE.textContent = Math.ceil(h.skillECd) + "s";
        cdE.classList.remove("hidden");
      } else {
        cdE.classList.add("hidden");
      }
    }

    if (battle.hero && battle.hero.hp<=0 && state.phase==="night") $("hero-hp-text").textContent="Trở lại sau "+Math.ceil(battle.hero.reviveIn||0)+"s";
    drawMinimap(state);
  }

  function renderBuildInspector(state, callbacks) {
    var slotId = state.planner.selectedSlotId;
    if (!slotId || state.phase !== "day") {
      $("build-empty").classList.remove("hidden");
      $("build-active").classList.add("hidden");
      return;
    }

    var slot = CFG.BUILD_SLOTS.find(function (s) { return s.id === slotId; });
    if (!slot) return;

    $("build-empty").classList.add("hidden");
    $("build-active").classList.remove("hidden");
    var optsWrap = $("sel-options");
    optsWrap.innerHTML = "";

    var existing = state.planner.buildings[slotId];
    if (!existing) {
      $("sel-title").textContent = slot.label + " (" + slot.id + ")";
      $("sel-desc").textContent = "Chọn công trình • Các ô mờ cần thêm vật tư hoặc dân.";
      (slot.allowed || []).forEach(function (bType) {
        var bDef = CFG.BUILDINGS[bType];
        var lv1 = bDef.levels[0];
        var btn = document.createElement("button");
        btn.className = "opt-btn";
        var pop = state.planner.getPopulationStats();
        btn.disabled = !state.planner.canAfford(lv1.cost) || (lv1.popUse || 0)+pop.used>pop.max;
        btn.title = bDef.desc + (lv1.popUse ? " • Cần "+lv1.popUse+" dân" : "");
        btn.innerHTML = modelIcon(bType, 'build-icon') +
          '<span class="opt-name">' + bDef.name + "</span>" +
          '<span class="opt-cost">' + formatCost(lv1.cost) + "</span>" +
          '<span class="opt-effect">' + formatEffect(bDef, lv1) + "</span>";
        btn.onclick = function () { callbacks.onBuild(slotId, bType); };
        optsWrap.appendChild(btn);
      });
    } else {
      var bDef = CFG.BUILDINGS[existing.type];
      $("sel-title").textContent = bDef.name + " — Cấp " + existing.level;
      $("sel-desc").textContent = bDef.desc;

      if (existing.level < bDef.levels.length) {
        var nextLv = bDef.levels[existing.level];
        var palace = state.planner.buildings["S00"];
        var lockedByPalace = existing.type !== "palace" && palace && existing.level + 1 > palace.level;
        var upBtn = document.createElement("button");
        upBtn.className = "opt-btn";
        upBtn.disabled = lockedByPalace || !state.planner.canAfford(nextLv.cost);
        upBtn.innerHTML = modelIcon(existing.type, 'build-icon') +
          '<span class="opt-name">⬆ Nâng Lên Cấp ' + nextLv.level + "</span>" +
          '<span class="opt-cost">' + (lockedByPalace ? "Cần Điện Cấp " + nextLv.level : formatCost(nextLv.cost)) + "</span>" +
          '<span class="opt-effect">' + formatEffect(bDef, nextLv) + "</span>";
        upBtn.onclick = function () { callbacks.onUpgrade(slotId); };
        optsWrap.appendChild(upBtn);
      } else {
        var maxBadge = document.createElement("div");
        maxBadge.className = "opt-btn";
        maxBadge.innerHTML = '<span class="opt-name">★ Đã Đạt Cấp Tối Đa</span><span class="opt-effect">Công trình hoàn thiện chuẩn Đông Sơn</span>';
        optsWrap.appendChild(maxBadge);
      }

      if (existing.type === "tower") {
        var curMode = existing.targetMode || "nearest";
        var modeWrap = document.createElement("div");
        modeWrap.className = "target-mode-row";
        var mTitle = document.createElement("span");
        mTitle.className = "target-mode-label";
        mTitle.textContent = "Ưu tiên:";
        modeWrap.appendChild(mTitle);
        [
          { k: "nearest", label: "Gần nhất" },
          { k: "strongest", label: "Máu cao" },
          { k: "siege", label: "Xe/Tướng" },
          { k: "closest_palace", label: "Gần Điện" }
        ].forEach(function (opt) {
          var mb = document.createElement("button");
          mb.type = "button";
          mb.className = "target-mode-btn" + (curMode === opt.k ? " active" : "");
          mb.textContent = opt.label;
          mb.onclick = function () {
            if (callbacks.onTowerMode) callbacks.onTowerMode(slotId, opt.k);
          };
          modeWrap.appendChild(mb);
        });
        optsWrap.appendChild(modeWrap);
      }

      if (existing.type !== "palace") {
        var delBtn = document.createElement("button");
        delBtn.className = "opt-btn";
        delBtn.innerHTML =
          '<span class="opt-name">🗑 Tháo Dỡ Công Trình</span>' +
          '<span class="opt-cost">Hoàn lại 50% vật tư</span>' +
          '<span class="opt-effect">Giải phóng ô đất quy hoạch</span>';
        delBtn.onclick = function () { callbacks.onDemolish(slotId); };
        optsWrap.appendChild(delBtn);
      }
    }
  }

  var mapBase = null, lastMapAt = 0;
  function drawMinimap(state) {
    var canvas = $("tactical-minimap");
    if (!canvas || (state.phase === "night" && performance.now() - lastMapAt < 45)) return;
    lastMapAt = performance.now();
    var t = lastMapAt / 1000;
    var ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
    var cx = w * 0.5, cy = h * 0.48, scale = w * 0.00412;
    function point(x,z){return [Math.max(12,Math.min(w-12,cx+x*scale)),Math.max(12,Math.min(h-12,cy+z*scale))];}
    function dot(x,z,r,fill,ring){
      var a=point(x,z);
      ctx.fillStyle=fill; ctx.beginPath(); ctx.arc(a[0],a[1],r,0,Math.PI*2); ctx.fill();
      if(ring){ctx.strokeStyle=ring;ctx.lineWidth=1.6;ctx.stroke();}
    }
    if(!mapBase || mapBase.width!==w || mapBase.height!==h){
      mapBase = document.createElement("canvas"); mapBase.width=w;mapBase.height=h;
      var b=mapBase.getContext("2d"),g=b.createRadialGradient(cx,cy,0,cx,cy,w*.64);
      g.addColorStop(0,"#354337");g.addColorStop(1,"#101b19");b.fillStyle=g;b.fillRect(0,0,w,h);
      b.fillStyle="#284b55";b.fillRect(0,cy+84*scale,w,h);
      b.strokeStyle="#65868a";b.lineWidth=1;b.beginPath();b.moveTo(0,cy+84*scale);b.lineTo(w,cy+84*scale);b.stroke();
      [22,46,72].forEach(function(r){
        var ang=[0, Math.PI/2, Math.PI, Math.PI*1.5], gap=r<30?.28:.16;
        ang.forEach(function(a){b.beginPath();b.arc(cx,cy,r*scale,a+gap,a+Math.PI/2-gap);b.strokeStyle="#ac8b5b";b.lineWidth=2.8;b.stroke();
          b.beginPath();b.arc(cx,cy,(r+5)*scale,a+gap,a+Math.PI/2-gap);b.strokeStyle="#518182";b.lineWidth=1.8;b.stroke();});
      });
      b.fillStyle="#edcc93";b.font="bold 15px system-ui";b.textAlign="center";b.fillText("B",cx,20);
      b.font="10px system-ui";b.fillStyle="#d7dfce";b.fillText("HOÀNG GIANG",cx, h-10);
      b.strokeStyle="#846c45";b.lineWidth=1;b.strokeRect(.5,.5,w-1,h-1);
    }
    ctx.drawImage(mapBase,0,0);
    var waveDef=CFG.WAVES[Math.min(state.waveIndex-1,CFG.WAVES.length-1)];
    if(waveDef && state.phase==="day"){
      waveDef.spawns.forEach(function(sp){
        var lane=CFG.LANE_PATHS[sp.lane]; if(!lane || lane.length<2)return;
        var a=point(lane[0].x,lane[0].z), b=point(lane[1].x,lane[1].z);
        var angle=Math.atan2(b[1]-a[1],b[0]-a[0]);ctx.save();ctx.translate(a[0],a[1]);ctx.rotate(angle);
        ctx.fillStyle="#f3906a";ctx.strokeStyle="#331d18";ctx.lineWidth=1.4;ctx.beginPath();
        ctx.moveTo(10,0);ctx.lineTo(-6,-5);ctx.lineTo(-2,0);ctx.lineTo(-6,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
      });
      CFG.BUILD_SLOTS.forEach(s=>{if(!state.planner.buildings[s.id])dot(s.x,s.z,3,"#fff1c0","#362913");});
    }
    Object.values(state.planner.buildings).forEach(function(b){
      var a=point(b.x,b.z);ctx.fillStyle=b.type==="palace"?"#f4d38a":b.type==="tower"?"#8ac6cb":"#b1c095";
      ctx.fillRect(a[0]-3.7,a[1]-3.7,7.4,7.4);
      if(b.hp < b.maxHp && state.phase==="night" && (b.hp/b.maxHp<.4 || state.battle.enemies.some(function(e){return Math.hypot(e.x-b.x,e.z-b.z)<5;}))){
        ctx.strokeStyle="rgba(255,133,93,"+(.50+.35*Math.sin(t*7))+")";ctx.lineWidth=2;ctx.strokeRect(a[0]-6,a[1]-6,12,12);
      }
    });
    if(state.battle){
      state.battle.allies.forEach(function(a){dot(a.x,a.z,2.3,"#9ae9af");});
      state.battle.enemies.forEach(function(e){dot(e.x,e.z,2.6,"#eb8465");});
      var hero=state.battle.hero;
      if(hero && hero.hp>0){dot(hero.x,hero.z,4.6,"#ffe3a1","#23372c");dot(hero.x,hero.z,7+1.2*Math.sin(t*6),"transparent","#d1b56e");}
    }
  }

  function modelIcon(type, className) {
    if (!(CFG.BUILDINGS[type])) return "";
    return '<img class="' + className + '" src="assets/icons/' + type + '.jpg" height="128" width="128" alt="" aria-hidden="true">';
  }

  function bindVisualControls() {
    var cam=$("svkq-camera"), gfx=$("svkq-graphics"), world=window.SVKQ.World;
    [cam,gfx].forEach(function(el){
      if(el) el.addEventListener("keydown",function(e){
        if(e.key !== "Tab" && e.key !== "Escape") e.stopPropagation();
      });
    });
    if(cam) cam.addEventListener("change",function(){
      if(!window.SVKQ.App) return;
      var state=window.SVKQ.App.getState(), hero=state.battle && state.battle.hero;
      world.setAutoOrbit(false);
      if(cam.value==="hero" && hero){
        state.followHero=true;$("btn-follow-cam").classList.add("active");
        world.setCameraView(hero.x,1.1,hero.z,.62,.50,29);
        world.setFollowTarget(hero);
      }else{
        state.followHero=false;$("btn-follow-cam").classList.remove("active");
        world.setFollowTarget(null);
        const dot=window.SVKQ.Dot;
        world.setCameraView(...({citadel:dot.palace,north:dot.north,river:dot.river}[cam.value]||dot.view));
        if(state.phase==="day"){
          state.planner.selectedSlotId=null;
          world.setSlotHighlight(null);
          window.SVKQ.App.refreshUI();
        }
      }
    });
    if(gfx){
      gfx.disabled=!!(window.SVKQ.mobile || window.SVKQ.mapMode) || typeof world.setGraphicsTier!=="function";
      var loader=window.SVKQ.AssetLoader, change=0;
      gfx.value=loader.getTier();
      if(window.SVKQ.mobile)cam.querySelector('[value="overview"]').textContent="Toàn cảnh";
      gfx.addEventListener("change",function(){
        var next=gfx.value, request=++change;
        gfx.setAttribute("aria-busy","true");
        loader.ensureTier(next).then(function(ok){
          if(request!==change)return;
          gfx.removeAttribute("aria-busy");
          if(!ok){gfx.value=loader.getTier();showToast("Chưa tải đủ mô hình. Đã giữ mức đồ họa trước.");return;}
          loader.setTier(next);
          world.applyModelTier(next);
          world.setGraphicsTier(next);
          var state=window.SVKQ.App.getState();
          state.settings.graphicsTier=next;
          if(next!=="low")world.setShadowsEnabled(state.settings.shadows!==false);
          window.SVKQ.Storage.saveSettings(state.settings);
        });
      });
    }
  }

  function renderCodex() {
    var grid = $("codex-grid");
    grid.innerHTML = "";
    Object.values(CFG.BUILDINGS).forEach(function (b) {
      var card = document.createElement("div");
      card.className = "codex-item";
      card.innerHTML = modelIcon(b.id, "codex-icon") + "<h3>" + b.name + "</h3><p>" + b.lore + "</p>";
      grid.appendChild(card);
    });
    Object.values(CFG.UNITS_AULAC).forEach(function (u) {
      var card = document.createElement("div");
      card.className = "codex-item";
      card.innerHTML = "<h3>" + u.name + "</h3><p>HP: " + u.maxHp + " • Công: " + u.damage + " • Tầm: " + u.range + "m</p>";
      grid.appendChild(card);
    });
  }

  function renderSaveSlots(onSaveSlot, onLoadSlot) {
    var list = $("save-slots-list");
    list.innerHTML = "";
    window.SVKQ.Storage.listSlots().forEach(function (item) {
      var row = document.createElement("div");
      row.className = "save-slot-row";
      var info = item.record
        ? "Đợt " + item.record.payload.waveIndex + " • Lúa " + item.record.payload.planner.resources.rice + " (" + new Date(item.record.savedAt).toLocaleString("vi-VN") + ")"
        : "Ô lưu trống";
      row.innerHTML = "<div><strong>Hồ Sơ " + item.slot + "</strong><div class='sel-desc'>" + info + "</div></div>";
      var acts = document.createElement("div");
      acts.className = "save-slot-actions";
      var bSave = document.createElement("button");
      bSave.className = "btn-icon";
      bSave.textContent = "Lưu"; bSave.disabled=window.SVKQ.App.getState().phase==="title";
      bSave.onclick = function () { if(!item.record || confirm("Ghi đè hồ sơ "+item.slot+"?")) onSaveSlot(item.slot); };
      var bLoad = document.createElement("button");
      bLoad.className = "btn-icon";
      bLoad.textContent = "Tải";
      bLoad.disabled = !item.record;
      bLoad.onclick = function () { onLoadSlot(item.slot); };
      acts.appendChild(bSave);
      acts.appendChild(bLoad);
      row.appendChild(acts);
      list.appendChild(row);
    });
  }

  function updateHoverTooltip(info) {
    var el = $("hover-tooltip");
    if (!info) {
      el.classList.add("hidden");
      return;
    }
    if (info.type === "flag") {
      var laneNames = { north: "Cửa Bắc", east: "Cửa Đông", west: "Cửa Tây", south_river: "Bến Sông Hoàng Giang" };
      var lines = ["<strong>Cảnh Báo: " + (laneNames[info.data.lane] || info.data.lane) + "</strong>"];
      (info.data.groups || []).forEach(function (g) {
        lines.push("• " + g.count + " " + CFG.ENEMIES[g.type].name);
      });
      el.innerHTML = lines.join("<br/>");
      el.style.left = (info.clientX + 14) + "px";
      el.style.top = (info.clientY + 14) + "px";
      el.classList.remove("hidden");
    }
  }

  document.addEventListener("DOMContentLoaded", bindVisualControls);

  window.SVKQ.HUD = {
    $: $,
    showToast: showToast,
    updateHud: updateHud,
    renderBuildInspector: renderBuildInspector,
    renderCodex: renderCodex,
    renderSaveSlots: renderSaveSlots,
    updateHoverTooltip: updateHoverTooltip
  };
})();
