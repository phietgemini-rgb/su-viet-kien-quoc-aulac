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
      ? "🔥 ĐANG GIAO TRANH..."
      : "⚔️ XUẤT CHIẾN ĐỢT " + state.waveIndex + " (SPACE)";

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
      $("sel-desc").textContent = "Chọn một công trình để dựng tại ô quy hoạch này:";
      (slot.allowed || []).forEach(function (bType) {
        var bDef = CFG.BUILDINGS[bType];
        var lv1 = bDef.levels[0];
        var btn = document.createElement("button");
        btn.className = "opt-btn";
        btn.disabled = !state.planner.canAfford(lv1.cost);
        btn.innerHTML =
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
        upBtn.innerHTML =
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

  function drawMinimap(state) {
    var canvas = $("tactical-minimap");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var w = canvas.width, h = canvas.height;
    var cx = w * 0.5, cy = h * 0.48;
    var scale = 0.52;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = state.phase === "night" ? "#131926" : "#22331f";
    ctx.fillRect(0, 0, w, h);

    // Sông Hoàng Giang
    ctx.fillStyle = "#2b6273";
    ctx.fillRect(0, cy + 84 * scale, w, h - (cy + 84 * scale));

    // 3 vòng thành Cổ Loa
    ctx.strokeStyle = "#a88355";
    ctx.lineWidth = 2;
    [22, 46, 72].forEach(function (r) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Cảnh báo hướng địch nếu đang ban ngày
    var waveDef = CFG.WAVES[Math.min(state.waveIndex - 1, CFG.WAVES.length - 1)];
    if (waveDef && state.phase === "day") {
      ctx.fillStyle = "#ff4e3b";
      waveDef.spawns.forEach(function (sp) {
        var pt = CFG.LANE_PATHS[sp.lane][0];
        ctx.beginPath();
        ctx.arc(cx + pt.x * scale * 0.85, cy + pt.z * scale * 0.85, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Công trình
    Object.values(state.planner.buildings).forEach(function (b) {
      ctx.fillStyle = b.type === "palace" ? "#ffd866" : b.type === "tower" ? "#6ec3ff" : "#8fd16a";
      ctx.fillRect(cx + b.x * scale - 2.5, cy + b.z * scale - 2.5, 5, 5);
    });

    // Quân Âu Lạc & Quân Địch
    if (state.battle) {
      ctx.fillStyle = "#5ee67e";
      state.battle.allies.forEach(function (a) {
        ctx.fillRect(cx + a.x * scale - 1.5, cy + a.z * scale - 1.5, 3, 3);
      });
      ctx.fillStyle = "#ff5a4a";
      state.battle.enemies.forEach(function (e) {
        ctx.fillRect(cx + e.x * scale - 1.8, cy + e.z * scale - 1.8, 3.6, 3.6);
      });
      if (state.battle.hero && state.battle.hero.hp > 0) {
        ctx.fillStyle = "#fff176";
        ctx.beginPath();
        ctx.arc(cx + state.battle.hero.x * scale, cy + state.battle.hero.z * scale, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function renderCodex() {
    var grid = $("codex-grid");
    grid.innerHTML = "";
    Object.values(CFG.BUILDINGS).forEach(function (b) {
      var card = document.createElement("div");
      card.className = "codex-item";
      card.innerHTML = "<h3>" + b.name + "</h3><p>" + b.lore + "</p>";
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
        ? "Đợt " + item.record.payload.waveIndex + " • Lúa " + item.record.payload.planner.resources.rice + " (" + item.record.savedAt.slice(0, 16).replace("T", " ") + ")"
        : "Ô lưu trống";
      row.innerHTML = "<div><strong>Hồ Sơ " + item.slot + "</strong><div class='sel-desc'>" + info + "</div></div>";
      var acts = document.createElement("div");
      acts.className = "save-slot-actions";
      var bSave = document.createElement("button");
      bSave.className = "btn-icon";
      bSave.textContent = "Lưu";
      bSave.onclick = function () { onSaveSlot(item.slot); };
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
