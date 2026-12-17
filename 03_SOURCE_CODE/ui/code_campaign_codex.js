/**
 * =============================================================================
 * SỬ VIỆT KIẾN QUỐC — CHƯƠNG I: ÂU LẠC (THÀNH CỔ LOA & NỎ THẦN)
 * Module VO29: Bách Khoa Sử Việt Song Ngữ Việt / Anh (Campaign Codex & Lore UI)
 * Global API : window.SVKQ_CODEX (đồng thời gắn vào window.SVKQ.Codex)
 * =============================================================================
 * Chức năng chính:
 *  - Kho dữ liệu Bách Khoa Kiến Trúc, Lịch Sử & Chiến Thuật Cổ Loa song ngữ
 *    100% (VI / EN) đồng bộ trực tiếp với PG01 (aulac_lore_balance.json),
 *    PG02 (buildings_catalog.json), PG03 (waves_campaign_aulac.json),
 *    VO23 (ui_icons_buildings_svg.json) và VO24 (ui_icons_units_skills_svg.json).
 *  - Tìm kiếm toàn văn hỗ trợ bỏ dấu tiếng Việt (Vietnamese diacritic folding)
 *    lẫn từ khóa tiếng Anh cho người chơi Steam quốc tế.
 *  - Tra cứu nhanh Ma trận Khắc chế (Counter Matrix) & Mẹo thủ thành từng Đợt.
 *  - Giao diện Overlay Bách Khoa phong cách Sơn son – Đồng Đông Sơn (zero-dep),
 *    chuyển đổi tức thì VI <-> EN, phím tắt H (mở/đóng) và Esc (đóng).
 * =============================================================================
 */
(function (globalScope) {
  "use strict";

  var SCHEMA_VERSION = "2.0.0";
  var MODULE_ID = "VO29_CAMPAIGN_CODEX";

  // ---------------------------------------------------------------------------
  // 1. BẢNG MÀU CHUẨN ĐÔNG SƠN — ÂU LẠC (ASSET_STYLE_CONTRACT.json v2.0.0)
  // ---------------------------------------------------------------------------
  var PALETTE = Object.freeze({
    lacquerRed: "#B33228",
    lacquerGold: "#D9A738",
    parchment: "#F0E2C8",
    bronzeBright: "#C79A3B",
    bronzeDark: "#8C6824",
    bronzePatina: "#4A7C6F",
    rammedEarth: "#B99164",
    woodDark: "#54361E",
    waterMoat: "#3B7A8C",
    qinIron: "#2C303A",
    qinCrimson: "#5C2A35",
    qinSteel: "#8E95A3",
    bgDeep: "#181512",
    bgPanel: "#221D19",
    bgCard: "#2B241E",
  });

  // ---------------------------------------------------------------------------
  // 2. CHUỖI GIAO DIỆN SONG NGỮ (UI STRINGS)
  // ---------------------------------------------------------------------------
  var UI_STRINGS = Object.freeze({
    codexTitle: {
      vi: "Bách Khoa Sử Việt — Thành Cổ Loa & Âu Lạc",
      en: "Viet Chronicle Codex — Co Loa Citadel & Au Lac",
    },
    codexSubtitle: {
      vi: "Kiến trúc Đông Sơn, sử liệu kháng chiến & cẩm nang chiến thuật (257–179 TCN)",
      en: "Dong Son architecture, historical archives & tactical field manual (257–179 BCE)",
    },
    searchPlaceholder: {
      vi: "Tìm công trình, binh chủng, sử liệu, đợt tấn công…",
      en: "Search buildings, units, history, waves…",
    },
    langToggleLabel: {
      vi: "EN",
      en: "VI",
    },
    closeLabel: {
      vi: "Đóng [Esc]",
      en: "Close [Esc]",
    },
    allCategories: {
      vi: "Tất cả mục",
      en: "All Entries",
    },
    historicalNote: {
      vi: "Tư liệu lịch sử & khảo cổ",
      en: "Historical & Archaeological Notes",
    },
    architectureNote: {
      vi: "Đặc trưng kiến trúc & chế tác",
      en: "Architecture & Craftsmanship",
    },
    tacticalAdvice: {
      vi: "Mẹo chiến thuật thực chiến",
      en: "Tactical Field Advice",
    },
    statsHeading: {
      vi: "Thông số & Chỉ số 3 cấp (L1 → L3)",
      en: "Specifications & 3-Tier Stats (L1 → L3)",
    },
    counterHeading: {
      vi: "Khắc chế & Phối hợp binh chủng",
      en: "Counters & Unit Synergies",
    },
    noResults: {
      vi: "Không tìm thấy mục nào khớp với từ khóa của bạn.",
      en: "No codex entries matched your search query.",
    },
    entriesCount: {
      vi: "mục dữ liệu",
      en: "entries",
    },
    unlockedLabel: {
      vi: "Đã mở khóa",
      en: "Unlocked",
    },
    lockedHint: {
      vi: "Chưa mở khóa — Hoàn thành thêm đợt phòng thủ để khám phá.",
      en: "Locked — Progress through campaign waves to unlock.",
    },
  });

  // ---------------------------------------------------------------------------
  // 3. DANH MỤC BÁCH KHOA (6 CATEGORIES)
  // ---------------------------------------------------------------------------
  var CATEGORIES = [
    {
      id: "history_citadel",
      order: 1,
      iconId: "bld_palace",
      label: {
        vi: "Sử Liệu & Thành Cổ Loa",
        en: "History & Co Loa Citadel",
      },
      summary: {
        vi: "Niên biểu Âu Lạc, cấu trúc 3 vòng thành xoắn ốc, hào Đầm Cả và nhân vật lịch sử.",
        en: "Au Lac chronology, triple spiral ramparts, Dam Ca lagoon & key historical figures.",
      },
    },
    {
      id: "buildings",
      order: 2,
      iconId: "bld_crossbow_tower",
      label: {
        vi: "10 Công Trình Âu Lạc",
        en: "10 Au Lac Buildings",
      },
      summary: {
        vi: "Hệ thống kinh tế Lúa–Đồng–Gỗ–Dân và mạng lưới phòng thủ 3 cấp L1–L3.",
        en: "Rice–Bronze–Wood–Population economy and 3-tier L1–L3 fortification network.",
      },
    },
    {
      id: "units_aulac",
      order: 3,
      iconId: "unit_hero_an_duong_vuong",
      label: {
        vi: "Tướng & Quân Âu Lạc",
        en: "Au Lac Heroes & Units",
      },
      summary: {
        vi: "2 Anh hùng lịch sử cùng 9 binh chủng lục quân, tượng binh và thủy quân Đông Sơn.",
        en: "2 legendary heroes and 9 Dong Son infantry, war elephant, and riverine forces.",
      },
    },
    {
      id: "units_enemy",
      order: 4,
      iconId: "alert_enemy_land_wave",
      label: {
        vi: "Quân Xâm Lược Tần–Triệu",
        en: "Qin–Zhao Invading Forces",
      },
      summary: {
        vi: "9 binh chủng địch từ bộ binh kích dài, khiên sắt đến xe công thành và Chủ Tướng.",
        en: "9 enemy archetypes from halberd infantry and iron shields to siege engines and Boss.",
      },
    },
    {
      id: "tactics_waves",
      order: 5,
      iconId: "skill_magic_crossbow_q",
      label: {
        vi: "6 Đợt Chiến Dịch & Khắc Chế",
        en: "6 Campaign Waves & Counters",
      },
      summary: {
        vi: "Lộ trình 6 đợt tấn công ngày/đêm, ma trận khắc chế sát thương và kỹ năng [Q]/[E].",
        en: "6 day/night siege waves, damage counter multipliers, and active [Q]/[E] skills.",
      },
    },
    {
      id: "glossary",
      order: 6,
      iconId: "skill_bronze_drum_e",
      label: {
        vi: "Thuật Ngữ Văn Hóa Đông Sơn",
        en: "Dong Son Cultural Glossary",
      },
      summary: {
        vi: "Giải nghĩa ngắn gọn các biểu tượng, vũ khí và kiến trúc Việt cổ cho người chơi quốc tế.",
        en: "Concise cultural guide to ancient Vietnamese weapons, motifs, and architecture.",
      },
    },
  ];

  // ---------------------------------------------------------------------------
  // 4. MA TRẬN KHẮC CHẾ ĐỒNG BỘ PG01 (aulac_lore_balance.json)
  // ---------------------------------------------------------------------------
  var COUNTER_MATRIX = Object.freeze({
    SPEAR_VS_CAVALRY: 2.2,
    SPEAR_VS_SHIELD: 0.8,
    CROSSBOW_BOLT_VS_INFANTRY_LIGHT: 1.6,
    CROSSBOW_BOLT_VS_RANGED: 1.45,
    CROSSBOW_BOLT_VS_SHIELD_FRONTAL: 0.45,
    DIVINE_CROSSBOW_PIERCE_VS_SHIELD: 1.5,
    AXE_DONGSON_VS_SHIELD: 2.0,
    AXE_DONGSON_VS_SIEGE_ENGINE: 1.9,
    CAVALRY_VS_RANGED: 1.85,
    CAVALRY_VS_SPEAR: 0.55,
    ELEPHANT_TRAMPLE_VS_INFANTRY: 1.75,
    ELEPHANT_VS_SIEGE_ENGINE: 2.25,
    WARBOAT_VS_ASSAULT_BOAT: 1.65,
    BATTERING_RAM_VS_FORTIFICATION: 3.5,
    SAPPER_TORCH_VS_TRAPS_AND_WOOD: 2.5,
    STAKE_TRAP_VS_CAVALRY_AND_BOAT: 2.4,
  });

  // ---------------------------------------------------------------------------
  // 5. KHO DỮ LIỆU BÁCH KHOA SONG NGỮ VI / EN (38 MỤC ĐẦY ĐỦ)
  // ---------------------------------------------------------------------------
  var ENTRIES = [
    // =========================================================================
    // DANH MỤC 1: SỬ LIỆU & KIẾN TRÚC THÀNH CỔ LOA (history_citadel)
    // =========================================================================
    {
      id: "lore_kingdom_aulac",
      category: "history_citadel",
      iconId: "bld_palace",
      tags: ["au lac", "257 tcn", "phong khe", "dong son", "kingdom", "history"],
      title: {
        vi: "Nhà Nước Âu Lạc (257–179 TCN)",
        en: "The Kingdom of Au Lac (257–179 BCE)",
      },
      subtitle: {
        vi: "Kinh đô Cổ Loa — Đỉnh cao văn minh đồng thau Đông Sơn",
        en: "Co Loa Capital — Apex of Dong Son Bronze Age Civilization",
      },
      summary: {
        vi: "Thục Phán hợp nhất bộ tộc Tây Âu và Lạc Việt sau cuộc kháng chiến chống Tần, xưng An Dương Vương năm 257 TCN và định đô tại Phong Khê (Đông Anh, Hà Nội).",
        en: "Following resistance against Qin expansion, Thuc Phan united the Tay Au and Lac Viet peoples in 257 BCE as King An Duong Vuong, establishing his capital at Phong Khe (modern Dong Anh, Hanoi).",
      },
      history: {
        vi: "Việc dời đô từ vùng trung du Phong Châu xuống đồng bằng Phong Khê nằm trên tả ngạn sông Hoàng Giang giúp Âu Lạc kiểm soát giao lộ chiến lược giữa mạng lưới đường thủy châu thổ sông Hồng và các cửa ngõ sơn địa phía Bắc. Thời kỳ này đánh dấu bước nhảy vọt về luyện kim đồng thau (trống đồng Cổ Loa, lưỡi cày Mả Tre, hàng vạn mũi tên đồng ba cạnh chuẩn hóa).",
        en: "Relocating the capital from the Phong Chau midlands to the Phong Khe plains along the Hoang Giang River gave Au Lac control over both Red River Delta waterways and northern mountain passes. The era represents a metallurgical peak in cast bronze drums, agricultural plowshares, and mass-produced tri-blade bronze crossbow bolts.",
      },
      architecture: {
        vi: "Quy hoạch đô thị quân sự kết hợp nông nghiệp lúa nước hai vụ và bến thuyền nội thủy thông trực tiếp ra sông Hồng.",
        en: "Military-agrarian urban planning combining double-crop wet-rice paddies with fortified inland waterways linked to the Red River.",
      },
      tactics: {
        vi: "Giữ vững nhịp Ban Ngày kiến thiết kinh tế (Lúa, Đồng, Gỗ, Dân) để đủ tài nguyên nâng cấp thành lũy trước khi Ban Đêm quân địch tràn vào từ 4 hướng.",
        en: "Maximize Day-phase economic growth (Rice, Bronze, Wood, Population) to fund ramparts and upgrades before Night-phase multi-front assaults begin.",
      },
      stats: {
        period: "257–179 BCE",
        coordinates: "21.1136° N, 105.8767° E",
        earthworkVolume: "~2,200,000 m³",
      },
    },
    {
      id: "lore_three_spiral_rings",
      category: "history_citadel",
      iconId: "bld_wall_straight_corner",
      tags: ["co loa", "thanh ngoai", "thanh trung", "thanh noi", "spiral", "rampart", "moat"],
      title: {
        vi: "Kiến Trúc 3 Vòng Thành Xoắn Ốc Cổ Loa",
        en: "Co Loa Triple Spiral Rampart Architecture",
      },
      subtitle: {
        vi: "Thành Ngoại 8.000m • Thành Trung 6.500m • Thành Nội 1.650m",
        en: "Outer Ring 8,000m • Middle Ring 6,500m • Inner Citadel 1,650m",
      },
      summary: {
        vi: "Tòa thành cổ lớn nhất Đông Nam Á thời cổ đại với triết lý 'đào đất đến đâu, khoét hào đến đó', tạo thế phòng ngự chiều sâu có ụ hỏa hồi bắn chéo cánh sẻ.",
        en: "The largest ancient earthen fortress in Southeast Asia, built on the principle of excavating moats to raise steep ramparts with interlocking crossfire bastions.",
      },
      history: {
        vi: "Ước tính cư dân Âu Lạc đã đào đắp khoảng 2,2 triệu mét khối đất kết hợp kè đá tảng, đá cuội và gốm vỡ ở chân lũy để chống sạt lở. Mặt ngoài lũy dốc đứng gây khó cho thang công thành, còn mặt trong thoai thoải giúp quân thủ thành cơ động tiếp viện nhanh chóng.",
        en: "Builders moved an estimated 2.2 million cubic meters of earth, reinforcing rampart foundations with boulders, cobbles, and pottery shards against erosion. Steep exterior slopes thwarted siege ladders while gentle inner inclines allowed defenders to redeploy rapidly.",
      },
      architecture: {
        vi: "Trong game (bản đồ 240×240m): Thành Ngoại bán kính 105m (chu vi thực 8.000m, cao 4,5–8m), Thành Trung bán kính 68m (chu vi thực 6.500m, 5 cửa thành), Thành Nội bán kính 32m (chu vi thực 1.650m, hình chữ nhật bảo vệ Điện Ngự Triều Di Quy).",
        en: "In-game scale (240×240m map): Outer Ring at r=105m (8,000m historical perimeter, 4.5–8m tall), Middle Ring at r=68m (6,500m, 5 gates), and Inner Ring at r=32m (1,650m rectangular citadel protecting the Royal Palace).",
      },
      tactics: {
        vi: "Đặt bẫy chông tre và lũy đất ở Thành Ngoại để bào mòn kỵ binh, bố trí Tháp Nỏ Liên Châu tại Thành Trung bắn chéo bao phủ cổng, và giữ quân dự bị cơ động tại Thành Nội.",
        en: "Line the Outer Ring with bamboo stakes to blunt cavalry, anchor the Middle Ring with overlapping Repeating Crossbow Towers, and hold mobile reserves inside the Inner Ring.",
      },
      stats: {
        outerRing: "8,000m real / r=105m map",
        middleRing: "6,500m real / r=68m map",
        innerRing: "1,650m real / r=32m map",
      },
    },
    {
      id: "lore_cau_vuc_archaeology",
      category: "history_citadel",
      iconId: "bld_armory_siege_workshop",
      tags: ["cau vuc", "1959", "ma tre", "mui ten dong", "archaeology", "bronze", "crossbow"],
      title: {
        vi: "Di Chỉ Khảo Cổ Cầu Vực (1959) & Mả Tre",
        en: "Cau Vuc (1959) & Ma Tre Archaeological Discoveries",
      },
      subtitle: {
        vi: "Bằng chứng khoa học về kho vũ khí Nỏ Thần và luyện kim Đông Sơn",
        en: "Material proof of standardized repeating-crossbow arsenals",
      },
      summary: {
        vi: "Cuộc khai quật tại Cầu Vực năm 1959 phát hiện hố chứa hàng vạn mũi tên đồng ba cạnh có chuôi dài cùng khuôn đúc đá hai mang chuẩn hóa hàng loạt.",
        en: "Excavations at Cau Vuc in 1959 uncovered a pit holding tens of thousands of tanged tri-blade bronze arrowheads alongside reusable stone casting molds.",
      },
      history: {
        vi: "Năm 1959, các nhà khảo cổ tìm thấy hơn 10.000 mũi tên đồng ba cạnh tại khu vực Cầu Vực (phía Nam Thành Ngoại Cổ Loa). Tiếp đó, di chỉ Mả Tre (1982) phát lộ trống đồng Cổ Loa cùng hơn 200 hiện vật đồng gồm lưỡi cày, rìu chiến, giáo và mũi tên — chứng minh Âu Lạc sở hữu dây chuyền đúc vũ khí tập trung tầm cỡ nhà nước.",
        en: "In 1959, archaeologists unearthed over 10,000 tri-blade bronze bolts at Cau Vuc just south of the Outer Rampart. Later, the 1982 Ma Tre hoard revealed the Co Loa bronze drum packed with over 200 bronze plows, battle-axes, and spearheads—confirming state-scale metallurgical production.",
      },
      architecture: {
        vi: "Mũi tên đồng ba cạnh có 3 cánh sắc đối xứng giúp giữ ổn định quỹ đạo bay xa và tăng sức xuyên giáp da/phiến sắt khi bắn theo loạt dày đặc.",
        en: "Tri-blade bronze bolts featured three symmetrical fins for aerodynamic stability, enabling high-velocity volleys capable of piercing lamellar armor.",
      },
      tactics: {
        vi: "Xây sớm Xưởng Chế Tạo Tên Đồng Ba Cạnh (L2–L3) để mở khóa đạn xuyên giáp cho toàn bộ Tháp Nỏ và Xạ Thủ Âu Lạc trước Đợt 4.",
        en: "Upgrade the Tri-Blade Bronze Arrow Workshop to L2–L3 before Wave 4 to unlock armor-piercing bolts for all towers and crossbowmen.",
      },
      stats: {
        cauVucFinds: "10,000+ tri-blade bronze bolts",
        maTreFinds: "200+ bronze artifacts & Co Loa drum",
      },
    },
    {
      id: "lore_hoang_giang_dam_ca",
      category: "history_citadel",
      iconId: "bld_river_dock",
      tags: ["hoang giang", "dam ca", "thuy quan", "river", "naval", "moat"],
      title: {
        vi: "Thủy Quân Đầm Cả & Sông Hoàng Giang",
        en: "Dam Ca Naval Basin & Hoang Giang River",
      },
      subtitle: {
        vi: "Huyết mạch đường thủy kiêm hào phòng thủ liên hoàn phía Đông–Nam",
        en: "Strategic river lifeline and interconnected southeastern moat system",
      },
      summary: {
        vi: "Sông Hoàng Giang nối liền hệ thống 3 vòng hào nước với hồ nội thủy Đầm Cả, cho phép chiến thuyền Âu Lạc cơ động tập kích ngay trong lòng phòng tuyến.",
        en: "The Hoang Giang River fed all three concentric moats and the internal Dam Ca lagoon, letting Au Lac warboats shelter inside the citadel and sally out against river raids.",
      },
      history: {
        vi: "Cửa Đông của Thành Trung được thiết kế làm thủy môn cho phép thuyền chiến di chuyển bí mật từ Đầm Cả ra sông Hoàng Giang. Nhờ hệ thống hào rộng 10–30m ngập nước quanh năm, Cổ Loa trở thành pháo đài thủy-bộ kết hợp độc nhất vô nhị.",
        en: "The Middle Ring's East Gate functioned as a watergate connecting the sheltered Dam Ca basin directly to the Hoang Giang River. Year-round 10–30m wide moats turned Co Loa into a true amphibious fortress.",
      },
      architecture: {
        vi: "Cống điều tiết mực nước kết hợp cọc gỗ ngầm đáy sông giúp kìm hãm thuyền đổ bộ hạng nặng của đối phương.",
        en: "Sluice gates combined with submerged timber stakes stalled heavy enemy amphibious landing craft.",
      },
      tactics: {
        vi: "Từ Đợt 3 trở đi, quân địch sẽ đánh mạnh vào Bến sông Hoàng Giang (hướng Nam–Đông Nam). Hãy xây Bến Thuyền và duy trì Chiến Thuyền Mũi Cong tuần tra cửa sông.",
        en: "Starting in Wave 3, enemy assault boats strike the Hoang Giang River Dock from the south-southeast. Build a River Dock early and patrol with Dong Son Warboats.",
      },
      stats: {
        moatWidth: "10–30 m",
        riverFront: "South / Southeast sector",
      },
    },
    {
      id: "lore_historical_figures",
      category: "history_citadel",
      iconId: "unit_hero_an_duong_vuong",
      tags: ["an duong vuong", "cao lo", "kim quy", "trieu da", "figures", "characters"],
      title: {
        vi: "Tứ Trụ Nhân Vật Lịch Sử Chương I",
        en: "Four Historical Figures of Chapter I",
      },
      subtitle: {
        vi: "An Dương Vương • Cao Lỗ • Thần Kim Quy • Triệu Đà",
        en: "An Duong Vuong • Cao Lo • Golden Turtle Deity • Zhao Tuo",
      },
      summary: {
        vi: "Bốn nhân vật định hình lịch sử Cổ Loa: vị vua dựng nước Thục Phán, tổng công trình sư vũ khí Cao Lỗ, biểu tượng trí tuệ thủy thổ Kim Quy và đối thủ Triệu Đà.",
        en: "Four figures defining the Co Loa chronicle: founder-king Thuc Phan, master engineer Cao Lo, guardian spirit Kim Quy, and northern rival Zhao Tuo.",
      },
      history: {
        vi: "An Dương Vương (Thục Phán) là nhà lãnh đạo quân sự kiệt xuất hợp nhất Âu Việt – Lạc Việt. Đô úy Cao Lỗ trực tiếp thiết kế thành Cổ Loa và chế tác Nỏ Liên Châu ('Linh Quang Thần Cơ'). Truyền thuyết Thần Kim Quy phản ánh trí tuệ trị thủy đắp thành trên nền đất yếu châu thổ. Triệu Đà là tướng cũ nhà Tần lập nước Nam Việt, nhiều lần đem quân đánh Cổ Loa trước khi dùng kế gián điệp.",
        en: "An Duong Vuong (Thuc Phan) united the Au Viet and Lac Viet confederations. General Cao Lo engineered Co Loa's ramparts and the Repeating Crossbow ('Divine Trigger of Sacred Light'). The Golden Turtle legend symbolizes hydraulic mastery over delta marshlands. Zhao Tuo, a former Qin general who founded Nanyue, launched repeated sieges before turning to espionage.",
      },
      architecture: {
        vi: "Trong chiến dịch, người chơi trực tiếp điều khiển An Dương Vương và phối hợp cùng Cao Lỗ bảo vệ Điện Ngự Triều Di Quy qua 6 đợt tổng tấn công.",
        en: "In the campaign, players directly command An Duong Vuong alongside Cao Lo to defend the Royal Palace across 6 escalating siege waves.",
      },
      tactics: {
        vi: "Kết hợp hào quang tăng sĩ khí của An Dương Vương với kỹ năng Nỏ Thần [Q] và Trống Đồng [E] đúng thời điểm Boss Đợt 6 xuất trận.",
        en: "Sync An Duong Vuong's leadership aura with Divine Crossbow [Q] and Bronze Drum [E] when the Wave 6 Commander joins the assault.",
      },
      stats: {
        playableHeroes: "An Duong Vuong, Cao Lo",
        antagonistForce: "Qin–Zhao Northern Army",
      },
    },

    // =========================================================================
    // DANH MỤC 2: 10 CÔNG TRÌNH ÂU LẠC L1–L3 (buildings — đồng bộ PG02)
    // =========================================================================
    {
      id: "bld_palace",
      category: "buildings",
      iconId: "bld_palace",
      tags: ["palace", "dien an duong vuong", "ngu trieu di quy", "core", "citadel", "l1", "l3"],
      title: {
        vi: "Điện An Dương Vương (Ngự Triều Di Quy)",
        en: "An Duong Vuong Royal Palace",
      },
      subtitle: {
        vi: "Công trình trung tâm Thành Nội • Bắt buộc bảo vệ",
        en: "Inner Citadel Command Core • Primary Objective",
      },
      summary: {
        vi: "Trái tim chính trị và quân sự của thành Cổ Loa. Nâng cấp lên L2–L3 mở khóa công nghệ phòng thủ tối thượng và tăng giới hạn dân số toàn thành.",
        en: "The political and military heart of Co Loa. Upgrading to L2–L3 unlocks advanced fortifications and expands kingdom-wide population capacity.",
      },
      history: {
        vi: "Điện Ngự Triều Di Quy tọa lạc tại vị trí trung tâm Thành Nội, nơi An Dương Vương thiết triều bàn việc quân cơ cùng tướng lĩnh Lạc Hầu, Lạc Tướng.",
        en: "Located at the heart of the Inner Citadel, the Ngu Trieu Di Quy hall was where An Duong Vuong held war councils with Lac Hau and Lac Tuong nobles.",
      },
      architecture: {
        vi: "Kiến trúc mái cong hình mũi thuyền đặc trưng trên trống đồng Ngọc Lũ, khung cột gỗ lim sơn son thếp vàng, bậc tam cấp đá và tượng Chim Lạc vươn cánh trên nóc.",
        en: "Boat-curved roof inspired by Ngoc Lu bronze drum reliefs, ironwood pillars in vermilion-gold lacquer, stone tri-tier stairs, and a crowning Lac Bird finial.",
      },
      tactics: {
        vi: "Nếu Điện bị phá hủy, chiến dịch thất bại ngay lập tức. Hãy nâng cấp L2 sau Đợt 2 và L3 trước Đợt 5 để tăng HP (1.200 → 3.400) và hào quang hồi phục cho quân thủ Thành Nội.",
        en: "Losing the Palace ends the campaign immediately. Upgrade to L2 after Wave 2 and L3 before Wave 5 to boost HP (1,200 → 3,400) and inner-ring aura support.",
      },
      stats: {
        footprint: "10m × 10m",
        hpL1L3: "1200 / 2200 / 3400",
        upgradeCostL2: "120 Rice, 60 Bronze, 100 Wood",
        upgradeCostL3: "240 Rice, 150 Bronze, 200 Wood",
      },
    },
    {
      id: "bld_house",
      category: "buildings",
      iconId: "bld_house",
      tags: ["house", "nha san", "population", "dan so", "civic", "stilt"],
      title: {
        vi: "Nhà Sàn Dân Âu Lạc",
        en: "Au Lac Stilt House",
      },
      subtitle: {
        vi: "Công trình Dân sinh • Tăng giới hạn Dân số & thợ đắp thành",
        en: "Civic Housing • Expands Population Cap & Builders",
      },
      summary: {
        vi: "Cung cấp chỗ ở cho cư dân Phong Khê, tăng trần dân số để chiêu mộ quân đội và bổ sung dân làng sửa chữa công trình mỗi sáng.",
        en: "Houses Phong Khe citizens, raising your population cap for military recruitment and supplying village builders to repair structures each dawn.",
      },
      history: {
        vi: "Hình ảnh nhà sàn mái cong hai đầu hình thuyền là họa tiết kinh điển khắc trên mặt trống đồng Đông Sơn, thích nghi hoàn hảo với vùng đồng bằng nhiều sông ngòi ngập lũ.",
        en: "Boat-roofed stilt houses appear prominently on Dong Son bronze drums, engineered to stay dry above seasonal Red River Delta floods.",
      },
      architecture: {
        vi: "Sàn gỗ nâng cao trên hệ cột tròn chống ẩm, mái tranh dày ở L1 nâng cấp lên mái ngói mũi hài đất nung ở L3 với lan can tre uốn.",
        en: "Elevated timber deck on round pilings, evolving from thick thatch roofing at L1 to terracotta curved tiles and bamboo railings at L3.",
      },
      tactics: {
        vi: "Đặt cụm Nhà Sàn gọn bên trong Thành Trung để tránh bị Công Binh Đuốc đột kích ban đêm; luôn giữ dư ít nhất 4–6 Dân trước khi xây Doanh Trại.",
        en: "Cluster Stilt Houses safely inside the Middle Ring away from Torch Sappers; keep 4–6 spare Population before expanding barracks.",
      },
      stats: {
        footprint: "5m × 5m",
        populationBonus: "+6 / +12 / +20",
        hpL1L3: "260 / 440 / 680",
      },
    },
    {
      id: "bld_rice_farm",
      category: "buildings",
      iconId: "bld_rice_farm",
      tags: ["rice", "ruong lua", "kho thoc", "economy", "food", "paddy"],
      title: {
        vi: "Ruộng Lúa Nước & Kho Thóc",
        en: "Wet-Rice Paddy & Granary",
      },
      subtitle: {
        vi: "Kinh tế Lúa gạo • Nuôi quân và duy trì sản xuất",
        en: "Rice Economy • Sustains Armies & Upkeep",
      },
      summary: {
        vi: "Nguồn thu Lúa chính mỗi chu kỳ Ban Ngày, dùng để chiêu mộ bộ binh, nâng cấp nhà sàn và nuôi Voi Chiến Âu Lạc.",
        en: "Primary Rice generator each Day cycle, funding infantry recruitment, housing upgrades, and War Elephant deployment.",
      },
      history: {
        vi: "Nhờ sáng chế lưỡi cày đồng (như bộ sưu tập Mả Tre) và hệ thống đê trị thủy, cư dân Âu Lạc canh tác lúa nước hai vụ năng suất cao nuôi sống kinh đô hàng vạn dân.",
        en: "Equipped with cast bronze plowshares (recovered at Ma Tre) and river dykes, Au Lac farmers harvested two rice crops yearly to sustain a populous capital.",
      },
      architecture: {
        vi: "Ô ruộng bậc bờ đất giữ nước xanh mướt đi kèm kho thóc sàn cao mái tranh chống ẩm mốc.",
        en: "Bunded irrigated rice terraces paired with a raised, thatch-roofed granary protecting grain from moisture.",
      },
      tactics: {
        vi: "Ưu tiên xây 2–3 Ruộng Lúa ngay Ngày 1 gần mương nước để hưởng thưởng năng suất; thu hoạch xong nhớ bọc lũy tre chắn hướng kỵ binh đột kích.",
        en: "Build 2–3 Rice Paddies on Day 1 near water channels for bonus yield, and screen outer fields with stakes against flanking cavalry.",
      },
      stats: {
        footprint: "7m × 7m",
        ricePerDay: "+45 / +85 / +140",
        hpL1L3: "240 / 400 / 600",
      },
    },
    {
      id: "bld_bronze_foundry",
      category: "buildings",
      iconId: "bld_bronze_foundry",
      tags: ["bronze", "lo duc dong", "dong son", "economy", "foundry", "metal"],
      title: {
        vi: "Lò Đúc Đồng Đông Sơn",
        en: "Dong Son Bronze Foundry",
      },
      subtitle: {
        vi: "Kinh tế Đồng thau • Tài nguyên chiến lược chế tạo khí giới",
        en: "Bronze Economy • Strategic Metal for Weapons & Towers",
      },
      summary: {
        vi: "Luyện quặng thành đồng thau chuẩn Đông Sơn mỗi ngày — tài nguyên thiết yếu cho Tháp Nỏ, Xưởng Tên Đồng, Trống Đồng và nâng cấp giáp.",
        en: "Smelts Dong Son bronze ingots each day—vital for Crossbow Towers, Arrow Workshops, Bronze Drums, and elite armor upgrades.",
      },
      history: {
        vi: "Luyện kim đồng thau Đông Sơn nổi tiếng với tỷ lệ hợp kim đồng–thiếc–chì tối ưu, tạo nên vũ khí vừa sắc bén vừa dẻo dai và trống đồng vang xa hàng dặm.",
        en: "Dong Son metallurgists perfected copper-tin-lead alloys yielding durable blades, standardized bolts, and resonant ceremonial war drums.",
      },
      architecture: {
        vi: "Lò nấu đất sét chịu lửa có ống bễ tre thổi gió, khuôn đá hai mang xếp hàng và mái che khung gỗ thoáng khói.",
        en: "Refractory clay furnace with twin bamboo piston bellows, stacked stone casting molds, and a vented timber canopy.",
      },
      tactics: {
        vi: "Đừng để thiếu Đồng ở Ngày 3: hãy nâng ít nhất 1 Lò Đúc Đồng lên L2 trước Đợt 3 để kịp dựng Tháp Nỏ Liên Châu bảo vệ cả 3 mặt thành.",
        en: "Avoid a Day 3 Bronze bottleneck: upgrade at least one Foundry to L2 before Wave 3 so you can afford multi-front Crossbow Towers.",
      },
      stats: {
        footprint: "6m × 6m",
        bronzePerDay: "+25 / +50 / +90",
        hpL1L3: "340 / 560 / 840",
      },
    },
    {
      id: "bld_river_dock",
      category: "buildings",
      iconId: "bld_river_dock",
      tags: ["dock", "ben thuyen", "hoang giang", "naval", "wood", "warboat"],
      title: {
        vi: "Bến Thuyền Sông Hoàng Giang",
        en: "Hoang Giang River Dock",
      },
      subtitle: {
        vi: "Kinh tế & Thủy quân • Đóng Chiến Thuyền Mũi Cong và khai thác Gỗ/Cá",
        en: "Naval & Timber Hub • Builds Warboats & Generates Wood",
      },
      summary: {
        vi: "Xưởng đóng Chiến Thuyền Mũi Cong Đông Sơn, đồng thời khai thác gỗ bè thả sông và nguồn lương thực thủy sản mỗi ngày.",
        en: "Constructs Dong Son Warboats while hauling timber rafts and river fisheries income each Day phase.",
      },
      history: {
        vi: "Dọc sông Hoàng Giang và Đầm Cả từng là bến đỗ thủy quân tấp nập, nơi bè gỗ lim từ thượng nguồn đổ về phục vụ dựng thành và đóng thuyền chiến.",
        en: "The Hoang Giang and Dam Ca banks served as bustling naval yards receiving ironwood rafts from upriver forests for fortification and shipbuilding.",
      },
      architecture: {
        vi: "Cầu tàu cọc gỗ lim đóng sâu xuống lòng sông, cần cẩu gỗ quay tay, kho buồm cói và chòi canh đầu bến.",
        en: "Ironwood piling pier, manual timber jib crane, woven-reed sail shed, and a riverside watch post.",
      },
      tactics: {
        vi: "Bắt buộc xây trước Đợt 3 để đóng ít nhất 2 Chiến Thuyền Mũi Cong chặn đứng Thuyền Đổ Bộ địch ngay trên mặt nước trước khi chúng kịp thả quân lên bờ.",
        en: "Construct before Wave 3 to field at least 2 Warboats and intercept Enemy Assault Boats on the water before they can disembark.",
      },
      stats: {
        footprint: "8m × 6m",
        woodPerDay: "+35 / +65 / +110",
        hpL1L3: "380 / 640 / 980",
      },
    },
    {
      id: "bld_market",
      category: "buildings",
      iconId: "bld_market",
      tags: ["market", "cho ben", "phong khe", "trade", "economy"],
      title: {
        vi: "Chợ Bến Giao Thương Phong Khê",
        en: "Phong Khe Trading Market",
      },
      subtitle: {
        vi: "Giao thương & Cân đối tài nguyên • Chuyển đổi Lúa–Đồng–Gỗ",
        en: "Trade & Resource Balancing • Exchanges Rice, Bronze & Wood",
      },
      summary: {
        vi: "Tạo thu nhập hỗn hợp mỗi ngày và cho phép quy đổi linh hoạt tài nguyên thừa sang tài nguyên đang thiếu trong tình huống khẩn cấp.",
        en: "Generates mixed daily income and lets you convert surplus resources into urgently needed materials before a night siege.",
      },
      history: {
        vi: "Phong Khê không chỉ là quân thành mà còn là trung tâm trao đổi nông sản, gốm, muối và đồ đồng sầm uất bậc nhất đồng bằng Bắc Bộ.",
        en: "Beyond its military role, Phong Khe thrived as the Red River Delta's premier market for grain, ceramics, salt, and bronze ware.",
      },
      architecture: {
        vi: "Quần thể sạp gỗ mái tranh/ngói xếp quanh sân gạch, treo cờ hiệu vải nâu-đỏ và chum vại gốm Đông Sơn.",
        en: "Clustered timber stalls around a paved courtyard adorned with crimson-ochre banners and Dong Son ceramic jars.",
      },
      tactics: {
        vi: "Xây Chợ Bến từ Đợt 2–3 để giảm áp lực thiếu Đồng khi cần nâng cấp gấp Tháp Nỏ hoặc tái chiêu mộ Voi Chiến.",
        en: "Build a Market around Waves 2–3 to smooth out Bronze spikes when rushing Crossbow Towers or replacing War Elephants.",
      },
      stats: {
        footprint: "6m × 6m",
        dailyBonus: "+20 Rice, +12 Bronze, +20 Wood (L1)",
        hpL1L3: "300 / 500 / 760",
      },
    },
    {
      id: "bld_barracks",
      category: "buildings",
      iconId: "bld_barracks",
      tags: ["barracks", "doanh trai", "truong ban", "cao lo", "military", "garrison"],
      title: {
        vi: "Doanh Trại & Trường Bắn Cao Lỗ",
        en: "Cao Lo Barracks & Archery Range",
      },
      subtitle: {
        vi: "Huấn luyện quân chủ lực • Giáo Đồng, Xạ Thủ, Rìu Chiến, Voi Chiến",
        en: "Primary Military Training • Spearmen, Crossbowmen, Axemen & Elephants",
      },
      summary: {
        vi: "Huấn luyện và tự động tái bổ sung quân đồn trú sau mỗi đợt chiến đấu. Cấp L2 mở khóa Chiến Binh Rìu Chiến & Kỵ Binh; cấp L3 mở khóa Voi Chiến.",
        en: "Trains and auto-replenishes garrison squads between waves. L2 unlocks Dong Son Axemen & Cavalry Scouts; L3 unlocks War Elephants.",
      },
      history: {
        vi: "Theo sử liệu và địa danh Cổ Loa, Đô úy Cao Lỗ lập trường bắn riêng trong thành để rèn luyện hàng vạn xạ thủ bắn nỏ liên châu đồng loạt theo hiệu lệnh trống đồng.",
        en: "Local Co Loa tradition records that General Cao Lo ran dedicated archery grounds to drill crossbow corps to fire synchronized volleys on bronze drum cues.",
      },
      architecture: {
        vi: "Nhà binh dài kết hợp sân tập có bia rơm, giá giáo đồng và khán đài gỗ chỉ huy treo trống lệnh.",
        en: "Long wooden barracks fronting a drill yard with straw targets, bronze spear racks, and a raised drum-command platform.",
      },
      tactics: {
        vi: "Đặt Doanh Trại gần các trục đường nối Thành Trung – Thành Ngoại để quân đồn trú kịp thời tiếp ứng cho cả cửa Bắc lẫn cửa Đông.",
        en: "Place Barracks near radial avenues linking the Middle and Outer Rings so reinforcements can pivot quickly between North and East gates.",
      },
      stats: {
        footprint: "8m × 7m",
        garrisonSlots: "4 / 7 / 10 squads",
        hpL1L3: "480 / 820 / 1280",
      },
    },
    {
      id: "bld_gatehouse",
      category: "buildings",
      iconId: "bld_gatehouse",
      tags: ["gatehouse", "cong thanh", "chong diem", "cau rut", "defense", "fortification"],
      title: {
        vi: "Cổng Thành Chồng Diêm & Cầu Rút",
        en: "Co Loa Gatehouse & Drawbridge",
      },
      subtitle: {
        vi: "Chốt chặn huyết mạch • Chịu đòn Xe Công Thành & bắn chi viện từ lầu cổng",
        en: "Chokepoint Bastion • Absorbs Battering Rams & Fires Down from Ramparts",
      },
      summary: {
        vi: "Khóa chặt các cửa ngõ vào 3 vòng thành bằng cửa gỗ lim bọc đồng và cầu rút qua hào, đồng thời bố trí xạ thủ bắn tỉa từ tầng lầu chồng diêm.",
        en: "Seals approaches across the moats with bronze-clad ironwood gates and drawbridges while archers fire from the tiered upper pavilion.",
      },
      history: {
        vi: "Các cửa thành Cổ Loa được bố trí lệch trục (không thẳng hàng giữa Thành Ngoại và Thành Trung) để buộc quân địch đi vòng dưới hỏa lực bắn chéo của quân thủ thành.",
        en: "Co Loa's gates were intentionally staggered out of alignment between rings, forcing attackers to march laterally under punishing crossfire.",
      },
      architecture: {
        vi: "Vòm cửa kè đá tảng vững chãi, cánh cổng gỗ lim nạm đinh đồng, phía trên là lầu gác 2 tầng mái chồng diêm cong vút.",
        en: "Reinforced stone gate arch with bronze-studded ironwood doors topped by a double-eaved curved watch pavilion.",
      },
      tactics: {
        vi: "Xe Công Thành gây gấp 3,5 lần sát thương lên Cổng Thành! Luôn đặt Chiến Binh Rìu Chiến hoặc Voi Chiến ngay phía sau cổng để lao ra đập tan xe đục cổng.",
        en: "Battering Rams deal 3.5× damage to Gatehouses! Station Dong Son Axemen or War Elephants just behind gates to sally out and smash siege rams.",
      },
      stats: {
        footprint: "7m × 5m",
        hpL1L3: "900 / 1650 / 2600",
        gateVolleyDps: "14 / 24 / 38",
      },
    },
    {
      id: "bld_crossbow_tower",
      category: "buildings",
      iconId: "bld_crossbow_tower",
      tags: ["tower", "thap no", "no lien chau", "cao lo", "defense", "turret", "repeating crossbow"],
      title: {
        vi: "Tháp Nỏ Liên Châu Cao Lỗ",
        en: "Cao Lo Repeating Crossbow Tower",
      },
      subtitle: {
        vi: "Hỏa lực phòng thủ chủ lực • Nòng nỏ xoay 360° bắn loạt nhiều mũi tên",
        en: "Core Defensive Firepower • 360° Turret Firing Multi-Bolt Volleys",
      },
      summary: {
        vi: "Tháp canh gắn bệ nỏ liên châu cỡ lớn có khả năng xoay tự động theo mục tiêu, xả loạt tên đồng dồn dập quét sạch bộ binh nhẹ và cung thủ địch.",
        en: "Watchtower mounted with a rotating repeating ballista that unleashes rapid multi-bolt volleys to shred enemy infantry and archers.",
      },
      history: {
        vi: "Lấy cảm hứng trực tiếp từ 'Linh Quang Thần Cơ' do Cao Lỗ chế tạo — loại nỏ bắn nhiều mũi tên đồng ba cạnh trong một lần bóp cò từng khiến quân xâm lược kinh hoàng.",
        en: "Directly inspired by Cao Lo's legendary 'Linh Quang Than Co'—a repeating mechanism firing multiple bronze bolts per trigger pull that terrified invading armies.",
      },
      architecture: {
        vi: "Thân tháp chân kè đá đắp đất, khung gỗ lim giằng chéo chắc chắn; trên đỉnh đặt bệ nỏ liên châu bọc đồng Đông Sơn xoay độc lập.",
        en: "Stone-and-earth base supporting cross-braced ironwood scaffolding, crowned by an independent bronze-trimmed rotating crossbow turret.",
      },
      tactics: {
        vi: "Bố trí 2 Tháp Nỏ thành cặp chéo cánh sẻ bảo vệ lẫn nhau trước Cổng Thành. Lưu ý: tên thường bị Lính Khiên Nặng giảm còn 0,45× sát thương — cần nâng cấp Xưởng Tên Đồng để xuyên khiên.",
        en: "Pair Crossbow Towers for overlapping crossfire ahead of gates. Standard bolts deal only 0.45× against Heavy Shields—upgrade the Arrow Workshop for armor-piercing rounds.",
      },
      stats: {
        footprint: "4m × 4m",
        rangeM: "20m / 24m / 28m",
        boltsPerVolley: "3 / 5 / 7",
        hpL1L3: "460 / 820 / 1300",
      },
    },
    {
      id: "bld_armory_siege_workshop",
      category: "buildings",
      iconId: "bld_armory_siege_workshop",
      tags: ["armory", "xuong ten", "ten dong", "upgrade", "tech", "workshop"],
      title: {
        vi: "Xưởng Chế Tạo Tên Đồng Ba Cạnh & Khí Giới",
        en: "Tri-Blade Bronze Arrow & Siege Workshop",
      },
      subtitle: {
        vi: "Nghiên cứu công nghệ quân sự • Tăng xuyên giáp & mở khóa bẫy nâng cao",
        en: "Military Tech Hub • Unlocks Armor-Piercing Bolts & Heavy Upgrades",
      },
      summary: {
        vi: "Nâng cấp chất lượng mũi tên đồng ba cạnh và giáp đồng cho toàn bộ quân Âu Lạc, tăng mạnh khả năng xuyên phá Lính Khiên Nặng và Tháp Công Thành.",
        en: "Upgrades standardized tri-blade bronze bolts and bronze armor across your entire army, boosting armor penetration against Heavy Shields and Siege Towers.",
      },
      history: {
        vi: "Mô phỏng các công xưởng đúc mũi tên quy mô lớn quanh di chỉ Cầu Vực — nơi những khuôn đá nhiều rãnh giúp đúc hàng loạt mũi tên đồng nhất kích cỡ.",
        en: "Models the large-scale state foundries around Cau Vuc, where multi-cavity stone molds mass-produced uniform bronze arrowheads.",
      },
      architecture: {
        vi: "Nhà xưởng gỗ rộng với bệ thử lực căng dây nỏ, bể tôi đồng nước lạnh và giá xếp bó mũi tên ba cạnh.",
        en: "Spacious timber workshop equipped with bowstring tension racks, quenching troughs, and bundled tri-blade bolt crates.",
      },
      tactics: {
        vi: "Ưu tiên dựng Xưởng vào Ngày 3 và nâng lên L2 ngay trước Đợt 4 để vô hiệu hóa đội hình khiên sắt dày đặc của quân Triệu Đà.",
        en: "Build on Day 3 and research L2 before Wave 4 to break Zhao Tuo's dense ironclad shield formations.",
      },
      stats: {
        footprint: "6m × 6m",
        globalBonus: "+15% / +30% / +50% Armor Piercing",
        hpL1L3: "420 / 700 / 1080",
      },
    },

    // =========================================================================
    // DANH MỤC 3: TƯỚNG & QUÂN ÂU LẠC (units_aulac — đồng bộ PG01 & VO01..VO11)
    // =========================================================================
    {
      id: "char_hero_an_duong_vuong",
      category: "units_aulac",
      iconId: "unit_hero_an_duong_vuong",
      tags: ["hero", "an duong vuong", "thuc phan", "king", "no than", "q", "e"],
      title: {
        vi: "Đức Vua An Dương Vương",
        en: "King An Duong Vuong",
      },
      subtitle: {
        vi: "Anh hùng chỉ huy trực tiếp • Cầm Nỏ Thần & Kiếm Đồng Đông Sơn",
        en: "Playable Commander Hero • Wields Divine Crossbow & Bronze Sword",
      },
      summary: {
        vi: "Vị vua thống soái trực tiếp di chuyển trên chiến trường, phát hào quang tăng tốc độ đánh cho quân lân cận và kích hoạt tuyệt kỹ Nỏ Thần [Q] xuyên phá đội hình địch.",
        en: "Field commander patrolling the ramparts directly, projecting an attack-speed aura to nearby troops and unleashing the armor-piercing Divine Crossbow [Q] volley.",
      },
      history: {
        vi: "Thục Phán An Dương Vương thống nhất Âu Lạc năm 257 TCN, xây dựng Cổ Loa làm kinh đô kiên cố bậc nhất phương Nam.",
        en: "Thuc Phan An Duong Vuong unified Au Lac in 257 BCE and built Co Loa into the strongest citadel of the southern frontier.",
      },
      architecture: {
        vi: "Đội mũ lông chim Lạc vàng đồng, khoác áo choàng sơn son thếp vàng và giáp ngực chạm hoa văn mặt trời Đông Sơn.",
        en: "Crowned with a golden Lac Bird feather headdress, vermilion-gold cloak, and bronze breastplate engraved with the Dong Son sunburst.",
      },
      tactics: {
        vi: "Luôn di chuyển An Dương Vương đến mặt trận đang chịu áp lực lớn nhất; tung Nỏ Thần [Q] theo đường thẳng xuyên qua cụm Lính Khiên Nặng (hệ số 1,5×).",
        en: "Keep An Duong Vuong mobile at the hottest breach; line up Divine Crossbow [Q] down choke points to pierce Heavy Shield phalanxes (1.5× multiplier).",
      },
      stats: {
        hpL1L3: "650 / 980 / 1450",
        dpsL1L3: "38.5 / 59.0 / 88.0",
        moveSpeed: "5.8 m/s",
        skills: "Divine Crossbow [Q], Bronze Drum Rally [E]",
      },
    },
    {
      id: "char_hero_cao_lo",
      category: "units_aulac",
      iconId: "skill_magic_crossbow_q",
      tags: ["hero", "cao lo", "general", "engineer", "crossbow", "turret"],
      title: {
        vi: "Tả Tướng Quân Cao Lỗ",
        en: "General Cao Lo (Master Engineer)",
      },
      subtitle: {
        vi: "Anh hùng xạ kích & công trình sư • Tăng sức mạnh cho Tháp Nỏ lân cận",
        en: "Ranged Marksman & Engineer Hero • Empowers Nearby Crossbow Towers",
      },
      summary: {
        vi: "Bậc thầy chế tạo Nỏ Liên Châu, sở hữu tầm bắn vượt trội (21m) và hào quang tăng tốc độ nạp tên cho toàn bộ Tháp Nỏ và Xạ Thủ trong bán kính chỉ huy.",
        en: "Architect of the Repeating Crossbow, boasting 21m range and an engineering aura that accelerates reload speed for nearby Crossbow Towers and archers.",
      },
      history: {
        vi: "Đô úy Cao Lỗ được nhân dân tôn kính là Ông Tổ Nỏ Thần, người vừa thiết kế thế thành xoắn ốc Cổ Loa vừa trực tiếp huấn luyện binh sĩ.",
        en: "Revered as the Patron of the Divine Crossbow, General Cao Lo designed Co Loa's spiral defenses and personally trained its sharpshooters.",
      },
      architecture: {
        vi: "Giáp chiến đồng–da gọn gàng, tay cầm nỏ liên châu cỡ đại và cuộn đồ bản thành Cổ Loa giắt bên hông.",
        en: "Fitted bronze-and-leather lamellar armor, carrying an oversized repeating crossbow and a rolled blueprint of Co Loa Citadel.",
      },
      tactics: {
        vi: "Bố trí Cao Lỗ đứng gần cụm Tháp Nỏ tại Cổng Thành Trung để tối đa hóa hào quang bắn nhanh và tiêu diệt sớm Công Binh Đuốc trước khi chúng tiếp cận bẫy.",
        en: "Anchor Cao Lo near Middle Ring Crossbow Tower clusters to maximize reload buffs and snipe Torch Sappers before they burn your traps.",
      },
      stats: {
        hpL1L3: "520 / 790 / 1180",
        dpsL1L3: "42.0 / 64.5 / 96.0",
        attackRange: "21.0 m",
      },
    },
    {
      id: "unit_aulac_spearman",
      category: "units_aulac",
      iconId: "unit_aulac_spearman",
      tags: ["spearman", "giao dong", "infantry", "anti-cavalry", "aulac"],
      title: {
        vi: "Bộ Binh Giáo Đồng Âu Lạc",
        en: "Au Lac Bronze Spearman",
      },
      subtitle: {
        vi: "Tuyến đầu giá rẻ • Chuyên khắc chế Kỵ Binh Giáp Sắt (2,2×)",
        en: "Cost-Effective Frontline • Hard Counter to Heavy Cavalry (2.2×)",
      },
      summary: {
        vi: "Binh chủng nòng cốt giữ cửa thành với giáo đồng dài và khiên gỗ viền đồng, tạo tường giáo vững chắc chặn đứng các đợt xung phong kỵ binh.",
        en: "Core garrison defenders armed with long bronze spears and bronze-rimmed wooden shields, forming a resilient wall against cavalry charges.",
      },
      history: {
        vi: "Mũi giáo đồng họng tra cán và khiên mây/gỗ nhẹ là trang bị phổ biến nhất của chiến binh Lạc Việt thời kỳ Đông Sơn.",
        en: "Socketed bronze spears and lightweight wooden shields formed the standard kit of Lac Viet warriors throughout the Dong Son era.",
      },
      architecture: {
        vi: "Khố vải truyền thống, hộ tâm phiến đồng trước ngực, mũ lông chim nhỏ và mũi giáo đồng hình lá mía.",
        en: "Traditional woven loincloth, bronze pectoral plate, feathered cap, and leaf-bladed bronze spearhead.",
      },
      tactics: {
        vi: "Dàn hàng Giáo Đồng ngay sau lớp chông tre ở Đợt 2 để đón đầu Kỵ Binh Giáp Sắt (nhận hệ số 2,2×). Tránh để Giáo Đồng đấu tay đôi với Lính Khiên Nặng (0,8×).",
        en: "Deploy Spearmen behind stake traps in Wave 2 to devastate Ironclad Cavalry (2.2× bonus). Avoid grinding them alone into Heavy Shields (0.8×).",
      },
      stats: {
        hpL1L3: "120 / 185 / 270",
        dpsL1L3: "12.5 / 19.2 / 28.0",
        counterBonus: "2.2× vs Cavalry",
      },
    },
    {
      id: "unit_aulac_crossbowman",
      category: "units_aulac",
      iconId: "unit_aulac_crossbowman",
      tags: ["crossbowman", "xa thu", "no lien chau", "ranged", "aulac"],
      title: {
        vi: "Xạ Thủ Nỏ Liên Châu",
        en: "Repeating Crossbowman",
      },
      subtitle: {
        vi: "Hỏa lực tầm xa cơ động • Khắc chế Bộ Binh Nhẹ (1,6×) & Cung Thủ địch (1,45×)",
        en: "Mobile Ranged Firepower • Counters Light Infantry (1.6×) & Enemy Archers (1.45×)",
      },
      summary: {
        vi: "Xạ thủ tinh nhuệ sử dụng nỏ liên châu gỗ–đồng bắn loạt nhanh, cực kỳ hiệu quả khi đứng sau tuyến giáo hoặc trên mặt lũy đất.",
        en: "Agile marksmen firing rapid wood-and-bronze repeating crossbows, excelling from behind spear walls or elevated earthen ramparts.",
      },
      history: {
        vi: "Đội xạ thủ nỏ liên châu là niềm tự hào của quân đội Âu Lạc, gắn liền với kỹ thuật đúc lẫy nỏ đồng chính xác và ống tên đồng đeo lưng.",
        en: "Repeating crossbow corps were the pride of Au Lac's army, supported by precision-cast bronze triggers and cylindrical bronze back quivers.",
      },
      architecture: {
        vi: "Trang phục chiến nhẹ linh hoạt, đeo ống tên đồng Đông Sơn sau lưng và cầm nỏ hộp liên châu.",
        en: "Light mobile tunic, cylindrical Dong Son bronze quiver across the back, and a magazine-fed repeating crossbow.",
      },
      tactics: {
        vi: "Giữ Xạ Thủ cách tuyến đầu một khoảng an toàn và bảo vệ họ khỏi Kỵ Binh địch (Kỵ Binh gây 1,85× lên quân tầm xa).",
        en: "Screen Crossbowmen behind frontline troops and watch flanks—Enemy Cavalry deal 1.85× bonus damage against ranged units.",
      },
      stats: {
        hpL1L3: "80 / 120 / 175",
        dpsL1L3: "15.4 / 23.8 / 35.0",
        attackRange: "17.5 m",
      },
    },
    {
      id: "unit_aulac_axeman",
      category: "units_aulac",
      iconId: "unit_aulac_axeman",
      tags: ["axeman", "riu chien", "dong son", "anti-shield", "anti-siege", "aulac"],
      title: {
        vi: "Chiến Binh Rìu Chiến Đông Sơn",
        en: "Dong Son Battle-Axeman",
      },
      subtitle: {
        vi: "Xung kích phá giáp • Khắc chế Lính Khiên Nặng (2,0×) & Xe Công Thành (1,9×)",
        en: "Armor-Breaking Shock Infantry • Counters Heavy Shields (2.0×) & Siege Engines (1.9×)",
      },
      summary: {
        vi: "Chiến binh cận chiến dũng mãnh cầm rìu đồng lưỡi xéo (hình chiếc hài) chuyên chém vỡ khiên sắt và phá hủy xe đục cổng của quân Tần–Triệu.",
        en: "Fierce melee specialists wielding asymmetrical Dong Son bronze battle-axes engineered to cleave iron shields and shatter siege rams.",
      },
      history: {
        vi: "Rìu chiến lưỡi xéo là vũ khí biểu tượng độc đáo của văn hóa Đông Sơn, được tìm thấy rộng khắp tại lưu vực sông Hồng và sông Mã.",
        en: "The asymmetrical boot-shaped bronze axe is an unmistakable signature weapon of Dong Son culture found across northern Vietnam.",
      },
      architecture: {
        vi: "Giáp da kết mảnh đồng, đai vải đỏ thẫm và lưỡi rìu đồng khắc họa tiết hình học sắc nét.",
        en: "Bronze-studded leather harness, vermilion waist sash, and a geometric-engraved bronze crescent axe blade.",
      },
      tactics: {
        vi: "Bắt buộc biên chế từ Đợt 4 để chém tan đội hình Lính Khiên Nặng (2,0×) đang che chắn cho Xe Công Thành (1,9×).",
        en: "Essential from Wave 4 onward to crack Heavy Shieldbearers (2.0×) and dismantle Battering Rams (1.9×).",
      },
      stats: {
        hpL1L3: "150 / 230 / 340",
        dpsL1L3: "18.5 / 28.5 / 42.0",
        counterBonus: "2.0× vs Shield / 1.9× vs Siege",
      },
    },
    {
      id: "unit_aulac_war_elephant",
      category: "units_aulac",
      iconId: "unit_aulac_war_elephant",
      tags: ["elephant", "voi chien", "trample", "tank", "anti-siege", "aulac"],
      title: {
        vi: "Voi Chiến Âu Lạc",
        en: "Au Lac War Elephant",
      },
      subtitle: {
        vi: "Tượng binh hạng nặng • Giẫm nát Bộ Binh (1,75×) & phá Xe Công Thành (2,25×)",
        en: "Heavy Shock Titan • Tramples Infantry (1.75×) & Crushes Siege Engines (2.25×)",
      },
      summary: {
        vi: "Đơn vị hạng nặng tối thượng của Âu Lạc, có lượng máu khổng lồ, đòn húc đánh lan (AoE) đẩy lùi đội hình địch và nghiền nát Tháp Công Thành.",
        en: "Au Lac's premier heavy unit with massive durability, sweeping AoE trample attacks, and devastating power against Siege Towers and Rams.",
      },
      history: {
        vi: "Tượng binh là binh chủng truyền thống uy dũng của các vương triều Việt cổ, lợi dụng địa hình rừng núi và đồng lầy làm khiếp vía quân bộ phương Bắc.",
        en: "War elephants served as a feared signature arm of ancient Vietnamese armies, breaking rigid northern infantry formations in delta and highland terrain.",
      },
      architecture: {
        vi: "Voi mang giáp trán đồng khắc hoa văn, bành gỗ sơn son đỏ trên lưng chở quản tượng và xạ thủ.",
        en: "Bronze-armored forehead plate and a lacquered vermilion timber howdah carrying a mahout and archer.",
      },
      tactics: {
        vi: "Triển khai Voi Chiến ở các cửa thành chính trong Đợt 5–6 để càn quét Tháp Công Thành (2,25×) và giữ chân Chủ Tướng địch.",
        en: "Commit War Elephants at main gate breaches in Waves 5–6 to smash Siege Towers (2.25×) and anchor the frontline against the Boss.",
      },
      stats: {
        hpL1L3: "580 / 880 / 1320",
        dpsL1L3: "34.0 / 52.0 / 78.0",
        counterBonus: "2.25× vs Siege / 1.75× vs Infantry",
      },
    },
    {
      id: "unit_aulac_warboat",
      category: "units_aulac",
      iconId: "unit_aulac_warboat",
      tags: ["warboat", "chien thuyen", "mui cong", "naval", "hoang giang", "aulac"],
      title: {
        vi: "Chiến Thuyền Mũi Cong Đông Sơn",
        en: "Dong Son Curved-Prow Warboat",
      },
      subtitle: {
        vi: "Thủy quân chủ lực • Khắc chế Thuyền Đổ Bộ địch (1,65×) trên sông Hoàng Giang",
        en: "Riverine Navy • Counters Enemy Assault Boats (1.65×) on Hoang Giang",
      },
      summary: {
        vi: "Thuyền chiến mũi cong chạm đầu chim Lạc, cơ động nhanh dọc sông Hoàng Giang và hào Đầm Cả để đánh chìm thuyền đổ bộ và bắn chi viện vào bờ.",
        en: "Swift curved-prow warboat carved with a Lac Bird figurehead, patrolling the Hoang Giang and Dam Ca moats to sink enemy transports and provide shore fire.",
      },
      history: {
        vi: "Họa tiết chiến thuyền mũi cong chở võ sĩ đội mũ lông chim với mái chèo hai bên là hình ảnh nổi bật trên tang trống đồng Ngọc Lũ và Hoàng Hạ.",
        en: "Curved warboats crewed by feathered warriors with twin rows of oars are immortalized around the waist of the Ngoc Lu and Hoang Ha bronze drums.",
      },
      architecture: {
        vi: "Thân thuyền gỗ lim thon dài, mũi cong chạm chim Lạc, hai hàng mái chèo và lầu gỗ nhỏ gắn nỏ bắn xa.",
        en: "Slender ironwood hull with soaring Lac Bird prow, dual oar banks, and an elevated bow crossbow platform.",
      },
      tactics: {
        vi: "Đặt 2–3 Chiến Thuyền phục kích tại khúc ngoặt sông Hoàng Giang kết hợp cọc gỗ ngầm (2,4× lên thuyền) để đánh chìm toàn bộ cánh thủy quân Đợt 3 và Đợt 6.",
        en: "Ambush river raids at the Hoang Giang bend with 2–3 Warboats paired with submerged stakes (2.4× vs boats) in Waves 3 and 6.",
      },
      stats: {
        hpL1L3: "320 / 490 / 720",
        dpsL1L3: "22.0 / 34.0 / 51.0",
        counterBonus: "1.65× vs Assault Boats",
      },
    },
    {
      id: "unit_aulac_villager_builder",
      category: "units_aulac",
      iconId: "unit_aulac_villager_builder",
      tags: ["villager", "builder", "dan lang", "tho dap thanh", "repair", "economy"],
      title: {
        vi: "Dân Làng & Thợ Đắp Thành",
        en: "Village Builder & Earthwork Artisan",
      },
      subtitle: {
        vi: "Hậu cần & Sửa chữa • Tự động gia cố thành lũy và thu hoạch tài nguyên",
        en: "Logistics & Repair • Builds Fortifications & Repairs Damaged Gates",
      },
      summary: {
        vi: "Lực lượng dân công gánh đất, cầm búa gỗ dựng công trình mới vào Ban Ngày và sửa chữa khẩn cấp Cổng Thành, Tháp Nỏ bị hư hại.",
        en: "Industrious villagers carrying earth baskets and timber mallets who raise new structures by Day and perform emergency repairs on damaged defenses.",
      },
      history: {
        vi: "Sức mạnh của Cổ Loa đến từ tinh thần toàn dân đồng lòng đắp 2,2 triệu mét khối đất thành theo hiệu lệnh bảo vệ đất nước.",
        en: "Co Loa's resilience stemmed from civic mobilization—thousands of villagers raising 2.2 million cubic meters of defensive earthworks together.",
      },
      architecture: {
        vi: "Trang phục nâu gụ mộc mạc, đội nón lá cổ hoặc khăn vấn đầu, mang gánh đất và dụng cụ mộc.",
        en: "Earth-toned garments, conical hat or knotted cloth headband, carrying soil baskets and woodworking mallets.",
      },
      tactics: {
        vi: "Giữ dân làng an toàn trong vòng Thành Trung khi đêm xuống; nhiều Nhà Sàn giúp tốc độ sửa chữa cổng thành sau mỗi đợt nhanh hơn rõ rệt.",
        en: "Keep villagers sheltered inside the Middle Ring at night; more Stilt Houses accelerate post-wave repair throughput.",
      },
      stats: {
        hpL1L3: "60 / 85 / 120",
        repairRate: "12 / 20 / 32 HP/s",
      },
    },
    {
      id: "unit_aulac_cavalry_scout",
      category: "units_aulac",
      iconId: "unit_aulac_cavalry_scout",
      tags: ["cavalry", "scout", "ky binh", "trinh sat", "flank", "anti-ranged"],
      title: {
        vi: "Kỵ Binh Trinh Sát Âu Lạc",
        en: "Au Lac Mountain Cavalry Scout",
      },
      subtitle: {
        vi: "Cơ động phản kích • Khắc chế Cung Thủ (1,85×) & Công Binh Đuốc",
        en: "Rapid Flanker • Counters Enemy Archers (1.85×) & Torch Sappers",
      },
      summary: {
        vi: "Chiến mã vùng núi Bắc Bộ nhỏ gọn, tốc độ cao, chuyên vòng cánh tập kích tiêu diệt Cung/Nỏ thủ địch và đuổi bắt Công Binh Đuốc.",
        en: "Nimble northern highland horses and light lancers built for rapid flanking strikes against enemy archers and torch sappers.",
      },
      history: {
        vi: "Ngựa núi Tây Âu nổi tiếng bền bỉ trên địa hình gò đồi trung du và bờ đê hẹp quanh Cổ Loa.",
        en: "Tay Au highland ponies were prized for agility across rolling hills and narrow delta dykes around Co Loa.",
      },
      architecture: {
        vi: "Kỵ sĩ mặc giáp nhẹ cơ động, mang giáo ngắn và tù và sừng báo động hướng giặc.",
        en: "Lightly armored rider armed with a short lance and a scouting signal horn.",
      },
      tactics: {
        vi: "Dùng Kỵ Binh đánh tạt sườn tuyến sau của địch (1,85× vào Cung Thủ), nhưng tuyệt đối tránh lao thẳng vào Bộ Binh Giáo địch (chỉ gây 0,55×).",
        en: "Flank enemy backlines to wipe out Archers (1.85×), but pull back from enemy Spearmen (0.55× penalty).",
      },
      stats: {
        hpL1L3: "135 / 205 / 300",
        dpsL1L3: "16.0 / 24.5 / 36.0",
        moveSpeed: "7.2 m/s",
      },
    },
    {
      id: "unit_aulac_drummer_buff",
      category: "units_aulac",
      iconId: "skill_bronze_drum_e",
      tags: ["drummer", "trong dong", "buff", "support", "aura", "aulac"],
      title: {
        vi: "Đội Trống Đồng Cổ Vũ",
        en: "Bronze Drum Support Corps",
      },
      subtitle: {
        vi: "Hỗ trợ sĩ khí • Tăng +20% tốc độ đánh và kháng choáng quanh trống đồng",
        en: "Morale Support • Grants +20% Attack Speed & Stagger Resistance Aura",
      },
      summary: {
        vi: "Hai võ sĩ khiêng và gõ trống đồng Đông Sơn theo nhịp ngũ cung chiến trận, khuếch đại tốc độ bắn nỏ và sức bền của toàn bộ đồng đội xung quanh.",
        en: "Two-warrior team carrying and beating a Dong Son bronze drum, amplifying reload speed and resilience for all nearby Au Lac forces.",
      },
      history: {
        vi: "Trống đồng không chỉ là nhạc khí lễ nghi mà còn là hiệu lệnh quân sự truyền tin xuyên màn sương chiến trường thời Hùng Vương – An Dương Vương.",
        en: "Bronze drums served as both sacred emblems and battlefield command instruments carrying rhythmic orders across foggy river valleys.",
      },
      architecture: {
        vi: "Trống đồng Ngọc Lũ thu nhỏ treo trên đòn gỗ sơn son, hai võ sĩ cầm dùi gỗ bọc da.",
        en: "Portable Ngoc Lu bronze drum slung on a lacquered timber pole, struck by two leather-wrapped mallets.",
      },
      tactics: {
        vi: "Đặt 1 Đội Trống Đồng ngay sau cụm Xạ Thủ & Giáo Đồng tại cửa chính để nâng tổng sát thương phòng tuyến lên hơn 20%.",
        en: "Position one Drummer team behind your main gate's spear-and-crossbow core to raise total defensive DPS by over 20%.",
      },
      stats: {
        hpL1L3: "110 / 165 / 240",
        auraRadius: "14.0 m",
        auraBonus: "+20% / +28% / +35% Attack Speed",
      },
    },
    {
      id: "unit_aulac_bannerman",
      category: "units_aulac",
      iconId: "unit_hero_an_duong_vuong",
      tags: ["bannerman", "hieu ky", "chim lac", "buff", "defense", "aulac"],
      title: {
        vi: "Hiệu Kỳ Thủ Chim Lạc",
        en: "Lac Bird Bannerman",
      },
      subtitle: {
        vi: "Cờ lệnh phòng thủ • Tăng giáp (+2/+4/+6) và hồi phục nhẹ cho tuyến đầu",
        en: "Defensive Standard • Grants Armor (+2/+4/+6) & Steady Regeneration",
      },
      summary: {
        vi: "Cầm đại kỳ sơn son thêu biểu tượng Chim Lạc vàng, giúp tuyến đầu Giáo Đồng và Rìu Chiến đứng vững trước mưa tên và đòn đánh nặng của quân Tần–Triệu.",
        en: "Bears the vermilion-and-gold Lac Bird standard, fortifying nearby Spearmen and Axemen with bonus armor and steady vitality recovery.",
      },
      history: {
        vi: "Cờ hiệu Chim Lạc là điểm quy tụ đội hình, giúp các cánh quân Lạc Việt giữ vững hàng ngũ trong những trận đánh đêm hỗn loạn.",
        en: "The Lac Bird standard acted as a rallying beacon that kept Lac Viet formations cohesive during chaotic night battles.",
      },
      architecture: {
        vi: "Cán cờ gỗ lim cao gắn mũi giáo đồng trên đỉnh, lá cờ đuôi nheo đỏ thẫm viền vàng.",
        en: "Tall ironwood pole topped with a bronze finial flying a crimson-and-gold swallowtail war banner.",
      },
      tactics: {
        vi: "Ghép cặp Hiệu Kỳ Thủ cùng Chiến Binh Rìu Chiến khi phản công ra ngoài cổng đánh Xe Công Thành để giảm thiểu thương vong từ Cung Thủ địch.",
        en: "Pair Bannermen with Axemen when sallying outside gates against Battering Rams to blunt incoming enemy arrow fire.",
      },
      stats: {
        hpL1L3: "130 / 195 / 285",
        auraRadius: "13.0 m",
        armorBonus: "+2 / +4 / +6 Armor",
      },
    },

    // =========================================================================
    // DANH MỤC 4: QUÂN XÂM LƯỢC TẦN–TRIỆU (units_enemy — đồng bộ PG01 & VO13..VO21)
    // =========================================================================
    {
      id: "enemy_qin_infantry",
      category: "units_enemy",
      iconId: "alert_enemy_land_wave",
      tags: ["enemy", "qin", "infantry", "bo binh", "qua", "kich", "halberd"],
      title: {
        vi: "Bộ Binh Giáo/Kích Quân Tần–Triệu",
        en: "Qin–Zhao Halberd Infantry",
      },
      subtitle: {
        vi: "Quân chủ lực đông đảo • Giáp phiến sắt đen, cầm qua/kích dài",
        en: "Rank-and-File Core • Black Lamellar Armor & Long Bronze-Iron Halberds",
      },
      summary: {
        vi: "Đội hình bộ binh tiêu chuẩn tiến đánh theo hàng ngũ chặt chẽ từ Đợt 1 đến Đợt 6, mạnh khi chống Kỵ Binh nhưng dễ bị Xạ Thủ Nỏ Liên Châu áp chế.",
        en: "Disciplined mainline infantry advancing in tight ranks across all 6 waves; dangerous to cavalry but vulnerable to Repeating Crossbow volleys.",
      },
      history: {
        vi: "Quân đội thời Tần và Nam Việt nổi tiếng với kỷ luật quân công nghiêm ngặt, trang bị giáp phiến đen buộc dây đỏ và vũ khí cán dài như Qua, Kích.",
        en: "Qin and Nanyue armies relied on strict military discipline, dark iron-leather lamellar cuirasses laced in crimson, and long polearms (Ge/Ji halberds).",
      },
      architecture: {
        vi: "Nhận diện ngay trên chiến trường nhờ tông sắt đen–đỏ sẫm (#2C303A, #5C2A35) và búi tóc nghiêng đặc trưng.",
        en: "Instantly readable on the battlefield via dark iron-crimson tones (#2C303A, #5C2A35) and distinctive side-knotted topknots.",
      },
      tactics: {
        vi: "Dùng Tháp Nỏ Liên Châu và Xạ Thủ Âu Lạc (1,6× sát thương vào bộ binh nhẹ) kết hợp Giáo Đồng giữ chân trước cổng.",
        en: "Shred advancing columns with Crossbow Towers and Repeating Crossbowmen (1.6× bonus) while Spearmen hold the chokepoint.",
      },
      stats: {
        hpL1L3: "110 / 165 / 240",
        dpsL1L3: "10.0 / 15.2 / 22.5",
        moveSpeed: "4.2 m/s",
      },
    },
    {
      id: "enemy_qin_shieldbearer",
      category: "units_enemy",
      iconId: "alert_enemy_land_wave",
      tags: ["enemy", "qin", "shield", "khien nang", "tank", "armor"],
      title: {
        vi: "Lính Khiên Nặng Quân Tần",
        en: "Qin Heavy Shieldbearer",
      },
      subtitle: {
        vi: "Tường sắt đi đầu • Giảm mạnh sát thương mũi tên bắn thẳng (0,45×)",
        en: "Mobile Iron Wall • Heavily Resists Frontal Arrows (0.45×)",
      },
      summary: {
        vi: "Mang khiên chữ nhật lớn bọc sắt che kín thân, đi tiên phong hứng hỏa lực Tháp Nỏ để mở đường cho Cung Thủ và Xe Công Thành phía sau.",
        en: "Wields a massive iron-bound rectangular tower shield, marching ahead to soak tower fire for trailing archers and battering rams.",
      },
      history: {
        vi: "Trong chiến thuật công thành cổ đại, đội lính thuẫn nặng đi đầu tạo 'mái che di động' chống mưa tên từ trên mặt thành bắn xuống.",
        en: "Ancient siege doctrine placed heavy shield squads in the vanguard to form a mobile roof against defending arrow volleys.",
      },
      architecture: {
        vi: "Khiên chữ nhật sắt đen viền thép lạnh, giáp ngực dày và đoản kiếm cận chiến.",
        en: "Heavy iron-trimmed rectangular shield, reinforced dark lamellar plates, and a short iron sword.",
      },
      tactics: {
        vi: "Đừng chỉ trông chờ Tháp Nỏ thường! Hãy tung Chiến Binh Rìu Chiến Đông Sơn (2,0×) hoặc kỹ năng Nỏ Thần [Q] (1,5× xuyên khiên) để phá vỡ đội hình này.",
        en: "Do not rely on un-upgraded towers alone! Counter with Dong Son Axemen (2.0×) or An Duong Vuong's Divine Crossbow [Q] (1.5× shield pierce).",
      },
      stats: {
        hpL1L3: "210 / 320 / 470",
        armorL1L3: "6 / 9 / 13",
        weakness: "Axemen (2.0×), Divine Crossbow [Q] (1.5×)",
      },
    },
    {
      id: "enemy_qin_archer",
      category: "units_enemy",
      iconId: "alert_enemy_land_wave",
      tags: ["enemy", "qin", "archer", "cung thu", "ranged", "vo15"],
      title: {
        vi: "Cung/Nỏ Thủ Quân Địch",
        en: "Qin–Zhao Longbow Archer",
      },
      subtitle: {
        vi: "Hỏa lực tầm xa địch (16,5–19,5m) • Giáp nhẹ sẫm màu, mũ vải buộc chóp",
        en: "Enemy Ranged Fire (16.5–19.5m) • Dark Light Armor & Cloth Cap",
      },
      summary: {
        vi: "Bắn tỉa quân thủ thành từ xa sau lưng Lính Khiên Nặng, có khả năng xuyên giáp nhẹ (AP 2–5) và gây áp lực lớn lên Giáo Đồng tuyến đầu.",
        en: "Snipes defenders from behind Shieldbearers with light armor penetration (AP 2–5), wearing down frontline Spearmen if left unchecked.",
      },
      history: {
        vi: "Cung và nỏ Tần được chế tác chuẩn hóa với lực kéo lớn, thường bố trí thành các hàng bắn luân phiên yểm trợ bộ binh tiến công.",
        en: "Standardized Qin bows and crossbows delivered high draw weight, firing rotating volleys to suppress wall defenders.",
      },
      architecture: {
        vi: "Giáp phiến nhẹ sẫm màu (#2C303A), mũ vải quân Tần buộc dải đỏ (#5C2A35), cầm cung dài cánh cong và đeo bao tên 5 mũi sau lưng.",
        en: "Dark light lamellar vest (#2C303A), crimson-tied cloth cap (#5C2A35), recurve longbow, and angled back quiver with feathered arrows.",
      },
      tactics: {
        vi: "Thả Kỵ Binh Trinh Sát Âu Lạc vòng cánh (1,85×) hoặc phản pháo bằng Xạ Thủ Nỏ Liên Châu (1,45×) để dập tắt nhanh tuyến cung thủ địch.",
        en: "Flank them with Au Lac Cavalry Scouts (1.85×) or outgun them with Repeating Crossbowmen (1.45×).",
      },
      stats: {
        hpL1L3: "85 / 130 / 190",
        dpsL1L3: "7.88 / 12.26 / 18.62",
        attackRange: "16.5m / 18.0m / 19.5m",
        moveSpeed: "4.0–4.3 m/s",
      },
    },
    {
      id: "enemy_qin_cavalry",
      category: "units_enemy",
      iconId: "alert_enemy_land_wave",
      tags: ["enemy", "qin", "cavalry", "ky binh", "fast", "flank"],
      title: {
        vi: "Kỵ Binh Giáp Sắt Quân Địch",
        en: "Qin Ironclad Cavalry",
      },
      subtitle: {
        vi: "Xung kích tốc độ cao • Chuyên đột kích Xạ Thủ (1,85×) và ruộng lúa",
        en: "High-Speed Shock Riders • Hunts Crossbowmen (1.85×) & Outer Farms",
      },
      summary: {
        vi: "Kỵ binh phương Bắc cưỡi chiến mã cao lớn mặc giáp đen, mở mũi đột kích tốc độ cao ở Đợt 2 và các đợt đánh gọng kìm nhằm xé toạc đội hình xạ thủ.",
        en: "Heavy northern riders on dark warhorses who spearhead Wave 2 pincer raids to overrun exposed archers and outer farms.",
      },
      history: {
        vi: "Kỵ binh cơ động là lợi thế đánh đồng bằng của quân phương Bắc, nhưng lại gặp bất lợi lớn trước hệ thống hào sâu và chông tre dày đặc của Cổ Loa.",
        en: "Mobile cavalry excelled on open northern plains but struggled severely against Co Loa's deep moats and dense bamboo stake fields.",
      },
      architecture: {
        vi: "Ngựa chiến tối màu bọc giáp cổ, kỵ binh mặc giáp phiến đen cầm kích kỵ dài.",
        en: "Dark armored warhorse carrying an ironclad rider armed with a long cavalry halberd.",
      },
      tactics: {
        vi: "Rải Bẫy Chông Tre trên đường dẫn vào cổng (2,4× sát thương lên kỵ binh) và đón đầu bằng Bộ Binh Giáo Đồng (2,2×).",
        en: "Plant Bamboo Stake Traps along approach lanes (2.4× vs cavalry) and intercept with Bronze Spearmen (2.2×).",
      },
      stats: {
        hpL1L3: "175 / 265 / 390",
        dpsL1L3: "16.5 / 25.0 / 37.0",
        weakness: "Stake Traps (2.4×), Spearmen (2.2×)",
      },
    },
    {
      id: "enemy_qin_sapper_torch",
      category: "units_enemy",
      iconId: "alert_enemy_land_wave",
      tags: ["enemy", "sapper", "torch", "cong binh", "duoc", "saboteur", "fire"],
      title: {
        vi: "Công Binh Đuốc Đốt Bẫy",
        en: "Torch Saboteur Sapper",
      },
      subtitle: {
        vi: "Phá hoại ban đêm • Gây 2,5× sát thương lên Bẫy Chông & Công trình gỗ",
        en: "Night Saboteur • Deals 2.5× Damage to Traps & Wooden Structures",
      },
      summary: {
        vi: "Toán lính cơ động cầm bó đuốc cháy rực và bình dầu, chuyên luồn lách trong Đợt 5 để đốt phá bẫy chông, lũy tre và các công trình kinh tế.",
        en: "Fast stealth sappers carrying blazing torches and oil flasks who slip in during Wave 5 to torch stake traps, bamboo walls, and timber buildings.",
      },
      history: {
        vi: "Chiến thuật hỏa công và gián điệp đêm thường được dùng để dọn sạch chướng ngại vật bằng tre gỗ trước khi đẩy tháp công thành áp sát.",
        en: "Nighttime arsonists and sappers cleared wooden obstacles and bamboo palisades ahead of heavy siege tower pushes.",
      },
      architecture: {
        vi: "Trang phục đen gọn nhẹ, khăn che mặt và ngọn đuốc phát sáng cam rực dễ nhận diện trong đêm.",
        en: "Slim dark garb, cloth mask, and a bright orange flame torch that stands out sharply in night lighting.",
      },
      tactics: {
        vi: "Ưu tiên hạ gục Công Binh Đuốc ngay khi chúng lọt vào tầm bắn Tháp Nỏ hoặc cho Kỵ Binh Trinh Sát chặn đánh sớm trước khi chúng kịp chạm bẫy.",
        en: "Focus-fire Torch Sappers immediately with Crossbow Towers or intercept them early with Cavalry Scouts before they reach your stakes.",
      },
      stats: {
        hpL1L3: "95 / 145 / 215",
        moveSpeed: "5.2 m/s",
        threatBonus: "2.5× vs Traps & Wood",
      },
    },
    {
      id: "enemy_qin_ram",
      category: "units_enemy",
      iconId: "alert_enemy_land_wave",
      tags: ["enemy", "ram", "xe cong thanh", "duc cong", "siege"],
      title: {
        vi: "Xe Công Thành Đục Cổng",
        en: "Iron-Headed Battering Ram",
      },
      subtitle: {
        vi: "Kẻ hủy diệt cổng thành • Gây 3,5× sát thương lên Cổng & Tường thành",
        en: "Gate Breaker • Deals 3.5× Damage to Gatehouses & Walls",
      },
      summary: {
        vi: "Khung gỗ mái che chống tên bọc da ướt với thanh gỗ đầu sắt nặng chuyên húc vỡ Cổng Thành Chồng Diêm từ Đợt 4 trở đi.",
        en: "Covered timber siege frame shielding a heavy iron-capped ram beam designed to smash Co Loa Gatehouses from Wave 4 onward.",
      },
      history: {
        vi: "Xung xa (xe đục cổng) là khí cụ công thành chủ lực của quân Tần–Hán khi đối mặt với những bức tường đất nện dày nhiều mét.",
        en: "Covered battering rams (Chongche) were the primary siege engine used to breach thick rammed-earth fortifications.",
      },
      architecture: {
        vi: "4 bánh xe gỗ bọc sắt, mái nghiêng che mưa tên và dầm gỗ lớn treo xích đầu bịt sắt.",
        en: "Four iron-rimmed wheels, sloped anti-arrow roof canopy, and a suspended iron-capped ramming beam.",
      },
      tactics: {
        vi: "Mái che chống tên rất tốt — đừng chỉ bắn tên! Hãy điều Voi Chiến (2,25×) hoặc Chiến Binh Rìu Chiến (1,9×) ra đập nát xe trước khi nó húc tới cú thứ 3.",
        en: "Its roof shrugs off light arrows—sally out with War Elephants (2.25×) or Dong Son Axemen (1.9×) to shatter it before it breaches the gate.",
      },
      stats: {
        hpL1L3: "480 / 740 / 1100",
        fortificationBonus: "3.5× vs Gatehouses & Walls",
        weakness: "War Elephants (2.25×), Axemen (1.9×)",
      },
    },
    {
      id: "enemy_qin_siege_tower",
      category: "units_enemy",
      iconId: "alert_enemy_land_wave",
      tags: ["enemy", "siege tower", "thap cong thanh", "3 tang", "siege"],
      title: {
        vi: "Tháp Công Thành Gỗ 3 Tầng",
        en: "3-Story Wooden Siege Tower",
      },
      subtitle: {
        vi: "Khí giới công thành hạng nặng • Thả cầu vượt tường & bắn yểm trợ từ trên cao",
        en: "Heavy Siege Engine • Drops Boarding Bridge Over Ramparts & Fires Volley",
      },
      summary: {
        vi: "Tháp gỗ khổng lồ 3 tầng tiến chậm nhưng cực kỳ lì đòn, vừa bắn tên áp chế mặt thành vừa thả cầu đổ bộ binh vượt qua tuyến tường ngoại.",
        en: "Towering 3-story timber siege engine that slowly grinds forward while suppressing ramparts with arrows and deploying boarding bridges.",
      },
      history: {
        vi: "Lâm xa (tháp công thành di động) được dùng trong những trận vây hãm dài ngày để ngang bằng độ cao 6–10m của thành đất.",
        en: "Mobile siege towers (Linche) matched the 6–10m height of earthen walls during prolonged fort sieges.",
      },
      architecture: {
        vi: "Kết cấu giàn gỗ sẫm 3 tầng có cầu thả mặt trước và 4 bánh xe công thành cỡ đại.",
        en: "Three-tier dark timber frame with a hinged front drawbridge and four massive siege wheels.",
      },
      tactics: {
        vi: "Dồn hỏa lực Voi Chiến (2,25×), Chiến Binh Rìu Chiến (1,9×) và kỹ năng Nỏ Thần [Q] tập trung bắn hạ từng tháp ngay khi nó áp sát Thành Ngoại.",
        en: "Focus War Elephants (2.25×), Axemen (1.9×), and Divine Crossbow [Q] to topple each tower before it docks against the Outer Ring.",
      },
      stats: {
        hpL1L3: "620 / 950 / 1420",
        moveSpeed: "2.1 m/s",
        weakness: "War Elephants (2.25×), Axemen (1.9×)",
      },
    },
    {
      id: "enemy_qin_assault_boat",
      category: "units_enemy",
      iconId: "alert_enemy_river_raid",
      tags: ["enemy", "boat", "thuyen do bo", "hoang giang", "naval", "river"],
      title: {
        vi: "Thuyền Đổ Bộ Sông Hoàng Giang",
        en: "Hoang Giang Enemy Assault Boat",
      },
      subtitle: {
        vi: "Mũi tiến công đường thủy • Vượt sông Hoàng Giang đánh thẳng vào hậu phương",
        en: "Amphibious Raider • Sails Up Hoang Giang to Strike Rear Defenses",
      },
      summary: {
        vi: "Thuyền chiến mũi vuông bọc tấm chắn gỗ chở toán bộ binh và cung thủ đổ bộ bất ngờ vào Bến Thuyền từ Đợt 3 và Đợt 6.",
        en: "Broad-prowed armored landing boat carrying infantry and archers to storm the River Dock during Waves 3 and 6.",
      },
      history: {
        vi: "Trong chiến dịch đánh xuống phương Nam, quân Tần–Triệu buộc phải đóng đội thuyền sông lớn để vượt hệ thống sông ngòi chằng chịt của đồng bằng Bắc Bộ.",
        en: "Northern campaigns into the delta required river fleets to navigate the Red River basin's dense waterways.",
      },
      architecture: {
        vi: "Thân thuyền gỗ tối màu, ván chắn tên hai mạn và lá cờ chiến đỏ thẫm.",
        en: "Dark timber hull fitted with side arrow-shields and a crimson war pennant.",
      },
      tactics: {
        vi: "Đánh chìm trên mặt nước bằng Chiến Thuyền Mũi Cong Âu Lạc (1,65×) kết hợp Bẫy Cọc Gỗ Ngầm (2,4×) — nếu chìm trên sông, toàn bộ quân trên thuyền sẽ bị tiêu diệt!",
        en: "Sink them mid-river with Dong Son Warboats (1.65×) and Submerged Stake Traps (2.4×)—sinking a boat eliminates its embarked troops before landing!",
      },
      stats: {
        hpL1L3: "280 / 430 / 640",
        weakness: "Submerged Stakes (2.4×), Warboats (1.65×)",
      },
    },
    {
      id: "enemy_qin_general_boss",
      category: "units_enemy",
      iconId: "alert_enemy_land_wave",
      tags: ["enemy", "boss", "chu tuong", "general", "wave 6", "trieu da"],
      title: {
        vi: "Chủ Tướng Quân Xâm Lược (Boss Đợt 6)",
        en: "Invading Supreme Commander (Wave 6 Boss)",
      },
      subtitle: {
        vi: "Thống soái chiến dịch Đợt 6 • Giáp trọng sắt–đỏ, cờ lệnh tăng sĩ khí toàn quân địch",
        en: "Wave 6 Campaign Boss • Heavy Iron-Crimson Armor & Enemy Morale Aura",
      },
      summary: {
        vi: "Xuất trận trong đêm tổng công Đợt 6 với lượng máu khổng lồ, hào quang tăng sát thương cho quân Tần–Triệu xung quanh và đòn quét kích uy lực lớn.",
        en: "Leads the final Wave 6 four-front siege with massive HP, a command aura buffing nearby invaders, and sweeping heavy halberd cleaves.",
      },
      history: {
        vi: "Tượng trưng cho bộ chỉ huy tối cao của đạo quân viễn chinh phương Bắc trong trận quyết chiến định đoạt vận mệnh thành Cổ Loa.",
        en: "Represents the supreme field command of the northern expeditionary army during the decisive siege of Co Loa.",
      },
      architecture: {
        vi: "Giáp trọng phiến sắt viền đỏ thẫm, áo choàng chiến dài, mũ trụ cao và thanh đại kích sắt lạnh.",
        en: "Heavy iron-plate cuirass laced in deep crimson, long war cloak, crested helm, and a towering cold-steel war halberd.",
      },
      tactics: {
        vi: "Dùng Voi Chiến và Hiệu Kỳ Thủ ghìm chân Chủ Tướng ngay trong tầm bắn chéo của cụm Tháp Nỏ L3 + Cao Lỗ, sau đó bật Trống Đồng [E] và dồn Nỏ Thần [Q] kết liễu.",
        en: "Pin the Boss with War Elephants and Bannermen inside overlapping L3 Crossbow Tower + Cao Lo crossfire, then pop Bronze Drum [E] and Divine Crossbow [Q].",
      },
      stats: {
        hpBoss: "2400",
        armorBoss: "14",
        dpsBoss: "68.0 (AoE Cleave)",
        aura: "+25% Enemy Damage (18m radius)",
      },
    },

    // =========================================================================
    // DANH MỤC 5: 6 ĐỢT CHIẾN DỊCH & KHẮC CHẾ (tactics_waves — đồng bộ PG03)
    // =========================================================================
    {
      id: "wave_01_northern_vanguard",
      category: "tactics_waves",
      iconId: "alert_enemy_land_wave",
      tags: ["wave 1", "dot 1", "north", "bac", "vanguard", "campaign"],
      title: {
        vi: "Đợt 1: Quân Trinh Sát Biên Viễn Phương Bắc",
        en: "Wave 1: Northern Frontier Scouting Vanguard",
      },
      subtitle: {
        vi: "Hướng tấn công: Cửa Bắc • Lực lượng: Bộ Binh Giáo & Cung Thủ nhẹ",
        en: "Attack Axis: North Gate • Forces: Light Halberd Infantry & Archers",
      },
      summary: {
        vi: "Đợt thăm dò đầu tiên từ trục Bắc giúp người chơi làm quen nhịp xây dựng Ban Ngày và thử nghiệm tầm bắn của Tháp Nỏ Liên Châu L1.",
        en: "Opening northern probe introducing the Day-building rhythm and testing your first L1 Repeating Crossbow Towers.",
      },
      history: {
        vi: "Các toán tiên phong thường tiến xuống từ vùng núi phía Bắc để dò xét bố phòng Thành Ngoại Cổ Loa.",
        en: "Northern vanguard detachments first probed the approaches to Co Loa's Outer Rampart.",
      },
      architecture: {
        vi: "Quân địch đi dọc tuyến Bắc tiến vào Cửa Bắc Thành Ngoại (r=105m).",
        en: "Enemies march along the Northern Corridor directly toward the Outer North Gate (r=105m).",
      },
      tactics: {
        vi: "Xây 1 Tháp Nỏ cạnh Cửa Bắc, 1 Doanh Trại sinh Giáo Đồng, và đầu tư phần tài nguyên còn lại vào Ruộng Lúa + Lò Đúc Đồng.",
        en: "Place 1 Crossbow Tower by the North Gate, train Spearmen from a Barracks, and invest remaining funds into Rice Paddies and a Bronze Foundry.",
      },
      stats: {
        axes: "North",
        difficulty: "1 / 6 (Opening)",
        keyThreat: "Qin Infantry & Archers",
      },
    },
    {
      id: "wave_02_ne_pincer",
      category: "tactics_waves",
      iconId: "alert_enemy_land_wave",
      tags: ["wave 2", "dot 2", "north", "east", "cavalry", "pincer", "campaign"],
      title: {
        vi: "Đợt 2: Kỵ Binh & Cung Thủ Gọng Kìm Bắc – Đông",
        en: "Wave 2: North-East Cavalry & Archer Pincer",
      },
      subtitle: {
        vi: "Hướng tấn công: Bắc + Đông • Mối đe dọa mới: Kỵ Binh Giáp Sắt",
        en: "Attack Axes: North + East • New Threat: Ironclad Cavalry",
      },
      summary: {
        vi: "Quân địch chia hai mũi đánh gọng kìm Bắc và Đông, lần đầu tung Kỵ Binh Giáp Sắt lao nhanh vào ruộng lúa và tuyến xạ thủ.",
        en: "A two-pronged North and East pincer introducing fast Ironclad Cavalry aimed at flanking your archers and outer economy.",
      },
      history: {
        vi: "Kỵ binh phương Bắc tìm cách bao vây cắt đứt liên lạc giữa Cửa Bắc và Cửa Đông Thành Trung.",
        en: "Northern horsemen attempted to sever communications between the North and East approaches.",
      },
      architecture: {
        vi: "Cảnh báo mũi tên vàng trên Minimap (VO28) sẽ hiện rõ cả 2 trục Bắc và Đông từ giai đoạn Ban Ngày.",
        en: "Tactical Minimap (VO28) alerts preview both North and East ingress routes throughout the Day phase.",
      },
      tactics: {
        vi: "Đặt Bẫy Chông Tre chắn trục Đông (2,4× lên kỵ binh) và chia đôi Giáo Đồng giữ cả hai cửa (2,2× lên kỵ binh).",
        en: "Lay Bamboo Stakes along the East road (2.4× vs cavalry) and split Bronze Spearmen across both gates (2.2× vs cavalry).",
      },
      stats: {
        axes: "North + East",
        difficulty: "2 / 6",
        keyThreat: "Qin Ironclad Cavalry",
      },
    },
    {
      id: "wave_03_river_and_west",
      category: "tactics_waves",
      iconId: "alert_enemy_river_raid",
      tags: ["wave 3", "dot 3", "river", "west", "hoang giang", "amphibious", "campaign"],
      title: {
        vi: "Đợt 3: Thủy Quân Đổ Bộ Sông Hoàng Giang & Mặt Trận Tây Đạo",
        en: "Wave 3: Hoang Giang River Landing & Western Front",
      },
      subtitle: {
        vi: "Hướng tấn công: Sông Hoàng Giang + Tây • Mối đe dọa mới: Thuyền Đổ Bộ",
        en: "Attack Axes: Hoang Giang River + West • New Threat: Assault Boats",
      },
      summary: {
        vi: "Mở mặt trận thủy-bộ kết hợp: trong khi cánh Tây nghi binh kéo quân thủ thành ra ngoài, Thuyền Đổ Bộ theo sông Hoàng Giang đánh thẳng vào hậu phương.",
        en: "Launches an amphibious assault: while Western land troops tie down defenders, Enemy Assault Boats sail up the Hoang Giang into your rear.",
      },
      history: {
        vi: "Tái hiện các trận thủy chiến ác liệt tại cửa sông Hoàng Giang và thủy môn nối vào Đầm Cả.",
        en: "Recreates fierce riverine clashes along the Hoang Giang estuary and the Dam Ca watergate.",
      },
      architecture: {
        vi: "Tuyến sông đi từ Nam–Đông Nam ngược vào Bến Thuyền Cổ Loa.",
        en: "River lanes run from the South-Southeast straight into the Co Loa River Dock.",
      },
      tactics: {
        vi: "Bắt buộc có Bến Thuyền + tối thiểu 2 Chiến Thuyền Mũi Cong (1,65×) và Cọc Gỗ Ngầm (2,4×) ở cửa sông; đồng thời dựng Tháp Nỏ canh Cửa Tây.",
        en: "Field at least 2 Warboats (1.65×) and Submerged Stakes (2.4×) at the river bend while covering the West Gate with a Crossbow Tower.",
      },
      stats: {
        axes: "Hoang Giang River + West",
        difficulty: "3 / 6",
        keyThreat: "Enemy Assault Boats",
      },
    },
    {
      id: "wave_04_heavy_shields_rams",
      category: "tactics_waves",
      iconId: "alert_enemy_land_wave",
      tags: ["wave 4", "dot 4", "shield", "ram", "siege", "trieu da", "campaign"],
      title: {
        vi: "Đợt 4: Thiết Giáp Khiên Nặng & Chiến Xa Đục Cổng Triệu Đà",
        en: "Wave 4: Heavy Ironclad Shields & Zhao Tuo's Battering Rams",
      },
      subtitle: {
        vi: "Hướng tấn công: Bắc + Tây + Đông • Mối đe dọa mới: Lính Khiên Nặng & Xe Đục Cổng",
        en: "Attack Axes: North + West + East • New Threats: Heavy Shields & Battering Rams",
      },
      summary: {
        vi: "Bước ngoặt công thành: đội hình Lính Khiên Nặng đi đầu chắn mưa tên cho Xe Công Thành lao thẳng vào húc vỡ Cổng Thành Chồng Diêm.",
        en: "A major siege escalation: Ironclad Shieldbearers march ahead to shield Battering Rams targeting your Gatehouses.",
      },
      history: {
        vi: "Quân Triệu Đà tăng cường trọng binh và xung xa nhằm phá vỡ vòng Thành Ngoại kiên cố.",
        en: "Zhao Tuo deployed heavy shock troops and covered rams to punch through the Outer Rampart.",
      },
      architecture: {
        vi: "Yêu cầu nâng cấp Xưởng Tên Đồng L2 và Doanh Trại L2 để có Chiến Binh Rìu Chiến trước khi đêm xuống.",
        en: "Requires an L2 Arrow Workshop and L2 Barracks for Dong Son Axemen before nightfall.",
      },
      tactics: {
        vi: "Cho Chiến Binh Rìu Chiến (2,0× Khiên / 1,9× Xe) lao ra cắt đứt đoàn Xe Công Thành; dùng Nỏ Thần [Q] bắn xuyên thẳng hàng Lính Khiên Nặng.",
        en: "Sally out with Dong Son Axemen (2.0× vs Shields / 1.9× vs Rams) and fire Divine Crossbow [Q] lengthwise through Shield columns.",
      },
      stats: {
        axes: "North + West + East",
        difficulty: "4 / 6",
        keyThreat: "Heavy Shields & Battering Rams",
      },
    },
    {
      id: "wave_05_night_saboteurs_towers",
      category: "tactics_waves",
      iconId: "alert_enemy_land_wave",
      tags: ["wave 5", "dot 5", "sapper", "siege tower", "night", "campaign"],
      title: {
        vi: "Đợt 5: Đêm Gián Điệp & Tháp Công Thành Ba Mặt",
        en: "Wave 5: Night of Saboteurs & Three-Front Siege Towers",
      },
      subtitle: {
        vi: "Hướng tấn công: 3 Mặt Thành • Mối đe dọa mới: Công Binh Đuốc & Tháp Công Thành 3 Tầng",
        en: "Attack Axes: Three Fronts • New Threats: Torch Sappers & 3-Story Siege Towers",
      },
      summary: {
        vi: "Trận đánh đêm căng thẳng nhất trước màn chung kết: Công Binh Đuốc đột nhập đốt bẫy mở đường cho Tháp Công Thành 3 tầng áp sát ba mặt thành.",
        en: "An intense nocturnal assault where Torch Sappers race to burn traps ahead of lumbering 3-story Siege Towers on three fronts.",
      },
      history: {
        vi: "Lấy cảm hứng từ những đêm tập kích gián điệp và áp sát tường thành trong sử liệu chiến tranh Âu Lạc – Nam Việt.",
        en: "Inspired by historical night raids and siege-tower escalades during the Au Lac–Nanyue conflict.",
      },
      architecture: {
        vi: "Ánh đuốc cam rực trong ánh sáng đêm chàm sẫm giúp người chơi phát hiện sớm hướng luồn của Công Binh.",
        en: "Bright orange torchlight against deep indigo night lighting lets you spot infiltrating Sappers early.",
      },
      tactics: {
        vi: "Dùng Kỵ Binh Trinh Sát săn Công Binh Đuốc, tung Voi Chiến (2,25× lên khí giới công thành) quật đổ Tháp Công Thành trước khi chúng thả cầu.",
        en: "Hunt Torch Sappers with Cavalry Scouts and commit War Elephants (2.25× vs siege engines) to smash Siege Towers before they drop bridges.",
      },
      stats: {
        axes: "North + East + West",
        difficulty: "5 / 6",
        keyThreat: "Torch Sappers & Siege Towers",
      },
    },
    {
      id: "wave_06_grand_siege_boss",
      category: "tactics_waves",
      iconId: "skill_magic_crossbow_q",
      tags: ["wave 6", "dot 6", "boss", "grand battle", "four front", "finale", "campaign"],
      title: {
        vi: "Đợt 6: Đại Chiến Bảo Vệ Cổ Loa — Tứ Diện Tổng Công & Chủ Tướng",
        en: "Wave 6: Grand Battle for Co Loa — Four-Front Siege & Boss",
      },
      subtitle: {
        vi: "Tất cả 4 Mặt (Bắc–Đông–Tây–Sông Hoàng Giang) • Chủ Tướng Xuất Trận",
        en: "All 4 Fronts (North–East–West–Hoang Giang) • Boss Commander Arrives",
      },
      summary: {
        vi: "Trận tổng công kích toàn lực từ cả 3 hướng bộ lẫn sông Hoàng Giang, với sự xuất hiện của Chủ Tướng Quân Xâm Lược cùng toàn bộ binh chủng tinh nhuệ.",
        en: "An all-out four-front climax combining land siege engines, river assault fleets, and the Invading Supreme Commander Boss.",
      },
      history: {
        vi: "Trận chiến quyết định bảo vệ Điện Ngự Triều Di Quy và giữ vững nền độc lập của nhà nước Âu Lạc.",
        en: "The decisive defense of the Ngu Trieu Di Quy Palace to secure Au Lac's sovereignty.",
      },
      architecture: {
        vi: "Huy động toàn bộ hệ thống phòng ngự 3 vòng thành xoắn ốc L3 cùng Điện An Dương Vương L3.",
        en: "Engages your entire L3 triple-ring defense network and L3 Royal Palace.",
      },
      tactics: {
        vi: "Giữ thủy quân chặn sông, kéo lực lượng cơ động (Voi Chiến, Rìu Chiến, Trống Đồng, Hiệu Kỳ Thủ) hợp cùng An Dương Vương & Cao Lỗ tiêu diệt Chủ Tướng trong tầm bắn chéo Tháp Nỏ L3.",
        en: "Hold the river with Warboats, then converge War Elephants, Axemen, Drummers, Bannermen, and both Heroes to burn down the Boss under L3 Crossbow Tower crossfire.",
      },
      stats: {
        axes: "All 4 Fronts (Land + River)",
        difficulty: "6 / 6 (Climax)",
        keyThreat: "Supreme Commander Boss + Full Combined Arms",
      },
    },
    {
      id: "tactic_active_skills_qe",
      category: "tactics_waves",
      iconId: "skill_bronze_drum_e",
      tags: ["skill", "ky nang", "q", "e", "no than", "trong dong", "cooldown"],
      title: {
        vi: "Kỹ Năng Chủ Động: Nỏ Thần [Q] & Trống Đồng [E]",
        en: "Active Hero Skills: Divine Crossbow [Q] & Bronze Drum [E]",
      },
      subtitle: {
        vi: "Hai tuyệt kỹ xoay chuyển cục diện chiến trường",
        en: "Two battlefield-turning active abilities",
      },
      summary: {
        vi: "Phím [Q] kích hoạt loạt tên Nỏ Thần xuyên thấu nhiều mục tiêu và xuyên Khiên Nặng (1,5×); phím [E] gióng Trống Đồng tăng tốc độ đánh & hồi sĩ khí toàn vùng.",
        en: "Press [Q] to unleash a piercing Divine Crossbow fan-volley that punches through Heavy Shields (1.5×); press [E] to sound the Bronze Drum for an area-wide attack speed and morale surge.",
      },
      history: {
        vi: "Kết tinh hai biểu tượng linh thiêng nhất của nền văn minh Âu Lạc: vũ khí Nỏ Thần Cao Lỗ và thanh âm hiệu lệnh Trống Đồng Đông Sơn.",
        en: "Embodies the two supreme symbols of Au Lac: Cao Lo's Divine Crossbow and the rallying thunder of the Dong Son Bronze Drum.",
      },
      architecture: {
        vi: "Kèm hiệu ứng tia sáng mũi tên đồng phát quang trong đêm (VO27) và vòng sóng âm ngũ cung (VO26).",
        en: "Paired with luminous bronze arrow trails at night (VO27) and pentatonic shockwave audio (VO26).",
      },
      tactics: {
        vi: "Bật Trống Đồng [E] trước khi tung Nỏ Thần [Q] ngay lúc đoàn Lính Khiên Nặng + Xe Công Thành dồn cục tại họng Cổng Thành để tối đa hóa sát thương.",
        en: "Trigger Bronze Drum [E] right before firing Divine Crossbow [Q] into dense gate chokepoints for maximum burst value.",
      },
      stats: {
        skillQ: "Divine Crossbow [Q] — Piercing Volley (1.5× vs Shield)",
        skillE: "Bronze Drum [E] — +35% Attack Speed & Morale Rally",
      },
    },

    // =========================================================================
    // DANH MỤC 6: THUẬT NGỮ VĂN HÓA ĐÔNG SƠN (glossary — cho khách Steam quốc tế)
    // =========================================================================
    {
      id: "glossary_no_lien_chau",
      category: "glossary",
      iconId: "skill_magic_crossbow_q",
      tags: ["glossary", "no lien chau", "linh quang than co", "repeating crossbow"],
      title: {
        vi: "Nỏ Liên Châu (Linh Quang Thần Cơ)",
        en: "No Lien Chau (Repeating Bronze Crossbow)",
      },
      subtitle: {
        vi: "Thuật ngữ vũ khí cổ Âu Lạc",
        en: "Ancient Au Lac Weaponry Term",
      },
      summary: {
        vi: "Loại nỏ bắn nhiều mũi tên đồng ba cạnh trong một lần kéo lẫy, sử sách ghi tên là 'Linh Quang Thần Cơ' do Tả tướng Cao Lỗ chế tạo tại Cổ Loa.",
        en: "An ancient repeating crossbow firing multiple bronze bolts per trigger pull, recorded in chronicles as 'Linh Quang Than Co' and crafted by General Cao Lo.",
      },
      history: {
        vi: "Sự kết hợp giữa lẫy đồng đúc chuẩn xác và kho hàng vạn mũi tên đồng ba cạnh Cầu Vực tạo nên huyền thoại 'một phát hạ hàng trăm giặc'.",
        en: "Precision-cast bronze triggers paired with tens of thousands of standardized Cau Vuc bronze bolts inspired legends of a single shot felling hundreds.",
      },
      architecture: {
        vi: "Gồm thân gỗ lim, cánh cung đàn hồi, hộp tiếp đạn nhiều rãnh và cụm lẫy bằng đồng thau.",
        en: "Ironwood stock, composite bow prod, multi-bolt groove magazine, and cast bronze trigger mechanism.",
      },
      tactics: {
        vi: "Linh hồn của hệ thống phòng thủ Cổ Loa — luôn ưu tiên nâng cấp Tháp Nỏ và Xưởng Tên Đồng.",
        en: "The backbone of Co Loa's defense—prioritize Crossbow Tower and Arrow Workshop upgrades.",
      },
      stats: {
        vietnameseTerm: "Nỏ Liên Châu / Linh Quang Thần Cơ",
        originEra: "3rd Century BCE",
      },
    },
    {
      id: "glossary_trong_dong_ngoc_lu",
      category: "glossary",
      iconId: "skill_bronze_drum_e",
      tags: ["glossary", "trong dong", "ngoc lu", "bronze drum", "dong son"],
      title: {
        vi: "Trống Đồng Đông Sơn (Ngọc Lũ – Cổ Loa)",
        en: "Dong Son Bronze Drum (Ngoc Lu & Co Loa)",
      },
      subtitle: {
        vi: "Biểu tượng quyền lực, nhạc khí và hiệu lệnh quân sự Việt cổ",
        en: "Sacred Emblem of Sovereignty, Ritual & Battlefield Command",
      },
      summary: {
        vi: "Kiệt tác đúc đồng nguyên khối của người Việt cổ, mặt trống khắc ngôi sao mặt trời trung tâm cùng vòng tròn chim Lạc bay ngược chiều kim đồng hồ.",
        en: "Masterwork single-piece cast bronze drums adorned with a central sunburst star and counter-clockwise rings of flying Lac Birds.",
      },
      history: {
        vi: "Trống đồng Cổ Loa (phát hiện năm 1982 tại Mả Tre) là hiện vật tiêu biểu khẳng định vị thế kinh đô chính trị – văn hóa của Âu Lạc.",
        en: "The Co Loa bronze drum (unearthed at Ma Tre in 1982) anchors the capital's status as a major Bronze Age political center.",
      },
      architecture: {
        vi: "Gồm mặt trống, tang trống phình tròn, thân eo thon và chân đế loe vững chãi, tạo âm vang trầm hùng.",
        en: "Flat tympanum, bulbous upper mantle, tapered waist, and flared foot designed for deep acoustic resonance.",
      },
      tactics: {
        vi: "Tận dụng âm trống của Đội Trống Đồng và kỹ năng [E] để giữ nhịp bắn liên tục trong các đợt cao điểm.",
        en: "Leverage Drummer units and the [E] skill to sustain peak volley rates during siege climaxes.",
      },
      stats: {
        vietnameseTerm: "Trống Đồng Đông Sơn",
        motif: "Sunburst Star & Lac Birds",
      },
    },
    {
      id: "glossary_chim_lac",
      category: "glossary",
      iconId: "unit_hero_an_duong_vuong",
      tags: ["glossary", "chim lac", "lac bird", "totem", "symbol"],
      title: {
        vi: "Chim Lạc — Vật Tổ & Biểu Tượng Âu Lạc",
        en: "Chim Lac — Mythic Totem Bird of Au Lac",
      },
      subtitle: {
        vi: "Họa tiết đặc trưng trên nóc Điện, mũi Chiến Thuyền và cờ lệnh",
        en: "Signature Motif on Palace Roofs, Warboat Prows & Standards",
      },
      summary: {
        vi: "Loài chim mỏ dài, đuôi xòe sải cánh bay vút khắc trên trống đồng Đông Sơn, tượng trưng cho khát vọng vươn lên và tinh thần tự chủ của người Lạc Việt.",
        en: "The long-billed, soaring mythic bird engraved across Dong Son bronze drums, symbolizing sovereignty, resilience, and skyward aspiration.",
      },
      history: {
        vi: "Chim Lạc xuất hiện xuyên suốt từ văn hóa Văn Lang đến Âu Lạc, gắn với danh xưng Lạc Việt, Lạc Hầu, Lạc Tướng.",
        en: "The Lac Bird spans both Van Lang and Au Lac eras, echoed in the titles Lac Viet, Lac Hau, and Lac Tuong.",
      },
      architecture: {
        vi: "Trong game, biểu tượng Chim Lạc mạ vàng đồng giúp người chơi phân biệt tức thì công trình và đơn vị Âu Lạc với quân Tần–Triệu.",
        en: "In-game, golden-bronze Lac Bird motifs immediately distinguish Au Lac buildings and troops from dark iron-crimson invaders.",
      },
      tactics: {
        vi: "Quan sát cờ Chim Lạc của Hiệu Kỳ Thủ trên chiến trường để biết khu vực đang được cộng giáp phòng thủ.",
        en: "Track the glowing Lac Bird Banner on the battlefield to spot active armor-buff zones.",
      },
      stats: {
        vietnameseTerm: "Chim Lạc",
        visualSignature: "Gold-Bronze (#D9A738) on Lacquer Red (#B33228)",
      },
    },
    {
      id: "glossary_chong_diem_architecture",
      category: "glossary",
      iconId: "bld_gatehouse",
      tags: ["glossary", "chong diem", "mai cong", "architecture", "vietnamese"],
      title: {
        vi: "Kiến Trúc Mái Cong Thuyền & Cổng Chồng Diêm",
        en: "Boat-Curved Roofs & Chong Diem Double-Eaved Gates",
      },
      subtitle: {
        vi: "Bản sắc kiến trúc gỗ truyền thống Việt Nam",
        en: "Signature Traditional Vietnamese Timber Architecture",
      },
      summary: {
        vi: "Mái nhà uốn cong vút hai đầu như mũi thuyền Đông Sơn kết hợp kết cấu 2 tầng mái chồng lên nhau (chồng diêm) giúp thoát mưa nhiệt đới và tạo dáng uy nghi.",
        en: "Sweeping boat-shaped roof eaves paired with stacked double-tier pavilions (Chong Diem) that shed tropical monsoon rain while projecting regal height.",
      },
      history: {
        vi: "Bắt nguồn từ nhà sàn mái thuyền thời Đông Sơn, kiểu dáng mái cong tiếp tục trở thành mạch nguồn xuyên suốt kiến trúc đình, chùa và cung điện Việt Nam hàng nghìn năm sau.",
        en: "Rooted in Dong Son stilt-house forms, curved boat-eave roofs became a defining thread of Vietnamese communal halls and palaces for millennia.",
      },
      architecture: {
        vi: "Khung gỗ lim mộng chốt không cần đinh sắt, đầu đao cong nhẹ hướng lên trời.",
        en: "Mortise-and-tenon ironwood joinery with gracefully upturned corner eaves.",
      },
      tactics: {
        vi: "Nhận diện cấp độ công trình (L1 → L3) ngay bằng mắt thường: càng lên cấp cao, mái càng mở rộng từ tranh sang ngói đỏ và chồng diêm thếp vàng.",
        en: "Read building tiers (L1 → L3) at a glance: upgrades visually progress from thatch to terracotta tiles and gilded double eaves.",
      },
      stats: {
        vietnameseTerm: "Mái Cong Thuyền / Chồng Diêm",
        material: "Ironwood, Thatch, Terracotta Tile",
      },
    },
  ];

  // ---------------------------------------------------------------------------
  // 6. BẢNG TRA CỨU KHẮC CHẾ NHANH THEO ĐƠN VỊ ĐỊCH
  // ---------------------------------------------------------------------------
  var ENEMY_COUNTER_GUIDE = Object.freeze({
    enemy_qin_infantry: {
      recommendedCounters: ["unit_aulac_crossbowman", "bld_crossbow_tower", "unit_aulac_war_elephant"],
      multipliers: [
        { key: "CROSSBOW_BOLT_VS_INFANTRY_LIGHT", value: COUNTER_MATRIX.CROSSBOW_BOLT_VS_INFANTRY_LIGHT },
        { key: "ELEPHANT_TRAMPLE_VS_INFANTRY", value: COUNTER_MATRIX.ELEPHANT_TRAMPLE_VS_INFANTRY },
      ],
      tip: {
        vi: "Dùng Giáo Đồng chặn cửa và xả hỏa lực Nỏ Liên Châu (1,6×) hoặc Voi Chiến giẫm lan (1,75×).",
        en: "Hold the choke with Spearmen and shred ranks with Repeating Crossbows (1.6×) or War Elephant trample (1.75×).",
      },
    },
    enemy_qin_shieldbearer: {
      recommendedCounters: ["unit_aulac_axeman", "char_hero_an_duong_vuong", "bld_armory_siege_workshop"],
      multipliers: [
        { key: "AXE_DONGSON_VS_SHIELD", value: COUNTER_MATRIX.AXE_DONGSON_VS_SHIELD },
        { key: "DIVINE_CROSSBOW_PIERCE_VS_SHIELD", value: COUNTER_MATRIX.DIVINE_CROSSBOW_PIERCE_VS_SHIELD },
      ],
      tip: {
        vi: "Phá khiên bằng Chiến Binh Rìu Chiến Đông Sơn (2,0×) hoặc kỹ năng Nỏ Thần [Q] (1,5×); nâng Xưởng Tên Đồng L2.",
        en: "Crack iron shields using Dong Son Axemen (2.0×) or Divine Crossbow [Q] (1.5×); upgrade the Arrow Workshop to L2.",
      },
    },
    enemy_qin_archer: {
      recommendedCounters: ["unit_aulac_cavalry_scout", "unit_aulac_crossbowman"],
      multipliers: [
        { key: "CAVALRY_VS_RANGED", value: COUNTER_MATRIX.CAVALRY_VS_RANGED },
        { key: "CROSSBOW_BOLT_VS_RANGED", value: COUNTER_MATRIX.CROSSBOW_BOLT_VS_RANGED },
      ],
      tip: {
        vi: "Cho Kỵ Binh Trinh Sát bọc hậu (1,85×) hoặc phản bắn bằng Xạ Thủ Nỏ Liên Châu (1,45×).",
        en: "Flank with Cavalry Scouts (1.85×) or out-volley with Repeating Crossbowmen (1.45×).",
      },
    },
    enemy_qin_cavalry: {
      recommendedCounters: ["unit_aulac_spearman", "bld_gatehouse"],
      multipliers: [
        { key: "STAKE_TRAP_VS_CAVALRY_AND_BOAT", value: COUNTER_MATRIX.STAKE_TRAP_VS_CAVALRY_AND_BOAT },
        { key: "SPEAR_VS_CAVALRY", value: COUNTER_MATRIX.SPEAR_VS_CAVALRY },
      ],
      tip: {
        vi: "Rải Bẫy Chông Tre (2,4×) và chặn đầu bằng Bộ Binh Giáo Đồng (2,2×).",
        en: "Plant Bamboo Stake Traps (2.4×) and brace with Bronze Spearmen (2.2×).",
      },
    },
    enemy_qin_sapper_torch: {
      recommendedCounters: ["unit_aulac_cavalry_scout", "bld_crossbow_tower", "char_hero_cao_lo"],
      multipliers: [
        { key: "CROSSBOW_BOLT_VS_INFANTRY_LIGHT", value: COUNTER_MATRIX.CROSSBOW_BOLT_VS_INFANTRY_LIGHT },
      ],
      tip: {
        vi: "Bắn tỉa sớm bằng Cao Lỗ và Tháp Nỏ trước khi chúng kịp đốt bẫy (2,5× vào công trình gỗ/bẫy).",
        en: "Snipe early with Cao Lo and Crossbow Towers before they torch traps (2.5× bonus vs traps/wood).",
      },
    },
    enemy_qin_ram: {
      recommendedCounters: ["unit_aulac_war_elephant", "unit_aulac_axeman"],
      multipliers: [
        { key: "ELEPHANT_VS_SIEGE_ENGINE", value: COUNTER_MATRIX.ELEPHANT_VS_SIEGE_ENGINE },
        { key: "AXE_DONGSON_VS_SIEGE_ENGINE", value: COUNTER_MATRIX.AXE_DONGSON_VS_SIEGE_ENGINE },
      ],
      tip: {
        vi: "Lao ra đập vỡ xe bằng Voi Chiến (2,25×) và Chiến Binh Rìu Chiến (1,9×) trước khi nó húc Cổng Thành (3,5×).",
        en: "Smash rams outside the gate with War Elephants (2.25×) and Axemen (1.9×) before they deal 3.5× gate damage.",
      },
    },
    enemy_qin_siege_tower: {
      recommendedCounters: ["unit_aulac_war_elephant", "unit_aulac_axeman", "char_hero_an_duong_vuong"],
      multipliers: [
        { key: "ELEPHANT_VS_SIEGE_ENGINE", value: COUNTER_MATRIX.ELEPHANT_VS_SIEGE_ENGINE },
        { key: "AXE_DONGSON_VS_SIEGE_ENGINE", value: COUNTER_MATRIX.AXE_DONGSON_VS_SIEGE_ENGINE },
      ],
      tip: {
        vi: "Tập trung Voi Chiến (2,25×), Rìu Chiến (1,9×) và Nỏ Thần [Q] đánh sập tháp trước khi cầu thả chạm tường.",
        en: "Focus War Elephants (2.25×), Axemen (1.9×), and Divine Crossbow [Q] before the boarding bridge drops.",
      },
    },
    enemy_qin_assault_boat: {
      recommendedCounters: ["unit_aulac_warboat", "bld_river_dock"],
      multipliers: [
        { key: "STAKE_TRAP_VS_CAVALRY_AND_BOAT", value: COUNTER_MATRIX.STAKE_TRAP_VS_CAVALRY_AND_BOAT },
        { key: "WARBOAT_VS_ASSAULT_BOAT", value: COUNTER_MATRIX.WARBOAT_VS_ASSAULT_BOAT },
      ],
      tip: {
        vi: "Đánh chìm ngay trên sông Hoàng Giang bằng Cọc Gỗ Ngầm (2,4×) và Chiến Thuyền Mũi Cong (1,65×).",
        en: "Sink boats mid-river using Submerged Stakes (2.4×) and Dong Son Warboats (1.65×).",
      },
    },
    enemy_qin_general_boss: {
      recommendedCounters: [
        "unit_aulac_war_elephant",
        "unit_aulac_bannerman",
        "unit_aulac_drummer_buff",
        "char_hero_an_duong_vuong",
        "char_hero_cao_lo",
      ],
      multipliers: [
        { key: "DIVINE_CROSSBOW_PIERCE_VS_SHIELD", value: COUNTER_MATRIX.DIVINE_CROSSBOW_PIERCE_VS_SHIELD },
        { key: "AXE_DONGSON_VS_SHIELD", value: COUNTER_MATRIX.AXE_DONGSON_VS_SHIELD },
      ],
      tip: {
        vi: "Giữ chân Chủ Tướng bằng Voi Chiến + Hiệu Kỳ Thủ dưới tầm bắn chéo Tháp Nỏ L3, bật Trống Đồng [E] và dồn Nỏ Thần [Q].",
        en: "Pin the Boss with War Elephants + Bannermen under L3 Crossbow Tower crossfire, activate Bronze Drum [E], and burst with [Q].",
      },
    },
  });

  // ---------------------------------------------------------------------------
  // 7. HÀM HỖ TRỢ CHUẨN HÓA CHUỖI TIẾNG VIỆT (BỎ DẤU ĐỂ TÌM KIẾM NHANH)
  // ---------------------------------------------------------------------------
  function normalizeSearchText(str) {
    if (!str) return "";
    return String(str)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function pickLang(bilingualObj, lang) {
    if (bilingualObj == null) return "";
    if (typeof bilingualObj === "string") return bilingualObj;
    var code = lang === "en" ? "en" : "vi";
    return bilingualObj[code] || bilingualObj.vi || bilingualObj.en || "";
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatStatKey(key, lang) {
    var map = {
      period: { vi: "Niên đại", en: "Era" },
      coordinates: { vi: "Tọa độ lịch sử", en: "Coordinates" },
      earthworkVolume: { vi: "Khối lượng đất đắp", en: "Earthwork Volume" },
      outerRing: { vi: "Thành Ngoại", en: "Outer Ring" },
      middleRing: { vi: "Thành Trung", en: "Middle Ring" },
      innerRing: { vi: "Thành Nội", en: "Inner Ring" },
      cauVucFinds: { vi: "Di chỉ Cầu Vực", en: "Cau Vuc Hoard" },
      maTreFinds: { vi: "Di chỉ Mả Tre", en: "Ma Tre Hoard" },
      moatWidth: { vi: "Bề rộng hào nước", en: "Moat Width" },
      riverFront: { vi: "Hướng sông", en: "River Sector" },
      playableHeroes: { vi: "Tướng điều khiển", en: "Playable Heroes" },
      antagonistForce: { vi: "Phe địch", en: "Opposing Force" },
      footprint: { vi: "Diện tích chiếm đất", en: "Footprint" },
      hpL1L3: { vi: "Máu (L1 / L2 / L3)", en: "HP (L1 / L2 / L3)" },
      upgradeCostL2: { vi: "Chi phí lên L2", en: "L2 Upgrade Cost" },
      upgradeCostL3: { vi: "Chi phí lên L3", en: "L3 Upgrade Cost" },
      populationBonus: { vi: "Dân số cộng thêm", en: "Population Cap" },
      ricePerDay: { vi: "Sản lượng Lúa/ngày", en: "Rice / Day" },
      bronzePerDay: { vi: "Sản lượng Đồng/ngày", en: "Bronze / Day" },
      woodPerDay: { vi: "Sản lượng Gỗ/ngày", en: "Wood / Day" },
      dailyBonus: { vi: "Thu nhập cơ bản", en: "Base Daily Income" },
      garrisonSlots: { vi: "Số đội đồn trú", en: "Garrison Squads" },
      gateVolleyDps: { vi: "Hỏa lực lầu cổng (DPS)", en: "Gatehouse Volley DPS" },
      rangeM: { vi: "Tầm bắn (L1–L3)", en: "Range (L1–L3)" },
      boltsPerVolley: { vi: "Số mũi tên / loạt", en: "Bolts / Volley" },
      globalBonus: { vi: "Thưởng toàn quân", en: "Army-Wide Bonus" },
      dpsL1L3: { vi: "Sát thương/giây (L1–L3)", en: "DPS (L1–L3)" },
      moveSpeed: { vi: "Tốc độ di chuyển", en: "Move Speed" },
      skills: { vi: "Kỹ năng chủ động", en: "Active Skills" },
      attackRange: { vi: "Tầm bắn", en: "Attack Range" },
      counterBonus: { vi: "Hệ số khắc chế", en: "Counter Bonus" },
      repairRate: { vi: "Tốc độ sửa chữa", en: "Repair Rate" },
      auraRadius: { vi: "Bán kính hào quang", en: "Aura Radius" },
      auraBonus: { vi: "Hiệu ứng hào quang", en: "Aura Effect" },
      armorBonus: { vi: "Giáp cộng thêm", en: "Armor Bonus" },
      armorL1L3: { vi: "Giáp (L1 / L2 / L3)", en: "Armor (L1 / L2 / L3)" },
      weakness: { vi: "Điểm yếu khắc chế", en: "Counter Weakness" },
      threatBonus: { vi: "Sát thương đặc biệt", en: "Special Threat" },
      fortificationBonus: { vi: "Phá công trình", en: "Fortification Bonus" },
      hpBoss: { vi: "Máu Chủ Tướng", en: "Boss HP" },
      armorBoss: { vi: "Giáp Chủ Tướng", en: "Boss Armor" },
      dpsBoss: { vi: "Sát thương Chủ Tướng", en: "Boss DPS" },
      aura: { vi: "Hào quang chỉ huy", en: "Command Aura" },
      axes: { vi: "Hướng tấn công", en: "Attack Axes" },
      difficulty: { vi: "Độ khó", en: "Difficulty" },
      keyThreat: { vi: "Mối đe dọa chính", en: "Primary Threat" },
      skillQ: { vi: "Phím [Q]", en: "Key [Q]" },
      skillE: { vi: "Phím [E]", en: "Key [E]" },
      vietnameseTerm: { vi: "Thuật ngữ tiếng Việt", en: "Vietnamese Term" },
      originEra: { vi: "Thời kỳ", en: "Origin Era" },
      motif: { vi: "Họa tiết đặc trưng", en: "Signature Motif" },
      visualSignature: { vi: "Nhận diện màu sắc", en: "Visual Signature" },
      material: { vi: "Chất liệu chính", en: "Primary Materials" },
    };
    return map[key] ? pickLang(map[key], lang) : key;
  }

  // ---------------------------------------------------------------------------
  // 8. LỚP LÕI BÁCH KHOA (CampaignCodexController)
  // ---------------------------------------------------------------------------
  function CampaignCodexController(options) {
    var opts = options || {};
    this._lang = opts.language === "en" ? "en" : "vi";
    this._isOpen = false;
    this._activeCategory = "all";
    this._activeEntryId = ENTRIES[0].id;
    this._searchQuery = "";
    this._listeners = {};
    this._iconSvgMap = {};
    this._unlockedSet = {};
    this._unlockAllByDefault = opts.unlockAllByDefault !== false;
    this._container = null;
    this._rootEl = null;
    this._styleEl = null;
    this._keydownHandler = null;

    // Index entries by ID & precompute bilingual search haystack
    this._entryById = {};
    this._searchIndex = {};
    for (var i = 0; i < ENTRIES.length; i++) {
      var e = ENTRIES[i];
      this._entryById[e.id] = e;
      if (this._unlockAllByDefault) {
        this._unlockedSet[e.id] = true;
      }
      var bag = [
        e.id,
        e.category,
        (e.tags || []).join(" "),
        e.title.vi,
        e.title.en,
        e.subtitle.vi,
        e.subtitle.en,
        e.summary.vi,
        e.summary.en,
        e.history.vi,
        e.history.en,
        e.tactics.vi,
        e.tactics.en,
      ].join(" ");
      this._searchIndex[e.id] = normalizeSearchText(bag);
    }
  }

  CampaignCodexController.prototype.on = function (eventName, callback) {
    if (typeof callback !== "function") return this;
    if (!this._listeners[eventName]) this._listeners[eventName] = [];
    this._listeners[eventName].push(callback);
    return this;
  };

  CampaignCodexController.prototype.off = function (eventName, callback) {
    var list = this._listeners[eventName];
    if (!list) return this;
    this._listeners[eventName] = list.filter(function (fn) {
      return fn !== callback;
    });
    return this;
  };

  CampaignCodexController.prototype._emit = function (eventName, payload) {
    var list = this._listeners[eventName];
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      try {
        list[i](payload);
      } catch (err) {
        if (typeof console !== "undefined" && console.warn) {
          console.warn("[SVKQ_CODEX] Listener error:", err);
        }
      }
    }
  };

  CampaignCodexController.prototype.getLanguage = function () {
    return this._lang;
  };

  CampaignCodexController.prototype.setLanguage = function (lang) {
    var next = lang === "en" ? "en" : "vi";
    if (this._lang === next) return this._lang;
    this._lang = next;
    this._emit("languageChange", { language: next });
    if (this._rootEl) this._renderUI();
    return this._lang;
  };

  CampaignCodexController.prototype.toggleLanguage = function () {
    return this.setLanguage(this._lang === "vi" ? "en" : "vi");
  };

  CampaignCodexController.prototype.bindIconRegistry = function (buildingIconsJson, unitIconsJson) {
    var self = this;
    function ingest(pack) {
      if (!pack) return;
      var list = Array.isArray(pack) ? pack : pack.icons || [];
      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (!item) continue;
        var key = item.id || item.icon_id || item.building_id || item.unit_id;
        var svg = item.svg || item.svg_markup || item.content || "";
        if (key && svg) {
          self._iconSvgMap[key] = svg;
        }
      }
    }
    ingest(buildingIconsJson);
    ingest(unitIconsJson);
    if (this._rootEl) this._renderUI();
    return Object.keys(this._iconSvgMap).length;
  };

  CampaignCodexController.prototype.markUnlocked = function (entryId) {
    if (!this._entryById[entryId]) return false;
    var wasUnlocked = Boolean(this._unlockedSet[entryId]);
    this._unlockedSet[entryId] = true;
    if (!wasUnlocked) {
      this._emit("unlock", { entryId: entryId, progress: this.getProgress() });
      if (this._rootEl) this._renderUI();
    }
    return true;
  };

  CampaignCodexController.prototype.isUnlocked = function (entryId) {
    return Boolean(this._unlockedSet[entryId]);
  };

  CampaignCodexController.prototype.getProgress = function () {
    var total = ENTRIES.length;
    var unlocked = 0;
    for (var i = 0; i < ENTRIES.length; i++) {
      if (this._unlockedSet[ENTRIES[i].id]) unlocked++;
    }
    return {
      unlocked: unlocked,
      total: total,
      percent: total > 0 ? Math.round((unlocked / total) * 100) : 0,
    };
  };

  CampaignCodexController.prototype._localizeEntry = function (raw, lang) {
    var l = lang === "en" ? "en" : lang === "vi" ? "vi" : this._lang;
    var counterInfo = ENEMY_COUNTER_GUIDE[raw.id] || null;
    return {
      id: raw.id,
      category: raw.category,
      iconId: raw.iconId,
      iconSvg: this._iconSvgMap[raw.iconId] || null,
      unlocked: this.isUnlocked(raw.id),
      tags: (raw.tags || []).slice(),
      title: pickLang(raw.title, l),
      subtitle: pickLang(raw.subtitle, l),
      summary: pickLang(raw.summary, l),
      history: pickLang(raw.history, l),
      architecture: pickLang(raw.architecture, l),
      tactics: pickLang(raw.tactics, l),
      stats: raw.stats ? Object.assign({}, raw.stats) : {},
      counterAdvice: counterInfo
        ? {
            recommendedCounters: counterInfo.recommendedCounters.slice(),
            multipliers: counterInfo.multipliers.slice(),
            tip: pickLang(counterInfo.tip, l),
          }
        : null,
    };
  };

  CampaignCodexController.prototype.getCategories = function (lang) {
    var l = lang === "en" ? "en" : lang === "vi" ? "vi" : this._lang;
    var counts = {};
    for (var i = 0; i < ENTRIES.length; i++) {
      var c = ENTRIES[i].category;
      counts[c] = (counts[c] || 0) + 1;
    }
    return CATEGORIES.map(function (cat) {
      return {
        id: cat.id,
        order: cat.order,
        iconId: cat.iconId,
        label: pickLang(cat.label, l),
        summary: pickLang(cat.summary, l),
        count: counts[cat.id] || 0,
      };
    });
  };

  CampaignCodexController.prototype.getAllEntries = function (lang) {
    var self = this;
    return ENTRIES.map(function (e) {
      return self._localizeEntry(e, lang);
    });
  };

  CampaignCodexController.prototype.getEntryById = function (entryId, lang) {
    var raw = this._entryById[entryId];
    return raw ? this._localizeEntry(raw, lang) : null;
  };

  CampaignCodexController.prototype.getEntriesByCategory = function (categoryId, lang) {
    var self = this;
    var filtered =
      !categoryId || categoryId === "all"
        ? ENTRIES
        : ENTRIES.filter(function (e) {
            return e.category === categoryId;
          });
    return filtered.map(function (e) {
      return self._localizeEntry(e, lang);
    });
  };

  CampaignCodexController.prototype.search = function (query, options) {
    var opts = options || {};
    var category = opts.category || "all";
    var lang = opts.lang || this._lang;
    var qNorm = normalizeSearchText(query);
    var tokens = qNorm ? qNorm.split(" ") : [];
    var self = this;

    var results = ENTRIES.filter(function (e) {
      if (category && category !== "all" && e.category !== category) return false;
      if (tokens.length === 0) return true;
      var hay = self._searchIndex[e.id] || "";
      for (var t = 0; t < tokens.length; t++) {
        if (hay.indexOf(tokens[t]) === -1) return false;
      }
      return true;
    });

    return results.map(function (e) {
      return self._localizeEntry(e, lang);
    });
  };

  CampaignCodexController.prototype.getCounterAdvice = function (enemyUnitId, lang) {
    var l = lang === "en" ? "en" : lang === "vi" ? "vi" : this._lang;
    var guide = ENEMY_COUNTER_GUIDE[enemyUnitId];
    if (!guide) return null;
    var self = this;
    return {
      enemyId: enemyUnitId,
      enemyTitle: self._entryById[enemyUnitId] ? pickLang(self._entryById[enemyUnitId].title, l) : enemyUnitId,
      recommendedCounters: guide.recommendedCounters.map(function (cid) {
        var entry = self._entryById[cid];
        return {
          id: cid,
          title: entry ? pickLang(entry.title, l) : cid,
          category: entry ? entry.category : "units_aulac",
        };
      }),
      multipliers: guide.multipliers.slice(),
      tip: pickLang(guide.tip, l),
    };
  };

  CampaignCodexController.prototype.getCounterMatrix = function () {
    return Object.assign({}, COUNTER_MATRIX);
  };

  CampaignCodexController.prototype.getStatsSummary = function () {
    var byCat = {};
    for (var i = 0; i < ENTRIES.length; i++) {
      var c = ENTRIES[i].category;
      byCat[c] = (byCat[c] || 0) + 1;
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      moduleId: MODULE_ID,
      language: this._lang,
      totalCategories: CATEGORIES.length,
      totalEntries: ENTRIES.length,
      entriesByCategory: byCat,
      progress: this.getProgress(),
      boundIcons: Object.keys(this._iconSvgMap).length,
    };
  };

  // ---------------------------------------------------------------------------
  // 9. GIAO DIỆN OVERLAY BÁCH KHOA (ZERO-DEPENDENCY DOM & CSS)
  // ---------------------------------------------------------------------------
  CampaignCodexController.prototype._injectStyles = function () {
    if (typeof document === "undefined") return;
    if (document.getElementById("svkq-codex-styles")) return;
    var style = document.createElement("style");
    style.id = "svkq-codex-styles";
    style.textContent = [
      ".svkq-codex-backdrop{position:fixed;inset:0;z-index:9600;background:rgba(14,11,9,0.78);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;padding:18px;font-family:'Segoe UI',system-ui,-apple-system,sans-serif;color:" + PALETTE.parchment + ";}",
      ".svkq-codex-backdrop.is-open{display:flex;}",
      ".svkq-codex-modal{width:min(1120px,96vw);height:min(760px,92vh);background:" + PALETTE.bgPanel + ";border:2px solid " + PALETTE.bronzeBright + ";border-radius:10px;box-shadow:0 24px 64px rgba(0,0,0,0.65);display:flex;flex-direction:column;overflow:hidden;}",
      ".svkq-codex-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;background:linear-gradient(90deg," + PALETTE.lacquerRed + " 0%,#4A1D18 55%," + PALETTE.bgDeep + " 100%);border-bottom:2px solid " + PALETTE.lacquerGold + ";}",
      ".svkq-codex-title-wrap h2{margin:0;font-size:19px;letter-spacing:0.3px;color:" + PALETTE.parchment + ";}",
      ".svkq-codex-title-wrap p{margin:3px 0 0;font-size:12.5px;color:#E2CFAF;opacity:0.92;}",
      ".svkq-codex-actions{display:flex;align-items:center;gap:8px;}",
      ".svkq-codex-btn{background:" + PALETTE.bgCard + ";color:" + PALETTE.parchment + ";border:1px solid " + PALETTE.bronzeBright + ";border-radius:6px;padding:6px 12px;font-size:12.5px;font-weight:600;cursor:pointer;transition:background .15s,border-color .15s;}",
      ".svkq-codex-btn:hover{background:" + PALETTE.bronzeDark + ";border-color:" + PALETTE.lacquerGold + ";}",
      ".svkq-codex-btn-lang{background:" + PALETTE.lacquerGold + ";color:#1B1510;border-color:" + PALETTE.parchment + ";}",
      ".svkq-codex-btn-lang:hover{background:#E8BC52;}",
      ".svkq-codex-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 18px;background:" + PALETTE.bgDeep + ";border-bottom:1px solid rgba(199,154,59,0.28);}",
      ".svkq-codex-search{flex:1 1 240px;background:#26201B;color:" + PALETTE.parchment + ";border:1px solid rgba(199,154,59,0.45);border-radius:6px;padding:7px 11px;font-size:13px;outline:none;}",
      ".svkq-codex-search:focus{border-color:" + PALETTE.lacquerGold + ";}",
      ".svkq-codex-tabs{display:flex;flex-wrap:wrap;gap:6px;}",
      ".svkq-codex-tab{background:#29221C;color:#D6C4A8;border:1px solid rgba(199,154,59,0.25);border-radius:16px;padding:5px 11px;font-size:12px;cursor:pointer;}",
      ".svkq-codex-tab.is-active{background:" + PALETTE.lacquerRed + ";color:" + PALETTE.parchment + ";border-color:" + PALETTE.lacquerGold + ";font-weight:600;}",
      ".svkq-codex-body{flex:1;min-height:0;display:grid;grid-template-columns:310px 1fr;}",
      ".svkq-codex-list{overflow-y:auto;border-right:1px solid rgba(199,154,59,0.25);background:#1C1814;padding:10px;}",
      ".svkq-codex-item{width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:7px;padding:9px 10px;margin-bottom:6px;cursor:pointer;color:" + PALETTE.parchment + ";display:flex;flex-direction:column;gap:2px;}",
      ".svkq-codex-item:hover{background:rgba(199,154,59,0.12);}",
      ".svkq-codex-item.is-selected{background:rgba(179,50,40,0.26);border-color:" + PALETTE.lacquerGold + ";}",
      ".svkq-codex-item-title{font-size:13.5px;font-weight:600;color:" + PALETTE.parchment + ";}",
      ".svkq-codex-item-sub{font-size:11.5px;color:#CBB99B;line-height:1.35;}",
      ".svkq-codex-detail{overflow-y:auto;padding:20px 24px;background:" + PALETTE.bgPanel + ";}",
      ".svkq-codex-detail h3{margin:0;font-size:21px;color:" + PALETTE.lacquerGold + ";}",
      ".svkq-codex-detail-sub{margin:4px 0 14px;font-size:13.5px;color:#DFCEB3;}",
      ".svkq-codex-summary{margin:0 0 16px;padding:12px 14px;background:" + PALETTE.bgCard + ";border-left:4px solid " + PALETTE.lacquerRed + ";border-radius:5px;font-size:13.5px;line-height:1.55;}",
      ".svkq-codex-section{margin-bottom:15px;}",
      ".svkq-codex-section h4{margin:0 0 6px;font-size:12.5px;text-transform:uppercase;letter-spacing:0.6px;color:" + PALETTE.bronzeBright + ";}",
      ".svkq-codex-section p{margin:0;font-size:13.5px;line-height:1.58;color:#EFE3CE;}",
      ".svkq-codex-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;margin-top:8px;}",
      ".svkq-codex-stat-box{background:" + PALETTE.bgCard + ";border:1px solid rgba(199,154,59,0.28);border-radius:6px;padding:8px 10px;}",
      ".svkq-codex-stat-k{font-size:11px;color:#C4B193;margin-bottom:2px;}",
      ".svkq-codex-stat-v{font-size:13px;font-weight:600;color:" + PALETTE.parchment + ";}",
      ".svkq-codex-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}",
      ".svkq-codex-chip{background:rgba(74,124,111,0.28);border:1px solid " + PALETTE.bronzePatina + ";color:#DDF5EC;border-radius:14px;padding:4px 10px;font-size:12px;cursor:pointer;}",
      ".svkq-codex-chip:hover{background:rgba(74,124,111,0.5);}",
      "@media (max-width:780px){.svkq-codex-body{grid-template-columns:1fr;grid-template-rows:220px 1fr;}.svkq-codex-list{border-right:none;border-bottom:1px solid rgba(199,154,59,0.25);}}",
    ].join("\n");
    document.head.appendChild(style);
    this._styleEl = style;
  };

  CampaignCodexController.prototype.mount = function (containerEl) {
    if (typeof document === "undefined") return false;
    this._injectStyles();
    this._container = containerEl || document.body;
    if (this._rootEl && this._rootEl.parentNode) {
      this._rootEl.parentNode.removeChild(this._rootEl);
    }

    var backdrop = document.createElement("div");
    backdrop.className = "svkq-codex-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    this._rootEl = backdrop;
    this._container.appendChild(backdrop);

    var self = this;
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) self.close();
    });

    if (!this._keydownHandler) {
      this._keydownHandler = function (ev) {
        if (!ev) return;
        var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : "";
        if (ev.key === "Escape" && self._isOpen) {
          self.close();
        } else if ((ev.key === "h" || ev.key === "H") && tag !== "input" && tag !== "textarea") {
          self.toggle();
        }
      };
      document.addEventListener("keydown", this._keydownHandler);
    }

    this._renderUI();
    return true;
  };

  CampaignCodexController.prototype.open = function (entryId) {
    if (entryId && this._entryById[entryId]) {
      this._activeEntryId = entryId;
      this._activeCategory = "all";
    }
    this._isOpen = true;
    if (this._rootEl) {
      this._rootEl.classList.add("is-open");
      this._renderUI();
    }
    this._emit("open", { entryId: this._activeEntryId });
    return true;
  };

  CampaignCodexController.prototype.close = function () {
    this._isOpen = false;
    if (this._rootEl) {
      this._rootEl.classList.remove("is-open");
    }
    this._emit("close", {});
    return true;
  };

  CampaignCodexController.prototype.toggle = function (entryId) {
    return this._isOpen ? this.close() : this.open(entryId);
  };

  CampaignCodexController.prototype._renderUI = function () {
    if (!this._rootEl) return;
    var l = this._lang;
    var cats = this.getCategories(l);
    var items = this.search(this._searchQuery, { category: this._activeCategory, lang: l });
    var activeEntry = null;
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === this._activeEntryId) {
        activeEntry = items[i];
        break;
      }
    }
    if (!activeEntry && items.length > 0) {
      activeEntry = items[0];
      this._activeEntryId = activeEntry.id;
    }

    var prog = this.getProgress();
    var tabsHtml =
      '<button type="button" class="svkq-codex-tab' +
      (this._activeCategory === "all" ? " is-active" : "") +
      '" data-cat="all">' +
      escapeHtml(pickLang(UI_STRINGS.allCategories, l)) +
      " (" +
      ENTRIES.length +
      ")</button>";

    for (var c = 0; c < cats.length; c++) {
      tabsHtml +=
        '<button type="button" class="svkq-codex-tab' +
        (this._activeCategory === cats[c].id ? " is-active" : "") +
        '" data-cat="' +
        escapeHtml(cats[c].id) +
        '">' +
        escapeHtml(cats[c].label) +
        " (" +
        cats[c].count +
        ")</button>";
    }

    var listHtml = "";
    if (items.length === 0) {
      listHtml = '<p style="font-size:13px;color:#CBB99B;padding:12px;">' + escapeHtml(pickLang(UI_STRINGS.noResults, l)) + "</p>";
    } else {
      for (var k = 0; k < items.length; k++) {
        var it = items[k];
        listHtml +=
          '<button type="button" class="svkq-codex-item' +
          (activeEntry && activeEntry.id === it.id ? " is-selected" : "") +
          '" data-entry="' +
          escapeHtml(it.id) +
          '">' +
          '<span class="svkq-codex-item-title">' +
          escapeHtml(it.title) +
          "</span>" +
          '<span class="svkq-codex-item-sub">' +
          escapeHtml(it.subtitle) +
          "</span>" +
          "</button>";
      }
    }

    var detailHtml = "";
    if (activeEntry) {
      var statsKeys = Object.keys(activeEntry.stats || {});
      var statsHtml = "";
      for (var s = 0; s < statsKeys.length; s++) {
        var sk = statsKeys[s];
        statsHtml +=
          '<div class="svkq-codex-stat-box">' +
          '<div class="svkq-codex-stat-k">' +
          escapeHtml(formatStatKey(sk, l)) +
          "</div>" +
          '<div class="svkq-codex-stat-v">' +
          escapeHtml(String(activeEntry.stats[sk])) +
          "</div>" +
          "</div>";
      }

      var counterHtml = "";
      if (activeEntry.counterAdvice) {
        var advice = this.getCounterAdvice(activeEntry.id, l);
        var chips = "";
        for (var j = 0; j < advice.recommendedCounters.length; j++) {
          var rc = advice.recommendedCounters[j];
          chips +=
            '<button type="button" class="svkq-codex-chip" data-jump="' +
            escapeHtml(rc.id) +
            '">' +
            escapeHtml(rc.title) +
            "</button>";
        }
        counterHtml =
          '<div class="svkq-codex-section">' +
          "<h4>" +
          escapeHtml(pickLang(UI_STRINGS.counterHeading, l)) +
          "</h4>" +
          "<p>" +
          escapeHtml(advice.tip) +
          "</p>" +
          '<div class="svkq-codex-chips">' +
          chips +
          "</div>" +
          "</div>";
      }

      detailHtml =
        "<h3>" +
        escapeHtml(activeEntry.title) +
        "</h3>" +
        '<div class="svkq-codex-detail-sub">' +
        escapeHtml(activeEntry.subtitle) +
        "</div>" +
        '<div class="svkq-codex-summary">' +
        escapeHtml(activeEntry.summary) +
        "</div>" +
        '<div class="svkq-codex-section"><h4>' +
        escapeHtml(pickLang(UI_STRINGS.historicalNote, l)) +
        "</h4><p>" +
        escapeHtml(activeEntry.history) +
        "</p></div>" +
        '<div class="svkq-codex-section"><h4>' +
        escapeHtml(pickLang(UI_STRINGS.architectureNote, l)) +
        "</h4><p>" +
        escapeHtml(activeEntry.architecture) +
        "</p></div>" +
        '<div class="svkq-codex-section"><h4>' +
        escapeHtml(pickLang(UI_STRINGS.tacticalAdvice, l)) +
        "</h4><p>" +
        escapeHtml(activeEntry.tactics) +
        "</p></div>" +
        counterHtml +
        (statsHtml
          ? '<div class="svkq-codex-section"><h4>' +
            escapeHtml(pickLang(UI_STRINGS.statsHeading, l)) +
            '</h4><div class="svkq-codex-stats">' +
            statsHtml +
            "</div></div>"
          : "");
    }

    this._rootEl.innerHTML =
      '<div class="svkq-codex-modal">' +
      '<div class="svkq-codex-header">' +
      '<div class="svkq-codex-title-wrap">' +
      "<h2>" +
      escapeHtml(pickLang(UI_STRINGS.codexTitle, l)) +
      "</h2>" +
      "<p>" +
      escapeHtml(pickLang(UI_STRINGS.codexSubtitle, l)) +
      " • " +
      prog.unlocked +
      "/" +
      prog.total +
      " " +
      escapeHtml(pickLang(UI_STRINGS.entriesCount, l)) +
      "</p>" +
      "</div>" +
      '<div class="svkq-codex-actions">' +
      '<button type="button" class="svkq-codex-btn svkq-codex-btn-lang" data-action="lang">' +
      escapeHtml(pickLang(UI_STRINGS.langToggleLabel, l)) +
      "</button>" +
      '<button type="button" class="svkq-codex-btn" data-action="close">' +
      escapeHtml(pickLang(UI_STRINGS.closeLabel, l)) +
      "</button>" +
      "</div>" +
      "</div>" +
      '<div class="svkq-codex-toolbar">' +
      '<input type="search" class="svkq-codex-search" value="' +
      escapeHtml(this._searchQuery) +
      '" placeholder="' +
      escapeHtml(pickLang(UI_STRINGS.searchPlaceholder, l)) +
      '"/>' +
      '<div class="svkq-codex-tabs">' +
      tabsHtml +
      "</div>" +
      "</div>" +
      '<div class="svkq-codex-body">' +
      '<div class="svkq-codex-list">' +
      listHtml +
      "</div>" +
      '<div class="svkq-codex-detail">' +
      detailHtml +
      "</div>" +
      "</div>" +
      "</div>";

    var self = this;
    var langBtn = this._rootEl.querySelector('[data-action="lang"]');
    if (langBtn) langBtn.addEventListener("click", function () { self.toggleLanguage(); });

    var closeBtn = this._rootEl.querySelector('[data-action="close"]');
    if (closeBtn) closeBtn.addEventListener("click", function () { self.close(); });

    var searchInput = this._rootEl.querySelector(".svkq-codex-search");
    if (searchInput) {
      searchInput.addEventListener("input", function (ev) {
        self._searchQuery = ev.target.value || "";
        self._renderUI();
        var nextInput = self._rootEl.querySelector(".svkq-codex-search");
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(self._searchQuery.length, self._searchQuery.length);
        }
      });
    }

    var tabEls = this._rootEl.querySelectorAll("[data-cat]");
    for (var t = 0; t < tabEls.length; t++) {
      tabEls[t].addEventListener("click", function () {
        self._activeCategory = this.getAttribute("data-cat") || "all";
        self._renderUI();
      });
    }

    var entryEls = this._rootEl.querySelectorAll("[data-entry]");
    for (var e = 0; e < entryEls.length; e++) {
      entryEls[e].addEventListener("click", function () {
        self._activeEntryId = this.getAttribute("data-entry");
        self._emit("selectEntry", { entryId: self._activeEntryId });
        self._renderUI();
      });
    }

    var jumpEls = this._rootEl.querySelectorAll("[data-jump]");
    for (var jp = 0; jp < jumpEls.length; jp++) {
      jumpEls[jp].addEventListener("click", function () {
        var targetId = this.getAttribute("data-jump");
        if (targetId && self._entryById[targetId]) {
          self._activeCategory = "all";
          self._searchQuery = "";
          self._activeEntryId = targetId;
          self._emit("selectEntry", { entryId: targetId });
          self._renderUI();
        }
      });
    }
  };

  CampaignCodexController.prototype.dispose = function () {
    if (typeof document !== "undefined" && this._keydownHandler) {
      document.removeEventListener("keydown", this._keydownHandler);
      this._keydownHandler = null;
    }
    if (this._rootEl && this._rootEl.parentNode) {
      this._rootEl.parentNode.removeChild(this._rootEl);
    }
    this._rootEl = null;
    this._isOpen = false;
  };

  // ---------------------------------------------------------------------------
  // 10. SINGLETON FACADE & GLOBAL EXPORT (window.SVKQ_CODEX / window.SVKQ.Codex)
  // ---------------------------------------------------------------------------
  var defaultInstance = new CampaignCodexController({ language: "vi", unlockAllByDefault: true });

  var SVKQ_CODEX = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    MODULE_ID: MODULE_ID,
    PALETTE: PALETTE,
    COUNTER_MATRIX: COUNTER_MATRIX,
    CampaignCodexController: CampaignCodexController,

    createInstance: function (options) {
      return new CampaignCodexController(options);
    },

    init: function (options) {
      defaultInstance = new CampaignCodexController(options);
      if (options && options.container) {
        defaultInstance.mount(options.container);
      }
      return defaultInstance;
    },

    mount: function (containerEl) {
      return defaultInstance.mount(containerEl);
    },

    open: function (entryId) {
      return defaultInstance.open(entryId);
    },

    close: function () {
      return defaultInstance.close();
    },

    toggle: function (entryId) {
      return defaultInstance.toggle(entryId);
    },

    setLanguage: function (lang) {
      return defaultInstance.setLanguage(lang);
    },

    getLanguage: function () {
      return defaultInstance.getLanguage();
    },

    toggleLanguage: function () {
      return defaultInstance.toggleLanguage();
    },

    getCategories: function (lang) {
      return defaultInstance.getCategories(lang);
    },

    getAllEntries: function (lang) {
      return defaultInstance.getAllEntries(lang);
    },

    getEntryById: function (entryId, lang) {
      return defaultInstance.getEntryById(entryId, lang);
    },

    getEntriesByCategory: function (categoryId, lang) {
      return defaultInstance.getEntriesByCategory(categoryId, lang);
    },

    search: function (query, options) {
      return defaultInstance.search(query, options);
    },

    getCounterAdvice: function (enemyUnitId, lang) {
      return defaultInstance.getCounterAdvice(enemyUnitId, lang);
    },

    getCounterMatrix: function () {
      return defaultInstance.getCounterMatrix();
    },

    bindIconRegistry: function (buildingIconsJson, unitIconsJson) {
      return defaultInstance.bindIconRegistry(buildingIconsJson, unitIconsJson);
    },

    markUnlocked: function (entryId) {
      return defaultInstance.markUnlocked(entryId);
    },

    getProgress: function () {
      return defaultInstance.getProgress();
    },

    getStatsSummary: function () {
      return defaultInstance.getStatsSummary();
    },

    on: function (eventName, callback) {
      return defaultInstance.on(eventName, callback);
    },

    off: function (eventName, callback) {
      return defaultInstance.off(eventName, callback);
    },

    dispose: function () {
      return defaultInstance.dispose();
    },
  };

  globalScope.SVKQ_CODEX = SVKQ_CODEX;
  globalScope.SVKQ = globalScope.SVKQ || {};
  globalScope.SVKQ.Codex = SVKQ_CODEX;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = SVKQ_CODEX;
  }
})(typeof window !== "undefined" ? window : globalThis);
