(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var ctx, master, music, timer, phase, nextBeat, tick;
  var volume = 0.7, muted = false, lastArrow = -1, lastTrap = -1, lastAlert = -10, lastClick = -1;
  var hidden = typeof document !== "undefined" && document.hidden;
  var dayScale = [146.83, 164.81, 185.0, 220, 246.94, 293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25];
  var nightScale = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440];
  // Tám ô nhịp, mỗi ô có tám móc đơn. Dấu gạch là khoảng nghỉ.
  var dayMelody = ["5-67-8--", "9--8-75-", "3-5---6-", "75------",
                   "8--9a-98", "7-65--3-", "2--35-6-", "5-------"];
  var nightMelody = ["0--3--5-", "0-0--1--", "2--5-32-", "0---3---",
                     "4-3--2--", "1--03--5", "3--2--1-", "0-------"];

  function applyVolume() {
    if (!master) return;
    var g = master.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(muted || hidden ? 0 : volume, t, 0.009);
  }

  function ensureCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = muted || hidden ? 0 : volume;
      // Giữ khoảng trống cho trống trận và loạt tên cùng lúc.
      var limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -11;
      limiter.knee.value = 8;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.16;
      master.connect(limiter);
      limiter.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(function () {});
    return ctx;
  }

  function note(bus, time, hz, dur, amp, type, endHz, rise) {
    var osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(hz, time);
    if (endHz) osc.frequency.exponentialRampToValueAtTime(endHz, time + dur);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(amp, time + (rise || 0.006));
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    env.gain.linearRampToValueAtTime(0, time + dur + 0.012);
    osc.connect(env);
    env.connect(bus);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  function pluck(bus, t, hz, amp) {
    note(bus, t, hz * 1.008, 1.05, amp, "triangle", hz);
    note(bus, t, hz * 2.004, 0.38, amp * 0.32);
    note(bus, t, hz * 3.012, 0.18, amp * 0.12);
  }

  function flute(t, hz) {
    note(music, t, hz * 0.991, 1.3, 0.024, "sine", hz * 1.01, 0.19);
    note(music, t, hz * 2.005, 0.86, 0.006, "sine", hz * 2, 0.14);
  }

  function drum(bus, t, amp) {
    note(bus, t, 147, 0.085, amp * 0.6, "triangle", 68);
    note(bus, t, 91, 0.68, amp, "sine", 59);
    note(bus, t, 212, 0.37, amp * 0.32, "sine", 169);
    note(bus, t, 687, 0.18, amp * 0.08, "triangle", 610);
  }

  function chime(t, hz, amp) {
    note(master, t, hz, 1.3, amp);
    note(master, t, hz * 2.71, 0.44, amp * 0.15);
    note(master, t, hz * 4.07, 0.21, amp * 0.07);
  }

  function score(t, step) {
    var bar = Math.floor(step / 8) % 8, beat = step % 8;
    var variation = Math.floor(step / 64) % 3;
    var isDay = phase === "day";
    var n = parseInt((isDay ? dayMelody : nightMelody)[bar][beat], 16);
    if (isDay) {
      if (beat === 0 || beat === 4) {
        var bass = [0,3,4,0,3,4,1,0][bar];
        pluck(music, t, dayScale[bass] * (beat ? 1 : 0.5), 0.035);
      }
      if (Number.isFinite(n)) {
        if (variation === 1 && beat === 0) flute(t, dayScale[n] * 2);
        else pluck(music, t, dayScale[n], 0.047);
      }
      if (variation !== 1 && beat === 3 && bar % 2 === 0) {
        flute(t, dayScale[[10,8,11,9][bar / 2]]);
      }
    } else {
      if (beat === 0 || beat === 4 || (beat === 7 && bar % 2)) {
        drum(music, t, beat === 0 ? 0.085 : 0.046);
      }
      if (beat === 2 || beat === 6) note(music, t, 447, 0.1, 0.019, "triangle", 288);
      if (Number.isFinite(n)) pluck(music, t, nightScale[n], 0.039);
      if (bar % 2 === 1 && beat === 0 && variation !== 2) flute(t, nightScale[8 - (bar - 1) / 2]);
    }
  }

  function schedule() {
    if (!ctx || muted || hidden || ctx.state !== "running") return;
    var now = ctx.currentTime;
    if (nextBeat < now) nextBeat = now + 0.025;
    while (nextBeat < now + 0.18) {
      score(nextBeat, tick++);
      nextBeat += phase === "day" ? 0.375 : 0.25;
    }
  }

  function stopLoop() {
    clearInterval(timer);
    timer = null;
    if (!music) return;
    var old = music;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.045);
    music = null;
    setTimeout(function () { old.disconnect(); }, 350);
  }

  function startLoop(newPhase) {
    stopLoop();
    if (!ensureCtx()) return;
    phase = newPhase === "night" ? "night" : "day";
    music = ctx.createGain();
    music.connect(master);
    tick = 0;
    nextBeat = ctx.currentTime + (phase === "night" ? 0.45 : 0.05);
    schedule();
    timer = setInterval(schedule, 90);
  }

  function effect(fn) {
    return function () {
      if (!muted && !hidden && volume > 0 && ensureCtx() && ctx.state === "running") fn(ctx.currentTime);
    };
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", function () {
      hidden = document.hidden;
      applyVolume();
    });
  }

  window.SVKQ.Audio = {
    unlock: ensureCtx,
    playBuild: effect(function (t) {
      note(master, t, 270, 0.12, 0.13, "triangle", 124);
      pluck(master, t + 0.075, 392, 0.12);
    }),
    playUpgrade: effect(function (t) {
      pluck(master, t, 293.66, 0.12);
      pluck(master, t + 0.08, 440, 0.12);
      chime(t + 0.16, 587.33, 0.095);
    }),
    playReward: effect(function (t) {
      [440, 587.33, 739.99, 880].forEach(function (f, i) { chime(t + i * 0.09, f, 0.086); });
    }),
    playHorn: effect(function (t) {
      drum(master, t, 0.21);
      note(master, t, 138, 0.89, 0.16, "triangle", 147, 0.09);
      note(master, t + 0.15, 218, 1.03, 0.118, "triangle", 220, 0.13);
      note(master, t + 0.18, 439, 1.12, 0.043, "sine", 442, 0.15);
    }),
    playArrow: effect(function (t) {
      if (t - lastArrow < 0.082) return;
      lastArrow = t;
      note(master, t, 810 + Math.random() * 100, 0.105, 0.044, "triangle", 230);
      note(master, t, 154, 0.09, 0.04, "sine", 94);
    }),
    playMagicCrossbow: effect(function (t) {
      // Tiếng lẫy đồng nảy + chùm 12 mũi tên rít gió + ngân đồng Đông Sơn
      note(master, t, 185, 0.09, 0.14, "square", 72);
      note(master, t + 0.02, 310, 0.18, 0.12, "triangle", 1320);
      note(master, t + 0.08, 1080, 0.45, 0.115, "triangle", 160);
      note(master, t + 0.12, 740, 0.32, 0.06, "sawtooth", 210);
      chime(t + 0.14, 880, 0.07);
      chime(t + 0.19, 1174.66, 0.045);
    }),
    playTrapHit: effect(function (t) {
      if (t - lastTrap < 0.24) return;
      lastTrap = t;
      note(master, t, 420 + Math.random() * 90, 0.075, 0.055, "sawtooth", 140);
    }),
    playCollapse: effect(function (t) {
      drum(master, t, 0.24);
      note(master, t, 125, 0.46, 0.18, "sawtooth", 42);
      note(master, t + 0.05, 290, 0.24, 0.07, "triangle", 95);
    }),
    playAlert: effect(function (t) {
      if (t - lastAlert < 5.5) return;
      lastAlert = t;
      note(master, t, 523.25, 0.18, 0.09, "triangle", 493.88);
      note(master, t + 0.18, 392, 0.26, 0.10, "triangle", 349.23);
    }),
    playUiClick: effect(function (t) {
      if (t - lastClick < 0.05) return;
      lastClick = t;
      note(master, t, 660, 0.055, 0.045, "sine", 880);
    }),
    playBronzeDrum: effect(function (t) {
      drum(master, t, 0.28);
      drum(master, t + 0.16, 0.145);
      chime(t, 294, 0.075);
    }),
    playVictory: effect(function (t) {
      [293.66, 369.99, 440, 587.33, 739.99, 880].forEach(function (hz, i) {
        pluck(master, t + i * 0.14, hz, 0.14);
      });
      drum(master, t + 0.7, 0.22);
      chime(t + 0.7, 587.33, 0.12);
    }),
    startLoop: startLoop,
    stopLoop: stopLoop,
    setMuted: function (v) { muted = !!v; applyVolume(); return muted; },
    setVolume: function (v) {
      if (!Number.isFinite(Number(v))) return;
      volume = Math.max(0, Math.min(1, Number(v)));
      applyVolume();
    },
    isMuted: function () { return muted; }
  };
})();
