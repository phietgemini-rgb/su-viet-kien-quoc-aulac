/**
 * =============================================================================
 * SỬ VIỆT KIẾN QUỐC — CHƯƠNG I: ÂU LẠC (THÀNH CỔ LOA & NỎ THẦN)
 * Module VO28: Minimap Chiến Thuật 3 Vòng Thành Cổ Loa (Canvas 2D HUD)
 * Global API : window.SVKQ_MINIMAP (đồng thời gắn vào window.SVKQ.Minimap)
 * =============================================================================
 * Tính năng cốt lõi:
 *  - Canvas Minimap góc dưới bên phải hiển thị 3 vòng thành xoắn ốc Cổ Loa
 *    (Thành Ngoại r=105m, Thành Trung r=68m, Thành Nội r=32m), hào nước,
 *    sông Hoàng Giang & đầm nội thủy Đầm Cả theo chuẩn tọa độ PG03 (240x240m).
 *  - Tối ưu hiệu năng 60 FPS: cache tĩnh lớp địa hình + 3 vòng thành lên
 *    offscreen canvas (riêng 2 chế độ Ngày/Đêm), chỉ vẽ lại lớp động mỗi khung.
 *  - Hiển thị vị trí & trạng thái công trình (Điện An Dương Vương, Tháp Nỏ,
 *    Cổng thành, Nhà sàn, Ruộng lúa, Lò đồng, Bến thuyền, Bẫy chông) kèm cảnh báo HP.
 *  - Hiển thị hướng giặc sắp tới (4 hướng Bắc/Đông/Tây/Sông Hoàng Giang),
 *    8 điểm tập kết & 8 lộ trình xoắn ốc (marching-ants animation) từ PG03.
 *  - Chấm quân xanh (Âu Lạc, Tướng, Voi chiến, Chiến thuyền) & chấm quân đỏ
 *    (Quân Tần/Triệu, Xe công thành, Thuyền đổ bộ, Boss) theo thời gian thực.
 *  - Khung tầm nhìn Camera 3D, click/kéo chuột để nhảy camera tới điểm bất kỳ,
 *    hiệu ứng ping cảnh báo giao tranh, chế độ thu gọn & phóng to chiến thuật.
 * =============================================================================
 */
(function (globalScope) {
  "use strict";

  var VERSION = "1.0.0";

  /**
   * Bảng màu chuẩn đồng bộ trực tiếp từ ASSET_STYLE_CONTRACT.json & UI HUD
   */
  var PALETTE = Object.freeze({
    // Địa hình & Kiến trúc Cổ Loa (Ngày)
    dayGrassOuter: "#486B33",
    dayGrassInner: "#5E8C3E",
    dayRiceField: "#85AD4E",
    dayEarthRammed: "#B99164",
    dayEarthShadow: "#8F6A43",
    dayWallCrest: "#D4AF7A",
    dayWaterDeep: "#3B7A8C",
    dayWaterShallow: "#5EA2B0",
    // Địa hình & Kiến trúc Cổ Loa (Đêm)
    nightGrassOuter: "#1B2A24",
    nightGrassInner: "#24382E",
    nightEarthRammed: "#6B5238",
    nightEarthShadow: "#4A3826",
    nightWallCrest: "#947652",
    nightWaterDeep: "#1B3B4B",
    nightWaterShallow: "#2C586B",
    // Phe phái & Đơn vị chiến thuật
    allyUnit: "#45E08A",
    allyUnitStroke: "#0F3D24",
    allyHero: "#FFD452",
    allyHeroStroke: "#7A1F18",
    allyBoat: "#63E6FF",
    allyBuilding: "#D9A738",
    allyDefense: "#F0E2C8",
    allyEconomy: "#9BE564",
    enemyUnit: "#FF4D4D",
    enemyUnitStroke: "#4A0E14",
    enemySiege: "#FF8C3B",
    enemyBoss: "#FF2A6D",
    enemyRouteLand: "#FF5E57",
    enemyRouteWater: "#5EDBFF",
    warningPulse: "#FF3B30",
    // Khung viền Đông Sơn
    bronzeGold: "#D9A738",
    bronzeDark: "#8C6824",
    lacquerRed: "#B33228",
    ivoryText: "#F0E2C8",
    hudBg: "rgba(18, 22, 28, 0.90)",
    cameraBox: "rgba(240, 226, 200, 0.92)",
  });

  /**
   * Hợp đồng tọa độ chuẩn bản đồ Cổ Loa 240m x 240m (đồng bộ PG03 waves_campaign_aulac.json)
   * NORTH = -Z (trên), SOUTH/HOANG_GIANG = +Z (dưới), EAST = +X (phải), WEST = -X (trái)
   */
  var WORLD_SPEC = Object.freeze({
    minX: -120.0,
    maxX: 120.0,
    minZ: -120.0,
    maxZ: 120.0,
    width: 240.0,
    height: 240.0,
    palaceAnchor: Object.freeze({ x: 0.0, z: 0.0 }),
  });

  /**
   * Cấu trúc 3 vòng thành xoắn ốc Cổ Loa (Thành Ngoại, Thành Trung, Thành Nội)
   * Tọa độ & bán kính lấy chính xác từ PG03 spiral_rings_topology
   */
  var SPIRAL_RINGS = Object.freeze([
    Object.freeze({
      id: "RING_OUTER",
      nameVi: "Thành Ngoại",
      radius: 105.0,
      moatOuter: 112.0,
      moatInner: 104.0,
      wallWidthM: 4.5,
      // Độ méo hữu cơ nhẹ đặc trưng dáng xoắn ốc Cổ Loa
      ellipticalX: 1.01,
      ellipticalZ: 0.97,
      gates: Object.freeze([
        Object.freeze({ id: "GATE_OUTER_NORTH", x: 0.0, z: -102.0, sector: "NORTH", label: "Cửa Bắc" }),
        Object.freeze({ id: "GATE_OUTER_EAST", x: 102.0, z: -14.0, sector: "EAST", label: "Cửa Đông" }),
        Object.freeze({ id: "GATE_OUTER_WEST", x: -102.0, z: 12.0, sector: "WEST", label: "Cửa Tây" }),
        Object.freeze({ id: "DOCK_HOANG_GIANG", x: 18.0, z: 96.0, sector: "RIVER_HOANG_GIANG", label: "Bến Hoàng Giang", isWater: true }),
        Object.freeze({ id: "SLUICE_HOANG_GIANG", x: 50.0, z: 94.0, sector: "RIVER_HOANG_GIANG", label: "Cống Đập", isWater: true }),
      ]),
    }),
    Object.freeze({
      id: "RING_MIDDLE",
      nameVi: "Thành Trung",
      radius: 68.0,
      moatOuter: 78.0,
      moatInner: 70.0,
      wallWidthM: 4.0,
      ellipticalX: 1.02,
      ellipticalZ: 0.98,
      gates: Object.freeze([
        Object.freeze({ id: "GATE_MIDDLE_EAST_WATERGATE", x: 68.0, z: -8.0, sector: "EAST", label: "Thủy Môn Đông" }),
        Object.freeze({ id: "GATE_MIDDLE_NORTHWEST", x: -64.0, z: -22.0, sector: "NORTH", label: "Cửa Tây Bắc" }),
        Object.freeze({ id: "GATE_MIDDLE_SOUTHWEST", x: -63.0, z: 25.0, sector: "WEST", label: "Cửa Tây Nam" }),
        Object.freeze({ id: "GATE_MIDDLE_SOUTH", x: 16.0, z: 66.0, sector: "RIVER_HOANG_GIANG", label: "Cửa Nam Trung" }),
      ]),
    }),
    Object.freeze({
      id: "RING_INNER",
      nameVi: "Thành Nội",
      radius: 32.0,
      moatOuter: 40.0,
      moatInner: 33.0,
      wallWidthM: 3.5,
      ellipticalX: 1.0,
      ellipticalZ: 1.0,
      gates: Object.freeze([
        Object.freeze({ id: "GATE_INNER_SOUTH", x: 8.0, z: 32.0, sector: "SOUTH", label: "Cửa Nam Nội" }),
      ]),
    }),
  ]);

  /**
   * 8 điểm tập kết quân địch (chuẩn PG03 spawn_points)
   */
  var SPAWN_POINTS = Object.freeze({
    SPAWN_NORTH_MAIN: Object.freeze({
      id: "SPAWN_NORTH_MAIN",
      direction: "NORTH",
      domain: "land",
      x: 0.0,
      z: -118.0,
      labelVi: "Bắc Đạo (Trấn Vũ)",
    }),
    SPAWN_NORTH_FLANK_NW: Object.freeze({
      id: "SPAWN_NORTH_FLANK_NW",
      direction: "NORTH",
      domain: "land",
      x: -46.0,
      z: -116.0,
      labelVi: "Tây Bắc (Tiên Du)",
    }),
    SPAWN_EAST_MAIN: Object.freeze({
      id: "SPAWN_EAST_MAIN",
      direction: "EAST",
      domain: "land",
      x: 118.0,
      z: -14.0,
      labelVi: "Đông Đạo (Gia Lâm)",
    }),
    SPAWN_EAST_FLANK_NE: Object.freeze({
      id: "SPAWN_EAST_FLANK_NE",
      direction: "EAST",
      domain: "land",
      x: 114.0,
      z: -58.0,
      labelVi: "Đông Bắc (Cầu Vực)",
    }),
    SPAWN_WEST_MAIN: Object.freeze({
      id: "SPAWN_WEST_MAIN",
      direction: "WEST",
      domain: "land",
      x: -118.0,
      z: 12.0,
      labelVi: "Tây Đạo (Phong Khê)",
    }),
    SPAWN_WEST_FLANK_SW: Object.freeze({
      id: "SPAWN_WEST_FLANK_SW",
      direction: "WEST",
      domain: "land",
      x: -114.0,
      z: 56.0,
      labelVi: "Tây Nam Ven Sông",
    }),
    SPAWN_RIVER_HOANG_GIANG_EAST: Object.freeze({
      id: "SPAWN_RIVER_HOANG_GIANG_EAST",
      direction: "RIVER_HOANG_GIANG",
      domain: "water",
      x: 114.0,
      z: 108.0,
      labelVi: "Thượng nguồn Hoàng Giang",
    }),
    SPAWN_RIVER_HOANG_GIANG_WEST: Object.freeze({
      id: "SPAWN_RIVER_HOANG_GIANG_WEST",
      direction: "RIVER_HOANG_GIANG",
      domain: "water",
      x: -48.0,
      z: 115.0,
      labelVi: "Khúc uốn Hoàng Giang",
    }),
  });

  /**
   * 8 lộ trình tấn công xuyên 3 vòng thành xoắn ốc (chuẩn PG03 routes)
   */
  var TACTICAL_ROUTES = Object.freeze({
    ROUTE_NORTH_SPIRAL_EAST: Object.freeze({
      id: "ROUTE_NORTH_SPIRAL_EAST",
      direction: "NORTH",
      domain: "land",
      points: Object.freeze([
        [0, -118], [0, -108], [0, -102], [46, -82], [78, -42],
        [76, -8], [68, -8], [44, 34], [8, 38], [8, 32], [0, 0],
      ]),
    }),
    ROUTE_NORTH_FLANK_WEST: Object.freeze({
      id: "ROUTE_NORTH_FLANK_WEST",
      direction: "NORTH",
      domain: "land",
      points: Object.freeze([
        [-46, -116], [-14, -109], [0, -102], [-48, -78], [-74, -32],
        [-64, -22], [-42, 26], [8, 38], [8, 32], [0, 0],
      ]),
    }),
    ROUTE_EAST_SPIRAL_MAIN: Object.freeze({
      id: "ROUTE_EAST_SPIRAL_MAIN",
      direction: "EAST",
      domain: "land",
      points: Object.freeze([
        [118, -14], [108, -14], [102, -14], [86, 28], [76, 10],
        [68, -8], [44, 34], [8, 38], [8, 32], [0, 0],
      ]),
    }),
    ROUTE_EAST_FLANK_CONVERGE: Object.freeze({
      id: "ROUTE_EAST_FLANK_CONVERGE",
      direction: "EAST",
      domain: "land",
      points: Object.freeze([
        [114, -58], [109, -34], [108, -14], [102, -14], [82, 6],
        [68, -8], [40, 32], [8, 32], [0, 0],
      ]),
    }),
    ROUTE_WEST_SPIRAL_MAIN: Object.freeze({
      id: "ROUTE_WEST_SPIRAL_MAIN",
      direction: "WEST",
      domain: "land",
      points: Object.freeze([
        [-118, 12], [-108, 12], [-102, 12], [-86, -14], [-72, 22],
        [-63, 25], [-34, 38], [8, 38], [8, 32], [0, 0],
      ]),
    }),
    ROUTE_WEST_SIEGE_TOWER_ASSAULT: Object.freeze({
      id: "ROUTE_WEST_SIEGE_TOWER_ASSAULT",
      direction: "WEST",
      domain: "land",
      points: Object.freeze([
        [-114, 56], [-108, 12], [-102, 12], [-64, -22], [-42, -24],
        [-23, -23], [0, 0],
      ]),
    }),
    ROUTE_RIVER_HOANG_GIANG_DOCK_LANDING: Object.freeze({
      id: "ROUTE_RIVER_HOANG_GIANG_DOCK_LANDING",
      direction: "RIVER_HOANG_GIANG",
      domain: "water",
      points: Object.freeze([
        [-48, 115], [-10, 106], [18, 96], [18, 82], [16, 66],
        [12, 48], [8, 32], [0, 0],
      ]),
    }),
    ROUTE_RIVER_DAM_CA_SLUICE_BREACH: Object.freeze({
      id: "ROUTE_RIVER_DAM_CA_SLUICE_BREACH",
      direction: "RIVER_HOANG_GIANG",
      domain: "water",
      points: Object.freeze([
        [114, 108], [78, 102], [50, 94], [44, 72], [34, 56],
        [22, 44], [8, 32], [0, 0],
      ]),
    }),
  });

  /**
   * Chuẩn hóa tên hướng tấn công từ nhiều định dạng dữ liệu khác nhau
   */
  function normalizeDirection(rawDir) {
    if (!rawDir) return null;
    var s = String(rawDir).trim().toUpperCase();
    if (s === "N" || s === "NORTH" || s === "BAC" || s === "BẮC") return "NORTH";
    if (s === "E" || s === "EAST" || s === "DONG" || s === "ĐÔNG") return "EAST";
    if (s === "W" || s === "WEST" || s === "TAY" || s === "TÂY") return "WEST";
    if (
      s === "S" ||
      s === "SOUTH" ||
      s === "RIVER" ||
      s === "RIVER_HOANG_GIANG" ||
      s === "HOANG_GIANG" ||
      s === "WATER" ||
      s === "NAM"
    ) {
      return "RIVER_HOANG_GIANG";
    }
    return null;
  }

  /**
   * Trích xuất tọa độ (x, z) an toàn từ đối tượng đơn vị/công trình bất kỳ
   */
  function extractXZ(entity, out) {
    if (!entity) return false;
    var x = NaN;
    var z = NaN;

    if (typeof entity.x === "number" && typeof entity.z === "number") {
      x = entity.x;
      z = entity.z;
    } else if (entity.position && typeof entity.position.x === "number" && typeof entity.position.z === "number") {
      x = entity.position.x;
      z = entity.position.z;
    } else if (Array.isArray(entity.pos) && entity.pos.length >= 3) {
      x = Number(entity.pos[0]);
      z = Number(entity.pos[2]);
    } else if (Array.isArray(entity.pos) && entity.pos.length === 2) {
      x = Number(entity.pos[0]);
      z = Number(entity.pos[1]);
    } else if (entity.pos && typeof entity.pos.x === "number" && typeof entity.pos.z === "number") {
      x = entity.pos.x;
      z = entity.pos.z;
    } else if (
      entity.mesh &&
      entity.mesh.position &&
      typeof entity.mesh.position.x === "number" &&
      typeof entity.mesh.position.z === "number"
    ) {
      x = entity.mesh.position.x;
      z = entity.mesh.position.z;
    }

    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    out.x = x;
    out.z = z;
    return true;
  }

  function clamp(val, lo, hi) {
    return val < lo ? lo : val > hi ? hi : val;
  }

  /**
   * Xác định tên khu vực Cổ Loa theo tọa độ (x, z) cho tooltip khi rê chuột
   */
  function describeColoaZone(x, z) {
    if (z >= 88 && z <= 120) {
      return "Sông Hoàng Giang";
    }
    var dxDam = x - 34;
    var dzDam = z - 56;
    if (dxDam * dxDam + dzDam * dzDam <= 22 * 22) {
      return "Đầm Cả (Nội thủy)";
    }
    var r = Math.hypot(x, z);
    if (r <= 14) return "Điện An Dương Vương";
    if (r <= 34) return "Thành Nội (r=32m)";
    if (r <= 42) return "Hào Thành Nội";
    if (r <= 70) return "Thành Trung (r=68m)";
    if (r <= 80) return "Hào Thành Trung";
    if (r <= 106) return "Thành Ngoại (r=105m)";
    if (r <= 114) return "Hào Thành Ngoại";
    if (z < -60) return "Bắc Đạo Trấn Vũ";
    if (x > 60) return "Đông Đạo Gia Lâm";
    if (x < -60) return "Tây Đạo Phong Khê";
    return "Ngoại vi Cổ Loa";
  }

  /**
   * Phân loại công trình để tô màu & biểu tượng trên minimap
   */
  function classifyBuilding(b) {
    var raw = String(
      (b && (b.type || b.buildingType || b.bType || b.id || b.building_ref || b.kind)) || ""
    ).toLowerCase();

    if (raw.indexOf("palace") !== -1 || raw.indexOf("citadel") !== -1 || raw.indexOf("dien") !== -1) {
      return "palace";
    }
    if (raw.indexOf("tower") !== -1 || raw.indexOf("crossbow") !== -1 || raw.indexOf("ballista") !== -1 || raw.indexOf("choi") !== -1) {
      return "tower";
    }
    if (raw.indexOf("gate") !== -1 || raw.indexOf("cong") !== -1) {
      return "gate";
    }
    if (raw.indexOf("wall") !== -1 || raw.indexOf("rampart") !== -1 || raw.indexOf("tuong") !== -1) {
      return "wall";
    }
    if (raw.indexOf("dock") !== -1 || raw.indexOf("port") !== -1 || raw.indexOf("sluice") !== -1 || raw.indexOf("ben") !== -1) {
      return "dock";
    }
    if (raw.indexOf("barrack") !== -1 || raw.indexOf("camp") !== -1 || raw.indexOf("trai") !== -1) {
      return "barracks";
    }
    if (raw.indexOf("trap") !== -1 || raw.indexOf("spike") !== -1 || raw.indexOf("chong") !== -1) {
      return "trap";
    }
    return "economy";
  }

  /**
   * Phân loại đơn vị quân để vẽ biểu tượng sắc nét
   */
  function classifyUnit(u, isEnemy) {
    var raw = String((u && (u.unitId || u.unit_id || u.type || u.role || u.id || u.kind)) || "").toLowerCase();
    if (!isEnemy) {
      if (u && (u.isHero || raw.indexOf("hero") !== -1 || raw.indexOf("an_duong") !== -1 || raw.indexOf("cao_lo") !== -1)) {
        return "hero";
      }
      if (raw.indexOf("elephant") !== -1 || raw.indexOf("voi") !== -1) return "elephant";
      if (raw.indexOf("boat") !== -1 || raw.indexOf("ship") !== -1 || raw.indexOf("thuyen") !== -1) return "boat";
      return "infantry";
    }
    if (u && (u.isBoss || raw.indexOf("boss") !== -1 || raw.indexOf("general") !== -1 || raw.indexOf("trieu") !== -1)) {
      return "boss";
    }
    if (raw.indexOf("ram") !== -1 || raw.indexOf("siege") !== -1 || raw.indexOf("tower") !== -1) {
      return "siege";
    }
    if (raw.indexOf("boat") !== -1 || raw.indexOf("ship") !== -1 || raw.indexOf("thuyen") !== -1) {
      return "boat";
    }
    return "infantry";
  }

  /**
   * Lớp TacticalMinimap quản lý toàn bộ Canvas 2D góc dưới phải
   */
  function TacticalMinimap(options) {
    var opts = options || {};
    this.size = clamp(Number(opts.size) || 244, 160, 420);
    this.expandedSize = clamp(Number(opts.expandedSize) || 340, 260, 480);
    this.worldBounds = {
      minX: typeof opts.minX === "number" ? opts.minX : WORLD_SPEC.minX,
      maxX: typeof opts.maxX === "number" ? opts.maxX : WORLD_SPEC.maxX,
      minZ: typeof opts.minZ === "number" ? opts.minZ : WORLD_SPEC.minZ,
      maxZ: typeof opts.maxZ === "number" ? opts.maxZ : WORLD_SPEC.maxZ,
    };

    this.isNight = Boolean(opts.isNight);
    this.isCollapsed = false;
    this.isExpanded = false;
    this.showRoutes = opts.showRoutes !== false;
    this.showRanges = Boolean(opts.showRanges);
    this.onPanCamera = typeof opts.onPanCamera === "function" ? opts.onPanCamera : null;
    this.onPing = typeof opts.onPing === "function" ? opts.onPing : null;

    // Tham chiếu game khi gọi attachToGame()
    this._world = null;
    this._battle = null;
    this._planner = null;

    // Trạng thái nội bộ thời gian thực
    this._elapsed = 0;
    this._pings = []; // { x, z, color, age, maxAge }
    this._upcomingDirections = []; // ["NORTH", "EAST", ...]
    this._activeRouteIds = [];
    this._cameraViewport = null; // { x, z, halfW, halfH, yaw }
    this._hoverWorld = null; // { x, z, zone }
    this._isDragging = false;
    this._tmpPt = { x: 0, z: 0 };
    this._tmpPx = { x: 0, y: 0 };

    // Thống kê nhanh hiển thị trên thanh footer minimap
    this._stats = {
      allies: 0,
      enemies: 0,
      buildings: 0,
      waveNumber: 1,
      phase: "day",
    };

    // DOM & Canvas elements
    this.rootEl = null;
    this.canvas = null;
    this.ctx = null;
    this.headerEl = null;
    this.footerEl = null;
    this.tooltipEl = null;
    this.btnToggleRoutes = null;
    this.btnExpand = null;
    this.btnCollapse = null;
    this._styleEl = null;

    // Cache offscreen nền 3 vòng thành (ngày / đêm)
    this._bgCacheDay = null;
    this._bgCacheNight = null;
    this._dpr = 1;

    // Bound event handlers để dispose sạch
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);
    this._onContextMenu = this._handleContextMenu.bind(this);
  }

  TacticalMinimap.prototype._activeCanvasSize = function () {
    return this.isExpanded ? this.expandedSize : this.size;
  };

  /**
   * Chuyển tọa độ thế giới (x, z) sang tọa độ pixel trên Canvas minimap
   */
  TacticalMinimap.prototype.worldToCanvas = function (wx, wz, out) {
    var sz = this._activeCanvasSize();
    var pad = 6;
    var usable = sz - pad * 2;
    var u = (wx - this.worldBounds.minX) / (this.worldBounds.maxX - this.worldBounds.minX);
    var v = (wz - this.worldBounds.minZ) / (this.worldBounds.maxZ - this.worldBounds.minZ);
    var target = out || { x: 0, y: 0 };
    target.x = pad + clamp(u, 0, 1) * usable;
    target.y = pad + clamp(v, 0, 1) * usable;
    return target;
  };

  /**
   * Chuyển tọa độ pixel trên Canvas minimap sang tọa độ thế giới (x, z)
   */
  TacticalMinimap.prototype.canvasToWorld = function (px, py, out) {
    var sz = this._activeCanvasSize();
    var pad = 6;
    var usable = sz - pad * 2;
    var u = clamp((px - pad) / usable, 0, 1);
    var v = clamp((py - pad) / usable, 0, 1);
    var target = out || { x: 0, z: 0 };
    target.x = this.worldBounds.minX + u * (this.worldBounds.maxX - this.worldBounds.minX);
    target.z = this.worldBounds.minZ + v * (this.worldBounds.maxZ - this.worldBounds.minZ);
    return target;
  };

  /**
   * Chuyển chiều dài tính bằng mét sang pixel trên Canvas minimap
   */
  TacticalMinimap.prototype.metersToPixels = function (meters) {
    var sz = this._activeCanvasSize();
    var usable = sz - 12;
    return (meters / (this.worldBounds.maxX - this.worldBounds.minX)) * usable;
  };

  /**
   * Khởi tạo DOM góc dưới bên phải & gắn Canvas 2D
   */
  TacticalMinimap.prototype.mount = function (containerEl) {
    if (typeof document === "undefined") {
      // Môi trường headless / Node test: cho phép hoạt động nếu đã truyền canvas giả lập
      return this;
    }

    this._injectStyles();

    var host = containerEl || document.body;
    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }

    var root = document.createElement("div");
    root.id = "svkq-tactical-minimap";
    root.className = "svkq-minimap-shell";
    root.setAttribute("aria-label", "Bản đồ chiến thuật 3 vòng thành Cổ Loa");

    // Thanh tiêu đề trên cùng
    var header = document.createElement("div");
    header.className = "svkq-minimap-header";

    var title = document.createElement("span");
    title.className = "svkq-minimap-title";
    title.textContent = "CỔ LOA • CHIẾN ĐỒ";

    var controls = document.createElement("div");
    controls.className = "svkq-minimap-controls";

    var btnRoutes = document.createElement("button");
    btnRoutes.type = "button";
    btnRoutes.className = "svkq-minimap-btn" + (this.showRoutes ? " active" : "");
    btnRoutes.title = "Bật/tắt lộ trình tiến công của địch";
    btnRoutes.textContent = "⚔";

    var btnExpand = document.createElement("button");
    btnExpand.type = "button";
    btnExpand.className = "svkq-minimap-btn";
    btnExpand.title = "Phóng to / Thu nhỏ bản đồ";
    btnExpand.textContent = "⤢";

    var btnCollapse = document.createElement("button");
    btnCollapse.type = "button";
    btnCollapse.className = "svkq-minimap-btn";
    btnCollapse.title = "Ẩn / Hiện bản đồ chiến thuật";
    btnCollapse.textContent = "—";

    var self = this;
    btnRoutes.addEventListener("click", function () {
      self.showRoutes = !self.showRoutes;
      btnRoutes.classList.toggle("active", self.showRoutes);
    });
    btnExpand.addEventListener("click", function () {
      self.setExpanded(!self.isExpanded);
    });
    btnCollapse.addEventListener("click", function () {
      self.setCollapsed(!self.isCollapsed);
    });

    controls.appendChild(btnRoutes);
    controls.appendChild(btnExpand);
    controls.appendChild(btnCollapse);
    header.appendChild(title);
    header.appendChild(controls);

    // Khung chứa Canvas
    var bodyWrap = document.createElement("div");
    bodyWrap.className = "svkq-minimap-body";

    var canvas = document.createElement("canvas");
    canvas.className = "svkq-minimap-canvas";

    var tooltip = document.createElement("div");
    tooltip.className = "svkq-minimap-tooltip";
    tooltip.textContent = "Thành Nội • (0, 0)";

    bodyWrap.appendChild(canvas);
    bodyWrap.appendChild(tooltip);

    // Thanh chân trang thống kê quân số & chú giải nhanh
    var footer = document.createElement("div");
    footer.className = "svkq-minimap-footer";
    footer.innerHTML =
      '<span class="svkq-mm-stat ally"><i class="svkq-mm-dot ally"></i><b data-mm="allies">0</b></span>' +
      '<span class="svkq-mm-stat enemy"><i class="svkq-mm-dot enemy"></i><b data-mm="enemies">0</b></span>' +
      '<span class="svkq-mm-stat bld"><i class="svkq-mm-dot bld"></i><b data-mm="buildings">0</b></span>' +
      '<span class="svkq-mm-phase" data-mm="phase">NGÀY • ĐỢT 1</span>';

    root.appendChild(header);
    root.appendChild(bodyWrap);
    root.appendChild(footer);
    host.appendChild(root);

    this.rootEl = root;
    this.headerEl = header;
    this.bodyEl = bodyWrap;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.footerEl = footer;
    this.tooltipEl = tooltip;
    this.btnToggleRoutes = btnRoutes;
    this.btnExpand = btnExpand;
    this.btnCollapse = btnCollapse;

    this._resizeCanvas();
    this._bindCanvasEvents();
    return this;
  };

  /**
   * Gắn trực tiếp vào một Canvas có sẵn (dùng khi tích hợp vào HTML sẵn có hoặc kiểm thử)
   */
  TacticalMinimap.prototype.attachCanvas = function (canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl && typeof canvasEl.getContext === "function" ? canvasEl.getContext("2d") : null;
    this._resizeCanvas();
    if (canvasEl && typeof canvasEl.addEventListener === "function") {
      this._bindCanvasEvents();
    }
    return this;
  };

  TacticalMinimap.prototype._injectStyles = function () {
    if (typeof document === "undefined") return;
    if (document.getElementById("svkq-minimap-styles")) return;

    var style = document.createElement("style");
    style.id = "svkq-minimap-styles";
    style.textContent = [
      ".svkq-minimap-shell{position:fixed;right:16px;bottom:16px;z-index:45;background:rgba(18,22,28,0.92);border:2px solid #8C6824;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.55),inset 0 0 0 1px rgba(217,167,56,0.28);font-family:'Segoe UI',system-ui,sans-serif;color:#F0E2C8;user-select:none;overflow:hidden;backdrop-filter:blur(6px);transition:width .18s ease;}",
      ".svkq-minimap-header{display:flex;align-items:center;justify-content:space-between;padding:5px 8px;background:linear-gradient(90deg,rgba(140,104,36,0.34),rgba(179,50,40,0.24));border-bottom:1px solid rgba(217,167,56,0.35);}",
      ".svkq-minimap-title{font-size:11px;font-weight:700;letter-spacing:0.7px;color:#F0E2C8;}",
      ".svkq-minimap-controls{display:flex;gap:4px;}",
      ".svkq-minimap-btn{width:22px;height:20px;border:1px solid rgba(217,167,56,0.45);border-radius:4px;background:rgba(30,36,46,0.85);color:#F0E2C8;font-size:11px;line-height:1;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;transition:background .12s,border-color .12s;}",
      ".svkq-minimap-btn:hover{background:rgba(217,167,56,0.25);border-color:#D9A738;}",
      ".svkq-minimap-btn.active{background:rgba(179,50,40,0.65);border-color:#FF8C3B;}",
      ".svkq-minimap-body{position:relative;display:block;padding:6px;background:rgba(14,18,24,0.85);}",
      ".svkq-minimap-canvas{display:block;border-radius:6px;cursor:crosshair;border:1px solid rgba(217,167,56,0.32);}",
      ".svkq-minimap-tooltip{position:absolute;left:10px;bottom:10px;padding:2px 6px;border-radius:4px;background:rgba(12,16,22,0.86);border:1px solid rgba(217,167,56,0.4);font-size:10px;color:#F0E2C8;pointer-events:none;opacity:0;transition:opacity .12s;}",
      ".svkq-minimap-tooltip.visible{opacity:1;}",
      ".svkq-minimap-footer{display:flex;align-items:center;justify-content:space-between;padding:5px 8px;background:rgba(12,15,20,0.92);border-top:1px solid rgba(217,167,56,0.28);font-size:11px;}",
      ".svkq-mm-stat{display:inline-flex;align-items:center;gap:4px;color:#E6DEC8;}",
      ".svkq-mm-dot{display:inline-block;width:7px;height:7px;border-radius:50%;}",
      ".svkq-mm-dot.ally{background:#45E08A;box-shadow:0 0 4px #45E08A;}",
      ".svkq-mm-dot.enemy{background:#FF4D4D;box-shadow:0 0 4px #FF4D4D;}",
      ".svkq-mm-dot.bld{background:#D9A738;border-radius:2px;}",
      ".svkq-mm-phase{font-size:10px;font-weight:700;color:#D9A738;letter-spacing:0.4px;}",
      ".svkq-minimap-shell.collapsed .svkq-minimap-body,.svkq-minimap-shell.collapsed .svkq-minimap-footer{display:none;}",
    ].join("\n");
    document.head.appendChild(style);
    this._styleEl = style;
  };

  TacticalMinimap.prototype._resizeCanvas = function () {
    if (!this.canvas) return;
    var sz = this._activeCanvasSize();
    this._dpr = typeof window !== "undefined" && window.devicePixelRatio ? Math.min(window.devicePixelRatio, 2) : 1;
    this.canvas.width = Math.round(sz * this._dpr);
    this.canvas.height = Math.round(sz * this._dpr);
    if (this.canvas.style) {
      this.canvas.style.width = sz + "px";
      this.canvas.style.height = sz + "px";
    }
    // Làm mới cache nền theo kích thước mới
    this._bgCacheDay = null;
    this._bgCacheNight = null;
  };

  TacticalMinimap.prototype._bindCanvasEvents = function () {
    if (!this.canvas || typeof this.canvas.addEventListener !== "function") return;
    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    this.canvas.addEventListener("pointermove", this._onPointerMove);
    this.canvas.addEventListener("pointerup", this._onPointerUp);
    this.canvas.addEventListener("pointerleave", this._onPointerLeave);
    this.canvas.addEventListener("contextmenu", this._onContextMenu);
  };

  TacticalMinimap.prototype._eventToCanvasCoords = function (evt) {
    if (!this.canvas || typeof this.canvas.getBoundingClientRect !== "function") {
      return { x: 0, y: 0 };
    }
    var rect = this.canvas.getBoundingClientRect();
    return {
      x: evt.clientX - rect.left,
      y: evt.clientY - rect.top,
    };
  };

  TacticalMinimap.prototype._handlePointerDown = function (evt) {
    if (evt.button === 2) return; // Chuột phải dùng cho ping
    this._isDragging = true;
    var pt = this._eventToCanvasCoords(evt);
    var w = this.canvasToWorld(pt.x, pt.y);
    this._panCameraTo(w.x, w.z);
  };

  TacticalMinimap.prototype._handlePointerMove = function (evt) {
    var pt = this._eventToCanvasCoords(evt);
    var w = this.canvasToWorld(pt.x, pt.y);
    var zone = describeColoaZone(w.x, w.z);
    this._hoverWorld = { x: w.x, z: w.z, zone: zone };

    if (this.tooltipEl) {
      this.tooltipEl.textContent = zone + " (" + Math.round(w.x) + "m, " + Math.round(w.z) + "m)";
      this.tooltipEl.classList.add("visible");
    }
    if (this._isDragging) {
      this._panCameraTo(w.x, w.z);
    }
  };

  TacticalMinimap.prototype._handlePointerUp = function () {
    this._isDragging = false;
  };

  TacticalMinimap.prototype._handlePointerLeave = function () {
    this._isDragging = false;
    this._hoverWorld = null;
    if (this.tooltipEl) {
      this.tooltipEl.classList.remove("visible");
    }
  };

  TacticalMinimap.prototype._handleContextMenu = function (evt) {
    evt.preventDefault();
    var pt = this._eventToCanvasCoords(evt);
    var w = this.canvasToWorld(pt.x, pt.y);
    this.addPing(w.x, w.z, PALETTE.allyHero, 2.2);
    if (this.onPing) {
      this.onPing(w.x, w.z, describeColoaZone(w.x, w.z));
    }
  };

  TacticalMinimap.prototype._panCameraTo = function (wx, wz) {
    if (this.onPanCamera) {
      this.onPanCamera(wx, wz);
    }
    if (this._world) {
      if (typeof this._world.focusOn === "function") {
        this._world.focusOn(wx, wz);
      } else if (typeof this._world.setCameraTarget === "function") {
        this._world.setCameraTarget(wx, wz);
      } else if (this._world.controls && this._world.controls.target) {
        this._world.controls.target.x = wx;
        this._world.controls.target.z = wz;
      }
    }
  };

  TacticalMinimap.prototype.setExpanded = function (expanded) {
    this.isExpanded = Boolean(expanded);
    if (this.btnExpand) {
      this.btnExpand.textContent = this.isExpanded ? "⤡" : "⤢";
    }
    this._resizeCanvas();
  };

  TacticalMinimap.prototype.setCollapsed = function (collapsed) {
    this.isCollapsed = Boolean(collapsed);
    if (this.rootEl) {
      this.rootEl.classList.toggle("collapsed", this.isCollapsed);
    }
    if (this.btnCollapse) {
      this.btnCollapse.textContent = this.isCollapsed ? "+" : "—";
    }
  };

  TacticalMinimap.prototype.setTimePhase = function (isNight) {
    this.isNight = Boolean(isNight);
  };

  TacticalMinimap.prototype.setUpcomingWave = function (waveDef) {
    var dirs = [];
    var routes = [];
    if (!waveDef) {
      this._upcomingDirections = dirs;
      this._activeRouteIds = routes;
      return;
    }

    if (typeof waveDef.wave_number === "number") {
      this._stats.waveNumber = waveDef.wave_number;
    } else if (typeof waveDef.waveIndex === "number") {
      this._stats.waveNumber = waveDef.waveIndex;
    }

    var rawDirs = waveDef.active_directions || waveDef.directions || waveDef.spawns || [];
    for (var i = 0; i < rawDirs.length; i++) {
      var item = rawDirs[i];
      var d = normalizeDirection(typeof item === "string" ? item : item && (item.direction || item.dir));
      if (d && dirs.indexOf(d) === -1) dirs.push(d);
    }

    var groups = waveDef.spawn_groups || waveDef.groups || [];
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g];
      if (!grp) continue;
      var gd = normalizeDirection(grp.direction);
      if (gd && dirs.indexOf(gd) === -1) dirs.push(gd);
      if (grp.route_id && TACTICAL_ROUTES[grp.route_id] && routes.indexOf(grp.route_id) === -1) {
        routes.push(grp.route_id);
      }
    }

    // Nếu waveDef chỉ có danh sách hướng mà chưa chỉ định route_id, tự ánh xạ tuyến tương ứng
    if (routes.length === 0 && dirs.length > 0) {
      var allRouteKeys = Object.keys(TACTICAL_ROUTES);
      for (var r = 0; r < allRouteKeys.length; r++) {
        var rk = allRouteKeys[r];
        if (dirs.indexOf(TACTICAL_ROUTES[rk].direction) !== -1) {
          routes.push(rk);
        }
      }
    }

    this._upcomingDirections = dirs;
    this._activeRouteIds = routes;
  };

  TacticalMinimap.prototype.addPing = function (x, z, color, maxAge) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (this._pings.length >= 16) this._pings.shift();
    this._pings.push({
      x: x,
      z: z,
      color: color || PALETTE.warningPulse,
      age: 0,
      maxAge: maxAge || 1.8,
    });
  };

  TacticalMinimap.prototype.attachToGame = function (world, battleEngine, cityPlanner) {
    this._world = world || null;
    this._battle = battleEngine || null;
    this._planner = cityPlanner || null;
    return true;
  };

  /**
   * Vẽ sẵn lớp nền địa hình + 3 vòng thành xoắn ốc Cổ Loa lên offscreen canvas
   */
  TacticalMinimap.prototype._getStaticTerrainLayer = function (isNight) {
    var cached = isNight ? this._bgCacheNight : this._bgCacheDay;
    if (cached) return cached;

    if (typeof document === "undefined") return null;
    var sz = this._activeCanvasSize();
    var off = document.createElement("canvas");
    off.width = Math.round(sz * this._dpr);
    off.height = Math.round(sz * this._dpr);
    var ctx = off.getContext("2d");
    if (!ctx) return null;

    ctx.save();
    ctx.scale(this._dpr, this._dpr);
    this._renderStaticTerrain(ctx, sz, isNight);
    ctx.restore();

    if (isNight) {
      this._bgCacheNight = off;
    } else {
      this._bgCacheDay = off;
    }
    return off;
  };

  TacticalMinimap.prototype._renderStaticTerrain = function (ctx, sz, isNight) {
    var grassOuter = isNight ? PALETTE.nightGrassOuter : PALETTE.dayGrassOuter;
    var grassInner = isNight ? PALETTE.nightGrassInner : PALETTE.dayGrassInner;
    var earthRammed = isNight ? PALETTE.nightEarthRammed : PALETTE.dayEarthRammed;
    var earthShadow = isNight ? PALETTE.nightEarthShadow : PALETTE.dayEarthShadow;
    var wallCrest = isNight ? PALETTE.nightWallCrest : PALETTE.dayWallCrest;
    var waterDeep = isNight ? PALETTE.nightWaterDeep : PALETTE.dayWaterDeep;
    var waterShallow = isNight ? PALETTE.nightWaterShallow : PALETTE.dayWaterShallow;

    // 1. Nền đồng bằng Bắc Bộ
    ctx.fillStyle = grassOuter;
    ctx.fillRect(0, 0, sz, sz);

    var center = this.worldToCanvas(0, 0);

    // 2. Vẽ 3 vòng thành xoắn ốc + hào nước (từ ngoài vào trong để xếp lớp sạch)
    for (var i = 0; i < SPIRAL_RINGS.length; i++) {
      var ring = SPIRAL_RINGS[i];
      var rMoatOut = this.metersToPixels(ring.moatOuter);
      var rWall = this.metersToPixels(ring.radius);
      var rInner = this.metersToPixels(ring.radius - ring.wallWidthM);

      // Hào nước bao quanh vòng thành
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y,
        rMoatOut * ring.ellipticalX,
        rMoatOut * ring.ellipticalZ,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = waterDeep;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = waterShallow;
      ctx.stroke();

      // Chân lũy đất nện Cổ Loa
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y,
        rWall * ring.ellipticalX,
        rWall * ring.ellipticalZ,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = earthRammed;
      ctx.fill();

      // Mặt đất bên trong vòng thành
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y,
        rInner * ring.ellipticalX,
        rInner * ring.ellipticalZ,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = i === 2 ? earthShadow : grassInner;
      ctx.fill();

      // Đỉnh tường thành đất nện sắc nét
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y,
        ((rWall + rInner) * 0.5) * ring.ellipticalX,
        ((rWall + rInner) * 0.5) * ring.ellipticalZ,
        0,
        0,
        Math.PI * 2
      );
      ctx.lineWidth = Math.max(2.0, this.metersToPixels(ring.wallWidthM * 0.55));
      ctx.strokeStyle = wallCrest;
      ctx.stroke();
    }

    // 3. Đường xoắn ốc nối liền hào giữa Thành Ngoại -> Thành Trung -> Đầm Cả -> Thành Nội
    ctx.save();
    ctx.strokeStyle = waterShallow;
    ctx.lineWidth = Math.max(2.2, this.metersToPixels(5.0));
    ctx.lineCap = "round";
    ctx.beginPath();
    var c1 = this.worldToCanvas(18, 96);
    var c2 = this.worldToCanvas(34, 56);
    var c3 = this.worldToCanvas(68, -8);
    ctx.moveTo(c1.x, c1.y);
    ctx.quadraticCurveTo(this.worldToCanvas(36, 82).x, this.worldToCanvas(36, 82).y, c2.x, c2.y);
    ctx.quadraticCurveTo(this.worldToCanvas(60, 32).x, this.worldToCanvas(60, 32).y, c3.x, c3.y);
    ctx.stroke();
    ctx.restore();

    // 4. Sông Hoàng Giang phía Nam (+Z = 94m..120m) & Đầm Cả (34, 56)
    ctx.save();
    ctx.beginPath();
    var rv0 = this.worldToCanvas(-120, 114);
    var rv1 = this.worldToCanvas(-48, 115);
    var rv2 = this.worldToCanvas(18, 98);
    var rv3 = this.worldToCanvas(72, 102);
    var rv4 = this.worldToCanvas(120, 106);
    ctx.moveTo(rv0.x, rv0.y);
    ctx.bezierCurveTo(rv1.x, rv1.y, rv2.x - 10, rv2.y + 8, rv2.x, rv2.y);
    ctx.bezierCurveTo(rv2.x + 18, rv2.y - 4, rv3.x - 12, rv3.y + 4, rv4.x, rv4.y);
    ctx.lineTo(sz, sz);
    ctx.lineTo(0, sz);
    ctx.closePath();
    ctx.fillStyle = waterDeep;
    ctx.fill();

    // Bờ sóng sông Hoàng Giang
    ctx.beginPath();
    ctx.moveTo(rv0.x, rv0.y);
    ctx.bezierCurveTo(rv1.x, rv1.y, rv2.x - 10, rv2.y + 8, rv2.x, rv2.y);
    ctx.bezierCurveTo(rv2.x + 18, rv2.y - 4, rv3.x - 12, rv3.y + 4, rv4.x, rv4.y);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = waterShallow;
    ctx.stroke();

    // Hồ nội thủy Đầm Cả (34, 56)
    var dam = this.worldToCanvas(34, 56);
    ctx.beginPath();
    ctx.ellipse(dam.x, dam.y, this.metersToPixels(15), this.metersToPixels(11), -0.35, 0, Math.PI * 2);
    ctx.fillStyle = waterDeep;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = waterShallow;
    ctx.stroke();
    ctx.restore();

    // 5. Đánh dấu cầu gỗ/đá & các cửa thành trọng yếu (chokepoints)
    for (var rIdx = 0; rIdx < SPIRAL_RINGS.length; rIdx++) {
      var gates = SPIRAL_RINGS[rIdx].gates;
      for (var gIdx = 0; gIdx < gates.length; gIdx++) {
        var gate = gates[gIdx];
        var gp = this.worldToCanvas(gate.x, gate.z);
        ctx.fillStyle = gate.isWater ? PALETTE.allyBoat : PALETTE.bronzeGold;
        ctx.fillRect(gp.x - 2.5, gp.y - 2.5, 5, 5);
      }
    }

    // 6. Ký hiệu la bàn nhỏ gọn (B/N, Đ/E, T/W)
    ctx.save();
    ctx.font = "bold 9px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(240, 226, 200, 0.72)";
    ctx.fillText("B", sz * 0.5, 13);
    ctx.fillText("Đ", sz - 12, sz * 0.5);
    ctx.fillText("T", 12, sz * 0.5);
    ctx.fillStyle = "rgba(94, 219, 255, 0.78)";
    ctx.fillText("HOÀNG GIANG", sz * 0.5, sz - 10);
    ctx.restore();
  };

  /**
   * Tự thu thập snapshot dữ liệu từ các hệ thống game đã gắn (attachToGame)
   */
  TacticalMinimap.prototype._collectSnapshotFromGame = function () {
    var snap = {
      phase: this.isNight ? "night" : "day",
      waveNumber: this._stats.waveNumber,
      buildings: [],
      allies: [],
      enemies: [],
      hero: null,
      camera: null,
      upcomingWave: null,
    };

    var appState =
      globalScope.SVKQ && globalScope.SVKQ.App && typeof globalScope.SVKQ.App.getState === "function"
        ? globalScope.SVKQ.App.getState()
        : null;

    if (appState) {
      snap.phase = appState.phase || snap.phase;
      snap.waveNumber = appState.waveIndex || snap.waveNumber;
      if (snap.phase === "night") this.isNight = true;
      else if (snap.phase === "day") this.isNight = false;

      if (globalScope.SVKQ.Config && Array.isArray(globalScope.SVKQ.Config.WAVES)) {
        var idx = Math.max(0, Math.min(snap.waveNumber - 1, globalScope.SVKQ.Config.WAVES.length - 1));
        snap.upcomingWave = globalScope.SVKQ.Config.WAVES[idx];
      }
    }

    var planner = this._planner || (appState && appState.planner);
    if (planner) {
      var slotList = planner.slots || planner.buildings || [];
      if (Array.isArray(slotList)) {
        for (var i = 0; i < slotList.length; i++) {
          var s = slotList[i];
          if (s && (s.built || s.type || s.buildingType || s.level > 0)) {
            snap.buildings.push(s);
          }
        }
      } else if (slotList && typeof slotList === "object") {
        var keys = Object.keys(slotList);
        for (var k = 0; k < keys.length; k++) {
          var item = slotList[keys[k]];
          if (item && (item.built || item.type || item.buildingType || item.level > 0)) {
            snap.buildings.push(item);
          }
        }
      }
    }

    var battle = this._battle || (appState && appState.battle);
    if (battle) {
      if (battle.hero && battle.hero.alive !== false) {
        snap.hero = battle.hero;
      }
      var alliesSrc = battle.allies || battle.friendlyUnits || battle.defenders || [];
      if (Array.isArray(alliesSrc)) snap.allies = alliesSrc;
      var enemiesSrc = battle.enemies || battle.enemyUnits || [];
      if (Array.isArray(enemiesSrc)) snap.enemies = enemiesSrc;
    }

    if (this._world) {
      var camTarget =
        (this._world.controls && this._world.controls.target) ||
        this._world.cameraTarget ||
        (this._world.camera && this._world.camera.position);
      if (camTarget && Number.isFinite(camTarget.x) && Number.isFinite(camTarget.z)) {
        snap.camera = {
          x: camTarget.x,
          z: camTarget.z,
          halfW: 36,
          halfH: 26,
        };
      }
    }

    return snap;
  };

  /**
   * Vẽ đường tiến công của địch (marching-ants) & mũi tên hướng giặc sắp tới
   */
  TacticalMinimap.prototype._drawRoutesAndWarnings = function (ctx, sz) {
    var pulse = 0.5 + 0.5 * Math.sin(this._elapsed * 5.2);

    // 1. Lộ trình xoắn ốc đang kích hoạt
    if (this.showRoutes && this._activeRouteIds.length > 0) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -this._elapsed * 18;

      for (var i = 0; i < this._activeRouteIds.length; i++) {
        var rt = TACTICAL_ROUTES[this._activeRouteIds[i]];
        if (!rt || !rt.points || rt.points.length < 2) continue;

        ctx.beginPath();
        for (var p = 0; p < rt.points.length; p++) {
          var pt = this.worldToCanvas(rt.points[p][0], rt.points[p][1], this._tmpPx);
          if (p === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.lineWidth = 1.6;
        ctx.strokeStyle =
          rt.domain === "water"
            ? "rgba(94, 219, 255, 0.72)"
            : "rgba(255, 94, 87, 0.72)";
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Mũi tên cảnh báo hướng giặc sắp tới tại các điểm tập kết
    if (this._upcomingDirections.length === 0) return;

    var spawnKeys = Object.keys(SPAWN_POINTS);
    var center = this.worldToCanvas(0, 0);

    for (var s = 0; s < spawnKeys.length; s++) {
      var sp = SPAWN_POINTS[spawnKeys[s]];
      if (this._upcomingDirections.indexOf(sp.direction) === -1) continue;

      var pos = this.worldToCanvas(sp.x, sp.z);
      // Kéo nhẹ vào trong viền để mũi tên không bị cắt mép
      var sx = clamp(pos.x, 14, sz - 14);
      var sy = clamp(pos.y, 14, sz - 14);
      var angle = Math.atan2(center.y - sy, center.x - sx);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle);

      // Vòng hào quang nhấp nháy
      ctx.beginPath();
      ctx.arc(0, 0, 6.5 + pulse * 3.5, 0, Math.PI * 2);
      ctx.fillStyle =
        sp.domain === "water"
          ? "rgba(94, 219, 255, " + (0.18 + 0.25 * pulse).toFixed(2) + ")"
          : "rgba(255, 59, 48, " + (0.20 + 0.30 * pulse).toFixed(2) + ")";
      ctx.fill();

      // Đầu mũi tên chỉ về phía thành Cổ Loa
      ctx.beginPath();
      ctx.moveTo(7.5, 0);
      ctx.lineTo(-4.5, -5.2);
      ctx.lineTo(-2.0, 0);
      ctx.lineTo(-4.5, 5.2);
      ctx.closePath();
      ctx.fillStyle = sp.domain === "water" ? PALETTE.enemyRouteWater : PALETTE.warningPulse;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
      ctx.restore();
    }
  };

  /**
   * Vẽ các công trình kiến thiết Âu Lạc
   */
  TacticalMinimap.prototype._drawBuildings = function (ctx, buildings) {
    var count = 0;
    var hasPalace = false;

    for (var i = 0; i < buildings.length; i++) {
      var b = buildings[i];
      if (!b || b.alive === false || b.hp === 0) continue;
      if (!extractXZ(b, this._tmpPt)) continue;

      var p = this.worldToCanvas(this._tmpPt.x, this._tmpPt.z, this._tmpPx);
      var kind = classifyBuilding(b);
      var damaged = typeof b.hp === "number" && typeof b.maxHp === "number" && b.hp < b.maxHp;
      count++;

      if (kind === "palace") {
        hasPalace = true;
        this._drawPalaceIcon(ctx, p.x, p.y, damaged);
        continue;
      }

      if (kind === "tower") {
        // Vòng tầm bắn (nếu bật showRanges)
        if (this.showRanges && typeof b.range === "number" && b.range > 0) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, this.metersToPixels(b.range), 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(240, 226, 200, 0.25)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        // Hình thoi Chòi Nỏ Thần
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 4.2);
        ctx.lineTo(p.x + 4.2, p.y);
        ctx.lineTo(p.x, p.y + 4.2);
        ctx.lineTo(p.x - 4.2, p.y);
        ctx.closePath();
        ctx.fillStyle = damaged ? PALETTE.warningPulse : PALETTE.allyDefense;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = PALETTE.bronzeDark;
        ctx.stroke();
      } else if (kind === "gate" || kind === "wall") {
        ctx.fillStyle = damaged ? PALETTE.warningPulse : PALETTE.bronzeGold;
        ctx.fillRect(p.x - 3.5, p.y - 2.5, 7, 5);
        ctx.strokeStyle = "#2C2014";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(p.x - 3.5, p.y - 2.5, 7, 5);
      } else if (kind === "dock") {
        ctx.fillStyle = PALETTE.allyBoat;
        ctx.fillRect(p.x - 3.5, p.y - 3.5, 7, 7);
        ctx.strokeStyle = "#123240";
        ctx.lineWidth = 0.9;
        ctx.strokeRect(p.x - 3.5, p.y - 3.5, 7, 7);
      } else if (kind === "trap") {
        ctx.fillStyle = "#C89B54";
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      } else {
        // Công trình kinh tế / Nhà dân / Trại lính
        ctx.fillStyle =
          damaged
            ? PALETTE.warningPulse
            : kind === "barracks"
            ? PALETTE.lacquerRed
            : PALETTE.allyEconomy;
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
        ctx.strokeStyle = "#1E2819";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(p.x - 3, p.y - 3, 6, 6);
      }
    }

    // Luôn hiển thị biểu tượng Điện An Dương Vương tại tâm Thành Nội (0, 0)
    if (!hasPalace) {
      var cp = this.worldToCanvas(WORLD_SPEC.palaceAnchor.x, WORLD_SPEC.palaceAnchor.z, this._tmpPx);
      this._drawPalaceIcon(ctx, cp.x, cp.y, false);
    }

    this._stats.buildings = count;
  };

  TacticalMinimap.prototype._drawPalaceIcon = function (ctx, cx, cy, damaged) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5.8, -1.2);
    ctx.lineTo(4.0, 5.5);
    ctx.lineTo(-4.0, 5.5);
    ctx.lineTo(-5.8, -1.2);
    ctx.closePath();
    ctx.fillStyle = damaged ? PALETTE.warningPulse : PALETTE.lacquerRed;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = PALETTE.allyHero;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0.5, 2.0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.allyHero;
    ctx.fill();
    ctx.restore();
  };

  /**
   * Vẽ chấm quân xanh (Âu Lạc) & chấm quân đỏ (Quân Tần/Triệu) theo thời gian thực
   */
  TacticalMinimap.prototype._drawUnits = function (ctx, allies, enemies, hero) {
    var allyCount = 0;
    var enemyCount = 0;

    // 1. Quân đồng minh Âu Lạc (chấm xanh)
    for (var i = 0; i < allies.length; i++) {
      var a = allies[i];
      if (!a || a.alive === false || a.hp <= 0) continue;
      if (!extractXZ(a, this._tmpPt)) continue;

      var ap = this.worldToCanvas(this._tmpPt.x, this._tmpPt.z, this._tmpPx);
      var aKind = classifyUnit(a, false);
      allyCount++;

      if (aKind === "hero") {
        this._drawHeroStar(ctx, ap.x, ap.y);
      } else if (aKind === "boat") {
        ctx.beginPath();
        ctx.moveTo(ap.x, ap.y - 3.8);
        ctx.lineTo(ap.x + 3.4, ap.y + 3.0);
        ctx.lineTo(ap.x - 3.4, ap.y + 3.0);
        ctx.closePath();
        ctx.fillStyle = PALETTE.allyBoat;
        ctx.fill();
      } else if (aKind === "elephant") {
        ctx.beginPath();
        ctx.arc(ap.x, ap.y, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.allyUnit;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = PALETTE.allyHero;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(ap.x, ap.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.allyUnit;
        ctx.fill();
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = PALETTE.allyUnitStroke;
        ctx.stroke();
      }
    }

    // Tướng chính (nếu tách riêng ngoài mảng allies)
    if (hero && hero.alive !== false && extractXZ(hero, this._tmpPt)) {
      var hp = this.worldToCanvas(this._tmpPt.x, this._tmpPt.z, this._tmpPx);
      this._drawHeroStar(ctx, hp.x, hp.y);
      allyCount++;
    }

    // 2. Quân địch Tần / Triệu Đà (chấm đỏ)
    for (var j = 0; j < enemies.length; j++) {
      var e = enemies[j];
      if (!e || e.alive === false || e.hp <= 0) continue;
      if (!extractXZ(e, this._tmpPt)) continue;

      var ep = this.worldToCanvas(this._tmpPt.x, this._tmpPt.z, this._tmpPx);
      var eKind = classifyUnit(e, true);
      enemyCount++;

      if (eKind === "boss") {
        var bossPulse = 0.5 + 0.5 * Math.sin(this._elapsed * 7.0);
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 6.0 + bossPulse * 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 42, 109, 0.75)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.enemyBoss;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "#FFFFFF";
        ctx.stroke();
      } else if (eKind === "siege") {
        ctx.fillStyle = PALETTE.enemySiege;
        ctx.fillRect(ep.x - 3.2, ep.y - 3.2, 6.4, 6.4);
        ctx.lineWidth = 1;
        ctx.strokeStyle = PALETTE.enemyUnitStroke;
        ctx.strokeRect(ep.x - 3.2, ep.y - 3.2, 6.4, 6.4);
      } else if (eKind === "boat") {
        ctx.beginPath();
        ctx.moveTo(ep.x, ep.y - 3.6);
        ctx.lineTo(ep.x + 3.2, ep.y + 3.0);
        ctx.lineTo(ep.x - 3.2, ep.y + 3.0);
        ctx.closePath();
        ctx.fillStyle = PALETTE.enemyUnit;
        ctx.fill();
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = "#FFFFFF";
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.enemyUnit;
        ctx.fill();
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = PALETTE.enemyUnitStroke;
        ctx.stroke();
      }
    }

    this._stats.allies = allyCount;
    this._stats.enemies = enemyCount;
  };

  TacticalMinimap.prototype._drawHeroStar = function (ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (var s = 0; s < 5; s++) {
      var aOut = (s * 72 - 90) * (Math.PI / 180);
      var aIn = ((s * 72 + 36) - 90) * (Math.PI / 180);
      var rx = Math.cos(aOut) * 5.2;
      var ry = Math.sin(aOut) * 5.2;
      if (s === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
      ctx.lineTo(Math.cos(aIn) * 2.4, Math.sin(aIn) * 2.4);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.allyHero;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = PALETTE.allyHeroStroke;
    ctx.stroke();
    ctx.restore();
  };

  /**
   * Vẽ vòng sóng cảnh báo ping & khung tầm nhìn Camera
   */
  TacticalMinimap.prototype._drawPingsAndCamera = function (ctx, dt, cameraInfo) {
    // 1. Pings cảnh báo
    for (var i = this._pings.length - 1; i >= 0; i--) {
      var ping = this._pings[i];
      ping.age += dt;
      if (ping.age >= ping.maxAge) {
        this._pings.splice(i, 1);
        continue;
      }
      var t = ping.age / ping.maxAge;
      var p = this.worldToCanvas(ping.x, ping.z, this._tmpPx);
      ctx.save();
      ctx.globalAlpha = 1.0 - t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + t * 18, 0, Math.PI * 2);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = ping.color;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Khung tầm nhìn Camera 3D
    var cam = cameraInfo || this._cameraViewport;
    if (cam && Number.isFinite(cam.x) && Number.isFinite(cam.z)) {
      var cp = this.worldToCanvas(cam.x, cam.z);
      var hw = this.metersToPixels(cam.halfW || 34);
      var hh = this.metersToPixels(cam.halfH || 24);
      ctx.save();
      ctx.strokeStyle = PALETTE.cameraBox;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(cp.x - hw, cp.y - hh, hw * 2, hh * 2);
      ctx.restore();
    }
  };

  TacticalMinimap.prototype._syncFooterDom = function () {
    if (!this.footerEl || typeof this.footerEl.querySelector !== "function") return;
    var elAllies = this.footerEl.querySelector('[data-mm="allies"]');
    var elEnemies = this.footerEl.querySelector('[data-mm="enemies"]');
    var elBld = this.footerEl.querySelector('[data-mm="buildings"]');
    var elPhase = this.footerEl.querySelector('[data-mm="phase"]');

    if (elAllies) elAllies.textContent = String(this._stats.allies);
    if (elEnemies) elEnemies.textContent = String(this._stats.enemies);
    if (elBld) elBld.textContent = String(this._stats.buildings);
    if (elPhase) {
      var pLabel = this.isNight ? "ĐÊM" : "NGÀY";
      elPhase.textContent = pLabel + " • ĐỢT " + this._stats.waveNumber;
    }
  };

  /**
   * Vòng cập nhật & vẽ lại mỗi khung hình (60 FPS)
   */
  TacticalMinimap.prototype.update = function (dt, explicitSnapshot) {
    var safeDt = Number.isFinite(dt) && dt >= 0 ? Math.min(dt, 0.1) : 1 / 60;
    this._elapsed += safeDt;

    if (this.isCollapsed || !this.ctx || !this.canvas) return this._stats;

    var snap = explicitSnapshot || this._collectSnapshotFromGame();
    if (snap.phase) {
      this._stats.phase = snap.phase;
      if (snap.phase === "night") this.isNight = true;
      else if (snap.phase === "day") this.isNight = false;
    }
    if (typeof snap.waveNumber === "number") {
      this._stats.waveNumber = snap.waveNumber;
    }
    if (snap.upcomingWave) {
      this.setUpcomingWave(snap.upcomingWave);
    } else if (Array.isArray(snap.upcomingDirections)) {
      this.setUpcomingWave({ active_directions: snap.upcomingDirections });
    }

    var sz = this._activeCanvasSize();
    var ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);

    // 1. Nền tĩnh 3 vòng thành Cổ Loa
    var bgLayer = this._getStaticTerrainLayer(this.isNight);
    if (bgLayer) {
      ctx.drawImage(bgLayer, 0, 0, sz, sz);
    } else {
      this._renderStaticTerrain(ctx, sz, this.isNight);
    }

    // 2. Đường tiến công & mũi tên cảnh báo hướng giặc sắp tới
    this._drawRoutesAndWarnings(ctx, sz);

    // 3. Vị trí công trình Âu Lạc
    this._drawBuildings(ctx, Array.isArray(snap.buildings) ? snap.buildings : []);

    // 4. Chấm quân xanh / đỏ thời gian thực
    this._drawUnits(
      ctx,
      Array.isArray(snap.allies) ? snap.allies : [],
      Array.isArray(snap.enemies) ? snap.enemies : [],
      snap.hero || null
    );

    // 5. Vòng sóng ping & khung tầm nhìn camera
    this._drawPingsAndCamera(ctx, safeDt, snap.camera || null);

    ctx.restore();
    this._syncFooterDom();
    return this._stats;
  };

  TacticalMinimap.prototype.getStats = function () {
    return {
      version: VERSION,
      allies: this._stats.allies,
      enemies: this._stats.enemies,
      buildings: this._stats.buildings,
      waveNumber: this._stats.waveNumber,
      phase: this.isNight ? "night" : "day",
      upcomingDirections: this._upcomingDirections.slice(),
      activeRoutes: this._activeRouteIds.slice(),
      activePings: this._pings.length,
    };
  };

  TacticalMinimap.prototype.dispose = function () {
    if (this.canvas && typeof this.canvas.removeEventListener === "function") {
      this.canvas.removeEventListener("pointerdown", this._onPointerDown);
      this.canvas.removeEventListener("pointermove", this._onPointerMove);
      this.canvas.removeEventListener("pointerup", this._onPointerUp);
      this.canvas.removeEventListener("pointerleave", this._onPointerLeave);
      this.canvas.removeEventListener("contextmenu", this._onContextMenu);
    }
    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }
    this.rootEl = null;
    this.canvas = null;
    this.ctx = null;
    this._bgCacheDay = null;
    this._bgCacheNight = null;
    this._pings.length = 0;
  };

  /**
   * Singleton API chuẩn hóa giống SVKQ_VFX_EXT (VO27) để dễ tích hợp vào main.js
   */
  var singletonInstance = null;

  var SVKQ_MINIMAP = {
    VERSION: VERSION,
    PALETTE: PALETTE,
    WORLD_SPEC: WORLD_SPEC,
    SPIRAL_RINGS: SPIRAL_RINGS,
    SPAWN_POINTS: SPAWN_POINTS,
    TACTICAL_ROUTES: TACTICAL_ROUTES,
    TacticalMinimap: TacticalMinimap,
    describeColoaZone: describeColoaZone,

    init: function (options, containerEl) {
      if (singletonInstance) {
        singletonInstance.dispose();
      }
      singletonInstance = new TacticalMinimap(options);
      if (containerEl !== false) {
        singletonInstance.mount(containerEl || null);
      }
      return singletonInstance;
    },

    getInstance: function () {
      return singletonInstance;
    },

    attachToGame: function (world, battleEngine, cityPlanner, options) {
      if (!singletonInstance) {
        singletonInstance = new TacticalMinimap(options);
        if (typeof document !== "undefined") {
          singletonInstance.mount(null);
        }
      }
      return singletonInstance.attachToGame(world, battleEngine, cityPlanner);
    },

    setUpcomingWave: function (waveDef) {
      if (singletonInstance) singletonInstance.setUpcomingWave(waveDef);
    },

    setTimePhase: function (isNight) {
      if (singletonInstance) singletonInstance.setTimePhase(isNight);
    },

    addPing: function (x, z, color, maxAge) {
      if (singletonInstance) singletonInstance.addPing(x, z, color, maxAge);
    },

    update: function (dt, snapshot) {
      return singletonInstance ? singletonInstance.update(dt, snapshot) : null;
    },

    getStats: function () {
      return singletonInstance ? singletonInstance.getStats() : null;
    },

    dispose: function () {
      if (singletonInstance) {
        singletonInstance.dispose();
        singletonInstance = null;
      }
    },
  };

  globalScope.SVKQ_MINIMAP = SVKQ_MINIMAP;
  globalScope.SVKQ = globalScope.SVKQ || {};
  globalScope.SVKQ.Minimap = SVKQ_MINIMAP;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = SVKQ_MINIMAP;
  }
})(typeof window !== "undefined" ? window : globalThis);
