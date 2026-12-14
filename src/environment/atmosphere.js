import * as THREE from 'three';

export const WEATHER_ORDER = ['day', 'sunset', 'night', 'rain'];

export const WEATHER_PRESETS = {
  day: {
    id: 'day',
    label: 'Migdia',
    icon: '☀️',
    skyZenith: '#2068d8',
    skyMid: '#64b0f0',
    skyHorizon: '#ffe5bd',
    fogColor: 0xd8e8f4,
    fogDensity: 0.000072,
    sunColor: 0xfff0cf,
    sunIntensity: 2.55,
    hemiSky: 0xdff1ff,
    hemiGround: 0x6b7c46,
    hemiIntensity: 0.95,
    sunAzimuth: -108,
    sunElevation: 33,
    exposure: 1.06,
    bloomStrength: 0.14,
    cloudColor: 0xffffff,
    cloudOpacity: 0.92,
    starOpacity: 0,
    wetness: 0,
    gripMultiplier: 1.0,
    headlightIntensity: 0,
    cityGlow: 0,
    isNight: false,
    isDusk: false,
    isRain: false
  },
  sunset: {
    id: 'sunset',
    label: 'Capvespre',
    icon: '🌇',
    skyZenith: '#2a2666',
    skyMid: '#be5c79',
    skyHorizon: '#ff9d59',
    fogColor: 0xd98f76,
    fogDensity: 0.000105,
    sunColor: 0xff9d54,
    sunIntensity: 2.35,
    hemiSky: 0xffb68e,
    hemiGround: 0x3b3345,
    hemiIntensity: 0.88,
    sunAzimuth: -116,
    sunElevation: 11,
    exposure: 1.12,
    bloomStrength: 0.38,
    cloudColor: 0xffbfa0,
    cloudOpacity: 0.88,
    starOpacity: 0.45,
    wetness: 0,
    gripMultiplier: 1.0,
    headlightIntensity: 1.15,
    cityGlow: 0.72,
    isNight: false,
    isDusk: true,
    isRain: false
  },
  night: {
    id: 'night',
    label: 'Nit',
    icon: '🌙',
    skyZenith: '#050816',
    skyMid: '#101a38',
    skyHorizon: '#243563',
    fogColor: 0x0f172b,
    fogDensity: 0.000125,
    sunColor: 0x99beff,
    sunIntensity: 0.78,
    hemiSky: 0x3d558c,
    hemiGround: 0x111722,
    hemiIntensity: 0.68,
    sunAzimuth: 132,
    sunElevation: 36,
    exposure: 1.04,
    bloomStrength: 0.56,
    cloudColor: 0x1e2842,
    cloudOpacity: 0.48,
    starOpacity: 0.96,
    wetness: 0,
    gripMultiplier: 1.0,
    headlightIntensity: 2.8,
    cityGlow: 1.0,
    isNight: true,
    isDusk: false,
    isRain: false
  },
  rain: {
    id: 'rain',
    label: 'Pluja',
    icon: '🌧️',
    skyZenith: '#364454',
    skyMid: '#586a7c',
    skyHorizon: '#8ea0b2',
    fogColor: 0x7c8c9c,
    fogDensity: 0.00032,
    sunColor: 0xd8e6f4,
    sunIntensity: 1.05,
    hemiSky: 0xc2d2e0,
    hemiGround: 0x34443c,
    hemiIntensity: 0.96,
    sunAzimuth: -96,
    sunElevation: 34,
    exposure: 0.98,
    bloomStrength: 0.28,
    cloudColor: 0x5c6a78,
    cloudOpacity: 0.96,
    starOpacity: 0,
    wetness: 1.0,
    gripMultiplier: 0.86,
    headlightIntensity: 1.55,
    cityGlow: 0.45,
    isNight: false,
    isDusk: false,
    isRain: true
  }
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSunGlowTexture(innerColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, outerColor);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AtmosphereManager {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.currentId = 'day';
    this.preset = WEATHER_PRESETS.day;
    this.envCache = new Map();

    try {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
      this.pmremGenerator.compileEquirectangularShader();
    } catch {
      this.pmremGenerator = null;
    }

    this.group = new THREE.Group();
    this.group.name = 'PolySpeedAtmosphere';
    this.scene.add(this.group);

    this.skyFollowGroup = new THREE.Group();
    this.group.add(this.skyFollowGroup);

    this._buildSkyDome();
    this._buildSunAndMoon();
    this._buildStars();
    this._buildClouds();
    this._buildRain();
    this._buildLights();

    this.setPreset('day');
  }

  _buildSkyDome() {
    const geom = new THREE.SphereGeometry(22000, 32, 20);
    const count = geom.attributes.position.count;
    geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    this.skyDome = new THREE.Mesh(geom, mat);
    this.skyFollowGroup.add(this.skyDome);
  }

  _buildSunAndMoon() {
    this.celestialDisc = new THREE.Mesh(
      new THREE.SphereGeometry(320, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff8e2, fog: false })
    );
    this.sunGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createSunGlowTexture('rgba(255,250,220,0.95)', 'rgba(255,190,110,0.35)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      })
    );
    this.sunGlowSprite.scale.set(3600, 3600, 1);
    this.skyFollowGroup.add(this.celestialDisc, this.sunGlowSprite);
  }

  _buildStars() {
    const rand = mulberry32(1992);
    const starCount = 950;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.06 + rand() * 0.94);
      const r = 19500;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xf4f7ff,
      size: 56,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false
    });
    this.stars = new THREE.Points(geom, this.starMat);
    this.skyFollowGroup.add(this.stars);
  }

  _buildClouds() {
    const rand = mulberry32(4201);
    this.cloudGroup = new THREE.Group();
    this.cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      flatShading: true,
      transparent: true,
      opacity: 0.9,
      fog: false
    });

    const puffGeom = new THREE.IcosahedronGeometry(1, 0);
    this.clouds = [];

    for (let i = 0; i < 36; i++) {
      const cluster = new THREE.Group();
      const puffs = 3 + Math.floor(rand() * 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(puffGeom, this.cloudMat);
        const sx = 180 + rand() * 240;
        const sy = 55 + rand() * 55;
        const sz = 140 + rand() * 190;
        puff.scale.set(sx, sy, sz);
        puff.position.set((p - puffs * 0.5) * 165, (rand() - 0.5) * 32, (rand() - 0.5) * 110);
        puff.rotation.y = rand() * Math.PI;
        cluster.add(puff);
      }

      const angle = (i / 36) * Math.PI * 2 + rand() * 0.2;
      const dist = 3200 + rand() * 6800;
      const baseX = Math.cos(angle) * dist;
      const baseZ = Math.sin(angle) * dist;
      const baseY = 1050 + rand() * 650;
      cluster.position.set(baseX, baseY, baseZ);
      this.cloudGroup.add(cluster);
      this.clouds.push({
        mesh: cluster,
        baseX,
        baseZ,
        speed: 6 + rand() * 9,
        phase: rand() * 100
      });
    }

    this.skyFollowGroup.add(this.cloudGroup);
  }

  _buildRain() {
    const rand = mulberry32(777);
    const dropCount = 650;
    this.rainPositions = new Float32Array(dropCount * 6);
    this.rainSeeds = [];
    this.rainBox = { w: 66, h: 30, d: 66 };

    for (let i = 0; i < dropCount; i++) {
      const rx = (rand() - 0.5) * this.rainBox.w;
      const ry = rand() * this.rainBox.h;
      const rz = (rand() - 0.5) * this.rainBox.d;
      const len = 1.2 + rand() * 0.8;
      this.rainSeeds.push({ x: rx, y: ry, z: rz, len, speed: 34 + rand() * 12 });
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe0f5,
      transparent: true,
      opacity: 0.46,
      depthWrite: false
    });
    this.rainLines = new THREE.LineSegments(geom, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);
  }

  _buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0xfff4df, 0x5c7c3b, 1.0);
    this.scene.add(this.hemiLight);

    const isCoarse =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches;
    const shadowSize = isCoarse ? 1024 : 2048;

    this.sunLight = new THREE.DirectionalLight(0xfff5df, 2.55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 250;
    const extent = 62;
    this.sunLight.shadow.camera.left = -extent;
    this.sunLight.shadow.camera.right = extent;
    this.sunLight.shadow.camera.top = extent;
    this.sunLight.shadow.camera.bottom = -extent;
    this.sunLight.shadow.normalBias = 0.035;
    this.sunLight.shadow.bias = -0.0003;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.sunDir = new THREE.Vector3(-0.7, 0.6, 0.25).normalize();
    this.shadowDir = new THREE.Vector3(-0.7, 0.6, 0.25).normalize();
  }

  _updateSkyColors(preset) {
    const geom = this.skyDome.geometry;
    const pos = geom.attributes.position;
    const colors = geom.attributes.color;

    const cZenith = new THREE.Color(preset.skyZenith);
    const cMid = new THREE.Color(preset.skyMid);
    const cHorizon = new THREE.Color(preset.skyHorizon);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp((y + 1800) / 18500, 0, 1);
      if (t < 0.35) {
        tmp.copy(cHorizon).lerp(cMid, t / 0.35);
      } else {
        tmp.copy(cMid).lerp(cZenith, Math.pow((t - 0.35) / 0.65, 0.82));
      }
      colors.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colors.needsUpdate = true;
  }

  _buildEnvMap(preset) {
    if (!this.pmremGenerator) return null;
    if (this.envCache.has(preset.id)) {
      return this.envCache.get(preset.id);
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, preset.skyZenith);
      grad.addColorStop(0.36, preset.skyMid);
      grad.addColorStop(0.52, preset.skyHorizon);
      grad.addColorStop(0.56, preset.isNight ? '#111824' : '#58674b');
      grad.addColorStop(1, preset.isNight ? '#0a0e16' : '#30392c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 64);

      const tex = new THREE.CanvasTexture(canvas);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      const rt = this.pmremGenerator.fromEquirectangular(tex);
      tex.dispose();
      this.envCache.set(preset.id, rt.texture);
      return rt.texture;
    } catch {
      return null;
    }
  }

  setPreset(presetId) {
    const preset = WEATHER_PRESETS[presetId] || WEATHER_PRESETS.day;
    this.currentId = preset.id;
    this.preset = preset;

    this._updateSkyColors(preset);

    this.scene.background = new THREE.Color(preset.fogColor);
    if (!this.scene.fog || !(this.scene.fog instanceof THREE.FogExp2)) {
      this.scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);
    } else {
      this.scene.fog.color.setHex(preset.fogColor);
      this.scene.fog.density = preset.fogDensity;
    }

    const envTex = this._buildEnvMap(preset);
    if (envTex) {
      this.scene.environment = envTex;
    }

    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;

    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;

    const az = (preset.sunAzimuth * Math.PI) / 180;
    const el = (preset.sunElevation * Math.PI) / 180;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();

    const shadowEl = Math.max(0.36, Math.sin(el));
    const shadowHoriz = Math.sqrt(Math.max(0.05, 1 - shadowEl * shadowEl));
    this.shadowDir
      .set(Math.sin(az) * shadowHoriz, shadowEl, -Math.cos(az) * shadowHoriz)
      .normalize();

    const discDist = 17500;
    this.celestialDisc.position.copy(this.sunDir).multiplyScalar(discDist);
    this.celestialDisc.material.color.setHex(preset.isNight ? 0xeaf2ff : preset.isDusk ? 0xffae5c : 0xfff8de);
    this.celestialDisc.visible = !preset.isRain;

    this.sunGlowSprite.position.copy(this.celestialDisc.position);
    this.sunGlowSprite.visible = !preset.isRain;
    this.sunGlowSprite.material.opacity = preset.isNight ? 0.35 : preset.isDusk ? 0.95 : 0.72;

    this.cloudMat.color.setHex(preset.cloudColor);
    this.cloudMat.opacity = preset.cloudOpacity;
    this.starMat.opacity = preset.starOpacity;
    this.stars.visible = preset.starOpacity > 0.01;
    this.rainLines.visible = preset.isRain;

    if (this.renderer) {
      this.renderer.toneMappingExposure = preset.exposure;
    }

    return this.getState();
  }

  cyclePreset() {
    const idx = WEATHER_ORDER.indexOf(this.currentId);
    const nextId = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
    return this.setPreset(nextId);
  }

  getState() {
    return {
      id: this.currentId,
      label: this.preset.label,
      icon: this.preset.icon,
      isNight: this.preset.isNight,
      isDusk: this.preset.isDusk,
      isRain: this.preset.isRain,
      wetness: this.preset.wetness,
      gripMultiplier: this.preset.gripMultiplier,
      headlightIntensity: this.preset.headlightIntensity,
      cityGlow: this.preset.cityGlow,
      bloomStrength: this.preset.bloomStrength ?? 0.20,
    };
  }

  update(carPos, dt, elapsedSec) {
    this.skyFollowGroup.position.set(carPos.x, Math.max(-40, carPos.y * 0.2), carPos.z);

    this.sunLight.position.copy(carPos).addScaledVector(this.shadowDir, 105);
    this.sunLight.target.position.copy(carPos);
    this.sunLight.target.updateMatrixWorld();

    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      const drift = ((elapsedSec * c.speed + c.phase * 40) % 14000) - 7000;
      c.mesh.position.x = c.baseX + drift * 0.15;
    }

    if (this.preset.isRain) {
      const posArr = this.rainPositions;
      const box = this.rainBox;
      for (let i = 0; i < this.rainSeeds.length; i++) {
        const s = this.rainSeeds[i];
        s.y -= s.speed * dt;
        s.x -= 4.2 * dt;
        if (s.y < 0) s.y += box.h;
        if (s.x < -box.w * 0.5) s.x += box.w;

        const wx = carPos.x + s.x;
        const wy = carPos.y + s.y;
        const wz = carPos.z + s.z;
        const base = i * 6;
        posArr[base + 0] = wx;
        posArr[base + 1] = wy;
        posArr[base + 2] = wz;
        posArr[base + 3] = wx + 0.16;
        posArr[base + 4] = wy + s.len;
        posArr[base + 5] = wz + 0.08;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
  }
}
