/**
 * =============================================================================
 * SỬ VIỆT KIẾN QUỐC — CHƯƠNG I: ÂU LẠC (THÀNH CỔ LOA & NỎ THẦN)
 * Module VO27: Hệ thống hiệu ứng hạt 3D VFX tối ưu Pool cho Three.js r128
 * Global API : window.SVKQ_VFX_EXT (cũng gắn vào window.SVKQ.VfxExt)
 * =============================================================================
 * Tính năng cốt lõi:
 *  - Zero-GC Object Pooling cho Three.js r128 (Points BufferGeometry + InstancedMesh)
 *  - Mưa tên & loạt bắn Nỏ Thần Liên Châu có quỹ đạo parabol + vệt sáng vàng đồng
 *  - Vòng sóng Trống Đồng Đông Sơn đa lớp (kỹ năng [E] cổ vũ & hồi máu)
 *  - Tia lửa đúc đồng lò rèn, tàn lửa đuốc ban đêm, tia va chạm giáp sắt
 *  - Bụi hành quân, bụi voi chiến giẫm đạp, bụi dựng thành & sụp đổ công trình
 *  - Sóng nước & bọt nước sông Hoàng Giang (thuyền chiến, thuyền đổ bộ, lội hào)
 *  - Tự thích nghi ngày/đêm theo ASSET_STYLE_CONTRACT.json & 3 mức chất lượng Steam
 * =============================================================================
 */
(function (globalScope) {
  "use strict";

  const VERSION = "1.0.0";

  /**
   * Bảng màu chuẩn đồng bộ trực tiếp từ ASSET_STYLE_CONTRACT.json
   */
  const PALETTE = Object.freeze({
    earthLight: 0xb99164,
    earthDark: 0x8f6a43,
    woodWarm: 0xc89b54,
    woodDark: 0x7d522d,
    bronzeBright: 0xc79a3b,
    bronzeDark: 0x8c6824,
    bronzePatina: 0x4a7c6f,
    riceGold: 0xdfb94c,
    bambooGreen: 0x5e8c3e,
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
   * Các gói cấu hình giới hạn pool cho 3 mức chất lượng đồ họa
   */
  const QUALITY_PRESETS = Object.freeze({
    low: Object.freeze({
      maxAdditiveParticles: 500,
      maxMatteParticles: 450,
      maxVolleyBolts: 120,
      maxShockRings: 48,
      spawnScale: 0.55,
    }),
    medium: Object.freeze({
      maxAdditiveParticles: 950,
      maxMatteParticles: 850,
      maxVolleyBolts: 220,
      maxShockRings: 72,
      spawnScale: 0.85,
    }),
    high: Object.freeze({
      maxAdditiveParticles: 1400,
      maxMatteParticles: 1200,
      maxVolleyBolts: 320,
      maxShockRings: 96,
      spawnScale: 1.0,
    }),
  });

  function clamp(v, lo, hi) {
    if (!Number.isFinite(v)) return lo;
    return v < lo ? lo : v > hi ? hi : v;
  }

  function safeNum(v, fallback) {
    return Number.isFinite(v) ? v : fallback;
  }

  function randRange(minVal, maxVal) {
    return minVal + Math.random() * (maxVal - minVal);
  }

  function unpackHexRgb(hexInt, outArr, offset) {
    const c = (hexInt >>> 0) & 0xffffff;
    outArr[offset] = ((c >> 16) & 255) / 255;
    outArr[offset + 1] = ((c >> 8) & 255) / 255;
    outArr[offset + 2] = (c & 255) / 255;
  }

  /**
   * Tạo texture hạt tròn mềm phát sáng bằng Canvas 2D (offline 100%, không cần file ảnh ngoài)
   */
  function createRadialSpriteTexture(THREE, innerAlpha, sharpness) {
    if (typeof document === "undefined" || !document.createElement) {
      return null;
    }
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    const midStop = clamp(sharpness, 0.15, 0.75);
    grad.addColorStop(0.0, `rgba(255, 255, 255, ${clamp(innerAlpha, 0.2, 1.0)})`);
    grad.addColorStop(midStop, `rgba(255, 255, 255, ${(innerAlpha * 0.65).toFixed(3)})`);
    grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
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

      // Mảng cấu trúc dữ liệu phẳng (Struct-of-Arrays) để tránh rác bộ nhớ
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

      // BufferAttributes GPU
      this.positions = new Float32Array(this.maxCount * 3);
      this.colors = new Float32Array(this.maxCount * 3);

      // Khởi tạo ẩn tất cả hạt ra ngoài tầm nhìn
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
      if (options.map) {
        matConfig.map = options.map;
      }
      this.material = new THREE.PointsMaterial(matConfig);
      this.points = new THREE.Points(this.geometry, this.material);
      this.points.frustumCulled = false;
      this.points.name = options.name || "SVKQ_VfxPointPool";
      this.dirty = false;
    }

    allocateSlot() {
      // Quét vòng tròn O(1) trung bình, tái sử dụng slot cũ nhất nếu đầy pool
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
      const rgbStart = [0, 0, 0];
      const rgbEnd = [0, 0, 0];
      unpackHexRgb(startHex, rgbStart, 0);
      unpackHexRgb(endHex, rgbEnd, 0);

      const brightness = clamp(safeNum(cfg.brightness, 1.0), 0.1, 2.5);
      this.baseR[idx] = rgbStart[0] * brightness;
      this.baseG[idx] = rgbStart[1] * brightness;
      this.baseB[idx] = rgbStart[2] * brightness;
      this.endR[idx] = rgbEnd[0] * brightness;
      this.endG[idx] = rgbEnd[1] * brightness;
      this.endB[idx] = rgbEnd[2] * brightness;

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

        // Nội suy màu & tắt dần êm ở 35% cuối vòng đời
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
   * Pool InstancedMesh cho vòng sóng Trống Đồng, gợn sóng sông Hoàng Giang & xung kích
   */
  class ShockRingPool {
    constructor(THREE, maxCount) {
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

      // RingGeometry chuẩn r128 xoay nằm phẳng mặt đất (+Y lên)
      this.geometry = new THREE.RingGeometry(0.76, 1.0, 28, 1);
      this.geometry.rotateX(-Math.PI / 2);

      this.material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.maxCount);
      this.mesh.frustumCulled = false;
      this.mesh.name = "SVKQ_VfxShockRings";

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
        // Ease-out bậc 2 giúp vòng sóng bật mạnh lúc đầu và lan mượt về biên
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
   * Pool InstancedMesh cho Mưa Tên & Mũi Tên Nỏ Thần bay parabol (+Z forward)
   */
  class VolleyBoltPool {
    constructor(THREE, maxCount) {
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

      // Mũi tên 3 cạnh Cổ Loa + vệt sáng kéo dài dọc trục +Z
      this.geometry = new THREE.CylinderGeometry(0.035, 0.085, 1.35, 5, 1);
      this.geometry.rotateX(Math.PI / 2);

      this.material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
      });

      this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.maxCount);
      this.mesh.frustumCulled = false;
      this.mesh.name = "SVKQ_VfxArrowVolley";

      this._mat4 = new THREE.Matrix4();
      this._pos = new THREE.Vector3();
      this._prevPos = new THREE.Vector3();
      this._dir = new THREE.Vector3();
      this._up = new THREE.Vector3(0, 1, 0);
      this._forward = new THREE.Vector3(0, 0, 1);
      this._quat = new THREE.Quaternion();
      this._scale = new THREE.Vector3(1, 1, 1);
      this._color = new THREE.Color();
      this._zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

      for (let i = 0; i < this.maxCount; i++) {
        this.mesh.setMatrixAt(i, this._zeroMat);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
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
        const hex = cfg.color !== undefined
          ? cfg.color
          : cfg.magic
            ? PALETTE.lacquerGold
            : PALETTE.ivoryGlow;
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
              // Bỏ qua lỗi callback ngoài để bảo vệ vòng lặp VFX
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
        const py = this.sy[i] + (this.ty[i] - this.sy[i]) * t + Math.sin(t * Math.PI) * this.arcHeight[i];

        const opx = this.sx[i] + (this.tx[i] - this.sx[i]) * prevT;
        const opz = this.sz[i] + (this.tz[i] - this.sz[i]) * prevT;
        const opy = this.sy[i] + (this.ty[i] - this.sy[i]) * prevT + Math.sin(prevT * Math.PI) * this.arcHeight[i];

        this._pos.set(px, py, pz);
        this._prevPos.set(opx, opy, opz);
        this._dir.subVectors(this._pos, this._prevPos);
        if (this._dir.lengthSq() > 1e-8) {
          this._dir.normalize();
          this._quat.setFromUnitVectors(this._forward, this._dir);
        }

        const boltLen = this.isMagic[i] ? 1.45 : 1.0;
        this._scale.set(this.isMagic[i] ? 1.35 : 0.9, this.isMagic[i] ? 1.35 : 0.9, boltLen);
        this._mat4.compose(this._pos, this._quat, this._scale);
        this.mesh.setMatrixAt(i, this._mat4);

        // Phát tia sáng vệt đuôi cho mũi tên Nỏ Thần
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
   * Bộ điều phối trung tâm 3D VFX cho Sử Việt Kiến Quốc — Chương I: Âu Lạc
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
      this.rootGroup.name = "SVKQ_VfxRootGroup";
      if (parentGroup && typeof parentGroup.add === "function") {
        parentGroup.add(this.rootGroup);
      }
      this.parentGroup = parentGroup || null;

      this.glowTexture = createRadialSpriteTexture(THREE, 1.0, 0.35);
      this.softTexture = createRadialSpriteTexture(THREE, 0.82, 0.55);

      this.additivePool = new ParticlePointPool(THREE, this.preset.maxAdditiveParticles, {
        name: "SVKQ_VfxAdditivePoints",
        size: 1.05,
        opacity: 0.95,
        additive: true,
        map: this.glowTexture,
      });

      this.mattePool = new ParticlePointPool(THREE, this.preset.maxMatteParticles, {
        name: "SVKQ_VfxMattePoints",
        size: 1.45,
        opacity: 0.72,
        additive: false,
        map: this.softTexture,
      });

      this.ringPool = new ShockRingPool(THREE, this.preset.maxShockRings);
      this.boltPool = new VolleyBoltPool(THREE, this.preset.maxVolleyBolts);

      this.rootGroup.add(this.additivePool.points);
      this.rootGroup.add(this.mattePool.points);
      this.rootGroup.add(this.ringPool.mesh);
      this.rootGroup.add(this.boltPool.mesh);

      // Nguồn phát môi trường liên tục (lò đúc đồng, đuốc thành, sông Hoàng Giang, lúa)
      this.emitters = new Map();
      this._attachedHooks = false;
      this.setTimePhase(this.isNight);
    }

    _scaledCount(baseCount) {
      const scaled = Math.round(safeNum(baseCount, 1) * this.preset.spawnScale);
      return Math.max(1, scaled);
    }

    /**
     * Đồng bộ pha Ngày / Đêm theo ASSET_STYLE_CONTRACT.json:
     * - Ban ngày: ánh sáng dịu hơn, bụi và bọt nước rõ
     * - Ban đêm: tăng độ rực rỡ tia lửa đúc đồng, đuốc và mũi tên Nỏ Thần
     */
    setTimePhase(isNight) {
      this.isNight = Boolean(isNight);
      this.additivePool.material.opacity = this.isNight ? 1.0 : 0.86;
      this.additivePool.material.size = this.isNight ? 1.2 : 0.98;
      this.mattePool.material.opacity = this.isNight ? 0.55 : 0.74;
    }

    /**
     * Đổi mức chất lượng (low | medium | high) trong runtime
     */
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

      // Chớp sáng đầu nỏ khi khai hỏa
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
            brightness: this.isNight ? 1.45 : 1.15,
          });
        }
      }
      return count;
    }

    /**
     * Mưa Nỏ Thần chuyên biệt (12 mũi tên tỏa quạt đồng bộ BattleEngine.triggerSkillQ)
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

      // Vòng sáng vàng tại vị trí tướng bắn Nỏ Thần
      this.ringPool.spawn({
        x: ox,
        y: 0.2,
        z: oz,
        startRadius: 0.6,
        endRadius: 5.5,
        life: 0.42,
        color: PALETTE.ivoryGlow,
        riseSpeed: 0.4,
        spinSpeed: 2.2,
      });
      return boltCount;
    }

    /**
     * Vệt sáng mảnh bám theo từng mũi tên Nỏ Thần
     */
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
        brightness: this.isNight ? 1.45 : 1.05,
      });
    }

    /**
     * 2) Vòng sóng Trống Đồng Đông Sơn (Kỹ năng [E] An Dương Vương & Đội Trống Đồng VO10)
     */
    spawnBronzeDrumWave(x, z, opts) {
      if (!this.enabled) return;
      const o = opts || {};
      const px = safeNum(x, 0);
      const pz = safeNum(z, 0);
      const maxRadius = clamp(safeNum(o.maxRadius, 22), 3, 60);
      const primaryColor = o.color !== undefined ? o.color : PALETTE.lacquerGold;
      const accentColor = o.accentColor !== undefined ? o.accentColor : PALETTE.bronzePatina;

      // 3 lớp vòng sóng đồng tâm mô phỏng âm vang Trống Đồng Ngọc Lũ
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

      // Hạt sĩ khí & hồi máu bốc xoáy lên quanh tâm trống đồng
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
          brightness: this.isNight ? 1.4 : 1.1,
        });
      }
    }

    /**
     * 3) Tia lửa Đúc Đồng Đông Sơn (Lò Đúc Đồng / Rèn vũ khí / Chế Nỏ Liên Châu)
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
          brightness: this.isNight ? 1.55 : 1.2,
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
            brightness: 0.85,
          });
        }
      }
    }

    /**
     * Tia lửa va chạm vũ khí / giáp sắt (Giáo Âu Lạc vs Giáp sắt Tần)
     */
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
          brightness: this.isNight ? 1.5 : 1.15,
        });
      }
    }

    /**
     * Tàn lửa đuốc & hỏa công (Đuốc Cổ Loa ban đêm / Công binh đuốc VO21)
     */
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
          brightness: this.isNight ? 1.5 : 1.0,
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

    /**
     * Vòng xung kích va chạm mạnh (Voi chiến VO06 / Xe công thành VO17 / Boss VO20)
     */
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

    /**
     * Quản lý các nguồn phát môi trường liên tục (Lò đúc đồng, Đuốc thành, Hào nước, Lúa)
     */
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
              brightness: 0.75,
            });
            break;
          default:
            break;
        }
      });
    }

    /**
     * Vòng lặp cập nhật chính mỗi khung hình (tương thích FIXED_DT = 1/60s của main.js)
     */
    update(dt) {
      if (!this.enabled) return;
      const safeDt = clamp(safeNum(dt, 0), 0, 0.1);
      if (safeDt <= 0) return;

      this.elapsedTime += safeDt;
      this._updateEmitters(safeDt);
      this.boltPool.update(safeDt, this);
      this.ringPool.update(safeDt);
      this.additivePool.update(safeDt);
      this.mattePool.update(safeDt);
    }

    /**
     * Tự động gắn kết không xâm lấn với kiến trúc v2_base (World / BattleEngine / CityPlanner)
     */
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
     * Trả về thông số hiệu năng thời gian thực phục vụ HUD QA / Profiler
     */
    getStats() {
      return {
        version: VERSION,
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
        drawCalls: 4,
      };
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
      if (this.parentGroup && typeof this.parentGroup.remove === "function") {
        this.parentGroup.remove(this.rootGroup);
      }
      this.additivePool.dispose();
      this.mattePool.dispose();
      this.ringPool.dispose();
      this.boltPool.dispose();
      if (this.glowTexture) this.glowTexture.dispose();
      if (this.softTexture) this.softTexture.dispose();
      this.enabled = false;
    }
  }

  let singletonInstance = null;

  /**
   * Giao diện công khai chuẩn window.SVKQ_VFX_EXT
   */
  const SVKQ_VFX_EXT = {
    VERSION,
    PALETTE,
    QUALITY_PRESETS,
    VfxParticleManager,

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
      return singletonInstance ? singletonInstance.attachToGame(world, battleEngine, cityPlanner) : false;
    },

    getStats() {
      return singletonInstance ? singletonInstance.getStats() : null;
    },

    clear() {
      if (singletonInstance) singletonInstance.clear();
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
