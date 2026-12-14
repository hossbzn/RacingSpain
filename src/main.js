import './styles/main.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { rabassadaTrack } from './tracks/rabassada.js';
import { BARCELONA_LANDMARKS } from './tracks/geoBarcelona.js';
import { buildTrack } from './tracks/trackBuilder.js';
import { AtmosphereManager, WEATHER_ORDER } from './environment/atmosphere.js';

import { CAR_CATALOG, DEFAULT_CAR_ID, getCarSpecById } from './vehicle/carCatalog.js';
import {
  computeTunedSpec,
  loadCarCustomization,
  resetCarCustomization,
  saveCarCustomization,
} from './vehicle/carCustomization.js';
import { createCarModel } from './vehicle/carModel.js';
import { CarPhysics } from './vehicle/carPhysics.js';
import { ChaseCamera } from './vehicle/chaseCamera.js';
import { SkidmarkManager } from './vehicle/skidmarks.js';
import { VehicleAudioManager } from './vehicle/vehicleAudio.js';
import { GhostManager, RivalManager } from './vehicle/ghostAndRivals.js';

import { ControlsManager } from './ui/controls.js';
import { GarageUI, createStudioTurntable } from './ui/garage.js';
import { HudManager } from './ui/hud.js';

import { ClipStudioController } from './social/clipStudio.js';
import {
  captureWebglSnapshot,
  copyToClipboard,
  generateShareCardBlob,
  shareOrDownloadCard,
} from './social/shareCard.js';
import {
  PUBLIC_GAME_URL,
  buildLocalLeaderboard,
  buildViralShareText,
  decodeChallengeFromUrl,
  encodeChallengeLink,
  evaluateRunBadges,
  formatTimeStr,
  getDailyChallenge,
  loadDriverProfile,
  recordDailyCompletion,
  sanitizeDriverName,
  saveDriverProfile,
  updatePersonalCarBest,
} from './social/viralChallenge.js';

const XP_STORAGE_KEY = 'racingspain_driver_xp_v1';

function loadXp() {
  try {
    const val = Number(window.localStorage.getItem(XP_STORAGE_KEY) || 0);
    return Number.isFinite(val) && val > 0 ? Math.round(val) : 120;
  } catch {
    return 120;
  }
}

function saveXp(xp) {
  try {
    window.localStorage.setItem(XP_STORAGE_KEY, String(Math.round(xp)));
  } catch {
    // ignore
  }
}

function readUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const distRaw = params.get('dist');
  const dist = distRaw !== null && Number.isFinite(Number(distRaw)) ? Number(distRaw) : null;
  const tod = params.get('tod');
  const mode = params.get('mode');
  const car = params.get('car');
  const autoplay = params.get('autoplay') === '1' || params.get('autoplay') === 'true';
  const look = params.get('look');
  return { dist, tod, mode, car, autoplay, look };
}

function scanUpcomingCorner(track, dist, speedKmh) {
  const aheadMin = Math.max(42, speedKmh * 0.45);
  const aheadMax = Math.max(140, speedKmh * 0.95);
  let peakCurv = 0;
  let peakDir = 0;
  let peakDist = aheadMax;

  for (let d = 22; d <= aheadMax; d += 12) {
    const s1 = track.sampleAtDistance(dist + d);
    const absC = Math.abs(s1.curvature || 0);
    if (absC > peakCurv && absC > 0.0085) {
      const s2 = track.sampleAtDistance(dist + d + 12);
      const dtx = s2.tangent.x - s1.tangent.x;
      const dtz = s2.tangent.z - s1.tangent.z;
      const rightDot = dtx * s1.right.x + dtz * s1.right.z;
      peakCurv = absC;
      peakDir = rightDot >= 0 ? 1 : -1;
      peakDist = d;
    }
  }
  if (peakCurv < 0.011 || peakDist > aheadMin + 105) return null;

  const radius = 1 / Math.max(0.0001, peakCurv);
  let grade = 6;
  let desc = 'RÁPIDA';
  if (radius < 26) {
    grade = 1;
    desc = radius < 18 ? 'HORQUILLA' : 'PAELLA';
  } else if (radius < 42) {
    grade = 2;
    desc = 'CERRADA';
  } else if (radius < 64) {
    grade = 3;
    desc = 'MEDIA';
  } else if (radius < 95) {
    grade = 4;
    desc = 'ABIERTA';
  } else if (radius < 145) {
    grade = 5;
    desc = 'VELOZ';
  }

  const safeKmh = Math.sqrt(radius * 18.5) * 3.6;
  const needBrake = speedKmh > safeKmh + 18 && peakDist < Math.max(70, speedKmh * 0.65);
  const side = peakDir < 0 ? 'IZQ' : 'DER';
  return {
    grade,
    dir: peakDir,
    text: `${grade} ${side} · ${desc}`,
    brake: needBrake,
  };
}

function main() {
  const root = document.getElementById('app');
  if (!root) return;

  const urlOpts = readUrlParams();

  // 1) WebGLRenderer with ACES Filmic tone mapping + crisp shadow map
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'game-canvas';
  root.appendChild(renderer.domElement);

  // 2) Scene & Atmosphere IBL Environment for Glossy Clearcoat Cars
  const scene = new THREE.Scene();

  // 3) Atmosphere, Georeferenced Track & Studio Turntable
  const atmosphere = new AtmosphereManager(scene, renderer);
  if (urlOpts.tod && WEATHER_ORDER.includes(urlOpts.tod)) {
    atmosphere.setPreset(urlOpts.tod);
  }

  const track = buildTrack(rabassadaTrack);
  scene.add(track.group);

  const turntable = createStudioTurntable();
  scene.add(turntable.group);

  const skidmarks = new SkidmarkManager();
  scene.add(skidmarks.mesh);

  const ghost = new GhostManager(track, scene);
  const rivals = new RivalManager(track, scene);
  const audio = new VehicleAudioManager();

  const chaseCamera = new ChaseCamera(track, window.innerWidth / Math.max(1, window.innerHeight));

  let composer = null;
  let bloomPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, chaseCamera.camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.14,
      0.34,
      1.14
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch {
    composer = null;
    bloomPass = null;
  }

  function renderFrame(bloomStrength = 0.20) {
    if (composer && bloomPass) {
      bloomPass.strength = bloomStrength;
      composer.render();
    } else {
      renderer.render(scene, chaseCamera.camera);
    }
  }

  // 4) State, Profile, Daily Challenge & URL 1v1 Duel
  let driverProfile = loadDriverProfile();
  const dailyChallenge = getDailyChallenge();
  let incomingChallenge = decodeChallengeFromUrl(
    window.location.search,
    window.location.hash,
    track.finishDistance
  );
  if (incomingChallenge) {
    ghost.setExternalGhost(incomingChallenge);
  }

  let selectedCarId =
    urlOpts.car && CAR_CATALOG.some((c) => c.id === urlOpts.car)
      ? urlOpts.car
      : incomingChallenge?.carId || DEFAULT_CAR_ID;

  if (!urlOpts.tod && incomingChallenge?.weather) {
    atmosphere.setPreset(incomingChallenge.weather);
  }

  let selectedCustom = loadCarCustomization(selectedCarId);
  let tunedSpec = computeTunedSpec(getCarSpecById(selectedCarId), selectedCustom);

  let selectedMode = ['time', 'race', 'drift', 'daily'].includes(urlOpts.mode)
    ? urlOpts.mode
    : incomingChallenge
      ? incomingChallenge.dayNumber > 0 && incomingChallenge.dayNumber === dailyChallenge.dayNumber
        ? 'daily'
        : 'time'
      : 'time';

  if (selectedMode === 'daily' && !urlOpts.car) {
    selectedCarId = dailyChallenge.carId;
    selectedCustom = loadCarCustomization(selectedCarId);
    tunedSpec = computeTunedSpec(getCarSpecById(selectedCarId), selectedCustom);
    if (!urlOpts.tod) atmosphere.setPreset(dailyChallenge.weather);
  }

  let spawnDist =
    urlOpts.dist !== null
      ? THREE.MathUtils.clamp(urlOpts.dist, 5, track.finishDistance - 40)
      : rabassadaTrack.spawnPresets[0].distance;

  let driverXp = loadXp();
  let appPhase = urlOpts.autoplay ? 'playing' : 'garage'; // 'garage' | 'countdown' | 'playing' | 'finished'

  let carPhysics = new CarPhysics(track, tunedSpec);
  let carModel = null;

  const rearLeft = new THREE.Vector3();
  const rearRight = new THREE.Vector3();
  const frontLeft = new THREE.Vector3();
  const frontRight = new THREE.Vector3();

  let countdownTimer = 0;
  let raceTimeMs = 0;
  let currentSector = 1;
  let lastSectorBoundaryMs = 0;
  let sectorColorsArr = [];
  let sectorBestMs = {};
  let trapBestKmh = {};
  let triggeredTraps = new Set();
  let triggeredPois = new Set();
  let lastTrapKmh = 0;
  let knockedPropsCount = 0;
  let flickCount = 0;
  let apexCount = 0;
  let prevPlayerRank = 4;
  let wallToastCooldown = 0;
  let slipstreamToastCooldown = 0;
  let clockElapsed = 0;
  let finishSummaryShown = false;
  let photoPaused = false;
  let cleanHud = false;
  let lastFinishSummary = null;

  function mountCarModel() {
    if (carModel) {
      scene.remove(carModel.root);
      scene.remove(carModel.particleMesh);
      carModel.dispose();
    }
    carModel = createCarModel(tunedSpec, tunedSpec.custom);
    carModel.setLicensePlate(driverProfile.plate);
    scene.add(carModel.root);
    scene.add(carModel.particleMesh);
    audio.setEngineLayout(tunedSpec.engineLayout);
  }

  function applyVisibilityForPhase() {
    const inGarage = appPhase === 'garage';
    turntable.group.visible = inGarage;
    track.group.visible = !inGarage;
    skidmarks.mesh.visible = !inGarage;
    if (carModel) carModel.particleMesh.visible = !inGarage;
    rivals.rivals.forEach((r) => {
      r.model.root.visible = !inGarage && selectedMode === 'race';
    });
    if (inGarage) {
      ghost.meshGroup.visible = false;
    }

    garageUI.setVisible(inGarage);
    hudUI.setVisible(!inGarage);
    controls.setEnabled(!inGarage && !photoPaused && (appPhase === 'playing' || appPhase === 'countdown'));
  }

  function computeRunMedal({ mode, totalTimeMs, driftScore, rank, damagePct, startedMidStage }) {
    if (mode === 'drift') {
      if (driftScore >= 24000) return { label: '👑 MAESTRO ARRABASSADA', cls: 'master', stars: 3 };
      if (driftScore >= 14000) return { label: '🥇 ORO RALLY', cls: 'gold', stars: 3 };
      if (driftScore >= 7000) return { label: '🥈 PLATA RALLY', cls: 'silver', stars: 2 };
      return { label: '🥉 BRONCE RALLY', cls: 'bronze', stars: 1 };
    }
    if (mode === 'race') {
      if (rank === 1 && damagePct < 15) return { label: '👑 MAESTRO ARRABASSADA', cls: 'master', stars: 3 };
      if (rank === 1) return { label: '🥇 ORO RALLY', cls: 'gold', stars: 3 };
      if (rank === 2) return { label: '🥈 PLATA RALLY', cls: 'silver', stars: 2 };
      return { label: '🥉 BRONCE RALLY', cls: 'bronze', stars: 1 };
    }
    if (mode === 'daily') {
      if (!startedMidStage && totalTimeMs <= dailyChallenge.goldMs * 0.96)
        return { label: '👑 MAESTRO ARRABASSADA', cls: 'master', stars: 3 };
      if (totalTimeMs <= dailyChallenge.goldMs) return { label: '🥇 ORO DIARIO', cls: 'gold', stars: 3 };
      if (totalTimeMs <= dailyChallenge.silverMs) return { label: '🥈 PLATA DIARIO', cls: 'silver', stars: 2 };
      return { label: '🥉 BRONCE DIARIO', cls: 'bronze', stars: 1 };
    }
    if (!startedMidStage && totalTimeMs < 132000)
      return { label: '👑 MAESTRO ARRABASSADA', cls: 'master', stars: 3 };
    if (totalTimeMs < 148000) return { label: '🥇 ORO RALLY', cls: 'gold', stars: 3 };
    if (totalTimeMs < 175000) return { label: '🥈 PLATA RALLY', cls: 'silver', stars: 2 };
    return { label: '🥉 BRONCE RALLY', cls: 'bronze', stars: 1 };
  }

  function buildCurrentShareUrl(summary) {
    if (!summary) return PUBLIC_GAME_URL;
    return encodeChallengeLink({
      driverName: driverProfile.name,
      carId: summary.carId || selectedCarId,
      weather: summary.weather || atmosphere.getState().id,
      mode: summary.mode || selectedMode,
      timeMs: summary.totalTimeMs || 140000,
      driftScore: summary.driftScore || 0,
      topSpeedKmh: summary.topSpeedKmh || 0,
      radarKmh: summary.speedTrapKmh || 0,
      sectorColors: summary.sectorColors || 'GGG',
      dayNumber: summary.dailyInfo?.isDaily ? dailyChallenge.dayNumber : 0,
      ghostSamples: ghost.getLastRunSamples(),
      finishDistance: track.finishDistance,
      baseUrl: PUBLIC_GAME_URL,
    });
  }

  function enterGarage() {
    appPhase = 'garage';
    photoPaused = false;
    cleanHud = false;
    lastFinishSummary = null;
    clipStudio.resetAll();
    hudUI.el.classList.remove('is-clean-hud', 'is-photo-mode');
    controls.touchContainer.classList.remove('is-clean-hud');
    hudUI.hideFinish();
    carModel.clearParticles();
    skidmarks.clear();
    carModel.root.position.copy(turntable.carAnchor);
    carModel.root.quaternion.identity();
    chaseCamera.initialized = false;
    applyVisibilityForPhase();
    garageUI.updateState({
      carId: selectedCarId,
      tunedSpec,
      mode: selectedMode,
      weather: atmosphere.getState().id,
      spawnDist,
      xp: driverXp,
      bestTimeText: hudTimeOrDash(ghost.getBestTimeMs()),
      muted: audio.isMuted(),
      driverName: driverProfile.name,
      dailyChallenge,
      dailyStreak: driverProfile.dailyStreak,
      dailyBestMs: driverProfile.dailyRecords?.[dailyChallenge.dateKey]?.bestMs || null,
      incomingChallenge,
      shareNotice: '',
    });
  }

  function hudTimeOrDash(ms) {
    if (!ms || !Number.isFinite(ms)) return '--:--.--';
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const hund = Math.floor((ms % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hund).padStart(2, '0')}`;
  }

  function startStageRun(skipCountdown = false) {
    track.resetProps();
    skidmarks.clear();
    carModel.clearParticles();
    photoPaused = false;
    cleanHud = false;
    lastFinishSummary = null;
    clipStudio.resetAll();
    hudUI.el.classList.remove('is-clean-hud', 'is-photo-mode');
    controls.touchContainer.classList.remove('is-clean-hud');

    const startLane = selectedMode === 'race' ? -2.0 : 0;
    carPhysics.reset(spawnDist, startLane);
    carPhysics.applyCustomization(tunedSpec);

    raceTimeMs = 0;
    currentSector = 1;
    lastSectorBoundaryMs = 0;
    sectorColorsArr = [];
    triggeredTraps = new Set();
    triggeredPois = new Set();
    for (const poi of track.data.pois || []) {
      if (poi.distance < spawnDist - 30) triggeredPois.add(poi.id);
    }
    lastTrapKmh = 0;
    knockedPropsCount = 0;
    flickCount = 0;
    apexCount = 0;
    prevPlayerRank = 4;
    wallToastCooldown = 0;
    slipstreamToastCooldown = 0;
    finishSummaryShown = false;

    ghost.startRun(spawnDist);
    rivals.reset(spawnDist, selectedMode === 'race');

    appPhase = skipCountdown ? 'playing' : 'countdown';
    countdownTimer = skipCountdown ? 0 : 1.5;

    applyVisibilityForPhase();

    const state = carPhysics.getState();
    carModel.updateVisuals(state, controls.getInput(), 0.016, atmosphere.getState());
    if (urlOpts.look === 'bcn') {
      const sagrada = BARCELONA_LANDMARKS.sagradaFamilia;
      const targetVec = sagrada ? new THREE.Vector3(sagrada.x, sagrada.y + 45, sagrada.z) : new THREE.Vector3(2600, 40, 2100);
      chaseCamera.orbitMode = true;
      chaseCamera.pointAtWorldTarget(state.position, targetVec, 7.2, 0.09);
      const horizR = Math.cos(chaseCamera.orbitPitch) * chaseCamera.orbitDist;
      const offsetY = Math.sin(chaseCamera.orbitPitch) * chaseCamera.orbitDist + 1.45;
      chaseCamera.currentPos.set(
        state.position.x + Math.sin(chaseCamera.orbitYaw) * horizR,
        state.position.y + offsetY,
        state.position.z + Math.cos(chaseCamera.orbitYaw) * horizR
      );
      chaseCamera.currentLookAt.copy(targetVec);
      chaseCamera.camera.position.copy(chaseCamera.currentPos);
      chaseCamera.camera.lookAt(chaseCamera.currentLookAt);
      chaseCamera.initialized = true;
    } else {
      chaseCamera.orbitMode = false;
      chaseCamera.snapTo(state);
    }

    hudUI.setCarInfo(tunedSpec);
    hudUI.setWeatherInfo(atmosphere.getState());
    hudUI.setCameraInfo(chaseCamera.mode, chaseCamera.orbitMode);
    hudUI.setAudioMuted(audio.isMuted());
    const activeBestMs =
      selectedMode === 'daily'
        ? driverProfile.dailyRecords?.[dailyChallenge.dateKey]?.bestMs || dailyChallenge.goldMs
        : incomingChallenge?.timeMs || ghost.getBestTimeMs();
    hudUI.reset({ mode: selectedMode, bestTimeMs: activeBestMs, xp: driverXp });
    hudUI.setCountdown(skipCountdown ? null : '3');
    if (incomingChallenge && (selectedMode === 'time' || selectedMode === 'daily')) {
      hudUI.showSkillToast(
        `⚔️ DUELO VS ${incomingChallenge.driverName} (${formatTimeStr(incomingChallenge.timeMs)})`,
        'gold',
        2.6
      );
    }
  }

  function applyDailySetup() {
    selectedMode = 'daily';
    selectedCarId = dailyChallenge.carId;
    selectedCustom = loadCarCustomization(selectedCarId);
    tunedSpec = computeTunedSpec(getCarSpecById(selectedCarId), selectedCustom);
    mountCarModel();
    carPhysics.setCarSpec(tunedSpec);
    applyVisibilityForPhase();
    carModel.root.position.copy(turntable.carAnchor);
    atmosphere.setPreset(dailyChallenge.weather);
    spawnDist = rabassadaTrack.spawnPresets[0].distance;
  }

  function togglePhotoMode() {
    if (appPhase !== 'playing') return;
    photoPaused = !photoPaused;
    if (photoPaused) {
      chaseCamera.toggleOrbitMode(carPhysics.getState());
      chaseCamera.orbitDist = 7.0;
    } else {
      chaseCamera.orbitMode = false;
      cleanHud = false;
      hudUI.el.classList.remove('is-clean-hud');
      controls.touchContainer.classList.remove('is-clean-hud');
    }
    hudUI.el.classList.toggle('is-photo-mode', photoPaused);
    clipStudio.setPhotoActive(photoPaused);
    clipStudio.setCleanHud(cleanHud);
    hudUI.setCameraInfo(chaseCamera.mode, chaseCamera.orbitMode);
    controls.setEnabled(!photoPaused && appPhase === 'playing');
  }

  function toggleCleanHud() {
    if (appPhase !== 'playing') return;
    cleanHud = !cleanHud;
    hudUI.el.classList.toggle('is-clean-hud', cleanHud);
    controls.touchContainer.classList.toggle('is-clean-hud', cleanHud);
    clipStudio.setCleanHud(cleanHud);
  }

  const clipStudio = new ClipStudioController(root, {
    onToggleCleanHud: () => toggleCleanHud(),
    onSnapPhoto: () => clipStudio.snapPhoto(renderer, () => renderFrame(atmosphere.getState().bloomStrength)),
    onToggleRecord: () => clipStudio.toggleRecording(renderer.domElement),
    onClosePhotoMode: () => togglePhotoMode(),
  });

  // 5) Build UI Controllers
  const garageUI = new GarageUI(root, {
    onSelectCar: (id) => {
      selectedCarId = id;
      selectedCustom = loadCarCustomization(id);
      tunedSpec = computeTunedSpec(getCarSpecById(id), selectedCustom);
      mountCarModel();
      carPhysics.setCarSpec(tunedSpec);
      applyVisibilityForPhase();
      carModel.root.position.copy(turntable.carAnchor);
      garageUI.updateState({ carId: selectedCarId, tunedSpec });
    },
    onChangeCustom: (patch) => {
      selectedCustom = saveCarCustomization(selectedCarId, { ...selectedCustom, ...patch });
      tunedSpec = computeTunedSpec(getCarSpecById(selectedCarId), selectedCustom);
      carModel.applyCustomization(tunedSpec);
      carPhysics.setCarSpec(tunedSpec);
      garageUI.updateState({ tunedSpec });
    },
    onResetCustom: () => {
      selectedCustom = resetCarCustomization(selectedCarId);
      tunedSpec = computeTunedSpec(getCarSpecById(selectedCarId), selectedCustom);
      carModel.applyCustomization(tunedSpec);
      carPhysics.setCarSpec(tunedSpec);
      garageUI.updateState({ tunedSpec });
    },
    onWeatherChange: (id) => {
      const st = atmosphere.setPreset(id);
      garageUI.updateState({ weather: st.id });
    },
    onModeChange: (mode) => {
      if (mode === 'daily') {
        applyDailySetup();
        garageUI.updateState({
          mode: selectedMode,
          carId: selectedCarId,
          tunedSpec,
          weather: atmosphere.getState().id,
          spawnDist,
        });
      } else {
        selectedMode = mode;
        garageUI.updateState({ mode });
      }
    },
    onStartPresetChange: (dist) => {
      spawnDist = dist;
      garageUI.updateState({ spawnDist });
    },
    onChangeDriverName: (rawName) => {
      driverProfile = saveDriverProfile({ ...driverProfile, name: sanitizeDriverName(rawName) });
      carModel?.setLicensePlate(driverProfile.plate);
    },
    onAcceptChallenge: () => {
      if (!incomingChallenge) return;
      selectedCarId = incomingChallenge.carId;
      selectedCustom = loadCarCustomization(selectedCarId);
      tunedSpec = computeTunedSpec(getCarSpecById(selectedCarId), selectedCustom);
      mountCarModel();
      carPhysics.setCarSpec(tunedSpec);
      atmosphere.setPreset(incomingChallenge.weather);
      selectedMode = incomingChallenge.dayNumber > 0 && incomingChallenge.dayNumber === dailyChallenge.dayNumber ? 'daily' : 'time';
      spawnDist = rabassadaTrack.spawnPresets[0].distance;
      audio.unlock();
      startStageRun(false);
    },
    onDismissChallenge: () => {
      incomingChallenge = null;
      ghost.clearExternalGhost();
      garageUI.updateState({ incomingChallenge: null });
    },
    onShareGameLink: async () => {
      const text = `🏁 Juega gratis en navegador a La Arrabassada (BP-1417, Barcelona) con coches míticos de los 90:\n${PUBLIC_GAME_URL}`;
      await copyToClipboard(text);
      garageUI.updateState({ shareNotice: '✅ ¡Copiado!' });
      setTimeout(() => {
        if (appPhase === 'garage') garageUI.updateState({ shareNotice: '' });
      }, 2200);
    },
    onToggleMute: () => {
      audio.unlock();
      const muted = audio.toggleMute();
      garageUI.updateState({ muted });
    },
    onLaunch: () => {
      audio.unlock();
      startStageRun(false);
    },
  });

  const hudUI = new HudManager(root, track, {
    onOpenGarage: () => enterGarage(),
    onCycleWeather: () => {
      const st = atmosphere.cyclePreset();
      hudUI.setWeatherInfo(st);
    },
    onCycleCamera: () => {
      const m = chaseCamera.cycleMode();
      hudUI.setCameraInfo(m, chaseCamera.orbitMode);
    },
    onToggleOrbit: () => {
      const on = chaseCamera.toggleOrbitMode(carPhysics.getState());
      hudUI.setCameraInfo(chaseCamera.mode, on);
    },
    onTogglePhotoMode: () => togglePhotoMode(),
    onToggleMute: () => {
      audio.unlock();
      const m = audio.toggleMute();
      hudUI.setAudioMuted(m);
    },
    onToggleEsp: () => {
      carPhysics.toggleEsp();
    },
    onRestart: () => {
      audio.unlock();
      startStageRun(false);
    },
    onToggleTouch: () => {
      controls.setTouchVisible(!controls.touchVisible);
    },
    onShareChallenge: async () => {
      if (!lastFinishSummary) return;
      const url = lastFinishSummary.shareUrl || buildCurrentShareUrl(lastFinishSummary);
      const text = buildViralShareText(lastFinishSummary, url);
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({
            title: "Reto 1v1 · L'Arrabassada (BP-1417)",
            text,
            url,
          });
          hudUI.showShareFeedback('⚔️ ¡Reto compartido! Que intenten batir tu fantasma.');
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      await copyToClipboard(text);
      hudUI.showShareFeedback('✅ Enlace de reto 1v1 copiado — ¡pégalo en WhatsApp o X!');
    },
    onDownloadStoryCard: async () => {
      if (!lastFinishSummary) return;
      hudUI.showShareFeedback('⏳ Generando tarjeta 9:16...');
      const url = lastFinishSummary.shareUrl || buildCurrentShareUrl(lastFinishSummary);
      const { blob } = await generateShareCardBlob({
        format: 'story',
        snapshotDataUrl: lastFinishSummary.snapshotDataUrl,
        runSummary: lastFinishSummary,
        trackPoints: rabassadaTrack.controlPoints,
        driverName: driverProfile.name,
        shareUrl: url,
      });
      const res = await shareOrDownloadCard({
        blob,
        filename: `arrabassada_story_${Date.now()}.png`,
        title: "Mi crono en L'Arrabassada · Racing Spain",
        text: buildViralShareText(lastFinishSummary, url),
        url,
      });
      hudUI.showShareFeedback(
        res.method === 'webshare'
          ? '📲 Tarjeta compartida lista para Stories/Reels'
          : '📲 Tarjeta Story 9:16 descargada y reto copiado'
      );
    },
    onCopyResultText: async () => {
      if (!lastFinishSummary) return;
      const url = lastFinishSummary.shareUrl || buildCurrentShareUrl(lastFinishSummary);
      const text = buildViralShareText(lastFinishSummary, url);
      await copyToClipboard(text);
      hudUI.showShareFeedback('📋 Resumen estilo Wordle + enlace copiado');
    },
  });

  const controls = new ControlsManager(root, {
    onToggleEsp: () => carPhysics.toggleEsp(),
    onCycleCamera: () => hudUI.setCameraInfo(chaseCamera.cycleMode(), chaseCamera.orbitMode),
    onToggleOrbit: () => hudUI.setCameraInfo(chaseCamera.mode, chaseCamera.toggleOrbitMode(carPhysics.getState())),
    onTogglePhotoMode: () => togglePhotoMode(),
    onToggleCleanHud: () => toggleCleanHud(),
    onCycleWeather: () => hudUI.setWeatherInfo(atmosphere.cyclePreset()),
    onRestart: () => startStageRun(false),
    onToggleMute: () => {
      audio.unlock();
      hudUI.setAudioMuted(audio.toggleMute());
    },
    onOpenGarage: () => enterGarage(),
  });

  // Unlock Web Audio on first user interaction anywhere
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  // Mouse/Touch drag + wheel orbit on 3D Canvas (Garage turntable or Photo Orbit mode)
  let draggingCanvas = false;
  let lastDragX = 0;
  let lastDragY = 0;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (appPhase === 'garage' || chaseCamera.orbitMode) {
      draggingCanvas = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (!draggingCanvas) return;
    const dx = e.clientX - lastDragX;
    const dy = e.clientY - lastDragY;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    chaseCamera.addDrag(dx, dy, appPhase === 'garage');
  });
  window.addEventListener('pointerup', () => {
    draggingCanvas = false;
  });
  renderer.domElement.addEventListener(
    'wheel',
    (e) => {
      if (appPhase === 'garage' || chaseCamera.orbitMode) {
        chaseCamera.addZoom(e.deltaY, appPhase === 'garage');
      }
    },
    { passive: true }
  );

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    chaseCamera.resize(w / Math.max(1, h));
    if (composer) composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(w, h);
  });

  // Mount initial car & initialize phase!
  mountCarModel();
  garageUI.updateState({
    carId: selectedCarId,
    tunedSpec,
    mode: selectedMode,
    weather: atmosphere.getState().id,
    spawnDist,
    spawnPresets: rabassadaTrack.spawnPresets,
    xp: driverXp,
    bestTimeText: hudTimeOrDash(ghost.getBestTimeMs()),
    muted: audio.isMuted(),
    driverName: driverProfile.name,
    dailyChallenge,
    dailyStreak: driverProfile.dailyStreak,
    dailyBestMs: driverProfile.dailyRecords?.[dailyChallenge.dateKey]?.bestMs || null,
    incomingChallenge,
    shareNotice: '',
  });
  if (urlOpts.autoplay) {
    startStageRun(true);
  } else {
    enterGarage();
  }

  function finalizeRunSummary(params) {
    const {
      totalTimeMs,
      isNewBest,
      bestTimeMs,
      driftScore,
      topSpeedKmh,
      speedTrapKmh,
      rank,
      startedMidStage,
      snapshotDataUrl,
      sectorColors,
      modeOverride,
    } = params;

    const effMode = modeOverride || selectedMode;
    const medal = computeRunMedal({
      mode: effMode,
      totalTimeMs,
      driftScore,
      rank,
      damagePct: params.damagePct || 0,
      startedMidStage,
    });

    const ghostActiveMode = effMode === 'time' || effMode === 'daily';
    let duelResult = null;
    if (!startedMidStage && incomingChallenge && ghostActiveMode) {
      const deltaMs = Math.round(totalTimeMs - incomingChallenge.timeMs);
      duelResult = {
        opponentName: incomingChallenge.driverName,
        opponentTimeMs: incomingChallenge.timeMs,
        deltaMs,
        won: deltaMs <= 0,
      };
    }

    let dailyInfo = null;
    if (!startedMidStage && effMode === 'daily') {
      const dailyRes = recordDailyCompletion(dailyChallenge.dateKey, totalTimeMs, medal.cls);
      driverProfile = dailyRes.profile;
      dailyInfo = {
        isDaily: true,
        dayNumber: dailyChallenge.dayNumber,
        streak: dailyRes.streak,
        isNewDailyBest: dailyRes.isNewDailyBest,
      };
    }

    const leaderboard = !startedMidStage
      ? buildLocalLeaderboard(
          { name: driverProfile.name, carId: selectedCarId, timeMs: totalTimeMs },
          incomingChallenge
        )
      : null;

    const summaryBase = {
      mode: effMode,
      carId: selectedCarId,
      carName: tunedSpec.name,
      weather: atmosphere.getState().id,
      totalTimeMs,
      isNewBest,
      bestTimeMs,
      driftScore,
      topSpeedKmh,
      speedTrapKmh,
      rank,
      xpGained: params.xpGained,
      startedMidStage,
      flickCount: params.flickCount,
      apexCount: params.apexCount,
      damagePct: params.damagePct || 0,
      rallyGroup: tunedSpec.rallyGroup,
      medal,
      medalLabel: medal.label,
      medalCls: medal.cls,
      sectorColors,
      duelResult,
      dailyInfo,
      leaderboard,
      leaderboardRank: leaderboard?.playerRank || null,
      leaderboardTotal: leaderboard?.totalRows || null,
      snapshotDataUrl,
    };
    summaryBase.badges = evaluateRunBadges(summaryBase, duelResult, leaderboard?.playerRank || 99);
    summaryBase.shareUrl = buildCurrentShareUrl(summaryBase);
    return summaryBase;
  }

  // Expose telemetry & viral test hooks
  window.__RACING_SPAIN__ = {
    getTelemetry: () => {
      const st = carPhysics.getState();
      return {
        phase: appPhase,
        mode: selectedMode,
        weather: atmosphere.getState().id,
        carId: selectedCarId,
        driverName: driverProfile.name,
        plate: driverProfile.plate,
        dailyNumber: dailyChallenge.dayNumber,
        hasIncomingChallenge: Boolean(incomingChallenge),
        photoPaused,
        cleanHud,
        rallyGroup: tunedSpec.rallyGroup,
        classBadge: tunedSpec.classBadge,
        hp: tunedSpec.hp,
        weightKg: tunedSpec.weightKg,
        speedKmh: st.speedKmh,
        gear: st.gear,
        rpm: st.rpm,
        assistMode: st.assistMode,
        espEnabled: st.espEnabled,
        boostPct: Math.round(st.boostPct),
        slipAngleDeg: st.slipAngleDeg,
        latG: st.latG,
        longG: st.longG,
        frontLoad: st.frontLoad,
        wallImpactStrength: st.wallImpactStrength,
        damagePct: Math.round(st.damagePct || 0),
        distance: Math.round(st.distance * 10) / 10,
        elevationM: Math.round(148 + st.position.y),
        isDrifting: st.isDrifting,
        activeDriftPoints: st.activeDriftPoints,
        totalDriftScore: st.totalDriftScore,
        flickCount,
        apexCount,
        knockedPropsCount,
        landmarksTriggered: Array.from(triggeredPois),
        cameraPos: chaseCamera.camera.position.toArray().map((n) => Math.round(n * 10) / 10),
        orbitMode: chaseCamera.orbitMode,
        cameraMode: chaseCamera.mode,
        xp: driverXp,
      };
    },
    jumpToDistance: (d, lookBcn = false) => {
      spawnDist = THREE.MathUtils.clamp(d, 5, track.finishDistance - 40);
      startStageRun(true);
      if (lookBcn) {
        const sagrada = BARCELONA_LANDMARKS.sagradaFamilia;
        const targetVec = sagrada ? new THREE.Vector3(sagrada.x, sagrada.y + 45, sagrada.z) : new THREE.Vector3(2600, 40, 2100);
        chaseCamera.pointAtWorldTarget(carPhysics.position, targetVec, 7.2, 0.09);
      }
    },
    setWeather: (id) => {
      const s = atmosphere.setPreset(id);
      if (appPhase === 'garage') garageUI.updateState({ weather: s.id });
      else hudUI.setWeatherInfo(s);
    },
    setCar: (id) => {
      selectedCarId = id;
      selectedCustom = loadCarCustomization(id);
      tunedSpec = computeTunedSpec(getCarSpecById(id), selectedCustom);
      mountCarModel();
      carPhysics.setCarSpec(tunedSpec);
      applyVisibilityForPhase();
      if (appPhase === 'garage') carModel.root.position.copy(turntable.carAnchor);
      hudUI.setCarInfo(tunedSpec);
      garageUI.updateState({ carId: id, tunedSpec });
    },
    togglePhotoMode: () => togglePhotoMode(),
    toggleVerticalGuide: () => clipStudio.toggleVerticalGuide(),
    getChallengeUrl: () => buildCurrentShareUrl(lastFinishSummary || { totalTimeMs: 131480 }),
    openFinishDemo: (opts = {}) => {
      const snap = captureWebglSnapshot(renderer, () => renderFrame(atmosphere.getState().bloomStrength));
      if (!incomingChallenge) {
        incomingChallenge = {
          driverName: 'CARLES · SARRIÀ',
          carId: 'torino',
          carName: "Torino Delta Evo '93",
          weather: atmosphere.getState().id,
          timeMs: 134200,
        };
      }
      lastFinishSummary = finalizeRunSummary({
        totalTimeMs: opts.timeMs ?? 131480,
        isNewBest: true,
        bestTimeMs: opts.timeMs ?? 131480,
        driftScore: opts.driftScore ?? 11420,
        topSpeedKmh: opts.topSpeedKmh ?? 198,
        speedTrapKmh: opts.speedTrapKmh ?? 184,
        rank: 1,
        xpGained: 485,
        startedMidStage: false,
        flickCount: 3,
        apexCount: 9,
        damagePct: 0,
        snapshotDataUrl: snap,
        sectorColors: 'GYG',
        modeOverride: opts.mode || selectedMode,
      });
      finishSummaryShown = true;
      appPhase = 'finished';
      controls.setEnabled(false);
      hudUI.showFinish(lastFinishSummary);
      return lastFinishSummary;
    },
    generateStoryPreviewDataUrl: async () => {
      const summary =
        lastFinishSummary ||
        window.__RACING_SPAIN__.openFinishDemo({});
      const { dataUrl } = await generateShareCardBlob({
        format: 'story',
        snapshotDataUrl: summary.snapshotDataUrl,
        runSummary: summary,
        trackPoints: rabassadaTrack.controlPoints,
        driverName: driverProfile.name,
        shareUrl: summary.shareUrl,
      });
      return dataUrl;
    },
  };

  // 6) Main Animation Loop
  let lastTs = performance.now();

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastTs) / 1000 || 0.016);
    lastTs = now;
    clockElapsed += dt;

    const atmosState = atmosphere.getState();

    if (appPhase === 'garage') {
      atmosphere.update(turntable.carAnchor, dt, clockElapsed);
      carModel.root.position.copy(turntable.carAnchor);
      carModel.root.quaternion.identity();
      carModel.setShowcaseRotation(0.25, clockElapsed);
      chaseCamera.updateShowcase(turntable.carAnchor, dt, clockElapsed);
      audio.update({}, false);
      renderFrame(0.16);
      return;
    }

    if (appPhase === 'playing' && photoPaused) {
      const curState = carPhysics.getState();
      atmosphere.update(curState.position, dt, clockElapsed);
      chaseCamera.update(curState, dt, 0);
      audio.update({}, false);
      renderFrame(atmosState.bloomStrength);
      return;
    }

    const input = controls.getInput();

    // Countdown handling (snappy 1.5s rally countdown + launch rev bar)
    if (appPhase === 'countdown') {
      countdownTimer -= dt;
      if (countdownTimer > 1.0) hudUI.setCountdown('3');
      else if (countdownTimer > 0.5) hudUI.setCountdown('2');
      else if (countdownTimer > 0) hudUI.setCountdown('1');
      else {
        appPhase = 'playing';
        const launchRes = carPhysics.triggerLaunch();
        if (launchRes === 'perfect') {
          audio.playPerfectLaunch();
          hudUI.showSkillToast('🚀 SALIDA PERFECTA!', 'green', 1.6);
        } else if (launchRes === 'good') {
          hudUI.showSkillToast('⚡ BUENA SALIDA', 'cyan', 1.2);
        } else if (launchRes === 'wheelspin') {
          hudUI.showSkillToast('🔥 PATINADA EN SALIDA', 'gold', 1.2);
        }
        hudUI.setCountdown('GAS!');
        setTimeout(() => hudUI.setCountdown(null), 550);
      }
    }

    const allowDrive = appPhase === 'playing';
    if (allowDrive) {
      raceTimeMs += dt * 1000;
    }

    carPhysics.update(input, dt, allowDrive, atmosState);
    const state = carPhysics.getState();
    if (appPhase === 'countdown') {
      hudUI.updateLaunchMeter(state.launchRevNormalized);
    }

    wallToastCooldown = Math.max(0, wallToastCooldown - dt);
    slipstreamToastCooldown = Math.max(0, slipstreamToastCooldown - dt);
    if (state.justScandiFlick) {
      flickCount += 1;
      hudUI.showSkillToast('⚡ SCANDINAVIAN FLICK +250', 'gold', 1.5);
    }
    if (state.justHitApex) {
      apexCount += 1;
      hudUI.showSkillToast('🎯 ÁPICE PERFECTO +150', 'cyan', 1.25);
    }
    if (state.wallImpactStrength > 0.35 && wallToastCooldown <= 0) {
      wallToastCooldown = 1.6;
      hudUI.showSkillToast('💥 IMPACTO GUARDARRAÍL', 'red', 1.3);
    }
    const paceNote = allowDrive || appPhase === 'countdown' ? scanUpcomingCorner(track, state.distance, state.speedKmh) : null;

    // Dynamic track culling, atmosphere, animated Barcelona skyline & props
    track.updateVisibility(state.distance);
    track.updateEnvironment(clockElapsed, atmosState);
    atmosphere.update(state.position, dt, clockElapsed);

    const knockedNow = track.updateProps(state.position, state.forward, state.speed, dt);
    if (knockedNow) {
      knockedPropsCount += 1;
      audio.playPropHit(state.speed);
    }

    carModel.updateVisuals(state, input, dt, atmosState);

    // 4-wheel progressive skidmarks
    const frontMark =
      ((state.frontSlipRatio || 0) > 0.72 || state.wallImpactStrength > 0.2) && Math.abs(state.speed) > 9;
    const rearMark =
      (state.isDrifting || Math.abs(state.slipAngle) > 0.16 || (state.rearSlipRatio || 0) > 0.58) &&
      Math.abs(state.speed) > 8;
    carModel.getFrontWheelWorldPositions(frontLeft, frontRight);
    carModel.getRearWheelWorldPositions(rearLeft, rearRight);
    const roadUp = carPhysics.roadSample ? carPhysics.roadSample.up : new THREE.Vector3(0, 1, 0);
    skidmarks.updateAxles(frontMark, rearMark, frontLeft, frontRight, rearLeft, rearRight, roadUp);

    // Ghost, Rivals & Slipstream
    const ghostActiveMode = selectedMode === 'time' || selectedMode === 'daily';
    if (allowDrive) {
      ghost.recordSample(raceTimeMs, state);
    }
    ghost.update(raceTimeMs, ghostActiveMode && allowDrive);
    rivals.update(dt, allowDrive, state, raceTimeMs, atmosState);

    if (selectedMode === 'race' && allowDrive) {
      const slip = rivals.computeSlipstream(state);
      carPhysics.setSlipstream(slip ? slip.strength : 0);
      if (slip && slip.strength > 0.34 && slipstreamToastCooldown <= 0) {
        slipstreamToastCooldown = 3.2;
        hudUI.showSkillToast(`💨 REBUFO · ${slip.targetTag}`, 'cyan', 1.3);
      }
    } else {
      carPhysics.setSlipstream(0);
    }

    // Sectors
    while (
      currentSector < track.sectors.length &&
      state.distance >= track.sectors[currentSector - 1].endDistance
    ) {
      const splitMs = raceTimeMs - lastSectorBoundaryMs;
      lastSectorBoundaryMs = raceTimeMs;
      const isBest = !sectorBestMs[currentSector] || splitMs < sectorBestMs[currentSector];
      if (isBest) sectorBestMs[currentSector] = splitMs;
      sectorColorsArr.push(isBest ? 'G' : splitMs < 62000 ? 'Y' : 'R');
      hudUI.showSectorSplit(currentSector, splitMs, isBest);
      currentSector += 1;
    }

    // Speed Trap trigger (Mirador de l'Arrabassada radar at ~4390m)
    for (const trap of track.data.speedTraps || []) {
      if (!triggeredTraps.has(trap.id) && state.distance >= trap.distance && allowDrive && state.speedKmh > 30) {
        triggeredTraps.add(trap.id);
        lastTrapKmh = state.speedKmh;
        const stars = trap.targetSpeeds.filter((t) => state.speedKmh >= t).length;
        const prev = trapBestKmh[trap.id] || 0;
        const isRecord = state.speedKmh > prev;
        if (isRecord) trapBestKmh[trap.id] = state.speedKmh;
        hudUI.showSpeedTrap(trap.name, state.speedKmh, Math.max(1, stars), isRecord);
        audio.playSpeedTrapShutter();
      }
    }

    // Real Barcelona & Arrabassada Landmark discovery toast
    for (const poi of track.data.pois || []) {
      if (!triggeredPois.has(poi.id) && Math.abs(state.distance - poi.distance) < 48 && allowDrive) {
        triggeredPois.add(poi.id);
        if (poi.type !== 'wall') {
          hudUI.showLandmarkToast(poi);
        }
      }
    }

    // Audio
    audio.update(state, allowDrive || appPhase === 'countdown', atmosState, input.throttle);

    // Camera
    const speedRatio = Math.min(1, Math.abs(state.speed) / Math.max(1, tunedSpec.topSpeed));
    chaseCamera.update(state, dt, speedRatio);

    const standings = selectedMode === 'race' ? rivals.getStandings(state.distance) : [];
    if (selectedMode === 'race' && allowDrive && standings.length) {
      const pEntry = standings.find((s) => s.isPlayer);
      if (pEntry) {
        if (pEntry.rank < prevPlayerRank) {
          hudUI.showSkillToast(`⚡ ADELANTAMIENTO · P${pEntry.rank}`, 'green', 1.4);
        }
        prevPlayerRank = pEntry.rank;
      }
    }

    // Race finish detection
    if (allowDrive && state.distance >= track.finishDistance && !finishSummaryShown) {
      finishSummaryShown = true;
      const snapshotDataUrl = captureWebglSnapshot(renderer, () => renderFrame(atmosState.bloomStrength));
      appPhase = 'finished';
      controls.setEnabled(false);

      const finalSplit = raceTimeMs - lastSectorBoundaryMs;
      sectorColorsArr.push(finalSplit < 52000 ? 'G' : finalSplit < 65000 ? 'Y' : 'R');
      const sectorColors = sectorColorsArr.join('').padEnd(3, 'G').slice(0, 3);

      const startedMidStage = spawnDist > 120;
      const isNewBest = !startedMidStage && ghost.finishRun(raceTimeMs, selectedCarId);
      if (!startedMidStage) updatePersonalCarBest(selectedCarId, raceTimeMs);
      const rank = standings.find((s) => s.isPlayer)?.rank || 1;

      const xpEarned = Math.round(
        180 +
          flickCount * 35 +
          apexCount * 20 +
          state.totalDriftScore * 0.015 +
          (selectedMode === 'race' ? (5 - rank) * 80 : 0) +
          (isNewBest ? 150 : 0)
      );
      driverXp += xpEarned;
      saveXp(driverXp);
      hudUI.setXp(driverXp);

      lastFinishSummary = finalizeRunSummary({
        totalTimeMs: raceTimeMs,
        isNewBest,
        bestTimeMs: ghost.getBestTimeMs(),
        driftScore: state.totalDriftScore,
        topSpeedKmh: state.topSpeedKmh,
        speedTrapKmh: lastTrapKmh,
        rank,
        xpGained: xpEarned,
        startedMidStage,
        flickCount,
        apexCount,
        damagePct: state.damagePct || 0,
        snapshotDataUrl,
        sectorColors,
      });

      hudUI.showFinish(lastFinishSummary);
    }

    const gamertags =
      selectedMode === 'race'
        ? rivals.getProjectedGamertags(chaseCamera.camera, window.innerWidth, window.innerHeight, state.position)
        : [];
    if (ghostActiveMode && allowDrive) {
      const gt = ghost.getProjectedGamertag(chaseCamera.camera, window.innerWidth, window.innerHeight, state.position);
      if (gt) gamertags.push(gt);
    }

    const ghostDeltaSec =
      allowDrive && ghostActiveMode ? ghost.getDeltaAtDistance(state.distance, raceTimeMs) : null;
    const ghostProgress =
      ghostActiveMode && ghost.hasGhost() && allowDrive
        ? ghost.currentDistance / Math.max(1, track.finishDistance)
        : null;
    const leadRival =
      selectedMode === 'race' && rivals.rivals?.length
        ? rivals.rivals.reduce((best, r) => (r.distance > (best?.distance ?? -1) ? r : best), null)
        : null;
    const rivalProgress = leadRival ? leadRival.distance / Math.max(1, track.finishDistance) : null;

    hudUI.update(state, {
      raceTimeMs,
      currentSector: Math.min(currentSector, track.sectors.length),
      mode: selectedMode,
      bestTimeMs:
        selectedMode === 'daily'
          ? driverProfile.dailyRecords?.[dailyChallenge.dateKey]?.bestMs || dailyChallenge.goldMs
          : incomingChallenge?.timeMs || ghost.getBestTimeMs(),
      standings,
      gamertags,
      ghostPt: ghostActiveMode ? ghost.getMapPoint() : null,
      rivalPts: selectedMode === 'race' ? rivals.getMapPoints() : [],
      heading: carPhysics.carHeading,
      dt,
      ghostDeltaSec,
      ghostProgress,
      rivalProgress,
      paceNote,
    });

    renderFrame(atmosState.bloomStrength);
  }

  requestAnimationFrame(tick);
}

main();
