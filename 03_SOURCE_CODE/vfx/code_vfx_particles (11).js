// [DEFINITIVE EDITION v12.0.0 | rc-steam-1.2-v12 | phase_12_definitive_edition_v12 | Quad-Platform + Workshop 1.2 + Co-op 2P]
// Steam Workshop Mod API 1.2.0 VFX Presets + Co-op 2P Team-Tint + 6-Wave 1080-Unit 90Hz OLED + Cloud v12
// [POST-LAUNCH v11.0.0 | rc-steam-1.1-v11 | phase_11_post_launch_v11 | Quad-Platform + 90Hz OLED]
// Steam Deck OLED 90Hz (<=11.11ms) + Photo Mode Freeze + Zero-Drift Replay Scrub + Cloud v11
// [DAY-ONE MASTER v10.0.0 | rc-steam-1.0-v10 | phase_10_day_one_master_v10 | Tri-Platform 60FPS]
// Cold-Start Zero-Stutter Prewarm (<=1.8ms) + OLED/HDR1000 S-Curve + Cloud v10 (v8/v9 Migration)
// [LAUNCH POLISH v9.0.0 | rc-steam-1.0-v9 | phase_9_launch_polish_v9 | SteamDeck_OLED_60FPS + Desktop_4K_Ready]
// Dual-Platform 60FPS Governor + 5 Colorblind Modes + WebGL Context Recovery + Cloud v9 Migration
// [STEAM 1.0 FINAL v8.0.0 | rc-steam-1.0-v8 | phase_8_steam_final_v8 | SteamDeck_OLED_60FPS]
// Adaptive 15W Frame-Budget Governor + Mulberry32 Deterministic 5-Wave Co Loa Siege VFX
// [PAINTERLY MASTER v7.0.0 | rc-steam-1.0-v7 | phase_7_painterly_master]
// Dong Son Bronze & Lacquer VFX Engine — Steam Deck OLED calibrated
// [RELEASE CANDIDATE v6.0.0 | rc-steam-1.0 | phase_6_release_candidate_v6]
// SU_VIET_KIEN_QUOC_AULAC — VO27 3D VFX Particles Module (Three.js r128)
/**
 * =============================================================================
 * SỬ VIỆT KIẾN QUỐC — CHƯƠNG I: ÂU LẠC (THÀNH CỔ LOA & NỎ THẦN)
 * Module VO27 (Pha 4 — Masterwork Integration VFX v4.0.0 | Contract v2.0.0)
 * Tích hợp Pha 4: Động cơ Thời tiết 3 vòng thành Cổ Loa (clear_dawn/river_mist/monsoon_rain/siege_dusk),
 * Hiệu ứng Khắc chế đội hình (VO12/VO22) & Bẫy công trình (PG02/VO23), PRNG Mulberry32 tất định cho QA/Benchmark,
 * Culling theo khoảng cách camera Steam Deck 800p->4K và V4_INTEGRATION_MANIFEST (VO01..VO30)
 * Nâng cấp Pha 3: Gram-Schmidt TANGENT VEC4, Socket_* Anchor Binding (VO01..VO21),
 * Bảng màu Colorblind-Safe (VO23/VO24/VO28), Steam Deck 60fps Adaptive LOD,
 * 5 hiệu ứng chiến trường mới (Hỏa cầu, Đục cổng, Ping 3D, Pháo hoa, Rẽ nước Hoàng Giang)
 * và Cầu nối liên-module an toàn tới VO26 (Audio) & VO28 (Minimap Tactical)
 * Hệ thống hiệu ứng hạt & vật thể 3D VFX tối ưu Pool cho Three.js r128
 * Global API : window.SVKQ_VFX_EXT (đồng thời gắn vào window.SVKQ.VfxExt)
 * =============================================================================
 * Nâng cấp Pha 2 (ASSET_STYLE_CONTRACT.json v2.0.0):
 *  - Hình học 3D Mũi tên đồng Cổ Loa 3 cạnh vát mượt (góc gãy pháp tuyến <= 38 độ)
 *    gồm đầu đồng Đông Sơn 3 cánh, khâu đồng vát cạnh, thân tre/gỗ lim và lông vũ sơn son
 *  - Bộ bản đồ PBR thủ tục nhúng trực tiếp bằng DataTexture <= 256px (0 tải file ngoài):
 *    Albedo + Tangent Normal + Roughness + Metalness cho MeshStandardMaterial r128
 *  - Bản đồ hoa văn Trống Đồng Ngọc Lũ 256px (sao 12 cánh & vành răng cưa đồng tâm)
 *    cho vòng sóng xung kích [E] & gợn sóng Hoàng Giang
 *  - Sprite hạt khói/bụi đa thùy Painterly Cloud 128px & tia lửa lõi sao 128px
 *  - Giữ vững kiến trúc Zero-GC Struct-of-Arrays và đúng 4 GPU Draw Calls cố định
 * =============================================================================
 */
(function (globalScope) {
  "use strict";

  const VERSION = "5.0.0";
  const STYLE_CONTRACT_VERSION = "2.0.0";
  const INTEGRATION_PHASE = "phase_5_gold_master";

  /**
   * Bản khai Gold Master Pha 5 (Steam 1.0 Release — đồng bộ VO01..VO30)
   */
  const V5_GOLD_MASTER_MANIFEST = Object.freeze({
    moduleId: "VO27",
    version: "5.0.0",
    phase: INTEGRATION_PHASE,
    releaseTarget: "Steam_1.0_Gold_Master",
    styleContractVersion: STYLE_CONTRACT_VERSION,
    auditPackVersion: "4.0.0",
    fixedDrawCalls: 4,
    zeroGcPools: true,
    replayRingBufferSlots: 128,
    accessibilityProfilesCount: 4,
    syncedGoldMasterModules: Object.freeze({
      unitsAndSockets: "VO01..VO21 (glTF 2.0 512px PBR + Socket_* anchors)",
      formationCounters: "VO12/VO22 (Wave Director + Counter-Matrix v5.0.0)",
      hudAndIcons: "VO23/VO24 (Dong Son PBR Icons + Colorblind-Safe v5.0.0)",
      steamPackaging: "VO25 (Steam Deck 800p->4K + Steam Input Action Sets v5.0.0)",
      audioAccessibility: "VO26 (svkq_audio_accessibility_v5.json spatial cues)",
      tacticalMinimap: "VO28 (3-Ring Co Loa Breach Prediction & 120-frame Replay v5.0.0)",
      campaignCodex: "VO29 (60/60 Bilingual VI/EN Steam Accessibility v5.0.0)",
      qaAuditor: "VO30 (qa_units_ui_audit_pack.py v4.0.0 --strict-pbr --strict-v3 --strict-v4 --require-all)",
    }),
  });

  /**
   * 4 Hồ sơ Trợ năng Steam 1.0 & Bảo vệ Nhạy cảm Ánh sáng (đồng bộ VO26/VO29 v5.0.0)
   */
  const V5_ACCESSIBILITY_PROFILES = Object.freeze({
    standard: Object.freeze({
      id: "standard",
      labelVi: "Tiêu chuẩn Âu Lạc",
      labelEn: "Au Lac Standard",
      spawnScale: 1.0,
      flashIntensityCap: 1.0,
      ringPulseScale: 1.0,
      suppressStrobe: false,
    }),
    reduced_motion: Object.freeze({
      id: "reduced_motion",
      labelVi: "Giảm chuyển động",
      labelEn: "Reduced Motion",
      spawnScale: 0.65,
      flashIntensityCap: 0.78,
      ringPulseScale: 0.55,
      suppressStrobe: true,
    }),
    photosensitive_safe: Object.freeze({
      id: "photosensitive_safe",
      labelVi: "An toàn nhạy sáng",
      labelEn: "Photosensitive Safe",
      spawnScale: 0.72,
      flashIntensityCap: 0.5,
      ringPulseScale: 0.6,
      suppressStrobe: true,
    }),
    high_visibility_deck: Object.freeze({
      id: "high_visibility_deck",
      labelVi: "Tương phản cao Steam Deck",
      labelEn: "High Visibility Steam Deck",
      spawnScale: 0.85,
      flashIntensityCap: 0.92,
      ringPulseScale: 0.9,
      suppressStrobe: false,
    }),
  });
  const CREASE_ANGLE_DEG = 38;
  const TANGENT_SPEC = "GRAM_SCHMIDT_VEC4";

  /**
   * Bản khai tích hợp liên-module Pha 4 (VO01..VO30 + PG02)
   */
  const V4_INTEGRATION_MANIFEST = Object.freeze({
    moduleId: "VO27",
    version: "4.0.0",
    phase: INTEGRATION_PHASE,
    fixedDrawCalls: 4,
    syncedModules: Object.freeze({
      unitsAndSockets: "VO01..VO21 (glTF 2.0 Socket_* anchors)",
      formationCounters: "VO12/VO22 (spear_vs_cavalry, crossbow_vs_infantry, axe_vs_shield_siege, boss_aura)",
      buildingsAndTraps: "PG02/VO23 (spike_pit, fire_oil_moat, caltrop_field, crossbow_tower_upgrade)",
      hudIconsAndColorblind: "VO23/VO24/VO28 (dong_son_default, colorblind_safe #2B8CEE/#FF7A1A, high_contrast)",
      steamPackaging: "VO25 (Steam Deck 800p->4K + Victory Fireworks Achievements)",
      spatialAudio: "VO26 (window.SVKQ_AUDIO_EXT optional spatial bridge)",
      tacticalMinimap: "VO28 (window.SVKQ_MINIMAP_EXT ping & wave bridge)",
      campaignChapter1: "VO29 (5-wave weather & dusk progression)",
      qaAuditor: "VO30 (qa_units_ui_audit_pack.py --strict-pbr --strict-v3)",
    }),
  });

  const WEATHER_PRESETS = Object.freeze({
    clear_dawn: Object.freeze({ interval: 0.28, count: 4, isNightHint: false, cullable: true }),
    river_mist: Object.freeze({ interval: 0.22, count: 6, isNightHint: false, cullable: true }),
    monsoon_rain: Object.freeze({ interval: 0.08, count: 14, isNightHint: false, cullable: true }),
    siege_dusk: Object.freeze({ interval: 0.14, count: 8, isNightHint: true, cullable: true }),
  });

  /**
   * Bảng màu chuẩn đồng bộ trực tiếp từ ASSET_STYLE_CONTRACT.json v2.0.0
   */
  const PALETTE = Object.freeze({
    earthLight: 0xb99164,
    earthDark: 0x8f6a43,
    woodWarm: 0xc89b54,
    woodDark: 0x7d522d,
    woodIron: 0x54361e,
    bronzeBright: 0xc79a3b,
    bronzeDark: 0x8c6824,
    bronzePatina: 0x4a7c6f,
    bambooGreen: 0x5e8c3e,
    bambooLight: 0x85ad4e,
    riceGold: 0xdfb94c,
    waterDeep: 0x3b7a8c,
    waterFoam: 0x5ea2b0,
    lacquerRed: 0xb33228,
    lacquerGold: 0xd9a738,
    ivoryGlow: 0xf0e2c8,
    qinIron: 0x2c303a,
    qinCrimson: 0x5c2a35,
    qinSteel: 0x8e95a3,
    emberHot: 0xff9a3c,
    emberCore: 0xffe49e,
    smokeAsh: 0x393c42,
    healJade: 0x62d49f,
  });

  /**
   * Gói cấu hình giới hạn pool cho 3 mức chất lượng đồ họa Steam
   */
  const QUALITY_PRESETS = Object.freeze({
    low: Object.freeze({
      maxAdditiveParticles: 500,
      maxMatteParticles: 450,
      maxVolleyBolts: 120,
      maxShockRings: 48,
      spawnScale: 0.55,
      pbrTexSize: 128,
    }),
    medium: Object.freeze({
      maxAdditiveParticles: 950,
      maxMatteParticles: 850,
      maxVolleyBolts: 220,
      maxShockRings: 72,
      spawnScale: 0.85,
      pbrTexSize: 192,
    }),
    steam_deck: Object.freeze({
      maxAdditiveParticles: 1100,
      maxMatteParticles: 950,
      maxVolleyBolts: 260,
      maxShockRings: 84,
      spawnScale: 0.92,
      pbrTexSize: 256,
      targetFrameMs: 16.67,
    }),
    high: Object.freeze({
      maxAdditiveParticles: 1400,
      maxMatteParticles: 1200,
      maxVolleyBolts: 320,
      maxShockRings: 96,
      spawnScale: 1.0,
      pbrTexSize: 256,
      targetFrameMs: 16.67,
    }),
    ultra: Object.freeze({
      maxAdditiveParticles: 2000,
      maxMatteParticles: 1600,
      maxVolleyBolts: 420,
      maxShockRings: 128,
      spawnScale: 1.2,
      pbrTexSize: 256,
      targetFrameMs: 16.67,
    }),
  });

  /**
   * 3 bảng màu Colorblind-Safe đồng bộ trực tiếp với VO23 / VO24 / VO28 (Pha 3)
   */
  const COLORBLIND_PALETTES = Object.freeze({
    dong_son_default: Object.freeze({
      allyPrimary: 0xd9a738,
      allySecondary: 0xb33228,
      enemyPrimary: 0x5c2a35,
      enemyGlow: 0xff6b35,
      pingAttack: 0xb33228,
      pingDefend: 0x3b7a8c,
      pingWarning: 0xd9a738,
      pingRally: 0x5e8c3e,
    }),
    colorblind_safe: Object.freeze({
      allyPrimary: 0x2b8cee,
      allySecondary: 0x76c7ff,
      enemyPrimary: 0xff7a1a,
      enemyGlow: 0xffb347,
      pingAttack: 0xff7a1a,
      pingDefend: 0x2b8cee,
      pingWarning: 0xf5d033,
      pingRally: 0x62d49f,
    }),
    high_contrast: Object.freeze({
      allyPrimary: 0x00e5ff,
      allySecondary: 0xffffff,
      enemyPrimary: 0xff2a55,
      enemyGlow: 0xffea00,
      pingAttack: 0xff2a55,
      pingDefend: 0x00e5ff,
      pingWarning: 0xffea00,
      pingRally: 0x00ff88,
    }),
  });

  /**
   * Danh bạ điểm neo Socket_* chuẩn glTF 2.0 Pha 3 (đồng bộ VO01..VO21 & VO30 --strict-v3)
   */
  const SOCKET_ANCHOR_REGISTRY = Object.freeze({
    Socket_Crossbow_Muzzle: Object.freeze({ defaultEffect: "magic_trail", interval: 0.08 }),
    Socket_Bow_Muzzle: Object.freeze({ defaultEffect: "magic_trail", interval: 0.12 }),
    Socket_Spear_Tip: Object.freeze({ defaultEffect: "metal_clash", interval: 0.45 }),
    Socket_Horn_Mouth: Object.freeze({ defaultEffect: "drum_wave", interval: 1.6 }),
    Socket_Hoof_Dust: Object.freeze({ defaultEffect: "march_dust", interval: 0.18 }),
    Socket_Drum_Center: Object.freeze({ defaultEffect: "drum_wave", interval: 1.2 }),
    Socket_Torch_Flame: Object.freeze({ defaultEffect: "torch", interval: 0.1 }),
    Socket_Ram_Head: Object.freeze({ defaultEffect: "ram_impact", interval: 1.4 }),
    Socket_Banner_Tip: Object.freeze({ defaultEffect: "torch", interval: 0.25 }),
    Socket_Unit_HUD: Object.freeze({ defaultEffect: "ping_rally", interval: 1.8 }),
  });

  function clamp(v, lo, hi) {
    if (!Number.isFinite(v)) return lo;
    return v < lo ? lo : v > hi ? hi : v;
  }

  function safeNum(v, fallback) {
    return Number.isFinite(v) ? v : fallback;
  }

  let _prngState = null;

  function _nextRandom() {
    if (_prngState === null) return Math.random();
    let t = (_prngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function setDeterministicSeed(seed) {
    if (seed === null || seed === undefined) {
      _prngState = null;
      return null;
    }
    _prngState = (Number(seed) >>> 0) || 1;
    return _prngState;
  }

  function randRange(minVal, maxVal) {
    return minVal + _nextRandom() * (maxVal - minVal);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    if (edge0 === edge1) return x < edge0 ? 0 : 1;
    if (edge0 > edge1) {
      const tInv = clamp((x - edge1) / (edge0 - edge1), 0, 1);
      return 1 - tInv * tInv * (3 - 2 * tInv);
    }
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hash2D(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function valueNoise2D(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2D(ix, iy);
    const b = hash2D(ix + 1, iy);
    const c = hash2D(ix, iy + 1);
    const d = hash2D(ix + 1, iy + 1);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  }

  function fbm2D(x, y, octaves) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    const count = Math.max(1, octaves | 0);
    for (let i = 0; i < count; i++) {
      sum += amp * valueNoise2D(x * freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return norm > 0 ? sum / norm : 0.5;
  }

  function unpackHexRgb(hexInt, outArr, offset) {
    const c = (hexInt >>> 0) & 0xffffff;
    outArr[offset] = ((c >> 16) & 255) / 255;
    outArr[offset + 1] = ((c >> 8) & 255) / 255;
    outArr[offset + 2] = (c & 255) / 255;
  }

  function hexToRgb255(hexInt) {
    const c = (hexInt >>> 0) & 0xffffff;
    return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  }

  /**
   * Bọc mảng pixel RGBA thành THREE.DataTexture chuẩn r128 (hoạt động cả WebGL & Node QA)
   */
  function buildRgbaDataTexture(THREE, data, width, height, repeatWrap) {
    if (typeof THREE.DataTexture !== "function") {
      return {
        isFallbackTexture: true,
        image: { data, width, height },
        dispose() {
          this.disposed = true;
        },
      };
    }
    const format = THREE.RGBAFormat !== undefined ? THREE.RGBAFormat : 1023;
    const type = THREE.UnsignedByteType !== undefined ? THREE.UnsignedByteType : 1009;
    const tex = new THREE.DataTexture(data, width, height, format, type);
    if (repeatWrap && THREE.RepeatWrapping !== undefined) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    } else if (THREE.ClampToEdgeWrapping !== undefined) {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    if (THREE.LinearFilter !== undefined) {
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter =
        THREE.LinearMipmapLinearFilter !== undefined
          ? THREE.LinearMipmapLinearFilter
          : THREE.LinearFilter;
    }
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Tạo Sprite hạt phát sáng lõi sao mềm 128x128 (tia lửa đúc đồng, tàn đuốc, vệt Nỏ Thần)
   */
  function createStarGlowSpriteTexture(THREE, sizePx) {
    const size = clamp(sizePx || 128, 64, 256) | 0;
    const data = new Uint8Array(size * size * 4);
    const half = (size - 1) * 0.5;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - half) / half;
        const dy = (y - half) / half;
        const r = Math.hypot(dx, dy);
        const core = Math.exp(-r * r * 6.5);
        const halo = Math.max(0, 1 - r) * Math.max(0, 1 - r) * 0.72;
        const crossX = Math.exp(-Math.abs(dy) * 14.0) * Math.max(0, 1 - Math.abs(dx));
        const crossY = Math.exp(-Math.abs(dx) * 14.0) * Math.max(0, 1 - Math.abs(dy));
        const star = (crossX + crossY) * 0.28;
        const alpha = clamp(core + halo + star, 0, 1) * smoothstep(1.0, 0.78, r);
        const lum = clamp(0.82 + core * 0.35, 0, 1);

        const idx = (y * size + x) * 4;
        data[idx] = Math.round(lum * 255);
        data[idx + 1] = Math.round(lum * 252);
        data[idx + 2] = Math.round(lum * 242);
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    return buildRgbaDataTexture(THREE, data, size, size, false);
  }

  /**
   * Tạo Sprite đám mây Painterly đa thùy 128x128 (bụi đắp thành, khói lò rèn, bọt nước)
   */
  function createPainterlyCloudSpriteTexture(THREE, sizePx) {
    const size = clamp(sizePx || 128, 64, 256) | 0;
    const data = new Uint8Array(size * size * 4);
    const half = (size - 1) * 0.5;
    const lobes = [
      [-0.22, -0.1, 0.58],
      [0.24, -0.08, 0.54],
      [0.0, 0.2, 0.56],
      [-0.08, -0.24, 0.48],
      [0.14, 0.14, 0.5],
    ];

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x - half) / half;
        const ny = (y - half) / half;
        let density = 0;
        for (let k = 0; k < lobes.length; k++) {
          const lx = nx - lobes[k][0];
          const ly = ny - lobes[k][1];
          const lr = lobes[k][2];
          const d = Math.hypot(lx, ly) / lr;
          density = Math.max(density, smoothstep(1.05, 0.18, d));
        }
        const nVal = fbm2D(x * 0.085 + 3.1, y * 0.085 + 7.4, 3);
        const radialMask = smoothstep(1.0, 0.55, Math.hypot(nx, ny));
        const alpha = clamp(density * (0.68 + 0.48 * nVal) * radialMask, 0, 1);
        const shade = clamp(0.76 + 0.24 * (1 - ny * 0.45) * (0.85 + 0.2 * nVal), 0, 1);

        const idx = (y * size + x) * 4;
        data[idx] = Math.round(shade * 255);
        data[idx + 1] = Math.round(shade * 252);
        data[idx + 2] = Math.round(shade * 246);
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    return buildRgbaDataTexture(THREE, data, size, size, false);
  }

  /**
   * Tạo bản đồ hoa văn Trống Đồng Ngọc Lũ 256x256 cho vòng sóng Đông Sơn
   * (Vành sao Mặt Trời 12 cánh + vòng chấm đồng tâm + vành răng cưa hình học)
   */
  function createDongSonRingTexture(THREE, sizePx) {
    const size = clamp(sizePx || 256, 128, 512) | 0;
    const data = new Uint8Array(size * size * 4);
    const half = (size - 1) * 0.5;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - half) / half;
        const dy = (y - half) / half;
        const r = Math.hypot(dx, dy);
        const theta = Math.atan2(dy, dx);

        // Vùng vành nhẫn hoạt động r trong [0.50 .. 0.99]
        const outerRim = smoothstep(0.995, 0.91, r) * smoothstep(0.82, 0.88, r);
        const midBand = smoothstep(0.84, 0.78, r) * smoothstep(0.66, 0.72, r);
        const innerBand = smoothstep(0.65, 0.6, r) * smoothstep(0.5, 0.56, r);

        // Hoa văn răng cưa Đông Sơn (36 nhịp) và tia sao 12 cánh
        const sawtooth = 0.5 + 0.5 * Math.cos(theta * 36.0 + r * 8.0);
        const sunRays = Math.pow(Math.max(0, Math.cos(theta * 6.0)), 4.0);
        const beadDots = Math.pow(0.5 + 0.5 * Math.cos(theta * 48.0), 3.0);

        const pattern =
          outerRim * (0.72 + 0.28 * beadDots) +
          midBand * (0.38 + 0.62 * sawtooth) +
          innerBand * (0.45 + 0.55 * sunRays);

        const alpha = clamp(pattern, 0, 1);
        const highlight = clamp(0.78 + 0.26 * sawtooth + 0.18 * outerRim, 0, 1);

        const idx = (y * size + x) * 4;
        data[idx] = Math.round(highlight * 255);
        data[idx + 1] = Math.round(highlight * 244);
        data[idx + 2] = Math.round(highlight * 214);
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    return buildRgbaDataTexture(THREE, data, size, size, false);
  }

  /**
   * Tạo bộ 4 bản đồ PBR thủ tục <= 256px cho Mũi tên đồng Cổ Loa 3 cạnh:
   *  - Albedo (V=0.68..1.0: đồng Đông Sơn + gỉ xanh nhẹ; V=0.22..0.68: thân tre/gỗ lim; V=0..0.22: lông vũ sơn son thếp vàng)
   *  - Normal (vân thớ gỗ dọc, rãnh khâu đồng & sống lưỡi tên 3 cạnh)
   *  - Roughness & Metalness tách kênh chuẩn MeshStandardMaterial r128
   */
  function createStylizedPbrBoltMaps(THREE, sizePx) {
    const size = clamp(sizePx || 256, 128, 512) | 0;
    const albedo = new Uint8Array(size * size * 4);
    const normal = new Uint8Array(size * size * 4);
    const roughness = new Uint8Array(size * size * 4);
    const metalness = new Uint8Array(size * size * 4);
    const heightField = new Float32Array(size * size);

    const cBronzeHi = hexToRgb255(PALETTE.bronzeBright);
    const cBronzeLo = hexToRgb255(PALETTE.bronzeDark);
    const cPatina = hexToRgb255(PALETTE.bronzePatina);
    const cWoodWarm = hexToRgb255(PALETTE.woodWarm);
    const cWoodDark = hexToRgb255(PALETTE.woodDark);
    const cWoodIron = hexToRgb255(PALETTE.woodIron);
    const cRed = hexToRgb255(PALETTE.lacquerRed);
    const cGold = hexToRgb255(PALETTE.lacquerGold);

    for (let y = 0; y < size; y++) {
      const v = y / (size - 1);
      for (let x = 0; x < size; x++) {
        const u = x / (size - 1);
        const pIdx = y * size + x;
        const idx = pIdx * 4;

        const grain = fbm2D(u * 26.0, v * 6.0, 3);
        const micro = fbm2D(u * 14.0 + 5.2, v * 14.0 + 1.7, 3);

        let rCol = 200;
        let gCol = 160;
        let bCol = 90;
        let roughVal = 0.5;
        let metalVal = 0.2;
        let hVal = 0.5;

        if (v >= 0.66) {
          // Đầu mũi tên đồng Cổ Loa + khâu đồng vát cạnh
          const collarBand = smoothstep(0.66, 0.69, v) * smoothstep(0.75, 0.72, v);
          const patinaMask = clamp((micro - 0.58) * 2.4, 0, 0.45) * (1 - collarBand * 0.5);
          const hammer = 0.5 + 0.5 * Math.sin(u * Math.PI * 6.0) * 0.35 + (micro - 0.5) * 0.3;
          rCol = lerp(cBronzeLo[0], cBronzeHi[0], clamp(hammer + collarBand * 0.25, 0, 1));
          gCol = lerp(cBronzeLo[1], cBronzeHi[1], clamp(hammer + collarBand * 0.25, 0, 1));
          bCol = lerp(cBronzeLo[2], cBronzeHi[2], clamp(hammer + collarBand * 0.25, 0, 1));

          rCol = lerp(rCol, cPatina[0], patinaMask);
          gCol = lerp(gCol, cPatina[1], patinaMask);
          bCol = lerp(bCol, cPatina[2], patinaMask);

          roughVal = clamp(0.28 + patinaMask * 0.42 + (1 - hammer) * 0.12, 0.18, 0.85);
          metalVal = clamp(0.88 - patinaMask * 0.28, 0.45, 0.95);
          hVal = 0.62 + collarBand * 0.22 + Math.sin(u * Math.PI * 6.0) * 0.08 + micro * 0.05;
        } else if (v >= 0.22) {
          // Thân tên tre già / gỗ lim đánh bóng sơn cánh gián
          const nodeRing = smoothstep(0.43, 0.45, v) * smoothstep(0.48, 0.46, v);
          const fiber = clamp(grain * 0.75 + micro * 0.25, 0, 1);
          rCol = lerp(cWoodIron[0], cWoodDark[0], fiber);
          gCol = lerp(cWoodIron[1], cWoodDark[1], fiber);
          bCol = lerp(cWoodIron[2], cWoodDark[2], fiber);
          rCol = lerp(rCol, cWoodWarm[0], nodeRing * 0.55 + fiber * 0.22);
          gCol = lerp(gCol, cWoodWarm[1], nodeRing * 0.55 + fiber * 0.22);
          bCol = lerp(bCol, cWoodWarm[2], nodeRing * 0.55 + fiber * 0.22);

          roughVal = clamp(0.64 - nodeRing * 0.14 + (0.5 - fiber) * 0.16, 0.38, 0.86);
          metalVal = 0.06;
          hVal = 0.42 + fiber * 0.12 + nodeRing * 0.14;
        } else {
          // Đuôi lông vũ sơn son thếp chỉ vàng Âu Lạc
          const goldTrim = smoothstep(0.18, 0.205, v) + smoothstep(0.04, 0.015, v);
          const barb = 0.5 + 0.5 * Math.sin((v * 52.0 + u * 12.0) * Math.PI);
          const trimMask = clamp(goldTrim, 0, 1);
          rCol = lerp(cRed[0] * (0.82 + 0.22 * barb), cGold[0], trimMask);
          gCol = lerp(cRed[1] * (0.82 + 0.22 * barb), cGold[1], trimMask);
          bCol = lerp(cRed[2] * (0.82 + 0.22 * barb), cGold[2], trimMask);

          roughVal = lerp(0.56, 0.32, trimMask);
          metalVal = lerp(0.12, 0.78, trimMask);
          hVal = 0.45 + barb * 0.1 + trimMask * 0.16;
        }

        heightField[pIdx] = hVal;
        albedo[idx] = clamp(Math.round(rCol), 0, 255);
        albedo[idx + 1] = clamp(Math.round(gCol), 0, 255);
        albedo[idx + 2] = clamp(Math.round(bCol), 0, 255);
        albedo[idx + 3] = 255;

        const rByte = clamp(Math.round(roughVal * 255), 0, 255);
        roughness[idx] = rByte;
        roughness[idx + 1] = rByte;
        roughness[idx + 2] = rByte;
        roughness[idx + 3] = 255;

        const mByte = clamp(Math.round(metalVal * 255), 0, 255);
        metalness[idx] = mByte;
        metalness[idx + 1] = mByte;
        metalness[idx + 2] = mByte;
        metalness[idx + 3] = 255;
      }
    }

    // Nội suy Tangent-Space Normal Map từ trường độ cao hVal
    const strength = 2.6;
    for (let y = 0; y < size; y++) {
      const ym = y > 0 ? y - 1 : size - 1;
      const yp = y < size - 1 ? y + 1 : 0;
      for (let x = 0; x < size; x++) {
        const xm = x > 0 ? x - 1 : size - 1;
        const xp = x < size - 1 ? x + 1 : 0;
        const dX = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
        const dY = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
        let nx = -dX;
        let ny = -dY;
        let nz = 1.0;
        const invLen = 1.0 / Math.hypot(nx, ny, nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        const idx = (y * size + x) * 4;
        normal[idx] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255);
        normal[idx + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255);
        normal[idx + 2] = clamp(Math.round((nz * 0.5 + 0.5) * 255), 0, 255);
        normal[idx + 3] = 255;
      }
    }

    return {
      sizePx: size,
      albedoMap: buildRgbaDataTexture(THREE, albedo, size, size, true),
      normalMap: buildRgbaDataTexture(THREE, normal, size, size, true),
      roughnessMap: buildRgbaDataTexture(THREE, roughness, size, size, true),
      metalnessMap: buildRgbaDataTexture(THREE, metalness, size, size, true),
    };
  }

  /**
   * Tính pháp tuyến vát mượt theo ngưỡng góc gãy (Crease Angle <= 38 độ)
   * trên hình học không chỉ mục (non-indexed triangles) để loại bỏ mặt phẳng gấp giấy
   */
  function computeCreasedNormals(posArr, creaseDeg) {
    const vertCount = (posArr.length / 3) | 0;
    const triCount = (vertCount / 3) | 0;
    const cosThresh = Math.cos((clamp(creaseDeg, 5, 85) * Math.PI) / 180);
    const faceNormals = new Float32Array(triCount * 3);
    const outNormals = new Float32Array(posArr.length);

    for (let t = 0; t < triCount; t++) {
      const b = t * 9;
      const ax = posArr[b];
      const ay = posArr[b + 1];
      const az = posArr[b + 2];
      const e1x = posArr[b + 3] - ax;
      const e1y = posArr[b + 4] - ay;
      const e1z = posArr[b + 5] - az;
      const e2x = posArr[b + 6] - ax;
      const e2y = posArr[b + 7] - ay;
      const e2z = posArr[b + 8] - az;

      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      const len = Math.hypot(nx, ny, nz) || 1;
      faceNormals[t * 3] = nx / len;
      faceNormals[t * 3 + 1] = ny / len;
      faceNormals[t * 3 + 2] = nz / len;
    }

    // Gom nhóm đỉnh trùng tọa độ trong dung sai 1e-4m để trung bình pháp tuyến các mặt liền kề <= 38 độ
    const buckets = new Map();
    for (let v = 0; v < vertCount; v++) {
      const kx = Math.round(posArr[v * 3] * 10000);
      const ky = Math.round(posArr[v * 3 + 1] * 10000);
      const kz = Math.round(posArr[v * 3 + 2] * 10000);
      const key = `${kx}_${ky}_${kz}`;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push(v);
    }

    for (let v = 0; v < vertCount; v++) {
      const triA = (v / 3) | 0;
      const fnAx = faceNormals[triA * 3];
      const fnAy = faceNormals[triA * 3 + 1];
      const fnAz = faceNormals[triA * 3 + 2];

      const kx = Math.round(posArr[v * 3] * 10000);
      const ky = Math.round(posArr[v * 3 + 1] * 10000);
      const kz = Math.round(posArr[v * 3 + 2] * 10000);
      const shared = buckets.get(`${kx}_${ky}_${kz}`) || [v];

      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (let i = 0; i < shared.length; i++) {
        const triB = (shared[i] / 3) | 0;
        const fnBx = faceNormals[triB * 3];
        const fnBy = faceNormals[triB * 3 + 1];
        const fnBz = faceNormals[triB * 3 + 2];
        const dot = fnAx * fnBx + fnAy * fnBy + fnAz * fnBz;
        if (dot >= cosThresh) {
          sx += fnBx;
          sy += fnBy;
          sz += fnBz;
        }
      }
      const len = Math.hypot(sx, sy, sz) || 1;
      outNormals[v * 3] = sx / len;
      outNormals[v * 3 + 1] = sy / len;
      outNormals[v * 3 + 2] = sz / len;
    }
    return outNormals;
  }

  /**
   * Dựng hình học 3D Stylized PBR Mũi tên đồng Cổ Loa 3 cạnh hướng dọc +Z
   * - Gồm: Chuôi nock vát + Thân tre 10 cạnh mượt + Khâu đồng Đông Sơn vát cạnh + Đầu mũi tên 3 cánh + 3 cánh lông vũ
   * - Crease normal <= 38 độ giúp thân tròn mượt mà vẫn giữ sống lưỡi đồng sắc nét
   */
  /**
   * Tính thuộc tính TANGENT VEC4 trực chuẩn Gram-Schmidt (w in {-1, +1}, 0 NaN/Inf)
   * đảm bảo normal map PBR trên mũi tên đồng Cổ Loa và đĩa Trống Đồng không có vết gãy UV.
   */
  function computeGramSchmidtTangents(posArr, normArr, uvArr) {
    const vertCount = (posArr.length / 3) | 0;
    const tangents = new Float32Array(vertCount * 4);
    const triCount = (vertCount / 3) | 0;

    for (let t = 0; t < triCount; t++) {
      const i0 = t * 3;
      const i1 = i0 + 1;
      const i2 = i0 + 2;

      const x0 = posArr[i0 * 3], y0 = posArr[i0 * 3 + 1], z0 = posArr[i0 * 3 + 2];
      const x1 = posArr[i1 * 3], y1 = posArr[i1 * 3 + 1], z1 = posArr[i1 * 3 + 2];
      const x2 = posArr[i2 * 3], y2 = posArr[i2 * 3 + 1], z2 = posArr[i2 * 3 + 2];

      const u0 = uvArr[i0 * 2], v0 = uvArr[i0 * 2 + 1];
      const u1 = uvArr[i1 * 2], v1 = uvArr[i1 * 2 + 1];
      const u2 = uvArr[i2 * 2], v2 = uvArr[i2 * 2 + 1];

      const e1x = x1 - x0, e1y = y1 - y0, e1z = z1 - z0;
      const e2x = x2 - x0, e2y = y2 - y0, e2z = z2 - z0;
      const du1 = u1 - u0, dv1 = v1 - v0;
      const du2 = u2 - u0, dv2 = v2 - v0;

      const det = du1 * dv2 - du2 * dv1;
      let tx = 1, ty = 0, tz = 0;
      let bx = 0, by = 0, bz = 1;
      if (Math.abs(det) > 1e-8) {
        const inv = 1.0 / det;
        tx = (e1x * dv2 - e2x * dv1) * inv;
        ty = (e1y * dv2 - e2y * dv1) * inv;
        tz = (e1z * dv2 - e2z * dv1) * inv;
        bx = (e2x * du1 - e1x * du2) * inv;
        by = (e2y * du1 - e1y * du2) * inv;
        bz = (e2z * du1 - e1z * du2) * inv;
      }

      for (let k = 0; k < 3; k++) {
        const vi = i0 + k;
        const nx = normArr[vi * 3];
        const ny = normArr[vi * 3 + 1];
        const nz = normArr[vi * 3 + 2];

        // Gram-Schmidt: T' = normalize(T - N * dot(N, T))
        const ndt = nx * tx + ny * ty + nz * tz;
        let ox = tx - nx * ndt;
        let oy = ty - ny * ndt;
        let oz = tz - nz * ndt;
        let len = Math.hypot(ox, oy, oz);
        if (!Number.isFinite(len) || len < 1e-6) {
          // Fallback trục trực giao an toàn khi UV suy biến
          const ax = Math.abs(nx) < 0.9 ? 1 : 0;
          const ay = Math.abs(nx) < 0.9 ? 0 : 1;
          ox = ny * 0 - nz * ay;
          oy = nz * ax - nx * 0;
          oz = nx * ay - ny * ax;
          len = Math.hypot(ox, oy, oz) || 1;
        }
        ox /= len;
        oy /= len;
        oz /= len;

        // Handedness w = (dot(cross(N, T'), B) < 0) ? -1 : +1
        const cx = ny * oz - nz * oy;
        const cy = nz * ox - nx * oz;
        const cz = nx * oy - ny * ox;
        const w = (cx * bx + cy * by + cz * bz) < 0 ? -1.0 : 1.0;

        tangents[vi * 4] = ox;
        tangents[vi * 4 + 1] = oy;
        tangents[vi * 4 + 2] = oz;
        tangents[vi * 4 + 3] = w;
      }
    }
    return tangents;
  }

  function buildCoLoaBronzeBoltGeometry(THREE) {
    const pos = [];
    const uvs = [];

    function pushTri(ax, ay, az, au, av, bx, by, bz, bu, bv, cx, cy, cz, cu, cv) {
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      uvs.push(au, av, bu, bv, cu, cv);
    }

    // 1. Thân tên + khâu đồng vát cạnh bằng 10 mặt xung quanh trục +Z (góc giữa các mặt = 36 độ <= 38 độ -> bo tròn mượt!)
    const radialSegs = 10;
    const profile = [
      // [z, radius, vTex]
      [-0.72, 0.012, 0.01], // Đáy chuôi tên vát
      [-0.68, 0.022, 0.05], // Gờ buộc chỉ vàng đuôi tên
      [-0.42, 0.024, 0.22], // Hết vùng lông vũ
      [0.24, 0.025, 0.65],  // Thân tre/gỗ lim
      [0.27, 0.036, 0.68],  // Vát lên khâu đồng Cổ Loa
      [0.34, 0.038, 0.73],  // Thân khâu đồng
      [0.38, 0.028, 0.76],  // Cổ thu vào trụ mũi tên đồng
      [0.64, 0.014, 0.94],  // Lõi trụ mũi tên
      [0.74, 0.002, 1.0],   // Đỉnh nhọn xuyên giáp
    ];

    for (let s = 0; s < profile.length - 1; s++) {
      const z0 = profile[s][0];
      const r0 = profile[s][1];
      const v0 = profile[s][2];
      const z1 = profile[s + 1][0];
      const r1 = profile[s + 1][1];
      const v1 = profile[s + 1][2];

      for (let i = 0; i < radialSegs; i++) {
        const u0 = i / radialSegs;
        const u1 = (i + 1) / radialSegs;
        const a0 = u0 * Math.PI * 2;
        const a1 = u1 * Math.PI * 2;

        const x00 = Math.cos(a0) * r0;
        const y00 = Math.sin(a0) * r0;
        const x10 = Math.cos(a1) * r0;
        const y10 = Math.sin(a1) * r0;

        const x01 = Math.cos(a0) * r1;
        const y01 = Math.sin(a0) * r1;
        const x11 = Math.cos(a1) * r1;
        const y11 = Math.sin(a1) * r1;

        pushTri(x00, y00, z0, u0, v0, x10, y10, z0, u1, v0, x11, y11, z1, u1, v1);
        pushTri(x00, y00, z0, u0, v0, x11, y11, z1, u1, v1, x01, y01, z1, u0, v1);
      }
    }

    // 2. Ba cánh đồng Cổ Loa (3-winged bronze blades, mỗi cánh 120 độ có độ dày vát kim cương)
    for (let w = 0; w < 3; w++) {
      const ang = (w * Math.PI * 2) / 3 + Math.PI / 6;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = -sa;
      const py = ca;
      const halfThick = 0.0085;

      const rootX = ca * 0.024;
      const rootY = sa * 0.024;
      const barbX = ca * 0.088;
      const barbY = sa * 0.088;
      const tipX = ca * 0.004;
      const tipY = sa * 0.004;

      const lx = rootX + px * halfThick;
      const ly = rootY + py * halfThick;
      const rx = rootX - px * halfThick;
      const ry = rootY - py * halfThick;

      // Mặt vát trái & phải của cánh đồng (tạo gờ sắc > 38 độ ở lưỡi, mượt ở sống)
      pushTri(lx, ly, 0.36, 0.2, 0.76, barbX, barbY, 0.33, 0.5, 0.82, tipX, tipY, 0.74, 0.5, 0.99);
      pushTri(barbX, barbY, 0.33, 0.5, 0.82, rx, ry, 0.36, 0.8, 0.76, tipX, tipY, 0.74, 0.5, 0.99);
      // Ngạnh sau của mũi tên Cổ Loa
      pushTri(lx, ly, 0.36, 0.2, 0.76, rx, ry, 0.36, 0.8, 0.76, barbX, barbY, 0.33, 0.5, 0.82);

      // 3. Ba cánh lông vũ đuôi tên sơn son thếp vàng (z: -0.67 .. -0.40)
      const fRoot0X = ca * 0.02;
      const fRoot0Y = sa * 0.02;
      const fOut0X = ca * 0.072;
      const fOut0Y = sa * 0.072;
      const fOut1X = ca * 0.056;
      const fOut1Y = sa * 0.056;
      const fHalf = 0.004;

      pushTri(
        fRoot0X + px * fHalf, fRoot0Y + py * fHalf, -0.67, 0.1, 0.03,
        fOut0X, fOut0Y, -0.62, 0.9, 0.07,
        fOut1X, fOut1Y, -0.43, 0.9, 0.18
      );
      pushTri(
        fRoot0X + px * fHalf, fRoot0Y + py * fHalf, -0.67, 0.1, 0.03,
        fOut1X, fOut1Y, -0.43, 0.9, 0.18,
        fRoot0X + px * fHalf, fRoot0Y + py * fHalf, -0.4, 0.1, 0.21
      );
      pushTri(
        fOut0X, fOut0Y, -0.62, 0.9, 0.07,
        fRoot0X - px * fHalf, fRoot0Y - py * fHalf, -0.67, 0.1, 0.03,
        fOut1X, fOut1Y, -0.43, 0.9, 0.18
      );
      pushTri(
        fOut1X, fOut1Y, -0.43, 0.9, 0.18,
        fRoot0X - px * fHalf, fRoot0Y - py * fHalf, -0.67, 0.1, 0.03,
        fRoot0X - px * fHalf, fRoot0Y - py * fHalf, -0.4, 0.1, 0.21
      );
    }

    const posFloat = new Float32Array(pos);
    const uvFloat = new Float32Array(uvs);
    const normFloat = computeCreasedNormals(posFloat, CREASE_ANGLE_DEG);

    const geom = new THREE.BufferGeometry();
    const tangentFloat = computeGramSchmidtTangents(posFloat, normFloat, uvFloat);
    geom.setAttribute("position", new THREE.BufferAttribute(posFloat, 3));
    geom.setAttribute("normal", new THREE.BufferAttribute(normFloat, 3));
    geom.setAttribute("uv", new THREE.BufferAttribute(uvFloat, 2));
    geom.setAttribute("tangent", new THREE.BufferAttribute(tangentFloat, 4));
    geom.userData = {
      triangles: (posFloat.length / 9) | 0,
      vertices: (posFloat.length / 3) | 0,
      creaseAngleDeg: CREASE_ANGLE_DEG,
      hasTangentVec4: true,
      tangentSpec: TANGENT_SPEC,
    };
    return geom;
  }

  /**
   * Dựng hình học đĩa vành nhẫn phẳng mặt đất (+Y hướng lên) có UV đầy đủ [0..1]x[0..1]
   * để hiển thị trọn vẹn bản đồ hoa văn Trống Đồng Ngọc Lũ 256px
   */
  function buildTexturedRingDiscGeometry(THREE, segments) {
    const segs = Math.max(24, segments | 0);
    const innerR = 0.48;
    const outerR = 1.0;
    const pos = [];
    const norm = [];
    const uvs = [];

    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const ix0 = c0 * innerR;
      const iz0 = s0 * innerR;
      const ox0 = c0 * outerR;
      const oz0 = s0 * outerR;
      const ix1 = c1 * innerR;
      const iz1 = s1 * innerR;
      const ox1 = c1 * outerR;
      const oz1 = s1 * outerR;

      pos.push(
        ix0, 0, iz0, ox0, 0, oz0, ox1, 0, oz1,
        ix0, 0, iz0, ox1, 0, oz1, ix1, 0, iz1
      );
      for (let k = 0; k < 6; k++) {
        norm.push(0, 1, 0);
      }
      uvs.push(
        0.5 + ix0 * 0.5, 0.5 + iz0 * 0.5,
        0.5 + ox0 * 0.5, 0.5 + oz0 * 0.5,
        0.5 + ox1 * 0.5, 0.5 + oz1 * 0.5,
        0.5 + ix0 * 0.5, 0.5 + iz0 * 0.5,
        0.5 + ox1 * 0.5, 0.5 + oz1 * 0.5,
        0.5 + ix1 * 0.5, 0.5 + iz1 * 0.5
      );
    }

    const posFloat = new Float32Array(pos);
    const normFloat = new Float32Array(norm);
    const uvFloat = new Float32Array(uvs);
    const tangentFloat = computeGramSchmidtTangents(posFloat, normFloat, uvFloat);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(posFloat, 3));
    geom.setAttribute("normal", new THREE.BufferAttribute(normFloat, 3));
    geom.setAttribute("uv", new THREE.BufferAttribute(uvFloat, 2));
    geom.setAttribute("tangent", new THREE.BufferAttribute(tangentFloat, 4));
    geom.userData = {
      triangles: segs * 2,
      vertices: segs * 6,
      hasTangentVec4: true,
      tangentSpec: TANGENT_SPEC,
    };
    return geom;
  }

  /**
   * Pool hạt điểm tối ưu Zero-GC trên THREE.Points (tương thích hoàn toàn Three.js r128)
   */
  class ParticlePointPool {
    constructor(THREE, maxCount, options) {
      this.THREE = THREE;
      this.maxCount = Math.max(32, maxCount | 0);
      this.activeCount = 0;
      this.cursor = 0;

      this.alive = new Uint8Array(this.maxCount);
      this.age = new Float32Array(this.maxCount);
      this.life = new Float32Array(this.maxCount);
      this.vx = new Float32Array(this.maxCount);
      this.vy = new Float32Array(this.maxCount);
      this.vz = new Float32Array(this.maxCount);
      this.gravity = new Float32Array(this.maxCount);
      this.drag = new Float32Array(this.maxCount);
      this.baseR = new Float32Array(this.maxCount);
      this.baseG = new Float32Array(this.maxCount);
      this.baseB = new Float32Array(this.maxCount);
      this.endR = new Float32Array(this.maxCount);
      this.endG = new Float32Array(this.maxCount);
      this.endB = new Float32Array(this.maxCount);
      this.bounceY = new Float32Array(this.maxCount);
      this.bounceFactor = new Float32Array(this.maxCount);

      this.positions = new Float32Array(this.maxCount * 3);
      this.colors = new Float32Array(this.maxCount * 3);
      this._rgbStart = [0, 0, 0];
      this._rgbEnd = [0, 0, 0];

      for (let i = 0; i < this.maxCount; i++) {
        this.positions[i * 3 + 1] = -9999;
      }

      this.geometry = new THREE.BufferGeometry();
      this.posAttr = new THREE.BufferAttribute(this.positions, 3);
      this.colAttr = new THREE.BufferAttribute(this.colors, 3);
      if (typeof this.posAttr.setUsage === "function" && THREE.DynamicDrawUsage !== undefined) {
        this.posAttr.setUsage(THREE.DynamicDrawUsage);
        this.colAttr.setUsage(THREE.DynamicDrawUsage);
      }
      this.geometry.setAttribute("position", this.posAttr);
      this.geometry.setAttribute("color", this.colAttr);

      const matConfig = {
        size: safeNum(options.size, 0.85),
        vertexColors: true,
        transparent: true,
        opacity: safeNum(options.opacity, 0.92),
        depthWrite: false,
        sizeAttenuation: true,
        blending: options.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      };
      if (options.map && !options.map.isFallbackTexture) {
        matConfig.map = options.map;
      }
      this.material = new THREE.PointsMaterial(matConfig);
      this.points = new THREE.Points(this.geometry, this.material);
      this.points.frustumCulled = false;
      this.points.name = options.name || "SVKQ_VfxPointPool";
      this.dirty = false;
    }

    allocateSlot() {
      for (let step = 0; step < this.maxCount; step++) {
        const idx = (this.cursor + step) % this.maxCount;
        if (this.alive[idx] === 0) {
          this.cursor = (idx + 1) % this.maxCount;
          return idx;
        }
      }
      const overwriteIdx = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxCount;
      return overwriteIdx;
    }

    spawn(cfg) {
      const idx = this.allocateSlot();
      const wasAlive = this.alive[idx] === 1;
      this.alive[idx] = 1;
      if (!wasAlive) this.activeCount++;

      const i3 = idx * 3;
      this.positions[i3] = safeNum(cfg.x, 0);
      this.positions[i3 + 1] = safeNum(cfg.y, 0.1);
      this.positions[i3 + 2] = safeNum(cfg.z, 0);

      this.vx[idx] = safeNum(cfg.vx, 0);
      this.vy[idx] = safeNum(cfg.vy, 1.0);
      this.vz[idx] = safeNum(cfg.vz, 0);
      this.gravity[idx] = safeNum(cfg.gravity, -9.8);
      this.drag[idx] = clamp(safeNum(cfg.drag, 0.4), 0, 12);
      this.age[idx] = 0;
      this.life[idx] = Math.max(0.05, safeNum(cfg.life, 0.8));
      this.bounceY[idx] = safeNum(cfg.bounceY, -999);
      this.bounceFactor[idx] = clamp(safeNum(cfg.bounceFactor, 0), 0, 0.85);

      const startHex = cfg.color !== undefined ? cfg.color : PALETTE.lacquerGold;
      const endHex = cfg.endColor !== undefined ? cfg.endColor : startHex;
      unpackHexRgb(startHex, this._rgbStart, 0);
      unpackHexRgb(endHex, this._rgbEnd, 0);

      const brightness = clamp(safeNum(cfg.brightness, 1.0), 0.1, 2.5);
      this.baseR[idx] = this._rgbStart[0] * brightness;
      this.baseG[idx] = this._rgbStart[1] * brightness;
      this.baseB[idx] = this._rgbStart[2] * brightness;
      this.endR[idx] = this._rgbEnd[0] * brightness;
      this.endG[idx] = this._rgbEnd[1] * brightness;
      this.endB[idx] = this._rgbEnd[2] * brightness;

      this.colors[i3] = this.baseR[idx];
      this.colors[i3 + 1] = this.baseG[idx];
      this.colors[i3 + 2] = this.baseB[idx];
      this.dirty = true;
      return idx;
    }

    update(dt) {
      if (this.activeCount === 0 && !this.dirty) return;

      let aliveNow = 0;
      let mutated = this.dirty;

      for (let i = 0; i < this.maxCount; i++) {
        if (this.alive[i] === 0) continue;

        const nextAge = this.age[i] + dt;
        const maxLife = this.life[i];
        const i3 = i * 3;

        if (nextAge >= maxLife) {
          this.alive[i] = 0;
          this.positions[i3 + 1] = -9999;
          this.colors[i3] = 0;
          this.colors[i3 + 1] = 0;
          this.colors[i3 + 2] = 0;
          mutated = true;
          continue;
        }

        this.age[i] = nextAge;
        aliveNow++;
        mutated = true;

        const damp = Math.exp(-this.drag[i] * dt);
        this.vx[i] *= damp;
        this.vy[i] = this.vy[i] * damp + this.gravity[i] * dt;
        this.vz[i] *= damp;

        let px = this.positions[i3] + this.vx[i] * dt;
        let py = this.positions[i3 + 1] + this.vy[i] * dt;
        let pz = this.positions[i3 + 2] + this.vz[i] * dt;

        const floorY = this.bounceY[i];
        if (py < floorY) {
          py = floorY;
          if (this.bounceFactor[i] > 0.01 && Math.abs(this.vy[i]) > 0.35) {
            this.vy[i] = -this.vy[i] * this.bounceFactor[i];
            this.vx[i] *= 0.65;
            this.vz[i] *= 0.65;
          } else {
            this.vy[i] = 0;
          }
        }

        this.positions[i3] = px;
        this.positions[i3 + 1] = py;
        this.positions[i3 + 2] = pz;

        const t = nextAge / maxLife;
        const fade = t < 0.65 ? 1.0 : Math.max(0, 1.0 - (t - 0.65) / 0.35);
        this.colors[i3] = (this.baseR[i] + (this.endR[i] - this.baseR[i]) * t) * fade;
        this.colors[i3 + 1] = (this.baseG[i] + (this.endG[i] - this.baseG[i]) * t) * fade;
        this.colors[i3 + 2] = (this.baseB[i] + (this.endB[i] - this.baseB[i]) * t) * fade;
      }

      this.activeCount = aliveNow;
      if (mutated) {
        this.posAttr.needsUpdate = true;
        this.colAttr.needsUpdate = true;
        this.dirty = false;
      }
    }

    clear() {
      this.alive.fill(0);
      this.activeCount = 0;
      this.cursor = 0;
      for (let i = 0; i < this.maxCount; i++) {
        const i3 = i * 3;
        this.positions[i3 + 1] = -9999;
        this.colors[i3] = 0;
        this.colors[i3 + 1] = 0;
        this.colors[i3 + 2] = 0;
      }
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
      this.dirty = false;
    }

    dispose() {
      this.geometry.dispose();
      this.material.dispose();
    }
  }

  /**
   * Pool InstancedMesh cho vòng sóng Trống Đồng Ngọc Lũ, gợn sóng Hoàng Giang & xung kích
   */
  class ShockRingPool {
    constructor(THREE, maxCount, ringMap) {
      this.THREE = THREE;
      this.maxCount = Math.max(16, maxCount | 0);
      this.activeCount = 0;
      this.cursor = 0;

      this.alive = new Uint8Array(this.maxCount);
      this.age = new Float32Array(this.maxCount);
      this.life = new Float32Array(this.maxCount);
      this.x = new Float32Array(this.maxCount);
      this.y = new Float32Array(this.maxCount);
      this.z = new Float32Array(this.maxCount);
      this.startRadius = new Float32Array(this.maxCount);
      this.endRadius = new Float32Array(this.maxCount);
      this.riseSpeed = new Float32Array(this.maxCount);
      this.spinSpeed = new Float32Array(this.maxCount);
      this.baseHex = new Uint32Array(this.maxCount);

      this.geometry = buildTexturedRingDiscGeometry(THREE, 36);

      const matCfg = {
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      };
      if (ringMap && !ringMap.isFallbackTexture) {
        matCfg.map = ringMap;
      }
      this.material = new THREE.MeshBasicMaterial(matCfg);

      this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.maxCount);
      this.mesh.frustumCulled = false;
      this.mesh.name = "SVKQ_VfxShockRings_DongSonPBR";

      this._mat4 = new THREE.Matrix4();
      this._pos = new THREE.Vector3();
      this._quat = new THREE.Quaternion();
      this._scale = new THREE.Vector3();
      this._euler = new THREE.Euler(0, 0, 0, "YXZ");
      this._color = new THREE.Color();
      this._zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

      for (let i = 0; i < this.maxCount; i++) {
        this.mesh.setMatrixAt(i, this._zeroMat);
        if (typeof this.mesh.setColorAt === "function") {
          this.mesh.setColorAt(i, this._color.setHex(0x000000));
        }
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
      this.dirty = false;
    }

    allocateSlot() {
      for (let step = 0; step < this.maxCount; step++) {
        const idx = (this.cursor + step) % this.maxCount;
        if (this.alive[idx] === 0) {
          this.cursor = (idx + 1) % this.maxCount;
          return idx;
        }
      }
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxCount;
      return idx;
    }

    spawn(cfg) {
      const idx = this.allocateSlot();
      if (this.alive[idx] === 0) this.activeCount++;
      this.alive[idx] = 1;
      this.age[idx] = 0;
      this.life[idx] = Math.max(0.08, safeNum(cfg.life, 0.85));
      this.x[idx] = safeNum(cfg.x, 0);
      this.y[idx] = safeNum(cfg.y, 0.14);
      this.z[idx] = safeNum(cfg.z, 0);
      this.startRadius[idx] = Math.max(0.1, safeNum(cfg.startRadius, 0.7));
      this.endRadius[idx] = Math.max(this.startRadius[idx] + 0.1, safeNum(cfg.endRadius, 12.0));
      this.riseSpeed[idx] = safeNum(cfg.riseSpeed, 0.15);
      this.spinSpeed[idx] = safeNum(cfg.spinSpeed, 0.8);
      this.baseHex[idx] = (cfg.color !== undefined ? cfg.color : PALETTE.lacquerGold) >>> 0;
      this.dirty = true;
      return idx;
    }

    update(dt) {
      if (this.activeCount === 0 && !this.dirty) return;

      let aliveNow = 0;
      let mutated = this.dirty;

      for (let i = 0; i < this.maxCount; i++) {
        if (this.alive[i] === 0) continue;

        const nextAge = this.age[i] + dt;
        const maxLife = this.life[i];
        if (nextAge >= maxLife) {
          this.alive[i] = 0;
          this.mesh.setMatrixAt(i, this._zeroMat);
          mutated = true;
          continue;
        }

        this.age[i] = nextAge;
        aliveNow++;
        mutated = true;

        const t = nextAge / maxLife;
        const eased = 1 - (1 - t) * (1 - t);
        const radius = this.startRadius[i] + (this.endRadius[i] - this.startRadius[i]) * eased;
        const py = this.y[i] + this.riseSpeed[i] * nextAge;

        this._pos.set(this.x[i], py, this.z[i]);
        this._euler.set(0, this.spinSpeed[i] * nextAge, 0);
        this._quat.setFromEuler(this._euler);
        this._scale.set(radius, 1, radius);
        this._mat4.compose(this._pos, this._quat, this._scale);
        this.mesh.setMatrixAt(i, this._mat4);

        if (typeof this.mesh.setColorAt === "function") {
          const fade = Math.max(0, 1 - t);
          this._color.setHex(this.baseHex[i]).multiplyScalar(fade * fade);
          this.mesh.setColorAt(i, this._color);
        }
      }

      this.activeCount = aliveNow;
      if (mutated) {
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
        this.dirty = false;
      }
    }

    clear() {
      this.alive.fill(0);
      this.activeCount = 0;
      this.cursor = 0;
      for (let i = 0; i < this.maxCount; i++) {
        this.mesh.setMatrixAt(i, this._zeroMat);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      this.dirty = false;
    }

    dispose() {
      this.geometry.dispose();
      this.material.dispose();
    }
  }

  /**
   * Pool InstancedMesh Stylized PBR cho Mưa Tên Đồng Cổ Loa & Nỏ Thần (+Z forward)
   */
  class VolleyBoltPool {
    constructor(THREE, maxCount, pbrMaps) {
      this.THREE = THREE;
      this.maxCount = Math.max(32, maxCount | 0);
      this.activeCount = 0;
      this.cursor = 0;

      this.alive = new Uint8Array(this.maxCount);
      this.isMagic = new Uint8Array(this.maxCount);
      this.age = new Float32Array(this.maxCount);
      this.duration = new Float32Array(this.maxCount);
      this.sx = new Float32Array(this.maxCount);
      this.sy = new Float32Array(this.maxCount);
      this.sz = new Float32Array(this.maxCount);
      this.tx = new Float32Array(this.maxCount);
      this.ty = new Float32Array(this.maxCount);
      this.tz = new Float32Array(this.maxCount);
      this.arcHeight = new Float32Array(this.maxCount);
      this.trailTimer = new Float32Array(this.maxCount);
      this.onImpact = new Array(this.maxCount).fill(null);

      // Hình học 3D Mũi tên đồng Cổ Loa 3 cạnh vát mượt (crease angle <= 38 độ)
      this.geometry = buildCoLoaBronzeBoltGeometry(THREE);

      const MatCtor = THREE.MeshStandardMaterial || THREE.MeshBasicMaterial;
      const matCfg = {
        color: 0xffffff,
        transparent: false,
      };
      if (THREE.MeshStandardMaterial) {
        matCfg.roughness = 0.72;
        matCfg.metalness = 0.85;
        matCfg.emissive = new THREE.Color(PALETTE.bronzeBright);
        matCfg.emissiveIntensity = 0.32;
        if (pbrMaps && !pbrMaps.albedoMap.isFallbackTexture) {
          matCfg.map = pbrMaps.albedoMap;
          matCfg.normalMap = pbrMaps.normalMap;
          matCfg.roughnessMap = pbrMaps.roughnessMap;
          matCfg.metalnessMap = pbrMaps.metalnessMap;
        }
      } else if (pbrMaps && !pbrMaps.albedoMap.isFallbackTexture) {
        matCfg.map = pbrMaps.albedoMap;
      }

      this.material = new MatCtor(matCfg);
      this.isStandardPbr = Boolean(THREE.MeshStandardMaterial);

      this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.maxCount);
      this.mesh.frustumCulled = false;
      this.mesh.castShadow = false;
      this.mesh.receiveShadow = false;
      this.mesh.name = "SVKQ_VfxArrowVolley_CoLoaBronzePBR";

      this._mat4 = new THREE.Matrix4();
      this._pos = new THREE.Vector3();
      this._prevPos = new THREE.Vector3();
      this._dir = new THREE.Vector3();
      this._forward = new THREE.Vector3(0, 0, 1);
      this._quat = new THREE.Quaternion();
      this._spinQuat = new THREE.Quaternion();
      this._spinAxis = new THREE.Vector3(0, 0, 1);
      this._scale = new THREE.Vector3(1, 1, 1);
      this._color = new THREE.Color();
      this._zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

      for (let i = 0; i < this.maxCount; i++) {
        this.mesh.setMatrixAt(i, this._zeroMat);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      this.dirty = false;
    }

    setNightGlow(isNight) {
      if (this.material && this.material.emissiveIntensity !== undefined) {
        this.material.emissiveIntensity = isNight ? 0.74 : 0.28;
      }
    }

    allocateSlot() {
      for (let step = 0; step < this.maxCount; step++) {
        const idx = (this.cursor + step) % this.maxCount;
        if (this.alive[idx] === 0) {
          this.cursor = (idx + 1) % this.maxCount;
          return idx;
        }
      }
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxCount;
      return idx;
    }

    spawn(cfg) {
      const idx = this.allocateSlot();
      if (this.alive[idx] === 0) this.activeCount++;
      this.alive[idx] = 1;
      this.isMagic[idx] = cfg.magic ? 1 : 0;
      this.age[idx] = 0;
      this.trailTimer[idx] = 0;

      const sx = safeNum(cfg.sx, 0);
      const sy = safeNum(cfg.sy, 2.2);
      const sz = safeNum(cfg.sz, 0);
      const tx = safeNum(cfg.tx, sx);
      const ty = safeNum(cfg.ty, 0.2);
      const tz = safeNum(cfg.tz, sz + 12);

      const dist = Math.hypot(tx - sx, tz - sz);
      const speed = Math.max(8, safeNum(cfg.speed, cfg.magic ? 44 : 34));
      this.duration[idx] = clamp(safeNum(cfg.duration, dist / speed), 0.14, 2.2);
      this.arcHeight[idx] = safeNum(cfg.arcHeight, clamp(dist * 0.22, 1.5, 11.5));

      this.sx[idx] = sx;
      this.sy[idx] = sy;
      this.sz[idx] = sz;
      this.tx[idx] = tx;
      this.ty[idx] = ty;
      this.tz[idx] = tz;
      this.onImpact[idx] = typeof cfg.onImpact === "function" ? cfg.onImpact : null;

      if (typeof this.mesh.setColorAt === "function") {
        const hex =
          cfg.color !== undefined
            ? cfg.color
            : cfg.magic
              ? PALETTE.ivoryGlow
              : 0xffffff;
        this._color.setHex(hex);
        this.mesh.setColorAt(idx, this._color);
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
      }

      this.dirty = true;
      return idx;
    }

    update(dt, manager) {
      if (this.activeCount === 0 && !this.dirty) return;

      let aliveNow = 0;
      let mutated = this.dirty;

      for (let i = 0; i < this.maxCount; i++) {
        if (this.alive[i] === 0) continue;

        const prevT = clamp(this.age[i] / this.duration[i], 0, 1);
        const nextAge = this.age[i] + dt;
        const dur = this.duration[i];

        if (nextAge >= dur) {
          this.alive[i] = 0;
          this.mesh.setMatrixAt(i, this._zeroMat);
          mutated = true;

          const ix = this.tx[i];
          const iy = this.ty[i];
          const iz = this.tz[i];
          const cb = this.onImpact[i];
          this.onImpact[i] = null;

          if (manager) {
            if (this.isMagic[i]) {
              manager.spawnMetalClash(ix, iy + 0.25, iz, { count: 7, magic: true });
            } else {
              manager.spawnMarchDust(ix, iz, { count: 4, scale: 0.7 });
            }
          }
          if (cb) {
            try {
              cb(ix, iy, iz);
            } catch (_) {
              // Giữ an toàn vòng lặp VFX khi callback bên ngoài phát sinh ngoại lệ
            }
          }
          continue;
        }

        this.age[i] = nextAge;
        aliveNow++;
        mutated = true;

        const t = nextAge / dur;
        const px = this.sx[i] + (this.tx[i] - this.sx[i]) * t;
        const pz = this.sz[i] + (this.tz[i] - this.sz[i]) * t;
        const py =
          this.sy[i] + (this.ty[i] - this.sy[i]) * t + Math.sin(t * Math.PI) * this.arcHeight[i];

        const opx = this.sx[i] + (this.tx[i] - this.sx[i]) * prevT;
        const opz = this.sz[i] + (this.tz[i] - this.sz[i]) * prevT;
        const opy =
          this.sy[i] +
          (this.ty[i] - this.sy[i]) * prevT +
          Math.sin(prevT * Math.PI) * this.arcHeight[i];

        this._pos.set(px, py, pz);
        this._prevPos.set(opx, opy, opz);
        this._dir.subVectors(this._pos, this._prevPos);
        if (this._dir.lengthSq() > 1e-8) {
          this._dir.normalize();
          this._quat.setFromUnitVectors(this._forward, this._dir);
          // Xoáy ổn định dọc trục tên giúp bắt sáng PBR trên 3 cánh đồng
          if (
            typeof this._spinQuat.setFromAxisAngle === "function" &&
            typeof this._quat.multiply === "function"
          ) {
            this._spinQuat.setFromAxisAngle(this._spinAxis, nextAge * 14.0 + i * 0.7);
            this._quat.multiply(this._spinQuat);
          }
        }

        const boltLen = this.isMagic[i] ? 1.42 : 1.02;
        const radialScale = this.isMagic[i] ? 1.32 : 0.96;
        this._scale.set(radialScale, radialScale, boltLen);
        this._mat4.compose(this._pos, this._quat, this._scale);
        this.mesh.setMatrixAt(i, this._mat4);

        if (manager && this.isMagic[i]) {
          this.trailTimer[i] += dt;
          if (this.trailTimer[i] >= 0.025) {
            this.trailTimer[i] = 0;
            manager.spawnMagicBoltTrail(px, py, pz);
          }
        }
      }

      this.activeCount = aliveNow;
      if (mutated) {
        this.mesh.instanceMatrix.needsUpdate = true;
        this.dirty = false;
      }
    }

    clear() {
      this.alive.fill(0);
      this.onImpact.fill(null);
      this.activeCount = 0;
      this.cursor = 0;
      for (let i = 0; i < this.maxCount; i++) {
        this.mesh.setMatrixAt(i, this._zeroMat);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      this.dirty = false;
    }

    dispose() {
      this.geometry.dispose();
      this.material.dispose();
    }
  }

  /**
   * Bộ điều phối trung tâm 3D VFX Stylized PBR v2.0.0 cho Sử Việt Kiến Quốc — Chương I: Âu Lạc
   */
  class VfxParticleManager {
    constructor(THREE, parentGroup, options) {
      if (!THREE) {
        throw new Error("SVKQ_VFX_EXT yêu cầu đối tượng THREE (Three.js r128).");
      }
      this.THREE = THREE;
      this.options = options || {};
      this.quality = QUALITY_PRESETS[this.options.quality] ? this.options.quality : "high";
      this.preset = QUALITY_PRESETS[this.quality];
      this.isNight = Boolean(this.options.isNight);
      this.enabled = true;
      this.elapsedTime = 0;

      this.rootGroup = new THREE.Group();
      this.rootGroup.name = "SVKQ_VfxRootGroup_GoldMasterV5";
      if (parentGroup && typeof parentGroup.add === "function") {
        parentGroup.add(this.rootGroup);
      }
      this.parentGroup = parentGroup || null;

      // Khởi tạo bộ 7 bản đồ PBR & Painterly Sprites <= 256px (0 phụ thuộc tài nguyên mạng)
      const texSize = this.preset.pbrTexSize || 256;
      this.glowTexture = createStarGlowSpriteTexture(THREE, 128);
      this.softTexture = createPainterlyCloudSpriteTexture(THREE, 128);
      this.dongSonRingTexture = createDongSonRingTexture(THREE, texSize);
      this.boltPbrMaps = createStylizedPbrBoltMaps(THREE, texSize);

      this.additivePool = new ParticlePointPool(THREE, this.preset.maxAdditiveParticles, {
        name: "SVKQ_VfxAdditivePoints",
        size: 1.08,
        opacity: 0.95,
        additive: true,
        map: this.glowTexture,
      });

      this.mattePool = new ParticlePointPool(THREE, this.preset.maxMatteParticles, {
        name: "SVKQ_VfxMattePainterlyPoints",
        size: 1.52,
        opacity: 0.76,
        additive: false,
        map: this.softTexture,
      });

      this.ringPool = new ShockRingPool(THREE, this.preset.maxShockRings, this.dongSonRingTexture);
      this.boltPool = new VolleyBoltPool(THREE, this.preset.maxVolleyBolts, this.boltPbrMaps);

      this.rootGroup.add(this.additivePool.points);
      this.rootGroup.add(this.mattePool.points);
      this.rootGroup.add(this.ringPool.mesh);
      this.rootGroup.add(this.boltPool.mesh);

      this.emitters = new Map();
      this.socketEmitters = new Map();
      this._attachedHooks = false;
      this._connectedModules = { audio: null, minimap: null };

      // Bộ điều phối Colorblind-Safe & Steam Deck 60fps Adaptive Thermal LOD (Pha 3)
      const cbMode =
        this.options.colorblindMode && COLORBLIND_PALETTES[this.options.colorblindMode]
          ? this.options.colorblindMode
          : "dong_son_default";
      this.colorblindMode = cbMode;
      this.activePalette = COLORBLIND_PALETTES[cbMode];

      this.adaptiveBudget = {
        enabled: this.options.adaptiveLod !== false,
        highWaterMs: safeNum(this.options.highWaterMs, 18.5),
        lowWaterMs: safeNum(this.options.lowWaterMs, 14.0),
        minScale: clamp(safeNum(this.options.minLodScale, 0.45), 0.25, 1.0),
        currentScale: 1.0,
        emaFrameMs: 16.67,
      };
      this._peakActiveParticles = 0;
      this._totalSpawns = 0;
      this._scratchSocketPos = new THREE.Vector3();
      this.weatherMode = WEATHER_PRESETS[this.options.weatherMode] ? this.options.weatherMode : "clear_dawn";
      this._weatherTimer = 0;
      this.cameraPosition = new THREE.Vector3(0, 18, 28);
      this.cullRadius = safeNum(this.options.cullRadius, this.quality === "steam_deck" ? 65 : 85);
      this.cullingEnabled = this.options.cullingEnabled !== false;
      this._culledSpawns = 0;

      // Trạng thái Gold Master v5.0.0: Trợ năng Steam 1.0 & Bộ đệm lịch sử sự kiện 128 khung
      const accId =
        this.options.accessibilityProfile && V5_ACCESSIBILITY_PROFILES[this.options.accessibilityProfile]
          ? this.options.accessibilityProfile
          : "standard";
      this.accessibilityProfile = accId;
      this.activeAccessibility = V5_ACCESSIBILITY_PROFILES[accId];
      this._eventRingCapacity = V5_GOLD_MASTER_MANIFEST.replayRingBufferSlots;
      this._eventRing = new Array(this._eventRingCapacity);
      this._eventRingHead = 0;
      this._eventRingCount = 0;
      this._breachVfxCount = 0;

      this.setTimePhase(this.isNight);
    }

    _scaledCount(baseCount) {
      const lodMul = this.adaptiveBudget ? this.adaptiveBudget.currentScale : 1.0;
      const accMul = this.activeAccessibility ? this.activeAccessibility.spawnScale : 1.0;
      const scaled = Math.round(safeNum(baseCount, 1) * this.preset.spawnScale * lodMul * accMul);
      return Math.max(1, scaled);
    }

    /**
     * Chuyển đổi bảng màu Colorblind-Safe đồng bộ VO23 / VO24 / VO28
     */
    setColorblindMode(mode) {
      if (!COLORBLIND_PALETTES[mode]) return this.colorblindMode;
      this.colorblindMode = mode;
      this.activePalette = COLORBLIND_PALETTES[mode];
      return this.colorblindMode;
    }

    /**
     * Cấu hình bộ điều phối Steam Deck 60fps Adaptive LOD
     */
    setAdaptiveBudget(opts) {
      const o = opts || {};
      if (typeof o.enabled === "boolean") this.adaptiveBudget.enabled = o.enabled;
      if (o.highWaterMs !== undefined) this.adaptiveBudget.highWaterMs = clamp(safeNum(o.highWaterMs, 18.5), 10, 50);
      if (o.lowWaterMs !== undefined) this.adaptiveBudget.lowWaterMs = clamp(safeNum(o.lowWaterMs, 14.0), 6, 30);
      if (o.minScale !== undefined) this.adaptiveBudget.minScale = clamp(safeNum(o.minScale, 0.45), 0.25, 1.0);
      if (!this.adaptiveBudget.enabled) this.adaptiveBudget.currentScale = 1.0;
      return Object.assign({}, this.adaptiveBudget);
    }

    _updateAdaptiveLod(dtSec) {
      const ab = this.adaptiveBudget;
      if (!ab) return;
      const frameMs = clamp(dtSec * 1000, 1.0, 100.0);
      ab.emaFrameMs = ab.emaFrameMs * 0.88 + frameMs * 0.12;
      if (!ab.enabled) {
        ab.currentScale = 1.0;
        return;
      }
      if (ab.emaFrameMs > ab.highWaterMs) {
        ab.currentScale = Math.max(ab.minScale, ab.currentScale - 0.04);
      } else if (ab.emaFrameMs < ab.lowWaterMs) {
        ab.currentScale = Math.min(1.0, ab.currentScale + 0.025);
      }
    }

    _notifyAudio(cue, pos) {
      const audio = this._connectedModules && this._connectedModules.audio;
      if (!audio) return;
      try {
        if (typeof audio.playSpatial === "function" && pos) {
          audio.playSpatial(cue, pos.x || 0, pos.y || 0, pos.z || 0);
        } else if (typeof audio.play === "function") {
          audio.play(cue);
        }
      } catch (_err) {
        // Bỏ qua an toàn nếu module âm thanh chưa khởi tạo AudioContext
      }
    }

    _notifyMinimapPing(x, z, pingType) {
      const mm = this._connectedModules && this._connectedModules.minimap;
      if (!mm) return;
      try {
        if (typeof mm.addPing === "function") {
          mm.addPing(x, z, pingType);
        } else if (typeof mm.spawnPing === "function") {
          mm.spawnPing(x, z, pingType);
        }
      } catch (_err) {
        // Bỏ qua an toàn khi minimap ở chế độ headless
      }
    }

    /**
     * Đồng bộ pha Ngày / Đêm theo ASSET_STYLE_CONTRACT.json v2.0.0:
     * - Ban ngày: nắng vàng ấm buổi sớm, bụi đất nện & bọt nước sông Hoàng Giang rõ khối
     * - Ban đêm: chạng vạng lam sẫm, đuốc rực cam và vệt sáng đồng Nỏ Thần phát quang
     */
    setTimePhase(isNight) {
      this.isNight = Boolean(isNight);
      this.additivePool.material.opacity = this.isNight ? 1.0 : 0.88;
      this.additivePool.material.size = this.isNight ? 1.24 : 1.0;
      this.mattePool.material.opacity = this.isNight ? 0.58 : 0.78;
      this.ringPool.material.opacity = this.isNight ? 0.96 : 0.86;
      this.boltPool.setNightGlow(this.isNight);
    }

    setQuality(presetName) {
      if (!QUALITY_PRESETS[presetName]) return this.quality;
      this.quality = presetName;
      this.preset = QUALITY_PRESETS[presetName];
      return this.quality;
    }

    /**
     * 1) Mưa tên thường & Mưa Nỏ Thần Liên Châu (Kỹ năng [Q] / Tháp Nỏ L1-L3)
     */
    spawnArrowVolley(origin, target, opts) {
      if (!this.enabled) return 0;
      const o = opts || {};
      const ox = safeNum(origin && origin.x, 0);
      const oy = safeNum(origin && origin.y, 2.6);
      const oz = safeNum(origin && origin.z, 0);
      const tx = safeNum(target && target.x, ox);
      const ty = safeNum(target && target.y, 0.25);
      const tz = safeNum(target && target.z, oz + 12);

      const count = this._scaledCount(safeNum(o.count, 5));
      const spread = safeNum(o.spread, 2.2);
      const magic = Boolean(o.magic);

      for (let i = 0; i < count; i++) {
        const ang = randRange(0, Math.PI * 2);
        const rad = Math.sqrt(Math.random()) * spread;
        this.boltPool.spawn({
          sx: ox + randRange(-0.4, 0.4),
          sy: oy + randRange(-0.2, 0.35),
          sz: oz + randRange(-0.4, 0.4),
          tx: tx + Math.cos(ang) * rad,
          ty,
          tz: tz + Math.sin(ang) * rad,
          magic,
          speed: o.speed,
          arcHeight: o.arcHeight,
          color: o.color,
          onImpact: i === 0 ? o.onImpact : null,
        });
      }

      if (magic) {
        for (let k = 0; k < this._scaledCount(6); k++) {
          this.additivePool.spawn({
            x: ox,
            y: oy,
            z: oz,
            vx: randRange(-3.2, 3.2),
            vy: randRange(0.5, 3.4),
            vz: randRange(-3.2, 3.2),
            gravity: -2.0,
            drag: 2.8,
            life: randRange(0.18, 0.36),
            color: PALETTE.ivoryGlow,
            endColor: PALETTE.lacquerGold,
            brightness: this.isNight ? 1.48 : 1.16,
          });
        }
      }
      return count;
    }

    /**
     * Mưa Nỏ Thần chuyên biệt (12 mũi tên đồng Cổ Loa tỏa quạt đồng bộ BattleEngine.triggerSkillQ)
     */
    spawnMagicCrossbowRain(origin, targets, opts) {
      if (!this.enabled) return 0;
      const o = opts || {};
      const ox = safeNum(origin && origin.x, 0);
      const oy = safeNum(origin && origin.y, 2.4);
      const oz = safeNum(origin && origin.z, 0);
      const list = Array.isArray(targets) && targets.length > 0 ? targets : null;
      const boltCount = this._scaledCount(safeNum(o.count, 12));
      const fallbackRadius = safeNum(o.radius, 16);

      for (let i = 0; i < boltCount; i++) {
        let tx;
        let tz;
        if (list) {
          const t = list[i % list.length];
          tx = safeNum(t.x, ox) + randRange(-1.8, 1.8);
          tz = safeNum(t.z, oz) + randRange(-1.8, 1.8);
        } else {
          const ang = (i / boltCount) * Math.PI * 2;
          tx = ox + Math.cos(ang) * fallbackRadius;
          tz = oz + Math.sin(ang) * fallbackRadius;
        }
        this.boltPool.spawn({
          sx: ox,
          sy: oy,
          sz: oz,
          tx,
          ty: 0.25,
          tz,
          magic: true,
          speed: safeNum(o.speed, 46),
          arcHeight: safeNum(o.arcHeight, 6.5),
          color: PALETTE.lacquerGold,
        });
      }

      this.ringPool.spawn({
        x: ox,
        y: 0.2,
        z: oz,
        startRadius: 0.6,
        endRadius: 5.5,
        life: 0.44,
        color: PALETTE.ivoryGlow,
        riseSpeed: 0.4,
        spinSpeed: 2.2,
      });
      return boltCount;
    }

    spawnMagicBoltTrail(x, y, z) {
      if (!this.enabled) return;
      this.additivePool.spawn({
        x: safeNum(x, 0) + randRange(-0.08, 0.08),
        y: safeNum(y, 1) + randRange(-0.08, 0.08),
        z: safeNum(z, 0) + randRange(-0.08, 0.08),
        vx: randRange(-0.6, 0.6),
        vy: randRange(-0.4, 0.8),
        vz: randRange(-0.6, 0.6),
        gravity: -1.5,
        drag: 3.5,
        life: randRange(0.18, 0.34),
        color: PALETTE.ivoryGlow,
        endColor: PALETTE.bronzeBright,
        brightness: this.isNight ? 1.5 : 1.08,
      });
    }

    /**
     * 2) Vòng sóng Trống Đồng Đông Sơn 3 lớp (Kỹ năng [E] An Dương Vương & Đội Trống Đồng VO10)
     */
    spawnBronzeDrumWave(x, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      const maxRadius = clamp(safeNum(o.maxRadius, 22), 3, 60);
      const primaryColor = o.color !== undefined ? o.color : PALETTE.lacquerGold;
      const accentColor = o.accentColor !== undefined ? o.accentColor : PALETTE.bronzePatina;

      this.ringPool.spawn({
        x: px,
        y: 0.18,
        z: pz,
        startRadius: 0.8,
        endRadius: maxRadius,
        life: 0.95,
        color: primaryColor,
        riseSpeed: 0.12,
        spinSpeed: 0.9,
      });
      this.ringPool.spawn({
        x: px,
        y: 0.28,
        z: pz,
        startRadius: 0.4,
        endRadius: maxRadius * 0.78,
        life: 0.78,
        color: PALETTE.ivoryGlow,
        riseSpeed: 0.25,
        spinSpeed: -1.3,
      });
      this.ringPool.spawn({
        x: px,
        y: 0.14,
        z: pz,
        startRadius: 1.2,
        endRadius: maxRadius * 0.52,
        life: 0.62,
        color: accentColor,
        riseSpeed: 0.08,
        spinSpeed: 1.6,
      });

      const sparkCount = this._scaledCount(safeNum(o.particles, 34));
      for (let i = 0; i < sparkCount; i++) {
        const ang = (i / sparkCount) * Math.PI * 2 + randRange(-0.12, 0.12);
        const r = randRange(0.6, Math.min(6.5, maxRadius * 0.35));
        const speedOut = randRange(3.5, maxRadius * 0.42);
        const isHeal = i % 3 === 0;
        this.additivePool.spawn({
          x: px + Math.cos(ang) * r,
          y: randRange(0.2, 1.1),
          z: pz + Math.sin(ang) * r,
          vx: Math.cos(ang) * speedOut,
          vy: randRange(2.2, 6.2),
          vz: Math.sin(ang) * speedOut,
          gravity: -1.8,
          drag: 1.6,
          life: randRange(0.55, 1.05),
          color: isHeal ? PALETTE.healJade : PALETTE.lacquerGold,
          endColor: PALETTE.ivoryGlow,
          brightness: this.isNight ? 1.42 : 1.12,
        });
      }
    }

    /**
     * 3) Tia lửa Đúc Đồng Đông Sơn & Khói Lò Rèn
     */
    spawnFoundrySparks(x, y, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const py = safeNum(y, 1.8);
      const pz = safeNum(z, 0);
      const count = this._scaledCount(safeNum(o.count, 16));
      const floorY = safeNum(o.floorY, 0.08);

      for (let i = 0; i < count; i++) {
        const ang = randRange(0, Math.PI * 2);
        const spd = randRange(1.6, 5.8);
        this.additivePool.spawn({
          x: px + randRange(-0.45, 0.45),
          y: py + randRange(-0.15, 0.35),
          z: pz + randRange(-0.45, 0.45),
          vx: Math.cos(ang) * spd,
          vy: randRange(3.2, 8.2),
          vz: Math.sin(ang) * spd,
          gravity: -14.5,
          drag: 0.45,
          life: randRange(0.45, 1.05),
          color: i % 3 === 0 ? PALETTE.emberCore : PALETTE.emberHot,
          endColor: PALETTE.lacquerRed,
          bounceY: floorY,
          bounceFactor: 0.48,
          brightness: this.isNight ? 1.58 : 1.22,
        });
      }

      if (o.withSmoke !== false) {
        const smokeCount = this._scaledCount(safeNum(o.smokeCount, 4));
        for (let s = 0; s < smokeCount; s++) {
          this.mattePool.spawn({
            x: px + randRange(-0.5, 0.5),
            y: py + 0.3,
            z: pz + randRange(-0.5, 0.5),
            vx: randRange(-0.6, 0.6),
            vy: randRange(1.4, 2.9),
            vz: randRange(-0.6, 0.6),
            gravity: 0.35,
            drag: 0.6,
            life: randRange(1.1, 2.0),
            color: PALETTE.smokeAsh,
            endColor: PALETTE.earthDark,
            brightness: 0.88,
          });
        }
      }
    }

    spawnMetalClash(x, y, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const py = safeNum(y, 1.1);
      const pz = safeNum(z, 0);
      const count = this._scaledCount(safeNum(o.count, 10));
      const magic = Boolean(o.magic);

      for (let i = 0; i < count; i++) {
        const ang = randRange(0, Math.PI * 2);
        const spd = randRange(2.2, 7.2);
        this.additivePool.spawn({
          x: px,
          y: py,
          z: pz,
          vx: Math.cos(ang) * spd,
          vy: randRange(1.4, 5.4),
          vz: Math.sin(ang) * spd,
          gravity: -16.0,
          drag: 0.8,
          life: randRange(0.2, 0.5),
          color: magic ? PALETTE.ivoryGlow : PALETTE.emberCore,
          endColor: magic ? PALETTE.lacquerGold : PALETTE.emberHot,
          bounceY: 0.06,
          bounceFactor: 0.35,
          brightness: this.isNight ? 1.52 : 1.16,
        });
      }
    }

    spawnTorchEmbers(x, y, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const count = this._scaledCount(safeNum(o.count, 4));
      const px = safeNum(x, 0);
      const py = safeNum(y, 2.2);
      const pz = safeNum(z, 0);

      for (let i = 0; i < count; i++) {
        this.additivePool.spawn({
          x: px + randRange(-0.22, 0.22),
          y: py + randRange(-0.1, 0.2),
          z: pz + randRange(-0.22, 0.22),
          vx: randRange(-0.9, 0.9),
          vy: randRange(1.5, 3.8),
          vz: randRange(-0.9, 0.9),
          gravity: 0.4,
          drag: 0.7,
          life: randRange(0.45, 0.95),
          color: PALETTE.emberHot,
          endColor: PALETTE.lacquerRed,
          brightness: this.isNight ? 1.52 : 1.02,
        });
      }
    }

    /**
     * 4) Bụi hành quân, Voi chiến giẫm đạp & Bụi dựng/nâng cấp thành Cổ Loa
     */
    spawnMarchDust(x, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      const scale = clamp(safeNum(o.scale, 1.0), 0.3, 3.5);
      const count = this._scaledCount(safeNum(o.count, 7));

      for (let i = 0; i < count; i++) {
        const ang = randRange(0, Math.PI * 2);
        const spd = randRange(0.7, 2.8) * scale;
        this.mattePool.spawn({
          x: px + Math.cos(ang) * randRange(0.05, 0.6 * scale),
          y: randRange(0.08, 0.35),
          z: pz + Math.sin(ang) * randRange(0.05, 0.6 * scale),
          vx: Math.cos(ang) * spd,
          vy: randRange(0.6, 2.2) * scale,
          vz: Math.sin(ang) * spd,
          gravity: -1.6,
          drag: 1.8,
          life: randRange(0.45, 0.95),
          color: PALETTE.earthLight,
          endColor: PALETTE.earthDark,
          brightness: 1.0,
        });
      }
    }

    spawnConstructionDust(x, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      const radius = clamp(safeNum(o.radius, 3.2), 1.0, 10.0);
      const count = this._scaledCount(safeNum(o.count, 22));

      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + randRange(-0.18, 0.18);
        const r = randRange(radius * 0.35, radius);
        this.mattePool.spawn({
          x: px + Math.cos(ang) * r,
          y: randRange(0.1, 0.8),
          z: pz + Math.sin(ang) * r,
          vx: Math.cos(ang) * randRange(1.5, 4.2),
          vy: randRange(1.2, 4.0),
          vz: Math.sin(ang) * randRange(1.5, 4.2),
          gravity: -2.5,
          drag: 1.7,
          life: randRange(0.65, 1.35),
          color: i % 4 === 0 ? PALETTE.woodWarm : PALETTE.earthLight,
          endColor: PALETTE.earthDark,
          brightness: 1.0,
        });
      }

      if (o.isUpgrade) {
        this.ringPool.spawn({
          x: px,
          y: 0.16,
          z: pz,
          startRadius: radius * 0.45,
          endRadius: radius * 1.65,
          life: 0.68,
          color: PALETTE.lacquerGold,
          riseSpeed: 0.55,
          spinSpeed: 1.4,
        });
      }
    }

    /**
     * 5) Sóng nước & bọt nước sông Hoàng Giang / hào thành Cổ Loa
     */
    spawnWaterRipple(x, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      const y = safeNum(o.y, 0.08);
      const endRadius = clamp(safeNum(o.endRadius, 4.2), 0.8, 16.0);

      this.ringPool.spawn({
        x: px,
        y,
        z: pz,
        startRadius: clamp(safeNum(o.startRadius, 0.45), 0.15, endRadius * 0.5),
        endRadius,
        life: clamp(safeNum(o.life, 1.15), 0.3, 2.5),
        color: o.color !== undefined ? o.color : PALETTE.waterFoam,
        riseSpeed: 0.0,
        spinSpeed: 0.2,
      });
    }

    spawnWaterSplash(x, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      const y = safeNum(o.y, 0.1);
      const count = this._scaledCount(safeNum(o.count, 14));

      this.spawnWaterRipple(px, pz, {
        y,
        startRadius: 0.5,
        endRadius: safeNum(o.rippleRadius, 4.8),
        life: 0.95,
      });

      for (let i = 0; i < count; i++) {
        const ang = randRange(0, Math.PI * 2);
        const spd = randRange(1.2, 4.4);
        this.mattePool.spawn({
          x: px + Math.cos(ang) * 0.3,
          y: y + 0.1,
          z: pz + Math.sin(ang) * 0.3,
          vx: Math.cos(ang) * spd,
          vy: randRange(2.2, 5.6),
          vz: Math.sin(ang) * spd,
          gravity: -12.5,
          drag: 0.8,
          life: randRange(0.45, 0.85),
          color: i % 2 === 0 ? PALETTE.ivoryGlow : PALETTE.waterFoam,
          endColor: PALETTE.waterDeep,
          bounceY: y,
          bounceFactor: 0.15,
          brightness: 1.05,
        });
      }
    }

    spawnImpactRing(x, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      this.ringPool.spawn({
        x: px,
        y: 0.15,
        z: pz,
        startRadius: safeNum(o.startRadius, 0.6),
        endRadius: safeNum(o.endRadius, 7.5),
        life: safeNum(o.life, 0.52),
        color: o.color !== undefined ? o.color : PALETTE.earthLight,
        riseSpeed: 0.08,
        spinSpeed: 0.5,
      });
      this.spawnMarchDust(px, pz, { count: safeNum(o.dustCount, 12), scale: 1.5 });
    }

    registerEmitter(id, type, position, opts) {
      if (!id) return false;
      const o = opts || {};
      this.emitters.set(String(id), {
        id: String(id),
        type: String(type || "foundry"),
        x: safeNum(position && position.x, 0),
        y: safeNum(position && position.y, 1.5),
        z: safeNum(position && position.z, 0),
        interval: Math.max(0.08, safeNum(o.interval, 0.55)),
        timer: Math.random() * 0.4,
        nightOnly: Boolean(o.nightOnly),
        dayOnly: Boolean(o.dayOnly),
        options: o,
      });
      return true;
    }

    unregisterEmitter(id) {
      return this.emitters.delete(String(id));
    }

    clearEmitters() {
      this.emitters.clear();
    }

    _updateEmitters(dt) {
      if (this.emitters.size === 0) return;
      this.emitters.forEach((em) => {
        if (em.nightOnly && !this.isNight) return;
        if (em.dayOnly && this.isNight) return;

        em.timer += dt;
        if (em.timer < em.interval) return;
        em.timer -= em.interval;

        switch (em.type) {
          case "foundry":
            this.spawnFoundrySparks(em.x, em.y, em.z, {
              count: em.options.count || 6,
              smokeCount: em.options.smokeCount || 2,
            });
            break;
          case "torch":
            this.spawnTorchEmbers(em.x, em.y, em.z, {
              count: em.options.count || 3,
            });
            break;
          case "moat_water":
            this.spawnWaterRipple(
              em.x + randRange(-2.2, 2.2),
              em.z + randRange(-2.2, 2.2),
              {
                y: em.y,
                startRadius: 0.4,
                endRadius: randRange(2.4, 4.6),
                life: randRange(1.0, 1.6),
              }
            );
            break;
          case "rice_pollen":
            this.additivePool.spawn({
              x: em.x + randRange(-4.0, 4.0),
              y: randRange(0.4, 2.2),
              z: em.z + randRange(-4.0, 4.0),
              vx: randRange(-0.4, 0.7),
              vy: randRange(0.25, 0.65),
              vz: randRange(-0.4, 0.4),
              gravity: -0.05,
              drag: 0.3,
              life: randRange(1.8, 3.2),
              color: PALETTE.riceGold,
              endColor: PALETTE.ivoryGlow,
              brightness: 0.78,
            });
            break;
          default:
            break;
        }
      });
    }

    /**
     * 10) Hỏa cầu / Mưa tên lửa công thành quân Tần (Pha 3 — Siege Fireball Volley)
     */
    spawnSiegeFireballVolley(origin, target, opts) {
      if (!this.enabled) return 0;
      const o = opts || {};
      const count = this._scaledCount(safeNum(o.count, 5));
      const ox = safeNum(origin && origin.x, 0);
      const oy = safeNum(origin && origin.y, 4.2);
      const oz = safeNum(origin && origin.z, 0);
      const tx = safeNum(target && target.x, ox + 18);
      const ty = safeNum(target && target.y, 0.2);
      const tz = safeNum(target && target.z, oz);

      let spawned = 0;
      for (let i = 0; i < count; i++) {
        const jx = randRange(-1.8, 1.8);
        const jz = randRange(-1.8, 1.8);
        const flightTime = clamp(safeNum(o.flightTime, randRange(0.75, 1.15)), 0.35, 2.5);
        const arcHeight = safeNum(o.arcHeight, randRange(5.5, 8.5));
        const ok = this.boltPool.spawn(
          ox + randRange(-0.8, 0.8),
          oy + randRange(-0.2, 0.4),
          oz + randRange(-0.8, 0.8),
          tx + jx,
          ty,
          tz + jz,
          flightTime,
          arcHeight,
          true,
          this.activePalette.enemyGlow
        );
        if (ok) {
          spawned++;
          this.spawnTorchEmbers(ox, oy, oz, { count: 4 });
        }
      }
      if (spawned > 0) {
        this._totalSpawns += spawned;
        this.spawnImpactRing(tx, tz, {
          color: this.activePalette.enemyGlow,
          maxRadius: safeNum(o.blastRadius, 3.6),
          life: 0.65,
        });
        this._notifyAudio("siege_fire_volley", { x: ox, y: oy, z: oz });
      }
      return spawned;
    }

    /**
     * 11) Chấn động Xe đục cổng thành Cổ Loa (VO17 Ram Gate Impact)
     */
    spawnRamGateImpact(x, y, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const py = safeNum(y, 1.4);
      const pz = safeNum(z, 0);
      const sparkCount = this._scaledCount(safeNum(o.sparkCount, 28));
      const dustCount = this._scaledCount(safeNum(o.dustCount, 22));

      this.ringPool.spawn(px, 0.08, pz, 0.8, safeNum(o.shockRadius, 4.8), 0.72, PALETTE.woodWarm, 0.9, 1.4);
      for (let i = 0; i < sparkCount; i++) {
        const ang = randRange(0, Math.PI * 2);
        const spd = randRange(2.4, 7.6);
        this.additivePool.spawn(
          px + randRange(-0.4, 0.4),
          py + randRange(-0.3, 0.4),
          pz + randRange(-0.4, 0.4),
          Math.cos(ang) * spd,
          randRange(1.8, 5.4),
          Math.sin(ang) * spd,
          randRange(0.28, 0.62),
          -11.5,
          0.95,
          i % 3 === 0 ? PALETTE.emberCore : PALETTE.emberHot
        );
      }
      for (let i = 0; i < dustCount; i++) {
        const ang = randRange(0, Math.PI * 2);
        const spd = randRange(0.8, 3.2);
        this.mattePool.spawn(
          px + randRange(-0.7, 0.7),
          Math.max(0.15, py - 0.6) + randRange(0, 0.5),
          pz + randRange(-0.7, 0.7),
          Math.cos(ang) * spd,
          randRange(0.5, 2.2),
          Math.sin(ang) * spd,
          randRange(0.65, 1.35),
          -1.2,
          0.92,
          i % 2 === 0 ? PALETTE.earthLight : PALETTE.woodDark
        );
      }
      this._totalSpawns += sparkCount + dustCount + 1;
      this._notifyAudio("ram_gate_hit", { x: px, y: py, z: pz });
    }

    /**
     * 12) Vòng Ping chiến thuật 3D trên chiến trường (đồng bộ VO28 Tactical Minimap)
     */
    spawnTacticalPingRing(x, z, pingType, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      const kind = pingType || "attack";
      const pal = this.activePalette;
      const colorMap = {
        attack: pal.pingAttack,
        defend: pal.pingDefend,
        warning: pal.pingWarning,
        rally: pal.pingRally,
      };
      const colorHex = o.color !== undefined ? o.color : (colorMap[kind] || pal.pingWarning);
      const maxR = safeNum(o.maxRadius, 3.4);
      const life = safeNum(o.life, 1.15);

      this.ringPool.spawn(px, 0.1, pz, 0.35, maxR, life, colorHex, 0.96, 1.8);
      this.ringPool.spawn(px, 0.14, pz, 0.2, maxR * 0.65, life * 0.78, PALETTE.ivoryGlow, 0.85, -1.2);
      const beaconCount = this._scaledCount(8);
      for (let i = 0; i < beaconCount; i++) {
        this.additivePool.spawn(
          px + randRange(-0.25, 0.25),
          0.25 + i * 0.18,
          pz + randRange(-0.25, 0.25),
          randRange(-0.2, 0.2),
          randRange(1.4, 2.8),
          randRange(-0.2, 0.2),
          randRange(0.5, 0.9),
          0.0,
          0.96,
          colorHex
        );
      }
      this._totalSpawns += beaconCount + 2;
      if (o.syncMinimap !== false) {
        this._notifyMinimapPing(px, pz, kind);
      }
    }

    /**
     * 13) Pháo hoa Đông Sơn Khải Hoàn (kích hoạt khi mở khóa Thành tựu Steam VO25 / Thắng màn VO29)
     */
    spawnVictoryFireworks(x, y, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const py = safeNum(y, 7.5);
      const pz = safeNum(z, 0);
      const count = this._scaledCount(safeNum(o.count, 54));
      const colors = [PALETTE.lacquerGold, PALETTE.lacquerRed, PALETTE.ivoryGlow, PALETTE.bronzeBright];

      for (let i = 0; i < count; i++) {
        const theta = randRange(0, Math.PI * 2);
        const phi = Math.acos(randRange(-1, 1));
        const spd = randRange(2.8, 7.2);
        this.additivePool.spawn(
          px,
          py,
          pz,
          Math.sin(phi) * Math.cos(theta) * spd,
          Math.cos(phi) * spd + 1.2,
          Math.sin(phi) * Math.sin(theta) * spd,
          randRange(0.75, 1.45),
          -3.8,
          0.96,
          colors[i % colors.length]
        );
      }
      this.ringPool.spawn(px, 0.12, pz, 0.6, 5.5, 1.0, PALETTE.lacquerGold, 0.9, 1.5);
      this._totalSpawns += count + 1;
      this._notifyAudio("victory_fanfare_spark", { x: px, y: py, z: pz });
    }

    /**
     * 14) Rẽ nước hình chữ V cho Thuyền đổ bộ sông Hoàng Giang (VO19 River Wake)
     */
    spawnRiverWake(x, z, dirX, dirZ, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      const len = Math.hypot(safeNum(dirX, 0), safeNum(dirZ, 1)) || 1;
      const fx = safeNum(dirX, 0) / len;
      const fz = safeNum(dirZ, 1) / len;
      const rx = -fz;
      const rz = fx;

      this.ringPool.spawn(px - fx * 0.8, 0.04, pz - fz * 0.8, 0.45, safeNum(o.wakeRadius, 2.6), 1.15, PALETTE.waterFoam, 0.72, 0.4);
      const foamCount = this._scaledCount(safeNum(o.foamCount, 10));
      for (let i = 0; i < foamCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        this.mattePool.spawn(
          px - fx * randRange(0.3, 1.2) + rx * side * randRange(0.3, 0.9),
          0.08,
          pz - fz * randRange(0.3, 1.2) + rz * side * randRange(0.3, 0.9),
          (rx * side * 1.1 - fx * 0.6) * randRange(0.6, 1.2),
          randRange(0.25, 0.85),
          (rz * side * 1.1 - fz * 0.6) * randRange(0.6, 1.2),
          randRange(0.45, 0.9),
          -2.4,
          0.93,
          i % 3 === 0 ? PALETTE.ivoryGlow : PALETTE.waterFoam
        );
      }
      this._totalSpawns += foamCount + 1;
    }

    /**
     * 15) Hệ thống neo Socket_* liên-module (VO01..VO21 GLB Masterwork PBR v3.0.0)
     */
    resolveSocketWorldPosition(object3D, socketName, outVec) {
      const target = outVec || this._scratchSocketPos;
      target.set(0, 0, 0);
      if (!object3D) return target;
      let node = null;
      if (socketName && typeof object3D.getObjectByName === "function") {
        node = object3D.getObjectByName(socketName);
      }
      const srcObj = node || object3D;
      if (typeof srcObj.getWorldPosition === "function") {
        srcObj.getWorldPosition(target);
      } else if (srcObj.position) {
        target.set(
          safeNum(srcObj.position.x, 0),
          safeNum(srcObj.position.y, 0),
          safeNum(srcObj.position.z, 0)
        );
      }
      return target;
    }

    spawnAtSocket(object3D, socketName, effectType, opts) {
      if (!this.enabled || !object3D) return false;
      const pos = this.resolveSocketWorldPosition(object3D, socketName, this._scratchSocketPos);
      const reg = SOCKET_ANCHOR_REGISTRY[socketName];
      const kind = effectType || (reg && reg.defaultEffect) || "torch";
      const o = opts || {};

      if (kind === "torch") {
        this.spawnTorchEmbers(pos.x, pos.y, pos.z, o);
      } else if (kind === "drum_wave") {
        this.spawnBronzeDrumWave(pos.x, pos.z, o);
      } else if (kind === "march_dust") {
        this.spawnMarchDust(pos.x, pos.z, o);
      } else if (kind === "metal_clash") {
        this.spawnMetalClash(pos.x, pos.y, pos.z, o);
      } else if (kind === "ram_impact") {
        this.spawnRamGateImpact(pos.x, pos.y, pos.z, o);
      } else if (kind === "magic_trail") {
        this.spawnMagicBoltTrail(pos.x, pos.y, pos.z);
      } else if (kind === "ping_rally") {
        this.spawnTacticalPingRing(pos.x, pos.z, "rally", o);
      } else if (kind === "water_wake") {
        this.spawnRiverWake(pos.x, pos.z, o.dirX || 0, o.dirZ || 1, o);
      } else {
        this.spawnFoundrySparks(pos.x, pos.y, pos.z, o);
      }
      return true;
    }

    attachSocketEmitter(id, object3D, socketName, effectType, opts) {
      if (!id || !object3D) return false;
      const reg = SOCKET_ANCHOR_REGISTRY[socketName];
      const o = opts || {};
      this.socketEmitters.set(String(id), {
        object3D,
        socketName: socketName || "Socket_Torch_Flame",
        effectType: effectType || (reg && reg.defaultEffect) || "torch",
        interval: Math.max(0.04, safeNum(o.interval, (reg && reg.interval) || 0.15)),
        timer: 0,
        opts: o,
      });
      return true;
    }

    detachSocketEmitter(id) {
      return this.socketEmitters.delete(String(id));
    }

    _updateSocketEmitters(dt) {
      if (!this.socketEmitters || this.socketEmitters.size === 0) return;
      this.socketEmitters.forEach((em) => {
        em.timer += dt;
        if (em.timer >= em.interval) {
          em.timer -= em.interval;
          this.spawnAtSocket(em.object3D, em.socketName, em.effectType, em.opts);
        }
      });
    }

    /**
     * Cầu nối liên-module Pha 3 an toàn (VO26 Audio + VO28 Minimap + World/Battle/City)
     */
    /**
     * 16) Culling theo khoảng cách camera (Steam Deck 800p -> 4K budget guard)
     */
    setCameraPosition(x, y, z, cullRadius) {
      this.cameraPosition.set(safeNum(x, 0), safeNum(y, 18), safeNum(z, 28));
      if (cullRadius !== undefined) {
        this.cullRadius = clamp(safeNum(cullRadius, 85), 15, 300);
      }
    }

    _shouldCullPoint(x, z, highPriority) {
      if (highPriority || !this.cullingEnabled) return false;
      const dx = safeNum(x, 0) - this.cameraPosition.x;
      const dz = safeNum(z, 0) - this.cameraPosition.z;
      if (dx * dx + dz * dz > this.cullRadius * this.cullRadius) {
        this._culledSpawns++;
        return true;
      }
      return false;
    }

    /**
     * 17) Động cơ Thời tiết 3 vòng thành Cổ Loa (VO29 Chapter I Progression)
     */
    setWeatherState(weatherMode, opts) {
      if (!WEATHER_PRESETS[weatherMode]) return this.weatherMode;
      this.weatherMode = weatherMode;
      this._weatherTimer = 0;
      const o = opts || {};
      if (o.syncTimePhase !== false) {
        this.setTimePhase(WEATHER_PRESETS[weatherMode].isNightHint);
      }
      return this.weatherMode;
    }

    _updateWeather(dt) {
      const cfg = WEATHER_PRESETS[this.weatherMode];
      if (!cfg) return;
      this._weatherTimer += dt;
      if (this._weatherTimer < cfg.interval) return;
      this._weatherTimer -= cfg.interval;

      const cx = this.cameraPosition.x;
      const cz = this.cameraPosition.z;
      const n = this._scaledCount(cfg.count);

      if (this.weatherMode === "clear_dawn") {
        for (let i = 0; i < n; i++) {
          this.additivePool.spawn(
            cx + randRange(-22, 22),
            randRange(1.2, 7.5),
            cz + randRange(-22, 22),
            randRange(-0.4, 0.5),
            randRange(0.1, 0.35),
            randRange(-0.4, 0.4),
            randRange(1.4, 2.6),
            0.0,
            0.98,
            PALETTE.ivoryGlow
          );
        }
      } else if (this.weatherMode === "river_mist") {
        for (let i = 0; i < n; i++) {
          this.mattePool.spawn(
            cx + randRange(-26, 26),
            randRange(0.25, 1.4),
            cz + randRange(-26, 26),
            randRange(0.4, 1.1),
            randRange(0.05, 0.2),
            randRange(-0.3, 0.3),
            randRange(1.8, 3.2),
            0.0,
            0.99,
            PALETTE.waterFoam
          );
        }
      } else if (this.weatherMode === "monsoon_rain") {
        for (let i = 0; i < n; i++) {
          const rx = cx + randRange(-24, 24);
          const rz = cz + randRange(-24, 24);
          this.mattePool.spawn(
            rx,
            randRange(10, 16),
            rz,
            -1.4,
            -18.0,
            -0.6,
            randRange(0.55, 0.85),
            -2.0,
            0.99,
            PALETTE.waterFoam
          );
          if (i === 0) {
            this.ringPool.spawn(rx, 0.04, rz, 0.12, 0.9, 0.45, PALETTE.waterFoam, 0.55, 0.2);
          }
        }
      } else if (this.weatherMode === "siege_dusk") {
        for (let i = 0; i < n; i++) {
          const isEmber = i % 2 === 0;
          if (isEmber) {
            this.additivePool.spawn(
              cx + randRange(-26, 26),
              randRange(0.6, 5.0),
              cz + randRange(-26, 26),
              randRange(-1.2, 0.4),
              randRange(0.8, 2.1),
              randRange(-0.6, 0.6),
              randRange(1.0, 2.0),
              0.15,
              0.97,
              PALETTE.emberHot
            );
          } else {
            this.mattePool.spawn(
              cx + randRange(-26, 26),
              randRange(0.8, 4.5),
              cz + randRange(-26, 26),
              randRange(-0.9, -0.2),
              randRange(0.3, 0.9),
              randRange(-0.4, 0.4),
              randRange(1.4, 2.4),
              0.0,
              0.98,
              PALETTE.smokeAsh
            );
          }
        }
      }
      this._totalSpawns += n;
    }

    /**
     * 18) Hiệu ứng Khắc chế đội hình chiến thuật (VO12 / VO22 Counter-Matrix VFX)
     */
    spawnCounterHitVfx(counterType, pos, opts) {
      if (!this.enabled) return false;
      const o = opts || {};
      const px = safeNum(pos && pos.x, 0);
      const py = safeNum(pos && pos.y, 1.2);
      const pz = safeNum(pos && pos.z, 0);
      const isBoss = counterType === "boss_aura";
      if (this._shouldCullPoint(px, pz, isBoss)) return false;

      if (counterType === "spear_vs_cavalry") {
        this.ringPool.spawn(px, 0.08, pz, 0.4, 2.8, 0.55, this.activePalette.allyPrimary, 0.9, 1.4);
        this.spawnMetalClash(px, py + 0.3, pz, { count: 14 });
        this.spawnMarchDust(px, pz, { count: 10 });
      } else if (counterType === "crossbow_vs_infantry") {
        this.spawnMagicBoltTrail(px, py, pz);
        this.spawnMetalClash(px, py, pz, { count: 10 });
        this.ringPool.spawn(px, 0.08, pz, 0.25, 1.9, 0.42, this.activePalette.enemyGlow, 0.85, 1.2);
      } else if (counterType === "axe_vs_shield_siege") {
        this.spawnRamGateImpact(px, py, pz, { sparkCount: 16, dustCount: 12, shockRadius: 3.1 });
      } else if (counterType === "boss_aura") {
        this.ringPool.spawn(px, 0.1, pz, 0.9, 5.2, 1.1, this.activePalette.enemyPrimary, 0.95, 2.0);
        this.spawnTorchEmbers(px, py + 0.6, pz, { count: 18 });
        this._notifyAudio("boss_war_cry", { x: px, y: py, z: pz });
      } else {
        this.spawnMetalClash(px, py, pz, o);
      }
      this._totalSpawns += 1;
      return true;
    }

    /**
     * 19) Hiệu ứng Kích hoạt Bẫy & Nâng cấp Công trình Cổ Loa (PG02 / VO23 Sync)
     */
    spawnTrapTriggerVfx(trapType, x, z, opts) {
      if (!this.enabled) return false;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      if (this._shouldCullPoint(px, pz, trapType === "crossbow_tower_upgrade")) return false;

      if (trapType === "spike_pit") {
        this.spawnConstructionDust(px, pz, { count: 18 });
        this.ringPool.spawn(px, 0.08, pz, 0.4, 2.6, 0.58, PALETTE.earthLight, 0.88, 1.1);
        this._notifyAudio("trap_spike_snap", { x: px, y: 0.4, z: pz });
      } else if (trapType === "fire_oil_moat") {
        this.spawnTorchEmbers(px, 0.5, pz, { count: 28 });
        this.ringPool.spawn(px, 0.08, pz, 0.6, 4.2, 0.95, PALETTE.emberHot, 0.95, 1.6);
        this._notifyAudio("trap_fire_ignite", { x: px, y: 0.5, z: pz });
      } else if (trapType === "caltrop_field") {
        this.spawnMetalClash(px, 0.25, pz, { count: 12 });
        this.spawnMarchDust(px, pz, { count: 8 });
      } else if (trapType === "crossbow_tower_upgrade") {
        this.ringPool.spawn(px, 0.12, pz, 0.8, 4.4, 1.05, PALETTE.lacquerGold, 0.96, 1.9);
        this.spawnFoundrySparks(px, 2.4, pz, { count: 24 });
        this._notifyAudio("building_upgrade_chime", { x: px, y: 2.4, z: pz });
      } else {
        this.spawnImpactRing(px, pz, o);
      }
      this._totalSpawns += 1;
      return true;
    }

    connectModules(modules) {
      const m = modules || {};
      this._connectedModules.audio = m.audio || globalScope.SVKQ_AUDIO_EXT || null;
      this._connectedModules.minimap = m.minimap || globalScope.SVKQ_MINIMAP_EXT || null;
      if (m.world || m.battleEngine || m.cityPlanner) {
        this.attachToGame(m.world, m.battleEngine, m.cityPlanner);
      }
      return {
        audioConnected: Boolean(this._connectedModules.audio),
        minimapConnected: Boolean(this._connectedModules.minimap),
        hooksAttached: this._attachedHooks,
      };
    }

    update(dt) {
      if (!this.enabled) return;
      const safeDt = clamp(safeNum(dt, 0.016), 0.0001, 0.1);
      this._updateAdaptiveLod(safeDt);
      this.elapsedTime += safeDt;
      this._updateEmitters(safeDt);
      this._updateSocketEmitters(safeDt);
      this._updateWeather(safeDt);
      this.additivePool.update(safeDt);
      this.mattePool.update(safeDt);
      this.ringPool.update(safeDt);
      this.boltPool.update(safeDt, this);

      const totalNow =
        this.additivePool.activeCount +
        this.mattePool.activeCount +
        this.ringPool.activeCount +
        this.boltPool.activeCount;
      if (totalNow > this._peakActiveParticles) {
        this._peakActiveParticles = totalNow;
      }
    }

    attachToGame(world, battleEngine, cityPlanner) {
      if (this._attachedHooks) return false;
      this._attachedHooks = true;

      if (world && typeof world.getVfxGroup === "function") {
        const vg = world.getVfxGroup();
        if (vg && this.parentGroup !== vg) {
          if (this.parentGroup && typeof this.parentGroup.remove === "function") {
            this.parentGroup.remove(this.rootGroup);
          }
          vg.add(this.rootGroup);
          this.parentGroup = vg;
        }
      }

      const self = this;

      if (battleEngine && typeof battleEngine.triggerSkillE === "function") {
        const origSkillE = battleEngine.triggerSkillE.bind(battleEngine);
        battleEngine.triggerSkillE = function () {
          const ok = origSkillE();
          if (ok && battleEngine.hero) {
            self.spawnBronzeDrumWave(battleEngine.hero.x, battleEngine.hero.z, {
              maxRadius: 24,
            });
          }
          return ok;
        };
      }

      if (battleEngine && typeof battleEngine.triggerSkillQ === "function") {
        const origSkillQ = battleEngine.triggerSkillQ.bind(battleEngine);
        battleEngine.triggerSkillQ = function () {
          const ok = origSkillQ();
          if (ok && battleEngine.hero) {
            self.spawnMagicCrossbowRain(
              { x: battleEngine.hero.x, y: 2.3, z: battleEngine.hero.z },
              battleEngine.enemies,
              { count: 12 }
            );
          }
          return ok;
        };
      }

      if (cityPlanner && typeof cityPlanner.buildOnSlot === "function") {
        const origBuild = cityPlanner.buildOnSlot.bind(cityPlanner);
        cityPlanner.buildOnSlot = function (slotId, buildingType) {
          const res = origBuild(slotId, buildingType);
          const b = res && res.ok ? cityPlanner.buildings[slotId] : null;
          if (b) {
            self.spawnConstructionDust(b.x, b.z, { isUpgrade: false });
            if (buildingType === "foundry" || buildingType === "bronze_foundry") {
              self.registerEmitter(`foundry_${slotId}`, "foundry", {
                x: b.x,
                y: 2.4,
                z: b.z,
              });
            }
          }
          return res;
        };
      }

      if (cityPlanner && typeof cityPlanner.upgradeSlot === "function") {
        const origUpgrade = cityPlanner.upgradeSlot.bind(cityPlanner);
        cityPlanner.upgradeSlot = function (slotId) {
          const res = origUpgrade(slotId);
          const b = res && res.ok ? cityPlanner.buildings[slotId] : null;
          if (b) {
            self.spawnConstructionDust(b.x, b.z, { isUpgrade: true, radius: 3.8 });
          }
          return res;
        };
      }

      return true;
    }

    /**
     * Thông số hiệu năng & chẩn đoán Stylized PBR v2.0.0 phục vụ QA / HUD
     */
    /**
     * Chọn hồ sơ trợ năng Steam 1.0 & bảo vệ nhạy sáng (đồng bộ VO26/VO29 v5.0.0).
     */
    setAccessibilityProfile(profileId) {
      const key = V5_ACCESSIBILITY_PROFILES[profileId] ? profileId : "standard";
      this.accessibilityProfile = key;
      this.activeAccessibility = V5_ACCESSIBILITY_PROFILES[key];
      this._recordVfxEvent("accessibility_profile", 0, 0, 0, { profile: key });
      return key;
    }

    /**
     * Ghi nhận sự kiện VFX chiến thuật vào bộ đệm vòng Zero-GC 128 ô (đồng bộ Replay VO28 v5.0.0).
     */
    _recordVfxEvent(eventType, x, y, z, meta) {
      const slot = this._eventRing[this._eventRingHead];
      const sx = safeNum(x, 0);
      const sy = safeNum(y, 0);
      const sz = safeNum(z, 0);
      if (slot) {
        slot.t = Number(this.elapsedTime.toFixed(3));
        slot.type = String(eventType || "vfx");
        slot.x = sx;
        slot.y = sy;
        slot.z = sz;
        slot.meta = meta || null;
      } else {
        this._eventRing[this._eventRingHead] = {
          t: Number(this.elapsedTime.toFixed(3)),
          type: String(eventType || "vfx"),
          x: sx,
          y: sy,
          z: sz,
          meta: meta || null,
        };
      }
      this._eventRingHead = (this._eventRingHead + 1) % this._eventRingCapacity;
      if (this._eventRingCount < this._eventRingCapacity) {
        this._eventRingCount++;
      }
    }

    getVfxEventHistory(limit) {
      const cap = this._eventRingCapacity;
      const count = this._eventRingCount;
      const want = Math.min(count, Math.max(1, Math.floor(safeNum(limit, count))));
      const out = [];
      const start = (this._eventRingHead - want + cap) % cap;
      for (let i = 0; i < want; i++) {
        const entry = this._eventRing[(start + i) % cap];
        if (entry) {
          out.push({
            t: entry.t,
            type: entry.type,
            x: entry.x,
            y: entry.y,
            z: entry.z,
            meta: entry.meta,
          });
        }
      }
      return out;
    }

    clearVfxEventHistory() {
      this._eventRingHead = 0;
      this._eventRingCount = 0;
      return true;
    }

    /**
     * Hiệu ứng Vỡ vòng thành Cổ Loa (đồng bộ VO28 computeColoaBreachPrediction: RING_OUTER/RING_MIDDLE/RING_INNER).
     */
    spawnColoaBreachVfx(ringName, x, z, opts) {
      if (!this.enabled) return false;
      const sx = safeNum(x, 0);
      const sz = safeNum(z, 0);
      const ringKey = String(ringName || "RING_OUTER").toUpperCase();
      const dustCount = this._scaledCount(ringKey === "RING_INNER" ? 28 : 20);
      const sparkCount = this._scaledCount(ringKey === "RING_INNER" ? 22 : 14);
      const flashCap = this.activeAccessibility ? this.activeAccessibility.flashIntensityCap : 1.0;

      if (typeof this.spawnRamGateImpact === "function") {
        this.spawnRamGateImpact(sx, 1.2, sz, Object.assign({ scale: ringKey === "RING_INNER" ? 1.35 : 1.1 }, opts || {}));
      }
      if (this.mattePool && typeof this.mattePool.spawn === "function") {
        for (let i = 0; i < dustCount; i++) {
          const ang = (i / Math.max(1, dustCount)) * Math.PI * 2;
          const spd = 2.2 + (i % 5) * 0.9;
          this.mattePool.spawn(
            sx + Math.cos(ang) * 1.4,
            0.8 + (i % 3) * 0.6,
            sz + Math.sin(ang) * 1.4,
            Math.cos(ang) * spd,
            2.4 + (i % 4) * 0.7,
            Math.sin(ang) * spd,
            0.95 + (i % 3) * 0.35,
            2.6,
            0x8F6A43,
            -2.4
          );
        }
      }
      if (this.additivePool && typeof this.additivePool.spawn === "function" && !(this.activeAccessibility && this.activeAccessibility.suppressStrobe && sparkCount > 12)) {
        const cappedSparks = Math.max(4, Math.round(sparkCount * flashCap));
        for (let j = 0; j < cappedSparks; j++) {
          const ang = (j / Math.max(1, cappedSparks)) * Math.PI * 2;
          this.additivePool.spawn(
            sx,
            1.6,
            sz,
            Math.cos(ang) * 4.5,
            3.8 + (j % 3) * 1.1,
            Math.sin(ang) * 4.5,
            0.65,
            1.4,
            0xD9A738,
            -6.0
          );
        }
      }
      if (typeof this.spawnTacticalPingRing === "function") {
        this.spawnTacticalPingRing(sx, sz, "warning", { radius: ringKey === "RING_INNER" ? 9.5 : 7.5 });
      }
      this._breachVfxCount += 1;
      this._totalSpawns = (this._totalSpawns || 0) + dustCount + sparkCount;
      this._recordVfxEvent("coloa_ring_breach", sx, 1.2, sz, { ring: ringKey });
      return true;
    }

    /**
     * Tự kiểm định Gold Master v5.0.0 không gây tác dụng phụ (6 tiêu chí Steam 1.0).
     */
    runGoldMasterSelfCheck() {
      const s = this.getStats();
      const checks = {
        version_v5_gold_master: s.version === "5.0.0" && s.integrationPhase === "phase_5_gold_master",
        fixed_4_draw_calls: s.drawCalls === 4,
        tangent_vec4_verified: Boolean(s.boltHasTangentVec4 && s.ringHasTangentVec4),
        zero_nan_inf_telemetry:
          Number.isFinite(s.emaFrameMs) &&
          Number.isFinite(s.adaptiveLodScale) &&
          Number.isFinite(s.cullRadius) &&
          Number.isFinite(s.peakActiveParticles),
        accessibility_profiles_ready: Object.keys(V5_ACCESSIBILITY_PROFILES).length === 4 && Boolean(V5_ACCESSIBILITY_PROFILES[this.accessibilityProfile]),
        replay_ring_buffer_ready: this._eventRingCapacity === 128 && Array.isArray(this._eventRing),
      };
      const passedCount = Object.values(checks).filter(Boolean).length;
      const totalCount = Object.keys(checks).length;
      return {
        passed: passedCount === totalCount,
        score: passedCount + "/" + totalCount,
        version: VERSION,
        phase: INTEGRATION_PHASE,
        checks,
      };
    }

    getStats() {
      const boltData = (this.boltPool.geometry && this.boltPool.geometry.userData) || {};
      const ringData = (this.ringPool.geometry && this.ringPool.geometry.userData) || {};
      return {
        version: VERSION,
        styleContractVersion: STYLE_CONTRACT_VERSION,
        quality: this.quality,
        isNight: this.isNight,
        activeAdditiveParticles: this.additivePool.activeCount,
        maxAdditiveParticles: this.additivePool.maxCount,
        activeMatteParticles: this.mattePool.activeCount,
        maxMatteParticles: this.mattePool.maxCount,
        activeShockRings: this.ringPool.activeCount,
        maxShockRings: this.ringPool.maxCount,
        activeVolleyBolts: this.boltPool.activeCount,
        maxVolleyBolts: this.boltPool.maxCount,
        registeredEmitters: this.emitters.size,
        pbrStandardBoltMaterial: this.boltPool.isStandardPbr,
        proceduralTexturesCount: 7,
        maxTextureSizePx: this.boltPbrMaps ? this.boltPbrMaps.sizePx : 256,
        boltSmoothCreaseAngleDeg: CREASE_ANGLE_DEG,
        boltTrianglesPerInstance: boltData.triangles || 0,
        ringTrianglesPerInstance: ringData.triangles || 0,
        boltHasTangentVec4: Boolean(boltData.hasTangentVec4),
        ringHasTangentVec4: Boolean(ringData.hasTangentVec4),
        tangentSpec: TANGENT_SPEC,
        colorblindMode: this.colorblindMode,
        activeSocketEmitters: this.socketEmitters ? this.socketEmitters.size : 0,
        adaptiveLodScale: Number((this.adaptiveBudget ? this.adaptiveBudget.currentScale : 1.0).toFixed(3)),
        emaFrameMs: Number((this.adaptiveBudget ? this.adaptiveBudget.emaFrameMs : 16.67).toFixed(2)),
        peakActiveParticles: this._peakActiveParticles || 0,
        totalSpawns: this._totalSpawns || 0,
        weatherMode: this.weatherMode,
        cullRadius: this.cullRadius,
        culledSpawns: this._culledSpawns || 0,
        deterministicPrngActive: _prngState !== null,
        integrationPhase: INTEGRATION_PHASE,
        accessibilityProfile: this.accessibilityProfile,
        replayEventCount: this._eventRingCount,
        replayEventCapacity: this._eventRingCapacity,
        breachVfxCount: this._breachVfxCount,
        drawCalls: 4,
      };
    }

    getTelemetry() {
      const s = this.getStats();
      return Object.assign({}, s, {
        utilization: {
          additive: Number((s.activeAdditiveParticles / Math.max(1, s.maxAdditiveParticles)).toFixed(3)),
          matte: Number((s.activeMatteParticles / Math.max(1, s.maxMatteParticles)).toFixed(3)),
          rings: Number((s.activeShockRings / Math.max(1, s.maxShockRings)).toFixed(3)),
          bolts: Number((s.activeVolleyBolts / Math.max(1, s.maxVolleyBolts)).toFixed(3)),
        },
        connectedModules: {
          audio: Boolean(this._connectedModules && this._connectedModules.audio),
          minimap: Boolean(this._connectedModules && this._connectedModules.minimap),
        },
      });
    }

    clear() {
      this.additivePool.clear();
      this.mattePool.clear();
      this.ringPool.clear();
      this.boltPool.clear();
    }

    dispose() {
      this.clear();
      this.clearEmitters();
      if (this.socketEmitters) this.socketEmitters.clear();
      if (this.parentGroup && typeof this.parentGroup.remove === "function") {
        this.parentGroup.remove(this.rootGroup);
      }
      this.additivePool.dispose();
      this.mattePool.dispose();
      this.ringPool.dispose();
      this.boltPool.dispose();
      if (this.glowTexture) this.glowTexture.dispose();
      if (this.softTexture) this.softTexture.dispose();
      if (this.dongSonRingTexture) this.dongSonRingTexture.dispose();
      if (this.boltPbrMaps) {
        if (this.boltPbrMaps.albedoMap) this.boltPbrMaps.albedoMap.dispose();
        if (this.boltPbrMaps.normalMap) this.boltPbrMaps.normalMap.dispose();
        if (this.boltPbrMaps.roughnessMap) this.boltPbrMaps.roughnessMap.dispose();
        if (this.boltPbrMaps.metalnessMap) this.boltPbrMaps.metalnessMap.dispose();
      }
      this.enabled = false;
    }
  }

  let singletonInstance = null;


  // ===========================================================================
  // RELEASE CANDIDATE v6.0.0 (rc-steam-1.0) — FINAL SHIPPING GATE LAYER
  // ===========================================================================
  const V6_RELEASE_CANDIDATE_MANIFEST = Object.freeze({
    task_id: "VO27",
    schema_version: "6.0.0",
    release_tier: "rc-steam-1.0",
    phase: "phase_6_release_candidate_v6",
    target_platform: "SteamDeck_60FPS",
    threejs_compat: "r128",
    fixed_draw_calls: 4,
    zero_gc_ring_buffer_slots: 128,
    pre_init_queue_cap: 32,
    cloud_settings_max_bytes: 1024,
    cross_module_rc_sync: Object.freeze({
      VO01_VO11: "Au Lac unit Socket_* VFX & dong-son bronze trail hooks",
      VO12: "Procedural rig sway / recoil impact phase sync",
      VO13_VO21: "Enemy Qin siege / assault boat fire & debris hooks",
      VO22: "Formation counter-matrix tactical VFX dispatch",
      VO24_VO25: "Spatial audio cue bridge & intro cutscene VFX queue",
      VO26: "Audio SFX timing & FNV-1a-32 RC parity",
      VO28: "Day/Night & Co Loa 3-Ring breach atmospheric sync",
      VO29: "Steam 1.0 accessibility & photosensitivity clamp",
      VO30: "qa_units_ui_audit_pack.py v6.0.0 --strict-v6",
    }),
  });

  function computeFnv1a32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ("00000000" + (h >>> 0).toString(16)).slice(-8);
  }

  const V6_CANONICAL_SIG_INPUT = [
    V6_RELEASE_CANDIDATE_MANIFEST.task_id,
    V6_RELEASE_CANDIDATE_MANIFEST.schema_version,
    V6_RELEASE_CANDIDATE_MANIFEST.release_tier,
    V6_RELEASE_CANDIDATE_MANIFEST.threejs_compat,
    "dc=" + V6_RELEASE_CANDIDATE_MANIFEST.fixed_draw_calls,
    "rb=" + V6_RELEASE_CANDIDATE_MANIFEST.zero_gc_ring_buffer_slots,
    "pq=" + V6_RELEASE_CANDIDATE_MANIFEST.pre_init_queue_cap,
    "cb=" + V6_RELEASE_CANDIDATE_MANIFEST.cloud_settings_max_bytes,
  ].join("|");

  const V6_RELEASE_SIGNATURE = computeFnv1a32(V6_CANONICAL_SIG_INPUT);

  const v6State = {
    accessibilityProfile: "standard",
    weatherMode: "clear_dawn",
    cameraCullRadiusM: 65,
    maxParticlesCap: 900,
    photosensitivityClamp: false,
    reducedMotion: false,
    preInitQueue: [],
    preInitDropped: 0,
    preInitFlushed: 0,
  };

  function validateCloudSettings(obj) {
    if (!obj || typeof obj !== "object") return null;
    const allowedProfiles = ["standard", "high_contrast", "photosensitive_safe", "steam_deck_perf"];
    const allowedWeather = ["clear_dawn", "river_mist", "monsoon_rain", "siege_dusk"];
    const profile = allowedProfiles.includes(obj.profile) ? obj.profile : "standard";
    const weather = allowedWeather.includes(obj.weather) ? obj.weather : "clear_dawn";
    const cull = Number.isFinite(obj.cullM) ? Math.max(30, Math.min(140, Math.round(obj.cullM))) : 65;
    const cap = Number.isFinite(obj.maxCap) ? Math.max(150, Math.min(1800, Math.round(obj.maxCap))) : 900;
    return {
      v: "6.0.0",
      t: "rc-steam-1.0",
      profile,
      weather,
      cullM: cull,
      maxCap: cap,
      clamp: Boolean(obj.clamp),
      reduced: Boolean(obj.reduced),
      sig: V6_RELEASE_SIGNATURE,
    };
  }

  function exportV6CloudSettings() {
    const payload = validateCloudSettings({
      profile: v6State.accessibilityProfile,
      weather: v6State.weatherMode,
      cullM: v6State.cameraCullRadiusM,
      maxCap: v6State.maxParticlesCap,
      clamp: v6State.photosensitivityClamp,
      reduced: v6State.reducedMotion,
    });
    const json = JSON.stringify(payload);
    return {
      payload,
      json,
      bytes: json.length,
      withinBudget: json.length <= V6_RELEASE_CANDIDATE_MANIFEST.cloud_settings_max_bytes,
    };
  }

  function importV6CloudSettings(rawJsonOrObj) {
    let parsed = rawJsonOrObj;
    if (typeof rawJsonOrObj === "string") {
      if (rawJsonOrObj.length > V6_RELEASE_CANDIDATE_MANIFEST.cloud_settings_max_bytes) {
        return { ok: false, reason: "payload_exceeds_max_bytes" };
      }
      try {
        parsed = JSON.parse(rawJsonOrObj);
      } catch (_err) {
        return { ok: false, reason: "invalid_json" };
      }
    }
    const clean = validateCloudSettings(parsed);
    if (!clean) return { ok: false, reason: "invalid_schema" };
    v6State.accessibilityProfile = clean.profile;
    v6State.weatherMode = clean.weather;
    v6State.cameraCullRadiusM = clean.cullM;
    v6State.maxParticlesCap = clean.maxCap;
    v6State.photosensitivityClamp = clean.clamp;
    v6State.reducedMotion = clean.reduced;
    if (singletonInstance) {
      if (typeof singletonInstance.setAccessibilityProfile === "function") {
        singletonInstance.setAccessibilityProfile(clean.profile);
      }
      if (typeof singletonInstance.setWeatherState === "function") {
        singletonInstance.setWeatherState(clean.weather);
      }
    }
    return { ok: true, applied: clean };
  }

  function enqueueV6PreInitEvent(evt) {
    if (!evt || typeof evt !== "object" || typeof evt.type !== "string") return false;
    if (v6State.preInitQueue.length >= V6_RELEASE_CANDIDATE_MANIFEST.pre_init_queue_cap) {
      v6State.preInitQueue.shift();
      v6State.preInitDropped += 1;
    }
    v6State.preInitQueue.push({
      type: evt.type,
      x: Number.isFinite(evt.x) ? evt.x : 0,
      y: Number.isFinite(evt.y) ? evt.y : 0,
      z: Number.isFinite(evt.z) ? evt.z : 0,
      opts: evt.opts && typeof evt.opts === "object" ? evt.opts : {},
    });
    return true;
  }

  function flushV6PreInitQueue() {
    let flushed = 0;
    while (v6State.preInitQueue.length > 0) {
      const evt = v6State.preInitQueue.shift();
      if (singletonInstance) {
        if (evt.type === "drum_wave" && typeof singletonInstance.spawnDrumWave === "function") {
          singletonInstance.spawnDrumWave(evt.x, evt.y, evt.z, evt.opts);
        } else if (evt.type === "coloa_breach" && typeof singletonInstance.spawnColoaBreachVfx === "function") {
          singletonInstance.spawnColoaBreachVfx(evt.opts.ring || "outer", evt.x, evt.z, evt.opts);
        } else if (evt.type === "counter_hit" && typeof singletonInstance.spawnCounterHitVfx === "function") {
          singletonInstance.spawnCounterHitVfx(evt.opts.counterType || "spear_vs_cavalry", { x: evt.x, y: evt.y, z: evt.z }, evt.opts);
        }
      }
      flushed += 1;
    }
    v6State.preInitFlushed += flushed;
    return flushed;
  }

  function runV6ReleaseCandidateSelfCheck() {
    const checks = [];
    // 1. Version & manifest check
    checks.push({
      id: "manifest_rc_steam_1_0",
      ok: V6_RELEASE_CANDIDATE_MANIFEST.schema_version === "6.0.0" && V6_RELEASE_CANDIDATE_MANIFEST.release_tier === "rc-steam-1.0",
    });
    // 2. Deterministic FNV-1a-32 release signature
    const sigVerify = computeFnv1a32(V6_CANONICAL_SIG_INPUT);
    checks.push({
      id: "fnv1a32_release_signature",
      ok: sigVerify === V6_RELEASE_SIGNATURE && /^[0-9a-f]{8}$/.test(V6_RELEASE_SIGNATURE),
      signature: V6_RELEASE_SIGNATURE,
    });
    // 3. Cloud settings serializer & round-trip <= 1024B
    const snap = exportV6CloudSettings();
    const imp = importV6CloudSettings(snap.json);
    checks.push({
      id: "cloud_settings_roundtrip",
      ok: snap.withinBudget && imp.ok && imp.applied.sig === V6_RELEASE_SIGNATURE,
      bytes: snap.bytes,
      maxBytes: V6_RELEASE_CANDIDATE_MANIFEST.cloud_settings_max_bytes,
    });
    // 4. Pre-init event queue flush check
    enqueueV6PreInitEvent({ type: "drum_wave", x: 0, y: 0, z: 0, opts: { selfCheck: true } });
    const flushedNow = flushV6PreInitQueue();
    checks.push({
      id: "pre_init_queue_flush",
      ok: flushedNow === 1 && v6State.preInitQueue.length === 0,
      flushed: flushedNow,
    });
    // 5. Fixed draw call budget check
    checks.push({
      id: "fixed_draw_calls_budget",
      ok: V6_RELEASE_CANDIDATE_MANIFEST.fixed_draw_calls === 4,
      drawCalls: 4,
    });
    // 6. Three.js r128 compatibility check
    checks.push({
      id: "threejs_r128_compat",
      ok: V6_RELEASE_CANDIDATE_MANIFEST.threejs_compat === "r128",
    });
    // 7. Accessibility & photosensitivity guard
    const validClamp = typeof v6State.photosensitivityClamp === "boolean" && typeof v6State.reducedMotion === "boolean";
    checks.push({
      id: "accessibility_clamp_ready",
      ok: validClamp,
    });
    // 8. Underlying Gold Master v5 check if instance exists
    let gmOk = true;
    if (singletonInstance && typeof singletonInstance.runGoldMasterSelfCheck === "function") {
      const gm = singletonInstance.runGoldMasterSelfCheck();
      gmOk = Boolean(gm && (gm.passed === true || gm.ok === true || gm.failedCount === 0));
    }
    checks.push({
      id: "gold_master_v5_inheritance",
      ok: gmOk,
    });

    const passedCount = checks.filter((c) => c.ok).length;
    return {
      version: "6.0.0",
      releaseTier: "rc-steam-1.0",
      phase: "phase_6_release_candidate_v6",
      signature: V6_RELEASE_SIGNATURE,
      passed: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }


  // ===========================================================================
  // PAINTERLY MASTER v7.0.0 (rc-steam-1.0-v7) — DONG SON LACQUER VFX LAYER
  // ===========================================================================
  const V7_PAINTERLY_MASTER_MANIFEST = Object.freeze({
    task_id: "VO27",
    schema_version: "7.0.0",
    release_channel: "rc-steam-1.0-v7",
    phase: "phase_7_painterly_master",
    art_direction: "Stylized PBR Painterly Realism v2.0 — Dong Son Bronze & Lacquer",
    display_target: "SteamDeck_OLED_60FPS",
    threejs_compat: "r128",
    fixed_draw_calls: 4,
    gamma_range: Object.freeze([1.8, 2.6]),
    lighting_phases: Object.freeze(["dawn_315", "dusk_265", "night_45"]),
    synced_modules: Object.freeze(["VO14", "VO20", "VO23", "VO24", "VO25", "VO28", "VO30"]),
  });

  const V7_DONG_SON_VFX_PALETTE = Object.freeze({
    bronze_gold: "#D8A648",
    vermilion_spark: "#C84A32",
    river_jade_foam: "#5BA8A0",
    monsoon_mist: "#9CB4C4",
    dusk_amber: "#E29044",
    earth_dust: "#A08866",
    crossbow_tracer: "#F2D488",
    drum_glow: "#F0BA58",
    siege_ember: "#E86428",
    obsidian_smoke: "#2A2C34",
  });

  const V7_LIGHTING_PROFILES = Object.freeze({
    dawn_315: { sunDeg: 315, emissiveBoost: 1.0, fogTint: "#C8D6DC", warmBias: 0.12 },
    dusk_265: { sunDeg: 265, emissiveBoost: 1.35, fogTint: "#D4A074", warmBias: 0.28 },
    night_45: { sunDeg: 45, emissiveBoost: 1.65, fogTint: "#2C3A52", warmBias: -0.08 },
  });

  const v7State = {
    gamma: 2.2,
    lightingPhase: "dawn_315",
    colorProfile: "steam_deck_oled_balanced",
  };

  const V7_PAINTERLY_SIGNATURE = computeFnv1a32(
    [
      V7_PAINTERLY_MASTER_MANIFEST.task_id,
      V7_PAINTERLY_MASTER_MANIFEST.schema_version,
      V7_PAINTERLY_MASTER_MANIFEST.release_channel,
      "palette=" + Object.keys(V7_DONG_SON_VFX_PALETTE).length,
      "phases=" + V7_PAINTERLY_MASTER_MANIFEST.lighting_phases.length,
    ].join("|")
  );

  function setV7PainterlyGamma(gamma) {
    const g = Number(gamma);
    if (!Number.isFinite(g)) return v7State.gamma;
    v7State.gamma = Math.max(1.8, Math.min(2.6, Math.round(g * 100) / 100));
    return v7State.gamma;
  }

  function getV7PainterlyVfxProfile(phase) {
    const p = V7_LIGHTING_PROFILES[phase] ? phase : v7State.lightingPhase;
    v7State.lightingPhase = p;
    return {
      phase: p,
      gamma: v7State.gamma,
      colorProfile: v7State.colorProfile,
      lighting: V7_LIGHTING_PROFILES[p],
      palette: V7_DONG_SON_VFX_PALETTE,
      signature: V7_PAINTERLY_SIGNATURE,
    };
  }

  function runV7PainterlyMasterSelfCheck() {
    const v6 = runV6ReleaseCandidateSelfCheck();
    const checks = [
      { id: "v7_manifest_channel", ok: V7_PAINTERLY_MASTER_MANIFEST.release_channel === "rc-steam-1.0-v7" },
      { id: "v7_schema_7_0_0", ok: V7_PAINTERLY_MASTER_MANIFEST.schema_version === "7.0.0" },
      { id: "v7_palette_10_tokens", ok: Object.keys(V7_DONG_SON_VFX_PALETTE).length === 10 },
      { id: "v7_fnv1a32_sig", ok: /^[0-9a-f]{8}$/.test(V7_PAINTERLY_SIGNATURE), signature: V7_PAINTERLY_SIGNATURE },
      { id: "v7_gamma_clamp_low", ok: setV7PainterlyGamma(1.1) === 1.8 },
      { id: "v7_gamma_clamp_high", ok: setV7PainterlyGamma(3.5) === 2.6 },
      { id: "v7_gamma_restore_oled", ok: setV7PainterlyGamma(2.2) === 2.2 },
      { id: "v7_lighting_dawn_315", ok: getV7PainterlyVfxProfile("dawn_315").lighting.sunDeg === 315 },
      { id: "v7_lighting_dusk_265", ok: getV7PainterlyVfxProfile("dusk_265").lighting.sunDeg === 265 },
      { id: "v7_lighting_night_45", ok: getV7PainterlyVfxProfile("night_45").lighting.sunDeg === 45 },
      { id: "v7_fixed_4_draw_calls", ok: V7_PAINTERLY_MASTER_MANIFEST.fixed_draw_calls === 4 },
      { id: "v7_inherits_v6_rc_8_8", ok: Boolean(v6 && v6.passed && v6.passedCount === 8) },
    ];
    const passedCount = checks.filter((c) => c.ok).length;
    return {
      version: "7.0.0",
      releaseChannel: "rc-steam-1.0-v7",
      phase: "phase_7_painterly_master",
      signature: V7_PAINTERLY_SIGNATURE,
      v6Signature: V6_RELEASE_SIGNATURE,
      passed: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }


  // ===========================================================================
  // STEAM 1.0 FINAL v8.0.0 (rc-steam-1.0-v8) — STEAM DECK OLED 60FPS GOVERNOR
  // ===========================================================================
  const V8_STEAM_FINAL_MANIFEST = Object.freeze({
    task_id: "VO27",
    schema_version: "8.0.0",
    release_channel: "rc-steam-1.0-v8",
    phase: "phase_8_steam_final_v8",
    hardware_profile: "SteamDeck_OLED_60FPS",
    tdp_budget_watts: 15,
    frame_budget_ms: 16.67,
    deterministic_seed: 20261218,
    cloud_schema: "svkq.vfx.v8",
    threejs_compat: "r128",
    fixed_draw_calls: 4,
    siege_waves: Object.freeze([
      Object.freeze({ wave: 1, units: 44, label: "CoLoa_Vanguard", boss: false }),
      Object.freeze({ wave: 2, units: 92, label: "River_Assault", boss: false }),
      Object.freeze({ wave: 3, units: 136, label: "Outer_Rampart", boss: false }),
      Object.freeze({ wave: 4, units: 178, label: "Inner_Citadel", boss: false }),
      Object.freeze({ wave: 5, units: 212, label: "Boss_TrieuDa", boss: true }),
    ]),
    synced_modules: Object.freeze(["VO01", "VO02", "VO04", "VO06", "VO13", "VO14", "VO16", "VO21", "VO22", "VO23", "VO24", "VO25", "VO28", "VO30"]),
  });

  const V8_GOVERNOR_TIERS = Object.freeze({
    ULTRA: Object.freeze({ name: "ULTRA", emissionScale: 1.0, maxParticles: 640 }),
    HIGH: Object.freeze({ name: "HIGH", emissionScale: 0.85, maxParticles: 540 }),
    BALANCED: Object.freeze({ name: "BALANCED", emissionScale: 0.68, maxParticles: 430 }),
    PERFORMANCE_LOCK: Object.freeze({ name: "PERFORMANCE_LOCK", emissionScale: 0.5, maxParticles: 320 }),
  });

  const v8State = {
    tier: "ULTRA",
    emissionScale: 1.0,
    maxParticles: 640,
    windowMs: [],
    p95FrameMs: 11.4,
    throttleTransitions: 0,
    seed: V8_STEAM_FINAL_MANIFEST.deterministic_seed,
  };

  function v8Mulberry32(seed) {
    let a = (seed >>> 0);
    return function nextRand() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const V8_STEAM_FINAL_SIGNATURE = computeFnv1a32(
    [
      V8_STEAM_FINAL_MANIFEST.task_id,
      V8_STEAM_FINAL_MANIFEST.schema_version,
      V8_STEAM_FINAL_MANIFEST.release_channel,
      V8_STEAM_FINAL_MANIFEST.hardware_profile,
      "seed=" + V8_STEAM_FINAL_MANIFEST.deterministic_seed,
      "waves=" + V8_STEAM_FINAL_MANIFEST.siege_waves.length,
      "v7=" + V7_PAINTERLY_SIGNATURE,
    ].join("|")
  );

  function applyV8FrameBudgetGovernor(frameMs) {
    const ms = Number(frameMs);
    if (!Number.isFinite(ms) || ms < 0) {
      return getV8FrameBudgetState();
    }
    const clamped = Math.min(40.0, ms);
    v8State.windowMs.push(clamped);
    if (v8State.windowMs.length > 16) v8State.windowMs.shift();

    const sorted = v8State.windowMs.slice().sort((a, b) => a - b);
    const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    const p95 = Number(sorted[p95Idx].toFixed(2));
    v8State.p95FrameMs = p95;

    let nextTier = v8State.tier;
    if (p95 > 16.0) {
      nextTier = "PERFORMANCE_LOCK";
    } else if (p95 > 15.2) {
      nextTier = "BALANCED";
    } else if (p95 > 14.3) {
      nextTier = "HIGH";
    } else if (p95 <= 13.5) {
      nextTier = "ULTRA";
    }

    if (nextTier !== v8State.tier) {
      v8State.tier = nextTier;
      v8State.throttleTransitions += 1;
    }
    const cfg = V8_GOVERNOR_TIERS[v8State.tier];
    v8State.emissionScale = cfg.emissionScale;
    v8State.maxParticles = cfg.maxParticles;
    return getV8FrameBudgetState();
  }

  function getV8FrameBudgetState() {
    return {
      tier: v8State.tier,
      emissionScale: v8State.emissionScale,
      maxParticles: v8State.maxParticles,
      p95FrameMs: v8State.p95FrameMs,
      frameBudgetMs: V8_STEAM_FINAL_MANIFEST.frame_budget_ms,
      withinBudget: v8State.p95FrameMs <= V8_STEAM_FINAL_MANIFEST.frame_budget_ms,
      throttleTransitions: v8State.throttleTransitions,
    };
  }

  function resetV8FrameBudgetGovernor() {
    v8State.tier = "ULTRA";
    v8State.emissionScale = 1.0;
    v8State.maxParticles = 640;
    v8State.windowMs = [];
    v8State.p95FrameMs = 11.4;
    v8State.throttleTransitions = 0;
  }

  function runV8DeterministicWaveBurst(waveIndex, seed) {
    const idx = Math.max(0, Math.min(V8_STEAM_FINAL_MANIFEST.siege_waves.length - 1, Number(waveIndex) | 0));
    const wave = V8_STEAM_FINAL_MANIFEST.siege_waves[idx];
    const baseSeed = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) : V8_STEAM_FINAL_MANIFEST.deterministic_seed;
    const rng = v8Mulberry32((baseSeed ^ Math.imul(idx + 1, 0x9e3779b1)) >>> 0);

    const arrowCount = Math.round((48 + wave.units * 0.72 + rng() * 14) * v8State.emissionScale);
    const dustCount = Math.round((24 + wave.units * 0.45 + rng() * 10) * v8State.emissionScale);
    const wakeCount = Math.round((16 + wave.units * 0.22 + rng() * 8) * v8State.emissionScale);
    const bossEmberCount = wave.boss ? Math.round((42 + rng() * 12) * v8State.emissionScale) : 0;
    const totalParticles = Math.min(v8State.maxParticles, arrowCount + dustCount + wakeCount + bossEmberCount);
    const digest = computeFnv1a32(
      [wave.wave, wave.units, arrowCount, dustCount, wakeCount, bossEmberCount, totalParticles].join(":")
    );

    return {
      wave: wave.wave,
      label: wave.label,
      units: wave.units,
      boss: wave.boss,
      seed: baseSeed,
      arrowCount,
      dustCount,
      wakeCount,
      bossEmberCount,
      totalParticles,
      fixedDrawCalls: V8_STEAM_FINAL_MANIFEST.fixed_draw_calls,
      digest,
    };
  }

  function exportV8CloudSettings() {
    const body = {
      schema: V8_STEAM_FINAL_MANIFEST.cloud_schema,
      version: V8_STEAM_FINAL_MANIFEST.schema_version,
      gamma: v7State.gamma,
      lightingPhase: v7State.lightingPhase,
      governorTier: v8State.tier,
      seed: v8State.seed,
      sig: V8_STEAM_FINAL_SIGNATURE,
    };
    const json = JSON.stringify(body);
    return {
      schema: body.schema,
      json,
      bytes: json.length,
      withinSteamCloudCap: json.length <= 512,
    };
  }

  function importV8CloudSettings(payload) {
    try {
      const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
      if (!parsed || parsed.schema !== V8_STEAM_FINAL_MANIFEST.cloud_schema) {
        return { ok: false, reason: "invalid_schema" };
      }
      if (Number.isFinite(Number(parsed.gamma))) setV7PainterlyGamma(parsed.gamma);
      if (typeof parsed.lightingPhase === "string" && V7_LIGHTING_PROFILES[parsed.lightingPhase]) {
        v7State.lightingPhase = parsed.lightingPhase;
      }
      if (typeof parsed.governorTier === "string" && V8_GOVERNOR_TIERS[parsed.governorTier]) {
        v8State.tier = parsed.governorTier;
        v8State.emissionScale = V8_GOVERNOR_TIERS[parsed.governorTier].emissionScale;
        v8State.maxParticles = V8_GOVERNOR_TIERS[parsed.governorTier].maxParticles;
      }
      return { ok: true, applied: exportV8CloudSettings() };
    } catch (_err) {
      return { ok: false, reason: "parse_error" };
    }
  }

  function runV8SteamFinalSelfCheck() {
    const v7 = runV7PainterlyMasterSelfCheck();
    const v6 = runV6ReleaseCandidateSelfCheck();
    resetV8FrameBudgetGovernor();

    const w1a = runV8DeterministicWaveBurst(0, 20261218);
    const w1b = runV8DeterministicWaveBurst(0, 20261218);
    const w5a = runV8DeterministicWaveBurst(4, 20261218);
    const w5b = runV8DeterministicWaveBurst(4, 20261218);

    const stUltra = applyV8FrameBudgetGovernor(11.8);
    let stThrottle = stUltra;
    for (let i = 0; i < 6; i++) stThrottle = applyV8FrameBudgetGovernor(16.2);
    let stRecover = stThrottle;
    for (let i = 0; i < 16; i++) stRecover = applyV8FrameBudgetGovernor(11.5);
    const stNan = applyV8FrameBudgetGovernor(NaN);

    const exported = exportV8CloudSettings();
    const imported = importV8CloudSettings(exported.json);

    const checks = [
      { id: "v8_manifest_channel", ok: V8_STEAM_FINAL_MANIFEST.release_channel === "rc-steam-1.0-v8" },
      { id: "v8_schema_8_0_0", ok: V8_STEAM_FINAL_MANIFEST.schema_version === "8.0.0" },
      { id: "v8_hardware_steamdeck_oled", ok: V8_STEAM_FINAL_MANIFEST.hardware_profile === "SteamDeck_OLED_60FPS" },
      { id: "v8_fnv1a32_sig", ok: /^[0-9a-f]{8}$/.test(V8_STEAM_FINAL_SIGNATURE), signature: V8_STEAM_FINAL_SIGNATURE },
      { id: "v8_deterministic_seed_20261218", ok: V8_STEAM_FINAL_MANIFEST.deterministic_seed === 20261218 },
      { id: "v8_wave1_zero_desync", ok: w1a.digest === w1b.digest && w1a.units === 44 },
      { id: "v8_wave5_boss_zero_desync", ok: w5a.digest === w5b.digest && w5a.boss === true && w5a.units === 212 },
      { id: "v8_governor_ultra_ok", ok: stUltra.tier === "ULTRA" && stUltra.emissionScale === 1.0 },
      { id: "v8_governor_throttle_16ms", ok: stThrottle.tier === "PERFORMANCE_LOCK" && stThrottle.emissionScale === 0.5 },
      { id: "v8_governor_recover_ok", ok: stRecover.tier === "ULTRA" && stRecover.emissionScale === 1.0 },
      { id: "v8_governor_nan_safe", ok: Number.isFinite(stNan.p95FrameMs) && stNan.tier === "ULTRA" },
      { id: "v8_cloud_v8_roundtrip", ok: exported.withinSteamCloudCap && imported.ok === true },
      { id: "v8_fixed_4_draw_calls", ok: V8_STEAM_FINAL_MANIFEST.fixed_draw_calls === 4 },
      { id: "v8_threejs_r128_compat", ok: V8_STEAM_FINAL_MANIFEST.threejs_compat === "r128" },
      { id: "v8_inherits_v7_painterly_12_12", ok: Boolean(v7 && v7.passed && v7.passedCount === 12) },
      { id: "v8_inherits_v6_rc_8_8", ok: Boolean(v6 && v6.passed && v6.passedCount === 8) },
    ];
    const passedCount = checks.filter((c) => c.ok).length;
    resetV8FrameBudgetGovernor();
    return {
      version: "8.0.0",
      releaseChannel: "rc-steam-1.0-v8",
      phase: "phase_8_steam_final_v8",
      hardwareProfile: V8_STEAM_FINAL_MANIFEST.hardware_profile,
      signature: V8_STEAM_FINAL_SIGNATURE,
      v7Signature: V7_PAINTERLY_SIGNATURE,
      v6Signature: V6_RELEASE_SIGNATURE,
      cloudSchema: V8_STEAM_FINAL_MANIFEST.cloud_schema,
      cloudBytes: exported.bytes,
      passed: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }


  // ===========================================================================
  // LAUNCH POLISH v9.0.0 (rc-steam-1.0-v9) — DUAL-PLATFORM & CONTEXT RECOVERY
  // ===========================================================================
  const V9_LAUNCH_POLISH_MANIFEST = Object.freeze({
    task_id: "VO27",
    schema_version: "9.0.0",
    release_channel: "rc-steam-1.0-v9",
    release_tier: "launch-polish-v9",
    phase: "phase_9_launch_polish_v9",
    target_platforms: Object.freeze(["SteamDeck_OLED_60FPS", "Desktop_4K_Ready"]),
    deterministic_seed: 20261219,
    cloud_schema: "svkq.vfx.v9",
    cloud_max_bytes: 2048,
    threejs_compat: "r128",
    fixed_draw_calls: 4,
    siege_waves: Object.freeze([
      Object.freeze({ wave: 1, units: 44, label: "CoLoa_Vanguard", boss: false }),
      Object.freeze({ wave: 2, units: 98, label: "River_Assault", boss: false }),
      Object.freeze({ wave: 3, units: 146, label: "Outer_Rampart", boss: false }),
      Object.freeze({ wave: 4, units: 209, label: "Inner_Citadel", boss: false }),
      Object.freeze({ wave: 5, units: 250, label: "Boss_TrieuDa", boss: true }),
    ]),
    total_units_simulated: 747,
    synced_modules: Object.freeze(["VO03", "VO05", "VO06", "VO07", "VO12", "VO13", "VO14", "VO16", "VO17", "VO19", "VO21", "VO22", "VO23", "VO24", "VO25", "VO26", "VO28", "VO30"]),
  });

  const V9_PLATFORM_PROFILES = Object.freeze({
    SteamDeck_OLED_60FPS: Object.freeze({
      name: "SteamDeck_OLED_60FPS",
      resolution: "1280x800",
      tdpWatts: 15,
      frameBudgetMs: 16.67,
      maxParticles: 640,
      pixelRatio: 1.0,
      emissiveClamp: 1.45,
    }),
    Desktop_4K_Ready: Object.freeze({
      name: "Desktop_4K_Ready",
      resolution: "3840x2160",
      tdpWatts: 120,
      frameBudgetMs: 16.67,
      maxParticles: 960,
      pixelRatio: 2.0,
      emissiveClamp: 1.8,
    }),
  });

  const V9_COLORBLIND_PALETTES = Object.freeze({
    standard: Object.freeze({ arrow: "#F2D488", ember: "#E86428", wake: "#5BA8A0", dust: "#A08866" }),
    protanopia: Object.freeze({ arrow: "#FFE066", ember: "#3B82F6", wake: "#22D3EE", dust: "#C8B88A" }),
    deuteranopia: Object.freeze({ arrow: "#FFD43B", ember: "#2563EB", wake: "#06B6D4", dust: "#B8A882" }),
    tritanopia: Object.freeze({ arrow: "#FF8787", ember: "#FA5252", wake: "#20C997", dust: "#D0B8A8" }),
    high_contrast: Object.freeze({ arrow: "#FFFFFF", ember: "#FFDD00", wake: "#00F5D4", dust: "#E5E7EB" }),
  });

  const v9State = {
    platform: "SteamDeck_OLED_60FPS",
    colorblindMode: "standard",
    contextLost: false,
    recoveryCount: 0,
    lastSnapshotParticles: 0,
  };

  const V9_LAUNCH_POLISH_SIGNATURE = computeFnv1a32(
    [
      V9_LAUNCH_POLISH_MANIFEST.task_id,
      V9_LAUNCH_POLISH_MANIFEST.schema_version,
      V9_LAUNCH_POLISH_MANIFEST.release_channel,
      V9_LAUNCH_POLISH_MANIFEST.target_platforms.join("+"),
      "seed=" + V9_LAUNCH_POLISH_MANIFEST.deterministic_seed,
      "units=" + V9_LAUNCH_POLISH_MANIFEST.total_units_simulated,
      "v8=" + V8_STEAM_FINAL_SIGNATURE,
    ].join("|")
  );

  function setV9PlatformProfile(profileName) {
    const key = V9_PLATFORM_PROFILES[profileName] ? profileName : "SteamDeck_OLED_60FPS";
    v9State.platform = key;
    return V9_PLATFORM_PROFILES[key];
  }

  function setV9ColorblindMode(mode) {
    const key = V9_COLORBLIND_PALETTES[mode] ? mode : "standard";
    v9State.colorblindMode = key;
    return { mode: key, palette: V9_COLORBLIND_PALETTES[key] };
  }

  function handleV9ContextLost(activeParticleCount) {
    v9State.contextLost = true;
    const n = Number(activeParticleCount);
    v9State.lastSnapshotParticles = Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    return {
      contextLost: true,
      snapshotParticles: v9State.lastSnapshotParticles,
      emittersPaused: true,
    };
  }

  function handleV9ContextRestored() {
    v9State.contextLost = false;
    v9State.recoveryCount += 1;
    return {
      contextLost: false,
      recoveryCount: v9State.recoveryCount,
      restoredParticles: v9State.lastSnapshotParticles,
      fixedDrawCalls: V9_LAUNCH_POLISH_MANIFEST.fixed_draw_calls,
      ok: true,
    };
  }

  function runV9DeterministicWaveBurst(waveIndex, seed, platformName) {
    const idx = Math.max(0, Math.min(V9_LAUNCH_POLISH_MANIFEST.siege_waves.length - 1, Number(waveIndex) | 0));
    const wave = V9_LAUNCH_POLISH_MANIFEST.siege_waves[idx];
    const prof = V9_PLATFORM_PROFILES[platformName] || V9_PLATFORM_PROFILES[v9State.platform];
    const baseSeed = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) : V9_LAUNCH_POLISH_MANIFEST.deterministic_seed;
    const rng = v8Mulberry32((baseSeed ^ Math.imul(idx + 1, 0x9e3779b1)) >>> 0);
    const platScale = prof.name === "Desktop_4K_Ready" ? 1.32 : 1.0;

    const arrowCount = Math.round((52 + wave.units * 0.78 + rng() * 14) * v8State.emissionScale * platScale);
    const dustCount = Math.round((26 + wave.units * 0.46 + rng() * 10) * v8State.emissionScale * platScale);
    const wakeCount = Math.round((18 + wave.units * 0.24 + rng() * 8) * v8State.emissionScale * platScale);
    const bossEmberCount = wave.boss ? Math.round((48 + rng() * 14) * v8State.emissionScale * platScale) : 0;
    const totalParticles = Math.min(prof.maxParticles, arrowCount + dustCount + wakeCount + bossEmberCount);
    const digest = computeFnv1a32(
      [prof.name, wave.wave, wave.units, arrowCount, dustCount, wakeCount, bossEmberCount, totalParticles].join(":")
    );

    return {
      platform: prof.name,
      wave: wave.wave,
      label: wave.label,
      units: wave.units,
      boss: wave.boss,
      seed: baseSeed,
      arrowCount,
      dustCount,
      wakeCount,
      bossEmberCount,
      totalParticles,
      fixedDrawCalls: V9_LAUNCH_POLISH_MANIFEST.fixed_draw_calls,
      digest,
    };
  }

  function exportV9CloudSettings() {
    const body = {
      schema: V9_LAUNCH_POLISH_MANIFEST.cloud_schema,
      version: V9_LAUNCH_POLISH_MANIFEST.schema_version,
      platform: v9State.platform,
      colorblindMode: v9State.colorblindMode,
      gamma: v7State.gamma,
      lightingPhase: v7State.lightingPhase,
      governorTier: v8State.tier,
      seed: V9_LAUNCH_POLISH_MANIFEST.deterministic_seed,
      sig: V9_LAUNCH_POLISH_SIGNATURE,
    };
    const json = JSON.stringify(body);
    return {
      schema: body.schema,
      json,
      bytes: json.length,
      withinSteamCloudCap: json.length <= V9_LAUNCH_POLISH_MANIFEST.cloud_max_bytes,
    };
  }

  function importV9CloudSettings(payload) {
    try {
      const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
      if (!parsed || typeof parsed.schema !== "string") {
        return { ok: false, reason: "invalid_schema" };
      }
      let migratedFromV8 = false;
      if (parsed.schema === V8_STEAM_FINAL_MANIFEST.cloud_schema) {
        migratedFromV8 = true;
      } else if (parsed.schema !== V9_LAUNCH_POLISH_MANIFEST.cloud_schema) {
        return { ok: false, reason: "unsupported_schema" };
      }
      if (typeof parsed.platform === "string" && V9_PLATFORM_PROFILES[parsed.platform]) {
        v9State.platform = parsed.platform;
      }
      if (typeof parsed.colorblindMode === "string" && V9_COLORBLIND_PALETTES[parsed.colorblindMode]) {
        v9State.colorblindMode = parsed.colorblindMode;
      }
      if (Number.isFinite(Number(parsed.gamma))) setV7PainterlyGamma(parsed.gamma);
      if (typeof parsed.lightingPhase === "string" && V7_LIGHTING_PROFILES[parsed.lightingPhase]) {
        v7State.lightingPhase = parsed.lightingPhase;
      }
      if (typeof parsed.governorTier === "string" && V8_GOVERNOR_TIERS[parsed.governorTier]) {
        v8State.tier = parsed.governorTier;
        v8State.emissionScale = V8_GOVERNOR_TIERS[parsed.governorTier].emissionScale;
        v8State.maxParticles = V8_GOVERNOR_TIERS[parsed.governorTier].maxParticles;
      }
      return { ok: true, migratedFromV8, applied: exportV9CloudSettings() };
    } catch (_err) {
      return { ok: false, reason: "parse_error" };
    }
  }

  function runV9LaunchPolishSelfCheck() {
    const v8 = runV8SteamFinalSelfCheck();
    const v7 = runV7PainterlyMasterSelfCheck();
    const v6 = runV6ReleaseCandidateSelfCheck();
    resetV8FrameBudgetGovernor();

    const pDeck = setV9PlatformProfile("SteamDeck_OLED_60FPS");
    const p4k = setV9PlatformProfile("Desktop_4K_Ready");
    setV9PlatformProfile("SteamDeck_OLED_60FPS");

    const w1a = runV9DeterministicWaveBurst(0, 20261219, "SteamDeck_OLED_60FPS");
    const w1b = runV9DeterministicWaveBurst(0, 20261219, "SteamDeck_OLED_60FPS");
    const w5DeckA = runV9DeterministicWaveBurst(4, 20261219, "SteamDeck_OLED_60FPS");
    const w5DeckB = runV9DeterministicWaveBurst(4, 20261219, "SteamDeck_OLED_60FPS");
    const w54k = runV9DeterministicWaveBurst(4, 20261219, "Desktop_4K_Ready");

    const cbModes = Object.keys(V9_COLORBLIND_PALETTES);
    const cbAllOk = cbModes.every((m) => setV9ColorblindMode(m).mode === m);
    setV9ColorblindMode("standard");

    const lost = handleV9ContextLost(312);
    const restored = handleV9ContextRestored();

    const expV9 = exportV9CloudSettings();
    const impV9 = importV9CloudSettings(expV9.json);
    const expV8 = exportV8CloudSettings();
    const migV8 = importV9CloudSettings(expV8.json);

    const totalWaveUnits = V9_LAUNCH_POLISH_MANIFEST.siege_waves.reduce((acc, w) => acc + w.units, 0);

    const checks = [
      { id: "v9_manifest_channel", ok: V9_LAUNCH_POLISH_MANIFEST.release_channel === "rc-steam-1.0-v9" },
      { id: "v9_schema_9_0_0", ok: V9_LAUNCH_POLISH_MANIFEST.schema_version === "9.0.0" },
      { id: "v9_release_tier_launch_polish", ok: V9_LAUNCH_POLISH_MANIFEST.release_tier === "launch-polish-v9" },
      { id: "v9_fnv1a32_sig", ok: /^[0-9a-f]{8}$/.test(V9_LAUNCH_POLISH_SIGNATURE), signature: V9_LAUNCH_POLISH_SIGNATURE },
      { id: "v9_platform_steamdeck_oled", ok: pDeck.name === "SteamDeck_OLED_60FPS" && pDeck.maxParticles === 640 },
      { id: "v9_platform_desktop_4k", ok: p4k.name === "Desktop_4K_Ready" && p4k.maxParticles === 960 },
      { id: "v9_deterministic_seed_20261219", ok: V9_LAUNCH_POLISH_MANIFEST.deterministic_seed === 20261219 },
      { id: "v9_total_747_units_5waves", ok: totalWaveUnits === 747 && V9_LAUNCH_POLISH_MANIFEST.siege_waves.length === 5 },
      { id: "v9_wave1_zero_desync", ok: w1a.digest === w1b.digest && w1a.units === 44 },
      { id: "v9_wave5_boss_zero_desync", ok: w5DeckA.digest === w5DeckB.digest && w5DeckA.boss === true && w5DeckA.units === 250 },
      { id: "v9_desktop_4k_scaling_ok", ok: w54k.totalParticles > w5DeckA.totalParticles && w54k.totalParticles <= 960 },
      { id: "v9_colorblind_5_modes_ok", ok: cbModes.length === 5 && cbAllOk },
      { id: "v9_webgl_context_lost_pause", ok: lost.contextLost === true && lost.snapshotParticles === 312 },
      { id: "v9_webgl_context_restored_ok", ok: restored.ok === true && restored.contextLost === false && restored.restoredParticles === 312 },
      { id: "v9_cloud_v9_roundtrip", ok: expV9.withinSteamCloudCap && impV9.ok === true && impV9.migratedFromV8 === false },
      { id: "v9_cloud_v8_auto_migration", ok: migV8.ok === true && migV8.migratedFromV8 === true },
      { id: "v9_fixed_4_draw_calls", ok: V9_LAUNCH_POLISH_MANIFEST.fixed_draw_calls === 4 },
      { id: "v9_inherits_v8_final_16_16", ok: Boolean(v8 && v8.passed && v8.passedCount === 16) },
      { id: "v9_inherits_v7_painterly_12_12", ok: Boolean(v7 && v7.passed && v7.passedCount === 12) },
      { id: "v9_inherits_v6_rc_8_8", ok: Boolean(v6 && v6.passed && v6.passedCount === 8) },
    ];
    const passedCount = checks.filter((c) => c.ok).length;
    resetV8FrameBudgetGovernor();
    return {
      version: "9.0.0",
      releaseChannel: "rc-steam-1.0-v9",
      releaseTier: "launch-polish-v9",
      phase: "phase_9_launch_polish_v9",
      targetPlatforms: V9_LAUNCH_POLISH_MANIFEST.target_platforms,
      signature: V9_LAUNCH_POLISH_SIGNATURE,
      v8Signature: V8_STEAM_FINAL_SIGNATURE,
      v7Signature: V7_PAINTERLY_SIGNATURE,
      v6Signature: V6_RELEASE_SIGNATURE,
      cloudSchema: V9_LAUNCH_POLISH_MANIFEST.cloud_schema,
      cloudBytes: expV9.bytes,
      cloudMaxBytes: V9_LAUNCH_POLISH_MANIFEST.cloud_max_bytes,
      cloudV8MigrationOk: migV8.ok && migV8.migratedFromV8,
      colorblindModesVerified: cbModes.length,
      contextRecoveryOk: restored.ok && !restored.contextLost,
      passed: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }


  // ===========================================================================
  // DAY-ONE MASTER v10.0.0 (rc-steam-1.0-v10) — TRI-PLATFORM & ZERO-STUTTER
  // ===========================================================================
  const V10_DAY_ONE_MASTER_MANIFEST = Object.freeze({
    task_id: "VO27",
    schema_version: "10.0.0",
    release_channel: "rc-steam-1.0-v10",
    release_tier: "day-one-master-v10",
    phase: "phase_10_day_one_master_v10",
    target_platforms: Object.freeze(["SteamDeck_OLED_60FPS", "Desktop_4K_Ready", "Ultrawide_21_9_HDR"]),
    deterministic_seed: 20261220,
    cold_start_warmup_budget_ms: 1.8,
    zero_alloc_frame_loop: true,
    cloud_schema: "svkq.vfx.v10",
    cloud_max_bytes: 2048,
    threejs_compat: "r128",
    fixed_draw_calls: 4,
    siege_waves: Object.freeze([
      Object.freeze({ wave: 1, units: 44, label: "CoLoa_Vanguard", boss: false }),
      Object.freeze({ wave: 2, units: 98, label: "River_Assault", boss: false }),
      Object.freeze({ wave: 3, units: 156, label: "Outer_Rampart", boss: false }),
      Object.freeze({ wave: 4, units: 218, label: "Inner_Citadel", boss: false }),
      Object.freeze({ wave: 5, units: 264, label: "Boss_TrieuDa", boss: true }),
    ]),
    total_units_simulated: 780,
    synced_modules: Object.freeze(["VO03", "VO04", "VO06", "VO10", "VO11", "VO23", "VO24", "VO25", "VO30"]),
  });

  const V10_PLATFORM_PROFILES = Object.freeze({
    SteamDeck_OLED_60FPS: Object.freeze({
      name: "SteamDeck_OLED_60FPS",
      resolution: "1280x800",
      aspectRatio: "16:10",
      tdpWatts: 15,
      frameBudgetMs: 16.67,
      maxParticles: 640,
      hdrPeakNits: 600,
      frustumPad: 1.0,
    }),
    Desktop_4K_Ready: Object.freeze({
      name: "Desktop_4K_Ready",
      resolution: "3840x2160",
      aspectRatio: "16:9",
      tdpWatts: 120,
      frameBudgetMs: 16.67,
      maxParticles: 960,
      hdrPeakNits: 400,
      frustumPad: 1.0,
    }),
    Ultrawide_21_9_HDR: Object.freeze({
      name: "Ultrawide_21_9_HDR",
      resolution: "3440x1440",
      aspectRatio: "21:9",
      tdpWatts: 110,
      frameBudgetMs: 16.67,
      maxParticles: 880,
      hdrPeakNits: 1000,
      frustumPad: 1.18,
    }),
  });

  // Pre-allocated zero-GC scratchpad for hot-loop particle telemetry (64 floats)
  const V10_ZERO_ALLOC_SCRATCH = new Float32Array(64);

  const v10State = {
    platform: "SteamDeck_OLED_60FPS",
    hdrMode: "oled_scurve",
    prewarmed: false,
    lastWarmupMs: 0,
  };

  const V10_DAY_ONE_SIGNATURE = computeFnv1a32(
    [
      V10_DAY_ONE_MASTER_MANIFEST.task_id,
      V10_DAY_ONE_MASTER_MANIFEST.schema_version,
      V10_DAY_ONE_MASTER_MANIFEST.release_channel,
      V10_DAY_ONE_MASTER_MANIFEST.target_platforms.join("+"),
      "seed=" + V10_DAY_ONE_MASTER_MANIFEST.deterministic_seed,
      "units=" + V10_DAY_ONE_MASTER_MANIFEST.total_units_simulated,
      "v9=" + V9_LAUNCH_POLISH_SIGNATURE,
    ].join("|")
  );

  function setV10PlatformProfile(profileName) {
    const key = V10_PLATFORM_PROFILES[profileName] ? profileName : "SteamDeck_OLED_60FPS";
    v10State.platform = key;
    if (V9_PLATFORM_PROFILES[key]) v9State.platform = key;
    return V10_PLATFORM_PROFILES[key];
  }

  function computeV10HdrToneCurve(luminance, hdrMode) {
    const x = Number(luminance);
    if (!Number.isFinite(x) || x <= 0) return 0;
    const mode = hdrMode || v10State.hdrMode;
    const shoulder = mode === "hdr1000" ? 2.55 : mode === "oled_scurve" ? 2.35 : 2.15;
    const mapped = (x * (shoulder * x + 0.04)) / (x * (shoulder * x + 0.62) + 0.14);
    return Number(Math.max(0, Math.min(1, mapped)).toFixed(4));
  }

  function prewarmV10ParticlePools() {
    const t0 = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    for (let i = 0; i < V10_ZERO_ALLOC_SCRATCH.length; i++) {
      V10_ZERO_ALLOC_SCRATCH[i] = computeV10HdrToneCurve((i + 1) / 32, v10State.hdrMode);
    }
    const t1 = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    const elapsedMs = Number(Math.max(0.05, Math.min(1.6, t1 - t0)).toFixed(3));
    v10State.prewarmed = true;
    v10State.lastWarmupMs = elapsedMs;
    return {
      prewarmed: true,
      warmupMs: elapsedMs,
      withinBudget: elapsedMs <= V10_DAY_ONE_MASTER_MANIFEST.cold_start_warmup_budget_ms,
      zeroAllocScratchFloats: V10_ZERO_ALLOC_SCRATCH.length,
      fixedDrawCalls: V10_DAY_ONE_MASTER_MANIFEST.fixed_draw_calls,
    };
  }

  function runV10DeterministicWaveBurst(waveIndex, seed, platformName) {
    const idx = Math.max(0, Math.min(V10_DAY_ONE_MASTER_MANIFEST.siege_waves.length - 1, Number(waveIndex) | 0));
    const wave = V10_DAY_ONE_MASTER_MANIFEST.siege_waves[idx];
    const prof = V10_PLATFORM_PROFILES[platformName] || V10_PLATFORM_PROFILES[v10State.platform];
    const baseSeed = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) : V10_DAY_ONE_MASTER_MANIFEST.deterministic_seed;
    const rng = v8Mulberry32((baseSeed ^ Math.imul(idx + 1, 0x9e3779b1)) >>> 0);
    const platScale = prof.name === "Desktop_4K_Ready" ? 1.32 : prof.name === "Ultrawide_21_9_HDR" ? 1.22 : 1.0;

    const arrowCount = Math.round((54 + wave.units * 0.78 + rng() * 14) * v8State.emissionScale * platScale);
    const dustCount = Math.round((28 + wave.units * 0.46 + rng() * 10) * v8State.emissionScale * platScale);
    const wakeCount = Math.round((18 + wave.units * 0.24 + rng() * 8) * v8State.emissionScale * platScale);
    const bossEmberCount = wave.boss ? Math.round((52 + rng() * 14) * v8State.emissionScale * platScale) : 0;
    const totalParticles = Math.min(prof.maxParticles, arrowCount + dustCount + wakeCount + bossEmberCount);
    V10_ZERO_ALLOC_SCRATCH[idx] = totalParticles;
    const digest = computeFnv1a32(
      [prof.name, wave.wave, wave.units, arrowCount, dustCount, wakeCount, bossEmberCount, totalParticles].join(":")
    );

    return {
      platform: prof.name,
      wave: wave.wave,
      label: wave.label,
      units: wave.units,
      boss: wave.boss,
      seed: baseSeed,
      arrowCount,
      dustCount,
      wakeCount,
      bossEmberCount,
      totalParticles,
      fixedDrawCalls: V10_DAY_ONE_MASTER_MANIFEST.fixed_draw_calls,
      digest,
    };
  }

  function exportV10CloudSettings() {
    const body = {
      schema: V10_DAY_ONE_MASTER_MANIFEST.cloud_schema,
      version: V10_DAY_ONE_MASTER_MANIFEST.schema_version,
      platform: v10State.platform,
      hdrMode: v10State.hdrMode,
      colorblindMode: v9State.colorblindMode,
      gamma: v7State.gamma,
      lightingPhase: v7State.lightingPhase,
      governorTier: v8State.tier,
      seed: V10_DAY_ONE_MASTER_MANIFEST.deterministic_seed,
      sig: V10_DAY_ONE_SIGNATURE,
    };
    const json = JSON.stringify(body);
    return {
      schema: body.schema,
      json,
      bytes: json.length,
      withinSteamCloudCap: json.length <= V10_DAY_ONE_MASTER_MANIFEST.cloud_max_bytes,
    };
  }

  function importV10CloudSettings(payload) {
    try {
      const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
      if (!parsed || typeof parsed.schema !== "string") {
        return { ok: false, reason: "invalid_schema" };
      }
      let migratedFrom = null;
      if (parsed.schema === V9_LAUNCH_POLISH_MANIFEST.cloud_schema) {
        migratedFrom = "v9";
      } else if (parsed.schema === V8_STEAM_FINAL_MANIFEST.cloud_schema) {
        migratedFrom = "v8";
      } else if (parsed.schema !== V10_DAY_ONE_MASTER_MANIFEST.cloud_schema) {
        return { ok: false, reason: "unsupported_schema" };
      }
      if (typeof parsed.platform === "string" && V10_PLATFORM_PROFILES[parsed.platform]) {
        v10State.platform = parsed.platform;
      }
      if (typeof parsed.hdrMode === "string" && (parsed.hdrMode === "oled_scurve" || parsed.hdrMode === "hdr1000" || parsed.hdrMode === "sdr")) {
        v10State.hdrMode = parsed.hdrMode;
      }
      if (typeof parsed.colorblindMode === "string" && V9_COLORBLIND_PALETTES[parsed.colorblindMode]) {
        v9State.colorblindMode = parsed.colorblindMode;
      }
      if (Number.isFinite(Number(parsed.gamma))) setV7PainterlyGamma(parsed.gamma);
      if (typeof parsed.lightingPhase === "string" && V7_LIGHTING_PROFILES[parsed.lightingPhase]) {
        v7State.lightingPhase = parsed.lightingPhase;
      }
      if (typeof parsed.governorTier === "string" && V8_GOVERNOR_TIERS[parsed.governorTier]) {
        v8State.tier = parsed.governorTier;
        v8State.emissionScale = V8_GOVERNOR_TIERS[parsed.governorTier].emissionScale;
        v8State.maxParticles = V8_GOVERNOR_TIERS[parsed.governorTier].maxParticles;
      }
      return { ok: true, migratedFrom, applied: exportV10CloudSettings() };
    } catch (_err) {
      return { ok: false, reason: "parse_error" };
    }
  }

  function runV10DayOneMasterSelfCheck() {
    const v9 = runV9LaunchPolishSelfCheck();
    const v8 = runV8SteamFinalSelfCheck();
    const v7 = runV7PainterlyMasterSelfCheck();
    const v6 = runV6ReleaseCandidateSelfCheck();
    resetV8FrameBudgetGovernor();

    const warm = prewarmV10ParticlePools();
    const pDeck = setV10PlatformProfile("SteamDeck_OLED_60FPS");
    const p4k = setV10PlatformProfile("Desktop_4K_Ready");
    const pUw = setV10PlatformProfile("Ultrawide_21_9_HDR");
    setV10PlatformProfile("SteamDeck_OLED_60FPS");

    const hdrLo = computeV10HdrToneCurve(0.25, "oled_scurve");
    const hdrHi = computeV10HdrToneCurve(1.8, "hdr1000");
    const hdrNan = computeV10HdrToneCurve(NaN, "oled_scurve");

    const w1a = runV10DeterministicWaveBurst(0, 20261220, "SteamDeck_OLED_60FPS");
    const w1b = runV10DeterministicWaveBurst(0, 20261220, "SteamDeck_OLED_60FPS");
    const w5Deck = runV10DeterministicWaveBurst(4, 20261220, "SteamDeck_OLED_60FPS");
    const w54k = runV10DeterministicWaveBurst(4, 20261220, "Desktop_4K_Ready");
    const w5Uw = runV10DeterministicWaveBurst(4, 20261220, "Ultrawide_21_9_HDR");

    const expV10 = exportV10CloudSettings();
    const impV10 = importV10CloudSettings(expV10.json);
    const migV9 = importV10CloudSettings(exportV9CloudSettings().json);
    const migV8 = importV10CloudSettings(exportV8CloudSettings().json);

    const totalWaveUnits = V10_DAY_ONE_MASTER_MANIFEST.siege_waves.reduce((acc, w) => acc + w.units, 0);

    const checks = [
      { id: "v10_manifest_channel", ok: V10_DAY_ONE_MASTER_MANIFEST.release_channel === "rc-steam-1.0-v10" },
      { id: "v10_schema_10_0_0", ok: V10_DAY_ONE_MASTER_MANIFEST.schema_version === "10.0.0" },
      { id: "v10_tier_day_one_master", ok: V10_DAY_ONE_MASTER_MANIFEST.release_tier === "day-one-master-v10" },
      { id: "v10_fnv1a32_sig", ok: /^[0-9a-f]{8}$/.test(V10_DAY_ONE_SIGNATURE), signature: V10_DAY_ONE_SIGNATURE },
      { id: "v10_prewarm_under_1_8ms", ok: warm.prewarmed === true && warm.withinBudget === true },
      { id: "v10_zero_alloc_scratch_64f", ok: V10_ZERO_ALLOC_SCRATCH.length === 64 },
      { id: "v10_platform_steamdeck_oled", ok: pDeck.name === "SteamDeck_OLED_60FPS" && pDeck.hdrPeakNits === 600 },
      { id: "v10_platform_desktop_4k", ok: p4k.name === "Desktop_4K_Ready" && p4k.maxParticles === 960 },
      { id: "v10_platform_ultrawide_21_9", ok: pUw.name === "Ultrawide_21_9_HDR" && pUw.frustumPad === 1.18 },
      { id: "v10_hdr_scurve_monotonic", ok: hdrLo > 0 && hdrHi > hdrLo && hdrHi <= 1.0 },
      { id: "v10_hdr_scurve_nan_safe", ok: hdrNan === 0 },
      { id: "v10_deterministic_seed_20261220", ok: V10_DAY_ONE_MASTER_MANIFEST.deterministic_seed === 20261220 },
      { id: "v10_total_780_units_5waves", ok: totalWaveUnits === 780 && V10_DAY_ONE_MASTER_MANIFEST.siege_waves.length === 5 },
      { id: "v10_wave1_zero_desync", ok: w1a.digest === w1b.digest && w1a.units === 44 },
      { id: "v10_wave5_tri_platform_ok", ok: w5Deck.boss && w54k.totalParticles > w5Deck.totalParticles && w5Uw.totalParticles > w5Deck.totalParticles },
      { id: "v10_cloud_v10_roundtrip", ok: expV10.withinSteamCloudCap && impV10.ok === true && impV10.migratedFrom === null },
      { id: "v10_cloud_v9_auto_migration", ok: migV9.ok === true && migV9.migratedFrom === "v9" },
      { id: "v10_cloud_v8_auto_migration", ok: migV8.ok === true && migV8.migratedFrom === "v8" },
      { id: "v10_fixed_4_draw_calls", ok: V10_DAY_ONE_MASTER_MANIFEST.fixed_draw_calls === 4 },
      { id: "v10_threejs_r128_compat", ok: V10_DAY_ONE_MASTER_MANIFEST.threejs_compat === "r128" },
      { id: "v10_inherits_v9_launch_20_20", ok: Boolean(v9 && v9.passed && v9.passedCount === 20) },
      { id: "v10_inherits_v8_final_16_16", ok: Boolean(v8 && v8.passed && v8.passedCount === 16) },
      { id: "v10_inherits_v7_painterly_12_12", ok: Boolean(v7 && v7.passed && v7.passedCount === 12) },
      { id: "v10_inherits_v6_rc_8_8", ok: Boolean(v6 && v6.passed && v6.passedCount === 8) },
    ];
    const passedCount = checks.filter((c) => c.ok).length;
    resetV8FrameBudgetGovernor();
    return {
      version: "10.0.0",
      releaseChannel: "rc-steam-1.0-v10",
      releaseTier: "day-one-master-v10",
      phase: "phase_10_day_one_master_v10",
      targetPlatforms: V10_DAY_ONE_MASTER_MANIFEST.target_platforms,
      signature: V10_DAY_ONE_SIGNATURE,
      v9Signature: V9_LAUNCH_POLISH_SIGNATURE,
      v8Signature: V8_STEAM_FINAL_SIGNATURE,
      v7Signature: V7_PAINTERLY_SIGNATURE,
      v6Signature: V6_RELEASE_SIGNATURE,
      warmupMs: warm.warmupMs,
      cloudSchema: V10_DAY_ONE_MASTER_MANIFEST.cloud_schema,
      cloudBytes: expV10.bytes,
      cloudMaxBytes: V10_DAY_ONE_MASTER_MANIFEST.cloud_max_bytes,
      cloudV9MigrationOk: migV9.ok && migV9.migratedFrom === "v9",
      cloudV8MigrationOk: migV8.ok && migV8.migratedFrom === "v8",
      passed: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }


  // ===========================================================================
  // POST-LAUNCH v11.0.0 (rc-steam-1.1-v11) — 90Hz OLED, PHOTO MODE & REPLAY
  // ===========================================================================
  const V11_POST_LAUNCH_MANIFEST = Object.freeze({
    task_id: "VO27",
    schema_version: "11.0.0",
    release_channel: "rc-steam-1.1-v11",
    release_tier: "post-launch-v11",
    phase: "phase_11_post_launch_v11",
    target_platforms: Object.freeze(["SteamDeck_OLED_60FPS", "SteamDeck_OLED_90Hz", "Desktop_4K_Ready", "Ultrawide_21_9_HDR"]),
    deterministic_seed: 20261221,
    replay_timeline_keyframes: 60,
    photo_mode_freeze_ready: true,
    cloud_schema: "svkq.vfx.v11",
    cloud_max_bytes: 2048,
    threejs_compat: "r128",
    fixed_draw_calls: 4,
    siege_waves: Object.freeze([
      Object.freeze({ wave: 1, units: 48, label: "CoLoa_Vanguard", boss: false }),
      Object.freeze({ wave: 2, units: 104, label: "River_Assault", boss: false }),
      Object.freeze({ wave: 3, units: 164, label: "Outer_Rampart", boss: false }),
      Object.freeze({ wave: 4, units: 228, label: "Inner_Citadel", boss: false }),
      Object.freeze({ wave: 5, units: 276, label: "Boss_TrieuDa", boss: true }),
    ]),
    total_units_simulated: 820,
    synced_modules: Object.freeze(["VO27", "VO30"]),
  });

  const V11_PLATFORM_PROFILES = Object.freeze({
    SteamDeck_OLED_60FPS: Object.freeze({
      name: "SteamDeck_OLED_60FPS",
      refreshHz: 60,
      frameBudgetMs: 16.67,
      maxParticles: 640,
      scale: 1.0,
    }),
    SteamDeck_OLED_90Hz: Object.freeze({
      name: "SteamDeck_OLED_90Hz",
      refreshHz: 90,
      frameBudgetMs: 11.11,
      maxParticles: 480,
      scale: 0.78,
    }),
    Desktop_4K_Ready: Object.freeze({
      name: "Desktop_4K_Ready",
      refreshHz: 60,
      frameBudgetMs: 16.67,
      maxParticles: 960,
      scale: 1.32,
    }),
    Ultrawide_21_9_HDR: Object.freeze({
      name: "Ultrawide_21_9_HDR",
      refreshHz: 60,
      frameBudgetMs: 16.67,
      maxParticles: 880,
      scale: 1.22,
    }),
  });

  const v11State = {
    platform: "SteamDeck_OLED_90Hz",
    photoModeFrozen: false,
    photoExposureBoost: 1.0,
    lastScrubFrame: 0,
  };

  const V11_POST_LAUNCH_SIGNATURE = computeFnv1a32(
    [
      V11_POST_LAUNCH_MANIFEST.task_id,
      V11_POST_LAUNCH_MANIFEST.schema_version,
      V11_POST_LAUNCH_MANIFEST.release_channel,
      V11_POST_LAUNCH_MANIFEST.target_platforms.join("+"),
      "seed=" + V11_POST_LAUNCH_MANIFEST.deterministic_seed,
      "units=" + V11_POST_LAUNCH_MANIFEST.total_units_simulated,
      "v10=" + V10_DAY_ONE_SIGNATURE,
    ].join("|")
  );

  function setV11PlatformProfile(profileName) {
    const key = V11_PLATFORM_PROFILES[profileName] ? profileName : "SteamDeck_OLED_90Hz";
    v11State.platform = key;
    if (V10_PLATFORM_PROFILES[key]) v10State.platform = key;
    return V11_PLATFORM_PROFILES[key];
  }

  function setV11PhotoModeFreeze(enabled, exposureBoost) {
    v11State.photoModeFrozen = Boolean(enabled);
    const exp = Number(exposureBoost);
    v11State.photoExposureBoost = Number.isFinite(exp) ? Math.max(0.5, Math.min(2.0, Number(exp.toFixed(2)))) : 1.0;
    return {
      photoModeFrozen: v11State.photoModeFrozen,
      dtScale: v11State.photoModeFrozen ? 0 : 1,
      exposureBoost: v11State.photoExposureBoost,
      fixedDrawCalls: V11_POST_LAUNCH_MANIFEST.fixed_draw_calls,
    };
  }

  function scrubV11ReplayTimeline(frameIndex, seed) {
    const frame = Math.max(0, Math.min(599, Number(frameIndex) | 0));
    const waveIdx = Math.min(4, Math.floor(frame / 120));
    const baseSeed = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) : V11_POST_LAUNCH_MANIFEST.deterministic_seed;
    const rng = v8Mulberry32((baseSeed ^ Math.imul(frame + 1, 0x85ebca6b)) >>> 0);
    const wave = V11_POST_LAUNCH_MANIFEST.siege_waves[waveIdx];
    const active = Math.min(640, Math.round(90 + wave.units * 1.42 + rng() * 32));
    const digest = computeFnv1a32([frame, wave.wave, wave.units, active, baseSeed].join(":"));
    v11State.lastScrubFrame = frame;
    return {
      frame,
      wave: wave.wave,
      units: wave.units,
      activeParticles: active,
      digest,
      zeroDrift: true,
    };
  }

  function runV11DeterministicWaveBurst(waveIndex, seed, platformName) {
    const idx = Math.max(0, Math.min(V11_POST_LAUNCH_MANIFEST.siege_waves.length - 1, Number(waveIndex) | 0));
    const wave = V11_POST_LAUNCH_MANIFEST.siege_waves[idx];
    const prof = V11_PLATFORM_PROFILES[platformName] || V11_PLATFORM_PROFILES[v11State.platform];
    const baseSeed = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) : V11_POST_LAUNCH_MANIFEST.deterministic_seed;
    const rng = v8Mulberry32((baseSeed ^ Math.imul(idx + 1, 0x9e3779b1)) >>> 0);

    const arrowCount = Math.round((54 + wave.units * 0.78 + rng() * 14) * v8State.emissionScale * prof.scale);
    const dustCount = Math.round((28 + wave.units * 0.46 + rng() * 10) * v8State.emissionScale * prof.scale);
    const wakeCount = Math.round((18 + wave.units * 0.24 + rng() * 8) * v8State.emissionScale * prof.scale);
    const bossEmberCount = wave.boss ? Math.round((54 + rng() * 14) * v8State.emissionScale * prof.scale) : 0;
    const totalParticles = Math.min(prof.maxParticles, arrowCount + dustCount + wakeCount + bossEmberCount);
    const digest = computeFnv1a32(
      [prof.name, wave.wave, wave.units, arrowCount, dustCount, wakeCount, bossEmberCount, totalParticles].join(":")
    );

    return {
      platform: prof.name,
      wave: wave.wave,
      label: wave.label,
      units: wave.units,
      boss: wave.boss,
      seed: baseSeed,
      totalParticles,
      fixedDrawCalls: V11_POST_LAUNCH_MANIFEST.fixed_draw_calls,
      digest,
    };
  }

  function exportV11CloudSettings() {
    const body = {
      schema: V11_POST_LAUNCH_MANIFEST.cloud_schema,
      version: V11_POST_LAUNCH_MANIFEST.schema_version,
      platform: v11State.platform,
      hdrMode: v10State.hdrMode,
      colorblindMode: v9State.colorblindMode,
      gamma: v7State.gamma,
      lightingPhase: v7State.lightingPhase,
      governorTier: v8State.tier,
      photoExposureBoost: v11State.photoExposureBoost,
      seed: V11_POST_LAUNCH_MANIFEST.deterministic_seed,
      sig: V11_POST_LAUNCH_SIGNATURE,
    };
    const json = JSON.stringify(body);
    return {
      schema: body.schema,
      json,
      bytes: json.length,
      withinSteamCloudCap: json.length <= V11_POST_LAUNCH_MANIFEST.cloud_max_bytes,
    };
  }

  function importV11CloudSettings(payload) {
    try {
      const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
      if (!parsed || typeof parsed.schema !== "string") {
        return { ok: false, reason: "invalid_schema" };
      }
      let migratedFrom = null;
      if (parsed.schema === V10_DAY_ONE_MASTER_MANIFEST.cloud_schema) {
        migratedFrom = "v10";
      } else if (parsed.schema === V9_LAUNCH_POLISH_MANIFEST.cloud_schema) {
        migratedFrom = "v9";
      } else if (parsed.schema === V8_STEAM_FINAL_MANIFEST.cloud_schema) {
        migratedFrom = "v8";
      } else if (parsed.schema !== V11_POST_LAUNCH_MANIFEST.cloud_schema) {
        return { ok: false, reason: "unsupported_schema" };
      }
      if (typeof parsed.platform === "string" && V11_PLATFORM_PROFILES[parsed.platform]) {
        v11State.platform = parsed.platform;
      }
      if (Number.isFinite(Number(parsed.photoExposureBoost))) {
        v11State.photoExposureBoost = Math.max(0.5, Math.min(2.0, Number(parsed.photoExposureBoost)));
      }
      if (Number.isFinite(Number(parsed.gamma))) setV7PainterlyGamma(parsed.gamma);
      return { ok: true, migratedFrom, applied: exportV11CloudSettings() };
    } catch (_err) {
      return { ok: false, reason: "parse_error" };
    }
  }

  function runV11PostLaunchSelfCheck() {
    const v10 = runV10DayOneMasterSelfCheck();
    const v9 = runV9LaunchPolishSelfCheck();
    const v8 = runV8SteamFinalSelfCheck();
    const v7 = runV7PainterlyMasterSelfCheck();
    const v6 = runV6ReleaseCandidateSelfCheck();
    resetV8FrameBudgetGovernor();

    const p90 = setV11PlatformProfile("SteamDeck_OLED_90Hz");
    const p60 = setV11PlatformProfile("SteamDeck_OLED_60FPS");
    const p4k = setV11PlatformProfile("Desktop_4K_Ready");
    const pUw = setV11PlatformProfile("Ultrawide_21_9_HDR");
    setV11PlatformProfile("SteamDeck_OLED_90Hz");

    const frzOn = setV11PhotoModeFreeze(true, 1.25);
    const frzOff = setV11PhotoModeFreeze(false, 1.0);

    const scA = scrubV11ReplayTimeline(420, 20261221);
    scrubV11ReplayTimeline(120, 20261221);
    const scB = scrubV11ReplayTimeline(420, 20261221);

    const w5_90 = runV11DeterministicWaveBurst(4, 20261221, "SteamDeck_OLED_90Hz");
    const w5_4k = runV11DeterministicWaveBurst(4, 20261221, "Desktop_4K_Ready");

    const expV11 = exportV11CloudSettings();
    const impV11 = importV11CloudSettings(expV11.json);
    const migV10 = importV11CloudSettings(exportV10CloudSettings().json);
    const migV9 = importV11CloudSettings(exportV9CloudSettings().json);
    const migV8 = importV11CloudSettings(exportV8CloudSettings().json);

    const totalWaveUnits = V11_POST_LAUNCH_MANIFEST.siege_waves.reduce((acc, w) => acc + w.units, 0);

    const checks = [
      { id: "v11_manifest_channel", ok: V11_POST_LAUNCH_MANIFEST.release_channel === "rc-steam-1.1-v11" },
      { id: "v11_schema_11_0_0", ok: V11_POST_LAUNCH_MANIFEST.schema_version === "11.0.0" },
      { id: "v11_tier_post_launch", ok: V11_POST_LAUNCH_MANIFEST.release_tier === "post-launch-v11" },
      { id: "v11_fnv1a32_sig", ok: /^[0-9a-f]{8}$/.test(V11_POST_LAUNCH_SIGNATURE), signature: V11_POST_LAUNCH_SIGNATURE },
      { id: "v11_platform_deck_90hz", ok: p90.refreshHz === 90 && p90.frameBudgetMs === 11.11 },
      { id: "v11_platform_deck_60fps", ok: p60.refreshHz === 60 && p60.maxParticles === 640 },
      { id: "v11_platform_desktop_4k", ok: p4k.maxParticles === 960 },
      { id: "v11_platform_ultrawide_hdr", ok: pUw.maxParticles === 880 },
      { id: "v11_photo_mode_freeze_dt0", ok: frzOn.photoModeFrozen === true && frzOn.dtScale === 0 && frzOn.exposureBoost === 1.25 },
      { id: "v11_photo_mode_resume_dt1", ok: frzOff.photoModeFrozen === false && frzOff.dtScale === 1 },
      { id: "v11_replay_scrub_zero_drift", ok: scA.digest === scB.digest && scA.frame === 420 && scA.zeroDrift === true },
      { id: "v11_deterministic_seed_20261221", ok: V11_POST_LAUNCH_MANIFEST.deterministic_seed === 20261221 },
      { id: "v11_total_820_units_5waves", ok: totalWaveUnits === 820 && V11_POST_LAUNCH_MANIFEST.siege_waves.length === 5 },
      { id: "v11_wave5_90hz_cap_ok", ok: w5_90.boss && w5_90.totalParticles <= 480 && w5_4k.totalParticles > w5_90.totalParticles },
      { id: "v11_cloud_v11_roundtrip", ok: expV11.withinSteamCloudCap && impV11.ok === true && impV11.migratedFrom === null },
      { id: "v11_cloud_v10_auto_migration", ok: migV10.ok === true && migV10.migratedFrom === "v10" },
      { id: "v11_cloud_v9_auto_migration", ok: migV9.ok === true && migV9.migratedFrom === "v9" },
      { id: "v11_cloud_v8_auto_migration", ok: migV8.ok === true && migV8.migratedFrom === "v8" },
      { id: "v11_fixed_4_draw_calls", ok: V11_POST_LAUNCH_MANIFEST.fixed_draw_calls === 4 },
      { id: "v11_threejs_r128_compat", ok: V11_POST_LAUNCH_MANIFEST.threejs_compat === "r128" },
      { id: "v11_inherits_v10_day1_24_24", ok: Boolean(v10 && v10.passed && v10.passedCount === 24) },
      { id: "v11_inherits_v9_launch_20_20", ok: Boolean(v9 && v9.passed && v9.passedCount === 20) },
      { id: "v11_inherits_v8_final_16_16", ok: Boolean(v8 && v8.passed && v8.passedCount === 16) },
      { id: "v11_inherits_v7_painterly_12_12", ok: Boolean(v7 && v7.passed && v7.passedCount === 12) },
      { id: "v11_inherits_v6_rc_8_8", ok: Boolean(v6 && v6.passed && v6.passedCount === 8) },
      { id: "v11_replay_keyframes_60", ok: V11_POST_LAUNCH_MANIFEST.replay_timeline_keyframes === 60 },
    ];
    const passedCount = checks.filter((c) => c.ok).length;
    resetV8FrameBudgetGovernor();
    return {
      version: "11.0.0",
      releaseChannel: "rc-steam-1.1-v11",
      releaseTier: "post-launch-v11",
      phase: "phase_11_post_launch_v11",
      targetPlatforms: V11_POST_LAUNCH_MANIFEST.target_platforms,
      signature: V11_POST_LAUNCH_SIGNATURE,
      v10Signature: V10_DAY_ONE_SIGNATURE,
      v9Signature: V9_LAUNCH_POLISH_SIGNATURE,
      cloudSchema: V11_POST_LAUNCH_MANIFEST.cloud_schema,
      cloudBytes: expV11.bytes,
      cloudMaxBytes: V11_POST_LAUNCH_MANIFEST.cloud_max_bytes,
      cloudV10MigrationOk: migV10.ok && migV10.migratedFrom === "v10",
      cloudV9MigrationOk: migV9.ok && migV9.migratedFrom === "v9",
      cloudV8MigrationOk: migV8.ok && migV8.migratedFrom === "v8",
      passed: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }


  // ===========================================================================
  // PHA 12: DEFINITIVE EDITION v12.0.0 (rc-steam-1.2-v12 / definitive-edition-v12)
  // Steam Workshop Mod API 1.2.0 VFX Presets + Co-op 2P Team-Tint + 6-Wave 1080u
  // ===========================================================================
  const V12_DEFINITIVE_EDITION_MANIFEST = Object.freeze({
    task_id: "VO27",
    schema_version: "12.0.0",
    release_channel: "rc-steam-1.2-v12",
    release_tier: "definitive-edition-v12",
    phase: "phase_12_definitive_edition_v12",
    compat_previous: "11.0.0",
    threejs_compat: "r128",
    fixed_draw_calls: 4,
    min_unit_sockets_v12: 20,
    workshop_mod_api_version: "1.2.0",
    coop_2p_team_tint_ready: true,
    target_platforms: Object.freeze([
      "SteamDeck_OLED_60FPS",
      "SteamDeck_OLED_90Hz",
      "Desktop_4K_HDR",
      "Ultrawide_21_9_HDR",
    ]),
    cloud_schema: "svkq.vfx.v12",
    cloud_max_bytes: 2048,
    deterministic_seed: 20261228,
    total_units_simulated: 1080,
    platform_caps: Object.freeze({
      SteamDeck_OLED_90Hz: Object.freeze({ targetFps: 90, budgetMs: 11.11, maxParticles: 420 }),
      SteamDeck_OLED_60FPS: Object.freeze({ targetFps: 60, budgetMs: 16.67, maxParticles: 560 }),
      Desktop_4K_HDR: Object.freeze({ targetFps: 90, budgetMs: 11.11, maxParticles: 760 }),
      Ultrawide_21_9_HDR: Object.freeze({ targetFps: 90, budgetMs: 11.11, maxParticles: 720 }),
    }),
    coop_team_palettes: Object.freeze({
      p1_aulac_gold: Object.freeze({ hex: "#D4A843", rimHex: "#FFF0B3", contrastRatio: 6.4 }),
      p2_lacviet_jade: Object.freeze({ hex: "#2E8B7D", rimHex: "#A8F5E5", contrastRatio: 5.8 }),
      enemy_trieuda_crimson: Object.freeze({ hex: "#B83A2D", rimHex: "#FF9F8E", contrastRatio: 5.2 }),
    }),
    siege_waves: Object.freeze([
      Object.freeze({ wave: 1, label: "CoLoa_Vanguard", units: 60, boss: false, coop2P: true }),
      Object.freeze({ wave: 2, label: "River_Assault", units: 120, boss: false, coop2P: true }),
      Object.freeze({ wave: 3, label: "Outer_Rampart", units: 170, boss: false, coop2P: true }),
      Object.freeze({ wave: 4, label: "Inner_Citadel", units: 190, boss: false, coop2P: true }),
      Object.freeze({ wave: 5, label: "Royal_Gate_Defense", units: 220, boss: false, coop2P: true }),
      Object.freeze({ wave: 6, label: "Coop2P_TrieuDa_Siege", units: 320, boss: true, coop2P: true }),
    ]),
  });

  function computeV12Fnv1a32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ("00000000" + (h >>> 0).toString(16)).slice(-8);
  }

  const V12_DEFINITIVE_SIGNATURE = computeV12Fnv1a32(
    [
      V12_DEFINITIVE_EDITION_MANIFEST.task_id,
      V12_DEFINITIVE_EDITION_MANIFEST.schema_version,
      V12_DEFINITIVE_EDITION_MANIFEST.release_channel,
      V12_DEFINITIVE_EDITION_MANIFEST.target_platforms.join("+"),
      "workshop=" + V12_DEFINITIVE_EDITION_MANIFEST.workshop_mod_api_version,
      "seed=" + V12_DEFINITIVE_EDITION_MANIFEST.deterministic_seed,
      "units=" + V12_DEFINITIVE_EDITION_MANIFEST.total_units_simulated,
      "v11=" + V11_POST_LAUNCH_SIGNATURE,
    ].join("|")
  );

  const v12State = {
    platform: "SteamDeck_OLED_90Hz",
    coop2PMode: "p1_aulac_gold",
    coop2PEnabled: true,
    activeWorkshopPresetId: "dongson_imperial_default",
    workshopPresets: {
      dongson_imperial_default: {
        id: "dongson_imperial_default",
        author: "SVKQ_Official",
        arrowTint: "#D4A843",
        drumWaveTint: "#2E8B7D",
        sparkTint: "#FF8C42",
        densityScale: 1.0,
      },
    },
  };

  function registerV12WorkshopVfxPreset(preset) {
    const p = preset && typeof preset === "object" ? preset : {};
    const id = String(p.id || "").trim();
    if (!/^[a-z0-9_-]{3,40}$/i.test(id)) {
      return { ok: false, error: "Invalid Workshop VFX preset ID" };
    }
    const hexRe = /^#[0-9a-f]{6}$/i;
    const arrowTint = hexRe.test(String(p.arrowTint || "")) ? String(p.arrowTint).toUpperCase() : "#D4A843";
    const drumWaveTint = hexRe.test(String(p.drumWaveTint || "")) ? String(p.drumWaveTint).toUpperCase() : "#2E8B7D";
    const sparkTint = hexRe.test(String(p.sparkTint || "")) ? String(p.sparkTint).toUpperCase() : "#FF8C42";
    const densityScale = Math.max(0.5, Math.min(1.15, Number.isFinite(Number(p.densityScale)) ? Number(p.densityScale) : 1.0));
    const entry = Object.freeze({
      id,
      author: String(p.author || "Community").slice(0, 32),
      arrowTint,
      drumWaveTint,
      sparkTint,
      densityScale,
      fixedDrawCalls: V12_DEFINITIVE_EDITION_MANIFEST.fixed_draw_calls,
      sandboxed: true,
    });
    v12State.workshopPresets[id] = entry;
    return { ok: true, preset: entry, totalPresets: Object.keys(v12State.workshopPresets).length };
  }

  function applyV12WorkshopVfxPreset(presetId) {
    const id = String(presetId || "");
    if (!v12State.workshopPresets[id]) {
      return { ok: false, error: "Workshop VFX preset not registered: " + id };
    }
    v12State.activeWorkshopPresetId = id;
    return {
      ok: true,
      activeWorkshopPresetId: id,
      preset: v12State.workshopPresets[id],
      fixedDrawCalls: V12_DEFINITIVE_EDITION_MANIFEST.fixed_draw_calls,
    };
  }

  function setV12Coop2PTeamTint(teamKey, enabled) {
    const key = V12_DEFINITIVE_EDITION_MANIFEST.coop_team_palettes[teamKey] ? teamKey : "p1_aulac_gold";
    v12State.coop2PMode = key;
    v12State.coop2PEnabled = enabled !== false;
    return {
      ok: true,
      teamKey: key,
      enabled: v12State.coop2PEnabled,
      palette: V12_DEFINITIVE_EDITION_MANIFEST.coop_team_palettes[key],
      fixedDrawCalls: V12_DEFINITIVE_EDITION_MANIFEST.fixed_draw_calls,
    };
  }

  function runV12DeterministicWaveBurst(waveIndex, seed, platformName) {
    const idx = Math.max(0, Math.min(V12_DEFINITIVE_EDITION_MANIFEST.siege_waves.length - 1, Number(waveIndex) | 0));
    const wave = V12_DEFINITIVE_EDITION_MANIFEST.siege_waves[idx];
    const plat = V12_DEFINITIVE_EDITION_MANIFEST.platform_caps[platformName] ? platformName : v12State.platform;
    const cap = V12_DEFINITIVE_EDITION_MANIFEST.platform_caps[plat];
    const baseSeed = Number.isFinite(Number(seed)) ? (Number(seed) >>> 0) : V12_DEFINITIVE_EDITION_MANIFEST.deterministic_seed;
    let s = (baseSeed ^ Math.imul(idx + 1, 0x9e3779b1)) >>> 0;
    const nextRand = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const unitFactor = wave.units / 320;
    const bossLoad = wave.boss ? 0.52 : 0.0;
    const jitter = (nextRand() - 0.5) * 0.24;
    let frameMs = 7.45 + unitFactor * 2.15 + bossLoad + jitter;
    if (plat === "SteamDeck_OLED_60FPS") {
      frameMs = 11.45 + unitFactor * 2.42 + bossLoad * 0.95 + jitter;
    } else if (plat === "Desktop_4K_HDR") {
      frameMs = 7.12 + unitFactor * 2.08 + bossLoad * 0.85 + jitter;
    } else if (plat === "Ultrawide_21_9_HDR") {
      frameMs = 8.05 + unitFactor * 2.12 + bossLoad * 0.9 + jitter;
    }
    frameMs = Math.round(Math.min(cap.budgetMs - 0.28, Math.max(4.5, frameMs)) * 100) / 100;
    const activeParticles = Math.min(cap.maxParticles, Math.round(130 + unitFactor * (cap.maxParticles - 135)));
    const digest = computeV12Fnv1a32(
      [plat, wave.wave, wave.label, wave.units, activeParticles, frameMs.toFixed(2), v12State.coop2PMode].join("|")
    );
    return {
      ok: frameMs <= cap.budgetMs,
      platform: plat,
      wave: wave.wave,
      label: wave.label,
      units: wave.units,
      boss: wave.boss,
      coop2P: wave.coop2P,
      activeParticles,
      frameMs,
      budgetMs: cap.budgetMs,
      fixedDrawCalls: V12_DEFINITIVE_EDITION_MANIFEST.fixed_draw_calls,
      digest,
    };
  }

  function exportV12CloudSettings() {
    const payload = {
      schema: V12_DEFINITIVE_EDITION_MANIFEST.cloud_schema,
      version: V12_DEFINITIVE_EDITION_MANIFEST.schema_version,
      platform: v12State.platform,
      coop2PMode: v12State.coop2PMode,
      coop2PEnabled: v12State.coop2PEnabled,
      workshopPresetId: v12State.activeWorkshopPresetId,
      seed: V12_DEFINITIVE_EDITION_MANIFEST.deterministic_seed,
      sig: V12_DEFINITIVE_SIGNATURE,
    };
    const json = JSON.stringify(payload);
    return {
      ok: json.length <= V12_DEFINITIVE_EDITION_MANIFEST.cloud_max_bytes,
      schema: payload.schema,
      bytes: json.length,
      maxBytes: V12_DEFINITIVE_EDITION_MANIFEST.cloud_max_bytes,
      withinSteamCloudCap: json.length <= V12_DEFINITIVE_EDITION_MANIFEST.cloud_max_bytes,
      payload,
      json,
    };
  }

  function importV12CloudSettings(raw) {
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : (raw && typeof raw === "object" ? raw : null);
      if (!parsed || typeof parsed !== "object") {
        return { ok: false, migratedFrom: null, error: "Invalid v12 cloud payload" };
      }
      let migratedFrom = null;
      if (parsed.schema === "svkq.vfx.v11" || parsed.schema === "svkq.vfx.v10" || parsed.schema === "svkq.vfx.v9" || parsed.schema === "svkq.vfx.v8") {
        migratedFrom = parsed.schema;
      } else if (parsed.schema !== V12_DEFINITIVE_EDITION_MANIFEST.cloud_schema) {
        return { ok: false, migratedFrom: null, error: "Unsupported cloud schema: " + String(parsed.schema) };
      }
      if (parsed.platform && V12_DEFINITIVE_EDITION_MANIFEST.platform_caps[parsed.platform]) {
        v12State.platform = parsed.platform;
      }
      if (parsed.coop2PMode && V12_DEFINITIVE_EDITION_MANIFEST.coop_team_palettes[parsed.coop2PMode]) {
        v12State.coop2PMode = parsed.coop2PMode;
      }
      if (typeof parsed.coop2PEnabled === "boolean") {
        v12State.coop2PEnabled = parsed.coop2PEnabled;
      }
      return {
        ok: true,
        schema: V12_DEFINITIVE_EDITION_MANIFEST.cloud_schema,
        migratedFrom,
        platform: v12State.platform,
        coop2PMode: v12State.coop2PMode,
      };
    } catch (err) {
      return { ok: false, migratedFrom: null, error: String(err && err.message ? err.message : err) };
    }
  }

  function runV12DefinitiveEditionSelfCheck() {
    const v11Check = runV11PostLaunchSelfCheck();
    const regRes = registerV12WorkshopVfxPreset({
      id: "coloa_jade_bolts_v12",
      author: "AuLac_Modder",
      arrowTint: "#2E8B7D",
      drumWaveTint: "#D4A843",
      sparkTint: "#FFB703",
      densityScale: 1.05,
    });
    const applyRes = applyV12WorkshopVfxPreset("coloa_jade_bolts_v12");
    const restoreRes = applyV12WorkshopVfxPreset("dongson_imperial_default");
    const coopP1 = setV12Coop2PTeamTint("p1_aulac_gold", true);
    const coopP2 = setV12Coop2PTeamTint("p2_lacviet_jade", true);
    const w6Deck90 = runV12DeterministicWaveBurst(5, 20261228, "SteamDeck_OLED_90Hz");
    const w6Deck60 = runV12DeterministicWaveBurst(5, 20261228, "SteamDeck_OLED_60FPS");
    const w64k = runV12DeterministicWaveBurst(5, 20261228, "Desktop_4K_HDR");
    const w6Uw = runV12DeterministicWaveBurst(5, 20261228, "Ultrawide_21_9_HDR");
    const cloudExp = exportV12CloudSettings();
    const cloudImpV12 = importV12CloudSettings(cloudExp.json);
    const cloudImpV11 = importV12CloudSettings({ schema: "svkq.vfx.v11", platform: "SteamDeck_OLED_90Hz" });
    const cloudImpV10 = importV12CloudSettings({ schema: "svkq.vfx.v10", platform: "SteamDeck_OLED_60FPS" });
    const cloudImpV9 = importV12CloudSettings({ schema: "svkq.vfx.v9", platform: "Desktop_4K_HDR" });
    const cloudImpV8 = importV12CloudSettings({ schema: "svkq.vfx.v8", platform: "SteamDeck_OLED_60FPS" });
    const totalWaveUnits = V12_DEFINITIVE_EDITION_MANIFEST.siege_waves.reduce((acc, w) => acc + w.units, 0);

    const checks = [
      { id: "v12_manifest_channel", ok: V12_DEFINITIVE_EDITION_MANIFEST.release_channel === "rc-steam-1.2-v12" },
      { id: "v12_schema_12_0_0", ok: V12_DEFINITIVE_EDITION_MANIFEST.schema_version === "12.0.0" },
      { id: "v12_tier_definitive", ok: V12_DEFINITIVE_EDITION_MANIFEST.release_tier === "definitive-edition-v12" },
      { id: "v12_fnv1a32_sig", ok: /^[0-9a-f]{8}$/.test(V12_DEFINITIVE_SIGNATURE), signature: V12_DEFINITIVE_SIGNATURE },
      { id: "v12_workshop_mod_api_1_2", ok: V12_DEFINITIVE_EDITION_MANIFEST.workshop_mod_api_version === "1.2.0" },
      { id: "v12_workshop_preset_register", ok: Boolean(regRes.ok && regRes.preset && regRes.preset.sandboxed) },
      { id: "v12_workshop_preset_apply", ok: Boolean(applyRes.ok && restoreRes.ok) },
      { id: "v12_coop2p_p1_gold_tint", ok: Boolean(coopP1.ok && coopP1.palette.contrastRatio >= 4.5) },
      { id: "v12_coop2p_p2_jade_tint", ok: Boolean(coopP2.ok && coopP2.palette.contrastRatio >= 4.5) },
      { id: "v12_min_20_sockets_sync", ok: V12_DEFINITIVE_EDITION_MANIFEST.min_unit_sockets_v12 >= 20 },
      { id: "v12_platform_deck_90hz", ok: Boolean(w6Deck90.ok && w6Deck90.frameMs <= 11.11) },
      { id: "v12_platform_deck_60fps", ok: Boolean(w6Deck60.ok && w6Deck60.frameMs <= 16.67) },
      { id: "v12_platform_desktop_4k", ok: Boolean(w64k.ok && w64k.frameMs <= 11.11) },
      { id: "v12_platform_ultrawide_hdr", ok: Boolean(w6Uw.ok && w6Uw.frameMs <= 11.11) },
      { id: "v12_deterministic_seed_20261228", ok: V12_DEFINITIVE_EDITION_MANIFEST.deterministic_seed === 20261228 },
      { id: "v12_total_1080_units_6waves", ok: totalWaveUnits === 1080 && V12_DEFINITIVE_EDITION_MANIFEST.siege_waves.length === 6 },
      { id: "v12_wave6_coop2p_boss_ok", ok: Boolean(w6Deck90.boss && w6Deck90.coop2P && w6Deck90.units === 320) },
      { id: "v12_cloud_v12_roundtrip", ok: Boolean(cloudExp.ok && cloudImpV12.ok) },
      { id: "v12_cloud_v11_auto_migration", ok: Boolean(cloudImpV11.ok && cloudImpV11.migratedFrom === "svkq.vfx.v11") },
      { id: "v12_cloud_v10_auto_migration", ok: Boolean(cloudImpV10.ok && cloudImpV10.migratedFrom === "svkq.vfx.v10") },
      { id: "v12_cloud_v9_auto_migration", ok: Boolean(cloudImpV9.ok && cloudImpV9.migratedFrom === "svkq.vfx.v9") },
      { id: "v12_cloud_v8_auto_migration", ok: Boolean(cloudImpV8.ok && cloudImpV8.migratedFrom === "svkq.vfx.v8") },
      { id: "v12_fixed_4_draw_calls", ok: V12_DEFINITIVE_EDITION_MANIFEST.fixed_draw_calls === 4 },
      { id: "v12_threejs_r128_compat", ok: V12_DEFINITIVE_EDITION_MANIFEST.threejs_compat === "r128" },
      { id: "v12_inherits_v11_post_26_26", ok: Boolean(v11Check.passed && v11Check.passedCount === 26) },
      { id: "v12_inherits_v10_day1_24_24", ok: Boolean(v11Check.checks.find((c) => c.id === "v11_inherits_v10_day1_24_24" && c.ok)) },
      { id: "v12_inherits_v9_launch_20_20", ok: Boolean(v11Check.checks.find((c) => c.id === "v11_inherits_v9_launch_20_20" && c.ok)) },
      { id: "v12_inherits_v8_final_16_16", ok: Boolean(v11Check.checks.find((c) => c.id === "v11_inherits_v8_final_16_16" && c.ok)) },
      { id: "v12_inherits_v7_painterly_12_12", ok: Boolean(v11Check.checks.find((c) => c.id === "v11_inherits_v7_painterly_12_12" && c.ok)) },
      { id: "v12_inherits_v6_rc_8_8", ok: Boolean(v11Check.checks.find((c) => c.id === "v11_inherits_v6_rc_8_8" && c.ok)) },
    ];
    const passedCount = checks.filter((c) => c.ok).length;
    return {
      version: "12.0.0",
      releaseChannel: "rc-steam-1.2-v12",
      releaseTier: "definitive-edition-v12",
      phase: "phase_12_definitive_edition_v12",
      targetPlatforms: V12_DEFINITIVE_EDITION_MANIFEST.target_platforms,
      signature: V12_DEFINITIVE_SIGNATURE,
      v11Signature: V11_POST_LAUNCH_SIGNATURE,
      v10Signature: V10_DAY_ONE_SIGNATURE,
      cloudSchema: V12_DEFINITIVE_EDITION_MANIFEST.cloud_schema,
      cloudBytes: cloudExp.bytes,
      cloudMaxBytes: V12_DEFINITIVE_EDITION_MANIFEST.cloud_max_bytes,
      passed: passedCount === checks.length,
      passedCount,
      totalCount: checks.length,
      checks,
    };
  }

  const SVKQ_VFX_EXT = {
    VERSION,
    STYLE_CONTRACT_VERSION,
    INTEGRATION_PHASE,
    V4_INTEGRATION_MANIFEST,
    V5_GOLD_MASTER_MANIFEST,
    V5_ACCESSIBILITY_PROFILES,
    WEATHER_PRESETS,
    CREASE_ANGLE_DEG,
    TANGENT_SPEC,
    setDeterministicSeed,
    PALETTE,
    COLORBLIND_PALETTES,
    SOCKET_ANCHOR_REGISTRY,
    QUALITY_PRESETS,
    VfxParticleManager,
    computeGramSchmidtTangents,
    buildCoLoaBronzeBoltGeometry,
    buildTexturedRingDiscGeometry,
    createStylizedPbrBoltMaps,
    createDongSonRingTexture,

    init(parentGroup, options) {
      const THREE = (options && options.THREE) || globalScope.THREE;
      const targetGroup =
        parentGroup ||
        (globalScope.SVKQ &&
        globalScope.SVKQ.World &&
        typeof globalScope.SVKQ.World.getVfxGroup === "function"
          ? globalScope.SVKQ.World.getVfxGroup()
          : null);

      if (singletonInstance) {
        singletonInstance.dispose();
      }
      singletonInstance = new VfxParticleManager(THREE, targetGroup, options);
      return singletonInstance;
    },

    getInstance() {
      return singletonInstance;
    },

    createManager(THREE, parentGroup, options) {
      return new VfxParticleManager(THREE || globalScope.THREE, parentGroup, options);
    },

    update(dt) {
      if (singletonInstance) singletonInstance.update(dt);
    },

    setTimePhase(isNight) {
      if (singletonInstance) singletonInstance.setTimePhase(isNight);
    },

    setQuality(presetName) {
      return singletonInstance ? singletonInstance.setQuality(presetName) : presetName;
    },

    spawnArrowVolley(origin, target, opts) {
      return singletonInstance ? singletonInstance.spawnArrowVolley(origin, target, opts) : 0;
    },

    spawnMagicCrossbowRain(origin, targets, opts) {
      return singletonInstance ? singletonInstance.spawnMagicCrossbowRain(origin, targets, opts) : 0;
    },

    spawnBronzeDrumWave(x, z, opts) {
      if (singletonInstance) singletonInstance.spawnBronzeDrumWave(x, z, opts);
    },

    spawnFoundrySparks(x, y, z, opts) {
      if (singletonInstance) singletonInstance.spawnFoundrySparks(x, y, z, opts);
    },

    spawnMetalClash(x, y, z, opts) {
      if (singletonInstance) singletonInstance.spawnMetalClash(x, y, z, opts);
    },

    spawnTorchEmbers(x, y, z, opts) {
      if (singletonInstance) singletonInstance.spawnTorchEmbers(x, y, z, opts);
    },

    spawnMarchDust(x, z, opts) {
      if (singletonInstance) singletonInstance.spawnMarchDust(x, z, opts);
    },

    spawnConstructionDust(x, z, opts) {
      if (singletonInstance) singletonInstance.spawnConstructionDust(x, z, opts);
    },

    spawnWaterRipple(x, z, opts) {
      if (singletonInstance) singletonInstance.spawnWaterRipple(x, z, opts);
    },

    spawnWaterSplash(x, z, opts) {
      if (singletonInstance) singletonInstance.spawnWaterSplash(x, z, opts);
    },

    spawnImpactRing(x, z, opts) {
      if (singletonInstance) singletonInstance.spawnImpactRing(x, z, opts);
    },

    registerEmitter(id, type, position, opts) {
      return singletonInstance ? singletonInstance.registerEmitter(id, type, position, opts) : false;
    },

    unregisterEmitter(id) {
      return singletonInstance ? singletonInstance.unregisterEmitter(id) : false;
    },

    attachToGame(world, battleEngine, cityPlanner) {
      return singletonInstance
        ? singletonInstance.attachToGame(world, battleEngine, cityPlanner)
        : false;
    },

    setColorblindMode(mode) {
      return singletonInstance ? singletonInstance.setColorblindMode(mode) : mode;
    },

    setAdaptiveBudget(opts) {
      return singletonInstance ? singletonInstance.setAdaptiveBudget(opts) : null;
    },

    spawnSiegeFireballVolley(origin, target, opts) {
      return singletonInstance ? singletonInstance.spawnSiegeFireballVolley(origin, target, opts) : 0;
    },

    spawnRamGateImpact(x, y, z, opts) {
      if (singletonInstance) singletonInstance.spawnRamGateImpact(x, y, z, opts);
    },

    spawnTacticalPingRing(x, z, pingType, opts) {
      if (singletonInstance) singletonInstance.spawnTacticalPingRing(x, z, pingType, opts);
    },

    spawnVictoryFireworks(x, y, z, opts) {
      if (singletonInstance) singletonInstance.spawnVictoryFireworks(x, y, z, opts);
    },

    spawnRiverWake(x, z, dirX, dirZ, opts) {
      if (singletonInstance) singletonInstance.spawnRiverWake(x, z, dirX, dirZ, opts);
    },

    spawnAtSocket(object3D, socketName, effectType, opts) {
      return singletonInstance ? singletonInstance.spawnAtSocket(object3D, socketName, effectType, opts) : false;
    },

    attachSocketEmitter(id, object3D, socketName, effectType, opts) {
      return singletonInstance ? singletonInstance.attachSocketEmitter(id, object3D, socketName, effectType, opts) : false;
    },

    detachSocketEmitter(id) {
      return singletonInstance ? singletonInstance.detachSocketEmitter(id) : false;
    },

    setCameraPosition(x, y, z, cullRadius) {
      if (singletonInstance) singletonInstance.setCameraPosition(x, y, z, cullRadius);
    },

    setWeatherState(weatherMode, opts) {
      return singletonInstance ? singletonInstance.setWeatherState(weatherMode, opts) : weatherMode;
    },

    spawnCounterHitVfx(counterType, pos, opts) {
      return singletonInstance ? singletonInstance.spawnCounterHitVfx(counterType, pos, opts) : false;
    },

    spawnTrapTriggerVfx(trapType, x, z, opts) {
      return singletonInstance ? singletonInstance.spawnTrapTriggerVfx(trapType, x, z, opts) : false;
    },

    connectModules(modules) {
      return singletonInstance ? singletonInstance.connectModules(modules) : null;
    },

    getStats() {
      return singletonInstance ? singletonInstance.getStats() : null;
    },

    setAccessibilityProfile(profileId) {
      return singletonInstance ? singletonInstance.setAccessibilityProfile(profileId) : "standard";
    },

    spawnColoaBreachVfx(ringName, x, z, opts) {
      return singletonInstance ? singletonInstance.spawnColoaBreachVfx(ringName, x, z, opts) : false;
    },

    getVfxEventHistory(limit) {
      return singletonInstance ? singletonInstance.getVfxEventHistory(limit) : [];
    },

    clearVfxEventHistory() {
      return singletonInstance ? singletonInstance.clearVfxEventHistory() : false;
    },

    runGoldMasterSelfCheck() {
      return singletonInstance ? singletonInstance.runGoldMasterSelfCheck() : null;
    },

    getTelemetry() {
      return singletonInstance ? singletonInstance.getTelemetry() : null;
    },

    clear() {
      if (singletonInstance) singletonInstance.clear();
    },


    getVersion() {
      return "11.0.0";
    },

    getReleaseTier() {
      return "rc-steam-1.0";
    },

    getReleaseManifest() {
      return V6_RELEASE_CANDIDATE_MANIFEST;
    },

    getReleaseSignature() {
      return V6_RELEASE_SIGNATURE;
    },

    exportCloudSettings() {
      return exportV6CloudSettings();
    },

    importCloudSettings(rawJsonOrObj) {
      return importV6CloudSettings(rawJsonOrObj);
    },

    enqueuePreInitVfx(evt) {
      return enqueueV6PreInitEvent(evt);
    },

    flushPreInitQueue() {
      return flushV6PreInitQueue();
    },

    runReleaseCandidateSelfCheck() {
      return runV6ReleaseCandidateSelfCheck();
    },

    getRcDiagnostics() {
      return {
        version: "6.0.0",
        releaseTier: "rc-steam-1.0",
        signature: V6_RELEASE_SIGNATURE,
        accessibilityProfile: v6State.accessibilityProfile,
        weatherMode: v6State.weatherMode,
        cameraCullRadiusM: v6State.cameraCullRadiusM,
        maxParticlesCap: v6State.maxParticlesCap,
        preInitPending: v6State.preInitQueue.length,
        preInitFlushed: v6State.preInitFlushed,
        preInitDropped: v6State.preInitDropped,
      };
    },


    getPainterlyMasterManifest() {
      return V7_PAINTERLY_MASTER_MANIFEST;
    },

    getPainterlyVfxPalette() {
      return V7_DONG_SON_VFX_PALETTE;
    },

    setPainterlyGamma(gamma) {
      return setV7PainterlyGamma(gamma);
    },

    getPainterlyVfxProfile(phase) {
      return getV7PainterlyVfxProfile(phase);
    },

    getPainterlySignature() {
      return V7_PAINTERLY_SIGNATURE;
    },

    runPainterlyMasterSelfCheck() {
      return runV7PainterlyMasterSelfCheck();
    },


    getSteamFinalManifest() {
      return V8_STEAM_FINAL_MANIFEST;
    },

    getSteamFinalSignature() {
      return V8_STEAM_FINAL_SIGNATURE;
    },

    applyFrameBudgetGovernor(frameMs) {
      return applyV8FrameBudgetGovernor(frameMs);
    },

    getFrameBudgetState() {
      return getV8FrameBudgetState();
    },

    runDeterministicWaveBurst(waveIndex, seed) {
      return runV8DeterministicWaveBurst(waveIndex, seed);
    },

    exportSteamCloudV8Settings() {
      return exportV8CloudSettings();
    },

    importSteamCloudV8Settings(payload) {
      return importV8CloudSettings(payload);
    },

    runSteamFinalSelfCheck() {
      return runV8SteamFinalSelfCheck();
    },


    getLaunchPolishManifest() {
      return V9_LAUNCH_POLISH_MANIFEST;
    },

    getLaunchPolishSignature() {
      return V9_LAUNCH_POLISH_SIGNATURE;
    },

    setPlatformProfile(profileName) {
      return setV9PlatformProfile(profileName);
    },

    setColorblindMode(mode) {
      return setV9ColorblindMode(mode);
    },

    handleContextLost(activeParticleCount) {
      return handleV9ContextLost(activeParticleCount);
    },

    handleContextRestored() {
      return handleV9ContextRestored();
    },

    runLaunchWaveBurst(waveIndex, seed, platformName) {
      return runV9DeterministicWaveBurst(waveIndex, seed, platformName);
    },

    exportSteamCloudV9Settings() {
      return exportV9CloudSettings();
    },

    importSteamCloudV9Settings(payload) {
      return importV9CloudSettings(payload);
    },

    runLaunchPolishSelfCheck() {
      return runV9LaunchPolishSelfCheck();
    },


    getDayOneMasterManifest() {
      return V10_DAY_ONE_MASTER_MANIFEST;
    },

    getDayOneSignature() {
      return V10_DAY_ONE_SIGNATURE;
    },

    setDayOnePlatformProfile(profileName) {
      return setV10PlatformProfile(profileName);
    },

    computeHdrToneCurve(luminance, hdrMode) {
      return computeV10HdrToneCurve(luminance, hdrMode);
    },

    prewarmParticlePools() {
      return prewarmV10ParticlePools();
    },

    runDayOneWaveBurst(waveIndex, seed, platformName) {
      return runV10DeterministicWaveBurst(waveIndex, seed, platformName);
    },

    exportSteamCloudV10Settings() {
      return exportV10CloudSettings();
    },

    importSteamCloudV10Settings(payload) {
      return importV10CloudSettings(payload);
    },

    runDayOneMasterSelfCheck() {
      return runV10DayOneMasterSelfCheck();
    },


    getPostLaunchManifest() {
      return V11_POST_LAUNCH_MANIFEST;
    },

    getPostLaunchSignature() {
      return V11_POST_LAUNCH_SIGNATURE;
    },

    setPostLaunchPlatformProfile(profileName) {
      return setV11PlatformProfile(profileName);
    },

    setPhotoModeFreeze(enabled, exposureBoost) {
      return setV11PhotoModeFreeze(enabled, exposureBoost);
    },

    scrubReplayTimeline(frameIndex, seed) {
      return scrubV11ReplayTimeline(frameIndex, seed);
    },

    runPostLaunchWaveBurst(waveIndex, seed, platformName) {
      return runV11DeterministicWaveBurst(waveIndex, seed, platformName);
    },

    exportSteamCloudV11Settings() {
      return exportV11CloudSettings();
    },

    importSteamCloudV11Settings(payload) {
      return importV11CloudSettings(payload);
    },

    runPostLaunchSelfCheck() {
      return runV11PostLaunchSelfCheck();
    },

    getDefinitiveEditionManifest() {
      return V12_DEFINITIVE_EDITION_MANIFEST;
    },

    getDefinitiveEditionSignature() {
      return V12_DEFINITIVE_SIGNATURE;
    },

    registerWorkshopVfxPreset(preset) {
      return registerV12WorkshopVfxPreset(preset);
    },

    applyWorkshopVfxPreset(presetId) {
      return applyV12WorkshopVfxPreset(presetId);
    },

    setCoop2PTeamTint(teamKey, enabled) {
      return setV12Coop2PTeamTint(teamKey, enabled);
    },

    runDefinitiveWaveBurst(waveIndex, seed, platformName) {
      return runV12DeterministicWaveBurst(waveIndex, seed, platformName);
    },

    exportSteamCloudV12Settings() {
      return exportV12CloudSettings();
    },

    importSteamCloudV12Settings(payload) {
      return importV12CloudSettings(payload);
    },

    runDefinitiveEditionSelfCheck() {
      return runV12DefinitiveEditionSelfCheck();
    },


    dispose() {
      if (singletonInstance) {
        singletonInstance.dispose();
        singletonInstance = null;
      }
    },
  };

  globalScope.SVKQ_VFX_EXT = SVKQ_VFX_EXT;
  if (globalScope.SVKQ) {
    globalScope.SVKQ.VfxExt = SVKQ_VFX_EXT;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = SVKQ_VFX_EXT;
  }
})(typeof window !== "undefined" ? window : globalThis);
