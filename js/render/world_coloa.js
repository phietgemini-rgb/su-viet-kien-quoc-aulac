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
  var waterMaterials = [], boats = [], plants = [], birds, smoke, banners = [];
  var visualPreset = "day", graphicsTier = "high", phaseBlend = null;
  var skyUniforms, cameraKick = null;
  var shadowPreference = true, shadowDirty = true, frameNumber = 0, shadowRefreshes = 0;
  var shadowRendered = false, foundrySlotId = null;
  var lastRenderStats = null, torchDaylight = null, foliageGeometry = null, foliageMeshes = [];
  var timber = { receiver:[], caster:[], both:[] };
  var TIER = {
    high:{dpr:2, shadow:4096, idle:1, action:1, flora:2, lamps:12, atmosphereStride:1},
    medium:{dpr:1.35, shadow:2048, idle:10, action:4, flora:1, lamps:6, atmosphereStride:2},
    low:{dpr:1, shadow:0, idle:0, action:0, flora:0, lamps:3, atmosphereStride:0}
  };
  var slotsById={};
  CFG.BUILD_SLOTS.forEach(function(slot){slotsById[slot.id]=slot;});
  function terrainY(x, z) {
    if (z > 84 && z < 120) return -Math.sin((z - 84) / 36 * Math.PI) * 2.2;
    var r = Math.hypot(x,z);
    if (r <= 88) return 0;
    return Math.min(1,(r-88)/28) * Math.max(-0.3,(Math.sin(x*.055)*Math.cos(z*.05)+.6*Math.sin(x*.11+z*.08))*2.4+1.4);
  }
  function gradeTerrain(mat, grass, dirt, stone, rice) {
    mat.onBeforeCompile = function(shader) {
      Object.assign(shader.uniforms, {
        v3Grass: {value:grass}, v3Dirt:{value:dirt}, v3Stone:{value:stone}, v3Rice:{value:rice}
      });
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vV3XZ;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvV3XZ = (modelMatrix * vec4(position, 1.0)).xz;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vV3XZ; uniform sampler2D v3Grass,v3Dirt,v3Stone,v3Rice;")
        .replace("#include <map_fragment>", [
          "vec2 q=vV3XZ;",
          "float gr=sin(q.x*.28 + sin(q.y*.21))*sin(q.y*.34);",
          "float rim=length(q);",
          "float ruts=min(abs(q.x),abs(q.y));",
          "float track=(1.-smoothstep(3.0,6.8,ruts+gr*.7))*(1.-smoothstep(92.,113.,max(abs(q.x),abs(q.y))));",
          "float b1=1.-smoothstep(1.9,5.0,abs(rim-26.5)+gr*.5);",
          "float b2=1.-smoothstep(2.4,5.6,abs(rim-51.5)+gr*.5);",
          "float b3=1.-smoothstep(2.7,6.0,abs(rim-78.5)+gr*.5);",
          "float river=(1.-smoothstep(14.5,23.0,abs(q.y-102.)));",
          "float wet=max(max(max(b1,b2),b3),river);",
          "float crop=smoothstep(49.,60.,abs(q.x))*(1.-smoothstep(76.,87.,abs(q.x)))*smoothstep(51.,60.,abs(q.y))*(1.-smoothstep(78.,85.,abs(q.y)));",
          "vec3 g=mapTexelToLinear(texture2D(v3Grass,q*.074)).rgb;",
          "vec3 d=mapTexelToLinear(texture2D(v3Dirt,q*.106)).rgb;",
          "vec3 t=mapTexelToLinear(texture2D(v3Stone,q*.123)).rgb;",
          "vec3 l=mapTexelToLinear(texture2D(v3Rice,q*vec2(.18,.098))).rgb;",
          "diffuseColor.rgb *= mix(mix(mix(g*(.86+gr*.19),l,crop*.72),d*.68,wet*.86),mix(d,t,.52),track*.86);"
        ].join("\n"));
    };
  }
  function makeWater(kind, radius, width) {
    var U={time:{value:0}, night:{value:0}, warm:{value:0}, specDir:{value:new THREE.Vector3(.6,.65,.4)}, detail:{value:1}, normalTex:{value:waterNormalTex}, kind:{value:kind}, radius:{value:radius}, waterWidth:{value:width}};
    var m=new THREE.ShaderMaterial({
      uniforms:U, side:THREE.DoubleSide, fog:false,
      vertexShader:[
        "uniform float time,kind; varying vec3 wp;",
        "void main(){vec4 p=modelMatrix*vec4(position,1.);",
        "float a=sin(dot(p.xz,vec2(1.03,.43))+time*1.32)*.017+sin(dot(p.xz,vec2(.37,-.92))-time*1.15)*.010;",
        "p.y+=a; wp=p.xyz; gl_Position=projectionMatrix*viewMatrix*p;}"
      ].join("\n"),
      fragmentShader:[
        "varying vec3 wp; uniform float time,night,warm,kind,radius,waterWidth,detail; uniform vec3 specDir; uniform sampler2D normalTex;",
        "float caustic(vec2 p){return sin(p.x*4.4+sin(p.y*2.8))*sin(p.y*3.9-sin(p.x*2.1));}",
        "void main(){vec2 p=wp.xz; vec2 wv=vec2(sin(p.x*.71+p.y*.33+time*1.43),cos(p.x*.20-p.y*.81-time*1.12));",
        "vec2 n1=texture2D(normalTex,p*.056+vec2(time*.029,-time*.012)).rg*2.-1.;",
        "vec2 n2=texture2D(normalTex,p*.131+vec2(-time*.021,time*.035)).rg*2.-1.;",
        "vec2 nn=wv*.07+(n1*.11+n2*.064)*detail; vec3 N=normalize(vec3(nn.x,1.,nn.y));",
        "vec3 V=normalize(cameraPosition-wp); float f=pow(1.-max(dot(N,V),0.),4.5);",
        "float bank=(kind<.5)?waterWidth-abs(p.y-102.):(kind<1.5)?waterWidth-abs(length(p)-radius):waterWidth-abs(p.x-22.);",
        "float edge=(1.-smoothstep(.05,max(1.0,waterWidth*.38),bank));",
        "vec3 shoal=mix(vec3(.11,.27,.24),vec3(.038,.105,.120),night);",
        "vec3 deep=mix(vec3(.021,.139,.176),vec3(.013,.037,.095),night);",
        "vec3 refl=mix(mix(vec3(.20,.41,.45),vec3(.42,.28,.19),warm),vec3(.036,.080,.173),night);",
        "vec3 h=normalize(V+specDir); float hi=pow(max(dot(N,h),0.),55.);",
        "float foam=(1.-smoothstep(.04,.60+wv.x*.22,bank))*smoothstep(.10,.80,caustic(p+vec2(time*.13,-time*.22)));",
        "float g=(.50+.50*sin(p.y*1.87+sin(p.x*.33+time*.6)))*exp(-abs(p.x)*.019);",
        "vec3 col=mix(mix(deep,shoal,edge*.88),refl,.21+.64*f);",
        "col+=mix(vec3(.90,.73,.47),vec3(.42,.56,.84),night)*hi*(.46+detail*.38);",
        "col+=foam*mix(vec3(.20,.28,.25),vec3(.07,.11,.15),night);",
        "col+=night*vec3(.091,.047,.006)*g*(.20+.36*edge);",
        "gl_FragColor=vec4(col,1.);",
        "#include <tonemapping_fragment>",
        "#include <encodings_fragment>",
        "}"
      ].join("\n")
    });
    waterMaterials.push(U);
    return m;
  }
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

    skyUniforms = { top:{value:new THREE.Color("#538dc7")}, mid:{value:new THREE.Color("#e8d6b3")}, low:{value:new THREE.Color("#647958")}, sun:{value:new THREE.Color("#fff4cf")}, sunDir:{value:new THREE.Vector3(.60,.66,.45)} };
    skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(280, 24, 16),
      new THREE.ShaderMaterial({uniforms:skyUniforms, side:THREE.BackSide, depthWrite:false,
        vertexShader:"varying vec3 vSky; void main(){vSky=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:[
          "varying vec3 vSky;uniform vec3 top,mid,low,sun,sunDir;",
          "void main(){vec3 d=normalize(vSky);float g=smoothstep(-.12,.62,d.y);",
          "vec3 col=mix(mix(low,mid,smoothstep(-.30,.035,d.y)),top,g);",
          "float a=max(dot(d,sunDir),0.); col+=sun*(pow(a,14.)*.12+pow(a,72.)*.28+pow(a,1250.)*.35);",
          "gl_FragColor=vec4(col,1.);",
          "#include <tonemapping_fragment>",
          "#include <encodings_fragment>",
          "}"
        ].join("\n")
      })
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
    renderer.info.autoReset = false;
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
    buildV3Wildlife();
    setVisualPreset("day", true);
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
      [46, 3.6, 5], [-46, 3.6, -5], [-5, 3.6, 72], [5, 3.6, 72],
      [-4,3.1,22],[4,3.1,22],[-4,3.1,-22],[4,3.1,-22],
      [-23,3.1,-4],[23,3.1,4],[-47,3.4,4],[47,3.4,-4],
      [-72,3.4,-4],[72,3.4,4],[-9,3.4,84],[9,3.4,84]
    ];
    var flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa3b });
    for (var i = 0; i < torchCoords.length; i++) {
      var tx = torchCoords[i][0], ty = torchCoords[i][1], tz = torchCoords[i][2];
      var pl = new THREE.PointLight(0xff8c2b, 0, 25, 1.5);
      pl.position.set(tx, ty + 0.3, tz);
      if (i < 12) scene.add(pl);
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
      var halo = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(),color:0xffad54, depthWrite:false, opacity:.27, blending:THREE.AdditiveBlending}));
      halo.scale.setScalar(2.65);
      flame.add(halo);
      torchFlames.push(flame);
    }
  }

  var glowTexCache;
  function glowTexture() {
    if (glowTexCache) return glowTexCache;
    var c=document.createElement("canvas"); c.width=c.height=64;
    var ctx=c.getContext("2d"), g=ctx.createRadialGradient(32,32,0,32,32,31);
    g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(.29,"rgba(255,255,255,.55)"); g.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle=g; ctx.fillRect(0,0,64,64);
    glowTexCache=new THREE.CanvasTexture(c); return glowTexCache;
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
      var y = terrainY(x,z);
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
    gradeTerrain(terrainMat,grassDiff,earthDiff,stoneDiff,loadPbrTex("assets/textures/tex_rice_diffuse.jpg",true,1,1));
    var ground = new THREE.Mesh(terrainGeo, terrainMat);
    ground.receiveShadow = true;
    worldGroup.add(ground);

    // Mặt nước Sông Hoàng Giang (nhấp nhô lấp lánh bằng normalMap cuộn)
    var riverMat=makeWater(0,0,16.1);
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
      color: new THREE.Color("#c09773"),
      envMapIntensity: .54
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
      var moat = new THREE.Mesh(moatGeo, makeWater(1,rg.moatR,rg.moatW*.48));
      moat.rotation.x = -Math.PI / 2;
      moat.position.y = 0.08;
      moat.receiveShadow = true;
      worldGroup.add(moat);

      var step = (Math.PI * 2) / rg.segs;
      var arcLen = (2 * Math.PI * rg.r / rg.segs) * 1.07;
      var segGeo = createRammedWallSegment(arcLen, rg.wallH, rg.wBot, rg.wTop);
      var walls=[], tops=[];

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
        walls.push([wx,0,wz,1,1,1,-ang]);
        if(i%2===0)tops.push([wx,rg.wallH+.25,wz,1,1,1,-ang]);
      }
      placeInstances(segGeo,wallMat,walls,true);
      placeInstances(new THREE.BoxGeometry(.32,.55,arcLen*.85),palisadeMat,tops,true);

      // One normalized cube batch per shadow policy preserves all twelve bridges.
      gateAngles.forEach(function (ga) {
        var bx = Math.cos(ga) * rg.moatR, bz = Math.sin(ga) * rg.moatR;
        function beam(bucket, x, y, z, w, h, d) {
          timber[bucket].push([bx+x*Math.cos(ga)-z*Math.sin(ga),y,bz+x*Math.sin(ga)+z*Math.cos(ga),w,h,d,-ga]);
        }
        beam("both",0,.26,0,rg.moatW+3.4,.42,7.6);
        var n=Math.ceil((rg.moatW+3.30)/.47);
        for(var j=0;j<n;j++)beam("receiver",(j-(n-1)*.5)*.47,.505,0,.44,.09,7.59);
        [-3.55,3.55].forEach(function(rz){
          beam("caster",0,.72,rz,rg.moatW+3.2,.52,.24);
          for(var pi=0;pi<5;pi++)beam("caster",(pi-2)*(rg.moatW+2.9)*.25,.74,rz,.24,1.26,.26);
        });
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
      color: new THREE.Color("#c6b59e"),
      envMapIntensity: .62
    });
    var plaza = new THREE.Mesh(new THREE.CylinderGeometry(18, 18.5, 0.14, 36), plazaMat);
    plaza.position.set(0, 0.05, 0);
    plaza.receiveShadow = true;
    worldGroup.add(plaza);

    // Kênh dẫn nước nối Hào Ngoại vào Sông Hoàng Giang
    var canal = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 22), makeWater(2,0,3.2));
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

    buildBankPlanting();
    buildRiverfront();
    var timberGeo=new THREE.BoxGeometry(1,1,1);
    placeInstances(timberGeo,woodBridgeMat,timber.both,true);
    placeInstances(timberGeo,woodBridgeMat,timber.caster,true,false);
    placeInstances(timberGeo,woodBridgeMat,timber.receiver,false);
    addRiverBanners();
  }

  function placeInstances(geo,mat,specs,cast,receive) {
    var mesh=new THREE.InstancedMesh(geo,mat,specs.length);
    var dummy=new THREE.Object3D();
    specs.forEach(function(p,i) {
      dummy.position.set(p[0],p[1],p[2]); dummy.scale.set(p[3],p[4],p[5]); dummy.rotation.set(p[7]||0,p[6]||0,p[8]||0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;
    mesh.castShadow=!!cast; mesh.receiveShadow=receive!==false;
    worldGroup.add(mesh); return mesh;
  }
  function buildBankPlanting(){
    var trunks=[], crownA=[], crownB=[], reeds=[], rocks=[];
    for(var i=0;i<148;i++){
      var a=i*2.399963, r=i<30?32+i%10:i<66?57+i%11:89+i%47;
      var x=Math.cos(a)*r,z=Math.sin(a)*r;
      if(Math.abs(x)<10||Math.abs(z)<10||(z>80&&z<125)||CFG.BUILD_SLOTS.some(function(slot){return Math.hypot(slot.x-x,slot.z-z)<6;}))continue;
      var y=terrainY(x,z), k=.78+(i%6)*.095;
      if(i%9===0){rocks.push([x,y+.26,z,1.9*k,.68*k,1.35*k,a]);continue;}
      if(i%3===0){
        for(var j=0;j<4;j++){
          var h=(2.6+(j%4)*.54)*k, dx=(j-1.5)*.46;
          reeds.push([x+dx,y+h*.49,z+Math.sin(j)*.63,.115*k,h,.115*k,a,Math.sin(j+1)*.10,j*.075-.12]);
          crownB.push([x+dx+j*.08,y+h*.91,z+Math.sin(j)*.58,1.02*k,.53*k,.56*k,a]);
        }
      }else{
        trunks.push([x,y+1.68*k,z,.46*k,3.45*k,.46*k,a,0,.03]);
        for(var j=0;j<5;j++){
          var f=j*2.39996+i;
          var xx=x+Math.cos(f)*1.55*k, zz=z+Math.sin(f)*1.15*k, yy=y+(3.45+(j%3)*.47)*k;
          (j%2?crownA:crownB).push([xx,yy,zz,(1.25+(j%3)*.19)*k,(.88+(j%3)*.13)*k,(1.10+(j%2)*.18)*k,f]);
        }
      }
    }
    for(var i=0;i<116;i++){
      var x=-138+i*2.39, z=(i%2?82.4:119.9)+Math.sin(i*1.66)*1.7;
      if(Math.abs(x)<14 || Math.abs(x-22)<4)continue;
      var y=terrainY(x,z), k=.65+(i%7)*.085;
      for(var j=0;j<3;j++) reeds.push([x+j*.3,y+k*.52,z+Math.cos(j*2)*.33,.067,k,.067,i,.24*Math.sin(i+j),.22*Math.cos(i+j)]);
    }
    placeInstances(new THREE.CylinderGeometry(.62,1,1,8),PA.mat("#5b4930",{roughness:.98}),trunks,true);
    placeInstances(new THREE.CylinderGeometry(.63,1,1,7),PA.mat("#7f8744",{roughness:.91}),reeds,true);
    var leafTile=document.createElement("canvas");leafTile.width=leafTile.height=128;
    var ctx=leafTile.getContext("2d");ctx.fillStyle="#536548";ctx.fillRect(0,0,128,128);
    var hash=0x4c4143;function noise(){return ((hash=(1664525*hash+1013904223)>>>0)/4294967296);}
    var palettes=["#647c40","#779052","#435b39","#819660","#566e3f","#344e37"];
    for(var n=0;n<1450;n++){
      var px=noise()*128,py=noise()*128,b=1.2+noise()*3,w=.7+noise()*1.1,l=noise()*6.28;
      ctx.fillStyle=palettes[(n+Math.floor(noise()*7))%palettes.length];
      for(var cx=-1;cx<=1;cx++)for(var cz=-1;cz<=1;cz++){
        if (cx&&px>4&&px<124 || cz&&py>4&&py<124)continue;
        ctx.beginPath();ctx.ellipse(px+cx*128,py+cz*128,b,w,l,0,6.2832);ctx.fill();
      }
    }
    var leafMap=new THREE.CanvasTexture(leafTile);leafMap.encoding=THREE.sRGBEncoding;
    leafMap.wrapS=leafMap.wrapT=THREE.RepeatWrapping;leafMap.repeat.set(1.8,1.2);
    var lush=new THREE.MeshStandardMaterial({map:leafMap,color:0xc1ce9e,roughness:.92,envMapIntensity:.37});
    var deep=new THREE.MeshStandardMaterial({map:leafMap,color:0x83996d,roughness:.96,envMapIntensity:.30});
    [lush,deep].forEach(function(m) {
      var u={value:0};m.onBeforeCompile=function(sh){sh.uniforms.coloaWind=u;sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nuniform float coloaWind;").replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed.x += .047*sin(coloaWind+instanceMatrix[3].x*.07+position.y*1.7);");};
      plants.push(u);
    });
    foliageGeometry=[0,1,2].map(function(detail){return new THREE.IcosahedronGeometry(1,detail);});
    foliageMeshes=[
      placeInstances(foliageGeometry[2],lush,crownA,true),
      placeInstances(foliageGeometry[2],deep,crownB,true)
    ];
    placeInstances(new THREE.DodecahedronGeometry(1,1),PA.mat("#898779",{roughness:.92}),rocks,true);
  }
  function buildRiverfront() {
    function box(x,y,z,w,h,d){timber.both.push([x,y,87.3+z,w,h,d,0]);}
    box(0,.57,0,8.0,.24,11.0);
    for(var i=0;i<22;i++)box(0,.719,(i-10.5)*.49,7.99,.06,.46);
    [-3.72,3.72].forEach(function(x){
      box(x,1.32,-.10,.16,.15,10.3);
      for(var i=0;i<6;i++)box(x,.31,(i-2.5)*2.05,.30,2.72,.34);
    });
    [-5,5].forEach(function(x){box(x,.22,3.72,2.2,.24,3.1);});
    var loader=window.SVKQ.AssetLoader;
    if(!loader||!loader.createEnvironmentMesh) return;
    [-12,12,22].forEach(function(x,i){
      var boat=loader.createEnvironmentMesh("env_warboat_coloa");
      if(!boat) return;
      var rise=-.43, z=92+i*3.1;
      boat.position.set(x,rise,z);boat.rotation.y=(i%2?-1:1)*(1.40+i*.1);worldGroup.add(boat);boats.push([boat,rise]);
    });
  }
  function addRiverBanners(){
    var poleMat=PA.mat("#6b4f2d",{roughness:.82});
    var c=document.createElement("canvas"); c.width=192;c.height=112;
    var g=c.getContext("2d");g.fillStyle="#913426";g.fillRect(0,0,192,112);
    g.strokeStyle="#dbad69";g.lineWidth=5;g.strokeRect(7,7,178,98);g.lineWidth=2;g.strokeRect(14,14,164,84);
    g.fillStyle="#e4bd78";g.beginPath();g.moveTo(49,66);g.quadraticCurveTo(89,25,128,49);g.lineTo(158,40);g.lineTo(134,59);g.lineTo(146,77);g.lineTo(112,65);g.quadraticCurveTo(82,86,55,82);g.lineTo(78,63);g.closePath();g.fill();
    g.beginPath();g.arc(58,39,9,0,Math.PI*2);g.fill();
    var tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;
    var mat=new THREE.MeshStandardMaterial({map:tex,side:THREE.DoubleSide,roughness:.79});
    [[-5.9,81.0],[5.9,81.0],[-4.7,22],[4.7,-22],[-51.5,4.2],[51.5,-4.2]].forEach(function(p,i){
      var pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.15,5.8,8),poleMat);
      pole.position.set(p[0],2.90,p[1]);pole.castShadow=true;worldGroup.add(pole);
      var plane=new THREE.PlaneGeometry(2.6,1.54,10,4);plane.translate(1.3,0,0);
      var flag=new THREE.Mesh(plane,mat);flag.position.set(p[0],4.80,p[1]);flag.rotation.y=i*.61;
      worldGroup.add(flag);banners.push(flag);
    });
  }

  function buildV3Wildlife(){
    var birdGeo=new THREE.BufferGeometry();
    birdGeo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(9*6*3),3));
    birds=new THREE.Mesh(birdGeo,new THREE.MeshBasicMaterial({color:0x363b33,side:THREE.DoubleSide}));
    birds.frustumCulled=false;worldGroup.add(birds);
    var smokeGeo=new THREE.BufferGeometry();
    smokeGeo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(16*3),3));
    smoke = new THREE.Points(smokeGeo,new THREE.PointsMaterial({map:glowTexture(),color:0x9d947f,size:4.5,depthWrite:false,transparent:true,opacity:.26}));
    smoke.frustumCulled=false;worldGroup.add(smoke);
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
    shadowDirty=true;
    if(type!=="foundry" && slotId===foundrySlotId) {
      foundrySlotId=null;
      Object.keys(buildingMeshes).some(function(id){
        if(id!==slotId&&buildingMeshes[id].userData.buildingType==="foundry"){foundrySlotId=id;return true;}
        return false;
      });
    }
    if (buildingMeshes[slotId]) {
      buildingsGroup.remove(buildingMeshes[slotId]);
      delete buildingMeshes[slotId];
    }
    if (!type) return null;
    var slot = slotsById[slotId];
    if (!slot) return null;
    if(type==="foundry" && foundrySlotId===null)foundrySlotId=slotId;
    var mesh = window.SVKQ.AssetLoader.createBuildingMesh(type, level);
    mesh.position.set(slot.x, 0, slot.z);
    if ((type === "gate" || type === "trap") && Math.abs(slot.x) > Math.abs(slot.z)) {
      mesh.rotation.y = Math.PI / 2;
    }
    buildingsGroup.add(mesh);
    mesh.userData.buildingType=type;
    buildingMeshes[slotId] = mesh;
    return mesh;
  }

  function setWarningFlags(waveDef) {
    shadowDirty=true;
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

  var PHASE={
    dawn:["#738aa8","#eac08b","#87917d","#e6c5a3","#efb173","#586045","#ffd1a0","#99afcb",.60,1.38,.46,1.08,70,32,-71,.58,0],
    day:["#538dc7","#e8d6b3","#777f55","#cde0cc","#fff1d0","#45563b","#ffe6b3","#9bc2ee",.66,1.48,.38,.99,84,74,62,0,0],
    dusk:["#44597d","#e8b482","#756c5d","#bd9280","#ffd3a7","#605d57","#ffbf82","#9ca6d1",.59,1.35,.52,1.11,-86,27,56,.89,0],
    night:["#0e172f","#35465f","#232d3e","#25334d","#819cca","#303642","#a8beef","#6786bd",.53,.71,.45,1.03,-70,56,-50,.0,1]
  };
  function setTimePhase(nightMode) {
    isNight=!!nightMode;
    setVisualPreset(isNight?"night":"day");
    flagsGroup.visible=!isNight;
    setSlotHighlight(null);
  }
  function setVisualPreset(preset, immediate) {
    if(!Object.prototype.hasOwnProperty.call(PHASE,preset)||!scene||!hemiLight)return false;
    visualPreset=preset;
    shadowDirty=true;
    var endpoint=PHASE[preset], cs=endpoint.slice(0,8).map(function(x){return new THREE.Color(x);});
    var cols=[skyUniforms.top.value,skyUniforms.mid.value,skyUniforms.low.value,scene.fog.color,hemiLight.color,hemiLight.groundColor,dirLight.color,rimLight.color];
    var target=[endpoint[8],endpoint[9],endpoint[10],endpoint[11],endpoint[15],endpoint[16]];
    var now=[hemiLight.intensity,dirLight.intensity,rimLight.intensity,renderer.toneMappingExposure,waterMaterials[0].warm.value,waterMaterials[0].night.value];
    phaseBlend={age:0, cols:cols,from:cols.map(function(c){return c.clone();}),to:cs,n0:now,n1:target,p0:dirLight.position.clone(),p1:new THREE.Vector3(endpoint[12],endpoint[13],endpoint[14])};
    scene.environment=preset==="night"?envNightRT.texture:envDayRT.texture;
    if(immediate)blendLight(1);
    return true;
  }
  function blendLight(dt){
    if(!phaseBlend)return;
    var B=phaseBlend; B.age+=dt;
    var x=Math.min(1,B.age/.78);var t=x*x*(3-2*x);
    B.cols.forEach(function(c,i){c.copy(B.from[i]).lerp(B.to[i],t);});
    var v=B.n0.map(function(n,i){return n+(B.n1[i]-n)*t;});
    hemiLight.intensity=v[0];dirLight.intensity=v[1];rimLight.intensity=v[2];renderer.toneMappingExposure=v[3];
    dirLight.position.copy(B.p0).lerp(B.p1,t);
    skyUniforms.sun.value.copy(dirLight.color);
    skyUniforms.sunDir.value.copy(dirLight.position).normalize();
    waterMaterials.forEach(function(m){m.warm.value=v[4];m.night.value=v[5];m.specDir.value.copy(skyUniforms.sunDir.value);});
    scene.background.copy(scene.fog.color);
    if(x===1){phaseBlend=null;shadowDirty=true;}
  }
  function syncShadowPolicy(){
    var enabled=shadowPreference&&graphicsTier!=="low";
    if(renderer.shadowMap.enabled!==enabled){
      renderer.shadowMap.enabled=enabled;
      scene.traverse(function(o){
        if(Array.isArray(o.material))o.material.forEach(function(m){m.needsUpdate=true;});
        else if(o.material)o.material.needsUpdate=true;
      });
    }
    renderer.shadowMap.autoUpdate=graphicsTier==="high"&&enabled;
    shadowDirty=true;
  }
  function syncTorchPolicy(night){
    var a=TIER[graphicsTier], light=night>.22;
    if(torchDaylight===light)return;
    torchDaylight=light;
    for(var i=0;i<torchLights.length;i++)torchLights[i].visible=light&&i<a.lamps;
  }
  function setGraphicsTier(tier) {
    if(!Object.prototype.hasOwnProperty.call(TIER,tier)||!renderer)return false;
    if(tier===graphicsTier)return true;
    graphicsTier=tier;
    var p=TIER[tier], dpr=Math.min(window.devicePixelRatio||1,p.dpr);
    if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);
    if(p.shadow && dirLight.shadow.mapSize.x!==p.shadow){
      dirLight.shadow.mapSize.set(p.shadow,p.shadow);
      if(dirLight.shadow.map){dirLight.shadow.map.dispose();dirLight.shadow.map=null;}
    }
    if(!p.shadow && dirLight.shadow.map){dirLight.shadow.map.dispose();dirLight.shadow.map=null;}
    syncShadowPolicy();
    waterMaterials.forEach(function(m){m.detail.value=tier==="low"?.4:1;});
    foliageMeshes.forEach(function(m){m.geometry=foliageGeometry[p.flora];});
    if(particlePoints)particlePoints.visible=tier!=="low";
    if(birds)birds.visible=tier!=="low";
    torchDaylight=null;
    syncTorchPolicy(waterMaterials[0]?waterMaterials[0].night.value:0);
    return true;
  }
  function applyModelTier(tier){
    var loader=window.SVKQ.AssetLoader;
    if(!scene||!loader||typeof loader.updateVariant!=="function"||!Object.prototype.hasOwnProperty.call(TIER,tier))return 0;
    var roots=[];
    scene.traverse(function(o){if(o.userData&&o.userData.svkqVariant)roots.push(o);});
    roots.forEach(function(o){loader.updateVariant(o,tier);});
    if(roots.length)shadowDirty=true;
    return roots.length;
  }
  function getRenderStats(){
    return lastRenderStats ? Object.assign({},lastRenderStats) : null;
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
    if(cameraKick) {
      cameraKick.age+=dt;
      var w=cameraKick.age/cameraKick.duration;
      if(w>=1)cameraKick=null;
      else {
        var off=cameraKick.amount*(1-w)*(1-w)*Math.sin(w*22);
        camera.position.x+=off*Math.cos(camYaw);
        camera.position.z-=off*Math.sin(camYaw);
        camera.position.y+=off*.36;
      }
    }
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
    var t=performance.now()*.001;
    blendLight(dt);
    var night=waterMaterials[0]?waterMaterials[0].night.value:0;
    var budget=TIER[graphicsTier];
    var atmosphere=budget.atmosphereStride>0 && frameNumber%budget.atmosphereStride===0;
    frameNumber++;
    syncTorchPolicy(night);
    waterMaterials.forEach(function(m){m.time.value=t;});
    plants.forEach(function(u){u.value=t*1.13;});
    boats.forEach(function(b,i){b[0].position.y=b[1]+Math.sin(t*.78+i*.97)*.085;b[0].rotation.z=Math.cos(t*.70+i)*.028;});
    for(var i=0;i<torchFlames.length;i++){
      var f=torchFlames[i]; f.visible=night>.25;
      if(!f.visible)continue;
      var puff=.88+.17*Math.sin(t*8+i*2.1)+.08*Math.sin(t*14.7+i);
      f.scale.set(.77*puff,1.38*puff,.77*puff);
      if(i<budget.lamps)torchLights[i].intensity=night*(1.9+puff*.85);
    }
    if(particlePoints){
      particlePoints.rotation.y+=dt*.022;
      particlePoints.material.color.setHex(night>.5?0xffc679:0xffe9bb);
      particlePoints.material.size=night>.5?1.05:.47; particlePoints.material.opacity=night>.5?.73:.29;
    }
    if(atmosphere){
      banners.forEach(function(f,i){
        var p=f.geometry.attributes.position;
        for(var j=0;j<p.count;j++){var x=p.getX(j);p.setZ(j,Math.sin(t*2.3-x*2.6+i*.7)*x*.12);}
        p.needsUpdate=true;
      });
      if(birds){
        birds.visible=night<.55;
        var bv=birds.geometry.attributes.position;
        for(var i=0;i<9;i++){
          var a=t*.12+i*.245,x=Math.sin(a)*72,z=Math.cos(a)*54-23,y=23+Math.sin(i*2)*3;
          var wing=Math.sin(t*5+i)*.82, k=i*6, tx=Math.sin(a)*.48,tz=Math.cos(a)*.37;
          bv.setXYZ(k,x,y,z);bv.setXYZ(k+1,x+tz*2,y+wing,z+tx*2);bv.setXYZ(k+2,x-tx,y-.15,z+tz);
          bv.setXYZ(k+3,x,y,z);bv.setXYZ(k+4,x-tz*2,y+wing,z-tx*2);bv.setXYZ(k+5,x-tx,y-.15,z+tz);
        }
        bv.needsUpdate=true;
      }
    }
    if(smoke){
      var foundry=foundrySlotId ? slotsById[foundrySlotId] : null;
      smoke.visible=!!foundry&&budget.atmosphereStride>0;
      if(smoke.visible&&atmosphere){
        var a=smoke.geometry.attributes.position;
        for(var i=0;i<a.count;i++){
          var g=(i/a.count+t*.21)%1;
          a.setXYZ(i,foundry.x+.9+g*3.9+Math.sin(i*1.81+t)*g*.65,3.2+g*7.6,foundry.z+.6+Math.sin(g*2.16+i)*g*.81);
        }
        a.needsUpdate=true;
      }
    }
    warningMeshes.forEach(function (fl, idx) {
      fl.position.y = Math.sin(t + idx) * 0.25;
    });
    var cadence=(isNight||phaseBlend)?budget.action:budget.idle;
    shadowRendered=renderer.shadowMap.enabled&&
      (renderer.shadowMap.autoUpdate||shadowDirty||(cadence>0&&frameNumber%cadence===0));
    if(shadowRendered){
      renderer.shadowMap.needsUpdate=true;
      shadowDirty=false;
      shadowRefreshes++;
    }
    renderer.info.reset();
    renderer.render(scene, camera);
    var r=renderer.info.render;
    lastRenderStats={
      calls:r.calls, triangles:r.triangles, points:r.points, lines:r.lines,
      frame:frameNumber, tier:graphicsTier, shadows:renderer.shadowMap.enabled,
      shadowRendered:shadowRendered, shadowRefreshes:shadowRefreshes,
      shadowSize:renderer.shadowMap.enabled?dirLight.shadow.mapSize.x:0,
      shadowCadence:renderer.shadowMap.enabled?cadence:0,
      torchLights:torchDaylight?budget.lamps:0,
      width:renderer.domElement.width,height:renderer.domElement.height
    };
  }

  function setShadowsEnabled(enabled) {
    shadowPreference=!!enabled;
    if(renderer)syncShadowPolicy();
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
    setVisualPreset: setVisualPreset,
    setGraphicsTier: setGraphicsTier,
    getGraphicsTier: function(){ return graphicsTier; },
    applyModelTier: applyModelTier,
    getRenderStats: getRenderStats,
    setCameraView: setCameraView,
    getCameraView: function(){return [camTarget.x,camTarget.y,camTarget.z,camYaw,camPitch,camDist];},
    kickCamera: function(amount,duration){
      if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
      cameraKick={amount:Math.min(.24,Math.max(0,+amount||0)),duration:Math.min(.55,Math.max(.01,+duration||.30)),age:0};
    },
    setAutoOrbit: function (v) { autoOrbit = !!v; },
    setFollowTarget: function (pos) { followTarget = pos; },
    getCamYaw: function () { return camYaw; },
    getBuildingMesh: function (slotId) { return buildingMeshes[slotId] || null; },
    getUnitsGroup: function () { return unitsGroup; },
    getVfxGroup: function () { return vfxGroup; }
  };
})();
