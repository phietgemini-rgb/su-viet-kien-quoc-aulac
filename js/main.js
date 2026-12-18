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
    if(state.phase==="day")checkpoint();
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

  var $=HUD.$, cmd=window.SVKQ.Command, campaign=window.SVKQ.Campaign;
  var lastDay=null;
  function checkpoint() {
    if(state.phase!=="day")return;
    lastDay=campaign.snapshot(state);
    if(!Storage.saveSlot(0,lastDay)) HUD.showToast("Không thể tự lưu. Kiểm tra dung lượng trình duyệt.");
  }
  function cover() {
    if(state.phase==="day")checkpoint();
    state.phase="title";
    state.battle.clearBattleMeshes();
    state.battle.spawnHero();
    state.planner.reset();
    state.battle.keys={};
    ["hud-top","hud-bottom","modal-gameover","modal-pause","modal-save","toast-banner"].forEach(cmd.hide);
    World.setTimePhase(false);
    World.setSlotHighlight(null);
    World.setWarningFlags(null);
    World.setCameraView(-10,2.5,1,.51,.44,53);
    World.setVisualPreset("dawn",true);
    World.setAutoOrbit(false);
    // Mô hình trưng bày không tính vào công trình của người chơi.
    $("layout").onchange=()=>{
      const dot=$("layout").value==="dot";
      Object.entries(window.SVKQ.Dot.slots).forEach(([id,type])=>World.setBuildingMesh(id,dot?type:null,1));
    };
    $("layout").onchange();
    Audio.stopLoop();
    const record=Storage.loadSlot(0)?.payload;
    $("btn-resume").classList.toggle("hidden",!record);
    if(record)$("btn-resume").textContent="Tiếp tục　·　Đợt "+record.waveIndex+"　→";
    $("btn-new-game").disabled=false;
    $("btn-new-game").textContent=record?"Chiến dịch mới":"Khởi binh　→";
    $("screen-title").classList.remove("hidden");
  }
  function begin(record) {
    Audio.unlock();
    state.battle.clearBattleMeshes();
    if(record){
      state.planner.importState(record.planner);
      if(!record.version)Object.values(state.planner.buildings).forEach(b=>{if(b.hp<=0)b.hp=b.maxHp;});
    }else state.planner.reset();
    campaign.setup(state,record?record.mode:state.newMode,record);
    state.battle.spawnHero();
    $("btn-speed").textContent="1x";
    state.followHero=true;$("btn-follow-cam").classList.add("active");
    ["modal-pause","modal-save","modal-gameover","toast-banner"].forEach(cmd.hide);
    enterDayPhase();
  }
  function startNewCampaign() {
    if(Storage.loadSlot(0) && !confirm("Bắt đầu chiến dịch mới sẽ thay mốc tự lưu. Ba hồ sơ lưu tay vẫn được giữ. Tiếp tục?"))return;
    begin(null);
  }
  function enterDayPhase() {
    state.phase = "day";
    for(const k of ["skillQCd","skillECd","skillRCd"])state.battle.hero[k]=0;
    World.setCameraView(...window.SVKQ.Dot.view);
    World.setSlotHighlight(null);
    $("svkq-camera").value="overview";
    $("tactical-minimap").title="Bấm để chọn vị trí xây dựng trên sa bàn";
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
    if (state.phase !== "day" || cmd.blocked()) return;
    checkpoint();
    accTime=0;
    state.battle.keys={};
    if(state.followHero)World.setCameraView(0,0,-4,0,.91,65);else World.setCameraView(...window.SVKQ.Dot.view);
    $("svkq-camera").value=state.followHero?"hero":"overview";
    $("tactical-minimap").title="Bấm vào bản đồ để quan sát khu vực. C để bám tướng.";
    Audio.unlock();
    Audio.playHorn();
    state.phase = "night";
    state.planner.selectedSlotId = null;
    World.setSlotHighlight(null);
    World.setTimePhase(true);
    Audio.startLoop("night");

    var waveDef = CFG.WAVES[Math.min(state.waveIndex - 1, CFG.WAVES.length - 1)];
    state.rally=0;
    state.battle.startWave(waveDef, function (won) {
      if (won) {
        var result=campaign.evaluate(state,waveDef);
        if (state.waveIndex >= CFG.WAVES.length) {
          Audio.playVictory();
          showGameOver(true);
          return;
        }
        var reward={...waveDef.reward,bronze:waveDef.reward.bronze+result.bonus};
        var gained = state.planner.collectDailyIncomeAndRepair(reward);
        state.phase="reward";
        Audio.stopLoop();
        Audio.playReward();
        cmd.report(state,result,gained,function(){
          state.waveIndex++;
          enterDayPhase();
        });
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
    Audio.stopLoop();
    $("retry-loss").classList.toggle("hidden",victory);
    if(victory)Storage.clearAuto();
    cmd.hide("hud-bottom");
    cmd.hide("hud-top");
    World.setAutoOrbit(true);
    World.setFollowTarget(null);
    HUD.$("gameover-title").textContent = victory ? "CHIẾN THẮNG LỊCH SỬ CỔ LOA!" : "THÀNH CỔ LOA THẤT THỦ";
    HUD.$("gameover-desc").textContent = victory
      ? "Chúc mừng! Bạn đã cùng An Dương Vương và Cao Lỗ bảo vệ vững chắc kinh đô Âu Lạc qua cả " + CFG.WAVES.length + " đợt công thành."
      : "Điện An Dương Vương đã sụp đổ ở Đợt " + state.waveIndex + ". Hãy bố trí lại Tháp Nỏ và Cổng Thành!";
    HUD.$("gameover-stats").innerHTML =
      campaign.modes[state.mode].name+"　·　★ "+state.stats.stars+" / "+CFG.WAVES.length*3+"<br/>"+
      "Quân địch đã hạ trong các đợt thắng: "+state.stats.defeated+"<br/>"+
      "Đợt đã vượt: <strong>" + state.stats.wavesCleared + " / " + CFG.WAVES.length + "</strong><br/>" +
      "Số công trình đã kiến thiết: <strong>" + state.stats.totalBuilt + "</strong><br/>" +
      "Kho dự trữ cuối trận: 🌾 " + state.planner.resources.rice + " • 🪙 " + state.planner.resources.bronze + " • 🪵 " + state.planner.resources.wood;
    HUD.$("modal-gameover").classList.remove("hidden");
  }

  function openSaveModal() {
    if(cmd.blocked())return;
    $("save-info").textContent=state.phase==="night"?"Đang tạm dừng. Lưu trong đêm sẽ ghi lại bố phòng ngay trước khi xuất chiến.":state.phase==="title"?"Chọn hồ sơ đã lưu để vào lại chiến dịch.":"Ba hồ sơ lưu tay độc lập với mốc tự lưu.";
    HUD.renderSaveSlots(function (slotIdx) {
      if(state.phase==="title")return;
      var ok=Storage.saveSlot(slotIdx,state.phase==="night"?lastDay:campaign.snapshot(state));
      cmd.hide("modal-save");
      openSaveModal();
      HUD.showToast(ok?"Đã lưu hồ sơ "+slotIdx:"Không thể lưu hồ sơ");
    },function(slotIdx){
      var rec=Storage.loadSlot(slotIdx);
      if(!rec?.payload)return;
      if(state.phase!=="title" && !confirm("Thay chiến dịch hiện tại bằng hồ sơ "+slotIdx+"?"))return;
      begin(rec.payload);
      HUD.showToast("Đã nạp hồ sơ "+slotIdx);
    });
    cmd.open("modal-save");
  }
  function pause() {
    if(cmd.visible("modal-pause")){cmd.hide("modal-pause");return;}
    if(cmd.blocked()||!["day","night"].includes(state.phase))return;
    $("retry").classList.toggle("hidden",state.phase!=="night");
    $("pause-note").textContent=state.phase==="day"?"Đã ghi nhớ cách bố phòng hiện tại.":"Khi quay lại từ màn hình chính, đợt này sẽ bắt đầu lại từ lúc bố phòng.";
    cmd.open("modal-pause");
  }
  function bindEvents() {
    cmd.bind(state);
    $("btn-resume").onclick=()=>{var rec=Storage.loadSlot(0);if(rec?.payload)begin(rec.payload);};
    $("svkq-camera").addEventListener("change",e=>e.target.blur());
    $("svkq-graphics").addEventListener("change",e=>e.target.blur());
    $("btn-skill-r").onclick=()=>state.battle.triggerSkillR();
    $("btn-pause").onclick=$("play-on").onclick=pause;
    $("retry").onclick=$("retry-loss").onclick=()=>{if(lastDay)begin(lastDay);};
    $("retreat").onclick=cover;
    window.addEventListener("blur",()=>{state.battle.keys={};});
    document.addEventListener("visibilitychange",()=>{if(document.hidden && state.phase==="night"&&!cmd.blocked())pause();});
    HUD.$("btn-new-game").onclick = startNewCampaign;
    HUD.$("btn-continue-game").onclick = openSaveModal;
    HUD.$("btn-open-codex-title").onclick = function () {
      HUD.renderCodex();
      cmd.open("modal-codex");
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
      if(state.followHero)World.setCameraView(state.battle.hero.x,1,state.battle.hero.z,.1,.78,55);
      World.setFollowTarget(state.followHero ? state.battle.hero : null);
      $("svkq-camera").value=state.followHero?"hero":"";
    };
    HUD.$("btn-codex").onclick = function () {
      HUD.renderCodex();
      cmd.open("modal-codex");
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

    HUD.$("btn-restart-game").onclick = function(){
      state.newMode=state.mode;
      $("layout").value=state.layout;
      $("modes").querySelector('[data-mode="'+state.mode+'"]').click();
      startNewCampaign();
    };
    HUD.$("btn-back-title").onclick = cover;

    HUD.$("chk-shadows").checked = state.settings.shadows !== false;
    HUD.$("chk-shadows").onchange = function (e) {
      state.settings.shadows = e.target.checked;
      World.setShadowsEnabled(window.SVKQ.AssetLoader.getTier()!=="low" && state.settings.shadows);
      Storage.saveSettings(state.settings);
    };
    HUD.$("rng-volume").value = Math.round((state.settings.volume ?? 0.7) * 100);
    Audio.setVolume(state.settings.volume ?? 0.7);
    HUD.$("rng-volume").oninput = function (e) {
      state.settings.volume = Number(e.target.value) / 100;
      Audio.setVolume(state.settings.volume);
      Storage.saveSettings(state.settings);
    };

    window.addEventListener("keydown", function (e) {
      if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
      const code=e.code;
      if(cmd.blocked()){
        if(code==="Escape"||code==="KeyB"&&cmd.visible("modal-codex")||code==="KeyP"&&cmd.visible("modal-pause")){
          ["modal-save","modal-codex","modal-pause","modal-plan"].forEach(cmd.hide);
          e.preventDefault();
        }
        return;
      }
      if(!["day","night"].includes(state.phase))return;
      if(e.target.matches("input,select"))return;
      state.battle.keys[code]=true;
      if(code==="Space"){
        e.preventDefault();
        if(state.phase==="day")startWaveNight();
      }else if(code==="KeyP")pause();
      else if(code==="KeyC")$("btn-follow-cam").click();
      else if(code==="KeyB")$("btn-codex").click();
      else if(code==="KeyM")$("btn-audio").click();
      else if(code==="Escape")openSaveModal();
      else if(state.phase==="night"&&/^Digit[1-5]$/.test(code))cmd.rally(state,+code.slice(-1));
      else if(code==="KeyG" || code==="Enter"&&e.target.id==="tactical-minimap")cmd.plan(state);
      else if(state.phase==="night"&&["KeyQ","KeyE","KeyR"].includes(code))state.battle["triggerSkill"+code.slice(-1)]();
    });

    window.addEventListener("keyup", function (e) {
      if (state.battle) state.battle.keys[e.code] = false;
    });
  }

  function mainLoop(now) {
    requestAnimationFrame(mainLoop);
    var dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (cmd.blocked()) {cmd.clearMarkers(); return;}
    if (state.phase === "night" && state.battle) {
      accTime += dt * state.battleSpeed;
      var steps = 0;
      while (state.phase==="night" && accTime >= FIXED_DT && steps < 6) {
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
    cmd.markers(state);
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
        refreshUI:refreshUI,
        startNewCampaign: startNewCampaign,
        startWaveNight: startWaveNight
      };

      cover();
      requestAnimationFrame(mainLoop);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
