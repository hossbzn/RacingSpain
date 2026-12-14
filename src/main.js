import './styles/main.css';
import * as THREE from 'three';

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

function main() {
  const root = document.getElementById('app');
  if (!root) return;

  const urlOpts = readUrlParams();

  // 1) WebGLRenderer with ACES Filmic tone mapping + crisp shadow map
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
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

  // 4) State
  let selectedCarId =
    urlOpts.car && CAR_CATALOG.some((c) => c.id === urlOpts.car) ? urlOpts.car : DEFAULT_CAR_ID;
  let selectedCustom = loadCarCustomization(selectedCarId);
  let tunedSpec = computeTunedSpec(getCarSpecById(selectedCarId), selectedCustom);

  let selectedMode = ['time', 'race', 'drift'].includes(urlOpts.mode) ? urlOpts.mode : 'time';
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

  let countdownTimer = 0;
  let raceTimeMs = 0;
  let currentSector = 1;
  let lastSectorBoundaryMs = 0;
  let sectorBestMs = {};
  let trapBestKmh = {};
  let triggeredTraps = new Set();
  let triggeredPois = new Set();
  let lastTrapKmh = 0;
  let knockedPropsCount = 0;
  let clockElapsed = 0;
  let finishSummaryShown = false;

  function mountCarModel() {
    if (carModel) {
      scene.remove(carModel.root);
      scene.remove(carModel.particleMesh);
      carModel.dispose();
    }
    carModel = createCarModel(tunedSpec, tunedSpec.custom);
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
    controls.setEnabled(!inGarage && (appPhase === 'playing' || appPhase === 'countdown'));
  }

  function enterGarage() {
    appPhase = 'garage';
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

    const startLane = selectedMode === 'race' ? -2.0 : 0;
    carPhysics.reset(spawnDist, startLane);
    carPhysics.applyCustomization(tunedSpec);

    raceTimeMs = 0;
    currentSector = 1;
    lastSectorBoundaryMs = 0;
    triggeredTraps = new Set();
    triggeredPois = new Set();
    // Pre-mark POIs clearly behind spawnDist so they don't retroactively pop immediately
    for (const poi of track.data.pois || []) {
      if (poi.distance < spawnDist - 30) triggeredPois.add(poi.id);
    }
    lastTrapKmh = 0;
    knockedPropsCount = 0;
    finishSummaryShown = false;

    ghost.startRun(spawnDist);
    rivals.reset(spawnDist, selectedMode === 'race');

    appPhase = skipCountdown ? 'playing' : 'countdown';
    countdownTimer = skipCountdown ? 0 : 2.7;

    applyVisibilityForPhase();

    // Sync car transform immediately & place camera cleanly
    const state = carPhysics.getState();
    carModel.updateVisuals(state, controls.getInput(), 0.016, atmosphere.getState());
    if (urlOpts.look === 'bcn') {
      const sagrada = BARCELONA_LANDMARKS.sagradaFamilia;
      const targetVec = sagrada ? new THREE.Vector3(sagrada.x, sagrada.y + 45, sagrada.z) : new THREE.Vector3(2600, 40, 2100);
      chaseCamera.pointAtWorldTarget(state.position, targetVec, 7.2, 0.09);
      // Force immediate camera snap to look over Mirador toward Barcelona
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
    hudUI.reset({ mode: selectedMode, bestTimeMs: ghost.getBestTimeMs(), xp: driverXp });
    hudUI.setCountdown(skipCountdown ? null : '3');
  }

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
      selectedMode = mode;
      garageUI.updateState({ mode });
    },
    onStartPresetChange: (dist) => {
      spawnDist = dist;
      garageUI.updateState({ spawnDist });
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
  });

  const controls = new ControlsManager(root, {
    onToggleEsp: () => carPhysics.toggleEsp(),
    onCycleCamera: () => hudUI.setCameraInfo(chaseCamera.cycleMode(), chaseCamera.orbitMode),
    onToggleOrbit: () => hudUI.setCameraInfo(chaseCamera.mode, chaseCamera.toggleOrbitMode(carPhysics.getState())),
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
    renderer.setSize(window.innerWidth, window.innerHeight);
    chaseCamera.resize(window.innerWidth / Math.max(1, window.innerHeight));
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
  });
  if (urlOpts.autoplay) {
    startStageRun(true);
  } else {
    enterGarage();
  }

  // Expose telemetry hook for verification / debugging
  window.__RACING_SPAIN__ = {
    getTelemetry: () => {
      const st = carPhysics.getState();
      return {
        phase: appPhase,
        mode: selectedMode,
        weather: atmosphere.getState().id,
        carId: selectedCarId,
        classBadge: tunedSpec.classBadge,
        hp: tunedSpec.hp,
        weightKg: tunedSpec.weightKg,
        speedKmh: st.speedKmh,
        gear: st.gear,
        rpm: st.rpm,
        espEnabled: st.espEnabled,
        boostPct: Math.round(st.boostPct),
        distance: Math.round(st.distance * 10) / 10,
        elevationM: Math.round(148 + st.position.y),
        isDrifting: st.isDrifting,
        activeDriftPoints: st.activeDriftPoints,
        totalDriftScore: st.totalDriftScore,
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
      hudUI.setCarInfo(tunedSpec);
      garageUI.updateState({ carId: id, tunedSpec });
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
      renderer.render(scene, chaseCamera.camera);
      return;
    }

    // Countdown handling
    if (appPhase === 'countdown') {
      countdownTimer -= dt;
      if (countdownTimer > 1.8) hudUI.setCountdown('3');
      else if (countdownTimer > 0.9) hudUI.setCountdown('2');
      else if (countdownTimer > 0) hudUI.setCountdown('1');
      else {
        appPhase = 'playing';
        hudUI.setCountdown('GAS!');
        setTimeout(() => hudUI.setCountdown(null), 650);
      }
    }

    const input = controls.getInput();
    const allowDrive = appPhase === 'playing';
    if (allowDrive) {
      raceTimeMs += dt * 1000;
    }

    carPhysics.update(input, dt, allowDrive, atmosState);
    const state = carPhysics.getState();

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

    // Skidmarks
    const shouldMark = (state.isDrifting || Math.abs(state.driftAngle) > 0.16) && Math.abs(state.speed) > 9;
    carModel.getRearWheelWorldPositions(rearLeft, rearRight);
    const roadUp = carPhysics.roadSample ? carPhysics.roadSample.up : new THREE.Vector3(0, 1, 0);
    skidmarks.update(shouldMark, rearLeft, rearRight, roadUp);

    // Ghost & Rivals
    if (allowDrive) {
      ghost.recordSample(raceTimeMs, state);
    }
    ghost.update(raceTimeMs, selectedMode === 'time' && allowDrive);
    rivals.update(dt, allowDrive, state, raceTimeMs, atmosState);

    // Sectors
    while (
      currentSector < track.sectors.length &&
      state.distance >= track.sectors[currentSector - 1].endDistance
    ) {
      const splitMs = raceTimeMs - lastSectorBoundaryMs;
      lastSectorBoundaryMs = raceTimeMs;
      const isBest = !sectorBestMs[currentSector] || splitMs < sectorBestMs[currentSector];
      if (isBest) sectorBestMs[currentSector] = splitMs;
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

    // Race finish detection
    if (allowDrive && state.distance >= track.finishDistance && !finishSummaryShown) {
      finishSummaryShown = true;
      appPhase = 'finished';
      controls.setEnabled(false);

      const startedMidStage = spawnDist > 120;
      const isNewBest = !startedMidStage && ghost.finishRun(raceTimeMs, selectedCarId);
      const standings = selectedMode === 'race' ? rivals.getStandings(state.distance) : [];
      const rank = standings.find((s) => s.isPlayer)?.rank || 1;

      const xpEarned = Math.round(
        180 +
          state.totalDriftScore * 0.015 +
          (selectedMode === 'race' ? (5 - rank) * 80 : 0) +
          (isNewBest ? 150 : 0)
      );
      driverXp += xpEarned;
      saveXp(driverXp);

      hudUI.setXp(driverXp);
      hudUI.showFinish({
        mode: selectedMode,
        totalTimeMs: raceTimeMs,
        isNewBest,
        bestTimeMs: ghost.getBestTimeMs(),
        driftScore: state.totalDriftScore,
        topSpeedKmh: state.topSpeedKmh,
        speedTrapKmh: lastTrapKmh,
        rank,
        xpGained: xpEarned,
        startedMidStage,
      });
    }

    const standings = selectedMode === 'race' ? rivals.getStandings(state.distance) : [];
    const gamertags =
      selectedMode === 'race'
        ? rivals.getProjectedGamertags(chaseCamera.camera, window.innerWidth, window.innerHeight, state.position)
        : [];

    hudUI.update(state, {
      raceTimeMs,
      currentSector: Math.min(currentSector, track.sectors.length),
      mode: selectedMode,
      bestTimeMs: ghost.getBestTimeMs(),
      standings,
      gamertags,
      ghostPt: selectedMode === 'time' ? ghost.getMapPoint() : null,
      rivalPts: selectedMode === 'race' ? rivals.getMapPoints() : [],
      heading: carPhysics.carHeading,
      dt,
    });

    renderer.render(scene, chaseCamera.camera);
  }

  requestAnimationFrame(tick);
}

main();
