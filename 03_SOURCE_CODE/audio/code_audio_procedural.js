/**
 * ============================================================================
 * SU_VIET_KIEN_QUOC_AULAC — Chương I: Âu Lạc (Thành Cổ Loa & Nỏ Thần)
 * Task ID    : VO26 (03_SOURCE_CODE/audio/code_audio_procedural.js)
 * Namespace  : window.SVKQ_AUDIO_EXT (ES6 Module + Global Bridge)
 * Spec Ref   : 01_DATA_REFS/specs/audio_sfx_spec.json (PG04)
 * Policy     : 100% Procedural Web Audio API — Zero External MP3/WAV Files
 * ============================================================================
 */

const AUDIO_SPEC_CONSTANTS = Object.freeze({
  version: '2.0.0',
  project: 'SU_VIET_KIEN_QUOC_AULAC',
  chapter: 'CH01_AULAC_COLOA',
  taskId: 'VO26',
  busDefaults: {
    master: 0.9,
    music_pentatonic: 0.58,
    sfx_combat: 0.82,
    sfx_buildings_ui: 0.76,
    ambience_coloa: 0.44
  },
  voiceLimits: {
    maxTotalVoices: 44,
    maxSfxVoices: 32,
    maxMusicVoices: 12,
    sameCueCooldownMs: 22,
    maxConcurrentIdentical: 5
  },
  spatial: {
    mapWidthM: 240.0,
    mapHeightM: 240.0,
    cameraOffsetY: 38.0,
    refDistanceM: 28.0,
    maxDistanceM: 165.0,
    rolloffFactor: 1.15,
    panClamp: 0.82,
    nearDistM: 25.0,
    nearCutoffHz: 18000.0,
    farDistM: 150.0,
    farCutoffHz: 2600.0
  },
  scales: {
    SCALE_BAC_KIEN_QUOC: {
      nameVi: 'Thang Ngũ Cung Điệu Bắc — Bình Minh & Kiến Quốc Cổ Loa',
      oct2: [73.42, 82.59, 97.89, 110.12, 123.89],
      oct3: [146.83, 165.19, 195.78, 220.25, 247.78],
      oct4: [293.66, 330.37, 391.55, 440.5, 495.56],
      oct5: [587.33, 660.75, 783.1, 881.0, 991.12]
    },
    SCALE_NAM_HOANG_HON_BAO_DONG: {
      nameVi: 'Thang Ngũ Cung Điệu Nam / Oán Trầm — Hoàng Hôn Báo Động',
      oct2: [73.42, 88.1, 97.89, 110.12, 132.15],
      oct3: [146.83, 176.2, 195.78, 220.25, 264.3],
      oct4: [293.66, 352.4, 391.55, 440.5, 528.6],
      oct5: [587.33, 704.79, 783.1, 881.0, 1057.2]
    },
    SCALE_CHIEN_TRAN_DONG_SON: {
      nameVi: 'Thang Ngũ Cung Chiến Trận Đông Sơn — Đêm Thủ Thành & Thủy Bộ Hợp Kích',
      oct2: [73.42, 80.09, 97.89, 110.12, 117.47],
      oct3: [146.83, 160.18, 195.78, 220.25, 234.93],
      oct4: [293.66, 320.36, 391.55, 440.5, 469.86],
      oct5: [587.33, 640.72, 783.1, 881.0, 939.73]
    }
  },
  reverbConfigs: {
    IR_OPEN_RIVER_VALLEY: {
      durationSec: 1.35,
      preDelayMs: 18.0,
      decayExponent: 3.4,
      lowpassHz: 3800.0,
      highpassHz: 110.0,
      tapsMs: [19.0, 37.0, 61.0, 94.0]
    },
    IR_COURTYARD_RAMMED_EARTH: {
      durationSec: 1.75,
      preDelayMs: 26.0,
      decayExponent: 3.1,
      lowpassHz: 2900.0,
      highpassHz: 95.0,
      tapsMs: [14.0, 29.0, 48.0, 79.0, 118.0]
    },
    IR_BRONZE_SHRINE_RESONANCE: {
      durationSec: 2.6,
      preDelayMs: 34.0,
      decayExponent: 2.6,
      lowpassHz: 4400.0,
      highpassHz: 75.0,
      tapsMs: [22.0, 46.0, 73.0, 112.0, 164.0]
    }
  },
  drumPatterns16: {
    PATTERN_DAWN_CEREMONY: {
      bpm: 76,
      center: [1.0, 0, 0, 0, 0, 0, 0.65, 0, 0.85, 0, 0, 0, 0, 0, 0, 0],
      mid:    [0, 0, 0, 0, 0.55, 0, 0, 0, 0, 0, 0, 0, 0.6, 0, 0.45, 0],
      rim:    [0, 0, 0.35, 0, 0, 0, 0, 0, 0, 0, 0.35, 0, 0, 0, 0, 0.4]
    },
    PATTERN_NIGHT_DEFENSE_MARCH: {
      bpm: 118,
      center: [0.95, 0, 0, 0, 0, 0, 0.75, 0, 0.9, 0, 0, 0, 0.7, 0, 0, 0],
      mid:    [0, 0, 0.55, 0, 0.8, 0, 0, 0.5, 0, 0, 0.6, 0, 0, 0, 0.75, 0.55],
      rim:    [0, 0, 0.45, 0, 0, 0.4, 0, 0, 0, 0.45, 0, 0.4, 0, 0.5, 0, 0.65]
    },
    PATTERN_SIEGE_ESCALATION: {
      bpm: 136,
      center: [1.0, 0, 0, 0.72, 0, 0, 0.88, 0, 0.95, 0, 0, 0.72, 0.85, 0, 0.78, 0],
      mid:    [0, 0.52, 0.7, 0, 0.82, 0.5, 0, 0.68, 0, 0.55, 0.74, 0, 0, 0.65, 0, 0.8],
      rim:    [0.6, 0, 0.55, 0, 0.75, 0, 0.55, 0.5, 0.6, 0, 0.55, 0, 0.8, 0.55, 0.7, 0.85]
    },
    PATTERN_BOSS_TRIEU_DA_FINAL_STAND: {
      bpm: 152,
      center: [1.0, 0, 0.78, 0, 0.92, 0, 0.82, 0, 1.0, 0, 0.76, 0.84, 0.95, 0, 0.88, 0.92],
      mid:    [0, 0.68, 0, 0.76, 0, 0.72, 0, 0.84, 0, 0.7, 0, 0, 0, 0.82, 0.76, 0],
      rim:    [0.85, 0.55, 0.75, 0.55, 0.85, 0.55, 0.75, 0.65, 0.9, 0.6, 0.8, 0.65, 0.95, 0.75, 0.85, 0.95]
    }
  },
  bgmTracks: {
    BGM_DAY_BUILD_PEACEFUL_COLOA: {
      trackId: 'BGM_DAY_BUILD_PEACEFUL_COLOA',
      scaleRef: 'SCALE_BAC_KIEN_QUOC',
      bpm: 84,
      loopBeats: 16.0,
      leadInstrument: 'INST_SAO_TRUC_DONG_SON',
      accompanimentInstrument: 'INST_DAN_DA_CO_LOA',
      bassInstrument: 'INST_CONG_CHIENG_DONG_TRAM',
      drumPatternRef: null,
      leadEvents: [
        { beat: 0.0, dur: 1.5, freq: 293.66, vel: 0.76, ornament: 'none' },
        { beat: 1.5, dur: 0.5, freq: 329.63, vel: 0.72, ornament: 'grace_up' },
        { beat: 2.0, dur: 2.0, freq: 392.0,  vel: 0.82, ornament: 'vibrato_bac' },
        { beat: 4.0, dur: 1.0, freq: 440.0,  vel: 0.80, ornament: 'none' },
        { beat: 5.0, dur: 1.0, freq: 493.88, vel: 0.78, ornament: 'vibrato_bac' },
        { beat: 6.0, dur: 2.0, freq: 440.0,  vel: 0.84, ornament: 'glide_down' },
        { beat: 8.0, dur: 1.5, freq: 392.0,  vel: 0.78, ornament: 'vibrato_bac' },
        { beat: 9.5, dur: 0.5, freq: 440.0,  vel: 0.74, ornament: 'none' },
        { beat: 10.0, dur: 1.5, freq: 329.63, vel: 0.76, ornament: 'none' },
        { beat: 11.5, dur: 0.5, freq: 392.0, vel: 0.72, ornament: 'none' },
        { beat: 12.0, dur: 3.5, freq: 293.66, vel: 0.84, ornament: 'sustain_warm' }
      ],
      ostinatoEvents: [
        { beat: 0.0, dur: 1.0, freq: 293.66, vel: 0.52 },
        { beat: 1.0, dur: 1.0, freq: 440.0,  vel: 0.48 },
        { beat: 2.0, dur: 1.0, freq: 392.0,  vel: 0.50 },
        { beat: 3.0, dur: 1.0, freq: 329.63, vel: 0.45 },
        { beat: 4.0, dur: 1.0, freq: 293.66, vel: 0.52 },
        { beat: 5.0, dur: 1.0, freq: 440.0,  vel: 0.48 },
        { beat: 6.0, dur: 1.0, freq: 493.88, vel: 0.50 },
        { beat: 7.0, dur: 1.0, freq: 440.0,  vel: 0.46 },
        { beat: 8.0, dur: 1.0, freq: 392.0,  vel: 0.52 },
        { beat: 9.0, dur: 1.0, freq: 587.33, vel: 0.48 },
        { beat: 10.0, dur: 1.0, freq: 440.0, vel: 0.50 },
        { beat: 11.0, dur: 1.0, freq: 329.63, vel: 0.45 },
        { beat: 12.0, dur: 2.0, freq: 293.66, vel: 0.55 },
        { beat: 14.0, dur: 2.0, freq: 220.0, vel: 0.50 }
      ],
      bassEvents: [
        { beat: 0.0, dur: 4.0, freq: 73.42, vel: 0.65 },
        { beat: 8.0, dur: 4.0, freq: 98.0,  vel: 0.60 },
        { beat: 12.0, dur: 4.0, freq: 73.42, vel: 0.68 }
      ]
    },
    BGM_DUSK_PRE_WAVE_TENSION: {
      trackId: 'BGM_DUSK_PRE_WAVE_TENSION',
      scaleRef: 'SCALE_NAM_HOANG_HON_BAO_DONG',
      bpm: 96,
      loopBeats: 8.0,
      leadInstrument: 'INST_DAN_BAU_MONOCHORD',
      accompanimentInstrument: null,
      bassInstrument: 'INST_CONG_CHIENG_DONG_TRAM',
      drumPatternRef: 'PATTERN_DAWN_CEREMONY',
      leadEvents: [
        { beat: 0.0, dur: 2.0, freq: 293.66, vel: 0.74, ornament: 'scoop_up' },
        { beat: 2.0, dur: 1.5, freq: 353.7,  vel: 0.78, ornament: 'vibrato_oan' },
        { beat: 3.5, dur: 0.5, freq: 392.0,  vel: 0.75, ornament: 'none' },
        { beat: 4.0, dur: 2.0, freq: 440.0,  vel: 0.80, ornament: 'vibrato_oan' },
        { beat: 6.0, dur: 1.0, freq: 261.63, vel: 0.72, ornament: 'none' },
        { beat: 7.0, dur: 1.0, freq: 293.66, vel: 0.78, ornament: 'sustain' }
      ],
      ostinatoEvents: [],
      bassEvents: [
        { beat: 0.0, dur: 4.0, freq: 73.42, vel: 0.62 },
        { beat: 4.0, dur: 4.0, freq: 110.12, vel: 0.58 }
      ]
    },
    BGM_NIGHT_COMBAT_SPIRAL_WALLS: {
      trackId: 'BGM_NIGHT_COMBAT_SPIRAL_WALLS',
      scaleRef: 'SCALE_CHIEN_TRAN_DONG_SON',
      bpm: 124,
      loopBeats: 16.0,
      leadInstrument: 'INST_SAO_TRUC_DONG_SON',
      accompanimentInstrument: 'INST_DAN_DA_CO_LOA',
      bassInstrument: 'INST_CONG_CHIENG_DONG_TRAM',
      drumPatternRef: 'PATTERN_NIGHT_DEFENSE_MARCH',
      escalationDrumPatternRef: 'PATTERN_SIEGE_ESCALATION',
      leadEvents: [
        { beat: 0.0,  dur: 1.0, freq: 293.66, vel: 0.86, ornament: 'staccato' },
        { beat: 1.0,  dur: 1.0, freq: 392.0,  vel: 0.88, ornament: 'staccato' },
        { beat: 2.0,  dur: 1.5, freq: 440.0,  vel: 0.92, ornament: 'vibrato_fast' },
        { beat: 3.5,  dur: 0.5, freq: 466.16, vel: 0.88, ornament: 'none' },
        { beat: 4.0,  dur: 2.0, freq: 440.0,  vel: 0.90, ornament: 'none' },
        { beat: 6.0,  dur: 1.0, freq: 392.0,  vel: 0.86, ornament: 'none' },
        { beat: 7.0,  dur: 1.0, freq: 320.38, vel: 0.84, ornament: 'micro_bend' },
        { beat: 8.0,  dur: 1.5, freq: 293.66, vel: 0.90, ornament: 'none' },
        { beat: 9.5,  dur: 0.5, freq: 392.0,  vel: 0.86, ornament: 'none' },
        { beat: 10.0, dur: 1.5, freq: 440.0,  vel: 0.92, ornament: 'none' },
        { beat: 11.5, dur: 0.5, freq: 587.33, vel: 0.94, ornament: 'accent' },
        { beat: 12.0, dur: 2.0, freq: 440.0,  vel: 0.90, ornament: 'vibrato_fast' },
        { beat: 14.0, dur: 2.0, freq: 392.0,  vel: 0.88, ornament: 'glide_to_root' }
      ],
      ostinatoEvents: [
        { beat: 0.0, dur: 0.5, freq: 146.83, vel: 0.58 },
        { beat: 1.0, dur: 0.5, freq: 220.0,  vel: 0.52 },
        { beat: 2.0, dur: 0.5, freq: 196.0,  vel: 0.55 },
        { beat: 3.0, dur: 0.5, freq: 233.08, vel: 0.54 },
        { beat: 4.0, dur: 0.5, freq: 146.83, vel: 0.58 },
        { beat: 5.0, dur: 0.5, freq: 220.0,  vel: 0.52 },
        { beat: 6.0, dur: 0.5, freq: 196.0,  vel: 0.55 },
        { beat: 7.0, dur: 0.5, freq: 160.18, vel: 0.52 },
        { beat: 8.0, dur: 0.5, freq: 146.83, vel: 0.60 },
        { beat: 9.0, dur: 0.5, freq: 196.0,  vel: 0.54 },
        { beat: 10.0, dur: 0.5, freq: 220.0, vel: 0.58 },
        { beat: 11.0, dur: 0.5, freq: 293.66, vel: 0.56 },
        { beat: 12.0, dur: 0.5, freq: 220.0, vel: 0.58 },
        { beat: 14.0, dur: 0.5, freq: 196.0, vel: 0.54 }
      ],
      bassEvents: [
        { beat: 0.0, dur: 4.0, freq: 73.42, vel: 0.72 },
        { beat: 4.0, dur: 4.0, freq: 110.0, vel: 0.68 },
        { beat: 8.0, dur: 4.0, freq: 98.0,  vel: 0.70 },
        { beat: 12.0, dur: 4.0, freq: 73.42, vel: 0.74 }
      ]
    },
    BGM_WAVE6_BOSS_FINAL_SIEGE: {
      trackId: 'BGM_WAVE6_BOSS_FINAL_SIEGE',
      scaleRef: 'SCALE_CHIEN_TRAN_DONG_SON',
      bpm: 152,
      loopBeats: 16.0,
      leadInstrument: 'INST_SAO_TRUC_DONG_SON',
      accompanimentInstrument: 'INST_DAN_DA_CO_LOA',
      bassInstrument: 'INST_CONG_CHIENG_DONG_TRAM',
      drumPatternRef: 'PATTERN_BOSS_TRIEU_DA_FINAL_STAND',
      hornReinforcement: 'HORN_AULAC_BUFFALO_CONCH_START_NIGHT',
      leadEvents: [
        { beat: 0.0,  dur: 0.75, freq: 587.33, vel: 0.96, ornament: 'accent' },
        { beat: 0.75, dur: 0.75, freq: 440.0,  vel: 0.92, ornament: 'staccato' },
        { beat: 1.5,  dur: 0.5,  freq: 466.16, vel: 0.94, ornament: 'none' },
        { beat: 2.0,  dur: 2.0,  freq: 440.0,  vel: 0.96, ornament: 'vibrato_fast' },
        { beat: 4.0,  dur: 0.75, freq: 392.0,  vel: 0.92, ornament: 'staccato' },
        { beat: 4.75, dur: 0.75, freq: 440.0,  vel: 0.94, ornament: 'staccato' },
        { beat: 5.5,  dur: 0.5,  freq: 587.33, vel: 0.98, ornament: 'accent' },
        { beat: 6.0,  dur: 2.0,  freq: 640.76, vel: 0.96, ornament: 'micro_bend' },
        { beat: 8.0,  dur: 1.0,  freq: 587.33, vel: 0.96, ornament: 'accent' },
        { beat: 9.0,  dur: 1.0,  freq: 466.16, vel: 0.92, ornament: 'none' },
        { beat: 10.0, dur: 1.0,  freq: 440.0,  vel: 0.94, ornament: 'none' },
        { beat: 11.0, dur: 1.0,  freq: 392.0,  vel: 0.92, ornament: 'none' },
        { beat: 12.0, dur: 4.0,  freq: 587.33, vel: 1.00, ornament: 'heroic_trill' }
      ],
      ostinatoEvents: [
        { beat: 0.0, dur: 0.5, freq: 293.66, vel: 0.66 },
        { beat: 1.0, dur: 0.5, freq: 220.0,  vel: 0.62 },
        { beat: 2.0, dur: 0.5, freq: 233.08, vel: 0.64 },
        { beat: 3.0, dur: 0.5, freq: 220.0,  vel: 0.60 },
        { beat: 4.0, dur: 0.5, freq: 196.0,  vel: 0.64 },
        { beat: 5.0, dur: 0.5, freq: 220.0,  vel: 0.62 },
        { beat: 6.0, dur: 0.5, freq: 320.36, vel: 0.66 },
        { beat: 8.0, dur: 0.5, freq: 293.66, vel: 0.68 },
        { beat: 10.0, dur: 0.5, freq: 220.0, vel: 0.64 },
        { beat: 12.0, dur: 0.5, freq: 293.66, vel: 0.70 }
      ],
      bassEvents: [
        { beat: 0.0, dur: 4.0, freq: 73.42, vel: 0.82 },
        { beat: 4.0, dur: 4.0, freq: 116.54, vel: 0.78 },
        { beat: 8.0, dur: 4.0, freq: 110.0, vel: 0.80 },
        { beat: 12.0, dur: 4.0, freq: 73.42, vel: 0.86 }
      ]
    }
  }
});

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function dbToLinear(db) {
  return Math.pow(10.0, db / 20.0);
}

function centsToRatio(cents) {
  return Math.pow(2.0, cents / 1200.0);
}

function createDistortionCurve(drive = 2.4, samples = 512) {
  const curve = new Float32Array(samples);
  const k = Math.max(0.5, drive) * 18.0;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2.0) / samples - 1.0;
    curve[i] = ((3.0 + k) * x * 20.0 * (Math.PI / 180.0)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

class ProceduralAudioEngineAuLac {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.muted = false;
    this.buses = {};
    this.reverbConvolvers = {};
    this.activeReverbId = 'IR_OPEN_RIVER_VALLEY';
    this.noiseBuffers = {};
    this.distortionCurves = {};

    // Listener state (2.5D isometric camera projection on 240x240m Co Loa map)
    this.listenerPos = { x: 0.0, y: AUDIO_SPEC_CONSTANTS.spatial.cameraOffsetY, z: 0.0 };

    // Voice pool & cooldown tracking
    this.activeVoices = 0;
    this.cueLastTriggerMs = new Map();
    this.cueActiveCount = new Map();

    // Adaptive BGM Sequencer state
    this.bgmState = {
      playing: false,
      currentTrackId: null,
      escalated: false,
      timerHandle: null,
      nextStepTime: 0,
      stepIndex: 0,
      lookaheadMs: 25,
      scheduleAheadSec: 0.12,
      hornReinforceCounter: 0
    };

    // Ambient soundscape state
    this.ambientState = {
      currentPresetId: null,
      activeNodes: [],
      periodicTimers: []
    };
  }

  /**
   * Khởi tạo Web AudioContext (gọi trong sự kiện tương tác đầu tiên của người chơi hoặc truyền customCtx để test)
   */
  init(customAudioContext = null) {
    if (this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx =
      customAudioContext
        ? null
        : (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) ||
          (typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext));

    if (!customAudioContext && !AudioCtx) {
      return false;
    }

    this.ctx = customAudioContext || new AudioCtx({ latencyHint: 'interactive' });
    this._buildBusGraph();
    this._buildNoiseBuffers();
    this._buildProceduralReverbs();
    this.distortionCurves.hornQin = createDistortionCurve(2.4);
    this.distortionCurves.divineBolt = createDistortionCurve(1.8);
    this.initialized = true;
    return true;
  }

  resume() {
    if (!this.initialized) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      return this.ctx.resume();
    }
    return Promise.resolve();
  }

  _buildBusGraph() {
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Master chain: masterGain -> dcBlockerHP(24Hz) -> compressor -> makeupGain -> limiter -> destination
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(AUDIO_SPEC_CONSTANTS.busDefaults.master, now);

    const dcBlocker = ctx.createBiquadFilter();
    dcBlocker.type = 'highpass';
    dcBlocker.frequency.setValueAtTime(24.0, now);
    dcBlocker.Q.setValueAtTime(0.707, now);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14.0, now);
    compressor.knee.setValueAtTime(18.0, now);
    compressor.ratio.setValueAtTime(4.5, now);
    compressor.attack.setValueAtTime(0.003, now);
    compressor.release.setValueAtTime(0.18, now);

    const makeupGain = ctx.createGain();
    makeupGain.gain.setValueAtTime(1.12, now);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-0.8, now);
    limiter.knee.setValueAtTime(0.0, now);
    limiter.ratio.setValueAtTime(20.0, now);
    limiter.attack.setValueAtTime(0.001, now);
    limiter.release.setValueAtTime(0.05, now);

    masterGain.connect(dcBlocker);
    dcBlocker.connect(compressor);
    compressor.connect(makeupGain);
    makeupGain.connect(limiter);
    limiter.connect(ctx.destination);

    // Reverb return bus
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.32, now);
    reverbReturn.connect(masterGain);

    // Sub-buses
    const musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(AUDIO_SPEC_CONSTANTS.busDefaults.music_pentatonic, now);
    const musicDuckGain = ctx.createGain();
    musicDuckGain.gain.setValueAtTime(1.0, now);
    musicGain.connect(musicDuckGain);
    musicDuckGain.connect(masterGain);

    const sfxCombatGain = ctx.createGain();
    sfxCombatGain.gain.setValueAtTime(AUDIO_SPEC_CONSTANTS.busDefaults.sfx_combat, now);
    sfxCombatGain.connect(masterGain);

    const sfxUiGain = ctx.createGain();
    sfxUiGain.gain.setValueAtTime(AUDIO_SPEC_CONSTANTS.busDefaults.sfx_buildings_ui, now);
    sfxUiGain.connect(masterGain);

    const ambienceGain = ctx.createGain();
    ambienceGain.gain.setValueAtTime(AUDIO_SPEC_CONSTANTS.busDefaults.ambience_coloa, now);
    ambienceGain.connect(masterGain);

    this.buses = {
      master: masterGain,
      music_pentatonic: musicGain,
      music_duck: musicDuckGain,
      sfx_combat: sfxCombatGain,
      sfx_buildings_ui: sfxUiGain,
      ambience_coloa: ambienceGain,
      reverb_return: reverbReturn
    };
  }

  _buildNoiseBuffers() {
    const ctx = this.ctx;
    const sr = ctx.sampleRate || 48000;
    const len = Math.floor(sr * 2.5);

    // White noise
    const white = ctx.createBuffer(1, len, sr);
    const wData = white.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wData[i] = Math.random() * 2.0 - 1.0;
    }

    // Pink noise (Paul Kellet 3-pole approximation)
    const pink = ctx.createBuffer(1, len, sr);
    const pData = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const wn = Math.random() * 2.0 - 1.0;
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.96900 * b2 + wn * 0.1538520;
      b3 = 0.86650 * b3 + wn * 0.3104856;
      b4 = 0.55000 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.0168980;
      pData[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362) * 0.11, -1.0, 1.0);
      b6 = wn * 0.115926;
    }

    // Brown noise (integrated white noise with leaky DC)
    const brown = ctx.createBuffer(1, len, sr);
    const brData = brown.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < len; i++) {
      const wn = Math.random() * 2.0 - 1.0;
      lastOut = (lastOut + 0.02 * wn) / 1.02;
      brData[i] = clamp(lastOut * 3.5, -1.0, 1.0);
    }

    this.noiseBuffers = { white, pink, brown };
  }

  _buildProceduralReverbs() {
    const ctx = this.ctx;
    if (typeof ctx.createConvolver !== 'function') {
      return;
    }
    const sr = ctx.sampleRate || 48000;

    for (const [irId, cfg] of Object.entries(AUDIO_SPEC_CONSTANTS.reverbConfigs)) {
      const length = Math.max(1, Math.floor(sr * cfg.durationSec));
      const buffer = ctx.createBuffer(2, length, sr);
      const preDelaySamples = Math.floor((cfg.preDelayMs / 1000.0) * sr);

      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = preDelaySamples; i < length; i++) {
          const normT = (i - preDelaySamples) / Math.max(1, length - preDelaySamples);
          const env = Math.pow(1.0 - normT, cfg.decayExponent);
          data[i] = (Math.random() * 2.0 - 1.0) * env * 0.45;
        }
        // Inject early reflection taps
        for (const tapMs of cfg.tapsMs) {
          const idx = Math.floor(((tapMs + ch * 1.7) / 1000.0) * sr);
          if (idx >= 0 && idx < length) {
            data[idx] += (ch === 0 ? 0.55 : -0.52) * Math.exp(-tapMs / 140.0);
          }
        }
      }

      const conv = ctx.createConvolver();
      conv.buffer = buffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(cfg.highpassHz, ctx.currentTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(cfg.lowpassHz, ctx.currentTime);

      conv.connect(hp);
      hp.connect(lp);
      lp.connect(this.buses.reverb_return);
      this.reverbConvolvers[irId] = conv;
    }
  }

  setReverbZone(irId) {
    if (this.reverbConvolvers[irId]) {
      this.activeReverbId = irId;
    }
  }

  setListenerPosition(x, y = AUDIO_SPEC_CONSTANTS.spatial.cameraOffsetY, z = 0.0) {
    this.listenerPos.x = Number.isFinite(x) ? x : 0.0;
    this.listenerPos.y = Number.isFinite(y) ? y : AUDIO_SPEC_CONSTANTS.spatial.cameraOffsetY;
    this.listenerPos.z = Number.isFinite(z) ? z : 0.0;
  }

  setVolume(busName, value) {
    if (!this.initialized || !this.buses[busName]) return;
    const g = clamp(Number(value) || 0, 0.0, 1.5);
    this.buses[busName].gain.setTargetAtTime(g, this.ctx.currentTime, 0.03);
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (!this.initialized) return;
    const target = this.muted ? 0.0 : AUDIO_SPEC_CONSTANTS.busDefaults.master;
    this.buses.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.025);
  }

  _duckMusic(duckDb = -5.5, holdSec = 0.45) {
    if (!this.initialized || !this.buses.music_duck) return;
    const now = this.ctx.currentTime;
    const duckLinear = dbToLinear(duckDb);
    const param = this.buses.music_duck.gain;
    param.cancelScheduledValues(now);
    param.setValueAtTime(Math.max(0.05, param.value || 1.0), now);
    param.linearRampToValueAtTime(duckLinear, now + 0.035);
    param.setValueAtTime(duckLinear, now + 0.035 + holdSec);
    param.linearRampToValueAtTime(1.0, now + 0.035 + holdSec + 0.85);
  }

  _canSpawnCue(cueId, isHighPriority = false) {
    if (!this.initialized || this.muted) return false;
    const nowMs = Date.now();
    const lastMs = this.cueLastTriggerMs.get(cueId) || 0;
    if (!isHighPriority && nowMs - lastMs < AUDIO_SPEC_CONSTANTS.voiceLimits.sameCueCooldownMs) {
      return false;
    }
    const activeSame = this.cueActiveCount.get(cueId) || 0;
    if (!isHighPriority && activeSame >= AUDIO_SPEC_CONSTANTS.voiceLimits.maxConcurrentIdentical) {
      return false;
    }
    if (!isHighPriority && this.activeVoices >= AUDIO_SPEC_CONSTANTS.voiceLimits.maxTotalVoices) {
      return false;
    }
    this.cueLastTriggerMs.set(cueId, nowMs);
    this.cueActiveCount.set(cueId, activeSame + 1);
    this.activeVoices += 1;
    return true;
  }

  _releaseCueAfter(cueId, durationSec) {
    const ms = Math.max(40, Math.ceil((durationSec + 0.05) * 1000));
    setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      const cur = this.cueActiveCount.get(cueId) || 1;
      if (cur <= 1) {
        this.cueActiveCount.delete(cueId);
      } else {
        this.cueActiveCount.set(cueId, cur - 1);
      }
    }, ms);
  }

  /**
   * Tạo nút đầu ra (gain + optional 2.5D spatial panner + air-absorption lowpass + reverb send)
   */
  _createCueOutput(busName = 'sfx_combat', opts = {}) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const targetBus = this.buses[busName] || this.buses.sfx_combat;

    const outGain = ctx.createGain();
    let gainScale = opts.gain !== undefined ? Number(opts.gain) : 1.0;

    // 2.5D Spatial attenuation & stereo panning
    let panValue = 0.0;
    let airCutoffHz = AUDIO_SPEC_CONSTANTS.spatial.nearCutoffHz;

    if (opts.position && Number.isFinite(opts.position.x) && Number.isFinite(opts.position.z)) {
      const dx = opts.position.x - this.listenerPos.x;
      const dy = (opts.position.y || 0.0) - this.listenerPos.y;
      const dz = opts.position.z - this.listenerPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const sp = AUDIO_SPEC_CONSTANTS.spatial;

      if (dist > sp.maxDistanceM) {
        gainScale *= 0.04;
      } else {
        const effDist = Math.max(sp.refDistanceM, dist);
        const atten = sp.refDistanceM / (sp.refDistanceM + sp.rolloffFactor * (effDist - sp.refDistanceM));
        gainScale *= clamp(atten, 0.05, 1.0);
      }

      panValue = clamp(dx / 55.0, -sp.panClamp, sp.panClamp);
      const tDist = clamp((dist - sp.nearDistM) / (sp.farDistM - sp.nearDistM), 0.0, 1.0);
      airCutoffHz = sp.nearCutoffHz * Math.pow(sp.farCutoffHz / sp.nearCutoffHz, tDist);
    }

    outGain.gain.setValueAtTime(Math.max(0.0001, gainScale), now);

    let tailNode = outGain;

    if (airCutoffHz < 16500.0) {
      const airLp = ctx.createBiquadFilter();
      airLp.type = 'lowpass';
      airLp.frequency.setValueAtTime(airCutoffHz, now);
      tailNode.connect(airLp);
      tailNode = airLp;
    }

    if (typeof ctx.createStereoPanner === 'function' && Math.abs(panValue) > 0.01) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(panValue, now);
      tailNode.connect(panner);
      tailNode = panner;
    }

    tailNode.connect(targetBus);

    // Optional reverb send
    const reverbSendLevel = opts.reverbSend !== undefined ? opts.reverbSend : (busName === 'music_pentatonic' ? 0.28 : 0.14);
    const activeConv = this.reverbConvolvers[this.activeReverbId];
    if (activeConv && reverbSendLevel > 0.01) {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(reverbSendLevel, now);
      tailNode.connect(sendGain);
      sendGain.connect(activeConv);
    }

    return outGain;
  }

  _playNoiseBurst(dest, startTime, durationSec, noiseType = 'white', filterType = 'bandpass', freqHz = 1200, q = 2.0, gain = 0.25, attackSec = 0.004) {
    const ctx = this.ctx;
    const buf = this.noiseBuffers[noiseType] || this.noiseBuffers.white;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freqHz, startTime);
    flt.Q.setValueAtTime(q, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), startTime + Math.min(attackSec, durationSec * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.012, durationSec));

    src.connect(flt);
    flt.connect(env);
    env.connect(dest);

    src.start(startTime);
    src.stop(startTime + durationSec + 0.03);
    return { src, flt, env };
  }

  // ==========================================================================
  // 1. NHẠC CỤ NGŨ CUNG BẮC BỘ (Sáo Trúc, Đàn Đá, Đàn Bầu, Cồng Chiêng)
  // ==========================================================================

  playPentatonicNote(patchId, freqHz, durationSec = 0.6, velocity = 0.8, startTime = null, ornament = 'none') {
    if (!this.initialized || this.muted) return;
    const ctx = this.ctx;
    const t0 = startTime !== null ? startTime : ctx.currentTime;
    const vel = clamp(velocity, 0.05, 1.0);
    const out = this._createCueOutput('music_pentatonic', { gain: vel, reverbSend: 0.28 });

    if (patchId === 'INST_SAO_TRUC_DONG_SON') {
      const toneLp = ctx.createBiquadFilter();
      toneLp.type = 'lowpass';
      toneLp.frequency.setValueAtTime(3600.0, t0);
      toneLp.Q.setValueAtTime(0.9, t0);
      toneLp.connect(out);

      const amp = ctx.createGain();
      const atk = ornament === 'staccato' ? 0.022 : 0.055;
      const rel = ornament === 'staccato' ? 0.09 : 0.24;
      const dur = Math.max(0.12, durationSec);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.linearRampToValueAtTime(0.62, t0 + atk);
      amp.gain.linearRampToValueAtTime(0.48, t0 + atk + 0.14);
      amp.gain.setValueAtTime(0.48, t0 + Math.max(atk + 0.15, dur));
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + rel);
      amp.connect(toneLp);

      // Vibrato LFO
      const vibOsc = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const vibRate = ornament === 'vibrato_fast' || ornament === 'heroic_trill' ? 6.2 : 5.3;
      const vibDepthCents = ornament === 'heroic_trill' ? 42.0 : (ornament.includes('vibrato') ? 21.0 : 12.0);
      vibOsc.frequency.setValueAtTime(vibRate, t0);
      vibGain.gain.setValueAtTime(0.0, t0);
      vibGain.gain.setValueAtTime(0.0, t0 + 0.14);
      vibGain.gain.linearRampToValueAtTime(vibDepthCents, t0 + 0.26);
      vibOsc.connect(vibGain);
      vibOsc.start(t0);
      vibOsc.stop(t0 + dur + rel + 0.05);

      const partials = [
        { type: 'triangle', mult: 1.0, g: 0.68 },
        { type: 'sine', mult: 2.0, g: 0.22 },
        { type: 'sine', mult: 3.0, g: 0.08 }
      ];
      for (const p of partials) {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = p.type;
        const baseF = freqHz * p.mult;
        if (ornament === 'grace_up') {
          osc.frequency.setValueAtTime(baseF * 0.89, t0);
          osc.frequency.exponentialRampToValueAtTime(baseF, t0 + 0.042);
        } else if (ornament === 'glide_down' || ornament === 'glide_to_root') {
          osc.frequency.setValueAtTime(baseF, t0);
          osc.frequency.exponentialRampToValueAtTime(baseF * 0.94, t0 + dur);
        } else {
          osc.frequency.setValueAtTime(baseF, t0);
        }
        vibGain.connect(osc.detune);
        pg.gain.setValueAtTime(p.g, t0);
        osc.connect(pg);
        pg.connect(amp);
        osc.start(t0);
        osc.stop(t0 + dur + rel + 0.05);
      }

      // Breath chiff transient
      this._playNoiseBurst(toneLp, t0, 0.055, 'pink', 'bandpass', 2450.0, 4.5, 0.06, 0.008);
      return;
    }

    if (patchId === 'INST_DAN_DA_CO_LOA') {
      const partials = [
        { ratio: 1.0, gain: 0.72, decay: 1.35 },
        { ratio: 2.756, gain: 0.24, decay: 0.62 },
        { ratio: 5.404, gain: 0.09, decay: 0.24 }
      ];
      for (const p of partials) {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqHz * p.ratio, t0);
        pg.gain.setValueAtTime(0.0001, t0);
        pg.gain.linearRampToValueAtTime(p.gain * 0.48, t0 + 0.003);
        pg.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(durationSec + 0.45, p.decay));
        osc.connect(pg);
        pg.connect(out);
        osc.start(t0);
        osc.stop(t0 + p.decay + 0.04);
      }
      this._playNoiseBurst(out, t0, 0.012, 'white', 'bandpass', 3100.0, 3.2, 0.14, 0.002);
      return;
    }

    if (patchId === 'INST_DAN_BAU_MONOCHORD') {
      const formantPeak = ctx.createBiquadFilter();
      formantPeak.type = 'peaking';
      formantPeak.frequency.setValueAtTime(780.0, t0);
      formantPeak.Q.setValueAtTime(3.2, t0);
      formantPeak.gain.setValueAtTime(6.5, t0);

      const toneLp = ctx.createBiquadFilter();
      toneLp.type = 'lowpass';
      toneLp.frequency.setValueAtTime(1750.0, t0);
      toneLp.Q.setValueAtTime(1.4, t0);

      formantPeak.connect(toneLp);
      toneLp.connect(out);

      const dur = Math.max(0.4, durationSec);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.linearRampToValueAtTime(0.55, t0 + 0.018);
      amp.gain.exponentialRampToValueAtTime(0.16, t0 + Math.min(1.25, dur));
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.65);
      amp.connect(formantPeak);

      const vibOsc = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vibOsc.frequency.setValueAtTime(4.8, t0);
      vibGain.gain.setValueAtTime(ornament === 'vibrato_oan' ? 32.0 : 22.0, t0);
      vibOsc.connect(vibGain);
      vibOsc.start(t0);
      vibOsc.stop(t0 + dur + 0.68);

      const layers = [
        { type: 'sawtooth', mult: 1.0, g: 0.52 },
        { type: 'sine', mult: 2.0, g: 0.36 }
      ];
      for (const l of layers) {
        const osc = ctx.createOscillator();
        const lg = ctx.createGain();
        osc.type = l.type;
        const baseF = freqHz * l.mult;
        const scoopF = baseF * centsToRatio(-120.0);
        osc.frequency.setValueAtTime(scoopF, t0);
        osc.frequency.exponentialRampToValueAtTime(baseF, t0 + 0.095);
        vibGain.connect(osc.detune);
        lg.gain.setValueAtTime(l.g, t0);
        osc.connect(lg);
        lg.connect(amp);
        osc.start(t0);
        osc.stop(t0 + dur + 0.68);
      }
      return;
    }

    // Default / INST_CONG_CHIENG_DONG_TRAM (Cồng Đồng Đông Sơn)
    const gongPartials = [
      { type: 'sine', ratio: 1.0, detuneHz: 0.0, g: 0.70, decay: 2.8 },
      { type: 'sine', ratio: 1.008, detuneHz: 1.4, g: 0.32, decay: 2.5 },
      { type: 'triangle', ratio: 1.498, detuneHz: -0.9, g: 0.22, decay: 1.9 },
      { type: 'sine', ratio: 2.38, detuneHz: 1.8, g: 0.11, decay: 1.15 }
    ];
    for (const p of gongPartials) {
      const osc = ctx.createOscillator();
      const pg = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freqHz * p.ratio + p.detuneHz, t0);
      pg.gain.setValueAtTime(0.0001, t0);
      pg.gain.linearRampToValueAtTime(p.g * 0.42, t0 + 0.014);
      pg.gain.exponentialRampToValueAtTime(0.0001, t0 + p.decay);
      osc.connect(pg);
      pg.connect(out);
      osc.start(t0);
      osc.stop(t0 + p.decay + 0.05);
    }
  }

  // ==========================================================================
  // 2. TRỐNG ĐỒNG ĐÔNG SƠN (3 kỹ thuật đánh & 4 mẫu tiết tấu)
  // ==========================================================================

  playBronzeDrum(articulation = 'DRUM_NGOC_LU_CENTER_SUN12', velocity = 0.9, opts = {}) {
    if (!this.initialized || this.muted) return;
    const ctx = this.ctx;
    const t0 = opts.startTime !== undefined ? opts.startTime : ctx.currentTime;
    const vel = clamp(velocity, 0.05, 1.0);
    const bus = opts.bus || (articulation === 'DRUM_NGOC_LU_CENTER_SUN12' ? 'sfx_combat' : 'music_pentatonic');
    const out = this._createCueOutput(bus, { gain: vel, position: opts.position, reverbSend: 0.26 });

    if (articulation === 'DRUM_NGOC_LU_CENTER_SUN12') {
      // Sub cavity Helmholtz 55Hz + fundamental 82.41Hz pitch drop + Bessel bronze modal overtones
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(118.0, t0);
      subOsc.frequency.exponentialRampToValueAtTime(55.0, t0 + 0.085);
      subGain.gain.setValueAtTime(0.0001, t0);
      subGain.gain.linearRampToValueAtTime(0.75, t0 + 0.004);
      subGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);
      subOsc.connect(subGain);
      subGain.connect(out);
      subOsc.start(t0);
      subOsc.stop(t0 + 0.76);

      const modes = [
        { freq: 82.41, g: 0.72, decay: 0.95 },
        { freq: 131.03, g: 0.36, decay: 0.62 },
        { freq: 176.35, g: 0.22, decay: 0.44 },
        { freq: 240.6, g: 0.14, decay: 0.28 }
      ];
      for (const m of modes) {
        const osc = ctx.createOscillator();
        const mg = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(m.freq * 1.18, t0);
        osc.frequency.exponentialRampToValueAtTime(m.freq, t0 + 0.048);
        mg.gain.setValueAtTime(0.0001, t0);
        mg.gain.linearRampToValueAtTime(m.g * 0.55, t0 + 0.004);
        mg.gain.exponentialRampToValueAtTime(0.0001, t0 + m.decay);
        osc.connect(mg);
        mg.connect(out);
        osc.start(t0);
        osc.stop(t0 + m.decay + 0.04);
      }
      this._playNoiseBurst(out, t0, 0.032, 'pink', 'bandpass', 480.0, 1.8, 0.34, 0.002);
      return;
    }

    if (articulation === 'DRUM_COLOA_MID_TYMPANUM') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(154.0, t0);
      osc.frequency.exponentialRampToValueAtTime(110.0, t0 + 0.045);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.58, t0 + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      osc.connect(g);
      g.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.45);

      const overtone = ctx.createOscillator();
      const og = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(242.0, t0);
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.linearRampToValueAtTime(0.24, t0 + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      overtone.connect(og);
      og.connect(out);
      overtone.start(t0);
      overtone.stop(t0 + 0.28);
      this._playNoiseBurst(out, t0, 0.02, 'white', 'bandpass', 920.0, 2.4, 0.22, 0.002);
      return;
    }

    // DRUM_RIM_TANG_TRONG_ACCENT (Gõ Tang Trống / Phách Đồng 293.66 Hz)
    const rimModes = [
      { freq: 293.66, g: 0.46, decay: 0.24 },
      { freq: 628.4, g: 0.28, decay: 0.16 },
      { freq: 1142.0, g: 0.16, decay: 0.11 }
    ];
    for (const r of rimModes) {
      const osc = ctx.createOscillator();
      const rg = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(r.freq, t0);
      rg.gain.setValueAtTime(0.0001, t0);
      rg.gain.linearRampToValueAtTime(r.g * 0.5, t0 + 0.002);
      rg.gain.exponentialRampToValueAtTime(0.0001, t0 + r.decay);
      osc.connect(rg);
      rg.connect(out);
      osc.start(t0);
      osc.stop(t0 + r.decay + 0.03);
    }
    this._playNoiseBurst(out, t0, 0.015, 'white', 'highpass', 2400.0, 1.2, 0.18, 0.001);
  }

  // ==========================================================================
  // 3. TÙ VÀ SỪNG TRÂU ÂU LẠC & HIỆU GIÁC QUÂN TẦN
  // ==========================================================================

  playWarHorn(hornId = 'HORN_AULAC_BUFFALO_CONCH_START_NIGHT', opts = {}) {
    if (!this._canSpawnCue(hornId, true)) return;
    const ctx = this.ctx;
    const t0 = opts.startTime !== undefined ? opts.startTime : ctx.currentTime;

    if (hornId === 'HORN_AULAC_CAVALRY_RALLY_CALL') {
      const out = this._createCueOutput('sfx_buildings_ui', { gain: opts.gain ?? 0.85, position: opts.position, reverbSend: 0.22 });
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1850.0, t0);
      lp.Q.setValueAtTime(3.1, t0);
      lp.connect(out);

      const notes = [
        { start: 0.0, dur: 0.18, freq: 293.66, g: 0.72 },
        { start: 0.24, dur: 0.44, freq: 392.0, g: 0.86 }
      ];
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.freq, t0 + n.start);
        g.gain.setValueAtTime(0.0001, t0 + n.start);
        g.gain.linearRampToValueAtTime(n.g * 0.45, t0 + n.start + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.start + n.dur);
        osc.connect(g);
        g.connect(lp);
        osc.start(t0 + n.start);
        osc.stop(t0 + n.start + n.dur + 0.04);
      }
      this._releaseCueAfter(hornId, 0.72);
      return;
    }

    this._duckMusic(-5.5, 1.4);

    if (hornId === 'HORN_ENEMY_QIN_BRONZE_INVASION') {
      const dur = 2.8;
      const out = this._createCueOutput('sfx_combat', { gain: opts.gain ?? 0.9, position: opts.position, reverbSend: 0.32 });

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.distortionCurves.hornQin;
      shaper.oversample = '2x';

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.setValueAtTime(4.2, t0);
      lp.frequency.setValueAtTime(240.0, t0);
      lp.frequency.linearRampToValueAtTime(720.0, t0 + 1.1);
      lp.frequency.linearRampToValueAtTime(310.0, t0 + dur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.55, t0 + 0.32);
      env.gain.linearRampToValueAtTime(0.46, t0 + 0.72);
      env.gain.setValueAtTime(0.46, t0 + 2.12);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      shaper.connect(lp);
      lp.connect(env);
      env.connect(out);

      const stack = [
        { type: 'sawtooth', f0: 98.0, f1: 92.5, g: 0.58 },
        { type: 'sawtooth', f0: 103.83, f1: 98.0, g: 0.34 },
        { type: 'triangle', f0: 49.0, f1: 46.25, g: 0.40 }
      ];
      for (const s of stack) {
        const osc = ctx.createOscillator();
        const sg = ctx.createGain();
        osc.type = s.type;
        osc.frequency.setValueAtTime(s.f0, t0);
        osc.frequency.linearRampToValueAtTime(s.f0, t0 + 1.8);
        osc.frequency.exponentialRampToValueAtTime(s.f1, t0 + dur);
        sg.gain.setValueAtTime(s.g, t0);
        osc.connect(sg);
        sg.connect(shaper);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
      }
      this._releaseCueAfter(hornId, dur);
      return;
    }

    // HORN_AULAC_BUFFALO_CONCH_START_NIGHT (2.4s heroic D3 -> E3 -> G3)
    const dur = 2.4;
    const out = this._createCueOutput('sfx_combat', { gain: opts.gain ?? 0.92, position: opts.position, reverbSend: 0.34 });

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(3.8, t0);
    lp.frequency.setValueAtTime(320.0, t0);
    lp.frequency.linearRampToValueAtTime(1380.0, t0 + 0.95);
    lp.frequency.linearRampToValueAtTime(1120.0, t0 + 2.0);
    lp.frequency.linearRampToValueAtTime(420.0, t0 + dur);

    const nasal = ctx.createBiquadFilter();
    nasal.type = 'peaking';
    nasal.frequency.setValueAtTime(680.0, t0);
    nasal.Q.setValueAtTime(2.6, t0);
    nasal.gain.setValueAtTime(5.0, t0);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.56, t0 + 0.18);
    env.gain.linearRampToValueAtTime(0.49, t0 + 0.43);
    env.gain.setValueAtTime(0.49, t0 + 1.98);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    lp.connect(nasal);
    nasal.connect(env);
    env.connect(out);

    const vibOsc = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vibOsc.frequency.setValueAtTime(4.6, t0);
    vibGain.gain.setValueAtTime(0.0, t0);
    vibGain.gain.setValueAtTime(0.0, t0 + 1.15);
    vibGain.gain.linearRampToValueAtTime(15.0, t0 + 1.45);
    vibOsc.connect(vibGain);
    vibOsc.start(t0);
    vibOsc.stop(t0 + dur + 0.05);

    const contour = [
      { t: 0.0, f: 142.0 },
      { t: 0.22, f: 146.83 },
      { t: 0.78, f: 164.81 },
      { t: 1.05, f: 196.0 },
      { t: 2.15, f: 196.0 },
      { t: 2.4, f: 191.5 }
    ];
    const stack = [
      { type: 'sawtooth', mult: 1.0, detune: -4.0, g: 0.56 },
      { type: 'sawtooth', mult: 1.0, detune: 5.0, g: 0.44 },
      { type: 'square', mult: 0.5, detune: 0.0, g: 0.18 }
    ];
    for (const s of stack) {
      const osc = ctx.createOscillator();
      const sg = ctx.createGain();
      osc.type = s.type;
      osc.detune.setValueAtTime(s.detune, t0);
      osc.frequency.setValueAtTime(contour[0].f * s.mult, t0);
      for (let i = 1; i < contour.length; i++) {
        osc.frequency.linearRampToValueAtTime(contour[i].f * s.mult, t0 + contour[i].t);
      }
      vibGain.connect(osc.detune);
      sg.gain.setValueAtTime(s.g, t0);
      osc.connect(sg);
      sg.connect(lp);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }
    this._playNoiseBurst(env, t0, dur * 0.9, 'pink', 'bandpass', 950.0, 2.5, 0.085, 0.12);
    this._releaseCueAfter(hornId, dur);
  }

  // ==========================================================================
  // 4. NỎ LIÊN CHÂU, THÁP CAO LỖ & TUYỆT KỸ [Q] NỎ THẦN KIM QUY / [E] TRỐNG ĐỒNG
  // ==========================================================================

  _fireSingleBronzeBolt(dest, t0, limbStartHz = 300.0, whistlePeakHz = 3200.0, gain = 0.65) {
    const ctx = this.ctx;
    // Layer 1: Bronze trigger sear metallic click
    const sear = ctx.createOscillator();
    const searG = ctx.createGain();
    sear.type = 'triangle';
    sear.frequency.setValueAtTime(2850.0, t0);
    sear.frequency.exponentialRampToValueAtTime(1920.0, t0 + 0.009);
    searG.gain.setValueAtTime(0.0001, t0);
    searG.gain.linearRampToValueAtTime(gain * 0.35, t0 + 0.0015);
    searG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.014);
    sear.connect(searG);
    searG.connect(dest);
    sear.start(t0);
    sear.stop(t0 + 0.02);

    // Layer 2: Bow limb & string thump
    const limb = ctx.createOscillator();
    const limbG = ctx.createGain();
    limb.type = 'triangle';
    limb.frequency.setValueAtTime(limbStartHz, t0);
    limb.frequency.exponentialRampToValueAtTime(limbStartHz * 0.34, t0 + 0.055);
    limbG.gain.setValueAtTime(0.0001, t0);
    limbG.gain.linearRampToValueAtTime(gain * 0.55, t0 + 0.003);
    limbG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.068);
    limb.connect(limbG);
    limbG.connect(dest);
    limb.start(t0);
    limb.stop(t0 + 0.075);

    // Layer 3: 3-edged bronze arrowhead aerodynamic whistle (Doppler sweep)
    const { flt } = this._playNoiseBurst(dest, t0 + 0.006, 0.16, 'white', 'bandpass', whistlePeakHz, 7.5, gain * 0.34, 0.012);
    flt.frequency.exponentialRampToValueAtTime(whistlePeakHz * 0.52, t0 + 0.165);
  }

  playCrossbowVolley(cueId = 'SFX_CROSSBOW_UNIT_VOLLEY', tier = 1, opts = {}) {
    const isPriority = cueId === 'SFX_SKILL_Q_DIVINE_CROSSBOW_KIM_QUY' || cueId === 'SFX_HERO_NORMAL_VOLLEY';
    if (!this._canSpawnCue(cueId, isPriority)) return;

    const ctx = this.ctx;
    const t0 = opts.startTime !== undefined ? opts.startTime : ctx.currentTime;
    const lv = clamp(Math.round(tier), 1, 3);
    const out = this._createCueOutput('sfx_combat', { gain: opts.gain ?? 0.85, position: opts.position, reverbSend: 0.16 });

    if (cueId === 'SFX_SKILL_Q_DIVINE_CROSSBOW_KIM_QUY') {
      this._duckMusic(-5.5, 0.95);
      // Stage 1: Kim Quy Golden Claw FM Charge (0.0 -> 0.16s)
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const chargeEnv = ctx.createGain();
      carrier.type = 'sine';
      mod.type = 'sine';
      carrier.frequency.setValueAtTime(587.33, t0);
      carrier.frequency.exponentialRampToValueAtTime(1174.66, t0 + 0.16);
      mod.frequency.setValueAtTime(1174.66, t0);
      mod.frequency.exponentialRampToValueAtTime(2349.32, t0 + 0.16);
      modGain.gain.setValueAtTime(450.0, t0);
      modGain.gain.linearRampToValueAtTime(1800.0, t0 + 0.16);
      chargeEnv.gain.setValueAtTime(0.0001, t0);
      chargeEnv.gain.linearRampToValueAtTime(0.45, t0 + 0.05);
      chargeEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(chargeEnv);
      chargeEnv.connect(out);
      carrier.start(t0);
      mod.start(t0);
      carrier.stop(t0 + 0.24);
      mod.stop(t0 + 0.24);

      // Stage 2: Divine Sear Release Sub Shock (0.15s)
      const shock = ctx.createOscillator();
      const shockG = ctx.createGain();
      shock.type = 'sine';
      shock.frequency.setValueAtTime(118.0, t0 + 0.15);
      shock.frequency.exponentialRampToValueAtTime(38.0, t0 + 0.34);
      shockG.gain.setValueAtTime(0.0001, t0 + 0.15);
      shockG.gain.linearRampToValueAtTime(0.85, t0 + 0.156);
      shockG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      shock.connect(shockG);
      shockG.connect(out);
      shock.start(t0 + 0.15);
      shock.stop(t0 + 0.45);

      // Stage 3: Rapid Divine Bolt Fan (9 / 13 / 19 bolts condensed acoustically to 7 / 9 / 12 layered shots)
      const boltVoices = lv === 1 ? 7 : (lv === 2 ? 9 : 12);
      for (let i = 0; i < boltVoices; i++) {
        const dt = 0.16 + i * 0.022;
        this._fireSingleBronzeBolt(out, t0 + dt, 260.0 - i * 4.0, 3450.0 + (i % 3) * 240.0, 0.56);
      }

      // Stage 4: Luminous Bronze Harmonic Tail
      const shimmerFreqs = [880.0, 1318.51, 1760.0];
      for (let i = 0; i < shimmerFreqs.length; i++) {
        const sOsc = ctx.createOscillator();
        const sG = ctx.createGain();
        sOsc.type = 'sine';
        sOsc.frequency.setValueAtTime(shimmerFreqs[i], t0 + 0.16);
        sG.gain.setValueAtTime(0.0001, t0 + 0.16);
        sG.gain.linearRampToValueAtTime(0.24 / (i + 1), t0 + 0.20);
        sG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
        sOsc.connect(sG);
        sG.connect(out);
        sOsc.start(t0 + 0.16);
        sOsc.stop(t0 + 0.98);
      }
      this._releaseCueAfter(cueId, 1.0);
      return;
    }

    if (cueId === 'SFX_TOWER_CAO_LO_REPEATING_VOLLEY') {
      const tiers = {
        1: { bolts: 3, staggerMs: 28, thud: [165, 78], ring: 1480, g: 0.74 },
        2: { bolts: 5, staggerMs: 24, thud: [150, 68], ring: 1760, g: 0.80 },
        3: { bolts: 8, staggerMs: 19, thud: [135, 56], ring: 2040, g: 0.86 }
      };
      const cfg = tiers[lv];
      const thudOsc = ctx.createOscillator();
      const thudG = ctx.createGain();
      thudOsc.type = 'triangle';
      thudOsc.frequency.setValueAtTime(cfg.thud[0], t0);
      thudOsc.frequency.exponentialRampToValueAtTime(cfg.thud[1], t0 + 0.08);
      thudG.gain.setValueAtTime(0.0001, t0);
      thudG.gain.linearRampToValueAtTime(cfg.g * 0.55, t0 + 0.004);
      thudG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      thudOsc.connect(thudG);
      thudG.connect(out);
      thudOsc.start(t0);
      thudOsc.stop(t0 + 0.13);

      for (let i = 0; i < cfg.bolts; i++) {
        const dt = (i * cfg.staggerMs) / 1000.0;
        this._fireSingleBronzeBolt(out, t0 + dt, 275.0, 3150.0 + i * 75.0, cfg.g * 0.68);
      }
      this._releaseCueAfter(cueId, (cfg.bolts * cfg.staggerMs) / 1000.0 + 0.22);
      return;
    }

    if (cueId === 'SFX_HERO_NORMAL_VOLLEY') {
      const bolts = lv === 1 ? 3 : (lv === 2 ? 4 : 5);
      for (let i = 0; i < bolts; i++) {
        this._fireSingleBronzeBolt(out, t0 + i * 0.018, 245.0, 3550.0, 0.72);
      }
      const partials = [880.0, 1318.51, 1760.0];
      const gains = [0.24, 0.15, 0.09];
      for (let i = 0; i < partials.length; i++) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(partials[i], t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(gains[i], t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
        osc.connect(g);
        g.connect(out);
        osc.start(t0);
        osc.stop(t0 + 0.21);
      }
      this._releaseCueAfter(cueId, 0.35);
      return;
    }

    // SFX_CROSSBOW_UNIT_VOLLEY
    const uTiers = {
      1: { staggers: [0], limb: 310, whistle: 2950, g: 0.62 },
      2: { staggers: [0, 32], limb: 295, whistle: 3200, g: 0.68 },
      3: { staggers: [0, 26, 52], limb: 280, whistle: 3450, g: 0.74 }
    };
    const uc = uTiers[lv];
    for (const ms of uc.staggers) {
      this._fireSingleBronzeBolt(out, t0 + ms / 1000.0, uc.limb, uc.whistle, uc.g);
    }
    this._releaseCueAfter(cueId, 0.26);
  }

  playSkillBronzeDrumRoar(opts = {}) {
    if (!this._canSpawnCue('SFX_SKILL_E_BRONZE_DRUM_ROAR', true)) return;
    this._duckMusic(-5.5, 1.1);
    const t0 = opts.startTime !== undefined ? opts.startTime : this.ctx.currentTime;
    this.playBronzeDrum('DRUM_NGOC_LU_CENTER_SUN12', 1.0, { startTime: t0, bus: 'sfx_combat', position: opts.position });
    this.playBronzeDrum('DRUM_COLOA_MID_TYMPANUM', 0.85, { startTime: t0 + 0.14, bus: 'sfx_combat', position: opts.position });
    this.playBronzeDrum('DRUM_NGOC_LU_CENTER_SUN12', 0.95, { startTime: t0 + 0.30, bus: 'sfx_combat', position: opts.position });
    this.playPentatonicNote('INST_CONG_CHIENG_DONG_TRAM', 73.42, 2.2, 0.85, t0 + 0.02);
    this._releaseCueAfter('SFX_SKILL_E_BRONZE_DRUM_ROAR', 1.8);
  }

  // ==========================================================================
  // 5. TOÀN BỘ DANH MỤC SFX CHIẾN ĐẤU, CÔNG TRÌNH, UI & CAMPAIGN STINGERS
  // ==========================================================================

  playSFX(cueId, opts = {}) {
    if (!this.initialized || this.muted) return;

    // Route specialized cues automatically
    if (cueId.startsWith('HORN_')) {
      return this.playWarHorn(cueId, opts);
    }
    if (cueId.startsWith('DRUM_')) {
      return this.playBronzeDrum(cueId, opts.velocity ?? 0.9, opts);
    }
    if (cueId.startsWith('SFX_CROSSBOW_') || cueId.startsWith('SFX_TOWER_CAO_LO_') || cueId === 'SFX_HERO_NORMAL_VOLLEY' || cueId === 'SFX_SKILL_Q_DIVINE_CROSSBOW_KIM_QUY') {
      return this.playCrossbowVolley(cueId, opts.tier ?? 1, opts);
    }
    if (cueId === 'SFX_SKILL_E_BRONZE_DRUM_ROAR') {
      return this.playSkillBronzeDrumRoar(opts);
    }
    if (cueId.startsWith('STINGER_')) {
      return this.playStinger(cueId);
    }

    const highPrio = cueId.includes('BOSS') || cueId.includes('ELEPHANT') || cueId.includes('RAM_GATE') || cueId.includes('REVIVE') || cueId.includes('UPGRADE_L3') || cueId.includes('WATCHTOWER_BELL');
    if (!this._canSpawnCue(cueId, highPrio)) return;

    const ctx = this.ctx;
    const t0 = opts.startTime !== undefined ? opts.startTime : ctx.currentTime;
    const pitchJitter = centsToRatio((Math.random() * 2.0 - 1.0) * 35.0);
    const bus = cueId.startsWith('SFX_UI_') || cueId.startsWith('SFX_BUILD_') || cueId.startsWith('SFX_BLD_') || cueId.startsWith('SFX_DAWN_') || cueId.startsWith('SFX_SPACEBAR_') || cueId.startsWith('SFX_EMERGENCY_')
      ? 'sfx_buildings_ui'
      : 'sfx_combat';
    const out = this._createCueOutput(bus, { gain: opts.gain ?? 0.85, position: opts.position });

    let releaseDur = 0.4;

    switch (cueId) {
      case 'SFX_MELEE_SPEAR_THRUST': {
        this._playNoiseBurst(out, t0, 0.11, 'white', 'bandpass', 1450 * pitchJitter, 3.2, 0.36, 0.005);
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(420 * pitchJitter, t0);
        o.frequency.exponentialRampToValueAtTime(160, t0 + 0.09);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.32, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.12);
        releaseDur = 0.16;
        break;
      }
      case 'SFX_MELEE_DONGSON_AXE_CLEAVE': {
        this._playNoiseBurst(out, t0, 0.18, 'pink', 'bandpass', 780 * pitchJitter, 2.0, 0.52, 0.008);
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(210 * pitchJitter, t0 + 0.04);
        o.frequency.exponentialRampToValueAtTime(68, t0 + 0.19);
        g.gain.setValueAtTime(0.0001, t0 + 0.04);
        g.gain.linearRampToValueAtTime(0.45, t0 + 0.048);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
        o.connect(g); g.connect(out); o.start(t0 + 0.04); o.stop(t0 + 0.24);
        releaseDur = 0.26;
        break;
      }
      case 'SFX_SHIELD_BLOCK_METALLIC': {
        const freqs = [920, 1540, 2380];
        for (const f of freqs) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(f * pitchJitter, t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.16, t0 + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
          o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.21);
        }
        releaseDur = 0.24;
        break;
      }
      case 'SFX_ENEMY_BOW_SHOT': {
        this._fireSingleBronzeBolt(out, t0, 240 * pitchJitter, 2450 * pitchJitter, 0.52);
        releaseDur = 0.22;
        break;
      }
      case 'SFX_CAVALRY_GALLOP_AND_CHARGE': {
        for (let i = 0; i < 4; i++) {
          this._playNoiseBurst(out, t0 + i * 0.095, 0.055, 'brown', 'bandpass', 240 + (i % 2) * 70, 2.2, 0.42, 0.003);
        }
        releaseDur = 0.46;
        break;
      }
      case 'SFX_WAR_ELEPHANT_TRUMPET_AND_STOMP': {
        const stomp = ctx.createOscillator();
        const sg = ctx.createGain();
        stomp.type = 'sine';
        stomp.frequency.setValueAtTime(95, t0);
        stomp.frequency.exponentialRampToValueAtTime(36, t0 + 0.28);
        sg.gain.setValueAtTime(0.0001, t0);
        sg.gain.linearRampToValueAtTime(0.82, t0 + 0.008);
        sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
        stomp.connect(sg); sg.connect(out); stomp.start(t0); stomp.stop(t0 + 0.38);

        const trump = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const tg = ctx.createGain();
        trump.type = 'sawtooth';
        trump.frequency.setValueAtTime(280, t0 + 0.05);
        trump.frequency.exponentialRampToValueAtTime(640, t0 + 0.28);
        trump.frequency.exponentialRampToValueAtTime(420, t0 + 0.85);
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(1100, t0 + 0.05);
        flt.Q.setValueAtTime(4.0, t0 + 0.05);
        tg.gain.setValueAtTime(0.0001, t0 + 0.05);
        tg.gain.linearRampToValueAtTime(0.42, t0 + 0.14);
        tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
        trump.connect(flt); flt.connect(tg); tg.connect(out); trump.start(t0 + 0.05); trump.stop(t0 + 0.94);
        releaseDur = 0.95;
        break;
      }
      case 'SFX_NAVAL_OAR_AND_HULL_IMPACT': {
        this._playNoiseBurst(out, t0, 0.28, 'pink', 'lowpass', 620, 1.2, 0.45, 0.02);
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(140, t0);
        o.frequency.exponentialRampToValueAtTime(58, t0 + 0.16);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.48, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.22);
        releaseDur = 0.32;
        break;
      }
      case 'SFX_TRAP_BAMBOO_STAKES_IMPALE': {
        this._playNoiseBurst(out, t0, 0.12, 'white', 'bandpass', 1850 * pitchJitter, 4.5, 0.48, 0.003);
        this._playNoiseBurst(out, t0 + 0.04, 0.14, 'pink', 'bandpass', 960, 3.0, 0.36, 0.004);
        releaseDur = 0.22;
        break;
      }
      case 'SFX_SIEGE_RAM_GATE_BOOM': {
        this._duckMusic(-3.5, 0.5);
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(108, t0);
        o.frequency.exponentialRampToValueAtTime(34, t0 + 0.42);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.92, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.58);
        this._playNoiseBurst(out, t0, 0.34, 'brown', 'lowpass', 480, 1.4, 0.65, 0.004);
        releaseDur = 0.6;
        break;
      }
      case 'SFX_SAPPER_TORCH_FIRE_BURST': {
        this._playNoiseBurst(out, t0, 0.35, 'pink', 'bandpass', 540, 1.5, 0.48, 0.02);
        this._playNoiseBurst(out, t0 + 0.02, 0.22, 'white', 'highpass', 3200, 1.8, 0.24, 0.01);
        releaseDur = 0.38;
        break;
      }
      case 'SFX_BOSS_GENERAL_WARCRY_CLEAVE': {
        this._duckMusic(-4.5, 0.8);
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(155, t0);
        o.frequency.exponentialRampToValueAtTime(84, t0 + 0.65);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(920, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.62, t0 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);
        o.connect(lp); lp.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.75);
        this._playNoiseBurst(out, t0 + 0.12, 0.25, 'pink', 'bandpass', 880, 2.2, 0.55, 0.01);
        releaseDur = 0.78;
        break;
      }
      case 'SFX_BANNERMAN_MORALE_FLUTTER': {
        this._playNoiseBurst(out, t0, 0.28, 'pink', 'bandpass', 420, 2.4, 0.28, 0.04);
        releaseDur = 0.32;
        break;
      }
      case 'SFX_HERO_REVIVE_KIM_QUY_AURA': {
        this._duckMusic(-5.5, 1.0);
        const chord = [293.66, 392.0, 440.0, 587.33];
        chord.forEach((f, idx) => this.playPentatonicNote('INST_DAN_DA_CO_LOA', f, 1.2, 0.78, t0 + idx * 0.09));
        this.playPentatonicNote('INST_CONG_CHIENG_DONG_TRAM', 146.83, 2.2, 0.75, t0);
        releaseDur = 1.6;
        break;
      }
      case 'SFX_UNIT_FALL_EARTH_THUD': {
        this._playNoiseBurst(out, t0, 0.14, 'brown', 'lowpass', 260, 1.2, 0.38, 0.004);
        releaseDur = 0.18;
        break;
      }
      case 'SFX_BUILD_PLACE_RAMMED_EARTH': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(135, t0);
        o.frequency.exponentialRampToValueAtTime(52, t0 + 0.16);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.65, t0 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.24);
        this._playNoiseBurst(out, t0, 0.16, 'brown', 'bandpass', 380, 1.6, 0.36, 0.004);
        releaseDur = 0.26;
        break;
      }
      case 'SFX_BUILD_UPGRADE_L2_BAC_CHORD': {
        [293.66, 392.0, 440.0].forEach((f, i) => this.playPentatonicNote('INST_DAN_DA_CO_LOA', f, 0.8, 0.75, t0 + i * 0.08));
        releaseDur = 0.9;
        break;
      }
      case 'SFX_BUILD_UPGRADE_L3_MASTERWORK': {
        this._duckMusic(-4.5, 0.9);
        [293.66, 329.63, 392.0, 440.0, 587.33].forEach((f, i) => this.playPentatonicNote('INST_DAN_DA_CO_LOA', f, 1.1, 0.82, t0 + i * 0.075));
        this.playBronzeDrum('DRUM_NGOC_LU_CENTER_SUN12', 0.82, { startTime: t0 + 0.3, bus: 'sfx_buildings_ui' });
        releaseDur = 1.4;
        break;
      }
      case 'SFX_BLD_PALACE_ROYAL_CHIME': {
        this.playPentatonicNote('INST_CONG_CHIENG_DONG_TRAM', 146.83, 1.8, 0.7, t0);
        this.playPentatonicNote('INST_DAN_DA_CO_LOA', 587.33, 1.0, 0.65, t0 + 0.08);
        releaseDur = 1.5;
        break;
      }
      case 'SFX_BLD_FOUNDRY_ANVIL_AND_BELLOWS': {
        this._playNoiseBurst(out, t0, 0.24, 'pink', 'bandpass', 520, 2.2, 0.3, 0.04);
        [1318.51, 2140.0].forEach((f) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(f * pitchJitter, t0 + 0.06);
          g.gain.setValueAtTime(0.0001, t0 + 0.06);
          g.gain.linearRampToValueAtTime(0.32, t0 + 0.063);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
          o.connect(g); g.connect(out); o.start(t0 + 0.06); o.stop(t0 + 0.45);
        });
        releaseDur = 0.46;
        break;
      }
      case 'SFX_BLD_RICE_FARM_HARVEST_RUSTLE': {
        this._playNoiseBurst(out, t0, 0.34, 'pink', 'bandpass', 1850, 2.0, 0.32, 0.04);
        releaseDur = 0.38;
        break;
      }
      case 'SFX_BLD_RIVER_DOCK_WINCH_AND_WATER': {
        this._playNoiseBurst(out, t0, 0.32, 'brown', 'bandpass', 420, 1.8, 0.35, 0.03);
        for (let i = 0; i < 3; i++) {
          this._playNoiseBurst(out, t0 + i * 0.08, 0.025, 'white', 'bandpass', 1100, 5.0, 0.24, 0.002);
        }
        releaseDur = 0.38;
        break;
      }
      case 'SFX_BLD_MARKET_TRADE_BARTER': {
        [587.33, 880.0].forEach((f, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(f, t0 + i * 0.07);
          g.gain.setValueAtTime(0.0001, t0 + i * 0.07);
          g.gain.linearRampToValueAtTime(0.28, t0 + i * 0.073);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.07 + 0.22);
          o.connect(g); g.connect(out); o.start(t0 + i * 0.07); o.stop(t0 + i * 0.07 + 0.24);
        });
        releaseDur = 0.34;
        break;
      }
      case 'SFX_BLD_BARRACKS_DRILL_SHOUT': {
        this.playBronzeDrum('DRUM_COLOA_MID_TYMPANUM', 0.72, { startTime: t0, bus: 'sfx_buildings_ui' });
        this.playBronzeDrum('DRUM_RIM_TANG_TRONG_ACCENT', 0.65, { startTime: t0 + 0.14, bus: 'sfx_buildings_ui' });
        releaseDur = 0.45;
        break;
      }
      case 'SFX_BLD_WATCHTOWER_BELL_ALERT': {
        this.playBronzeDrum('DRUM_RIM_TANG_TRONG_ACCENT', 0.92, { startTime: t0, bus: 'sfx_buildings_ui' });
        this.playBronzeDrum('DRUM_RIM_TANG_TRONG_ACCENT', 0.92, { startTime: t0 + 0.22, bus: 'sfx_buildings_ui' });
        releaseDur = 0.55;
        break;
      }
      case 'SFX_DAWN_RESOURCE_YIELD_CASCADE': {
        [293.66, 329.63, 392.0, 440.0, 493.88, 587.33].forEach((f, i) => {
          this.playPentatonicNote('INST_DAN_DA_CO_LOA', f, 0.55, 0.62, t0 + i * 0.065);
        });
        releaseDur = 0.95;
        break;
      }
      case 'SFX_EMERGENCY_WALL_REPAIR_HAMMER': {
        for (let i = 0; i < 2; i++) {
          this._playNoiseBurst(out, t0 + i * 0.14, 0.06, 'pink', 'bandpass', 620, 2.5, 0.4, 0.002);
        }
        releaseDur = 0.32;
        break;
      }
      case 'SFX_BUILDING_COLLAPSE_RUIN': {
        this._playNoiseBurst(out, t0, 0.85, 'brown', 'lowpass', 380, 1.0, 0.72, 0.015);
        this._playNoiseBurst(out, t0 + 0.08, 0.55, 'pink', 'bandpass', 950, 1.8, 0.42, 0.02);
        releaseDur = 0.92;
        break;
      }
      case 'SFX_UI_HOVER_BAMBOO_TICK': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(1120, t0);
        o.frequency.exponentialRampToValueAtTime(760, t0 + 0.025);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.18, t0 + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.03);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.035);
        releaseDur = 0.05;
        break;
      }
      case 'SFX_UI_CLICK_WOOD_BLOCK': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(640, t0);
        o.frequency.exponentialRampToValueAtTime(320, t0 + 0.045);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.32, t0 + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.06);
        releaseDur = 0.08;
        break;
      }
      case 'SFX_UI_INSUFFICIENT_RESOURCE_BUZZ': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(155, t0);
        o.frequency.linearRampToValueAtTime(132, t0 + 0.18);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(520, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.26, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        o.connect(lp); lp.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.22);
        releaseDur = 0.24;
        break;
      }
      case 'SFX_SPACEBAR_HOLD_NIGHT_CHARGE_1P5S': {
        const dur = opts.durationSec ?? 1.5;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(146.83, t0);
        o.frequency.exponentialRampToValueAtTime(293.66, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.36, t0 + dur * 0.85);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.03);
        releaseDur = dur + 0.05;
        break;
      }
      default: {
        // Fallback clean wooden percussion click
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(440, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.22, t0 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
        o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.16);
        releaseDur = 0.18;
      }
    }

    this._releaseCueAfter(cueId, releaseDur);
  }

  playStinger(stingerId) {
    if (!this.initialized || this.muted) return;
    const t0 = this.ctx.currentTime + 0.03;
    const beatSec = 0.5;
    this._duckMusic(-6.5, 3.2);

    if (stingerId === 'STINGER_DAWN_WAVE_CLEARED') {
      const seq = [
        { beat: 0.0, dur: 0.45, inst: 'DRUM_NGOC_LU_CENTER_SUN12', freq: 82.41, vel: 0.92 },
        { beat: 0.0, dur: 0.55, inst: 'INST_SAO_TRUC_DONG_SON', freq: 293.66, vel: 0.80 },
        { beat: 0.5, dur: 0.55, inst: 'INST_SAO_TRUC_DONG_SON', freq: 329.63, vel: 0.82 },
        { beat: 1.0, dur: 0.65, inst: 'INST_SAO_TRUC_DONG_SON', freq: 392.0, vel: 0.86 },
        { beat: 1.5, dur: 0.65, inst: 'INST_SAO_TRUC_DONG_SON', freq: 440.0, vel: 0.88 },
        { beat: 2.0, dur: 2.1,  inst: 'INST_SAO_TRUC_DONG_SON', freq: 587.33, vel: 0.94 },
        { beat: 2.0, dur: 2.2,  inst: 'INST_CONG_CHIENG_DONG_TRAM', freq: 146.83, vel: 0.85 }
      ];
      for (const ev of seq) {
        const at = t0 + ev.beat * beatSec;
        if (ev.inst.startsWith('DRUM_')) {
          this.playBronzeDrum(ev.inst, ev.vel, { startTime: at, bus: 'music_pentatonic' });
        } else {
          this.playPentatonicNote(ev.inst, ev.freq, ev.dur, ev.vel, at, 'vibrato_bac');
        }
      }
      return;
    }

    if (stingerId === 'STINGER_WAVE6_AULAC_GRAND_VICTORY') {
      this.playBronzeDrum('DRUM_NGOC_LU_CENTER_SUN12', 1.0, { startTime: t0, bus: 'music_pentatonic' });
      this.playWarHorn('HORN_AULAC_BUFFALO_CONCH_START_NIGHT', { startTime: t0 + 0.25, gain: 0.88 });
      const melody = [
        { beat: 1.0, dur: 0.5, inst: 'INST_DAN_DA_CO_LOA', freq: 293.66, vel: 0.85 },
        { beat: 1.5, dur: 0.5, inst: 'INST_DAN_DA_CO_LOA', freq: 392.0, vel: 0.88 },
        { beat: 2.0, dur: 0.5, inst: 'INST_SAO_TRUC_DONG_SON', freq: 440.0, vel: 0.90 },
        { beat: 2.5, dur: 0.5, inst: 'INST_SAO_TRUC_DONG_SON', freq: 493.88, vel: 0.92 },
        { beat: 3.0, dur: 4.2, inst: 'INST_SAO_TRUC_DONG_SON', freq: 587.33, vel: 0.98 }
      ];
      for (const m of melody) {
        this.playPentatonicNote(m.inst, m.freq, m.dur, m.vel, t0 + m.beat * beatSec, 'vibrato_bac');
      }
      this.playBronzeDrum('DRUM_NGOC_LU_CENTER_SUN12', 0.96, { startTime: t0 + 3.0 * beatSec, bus: 'music_pentatonic' });
      this.playPentatonicNote('INST_CONG_CHIENG_DONG_TRAM', 146.83, 4.4, 0.92, t0 + 3.0 * beatSec);
      return;
    }

    // STINGER_PALACE_FALLEN_DEFEAT
    this.playPentatonicNote('INST_CONG_CHIENG_DONG_TRAM', 73.42, 2.6, 0.90, t0);
    const defeatNotes = [
      { beat: 0.5, dur: 1.1, freq: 440.0, vel: 0.82 },
      { beat: 1.6, dur: 1.1, freq: 392.0, vel: 0.78 },
      { beat: 2.7, dur: 1.2, freq: 349.23, vel: 0.76 },
      { beat: 3.8, dur: 2.2, freq: 293.66, vel: 0.85 }
    ];
    for (const d of defeatNotes) {
      this.playPentatonicNote('INST_DAN_BAU_MONOCHORD', d.freq, d.dur, d.vel, t0 + d.beat * beatSec, 'vibrato_oan');
    }
  }

  // ==========================================================================
  // 6. ADAPTIVE PENTATONIC BGM & WAR DRUM SEQUENCER (Ban ngày / Hoàng hôn / Đêm / Boss)
  // ==========================================================================

  startMusic(trackId = 'BGM_DAY_BUILD_PEACEFUL_COLOA', escalated = false) {
    if (!this.initialized) {
      if (!this.init()) return;
    }
    const track = AUDIO_SPEC_CONSTANTS.bgmTracks[trackId] || AUDIO_SPEC_CONSTANTS.bgmTracks.BGM_DAY_BUILD_PEACEFUL_COLOA;
    if (this.bgmState.playing && this.bgmState.currentTrackId === track.trackId) {
      this.bgmState.escalated = Boolean(escalated);
      return;
    }

    this.stopMusic();
    this.bgmState.playing = true;
    this.bgmState.currentTrackId = track.trackId;
    this.bgmState.escalated = Boolean(escalated);
    this.bgmState.stepIndex = 0;
    this.bgmState.hornReinforceCounter = 0;
    this.bgmState.nextStepTime = this.ctx.currentTime + 0.06;

    this.bgmState.timerHandle = setInterval(() => this._schedulerTick(), this.bgmState.lookaheadMs);
  }

  setGamePhaseAudio(phase = 'day', waveNumber = 1, escalated = false) {
    const p = String(phase).toLowerCase();
    if (p === 'dawn' || p === 'day' || p === 'day_phase') {
      this.setReverbZone('IR_OPEN_RIVER_VALLEY');
      this.startMusic('BGM_DAY_BUILD_PEACEFUL_COLOA', false);
      this.setAmbience(p === 'dawn' ? 'AMB_01_DAWN_CITADEL_MIST' : 'AMB_02_NOON_GOLDEN_PROSPERITY');
    } else if (p === 'dusk' || p === 'pre_night' || p === 'warning') {
      this.setReverbZone('IR_COURTYARD_RAMMED_EARTH');
      this.startMusic('BGM_DUSK_PRE_WAVE_TENSION', false);
      this.setAmbience('AMB_03_DUSK_WARNING_WINDS');
    } else if (p === 'boss' || (p === 'night' && waveNumber >= 6)) {
      this.setReverbZone('IR_BRONZE_SHRINE_RESONANCE');
      this.startMusic('BGM_WAVE6_BOSS_FINAL_SIEGE', true);
      this.setAmbience('AMB_04_NIGHT_SIEGE_TORCHES');
    } else {
      this.setReverbZone('IR_COURTYARD_RAMMED_EARTH');
      this.startMusic('BGM_NIGHT_COMBAT_SPIRAL_WALLS', escalated);
      this.setAmbience('AMB_04_NIGHT_SIEGE_TORCHES');
    }
  }

  stopMusic() {
    if (this.bgmState.timerHandle) {
      clearInterval(this.bgmState.timerHandle);
      this.bgmState.timerHandle = null;
    }
    this.bgmState.playing = false;
    this.bgmState.currentTrackId = null;
  }

  _schedulerTick() {
    if (!this.bgmState.playing || !this.ctx) return;
    const track = AUDIO_SPEC_CONSTANTS.bgmTracks[this.bgmState.currentTrackId];
    if (!track) return;

    const activePatternKey =
      this.bgmState.escalated && track.escalationDrumPatternRef
        ? track.escalationDrumPatternRef
        : track.drumPatternRef;
    const drumPattern = activePatternKey ? AUDIO_SPEC_CONSTANTS.drumPatterns16[activePatternKey] : null;
    const bpm = drumPattern ? drumPattern.bpm : track.bpm;
    const secPer16th = 60.0 / bpm / 4.0;
    const total16thSteps = Math.round(track.loopBeats * 4);

    while (this.bgmState.nextStepTime < this.ctx.currentTime + this.bgmState.scheduleAheadSec) {
      const step = this.bgmState.stepIndex % total16thSteps;
      const beatPos = step / 4.0;
      const t = this.bgmState.nextStepTime;
      const secPerBeat = 60.0 / bpm;

      // 1. Lead melody
      for (const ev of track.leadEvents) {
        if (Math.abs(ev.beat - beatPos) < 0.01) {
          this.playPentatonicNote(track.leadInstrument, ev.freq, ev.dur * secPerBeat, ev.vel, t, ev.ornament);
        }
      }

      // 2. Ostinato / Dan Da accompaniment
      if (track.accompanimentInstrument && track.ostinatoEvents) {
        for (const ev of track.ostinatoEvents) {
          if (Math.abs(ev.beat - beatPos) < 0.01) {
            this.playPentatonicNote(track.accompanimentInstrument, ev.freq, ev.dur * secPerBeat, ev.vel, t);
          }
        }
      }

      // 3. Bass Bronze Gong
      if (track.bassInstrument && track.bassEvents) {
        for (const ev of track.bassEvents) {
          if (Math.abs(ev.beat - beatPos) < 0.01) {
            this.playPentatonicNote(track.bassInstrument, ev.freq, ev.dur * secPerBeat, ev.vel, t);
          }
        }
      }

      // 4. Dong Son 16-step War Drum Pattern
      if (drumPattern) {
        const dIdx = step % 16;
        if (drumPattern.center[dIdx] > 0) {
          this.playBronzeDrum('DRUM_NGOC_LU_CENTER_SUN12', drumPattern.center[dIdx] * 0.78, { startTime: t, bus: 'music_pentatonic' });
        }
        if (drumPattern.mid[dIdx] > 0) {
          this.playBronzeDrum('DRUM_COLOA_MID_TYMPANUM', drumPattern.mid[dIdx] * 0.68, { startTime: t, bus: 'music_pentatonic' });
        }
        if (drumPattern.rim[dIdx] > 0) {
          this.playBronzeDrum('DRUM_RIM_TANG_TRONG_ACCENT', drumPattern.rim[dIdx] * 0.56, { startTime: t, bus: 'music_pentatonic' });
        }
      }

      // 5. Boss wave periodic war horn reinforcement every 2 loops
      if (step === 0 && track.hornReinforcement) {
        this.bgmState.hornReinforceCounter += 1;
        if (this.bgmState.hornReinforceCounter % 2 === 1) {
          this.playWarHorn(track.hornReinforcement, { startTime: t, gain: 0.62 });
        }
      }

      this.bgmState.stepIndex = (this.bgmState.stepIndex + 1) % total16thSteps;
      this.bgmState.nextStepTime += secPer16th;
    }
  }

  // ==========================================================================
  // 7. CẢNH QUAN ÂM THANH 4 THỜI KHẮC CỔ LOA (Ambient Soundscapes)
  // ==========================================================================

  setAmbience(presetId = 'AMB_01_DAWN_CITADEL_MIST') {
    if (!this.initialized) {
      if (!this.init()) return;
    }
    if (this.ambientState.currentPresetId === presetId) return;
    this.stopAmbience();

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dest = this.buses.ambience_coloa;
    this.ambientState.currentPresetId = presetId;

    const addLoopNoise = (noiseType, filterType, freqHz, q, gainVal, lfoRateHz = 0.16) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffers[noiseType] || this.noiseBuffers.pink;
      src.loop = true;

      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(freqHz, now);
      flt.Q.setValueAtTime(q, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 1.4);

      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.setValueAtTime(lfoRateHz, now);
      lfoG.gain.setValueAtTime(freqHz * 0.22, now);
      lfo.connect(lfoG);
      lfoG.connect(flt.frequency);

      src.connect(flt);
      flt.connect(g);
      g.connect(dest);

      src.start(now);
      lfo.start(now);
      this.ambientState.activeNodes.push(src, lfo, g);
    };

    if (presetId === 'AMB_01_DAWN_CITADEL_MIST') {
      addLoopNoise('pink', 'bandpass', 620.0, 2.2, 0.24, 0.14);
      addLoopNoise('brown', 'bandpass', 340.0, 1.8, 0.20, 0.22);
      const birdTimer = setInterval(() => {
        if (!this.initialized || this.muted) return;
        const pitches = [1174.66, 1318.51, 1567.98, 1760.0];
        const f = pitches[Math.floor(Math.random() * pitches.length)];
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.08);
        o.frequency.exponentialRampToValueAtTime(f * 0.96, t + 0.19);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.12, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.24);
      }, 4800);
      this.ambientState.periodicTimers.push(birdTimer);
    } else if (presetId === 'AMB_02_NOON_GOLDEN_PROSPERITY') {
      addLoopNoise('pink', 'bandpass', 980.0, 1.9, 0.22, 0.18);
      addLoopNoise('brown', 'bandpass', 380.0, 1.6, 0.18, 0.25);
    } else if (presetId === 'AMB_03_DUSK_WARNING_WINDS') {
      addLoopNoise('pink', 'bandpass', 440.0, 3.4, 0.30, 0.11);
      addLoopNoise('brown', 'lowpass', 520.0, 1.0, 0.22, 0.35);
    } else {
      // AMB_04_NIGHT_SIEGE_TORCHES
      addLoopNoise('brown', 'lowpass', 540.0, 1.0, 0.26, 0.42);
      const drone = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const dg = ctx.createGain();
      drone.type = 'triangle';
      drone.frequency.setValueAtTime(73.42, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(180.0, now);
      dg.gain.setValueAtTime(0.0001, now);
      dg.gain.linearRampToValueAtTime(0.24, now + 1.5);
      drone.connect(lp); lp.connect(dg); dg.connect(dest);
      drone.start(now);
      this.ambientState.activeNodes.push(drone, dg);
    }
  }

  stopAmbience() {
    for (const timer of this.ambientState.periodicTimers) {
      clearInterval(timer);
    }
    this.ambientState.periodicTimers = [];
    for (const node of this.ambientState.activeNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch (_) {
        // Ignore already-stopped nodes
      }
    }
    this.ambientState.activeNodes = [];
    this.ambientState.currentPresetId = null;
  }

  dispose() {
    this.stopMusic();
    this.stopAmbience();
    if (this.ctx && typeof this.ctx.close === 'function') {
      this.ctx.close().catch(() => {});
    }
    this.initialized = false;
  }
}

const SVKQ_AUDIO_EXT = new ProceduralAudioEngineAuLac();
SVKQ_AUDIO_EXT.CONSTANTS = AUDIO_SPEC_CONSTANTS;
SVKQ_AUDIO_EXT.ProceduralAudioEngineAuLac = ProceduralAudioEngineAuLac;

if (typeof window !== 'undefined') {
  window.SVKQ_AUDIO_EXT = SVKQ_AUDIO_EXT;
}
if (typeof globalThis !== 'undefined') {
  globalThis.SVKQ_AUDIO_EXT = SVKQ_AUDIO_EXT;
}

export { AUDIO_SPEC_CONSTANTS, ProceduralAudioEngineAuLac, SVKQ_AUDIO_EXT };
export default SVKQ_AUDIO_EXT;
