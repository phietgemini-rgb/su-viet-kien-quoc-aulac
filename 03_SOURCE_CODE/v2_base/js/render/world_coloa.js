(function () {
  "use strict";
  window.SVKQ = window.SVKQ || {};

  var PA = window.SVKQ.ProceduralAssets;
  var CFG = window.SVKQ.Config;

  var scene, camera, renderer, container, pmremGen;
  var envDayRT = null, envNightRT = null;
  var skyDome, skyDayTex, skyNightTex;
  var hemiLight, dirLight, rimLight;
  var torchLights = [], torchFlames = [];
  var worldGroup, buildingsGroup, unitsGroup, vfxGroup, slotsGroup, flagsGroup;
  var waterNormalTex = null;
  var particlePoints = null;
  var slotPads = {};
  var buildingMeshes = {};
  var warningMeshes = [];

  var camTarget = new THREE.Vector3(0, 0, -4);
  var camYaw = 0.45;
  var camPitch = 0.72;
  var camDist = 104;
  var autoOrbit = true;
  var followTarget = null;
  var isNight = false;

  var raycaster = new THREE.Raycaster();
  var pointer = new THREE.Vector2();
  var texLoader = new THREE.TextureLoader();

  function loadPbrTex(path, isColor, repX, repY) {
    var t = texLoader.load(path);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX || 1, repY || 1);
    if (isColor) t.encoding = THREE.sRGBEncoding;
    if (renderer && renderer.capabilities) {
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    return t;
  }

  function makeSkyCanvasTex(topHex, midHex, botHex) {
    var c = document.createElement("canvas");
    c.width = 16;
    c.height = 256;
    var ctx = c.getContext("2d");
    var grd = ctx.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0.0, topHex);
    grd.addColorStop(0.46, midHex);
    grd.addColorStop(0.54, botHex);
    grd.addColorStop(1.0, botHex);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 16, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildEnvironmentTextures() {
    skyDayTex = makeSkyCanvasTex("#538dc7", "#e8d6b3", "#4c5c3a");
    skyNightTex = makeSkyCanvasTex("#091124", "#1b2e54", "#121722");

    function bakePmrem(tex, sunHex, sunPos) {
      var envScene = new THREE.Scene();
      var dome = new THREE.Mesh(
        new THREE.SphereGeometry(50, 24, 16),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
      );
      envScene.add(dome);
      var sunOrb = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 12, 12),
        new THREE.MeshBasicMaterial({ color: sunHex })
      );
      sunOrb.position.copy(sunPos);
      envScene.add(sunOrb);
      var rt = pmremGen.fromScene(envScene, 0.04);
      dome.geometry.dispose();
      dome.material.dispose();
      sunOrb.geometry.dispose();
      sunOrb.material.dispose();
      return rt;
    }

    envDayRT = bakePmrem(skyDayTex, 0xfff0c4, new THREE.Vector3(28, 26, 22));
    envNightRT = bakePmrem(skyNightTex, 0x8fb4ff, new THREE.Vector3(-24, 24, -18));
    scene.environment = envDayRT.texture;

    skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(280, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyDayTex, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    scene.add(skyDome);
  }

  function init(domContainer, onSlotClick, onSlotHover) {
    container = domContainer;
    scene = new THREE.Scene();
    scene.background = new THREE.Color("#b8d0be");
    scene.fog = new THREE.FogExp2("#cde0cc", 0.0017);

    var w = container.clientWidth || window.innerWidth;
    var h = container.clientHeight || window.innerHeight;
    camera = new THREE.PerspectiveCamera(42, w / h, 1, 620);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    container.appendChild(renderer.domElement);

    pmremGen = new THREE.PMREMGenerator(renderer);
    pmremGen.compileEquirectangularShader();
    buildEnvironmentTextures();

    setupLights();
    worldGroup = new THREE.Group();
    slotsGroup = new THREE.Group();
    buildingsGroup = new THREE.Group();
    unitsGroup = new THREE.Group();
    vfxGroup = new THREE.Group();
    flagsGroup = new THREE.Group();

    scene.add(worldGroup);
    scene.add(slotsGroup);
    scene.add(buildingsGroup);
    scene.add(unitsGroup);
    scene.add(vfxGroup);
    scene.add(flagsGroup);

    buildCoLoaTerrain();
    buildAtmosphereParticles();
    buildInteractiveSlots();
    bindCameraAndPointer(onSlotClick, onSlotHover);

    window.addEventListener("resize", onResize);
  }

  function setupLights() {
    hemiLight = new THREE.HemisphereLight(0xfff1d0, 0x45563b, 0.72);
    scene.add(hemiLight);

    // Nắng xiên ấm tạo khối chiều sâu rõ rệt
    dirLight = new THREE.DirectionalLight(0xffe6b3, 1.62);
    dirLight.position.set(84, 74, 62);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 4096;
    dirLight.shadow.mapSize.height = 4096;
    dirLight.shadow.camera.near = 12;
    dirLight.shadow.camera.far = 300;
    var d = 122;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0003;
    dirLight.shadow.normalBias = 0.045;
    scene.add(dirLight);

    // Đèn viền ngược nắng tách khối kiến trúc và mái ngói
    rimLight = new THREE.DirectionalLight(0x9bc2ee, 0.54);
    rimLight.position.set(-76, 42, -66);
    scene.add(rimLight);

    // Cụm đèn đuốc chầu 2 bên bậc thềm Điện, 4 cổng thành & cầu gỗ
    var torchCoords = [
      [-3.4, 3.6, 8.8], [3.4, 3.6, 8.8], [-6, 3.2, -16], [6, 3.2, -16],
      [-5, 3.6, -46], [5, 3.6, -46], [-5, 3.6, -72], [5, 3.6, -72],
      [46, 3.6, 5], [-46, 3.6, -5], [-5, 3.6, 72], [5, 3.6, 72]
    ];
    var flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa3b });
    for (var i = 0; i < torchCoords.length; i++) {
      var tx = torchCoords[i][0], ty = torchCoords[i][1], tz = torchCoords[i][2];
      var pl = new THREE.PointLight(0xff8c2b, 0, 32, 1.5);
      pl.position.set(tx, ty + 0.3, tz);
      scene.add(pl);
      torchLights.push(pl);

      var post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.18, ty - 0.5, 8),
        PA.mat("#54361e")
      );
      post.position.set(tx, (ty - 0.5) * 0.5, tz);
      post.castShadow = true;
      scene.add(post);

      var flame = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), flameMat);
      flame.position.set(tx, ty - 0.25, tz);
      flame.visible = false;
      scene.add(flame);
      torchFlames.push(flame);
    }
  }

  function createRammedWallSegment(len, h, wBot, wTop) {
    var shape = new THREE.Shape();
    shape.moveTo(-wBot * 0.5, 0);
    shape.lineTo(wBot * 0.5, 0);
    shape.lineTo(wTop * 0.5, h);
    shape.lineTo(-wTop * 0.5, h);
    shape.closePath();

    var geo = new THREE.ExtrudeGeometry(shape, {
      depth: len,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.10,
      bevelSegments: 2
    });
    // Trục dài len nằm dọc theo Z (tiếp tuyến vòng tròn), bề dày wBot/wTop nằm dọc theo X (hướng bán kính)
    geo.translate(0, 0, -len * 0.5);
    return geo;
  }

  function buildCoLoaTerrain() {
    var grassDiff = loadPbrTex("assets/textures/tex_grass_coloa_diffuse.jpg", true, 22, 22);
    var grassNorm = loadPbrTex("assets/textures/tex_grass_coloa_normal.jpg", false, 22, 22);
    var grassRough = loadPbrTex("assets/textures/tex_grass_coloa_roughness.jpg", false, 22, 22);

    var earthDiff = loadPbrTex("assets/textures/tex_rammed_earth_diffuse.jpg", true, 2.5, 1.0);
    var earthNorm = loadPbrTex("assets/textures/tex_rammed_earth_normal.jpg", false, 2.5, 1.0);
    var earthRough = loadPbrTex("assets/textures/tex_rammed_earth_roughness.jpg", false, 2.5, 1.0);

    var stoneDiff = loadPbrTex("assets/textures/tex_ancient_stone_road_diffuse.jpg", true, 1.5, 18);
    var stoneNorm = loadPbrTex("assets/textures/tex_ancient_stone_road_normal.jpg", false, 1.5, 18);
    var stoneRough = loadPbrTex("assets/textures/tex_ancient_stone_road_roughness.jpg", false, 1.5, 18);

    waterNormalTex = loadPbrTex("assets/textures/tex_water_normal.jpg", false, 16, 4);

    // Mặt địa hình 96x96 lưới: phẳng ở vùng xây dựng (r < 84), đồi gợn ngoài rìa, trũng lòng sông Hoàng Giang
    var terrainGeo = new THREE.PlaneGeometry(340, 340, 96, 96);
    terrainGeo.rotateX(-Math.PI / 2);
    var pos = terrainGeo.attributes.position;
    var colors = new Float32Array(pos.count * 3);
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var z = pos.getZ(i);
      var r = Math.hypot(x, z);
      var y = 0.0;

      // Lòng sông Hoàng Giang phía Nam
      if (z > 84 && z < 120) {
        var tRiv = Math.sin(((z - 84) / 36) * Math.PI);
        y -= tRiv * 2.2;
      } else if (r > 88) {
        var blend = Math.min(1.0, (r - 88) / 28);
        var hills = (Math.sin(x * 0.055) * Math.cos(z * 0.05) + 0.6 * Math.sin(x * 0.11 + z * 0.08)) * 2.4 + 1.4;
        y += blend * Math.max(-0.3, hills);
      }
      pos.setY(i, y);

      // Pha màu vertex tự nhiên: trung tâm ấm sáng, rìa xanh sâu, ven sông ngả cát nâu
      var cR = 0.96, cG = 0.98, cB = 0.92;
      if (z > 81 && z < 124) {
        cR = 0.85; cG = 0.77; cB = 0.62;
      } else if (r < 24) {
        cR = 1.02; cG = 0.97; cB = 0.86;
      } else if (r > 95) {
        cR = 0.86; cG = 0.92; cB = 0.82;
      }
      colors[i * 3] = cR;
      colors[i * 3 + 1] = cG;
      colors[i * 3 + 2] = cB;
    }
    terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    var terrainMat = new THREE.MeshStandardMaterial({
      map: grassDiff,
      normalMap: grassNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: grassRough,
      roughness: 0.92,
      metalness: 0.02,
      vertexColors: true
    });
    var ground = new THREE.Mesh(terrainGeo, terrainMat);
    ground.receiveShadow = true;
    worldGroup.add(ground);

    // Mặt nước Sông Hoàng Giang (nhấp nhô lấp lánh bằng normalMap cuộn)
    var riverMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#256274"),
      normalMap: waterNormalTex,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.14,
      metalness: 0.28,
      envMapIntensity: 1.5
    });
    var river = new THREE.Mesh(new THREE.PlaneGeometry(340, 36, 48, 8), riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -0.32, 102);
    river.receiveShadow = true;
    worldGroup.add(river);

    // 3 vòng thành đất nện vát taluy 45° + hào nước + viền bờ đất/đá + cầu gỗ có lan can
    var wallMat = new THREE.MeshStandardMaterial({
      map: earthDiff,
      normalMap: earthNorm,
      roughnessMap: earthRough,
      roughness: 0.9,
      metalness: 0.04,
      color: new THREE.Color("#f0e1cc")
    });
    var palisadeMat = PA.mat("#623b20", { tex: "wood", roughness: 0.78 });
    var moatBankMat = PA.mat("#856d4d", { tex: "earth", roughness: 0.92 });
    var woodBridgeMat = PA.mat("#6f4425", { tex: "wood", roughness: 0.72 });

    var rings = [
      { r: 22, wallH: 2.35, wBot: 3.8, wTop: 2.0, moatR: 26.5, moatW: 4.6, segs: 40 },
      { r: 46, wallH: 2.95, wBot: 4.6, wTop: 2.4, moatR: 51.5, moatW: 5.6, segs: 52 },
      { r: 72, wallH: 3.55, wBot: 5.2, wTop: 2.8, moatR: 78.5, moatW: 6.4, segs: 64 }
    ];
    var gateAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

    rings.forEach(function (rg) {
      // Bờ đất kè viền hào nước
      var bankGeo = new THREE.RingGeometry(rg.moatR - rg.moatW * 0.56, rg.moatR + rg.moatW * 0.56, rg.segs);
      var bank = new THREE.Mesh(bankGeo, moatBankMat);
      bank.rotation.x = -Math.PI / 2;
      bank.position.y = 0.03;
      bank.receiveShadow = true;
      worldGroup.add(bank);

      // Hào nước đồng tâm bóng loáng
      var moatGeo = new THREE.RingGeometry(rg.moatR - rg.moatW * 0.48, rg.moatR + rg.moatW * 0.48, rg.segs);
      var moat = new THREE.Mesh(moatGeo, riverMat);
      moat.rotation.x = -Math.PI / 2;
      moat.position.y = 0.08;
      moat.receiveShadow = true;
      worldGroup.add(moat);

      var step = (Math.PI * 2) / rg.segs;
      var arcLen = (2 * Math.PI * rg.r / rg.segs) * 1.07;
      var segGeo = createRammedWallSegment(arcLen, rg.wallH, rg.wBot, rg.wTop);

      for (var i = 0; i < rg.segs; i++) {
        var ang = i * step - Math.PI;
        var nearGate = false;
        for (var g = 0; g < gateAngles.length; g++) {
          var diff = Math.atan2(Math.sin(ang - gateAngles[g]), Math.cos(ang - gateAngles[g]));
          if (Math.abs(diff) < (rg.r < 30 ? 0.28 : 0.16)) {
            nearGate = true;
            break;
          }
        }
        if (nearGate) continue;
        var wx = Math.cos(ang) * rg.r;
        var wz = Math.sin(ang) * rg.r;
        var segMesh = new THREE.Mesh(segGeo, wallMat);
        segMesh.position.set(wx, 0, wz);
        segMesh.rotation.y = -ang;
        segMesh.castShadow = true;
        segMesh.receiveShadow = true;
        worldGroup.add(segMesh);

        // Hàng cọc gỗ bảo vệ đỉnh tường thành
        if (i % 2 === 0) {
          var pal = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, arcLen * 0.85), palisadeMat);
          pal.position.set(wx, rg.wallH + 0.25, wz);
          pal.rotation.y = -ang;
          pal.castShadow = true;
          worldGroup.add(pal);
        }
      }

      // Cầu gỗ có lan can bắc qua hào nước
      gateAngles.forEach(function (ga) {
        var bx = Math.cos(ga) * rg.moatR;
        var bz = Math.sin(ga) * rg.moatR;
        var brGrp = new THREE.Group();
        brGrp.position.set(bx, 0, bz);
        brGrp.rotation.y = -ga;
        var deck = new THREE.Mesh(new THREE.BoxGeometry(rg.moatW + 3.4, 0.42, 7.6), woodBridgeMat);
        deck.position.y = 0.26;
        deck.castShadow = true;
        deck.receiveShadow = true;
        brGrp.add(deck);
        [-3.55, 3.55].forEach(function (rz) {
          var rail = new THREE.Mesh(new THREE.BoxGeometry(rg.moatW + 3.2, 0.52, 0.24), woodBridgeMat);
          rail.position.set(0, 0.72, rz);
          rail.castShadow = true;
          brGrp.add(rail);
        });
        worldGroup.add(brGrp);
      });
    });

    // Đường lát đá cổ trục Bắc-Nam & Đông-Tây (mỗi trục lặp UV chuẩn không kéo dãn)
    var roadNSMat = new THREE.MeshStandardMaterial({
      map: stoneDiff,
      normalMap: stoneNorm,
      roughnessMap: stoneRough,
      roughness: 0.84,
      metalness: 0.04,
      color: new THREE.Color("#ece2ce")
    });
    var roadNS = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 210), roadNSMat);
    roadNS.position.set(0, 0.04, -12);
    roadNS.receiveShadow = true;
    worldGroup.add(roadNS);

    var roadEW = new THREE.Mesh(new THREE.BoxGeometry(225, 0.12, 7.2), roadNSMat);
    roadEW.rotation.y = Math.PI * 0.5;
    // Giữ kích thước dài dọc theo X bằng cách đổi kích thước Plane/Box không cần scale
    worldGroup.remove(roadEW);
    var stoneDiffEW = loadPbrTex("assets/textures/tex_ancient_stone_road_diffuse.jpg", true, 18, 1.5);
    var stoneNormEW = loadPbrTex("assets/textures/tex_ancient_stone_road_normal.jpg", false, 18, 1.5);
    var roadEWMat = new THREE.MeshStandardMaterial({
      map: stoneDiffEW,
      normalMap: stoneNormEW,
      roughness: 0.84,
      metalness: 0.04,
      color: new THREE.Color("#ece2ce")
    });
    roadEW = new THREE.Mesh(new THREE.BoxGeometry(225, 0.12, 7.2), roadEWMat);
    roadEW.position.set(0, 0.04, 0);
    roadEW.receiveShadow = true;
    worldGroup.add(roadEW);

    // Đĩa sân gạch đá tròn dưới Điện An Dương Vương (lặp UV vuông 5x5)
    var plazaDiff = loadPbrTex("assets/textures/tex_ancient_stone_road_diffuse.jpg", true, 5, 5);
    var plazaNorm = loadPbrTex("assets/textures/tex_ancient_stone_road_normal.jpg", false, 5, 5);
    var plazaMat = new THREE.MeshStandardMaterial({
      map: plazaDiff,
      normalMap: plazaNorm,
      roughness: 0.82,
      metalness: 0.05,
      color: new THREE.Color("#efe5d2")
    });
    var plaza = new THREE.Mesh(new THREE.CylinderGeometry(18, 18.5, 0.14, 36), plazaMat);
    plaza.position.set(0, 0.05, 0);
    plaza.receiveShadow = true;
    worldGroup.add(plaza);

    // Kênh dẫn nước nối Hào Ngoại vào Sông Hoàng Giang
    var canal = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 22), riverMat);
    canal.position.set(22, -0.02, 83);
    worldGroup.add(canal);

    // Rải 130+ cây đa tán cầu mềm, lũy tre cong, tảng đá & thửa ruộng lúa ngoại thành
    var riceMat = PA.mat("#d9b44a", { tex: "rice", roughness: 0.86 });
    var ricePatches = [
      [-64, -76, 12, 9], [66, -74, 13, 10], [-74, 62, 11, 8], [74, 62, 12, 9]
    ];
    ricePatches.forEach(function (rp) {
      var patch = new THREE.Mesh(new THREE.BoxGeometry(rp[2], 0.25, rp[3]), riceMat);
      patch.position.set(rp[0], 0.12, rp[1]);
      patch.receiveShadow = true;
      worldGroup.add(patch);
    });

    var stoneDecMat = PA.mat("#7c776f", { tex: "stone", roughness: 0.9 });
    for (var k = 0; k < 136; k++) {
      var a = (k * 2.399963) % (Math.PI * 2);
      var rad = k < 28 ? 31 + (k % 11) : k < 64 ? 58 + (k % 11) : 86 + (k % 48);
      var px = Math.cos(a) * rad;
      var pz = Math.sin(a) * rad;
      // Tránh đặt cây lên đường chính 4 hướng hoặc giữa sông Hoàng Giang
      if (Math.abs(px) < 9.5 || Math.abs(pz) < 9.5) continue;
      if (pz > 82 && pz < 122) continue;

      if (k % 9 === 0) {
        var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + (k % 3) * 0.4, 1), stoneDecMat);
        rock.position.set(px, 0.3, pz);
        rock.scale.set(1.3, 0.7, 1.1);
        rock.rotation.y = a;
        rock.castShadow = true;
        rock.receiveShadow = true;
        worldGroup.add(rock);
      } else {
        var obj = (k % 3 === 0) ? PA.buildBamboo() : PA.buildTree(k % 2 === 0);
        var sc = 0.85 + (k % 5) * 0.12;
        obj.scale.setScalar(sc);
        obj.position.set(px, 0, pz);
        obj.rotation.y = a * 2.1;
        worldGroup.add(obj);
      }
    }
  }

  function buildAtmosphereParticles() {
    var count = 180;
    var pts = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      pts[i * 3] = (Math.sin(i * 12.9898) * 105);
      pts[i * 3 + 1] = 2.0 + (i % 14) * 1.1;
      pts[i * 3 + 2] = (Math.cos(i * 78.233) * 105);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    var matP = new THREE.PointsMaterial({
      color: 0xffe8a3,
      size: 0.7,
      transparent: true,
      opacity: 0.55
    });
    particlePoints = new THREE.Points(geo, matP);
    scene.add(particlePoints);
  }

  function buildInteractiveSlots() {
    CFG.BUILD_SLOTS.forEach(function (slot) {
      var padGrp = new THREE.Group();
      padGrp.position.set(slot.x, 0.14, slot.z);
      padGrp.userData = { slotId: slot.id };

      var radius = slot.slotType === "core" ? 6.2 : 4.2;
      var ringGeo = new THREE.RingGeometry(radius - 0.5, radius, 28);
      var baseCol = slot.slotType === "gate_trap" ? "#d46a52" : slot.slotType === "defense" ? "#5ea8e6" : "#e3b242";
      var ringMat = new THREE.MeshBasicMaterial({ color: baseCol, side: THREE.DoubleSide, transparent: true, opacity: 0.78 });
      var ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.userData = { slotId: slot.id };
      padGrp.add(ring);

      var hitGeo = new THREE.CylinderGeometry(radius, radius, 0.6, 16);
      var hitMat = new THREE.MeshBasicMaterial({ visible: false });
      var hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 0.3;
      hitMesh.userData = { slotId: slot.id };
      padGrp.add(hitMesh);

      slotsGroup.add(padGrp);
      slotPads[slot.id] = { group: padGrp, ring: ring, ringMat: ringMat, baseColor: baseCol };
    });
  }

  function setSlotHighlight(selectedSlotId) {
    Object.keys(slotPads).forEach(function (id) {
      var p = slotPads[id];
      if (id === selectedSlotId) {
        p.ringMat.color.set("#fff299");
        p.ringMat.opacity = 1.0;
        p.ring.scale.setScalar(1.12);
      } else {
        p.ringMat.color.set(p.baseColor);
        p.ringMat.opacity = isNight ? 0.16 : 0.78;
        p.ring.scale.setScalar(1.0);
      }
    });
  }

  function setBuildingMesh(slotId, type, level) {
    if (buildingMeshes[slotId]) {
      buildingsGroup.remove(buildingMeshes[slotId]);
      delete buildingMeshes[slotId];
    }
    if (!type) return null;
    var slot = CFG.BUILD_SLOTS.find(function (s) { return s.id === slotId; });
    if (!slot) return null;
    var mesh = window.SVKQ.AssetLoader.createBuildingMesh(type, level);
    mesh.position.set(slot.x, 0, slot.z);
    if ((type === "gate" || type === "trap") && Math.abs(slot.x) > Math.abs(slot.z)) {
      mesh.rotation.y = Math.PI / 2;
    }
    buildingsGroup.add(mesh);
    buildingMeshes[slotId] = mesh;
    return mesh;
  }

  function setWarningFlags(waveDef) {
    warningMeshes.forEach(function (m) { flagsGroup.remove(m); });
    warningMeshes = [];
    if (!waveDef) return;
    waveDef.spawns.forEach(function (sp) {
      var path = CFG.LANE_PATHS[sp.lane];
      if (!path || !path.length) return;
      var pt = path[0];
      var fl = PA.buildWarningFlag();
      fl.position.set(pt.x * 0.88, 0, pt.z * 0.88);
      fl.userData = { lane: sp.lane, groups: sp.groups };
      flagsGroup.add(fl);
      warningMeshes.push(fl);
    });
  }

  function setTimePhase(nightMode) {
    isNight = !!nightMode;
    if (isNight) {
      scene.background.set("#111a2e");
      scene.fog.color.set("#142038");
      if (envNightRT) scene.environment = envNightRT.texture;
      if (skyDome && skyNightTex) {
        skyDome.material.map = skyNightTex;
        skyDome.material.needsUpdate = true;
      }
      hemiLight.color.set("#5274b0");
      hemiLight.groundColor.set("#141926");
      hemiLight.intensity = 0.28;
      dirLight.color.set("#84a8ff");
      dirLight.intensity = 0.36;
      rimLight.color.set("#4466b0");
      rimLight.intensity = 0.35;
      torchLights.forEach(function (l) { l.intensity = 5.4; l.distance = 44; });
      torchFlames.forEach(function (f) { f.visible = true; });
      if (renderer) renderer.toneMappingExposure = 0.96;
      if (particlePoints) {
        particlePoints.material.color.setHex(0xffc966);
        particlePoints.material.size = 0.95;
        particlePoints.material.opacity = 0.82;
      }
      flagsGroup.visible = false;
    } else {
      scene.background.set("#b8d0be");
      scene.fog.color.set("#cde0cc");
      if (envDayRT) scene.environment = envDayRT.texture;
      if (skyDome && skyDayTex) {
        skyDome.material.map = skyDayTex;
        skyDome.material.needsUpdate = true;
      }
      hemiLight.color.set("#fff1d0");
      hemiLight.groundColor.set("#45563b");
      hemiLight.intensity = 0.72;
      dirLight.color.set("#ffe6b3");
      dirLight.intensity = 1.62;
      rimLight.color.set("#9bc2ee");
      rimLight.intensity = 0.54;
      torchLights.forEach(function (l) { l.intensity = 0; });
      torchFlames.forEach(function (f) { f.visible = false; });
      if (renderer) renderer.toneMappingExposure = 1.14;
      if (particlePoints) {
        particlePoints.material.color.setHex(0xffe8a3);
        particlePoints.material.size = 0.65;
        particlePoints.material.opacity = 0.45;
      }
      flagsGroup.visible = true;
    }
    setSlotHighlight(null);
  }

  function bindCameraAndPointer(onSlotClick, onSlotHover) {
    var dom = renderer.domElement;
    var draggingRmb = false;
    var lastX = 0, lastY = 0;
    var downX = 0, downY = 0;

    dom.addEventListener("pointerdown", function (e) {
      window.SVKQ.Audio.unlock();
      if (e.button === 2 || e.button === 1) {
        draggingRmb = true;
        lastX = e.clientX;
        lastY = e.clientY;
      } else if (e.button === 0) {
        downX = e.clientX;
        downY = e.clientY;
      }
    });

    window.addEventListener("pointermove", function (e) {
      if (draggingRmb) {
        var dx = e.clientX - lastX;
        var dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (e.shiftKey) {
          var panSpeed = camDist * 0.0018;
          camTarget.x -= (Math.cos(camYaw) * dx + Math.sin(camYaw) * dy) * panSpeed;
          camTarget.z -= (-Math.sin(camYaw) * dx + Math.cos(camYaw) * dy) * panSpeed;
          camTarget.x = Math.max(-95, Math.min(95, camTarget.x));
          camTarget.z = Math.max(-95, Math.min(95, camTarget.z));
        } else {
          camYaw -= dx * 0.0065;
          camPitch = Math.max(0.32, Math.min(1.28, camPitch + dy * 0.0055));
        }
        return;
      }

      if (onSlotHover) {
        var rect = dom.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        var fHits = raycaster.intersectObjects(flagsGroup.children, true);
        if (fHits.length > 0 && flagsGroup.visible) {
          var rootFlag = fHits[0].object;
          while (rootFlag.parent && rootFlag.parent !== flagsGroup) rootFlag = rootFlag.parent;
          onSlotHover({ type: "flag", data: rootFlag.userData, clientX: e.clientX, clientY: e.clientY });
          return;
        }
        onSlotHover(null);
      }
    });

    window.addEventListener("pointerup", function (e) {
      if (e.button === 2 || e.button === 1) {
        draggingRmb = false;
      } else if (e.button === 0) {
        var dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist < 8 && onSlotClick) {
          var rect = dom.getBoundingClientRect();
          pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          var hits = raycaster.intersectObjects(slotsGroup.children, true);
          if (hits.length > 0 && hits[0].object.userData.slotId) {
            onSlotClick(hits[0].object.userData.slotId);
          }
        }
      }
    });

    dom.addEventListener("wheel", function (e) {
      e.preventDefault();
      camDist = Math.max(24, Math.min(156, camDist + e.deltaY * 0.06));
    }, { passive: false });
  }

  function updateCamera(dt) {
    if (autoOrbit) {
      camYaw += dt * 0.14;
    } else if (followTarget) {
      camTarget.x += (followTarget.x - camTarget.x) * Math.min(1, dt * 4.5);
      camTarget.z += (followTarget.z - camTarget.z) * Math.min(1, dt * 4.5);
    }
    var cosP = Math.cos(camPitch);
    camera.position.set(
      camTarget.x + Math.sin(camYaw) * cosP * camDist,
      camTarget.y + Math.sin(camPitch) * camDist,
      camTarget.z + Math.cos(camYaw) * cosP * camDist
    );
    camera.lookAt(camTarget);
  }

  function onResize() {
    if (!container || !renderer || !camera) return;
    var w = container.clientWidth || window.innerWidth;
    var h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function renderFrame(dt) {
    updateCamera(dt);
    var t = performance.now() * 0.003;
    if (waterNormalTex) {
      waterNormalTex.offset.x = (t * 0.025) % 1;
      waterNormalTex.offset.y = (t * 0.015) % 1;
    }
    if (isNight) {
      for (var i = 0; i < torchLights.length; i++) {
        torchLights[i].intensity = 2.75 + Math.sin(t * 2.6 + i * 1.7) * 0.45;
      }
    }
    if (particlePoints) {
      particlePoints.rotation.y += dt * 0.022;
    }
    warningMeshes.forEach(function (fl, idx) {
      fl.position.y = Math.sin(t + idx) * 0.25;
    });
    renderer.render(scene, camera);
  }

  function setShadowsEnabled(enabled) {
    if (renderer) {
      renderer.shadowMap.enabled = !!enabled;
      scene.traverse(function (o) {
        if (o.material) o.material.needsUpdate = true;
      });
    }
  }

  function setCameraView(tx, ty, tz, yaw, pitch, dist) {
    autoOrbit = false;
    followTarget = null;
    camTarget.set(tx, ty, tz);
    if (typeof yaw === "number") camYaw = yaw;
    if (typeof pitch === "number") camPitch = pitch;
    if (typeof dist === "number") camDist = dist;
  }

  window.SVKQ.World = {
    init: init,
    renderFrame: renderFrame,
    setSlotHighlight: setSlotHighlight,
    setBuildingMesh: setBuildingMesh,
    setWarningFlags: setWarningFlags,
    setTimePhase: setTimePhase,
    setShadowsEnabled: setShadowsEnabled,
    setCameraView: setCameraView,
    setAutoOrbit: function (v) { autoOrbit = !!v; },
    setFollowTarget: function (pos) { followTarget = pos; },
    getCamYaw: function () { return camYaw; },
    getBuildingMesh: function (slotId) { return buildingMeshes[slotId] || null; },
    getUnitsGroup: function () { return unitsGroup; },
    getVfxGroup: function () { return vfxGroup; }
  };
})();
