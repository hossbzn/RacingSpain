import * as THREE from 'three';
import { getCarSpecById } from './carCatalog.js';
import { createCarModel } from './carModel.js';

const GHOST_STORAGE_KEY = 'racingspain_ghost_bp1417_v1';
const M_BASIS = new THREE.Matrix4();
const V_LEFT = new THREE.Vector3();
const V_UP = new THREE.Vector3();
const V_FWD = new THREE.Vector3();
const TMP_POS = new THREE.Vector3();

function headingFromDir(dir) {
  return Math.atan2(dir.x, dir.z);
}

/**
 * GhostManager: records full stage runs (from start grid <100 m) and replays best PB as a translucent cyan silhouette.
 */
export class GhostManager {
  constructor(track, scene) {
    this.track = track;
    this.scene = scene;
    this.bestRun = this._loadBestRun();
    this.externalGhost = null;

    this.recording = [];
    this.lastRecording = [];
    this.recordingValid = false;
    this.lastRecordTimeMs = -1000;

    // Translucent cyan (PB) / amber (1v1 challenger) ghost shell
    this.meshGroup = new THREE.Group();
    this.shellMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      wireframe: false,
    });
    this.edgeMat = new THREE.LineBasicMaterial({
      color: 0x8af6ff,
      transparent: true,
      opacity: 0.72,
    });

    const bodyGeo = new THREE.BoxGeometry(1.82, 0.5, 4.05);
    const body = new THREE.Mesh(bodyGeo, this.shellMat);
    body.position.set(0, 0.5, 0);
    this.meshGroup.add(body);
    this.meshGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo), this.edgeMat)).position.copy(body.position);

    const roofGeo = new THREE.BoxGeometry(1.42, 0.42, 1.72);
    const roof = new THREE.Mesh(roofGeo, this.shellMat);
    roof.position.set(0, 0.94, -0.25);
    this.meshGroup.add(roof);
    const roofEdges = new THREE.LineSegments(new THREE.EdgesGeometry(roofGeo), this.edgeMat);
    roofEdges.position.copy(roof.position);
    this.meshGroup.add(roofEdges);

    this.meshGroup.visible = false;
    this.scene.add(this.meshGroup);

    this.currentDistance = 0;
  }

  _loadBestRun() {
    try {
      const raw = window.localStorage.getItem(GHOST_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.bestTimeMs === 'number' && Array.isArray(parsed.samples) && parsed.samples.length > 5) {
        return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  }

  _saveBestRun(run) {
    try {
      window.localStorage.setItem(GHOST_STORAGE_KEY, JSON.stringify(run));
    } catch {
      // ignore quota
    }
  }

  setExternalGhost(challenge) {
    this.externalGhost = challenge ? { ...challenge } : null;
    const isExt = this.isExternalGhostActive();
    this.shellMat.color.setHex(isExt ? 0xff8c1a : 0x00e5ff);
    this.edgeMat.color.setHex(isExt ? 0xffd166 : 0x8af6ff);
  }

  clearExternalGhost() {
    this.setExternalGhost(null);
  }

  isExternalGhostActive() {
    const s = this.externalGhost?.ghostSamples || this.externalGhost?.samples;
    return Boolean(this.externalGhost && Array.isArray(s) && s.length >= 4);
  }

  getActiveGhostMeta() {
    if (this.isExternalGhostActive()) {
      return {
        isExternal: true,
        driverName: this.externalGhost.driverName || 'RIVAL',
        carId: this.externalGhost.carId,
        timeMs: this.externalGhost.timeMs,
      };
    }
    if (this.bestRun) {
      return {
        isExternal: false,
        driverName: 'TU MEJOR PB',
        carId: this.bestRun.carId,
        timeMs: this.bestRun.bestTimeMs,
      };
    }
    return null;
  }

  getActiveSamples() {
    if (this.isExternalGhostActive()) {
      return this.externalGhost.ghostSamples || this.externalGhost.samples;
    }
    return this.bestRun ? this.bestRun.samples : null;
  }

  getBestTimeMs() {
    return this.bestRun ? this.bestRun.bestTimeMs : null;
  }

  hasGhost() {
    const s = this.getActiveSamples();
    return Boolean(s && s.length >= 4);
  }

  getLastRunSamples() {
    if (this.lastRecording && this.lastRecording.length >= 6) return this.lastRecording;
    if (this.recording && this.recording.length >= 6) return this.recording;
    return this.bestRun?.samples || [];
  }

  startRun(startDist) {
    this.recording = [];
    this.lastRecordTimeMs = -1000;
    this.recordingValid = startDist < 120;
    this.currentDistance = startDist;
  }

  recordSample(timeMs, state) {
    if (!this.recordingValid) return;
    if (timeMs - this.lastRecordTimeMs < 100) return; // 10 Hz
    this.lastRecordTimeMs = timeMs;
    this.recording.push({
      t: Math.round(timeMs),
      d: Number(state.distance.toFixed(2)),
      lat: Number(state.lateralOffset.toFixed(2)),
      da: Number((state.driftAngle || 0).toFixed(3)),
    });
  }

  finishRun(timeMs, carId) {
    if (this.recording.length >= 6) {
      this.lastRecording = this.recording.slice();
    }
    if (!this.recordingValid || this.recording.length < 10 || timeMs < 10000) return false;
    if (!this.bestRun || timeMs < this.bestRun.bestTimeMs) {
      const nextBest = {
        bestTimeMs: Math.round(timeMs),
        carId,
        samples: this.recording,
      };
      this.bestRun = nextBest;
      this._saveBestRun(nextBest);
      return true;
    }
    return false;
  }

  update(timeMs, active) {
    const samples = this.getActiveSamples();
    if (!active || !samples || samples.length < 4) {
      this.meshGroup.visible = false;
      return;
    }
    if (timeMs <= 0) {
      this.meshGroup.visible = false;
      return;
    }
    const last = samples[samples.length - 1];
    if (timeMs >= last.t) {
      this.meshGroup.visible = false;
      return;
    }

    // Binary search for timeMs bracket
    let lo = 0;
    let hi = samples.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].t <= timeMs) lo = mid;
      else hi = mid - 1;
    }
    const a = samples[lo];
    const b = samples[Math.min(samples.length - 1, lo + 1)];
    const span = Math.max(1, b.t - a.t);
    const alpha = THREE.MathUtils.clamp((timeMs - a.t) / span, 0, 1);

    const d = THREE.MathUtils.lerp(a.d, b.d, alpha);
    const lat = THREE.MathUtils.lerp(a.lat, b.lat, alpha);
    const da = THREE.MathUtils.lerp(a.da, b.da, alpha);

    const road = this.track.sampleAtDistance(d);
    this.currentDistance = d;
    this.meshGroup.visible = true;
    this.meshGroup.position.copy(road.point).addScaledVector(road.right, lat);

    V_FWD.copy(road.tangent).normalize();
    V_UP.copy(road.up).normalize();
    V_LEFT.crossVectors(V_UP, V_FWD).normalize();
    M_BASIS.makeBasis(V_LEFT, V_UP, V_FWD);
    this.meshGroup.quaternion.setFromRotationMatrix(M_BASIS);
    this.meshGroup.rotateY(da);
  }

  getDeltaAtDistance(playerDist, raceTimeMs) {
    const samples = this.getActiveSamples();
    if (!samples || samples.length < 4 || raceTimeMs <= 100) return null;
    if (playerDist < samples[0].d || playerDist > samples[samples.length - 1].d) return null;
    let lo = 0;
    let hi = samples.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].d <= playerDist) lo = mid;
      else hi = mid - 1;
    }
    const a = samples[lo];
    const b = samples[Math.min(samples.length - 1, lo + 1)];
    const spanD = Math.max(0.1, b.d - a.d);
    const alpha = THREE.MathUtils.clamp((playerDist - a.d) / spanD, 0, 1);
    const ghostT = THREE.MathUtils.lerp(a.t, b.t, alpha);
    return (raceTimeMs - ghostT) / 1000; // negative = player ahead!
  }

  getProjectedGamertag(camera, viewportW, viewportH, playerPos) {
    if (!this.meshGroup.visible || !this.isExternalGhostActive()) return null;
    TMP_POS.copy(this.meshGroup.position);
    TMP_POS.y += 1.85;
    const distMeters = Math.round(TMP_POS.distanceTo(playerPos));
    if (distMeters > 260) return null;

    TMP_POS.project(camera);
    if (TMP_POS.z >= 1) return null;

    const x = (TMP_POS.x * 0.5 + 0.5) * viewportW;
    const y = (-TMP_POS.y * 0.5 + 0.5) * viewportH;
    if (x < 60 || x > viewportW - 60 || y < 48 || y > viewportH - 60) return null;

    return {
      x: Math.round(x),
      y: Math.round(y),
      tag: `⚔️ ${this.externalGhost.driverName || 'RIVAL'}`,
      distMeters,
      swatch: '#ff8c1a',
    };
  }

  getMapPoint() {
    if (!this.meshGroup.visible) return null;
    return { x: this.meshGroup.position.x, z: this.meshGroup.position.z, d: this.currentDistance };
  }

  dispose() {
    this.scene.remove(this.meshGroup);
    this.meshGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
}

const RIVAL_DEFS = [
  {
    id: 'rival_marc',
    tag: 'MARC · BCN',
    carId: 'bavaria',
    paintHex: '#dc2626',
    rimColor: '#e5be54',
    livery: 'stripes',
    laneOffset: -2.2,
    startOffsetDist: 8,
    paceFactor: 0.92,
    skill: 0.94,
  },
  {
    id: 'rival_laia',
    tag: 'LAIA · GRÀCIA',
    carId: 'torino',
    paintHex: '#f5f6fa',
    rimColor: '#ffffff',
    livery: 'rally92',
    laneOffset: 2.1,
    startOffsetDist: 16,
    paceFactor: 0.97,
    skill: 0.98,
  },
  {
    id: 'rival_oriol',
    tag: 'ORIOL · TIBIDABO',
    carId: 'fuji',
    paintHex: '#124ec2',
    rimColor: '#f4c430',
    livery: 'side',
    laneOffset: -1.8,
    startOffsetDist: 24,
    paceFactor: 1.01,
    skill: 1.03,
  },
];

/**
 * RivalManager: 3 autonomous AI rivals with physical curvature limits, subtle rubber-banding,
 * slipstream tow detection, floating gamertags & live standings.
 */
export class RivalManager {
  constructor(track, scene) {
    this.track = track;
    this.scene = scene;
    this.active = false;
    this.rivals = [];

    for (const def of RIVAL_DEFS) {
      const spec = getCarSpecById(def.carId);
      const custom = {
        ...(spec.defaultCustom || {}),
        paintHex: def.paintHex,
        rimColor: def.rimColor || spec.defaultCustom?.rimColor,
        finish: 'gloss',
        livery: def.livery || 'rally92',
        spoiler: 'factory',
        underglow: null,
      };
      const model = createCarModel(spec, custom, { isRival: true });
      model.root.visible = false;
      this.scene.add(model.root);

      this.rivals.push({
        def,
        spec,
        model,
        distance: def.startOffsetDist,
        lateralOffset: def.laneOffset,
        speed: 0,
        driftAngle: 0,
        isBoosting: false,
        finished: false,
        finishTimeMs: null,
        position: new THREE.Vector3(),
        quaternion: new THREE.Quaternion(),
        forward: new THREE.Vector3(0, 0, 1),
      });
    }
  }

  reset(startDistance = 5, enabled = false) {
    this.active = Boolean(enabled);
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      r.distance = Math.min(this.track.finishDistance - 40, startDistance + r.def.startOffsetDist);
      r.lateralOffset = r.def.laneOffset;
      r.speed = 0;
      r.driftAngle = 0;
      r.isBoosting = false;
      r.finished = false;
      r.finishTimeMs = null;
      r.model.root.visible = this.active;
      this._syncTransform(r, 0.016);
    }
  }

  _syncTransform(r, dt) {
    const sample = this.track.sampleAtDistance(r.distance);
    r.position.copy(sample.point).addScaledVector(sample.right, r.lateralOffset);
    V_FWD.copy(sample.tangent).normalize();
    V_UP.copy(sample.up).normalize();
    V_LEFT.crossVectors(V_UP, V_FWD).normalize();
    M_BASIS.makeBasis(V_LEFT, V_UP, V_FWD);
    r.quaternion.setFromRotationMatrix(M_BASIS);
    r.forward.copy(V_FWD);

    r.model.updateVisuals(
      {
        position: r.position,
        quaternion: r.quaternion,
        forward: r.forward,
        speed: r.speed,
        driftAngle: r.driftAngle,
        steerAngle: -r.driftAngle * 0.65,
        isBoosting: r.isBoosting,
        isDriftBoosting: false,
        isDrifting: Math.abs(r.driftAngle) > 0.16,
        rearSlipRatio: Math.abs(r.driftAngle) > 0.16 ? 1.15 : 0.4,
        isOffRoad: false,
      },
      { steer: -r.driftAngle * 1.4, throttle: 1, brake: 0 },
      dt,
      this._lastAtmos
    );
    // Apply AI drift slip yaw directly on root after updateVisuals
    if (Math.abs(r.driftAngle) > 0.005) {
      r.model.root.rotateY(r.driftAngle);
    }
  }

  update(dt, allowDrive, playerState, raceTimeMs, atmosState = null) {
    this._lastAtmos = atmosState;
    if (!this.active) return;

    const safeDt = Math.min(dt, 0.05);
    const finishD = this.track.finishDistance;

    for (const r of this.rivals) {
      if (!allowDrive) {
        this._syncTransform(r, safeDt);
        continue;
      }

      if (r.distance >= finishD && !r.finished) {
        r.finished = true;
        r.finishTimeMs = raceTimeMs;
      }

      // Realistic physics-based corner speed limit v = sqrt(20.5 * R)
      const ahead = this.track.sampleAtDistance(Math.min(finishD, r.distance + 52));
      const curv = Math.max(0.001, Math.abs(ahead.curvature || 0));
      const approxRadius = 1 / curv;
      const curveLimit = curv > 0.004 ? Math.sqrt(20.5 * approxRadius) : r.spec.topSpeed;

      // Subtle rubberbanding keeping pack exciting without feeling fake
      const gap = (playerState?.distance ?? r.distance) - r.distance;
      const rubberBoost = gap > 85 ? 1.12 : gap < -125 ? 0.90 : 1.0;

      const weatherMult = atmosState?.isRain ? 0.90 : 1.0;
      const targetSpeed = Math.min(r.spec.topSpeed * r.def.paceFactor * rubberBoost, curveLimit * r.def.skill) * weatherMult;
      const effTarget = r.finished ? 20 : targetSpeed;

      const accel = effTarget > r.speed ? r.spec.acceleration * 0.85 : 22;
      r.speed += Math.sign(effTarget - r.speed) * Math.min(Math.abs(effTarget - r.speed), accel * safeDt);
      r.distance = Math.min(this.track.totalLength - 8, r.distance + r.speed * safeDt);

      // Apex hugging + rally slides around hairpins
      const desiredLane = ahead.curvature * 140;
      const targetLat = THREE.MathUtils.clamp(desiredLane + r.def.laneOffset * 0.45, -3.4, 3.4);
      r.lateralOffset += (targetLat - r.lateralOffset) * Math.min(1, safeDt * 1.8);

      const targetDrift = curv > 0.012 && r.speed > 19 ? Math.sign(ahead.curvature) * 0.28 : 0;
      r.driftAngle += (targetDrift - r.driftAngle) * Math.min(1, safeDt * 5);
      r.isBoosting = !r.finished && curv < 0.004 && gap > 45;

      this._syncTransform(r, safeDt);
    }
  }

  computeSlipstream(playerState) {
    if (!this.active || !playerState || playerState.speed < 18) return { strength: 0, targetTag: null };
    let best = 0;
    let targetTag = null;
    for (const r of this.rivals) {
      const dd = r.distance - playerState.distance;
      const dLat = Math.abs(r.lateralOffset - playerState.lateralOffset);
      if (dd >= 4 && dd <= 34 && dLat <= 3.4) {
        const s = (1 - Math.abs(dd - 16) / 20) * (1 - dLat / 3.8);
        if (s > best) {
          best = s;
          targetTag = r.def.tag;
        }
      }
    }
    return { strength: THREE.MathUtils.clamp(best, 0, 1), targetTag };
  }

  getStandings(playerDistance, playerName = 'TÚ // BCN') {
    if (!this.active) return [];
    const list = [
      { id: 'player', name: playerName, distance: playerDistance, isPlayer: true, swatch: '#ffd100' },
      ...this.rivals.map((r) => ({
        id: r.def.id,
        name: r.def.tag,
        distance: r.distance,
        isPlayer: false,
        swatch: r.def.paintHex,
      })),
    ];
    list.sort((a, b) => b.distance - a.distance);
    return list.map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
      gapMeters: Math.round(entry.distance - playerDistance),
    }));
  }

  getProjectedGamertags(camera, viewportW, viewportH, playerPos) {
    if (!this.active) return [];
    const tags = [];
    for (const r of this.rivals) {
      const distSq = r.position.distanceToSquared(playerPos);
      if (distSq > 260 * 260) continue;
      TMP_POS.copy(r.position);
      TMP_POS.y += 2.05;
      TMP_POS.project(camera);
      if (TMP_POS.z > 1) continue;
      const sx = (TMP_POS.x * 0.5 + 0.5) * viewportW;
      const sy = (-TMP_POS.y * 0.5 + 0.5) * viewportH;
      if (sx < -60 || sx > viewportW + 60 || sy < -40 || sy > viewportH + 40) continue;
      tags.push({
        id: r.def.id,
        tag: r.def.tag,
        swatch: r.def.paintHex,
        x: Math.round(sx),
        y: Math.round(sy),
        distMeters: Math.round(Math.sqrt(distSq)),
      });
    }
    return tags;
  }

  getMapPoints() {
    if (!this.active) return [];
    return this.rivals.map((r) => ({
      x: r.position.x,
      z: r.position.z,
      swatch: r.def.paintHex,
      d: r.distance,
    }));
  }

  dispose() {
    for (const r of this.rivals) {
      this.scene.remove(r.model.root);
      r.model.dispose();
    }
  }
}
