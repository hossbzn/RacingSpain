import * as THREE from 'three';
import './styles/main.css';
import { getTrackById } from './tracks/index.js';
import { buildTrack } from './tracks/trackBuilder.js';
import { CAR_CATALOG, DEFAULT_CAR_ID, getCarSpecById } from './vehicle/carCatalog.js';
import { createCarModel } from './vehicle/carModel.js';
import { CarPhysics } from './vehicle/carPhysics.js';
import { ChaseCamera } from './vehicle/chaseCamera.js';
import { SkidmarkManager } from './vehicle/skidmarks.js';
import { DriftAudio } from './vehicle/driftAudio.js';
import { ControlsManager } from './ui/controls.js';
import { HudManager } from './ui/hud.js';
import { CarSelectorManager } from './ui/carSelector.js';

const SELECTED_CAR_KEY = 'racingSpain.selectedCar';

function loadSavedCarId() {
  try {
    const saved = window.localStorage.getItem(SELECTED_CAR_KEY);
    return saved ? getCarSpecById(saved).id : DEFAULT_CAR_ID;
  } catch {
    return DEFAULT_CAR_ID;
  }
}

function saveSelectedCarId(carId) {
  try {
    window.localStorage.setItem(SELECTED_CAR_KEY, carId);
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

function createSkyDome(zenithHex, horizonHex) {
  const geom = new THREE.SphereGeometry(3600, 24, 16);
  const posAttr = geom.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const zenith = new THREE.Color(zenithHex);
  const horizon = new THREE.Color(horizonHex);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const t = THREE.MathUtils.clamp((y + 300) / 2200, 0, 1);
    tmp.copy(horizon).lerp(zenith, Math.pow(t, 0.72));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  return new THREE.Mesh(geom, mat);
}

function bootstrap() {
  const appRoot = document.getElementById('app');
  const trackData = getTrackById('rabassada');

  // Escena con niebla atmosférica exponencial (FogExp2) para integrar Barcelona y el horizonte sin sobrecarga
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(trackData.theme.fog);
  scene.fog = new THREE.FogExp2(trackData.theme.fog, 0.00045);

  const skyDome = createSkyDome(trackData.theme.skyZenith, trackData.theme.skyHorizon);
  scene.add(skyDome);

  // Renderer optimizado para web + futuro WebView móvil (Capacitor)
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  appRoot.appendChild(renderer.domElement);

  // Iluminación solar cálida de tarde en Collserola
  const hemiLight = new THREE.HemisphereLight(0xfff4df, 0x5c6e46, 0.92);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff2d6, 1.85);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(512, 512);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 190;
  const shadowHalfExtent = 46;
  sunLight.shadow.camera.left = -shadowHalfExtent;
  sunLight.shadow.camera.right = shadowHalfExtent;
  sunLight.shadow.camera.top = shadowHalfExtent;
  sunLight.shadow.camera.bottom = -shadowHalfExtent;
  sunLight.shadow.bias = -0.0008;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Construcción procedural de la Carretera de l'Arrabassada (BP-1417) y hitos
  const track = buildTrack(trackData);
  scene.add(track.group);

  // Parámetros opcionales de vista rápida (?dist=995&autoplay=1) para probar hitos concretos
  const params = new URLSearchParams(window.location.search);
  const rawDist = params.get('dist');
  const parsedDist = rawDist !== null ? Number(rawDist) : NaN;
  const initialStartDist =
    Number.isFinite(parsedDist) && parsedDist >= 5
      ? THREE.MathUtils.clamp(parsedDist, 5, track.finishDistance - 40)
      : 5;
  const autoplay = params.get('autoplay') === '1';

  // Estelas negras de neumático sobre el asfalto y audio procedural Web Audio
  const skidmarks = new SkidmarkManager();
  scene.add(skidmarks.mesh);
  const driftAudio = new DriftAudio();

  const unlockAudioOnce = () => driftAudio.unlock();
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
  window.addEventListener('keydown', unlockAudioOnce, { passive: true });

  // Estado inicial del coche seleccionado
  let currentCarSpec = getCarSpecById(loadSavedCarId());
  let carModel = createCarModel(currentCarSpec);
  scene.add(carModel.root);
  scene.add(carModel.particleMesh);

  const carPhysics = new CarPhysics(track, currentCarSpec);
  const chaseCamera = new ChaseCamera(track, window.innerWidth / window.innerHeight);

  const rearLeftWorld = new THREE.Vector3();
  const rearRightWorld = new THREE.Vector3();
  const defaultUp = new THREE.Vector3(0, 1, 0);

  // Estado del ciclo: 'select' | 'ready' | 'running' | 'finished'
  let stageState = 'select';
  let elapsedMs = 0;
  let showcaseAngle = 0.35;
  let lastFrameTime = performance.now();
  const passedSectors = new Set();

  const hud = new HudManager(
    appRoot,
    {
      id: trackData.id,
      name: trackData.shortName || trackData.name,
      code: trackData.code,
      finishDistance: track.finishDistance
    },
    {
      onRestart: () => restartStage(),
      onOpenGarage: () => openGarage(),
      onToggleAudio: () => {
        driftAudio.unlock();
        return driftAudio.toggleMute();
      }
    }
  );
  hud.setCarInfo(currentCarSpec);

  const controls = new ControlsManager(appRoot, {
    onRestart: () => restartStage()
  });

  const carSelector = new CarSelectorManager(appRoot, CAR_CATALOG, {
    initialCarId: currentCarSpec.id,
    onSelectCar: (carId) => selectCar(carId),
    onStart: () => startFromSelector()
  });

  function resetSectorsForDistance(startDist) {
    passedSectors.clear();
    if (!track.sectors) return;
    for (const sec of track.sectors) {
      if (sec.distance <= startDist + 1) {
        passedSectors.add(sec.id);
      }
    }
  }

  function syncEnvironmentToCar() {
    carModel.root.position.copy(carPhysics.position);
    carModel.root.quaternion.copy(carPhysics.quaternion);
    carModel.root.updateMatrixWorld(true);
    track.updateVisibility(carPhysics.projection ? carPhysics.projection.distance : 0);

    skyDome.position.copy(carPhysics.position);
    sunLight.position.set(
      carPhysics.position.x + 55,
      carPhysics.position.y + 85,
      carPhysics.position.z + 40
    );
    sunLight.target.position.copy(carPhysics.position);
    sunLight.target.updateMatrixWorld();
  }

  function syncSceneToCar(dt) {
    carModel.updateVisuals(carPhysics.getState(), dt);
    syncEnvironmentToCar();
  }

  function selectCar(carId) {
    const nextSpec = getCarSpecById(carId);
    saveSelectedCarId(nextSpec.id);

    if (nextSpec.id === currentCarSpec.id && carModel) {
      hud.setCarInfo(nextSpec);
      return;
    }

    currentCarSpec = nextSpec;

    if (carModel) {
      scene.remove(carModel.root);
      scene.remove(carModel.particleMesh);
      carModel.dispose();
    }

    carModel = createCarModel(currentCarSpec);
    scene.add(carModel.root);
    scene.add(carModel.particleMesh);

    skidmarks.clear();
    carPhysics.setCarSpec(currentCarSpec);
    hud.setCarInfo(currentCarSpec);
    carSelector.setSelectedCar(currentCarSpec.id, false);

    if (stageState === 'select') {
      carModel.setShowcaseRotation(showcaseAngle);
    } else {
      carModel.updateVisuals(carPhysics.getState(), 0);
    }
    syncEnvironmentToCar();
  }

  function openGarage() {
    stageState = 'select';
    elapsedMs = 0;
    showcaseAngle = 0.38;
    passedSectors.clear();
    skidmarks.clear();
    carPhysics.reset(5);
    carModel.clearParticles();
    carModel.setShowcaseRotation(showcaseAngle);
    syncEnvironmentToCar();
    driftAudio.update(carPhysics.getState(), false);
    chaseCamera.initialized = false;
    chaseCamera.updateShowcase(carPhysics, 1);

    hud.reset();
    hud.setVisible(false);
    controls.setEnabled(false);
    carSelector.show();
  }

  function startFromSelector(startDist = 5) {
    driftAudio.unlock();
    stageState = 'ready';
    elapsedMs = 0;
    resetSectorsForDistance(startDist);
    skidmarks.clear();
    carPhysics.reset(startDist);
    carModel.clearParticles();
    carModel.visualPivot.rotation.y = 0;
    syncSceneToCar(0);
    chaseCamera.snapTo(carPhysics);

    carSelector.hide();
    hud.reset();
    hud.setVisible(true);
    controls.setEnabled(true);
  }

  function restartStage() {
    if (stageState === 'select') return;
    stageState = 'ready';
    elapsedMs = 0;
    resetSectorsForDistance(5);
    skidmarks.clear();
    carPhysics.reset(5);
    carModel.clearParticles();
    carModel.visualPivot.rotation.y = 0;
    driftAudio.update(carPhysics.getState(), false);
    chaseCamera.snapTo(carPhysics);
    syncSceneToCar(0);
    hud.reset();
  }

  if (autoplay) {
    startFromSelector(initialStartDist);
  } else {
    openGarage();
  }

  function onResize() {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    renderer.setSize(width, height);
    chaseCamera.resize(width / height);
  }
  window.addEventListener('resize', onResize);

  window.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      driftAudio.update(carPhysics.getState(), false);
    }
  });

  // Exponer telemetría de solo lectura para pruebas automatizadas y depuración
  window.__RACING_SPAIN__ = {
    trackId: track.id,
    roadWidth: track.roadWidth,
    trackLength: Number(track.totalLength.toFixed(2)),
    finishDistance: Number(track.finishDistance.toFixed(2)),
    sectors: track.sectors || [],
    get passedSectors() {
      return [...passedSectors];
    },
    get carId() {
      return currentCarSpec.id;
    },
    get carName() {
      return currentCarSpec.name;
    },
    get state() {
      return stageState;
    },
    get elapsedMs() {
      return Math.round(elapsedMs);
    },
    get speedKmh() {
      return carPhysics.getState().speedKmh;
    },
    get distance() {
      return Number(carPhysics.getState().distance.toFixed(2));
    },
    get progress() {
      return Number(carPhysics.getState().progress.toFixed(4));
    },
    get boost() {
      return Number(carPhysics.boost.toFixed(1));
    },
    get driftAngle() {
      return Number(carPhysics.driftAngle.toFixed(3));
    },
    get driftChargeLevel() {
      return carPhysics.driftChargeLevel;
    },
    get isDriftBoosting() {
      return carPhysics.isDriftBoosting;
    },
    get isDrifting() {
      return carPhysics.isDrifting;
    },
    get isBoosting() {
      return carPhysics.isBoosting;
    },
    get cameraFov() {
      return Number(chaseCamera.camera.fov.toFixed(2));
    }
  };

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (stageState === 'select') {
      showcaseAngle += dt * 0.55;
      carModel.setShowcaseRotation(showcaseAngle);
      syncEnvironmentToCar();
      chaseCamera.updateShowcase(carPhysics, dt);
      renderer.render(scene, chaseCamera.camera);
      return;
    }

    const input = controls.getInput();

    if (stageState === 'ready' && (input.throttle > 0 || input.boost)) {
      stageState = 'running';
    }

    if (stageState === 'running') {
      elapsedMs += dt * 1000;
    }

    const allowDrive = stageState !== 'finished';
    carPhysics.update(input, dt, allowDrive);
    const carState = carPhysics.getState();

    // Detectar paso por hitos de sector (Gasolinera Meroil / Mirador de l'Arrabassada)
    if (stageState === 'running' && track.sectors) {
      for (const sec of track.sectors) {
        if (!passedSectors.has(sec.id) && carState.distance >= sec.distance) {
          passedSectors.add(sec.id);
          hud.showSectorSplit(sec.label, elapsedMs);
        }
      }
    }

    if (stageState === 'running' && carState.distance >= track.finishDistance) {
      stageState = 'finished';
      hud.showFinish(elapsedMs, carState.topSpeedKmh);
    }

    syncSceneToCar(dt);

    const shouldMark = allowDrive && carState.isDrifting && Math.abs(carState.speed) > 9.5;
    if (shouldMark) {
      carModel.getRearWheelWorldPositions(rearLeftWorld, rearRightWorld);
      const roadUp = carPhysics.projection ? carPhysics.projection.up : defaultUp;
      skidmarks.update(true, rearLeftWorld, rearRightWorld, roadUp);
    } else {
      skidmarks.update(false);
    }

    driftAudio.update(carState, stageState === 'running');
    chaseCamera.update(carPhysics, dt);
    hud.update(carState, elapsedMs, stageState);

    renderer.render(scene, chaseCamera.camera);
  }

  requestAnimationFrame(animate);
}

bootstrap();
