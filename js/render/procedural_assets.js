(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var matCache = {};
  var texCache = {};
  var texLoader = new THREE.TextureLoader();

  function loadTex(path, isColor, repX, repY) {
    var key = path + "_" + (isColor ? "srgb" : "lin") + "_" + (repX || 1) + "_" + (repY || 1);
    if (texCache[key]) return texCache[key];
    var t = texLoader.load(path);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX || 1, repY || 1);
    if (isColor) t.encoding = THREE.sRGBEncoding;
    texCache[key] = t;
    return t;
  }

  function getSharedTextures() {
    return {
      roofDiff: loadTex("assets/textures/tex_dongson_roof_tiles_diffuse.jpg", true, 2, 2),
      roofNorm: loadTex("assets/textures/tex_dongson_roof_tiles_normal.jpg", false, 2, 2),
      woodDiff: loadTex("assets/textures/tex_dark_wood_carved_diffuse.jpg", true, 1.5, 1.5),
      woodNorm: loadTex("assets/textures/tex_dark_wood_carved_normal.jpg", false, 1.5, 1.5),
      stoneDiff: loadTex("assets/textures/tex_ancient_stone_road_diffuse.jpg", true, 2, 2),
      stoneNorm: loadTex("assets/textures/tex_ancient_stone_road_normal.jpg", false, 2, 2),
      earthDiff: loadTex("assets/textures/tex_rammed_earth_diffuse.jpg", true, 2, 1),
      earthNorm: loadTex("assets/textures/tex_rammed_earth_normal.jpg", false, 2, 1),
      riceDiff: loadTex("assets/textures/tex_rice_diffuse.jpg", true, 2, 2),
      riceNorm: loadTex("assets/textures/tex_rice_normal.jpg", false, 2, 2)
    };
  }

  function mat(hex, opts) {
    opts = opts || {};
    var key = hex + "_" + (opts.tex || "") + "_" + (opts.emissive || "") + "_" + (opts.roughness || 0.72) + "_" + (opts.metalness || 0.08) + "_" + (opts.opacity || 1);
    if (matCache[key]) return matCache[key];
    var cfg = {
      color: new THREE.Color(hex),
      roughness: opts.roughness !== undefined ? opts.roughness : 0.74,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.06,
      flatShading: false,
      envMapIntensity: 1.1
    };
    var st = opts.tex ? getSharedTextures() : null;
    if (opts.tex === "wood" && st) {
      cfg.map = st.woodDiff;
      cfg.normalMap = st.woodNorm;
      cfg.color.set("#ffffff");
    } else if (opts.tex === "roof" && st) {
      cfg.map = st.roofDiff;
      cfg.normalMap = st.roofNorm;
      cfg.color.set("#ffffff");
    } else if (opts.tex === "stone" && st) {
      cfg.map = st.stoneDiff;
      cfg.normalMap = st.stoneNorm;
      cfg.color.set("#f2ede2");
    } else if (opts.tex === "earth" && st) {
      cfg.map = st.earthDiff;
      cfg.normalMap = st.earthNorm;
      cfg.color.set("#f5ebe0");
    } else if (opts.tex === "rice" && st) {
      cfg.map = st.riceDiff;
      cfg.normalMap = st.riceNorm;
      cfg.color.set("#f2e6b6");
    }
    if (opts.emissive) {
      cfg.emissive = new THREE.Color(opts.emissive);
      cfg.emissiveIntensity = opts.emissiveIntensity || 0.65;
    }
    if (opts.opacity !== undefined && opts.opacity < 1) {
      cfg.transparent = true;
      cfg.opacity = opts.opacity;
    }
    matCache[key] = new THREE.MeshStandardMaterial(cfg);
    return matCache[key];
  }

  function addContactShadow(grp, radius) {
    var sm = mat("#151910", { opacity: 0.24, roughness: 1.0, metalness: 0.0 });
    var disk = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), sm);
    disk.rotation.x = -Math.PI / 2;
    disk.position.y = 0.04;
    grp.add(disk);
  }

  function addBox(grp, w, h, d, x, y, z, m, ry) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y + h * 0.5, z);
    if (ry) mesh.rotation.y = ry;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return mesh;
  }

  function addCyl(grp, rt, rb, h, seg, x, y, z, m) {
    var mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, Math.max(10, seg || 12)), m);
    mesh.position.set(x, y + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return mesh;
  }

  function addSphere(grp, r, x, y, z, m, sx, sy, sz) {
    var mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m);
    mesh.position.set(x, y, z);
    if (sx || sy || sz) mesh.scale.set(sx || 1, sy || 1, sz || 1);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
    return mesh;
  }

  // Mái cong hình thuyền Đông Sơn dạng lưới mượt nhiều đoạn thay cho hình nón giấy
  function addDongSonRoof(grp, w, h, d, yBase, mRoof, mTrim) {
    var nx = 10, nz = 8;
    var geo = new THREE.PlaneGeometry(w, d, nx, nz);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var px = pos.getX(i);
      var pz = pos.getZ(i);
      var u = px / (w * 0.5);
      var v = pz / (d * 0.5);
      var slope = Math.pow(1 - Math.min(1, Math.abs(v)), 1.3);
      var saddle = 0.22 * u * u;
      var flare = 0.45 * Math.pow(Math.abs(u), 2.1) * Math.pow(Math.abs(v), 1.7);
      pos.setY(i, yBase + h * slope + saddle + flare);
    }
    geo.computeVertexNormals();
    var roofMat = mRoof.clone();
    roofMat.side = THREE.DoubleSide;
    var roof = new THREE.Mesh(geo, roofMat);
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);
    if (mTrim) {
      addBox(grp, w * 1.04, 0.22, 0.22, 0, yBase + h + 0.04, 0, mTrim);
    }
  }

  function buildPalace(level) {
    var g = new THREE.Group();
    var stone = mat("#9c9588", { tex: "stone", roughness: 0.82 });
    var wood = mat("#6b3f22", { tex: "wood", roughness: 0.68 });
    var roof = mat("#9e2c22", { tex: "roof", roughness: 0.72 });
    var gold = mat("#d9a738", { metalness: 0.75, roughness: 0.28 });

    addBox(g, 11.5, 0.8, 11.5, 0, 0, 0, stone);
    addBox(g, 9.6, 0.7, 9.6, 0, 0.8, 0, stone);
    var bodyH = 2.6 + (level - 1) * 0.6;
    addBox(g, 7.6, bodyH, 6.4, 0, 1.5, 0, wood);
    for (var cx = -3.2; cx <= 3.2; cx += 2.13) {
      addCyl(g, 0.20, 0.23, bodyH + 0.3, 12, cx, 1.5, 3.3, mat("#9e231c", { roughness: 0.38 }));
    }
    addDongSonRoof(g, 9.6, 2.6, 8.4, 1.5 + bodyH, roof, gold);
    if (level >= 2) {
      addBox(g, 4.6, 2.0, 4.0, 0, 1.5 + bodyH + 1.2, 0, wood);
      addDongSonRoof(g, 6.4, 2.2, 5.6, 1.5 + bodyH + 3.2, roof, gold);
    }
    if (level >= 3) {
      addCyl(g, 1.0, 1.15, 0.9, 16, 0, 1.5 + bodyH + 5.3, 0, gold);
    }
    return g;
  }

  function buildHouse(level) {
    var g = new THREE.Group();
    var wood = mat("#6f4426", { tex: "wood", roughness: 0.7 });
    var thatch = mat("#c89b54", { tex: "earth", roughness: 0.88 });
    var roof = mat("#943426", { tex: "roof", roughness: 0.74 });
    var gold = mat("#d9a738", { metalness: 0.7, roughness: 0.3 });

    var posts = [[-2.0, -1.5], [2.0, -1.5], [-2.0, 1.5], [2.0, 1.5]];
    for (var i = 0; i < posts.length; i++) {
      addCyl(g, 0.16, 0.18, 1.2, 10, posts[i][0], 0, posts[i][1], wood);
    }
    addBox(g, 5.2, 0.28, 4.0, 0, 1.2, 0, wood);
    addBox(g, 4.2, 1.7 + (level - 1) * 0.3, 3.2, 0, 1.48, 0, wood);
    addDongSonRoof(g, 5.8, 2.1, 4.6, 3.18 + (level - 1) * 0.3, level >= 3 ? roof : thatch, level >= 2 ? gold : null);
    return g;
  }

  function buildFarm(level) {
    var g = new THREE.Group();
    var earth = mat("#7b5b38", { tex: "earth", roughness: 0.9 });
    var rice = mat(level >= 2 ? "#dfb94c" : "#88b04b", { tex: level >= 2 ? "rice" : undefined, roughness: 0.85 });
    var water = mat("#2a6f7f", { roughness: 0.16, metalness: 0.25 });
    var wood = mat("#6b4225", { tex: "wood", roughness: 0.7 });
    var roof = mat("#c89b54", { tex: "roof", roughness: 0.76 });

    addBox(g, 7.8, 0.24, 6.6, 0, 0, 0, earth);
    addBox(g, 6.8, 0.14, 0.72, 0, 0.22, 0, water);
    addBox(g, 3.0, 0.36, 2.2, -1.65, 0.22, -1.6, rice);
    addBox(g, 3.0, 0.36, 2.2, 1.65, 0.22, -1.6, rice);
    addBox(g, 3.0, 0.36, 2.2, -1.65, 0.22, 1.6, rice);
    addBox(g, 2.2, 1.6, 2.0, 2.0, 0.22, 1.7, wood);
    addDongSonRoof(g, 2.9, 1.35, 2.6, 1.82, roof, null);
    if (level >= 3) {
      addCyl(g, 0.95, 1.0, 2.0, 14, -2.4, 0.22, 1.8, wood);
      addDongSonRoof(g, 2.4, 1.1, 2.4, 2.22, roof, mat("#d9a738", { metalness: 0.7 }));
    }
    return g;
  }

  function buildFoundry(level) {
    var g = new THREE.Group();
    var stone = mat("#8a8376", { tex: "stone", roughness: 0.85 });
    var clay = mat("#9e5d38", { tex: "earth", roughness: 0.82 });
    var glow = mat("#ff7b24", { emissive: "#ff5500", emissiveIntensity: 1.3 });
    var bronze = mat("#d19c34", { metalness: 0.82, roughness: 0.28 });
    var wood = mat("#5e3a22", { tex: "wood" });

    addBox(g, 6.8, 0.38, 5.8, 0, 0, 0, stone);
    addCyl(g, 1.15, 1.65, 3.2 + (level - 1) * 0.6, 16, -1.2, 0.38, -0.5, clay);
    addBox(g, 0.95, 0.95, 0.32, -1.2, 0.65, 1.05, glow);
    addBox(g, 3.0, 1.9, 3.0, 1.6, 0.38, 0.3, wood);
    addDongSonRoof(g, 3.8, 1.35, 3.8, 2.28, mat("#7d4f2c", { tex: "roof" }), bronze);
    addCyl(g, 0.72, 0.82, 0.82, 16, 1.6, 0.38, -1.7, bronze);
    if (level >= 2) {
      addCyl(g, 0.6, 0.88, 4.5, 14, -2.4, 0.38, 1.2, stone);
    }
    return g;
  }

  function buildBarracks(level) {
    var g = new THREE.Group();
    var wood = mat("#6d4124", { tex: "wood" });
    var red = mat("#9e231c", { roughness: 0.38 });
    var gold = mat("#d9a738", { metalness: 0.78, roughness: 0.28 });
    var stone = mat("#8a8377", { tex: "stone", roughness: 0.84 });

    addBox(g, 7.4, 0.38, 6.4, 0, 0, 0, stone);
    addBox(g, 5.4, 2.1, 3.4, 0, 0.38, -0.8, wood);
    addDongSonRoof(g, 6.6, 2.0, 4.5, 2.48, mat("#943426", { tex: "roof" }), gold);
    addCyl(g, 0.14, 0.16, 1.4, 10, -2.2, 0.38, 2.0, wood);
    addCyl(g, 0.62, 0.62, 0.22, 16, 2.2, 1.1, 2.0, mat("#f0e2c8"));
    if (level >= 2) {
      addBox(g, 1.6, 3.4, 1.6, -2.6, 0.38, -2.0, stone);
      addDongSonRoof(g, 2.3, 1.2, 2.3, 3.78, red, gold);
    }
    if (level >= 3) {
      addCyl(g, 0.55, 0.65, 0.9, 16, 0, 0.38, 2.1, gold);
    }
    return g;
  }

  function buildTower(level) {
    var g = new THREE.Group();
    var wood = mat("#6f4425", { tex: "wood" });
    var stone = mat("#8c8376", { tex: "stone", roughness: 0.85 });
    var bronze = mat("#d9a738", { metalness: 0.8, roughness: 0.26 });

    addBox(g, 3.8, 1.4 + level * 0.8, 3.8, 0, 0, 0, stone);
    addBox(g, 3.2, 2.4, 3.2, 0, 1.4 + level * 0.8, 0, wood);
    var turret = new THREE.Group();
    turret.name = "turret";
    turret.position.set(0, 4.0 + level * 0.8, 0);
    addBox(turret, 0.55, 0.45, 2.1, 0, 0, 0.2, bronze);
    addBox(turret, 2.4, 0.22, 0.35, 0, 0.15, 0.85, bronze);
    g.add(turret);
    return g;
  }

  function buildGate(level) {
    var g = new THREE.Group();
    var earth = mat("#9e7950", { tex: "earth", roughness: 0.88 });
    var wood = mat("#5e371e", { tex: "wood" });
    var bronze = mat("#d19c34", { metalness: 0.78, roughness: 0.3 });
    var roof = mat("#8f261f", { tex: "roof" });

    var h = 3.2 + (level - 1) * 0.9;
    addBox(g, 3.6, h, 3.2, -3.5, 0, 0, earth);
    addBox(g, 3.6, h, 3.2, 3.5, 0, 0, earth);
    addBox(g, 3.6, h * 0.75, 0.8, 0, 0, 0, wood);
    addBox(g, 2.8, 0.25, 0.95, 0, h * 0.35, 0, bronze);
    addBox(g, 2.8, 0.25, 0.95, 0, h * 0.55, 0, bronze);
    if (level >= 2) {
      addBox(g, 10.6, 0.9, 3.6, 0, h, 0, wood);
      addDongSonRoof(g, 7.6, 2.0, 4.5, h + 0.9, roof, level >= 3 ? bronze : null);
    }
    return g;
  }

  function buildTrap(level) {
    var g = new THREE.Group();
    var pit = mat("#59422c", { tex: "earth", roughness: 0.9 });
    var stake = mat(level >= 2 ? "#d19c34" : "#8b7348", { metalness: level >= 2 ? 0.65 : 0.1, roughness: 0.4 });
    addBox(g, 7.2, 0.14, 5.4, 0, 0, 0, pit);
    var countX = 3 + level;
    for (var ix = 0; ix < countX; ix++) {
      for (var iz = 0; iz < 3; iz++) {
        var x = -2.7 + (ix * 5.4) / (countX - 1);
        var z = -1.7 + iz * 1.7;
        var cone = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.20, 1.15 + level * 0.22, 10), stake);
        cone.position.set(x, 0.65, z);
        cone.rotation.x = (iz % 2 === 0 ? 0.22 : -0.22);
        cone.castShadow = true;
        g.add(cone);
      }
    }
    return g;
  }

  function buildBuilding(type, level) {
    switch (type) {
      case "palace": return buildPalace(level);
      case "house": return buildHouse(level);
      case "farm": return buildFarm(level);
      case "foundry": return buildFoundry(level);
      case "barracks": return buildBarracks(level);
      case "tower": return buildTower(level);
      case "gate": return buildGate(level);
      case "trap": return buildTrap(level);
      default: return buildHouse(level);
    }
  }

  function buildHeroAnDuongVuong() {
    var g = new THREE.Group();
    addContactShadow(g, 1.05);
    var skin = mat("#d69f76", { roughness: 0.58 });
    var armor = mat("#d9a738", { metalness: 0.82, roughness: 0.28 });
    var cloak = mat("#a3221c", { roughness: 0.68 });
    var glow = mat("#ffe07a", { emissive: "#ff9e00", emissiveIntensity: 0.9, metalness: 0.5 });
    addCyl(g, 0.16, 0.18, 0.9, 12, -0.24, 0, 0, mat("#452b1b"));
    addCyl(g, 0.16, 0.18, 0.9, 12, 0.24, 0, 0, mat("#452b1b"));
    addCyl(g, 0.54, 0.44, 1.35, 16, 0, 0.9, 0, armor);
    addSphere(g, 0.28, -0.58, 2.05, 0, armor, 1.1, 0.85, 0.9);
    addSphere(g, 0.28, 0.58, 2.05, 0, armor, 1.1, 0.85, 0.9);
    addBox(g, 1.1, 1.5, 0.16, 0, 0.65, -0.4, cloak);
    addCyl(g, 0.26, 0.25, 0.52, 14, 0, 2.25, 0, skin);
    addCyl(g, 0.22, 0.32, 0.36, 14, 0, 2.75, 0, armor);
    addBox(g, 0.22, 0.2, 1.4, 0.65, 1.45, 0.5, armor);
    addBox(g, 1.45, 0.14, 0.18, 0.65, 1.48, 0.95, glow);
    g.scale.setScalar(1.25);
    return g;
  }

  function buildUnit(type, isEnemy) {
    var g = new THREE.Group();
    addContactShadow(g, isEnemy && type === "boss" ? 1.05 : 0.7);
    if (isEnemy && type === "ram") {
      var darkWood = mat("#4a3020", { tex: "wood" });
      var iron = mat("#2c303a", { metalness: 0.75, roughness: 0.34 });
      addBox(g, 2.2, 1.6, 3.8, 0, 0.4, 0, darkWood);
      addDongSonRoof(g, 2.6, 1.1, 4.2, 2.0, mat("#382317"), iron);
      var ramHead = addCyl(g, 0.34, 0.34, 4.4, 14, 0, 1.0, 0.3, iron);
      ramHead.rotation.x = Math.PI / 2;
      return g;
    }

    var bodyColor = isEnemy
      ? (type === "boss" ? "#8c1e2a" : type === "archer" ? "#5c2a35" : type === "shield" ? "#3b4252" : "#2c303a")
      : (type === "crossbowman" ? "#4e7c59" : type === "axeman" ? "#b33228" : "#c79a3b");
    var headCol = mat("#d8aa80", { roughness: 0.6 });
    var bodyMat = mat(bodyColor, { metalness: isEnemy ? 0.38 : 0.28, roughness: 0.48 });
    var weaponMat = mat(isEnemy ? "#9ea5b4" : "#d9a738", { metalness: 0.82, roughness: 0.26 });

    addCyl(g, 0.12, 0.14, 0.7, 10, -0.18, 0, 0, mat("#3a2b22"));
    addCyl(g, 0.12, 0.14, 0.7, 10, 0.18, 0, 0, mat("#3a2b22"));
    addCyl(g, 0.42, 0.34, 1.05, 14, 0, 0.7, 0, bodyMat);
    addSphere(g, 0.27, 0, 1.98, 0, headCol);
    addCyl(g, 0.18, 0.34, 0.34, 14, 0, 2.18, 0, isEnemy ? mat("#20242c", { metalness: 0.7 }) : mat("#d9a738", { metalness: 0.8 }));

    if (type === "shield" || type === "boss") {
      addBox(g, 0.95, 1.2, 0.14, -0.45, 0.65, 0.34, mat("#2e333e", { metalness: 0.65, roughness: 0.32 }));
    }
    if (type === "crossbowman" || type === "archer") {
      addBox(g, 0.9, 0.12, 0.15, 0.45, 1.3, 0.45, weaponMat);
    } else {
      addCyl(g, 0.05, 0.05, 2.2, 10, 0.48, 0.65, 0.2, weaponMat);
    }

    if (type === "boss") {
      addBox(g, 0.95, 1.25, 0.15, 0, 0.55, -0.35, mat("#7a1c1c"));
      g.scale.setScalar(1.45);
    }
    return g;
  }

  // Cây đa tán cầu hữu cơ nhiều cụm mềm (bỏ hẳn hình nón gấp giấy)
  function buildTree(isBanyan) {
    var g = new THREE.Group();
    addContactShadow(g, 2.3);
    var trunk = mat("#593a22", { tex: "wood", roughness: 0.85 });
    var leafDark = mat(isBanyan ? "#2e5420" : "#386327", { roughness: 0.92 });
    var leafMid = mat(isBanyan ? "#3e6c2b" : "#4b7b35", { roughness: 0.9 });
    var leafTop = mat("#5d9040", { roughness: 0.88 });

    addCyl(g, 0.34, 0.62, 2.8, 12, 0, 0, 0, trunk);
    addSphere(g, 1.85, 0.0, 3.6, 0.0, leafDark, 1.15, 0.78, 1.15);
    addSphere(g, 1.45, -1.05, 3.9, 0.65, leafMid, 1.05, 0.82, 1.05);
    addSphere(g, 1.35, 1.05, 4.1, -0.55, leafMid, 1.0, 0.85, 1.0);
    addSphere(g, 1.2, 0.1, 4.85, 0.15, leafTop, 1.1, 0.78, 1.1);
    return g;
  }

  // Lũy tre đốt cong với chùm lá mềm tự nhiên
  function buildBamboo() {
    var g = new THREE.Group();
    addContactShadow(g, 1.35);
    var stalk = mat("#588639", { roughness: 0.65 });
    var leaf = mat("#75a646", { roughness: 0.85 });
    for (var i = 0; i < 5; i++) {
      var ox = (i - 2) * 0.38;
      var oz = (i % 2 === 0 ? 0.32 : -0.32);
      var h = 3.8 + (i % 3) * 0.85;
      var stem = addCyl(g, 0.08, 0.12, h, 10, ox, 0, oz, stalk);
      stem.rotation.z = (i - 2) * 0.04;
      addSphere(g, 0.62, ox + (i - 2) * 0.1, h + 0.1, oz, leaf, 1.25, 0.65, 1.25);
    }
    return g;
  }

  function buildWarningFlag() {
    var g = new THREE.Group();
    var pole = mat("#f0e2c8", { roughness: 0.5 });
    var flag = mat("#d93228", { emissive: "#b32018", emissiveIntensity: 0.65 });
    addCyl(g, 0.09, 0.11, 6.2, 10, 0, 0, 0, pole);
    addBox(g, 2.4, 1.4, 0.12, 1.2, 4.5, 0, flag);
    return g;
  }

  window.SVKQ.ProceduralAssets = {
    mat: mat,
    buildBuilding: buildBuilding,
    buildHeroAnDuongVuong: buildHeroAnDuongVuong,
    buildUnit: buildUnit,
    buildTree: buildTree,
    buildBamboo: buildBamboo,
    buildWarningFlag: buildWarningFlag
  };
})();
