(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var CFG = window.SVKQ.Config;
  var HUD = window.SVKQ.HUD;
  var World = window.SVKQ.World;
  var Storage = window.SVKQ.Storage;
  var Audio = window.SVKQ.Audio;

  var state = {
    phase: "title", // title | day | night | gameover
    waveIndex: 1,
    battleSpeed: 1,
    followHero: true,
    planner: null,
    battle: null,
    settings: Storage.loadSettings(),
    stats: { wavesCleared: 0, totalBuilt: 0 }
  };

  var FIXED_DT = 1 / 60;
  var accTime = 0;
  var lastTs = performance.now();
  var hudElapsed = 0;

  function refreshUI() {
    HUD.updateHud(state);
    HUD.renderBuildInspector(state, {
      onBuild: function (slotId, bType) {
        var res = state.planner.buildOnSlot(slotId, bType);
        HUD.showToast(res.msg);
        if (res.ok) { state.stats.totalBuilt++; state.battle.buildPreviewFx(state.planner.buildings[slotId]); }
        refreshUI();
      },
      onUpgrade: function (slotId) {
        var res = state.planner.upgradeSlot(slotId);
        if (res.ok) state.battle.buildPreviewFx(state.planner.buildings[slotId]);
        HUD.showToast(res.msg);
        refreshUI();
      },
      onDemolish: function (slotId) {
        var res = state.planner.demolishSlot(slotId);
        HUD.showToast(res.msg);
        refreshUI();
      }
    });
  }

  function startNewCampaign() {
    Audio.unlock();
    state.waveIndex = 1;
    state.stats = { wavesCleared: 0, totalBuilt: 0 };
    state.planner.reset();
    state.battle.clearBattleMeshes();
    state.battle.spawnHero();
    enterDayPhase();
  }

  function enterDayPhase() {
    state.phase = "day";
    World.setAutoOrbit(false);
    World.setTimePhase(false);
    World.setFollowTarget(null);
    var waveDef = CFG.WAVES[Math.min(state.waveIndex - 1, CFG.WAVES.length - 1)];
    World.setWarningFlags(waveDef);
    Audio.startLoop("day");

    HUD.$("screen-title").classList.add("hidden");
    HUD.$("modal-gameover").classList.add("hidden");
    HUD.$("hud-top").classList.remove("hidden");
    HUD.$("hud-bottom").classList.remove("hidden");
    refreshUI();
  }

  function startWaveNight() {
    if (state.phase !== "day") return;
    Audio.unlock();
    Audio.playHorn();
    state.phase = "night";
    state.planner.selectedSlotId = null;
    World.setSlotHighlight(null);
    World.setTimePhase(true);
    Audio.startLoop("night");

    var waveDef = CFG.WAVES[Math.min(state.waveIndex - 1, CFG.WAVES.length - 1)];
    state.battle.startWave(waveDef, function (won) {
      if (won) {
        state.stats.wavesCleared++;
        if (state.waveIndex >= CFG.WAVES.length) {
          Audio.playVictory();
          showGameOver(true);
          return;
        }
        var gained = state.planner.collectDailyIncomeAndRepair(waveDef.reward);
        state.waveIndex++;
        enterDayPhase();
        HUD.showToast("Đẩy lùi thành công! Thu hoạch +" + gained.rice + " Lúa, +" + gained.bronze + " Đồng, +" + gained.wood + " Gỗ");
      } else {
        showGameOver(false);
      }
    });
    if (state.followHero && state.battle.hero) {
      World.setFollowTarget(state.battle.hero);
    }
    refreshUI();
  }

  function showGameOver(victory) {
    state.phase = "gameover";
    World.setAutoOrbit(true);
    World.setFollowTarget(null);
    HUD.$("gameover-title").textContent = victory ? "CHIẾN THẮNG LỊCH SỬ CỔ LOA!" : "THÀNH CỔ LOA THẤT THỦ";
    HUD.$("gameover-desc").textContent = victory
      ? "Chúc mừng! Bạn đã cùng An Dương Vương và Cao Lỗ bảo vệ vững chắc kinh đô Âu Lạc qua cả 5 đợt công thành."
      : "Điện An Dương Vương đã sụp đổ ở Đợt " + state.waveIndex + ". Hãy bố trí lại Tháp Nỏ và Cổng Thành!";
    HUD.$("gameover-stats").innerHTML =
      "Đợt đã vượt: <strong>" + state.stats.wavesCleared + " / " + CFG.WAVES.length + "</strong><br/>" +
      "Số công trình đã kiến thiết: <strong>" + state.stats.totalBuilt + "</strong><br/>" +
      "Kho dự trữ cuối trận: 🌾 " + state.planner.resources.rice + " • 🪙 " + state.planner.resources.bronze + " • 🪵 " + state.planner.resources.wood;
    HUD.$("modal-gameover").classList.remove("hidden");
  }

  function openSaveModal() {
    HUD.renderSaveSlots(
      function (slotIdx) {
        if (state.phase === "title") {
          HUD.showToast("Hãy vào trận trước khi lưu!");
          return;
        }
        Storage.saveSlot(slotIdx, {
          waveIndex: state.waveIndex,
          stats: state.stats,
          planner: state.planner.exportState()
        });
        HUD.showToast("Đã lưu vào Hồ Sơ " + slotIdx);
        openSaveModal();
      },
      function (slotIdx) {
        var rec = Storage.loadSlot(slotIdx);
        if (!rec || !rec.payload) return;
        state.waveIndex = rec.payload.waveIndex || 1;
        state.stats = rec.payload.stats || { wavesCleared: 0, totalBuilt: 0 };
        state.planner.importState(rec.payload.planner);
        state.battle.clearBattleMeshes();
        state.battle.spawnHero();
        HUD.$("modal-save").classList.add("hidden");
        enterDayPhase();
        HUD.showToast("Đã nạp Hồ Sơ " + slotIdx);
      }
    );
    HUD.$("modal-save").classList.remove("hidden");
  }

  function bindEvents() {
    HUD.$("btn-new-game").onclick = startNewCampaign;
    HUD.$("btn-continue-game").onclick = openSaveModal;
    HUD.$("btn-open-codex-title").onclick = function () {
      HUD.renderCodex();
      HUD.$("modal-codex").classList.remove("hidden");
    };

    HUD.$("btn-start-wave").onclick = startWaveNight;
    HUD.$("btn-close-sel").onclick = function () {
      state.planner.selectedSlotId = null;
      World.setSlotHighlight(null);
      refreshUI();
    };
    HUD.$("btn-skill-q").onclick = function () { state.battle.triggerSkillQ(); };
    HUD.$("btn-skill-e").onclick = function () { state.battle.triggerSkillE(); };

    HUD.$("btn-speed").onclick = function () {
      state.battleSpeed = state.battleSpeed === 1 ? 2 : 1;
      HUD.$("btn-speed").textContent = state.battleSpeed + "x";
    };
    HUD.$("btn-follow-cam").onclick = function () {
      state.followHero = !state.followHero;
      HUD.$("btn-follow-cam").classList.toggle("active", state.followHero);
      World.setFollowTarget(state.followHero && state.phase === "night" ? state.battle.hero : null);
    };
    HUD.$("btn-codex").onclick = function () {
      HUD.renderCodex();
      HUD.$("modal-codex").classList.remove("hidden");
    };
    HUD.$("btn-close-codex").onclick = function () { HUD.$("modal-codex").classList.add("hidden"); };
    HUD.$("btn-menu").onclick = openSaveModal;
    HUD.$("btn-close-save").onclick = function () { HUD.$("modal-save").classList.add("hidden"); };

    HUD.$("btn-audio").onclick = function () {
      var m = Audio.setMuted(!Audio.isMuted());
      HUD.$("btn-audio").textContent = m ? "🔇" : "🔊";
    };
    HUD.$("btn-fullscreen").onclick = function () {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(function () {});
      } else {
        document.exitFullscreen().catch(function () {});
      }
    };

    HUD.$("btn-restart-game").onclick = startNewCampaign;
    HUD.$("btn-back-title").onclick = function () {
      state.phase = "title";
      World.setAutoOrbit(true);
      World.setTimePhase(false);
      HUD.$("modal-gameover").classList.add("hidden");
      HUD.$("hud-top").classList.add("hidden");
      HUD.$("hud-bottom").classList.add("hidden");
      HUD.$("screen-title").classList.remove("hidden");
    };

    HUD.$("chk-shadows").checked = state.settings.shadows !== false;
    HUD.$("chk-shadows").onchange = function (e) {
      state.settings.shadows = e.target.checked;
      World.setShadowsEnabled(window.SVKQ.AssetLoader.getTier()!=="low" && state.settings.shadows);
      Storage.saveSettings(state.settings);
    };
    HUD.$("rng-volume").value = Math.round((state.settings.volume || 0.7) * 100);
    Audio.setVolume(state.settings.volume || 0.7);
    HUD.$("rng-volume").oninput = function (e) {
      state.settings.volume = Number(e.target.value) / 100;
      Audio.setVolume(state.settings.volume);
      Storage.saveSettings(state.settings);
    };

    window.addEventListener("keydown", function (e) {
      if (state.battle) state.battle.keys[e.code] = true;
      if (e.code === "Space" && state.phase === "day") {
        e.preventDefault();
        startWaveNight();
      } else if (e.code === "KeyQ" && state.phase === "night") {
        state.battle.triggerSkillQ();
      } else if (e.code === "KeyE" && state.phase === "night") {
        state.battle.triggerSkillE();
      } else if (e.code === "KeyB" && state.phase !== "title") {
        HUD.renderCodex();
        HUD.$("modal-codex").classList.toggle("hidden");
      } else if (e.code === "KeyM") {
        var m = Audio.setMuted(!Audio.isMuted());
        HUD.$("btn-audio").textContent = m ? "🔇" : "🔊";
      } else if (e.code === "Escape") {
        if (!HUD.$("modal-codex").classList.contains("hidden")) {
          HUD.$("modal-codex").classList.add("hidden");
        } else if (!HUD.$("modal-save").classList.contains("hidden")) {
          HUD.$("modal-save").classList.add("hidden");
        } else if (state.phase === "day" || state.phase === "night") {
          openSaveModal();
        }
      }
    });

    window.addEventListener("keyup", function (e) {
      if (state.battle) state.battle.keys[e.code] = false;
    });
  }

  function mainLoop(now) {
    requestAnimationFrame(mainLoop);
    var dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (state.phase === "night" && state.battle) {
      accTime += dt * state.battleSpeed;
      var steps = 0;
      while (accTime >= FIXED_DT && steps < 6) {
        state.battle.step(FIXED_DT);
        accTime -= FIXED_DT;
        steps++;
      }
      hudElapsed += dt;
      if (hudElapsed >= 1/12) {
        hudElapsed = 0;
        HUD.updateHud(state);
      }
    } else if(state.battle) {
      state.battle.tickDayEffects(dt);
    }

    World.renderFrame(dt);
  }

  function boot() {
    window.SVKQ.AssetLoader.init(state.settings.graphicsTier).then(function () {
      World.init(
        HUD.$("game-viewport"),
        function (slotId) {
          if (state.phase !== "day") return;
          state.planner.selectedSlotId = slotId;
          World.setSlotHighlight(slotId);
          refreshUI();
        },
        function (hoverInfo) {
          HUD.updateHoverTooltip(hoverInfo);
        }
      );
      var selectedTier=window.SVKQ.AssetLoader.getTier();
      var qualityControl=HUD.$("svkq-graphics");
      if(qualityControl)qualityControl.value=selectedTier;
      World.setGraphicsTier(selectedTier);
      if(selectedTier!=="low")World.setShadowsEnabled(state.settings.shadows !== false);
      state.planner = new window.SVKQ.CityPlanner();
      state.battle = new window.SVKQ.BattleEngine(state.planner);
      state.battle.spawnHero();
      World.setWarningFlags(CFG.WAVES[0]);
      bindEvents();

      window.SVKQ.App = {
        getState: function () { return state; },
        startNewCampaign: startNewCampaign,
        startWaveNight: startWaveNight
      };

      requestAnimationFrame(mainLoop);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
