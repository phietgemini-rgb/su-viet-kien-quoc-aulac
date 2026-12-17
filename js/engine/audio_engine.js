(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var ctx = null;
  var masterGain = null;
  var muted = false;
  var volume = 0.7;
  var bgmTimer = null;
  var currentPhase = "day";
  var pentatonic = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];
  var stepIdx = 0;

  function ensureCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, dur, type, gainVal, slideTo) {
    var ac = ensureCtx();
    if (!ac || muted) return;
    var now = ac.currentTime;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainVal || 0.14, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playBuild() {
    tone(220, 0.14, "triangle", 0.22, 330);
    setTimeout(function () { tone(392, 0.16, "sine", 0.18, 440); }, 70);
  }

  function playUpgrade() {
    tone(330, 0.14, "triangle", 0.22, 440);
    setTimeout(function () { tone(523.25, 0.24, "sine", 0.22, 659.25); }, 90);
  }

  function playHorn() {
    tone(146.83, 0.65, "sawtooth", 0.18, 164.81);
    setTimeout(function () { tone(110.0, 0.55, "triangle", 0.22, 98.0); }, 250);
  }

  function playArrow() {
    tone(780, 0.09, "triangle", 0.08, 320);
  }

  function playMagicCrossbow() {
    tone(660, 0.24, "sawtooth", 0.16, 280);
    setTimeout(function () { tone(880, 0.22, "triangle", 0.15, 420); }, 60);
  }

  function playBronzeDrum() {
    tone(98.0, 0.55, "sine", 0.34, 65.0);
    tone(196.0, 0.35, "triangle", 0.18, 130.0);
  }

  function playVictory() {
    var notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach(function (n, idx) {
      setTimeout(function () { tone(n, 0.38, "triangle", 0.22); }, idx * 140);
    });
  }

  function startLoop(phase) {
    currentPhase = phase || "day";
    if (bgmTimer) clearInterval(bgmTimer);
    bgmTimer = setInterval(function () {
      if (muted || !ctx || ctx.state !== "running") return;
      if (currentPhase === "day") {
        var f = pentatonic[(stepIdx * 2 + (stepIdx % 3)) % pentatonic.length];
        tone(f, 0.55, "sine", 0.055);
      } else {
        if (stepIdx % 2 === 0) {
          tone(82.4, 0.22, "sine", 0.08, 58.0);
        } else {
          tone(293.66, 0.25, "triangle", 0.04);
        }
      }
      stepIdx++;
    }, currentPhase === "day" ? 950 : 650);
  }

  function setMuted(val) {
    muted = !!val;
    if (masterGain && ctx) {
      masterGain.gain.setValueAtTime(muted ? 0 : volume, ctx.currentTime);
    }
    return muted;
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (masterGain && ctx && !muted) {
      masterGain.gain.setValueAtTime(volume, ctx.currentTime);
    }
  }

  window.SVKQ.Audio = {
    unlock: ensureCtx,
    playBuild: playBuild,
    playUpgrade: playUpgrade,
    playHorn: playHorn,
    playArrow: playArrow,
    playMagicCrossbow: playMagicCrossbow,
    playBronzeDrum: playBronzeDrum,
    playVictory: playVictory,
    startLoop: startLoop,
    setMuted: setMuted,
    setVolume: setVolume,
    isMuted: function () { return muted; }
  };
})();
