(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var INITIAL_RESOURCES = {
    rice: 120,
    bronze: 70,
    wood: 90,
    popMax: 16
  };

  var BUILDINGS = {
    palace: {
      id: "palace",
      name: "Điện An Dương Vương",
      category: "core",
      desc: "Trung tâm Thành Nội Cổ Loa. Mất Điện là thất bại. Nâng cấp tăng máu và tự vệ bắn Nỏ.",
      lore: "Kinh đô của nhà nước Âu Lạc (thế kỷ III TCN), trung tâm quyền lực và chỉ huy phòng thủ ba vòng thành xoắn ốc.",
      levels: [
        { level: 1, cost: { rice: 0, bronze: 0, wood: 0 }, maxHp: 1000, incomeRice: 15, incomeBronze: 8, incomeWood: 10, range: 18, damage: 14, fireRate: 1.4, popBonus: 16 },
        { level: 2, cost: { rice: 70, bronze: 45, wood: 60 }, maxHp: 1600, incomeRice: 25, incomeBronze: 15, incomeWood: 16, range: 22, damage: 22, fireRate: 1.1, popBonus: 22 },
        { level: 3, cost: { rice: 120, bronze: 90, wood: 100 }, maxHp: 2400, incomeRice: 40, incomeBronze: 25, incomeWood: 24, range: 26, damage: 34, fireRate: 0.85, popBonus: 30 }
      ]
    },
    house: {
      id: "house",
      name: "Nhà Sàn Âu Lạc",
      category: "economy",
      desc: "Tăng giới hạn Dân số và đóng góp thêm Lúa, Gỗ sau mỗi đợt giữ thành.",
      lore: "Nhà sàn mái cong hình thuyền, cầu thang gỗ và đầu hồi chạm chim Lạc – biểu tượng cư trú vùng đồng bằng Bắc Bộ thời Đông Sơn.",
      levels: [
        { level: 1, cost: { rice: 25, bronze: 0, wood: 30 }, maxHp: 260, incomeRice: 18, incomeBronze: 0, incomeWood: 10, popBonus: 6 },
        { level: 2, cost: { rice: 45, bronze: 15, wood: 45 }, maxHp: 380, incomeRice: 30, incomeBronze: 5, incomeWood: 18, popBonus: 10 },
        { level: 3, cost: { rice: 75, bronze: 30, wood: 70 }, maxHp: 540, incomeRice: 45, incomeBronze: 10, incomeWood: 26, popBonus: 14 }
      ]
    },
    farm: {
      id: "farm",
      name: "Ruộng Lúa & Kho Thóc",
      category: "economy",
      desc: "Nguồn Lúa chủ lực để nuôi dân, chiêu binh và nâng cấp kinh thành.",
      lore: "Nông nghiệp lúa nước dùng lưỡi cày đồng Đông Sơn kết hợp hệ thống dẫn nước từ sông Hoàng Giang vào các hào thành.",
      levels: [
        { level: 1, cost: { rice: 20, bronze: 10, wood: 25 }, maxHp: 220, incomeRice: 42, incomeBronze: 0, incomeWood: 4 },
        { level: 2, cost: { rice: 40, bronze: 20, wood: 40 }, maxHp: 340, incomeRice: 70, incomeBronze: 0, incomeWood: 8 },
        { level: 3, cost: { rice: 70, bronze: 35, wood: 65 }, maxHp: 480, incomeRice: 105, incomeBronze: 5, incomeWood: 12 }
      ]
    },
    foundry: {
      id: "foundry",
      name: "Lò Đúc Đồng Đông Sơn",
      category: "economy",
      desc: "Cung cấp Đồng thau ổn định mỗi ngày để dựng Tháp Nỏ và rèn binh khí.",
      lore: "Kỹ thuật luyện kim đỉnh cao thời kỳ Văn Lang – Âu Lạc, chế tác trống đồng Ngọc Lũ, lưỡi cày, giáo và hàng vạn mũi tên đồng ba cạnh.",
      levels: [
        { level: 1, cost: { rice: 30, bronze: 15, wood: 35 }, maxHp: 300, incomeRice: 0, incomeBronze: 28, incomeWood: 0 },
        { level: 2, cost: { rice: 55, bronze: 30, wood: 55 }, maxHp: 440, incomeRice: 0, incomeBronze: 48, incomeWood: 0 },
        { level: 3, cost: { rice: 85, bronze: 55, wood: 80 }, maxHp: 620, incomeRice: 0, incomeBronze: 75, incomeWood: 0 }
      ]
    },
    barracks: {
      id: "barracks",
      name: "Doanh Trại Cao Lỗ",
      category: "defense",
      desc: "Xuất quân Giáo Đồng & Xạ Thủ Nỏ bảo vệ vòng thành. Quân tự hồi sinh sau mỗi đợt.",
      lore: "Nơi tướng Cao Lỗ trực tiếp huấn luyện binh sĩ Âu Lạc sử dụng Nỏ Liên Châu và đội hình phối hợp giữ cửa thành.",
      levels: [
        { level: 1, cost: { rice: 35, bronze: 25, wood: 35 }, maxHp: 420, spawnType: "spearman", spawnCount: 3, popUse: 3 },
        { level: 2, cost: { rice: 60, bronze: 45, wood: 55 }, maxHp: 620, spawnType: "crossbowman", spawnCount: 4, popUse: 4 },
        { level: 3, cost: { rice: 95, bronze: 75, wood: 85 }, maxHp: 880, spawnType: "axeman", spawnCount: 5, popUse: 5 }
      ]
    },
    tower: {
      id: "tower",
      name: "Tháp Nỏ Liên Châu",
      category: "defense",
      desc: "Tháp phòng thủ bắn mũi tên đồng 3 cạnh tự động. Cấp 3 bắn chùm Nỏ Thần 3 tia!",
      lore: "Phát minh quân sự trứ danh của Cao Lỗ, sử dụng lẫy đồng và nhiều mũi tên đặt song song cho phép bắn liên hoàn xuyên giáp từ trên cao.",
      levels: [
        { level: 1, cost: { rice: 25, bronze: 25, wood: 30 }, maxHp: 380, range: 26, damage: 20, fireRate: 1.15, multiShot: 1 },
        { level: 2, cost: { rice: 45, bronze: 45, wood: 45 }, maxHp: 560, range: 31, damage: 30, fireRate: 0.9, multiShot: 2 },
        { level: 3, cost: { rice: 75, bronze: 75, wood: 70 }, maxHp: 820, range: 36, damage: 38, fireRate: 0.72, multiShot: 3 }
      ]
    },
    gate: {
      id: "gate",
      name: "Cổng Thành & Lũy Đất",
      category: "gate_trap",
      desc: "Chặn cứng lối tiến của giặc tại cửa ải qua cầu, hút sát thương cho tháp phía sau.",
      lore: "Ba vòng thành đất nện cao 4–10m của Cổ Loa được đắp nương theo gò tự nhiên, phía ngoài có hào sâu ngăn xe công thành.",
      levels: [
        { level: 1, cost: { rice: 15, bronze: 10, wood: 35 }, maxHp: 750, armor: 4 },
        { level: 2, cost: { rice: 30, bronze: 25, wood: 55 }, maxHp: 1200, armor: 8 },
        { level: 3, cost: { rice: 50, bronze: 45, wood: 85 }, maxHp: 1850, armor: 14 }
      ]
    },
    trap: {
      id: "trap",
      name: "Bẫy Chông Tre & Cọc Ngầm",
      category: "gate_trap",
      desc: "Làm chậm 45% tốc độ quân địch đi ngang và gây sát thương đồng đều lên cả đoàn.",
      lore: "Chiến thuật địa hình truyền thống của người Việt cổ: dùng chông tre vát nhọn tẩm nhựa và cọc gỗ đóng ngầm dưới lòng bến sông.",
      levels: [
        { level: 1, cost: { rice: 10, bronze: 10, wood: 25 }, maxHp: 320, slowFactor: 0.55, dps: 12, radius: 7.5 },
        { level: 2, cost: { rice: 20, bronze: 25, wood: 40 }, maxHp: 460, slowFactor: 0.45, dps: 20, radius: 8.5 },
        { level: 3, cost: { rice: 35, bronze: 45, wood: 60 }, maxHp: 640, slowFactor: 0.35, dps: 30, radius: 9.5 }
      ]
    }
  };

  var UNITS_AULAC = {
    spearman: { id: "spearman", name: "Giáo Đồng Âu Lạc", maxHp: 145, damage: 17, range: 3.0, speed: 9.5, fireRate: 1.0, isRanged: false },
    crossbowman: { id: "crossbowman", name: "Xạ Thủ Nỏ Liên Châu", maxHp: 105, damage: 22, range: 19.0, speed: 8.5, fireRate: 1.15, isRanged: true },
    axeman: { id: "axeman", name: "Chiến Binh Rìu Đông Sơn", maxHp: 215, damage: 28, range: 3.2, speed: 9.0, fireRate: 1.05, isRanged: false }
  };

  var ENEMIES = {
    infantry: { id: "infantry", name: "Bộ Binh Giáo Địch", maxHp: 95, damage: 11, range: 2.8, speed: 8.2, fireRate: 1.15, isRanged: false, color: "#2c303a" },
    shield: { id: "shield", name: "Lính Khiên Nặng", maxHp: 220, damage: 14, range: 2.8, speed: 6.2, fireRate: 1.3, isRanged: false, color: "#434957" },
    archer: { id: "archer", name: "Cung Thủ Địch", maxHp: 75, damage: 13, range: 17.5, speed: 7.8, fireRate: 1.35, isRanged: true, color: "#5c2a35" },
    ram: { id: "ram", name: "Xe Công Thành", maxHp: 460, damage: 44, range: 3.6, speed: 4.5, fireRate: 1.8, isRanged: false, siegeBonus: 2.0, color: "#5d3e28" },
    boss: { id: "boss", name: "Chủ Tướng Triệu Đà", maxHp: 980, damage: 42, range: 3.8, speed: 6.5, fireRate: 1.1, isRanged: false, scale: 1.45, color: "#8c1e2a" }
  };

  // 18 ô quy hoạch gắn chặt địa hình 3 vòng thành Cổ Loa (tâm 0,0)
  // Vòng Nội R=22, Vòng Trung R=46, Vòng Ngoại R=72, Bến Sông Z=+88
  var BUILD_SLOTS = [
    { id: "S00", x: 0, z: 0, slotType: "core", defaultBuilding: "palace", label: "Khu Trung Tâm Thành Nội" },
    // Thành Nội (Kinh tế & Sản xuất an toàn)
    { id: "S01", x: -13, z: -9, slotType: "economy", allowed: ["house", "farm", "foundry"], label: "Đất Thành Nội Tây Bắc" },
    { id: "S02", x: 13, z: -9, slotType: "economy", allowed: ["house", "farm", "foundry"], label: "Đất Thành Nội Đông Bắc" },
    { id: "S03", x: -14, z: 10, slotType: "economy", allowed: ["house", "farm", "foundry", "barracks"], label: "Đất Thành Nội Tây Nam" },
    { id: "S04", x: 14, z: 10, slotType: "defense", allowed: ["barracks", "tower", "house"], label: "Đất Thành Nội Đông Nam" },
    // Thành Trung (Giáp cầu & vùng đệm sản xuất/doanh trại)
    { id: "S05", x: -33, z: -18, slotType: "economy", allowed: ["farm", "foundry", "house", "barracks"], label: "Bãi Bồi Thành Trung Tây" },
    { id: "S06", x: 33, z: -18, slotType: "economy", allowed: ["farm", "foundry", "house", "barracks"], label: "Bãi Bồi Thành Trung Đông" },
    { id: "S07", x: -24, z: 28, slotType: "defense", allowed: ["barracks", "tower", "foundry"], label: "Trận Địa Thành Trung Tây Nam" },
    { id: "S08", x: 24, z: 28, slotType: "defense", allowed: ["barracks", "tower", "farm"], label: "Trận Địa Thành Trung Đông Nam" },
    // Cửa Thành & Nút Thắt Tuyến Đầu (Thành Ngoại)
    { id: "S09", x: 0, z: -46, slotType: "gate_trap", allowed: ["gate", "tower", "trap"], label: "Cửa Bắc Thành Trung" },
    { id: "S10", x: -12, z: -63, slotType: "defense", allowed: ["tower", "barracks"], label: "Đài Nỏ Bắc Trái" },
    { id: "S11", x: 12, z: -63, slotType: "defense", allowed: ["tower", "barracks"], label: "Đài Nỏ Bắc Phải" },
    { id: "S12", x: 0, z: -72, slotType: "gate_trap", allowed: ["gate", "trap", "tower"], label: "Cửa Ải Bắc Thành Ngoại" },
    { id: "S13", x: 46, z: 0, slotType: "gate_trap", allowed: ["gate", "tower", "trap"], label: "Cửa Đông Thành Trung" },
    { id: "S14", x: 64, z: -12, slotType: "defense", allowed: ["tower", "barracks"], label: "Đài Nỏ Cửa Đông" },
    { id: "S15", x: -46, z: 0, slotType: "gate_trap", allowed: ["gate", "tower", "trap"], label: "Cửa Tây Thành Trung" },
    { id: "S16", x: -64, z: 12, slotType: "defense", allowed: ["tower", "barracks"], label: "Đài Nỏ Cửa Tây" },
    { id: "S17", x: 0, z: 72, slotType: "gate_trap", allowed: ["gate", "trap", "tower"], label: "Cửa Bến Sông Hoàng Giang" }
  ];

  // Đường hành quân thực tế đi qua cầu thành xoắn ốc vào trung tâm
  var LANE_PATHS = {
    north: [
      { x: 0, z: -108 },
      { x: 0, z: -72 },
      { x: 0, z: -46 },
      { x: 0, z: -22 },
      { x: 0, z: 0 }
    ],
    east: [
      { x: 108, z: 0 },
      { x: 72, z: 0 },
      { x: 46, z: 0 },
      { x: 22, z: 0 },
      { x: 0, z: 0 }
    ],
    west: [
      { x: -108, z: 0 },
      { x: -72, z: 0 },
      { x: -46, z: 0 },
      { x: -22, z: 0 },
      { x: 0, z: 0 }
    ],
    south_river: [
      { x: 0, z: 106 },
      { x: 0, z: 72 },
      { x: 0, z: 46 },
      { x: 0, z: 22 },
      { x: 0, z: 0 }
    ]
  };

  var WAVES = [
    {
      wave: 1,
      name: "Đợt 1: Tiền Trạm Bắc Cương",
      summary: "Hướng Bắc: 10 Bộ binh giáo",
      reward: { rice: 45, bronze: 30, wood: 35 },
      spawns: [
        { lane: "north", groups: [{ type: "infantry", count: 10, interval: 1.1 }] }
      ]
    },
    {
      wave: 2,
      name: "Đợt 2: Gọng Kìm Bắc – Đông",
      summary: "Bắc & Đông: 14 Giáo binh, 6 Cung thủ",
      reward: { rice: 65, bronze: 45, wood: 45 },
      spawns: [
        { lane: "north", groups: [{ type: "infantry", count: 8, interval: 0.9 }, { type: "archer", count: 3, interval: 1.2 }] },
        { lane: "east", groups: [{ type: "infantry", count: 6, interval: 1.0 }, { type: "archer", count: 3, interval: 1.2 }] }
      ]
    },
    {
      wave: 3,
      name: "Đợt 3: Đổ Bộ Sông Hoàng Giang",
      summary: "Sông Nam & Cửa Tây: 10 Giáo, 6 Khiên nặng, 4 Cung",
      reward: { rice: 85, bronze: 65, wood: 60 },
      spawns: [
        { lane: "south_river", groups: [{ type: "shield", count: 4, interval: 1.3 }, { type: "infantry", count: 6, interval: 0.9 }] },
        { lane: "west", groups: [{ type: "shield", count: 2, interval: 1.4 }, { type: "infantry", count: 4, interval: 1.0 }, { type: "archer", count: 4, interval: 1.1 }] }
      ]
    },
    {
      wave: 4,
      name: "Đợt 4: Đại Quân Công Thành",
      summary: "Bắc, Đông & Sông Nam: 16 Giáo, 8 Khiên, 6 Cung, 2 Xe công thành",
      reward: { rice: 110, bronze: 85, wood: 80 },
      spawns: [
        { lane: "north", groups: [{ type: "ram", count: 1, interval: 2.5 }, { type: "shield", count: 4, interval: 1.1 }, { type: "infantry", count: 6, interval: 0.8 }] },
        { lane: "east", groups: [{ type: "shield", count: 2, interval: 1.2 }, { type: "infantry", count: 5, interval: 0.9 }, { type: "archer", count: 4, interval: 1.0 }] },
        { lane: "south_river", groups: [{ type: "ram", count: 1, interval: 2.5 }, { type: "shield", count: 2, interval: 1.2 }, { type: "infantry", count: 5, interval: 0.9 }, { type: "archer", count: 2, interval: 1.1 }] }
      ]
    },
    {
      wave: 5,
      name: "Đợt 5: Quyết Chiến Cổ Loa",
      summary: "4 Hướng + Chủ tướng Triệu Đà, 3 Xe công thành & 38 quân",
      reward: { rice: 200, bronze: 150, wood: 150 },
      spawns: [
        { lane: "north", groups: [{ type: "boss", count: 1, interval: 2.0 }, { type: "ram", count: 1, interval: 2.0 }, { type: "shield", count: 4, interval: 1.0 }, { type: "infantry", count: 8, interval: 0.7 }] },
        { lane: "east", groups: [{ type: "ram", count: 1, interval: 2.0 }, { type: "shield", count: 2, interval: 1.1 }, { type: "infantry", count: 5, interval: 0.8 }, { type: "archer", count: 4, interval: 1.0 }] },
        { lane: "west", groups: [{ type: "shield", count: 2, interval: 1.1 }, { type: "infantry", count: 4, interval: 0.8 }, { type: "archer", count: 4, interval: 1.0 }] },
        { lane: "south_river", groups: [{ type: "ram", count: 1, interval: 2.0 }, { type: "shield", count: 2, interval: 1.1 }, { type: "infantry", count: 5, interval: 0.8 }] }
      ]
    }
  ];

  window.SVKQ.Config = {
    INITIAL_RESOURCES: INITIAL_RESOURCES,
    BUILDINGS: BUILDINGS,
    UNITS_AULAC: UNITS_AULAC,
    ENEMIES: ENEMIES,
    BUILD_SLOTS: BUILD_SLOTS,
    LANE_PATHS: LANE_PATHS,
    WAVES: WAVES
  };
})();
