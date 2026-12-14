import * as THREE from 'three';
import { DEFAULT_CAR_ID, getCarSpecById } from './carCatalog.js';

const PARTICLE_COUNT = 42;

function addPart(parent, geometry, material, pos = [0, 0, 0], rot = [0, 0, 0], castShadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildHatchbackBody(bodyPivot, mats) {
  // Ibérico GTI 16V: compacto hatchback ágil 90s (amarillo/azul rally)
  addPart(bodyPivot, new THREE.BoxGeometry(1.70, 0.22, 3.36), mats.trim, [0, 0.31, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(1.66, 0.14, 3.24), mats.secondary, [0, 0.44, 0.02]);
  addPart(bodyPivot, new THREE.BoxGeometry(1.68, 0.38, 3.28), mats.primary, [0, 0.67, 0.02]);

  // Capó corto inclinado con franja azul/blanca rally
  addPart(bodyPivot, new THREE.BoxGeometry(1.48, 0.14, 1.06), mats.primary, [0, 0.85, -1.04], [0.1, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.42, 0.03, 1.04), mats.secondary, [0, 0.93, -1.04], [0.1, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.14, 0.035, 1.04), mats.accent, [0, 0.935, -1.04], [0.1, 0, 0], false);

  // Habitáculo hatchback alto hasta el portón trasero
  const cabinGeom = new THREE.CylinderGeometry(0.76, 0.98, 0.56, 4);
  cabinGeom.rotateY(Math.PI / 4);
  cabinGeom.scale(1.06, 1.0, 1.56);
  addPart(bodyPivot, cabinGeom, mats.glass, [0, 1.12, 0.28]);

  // Techo amarillo con franja azul + alerón corto de portón
  addPart(bodyPivot, new THREE.BoxGeometry(1.16, 0.08, 1.56), mats.primary, [0, 1.40, 0.30]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.42, 0.025, 1.54), mats.secondary, [0, 1.445, 0.30], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(1.34, 0.08, 0.30), mats.secondary, [0, 1.38, 1.24], [-0.14, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.08, 0.14, 0.24), mats.trim, [-0.52, 1.30, 1.18]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.08, 0.14, 0.24), mats.trim, [0.52, 1.30, 1.18]);

  // Pasos de rueda en moldura oscura GTI
  const archPositions = [
    [-0.86, 0.45, -1.14],
    [0.86, 0.45, -1.14],
    [-0.86, 0.45, 1.14],
    [0.86, 0.45, 1.14]
  ];
  archPositions.forEach((p) => {
    addPart(bodyPivot, new THREE.BoxGeometry(0.12, 0.26, 0.78), mats.trim, p);
  });

  // Paragolpes frontal, parrilla y faros rectangulares
  addPart(bodyPivot, new THREE.BoxGeometry(1.74, 0.14, 0.22), mats.trim, [0, 0.27, -1.66]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.84, 0.18, 0.08), mats.trim, [0, 0.62, -1.64], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.32, 0.14, 0.08), mats.headlight, [-0.56, 0.65, -1.64], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.32, 0.14, 0.08), mats.headlight, [0.56, 0.65, -1.64], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.22, 0.10, 0.06), mats.fogLight, [-0.54, 0.43, -1.65], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.22, 0.10, 0.06), mats.fogLight, [0.54, 0.43, -1.65], [0, 0, 0], false);

  // Pilotos traseros y escape deportivo doble
  addPart(bodyPivot, new THREE.BoxGeometry(0.38, 0.16, 0.08), mats.brakeLight, [-0.54, 0.70, 1.66], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.38, 0.16, 0.08), mats.brakeLight, [0.54, 0.70, 1.66], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(1.48, 0.15, 0.14), mats.trim, [0, 0.30, 1.68]);

  const pipeGeom = new THREE.CylinderGeometry(0.06, 0.06, 0.18, 6);
  pipeGeom.rotateX(Math.PI / 2);
  addPart(bodyPivot, pipeGeom, mats.pipe, [-0.36, 0.29, 1.74], [0, 0, 0], false);
  addPart(bodyPivot, pipeGeom, mats.pipe, [0.36, 0.29, 1.74], [0, 0, 0], false);

  return {
    wheels: {
      fl: [-0.84, 0.33, -1.14, 0.33, 0.27],
      fr: [0.84, 0.33, -1.14, 0.33, 0.27],
      rl: [-0.85, 0.34, 1.14, 0.34, 0.29],
      rr: [0.85, 0.34, 1.14, 0.34, 0.29]
    },
    exhausts: [
      [-0.36, 0.29, 1.76],
      [0.36, 0.29, 1.76]
    ],
    smokeZ: 1.16,
    smokeHalfTrack: 0.82
  };
}

function buildCoupeBody(bodyPivot, mats) {
  // Bavaria Coupé 36: 3 volúmenes, morro largo, techo negro, maletero definido (rojo/negro)
  addPart(bodyPivot, new THREE.BoxGeometry(1.76, 0.22, 3.92), mats.trim, [0, 0.32, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(1.74, 0.36, 3.84), mats.primary, [0, 0.58, 0.02]);

  // Morro largo con nervio y branquias negras
  addPart(bodyPivot, new THREE.BoxGeometry(1.62, 0.16, 1.56), mats.primary, [0, 0.78, -1.12], [0.055, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.46, 0.035, 0.44), mats.secondary, [0, 0.86, -1.04], [0.055, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(1.78, 0.08, 2.10), mats.secondary, [0, 0.24, 0]); // faldones laterales negros

  // Habitáculo retrasado de coupé con techo en contraste negro
  const cabinGeom = new THREE.CylinderGeometry(0.72, 0.96, 0.50, 4);
  cabinGeom.rotateY(Math.PI / 4);
  cabinGeom.scale(1.04, 1.0, 1.38);
  addPart(bodyPivot, cabinGeom, mats.glass, [0, 1.01, 0.20]);

  addPart(bodyPivot, new THREE.BoxGeometry(1.08, 0.08, 1.24), mats.secondary, [0, 1.27, 0.24]);
  addPart(bodyPivot, new THREE.BoxGeometry(1.12, 0.025, 1.26), mats.primary, [0, 1.315, 0.24], [0, 0, 0], false);

  // Tercer volumen: maletero plano definido + alerón motorsport negro
  addPart(bodyPivot, new THREE.BoxGeometry(1.64, 0.16, 0.88), mats.primary, [0, 0.78, 1.48]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.08, 0.22, 0.20), mats.secondary, [-0.56, 0.94, 1.72]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.08, 0.22, 0.20), mats.secondary, [0.56, 0.94, 1.72]);
  addPart(bodyPivot, new THREE.BoxGeometry(1.66, 0.08, 0.30), mats.secondary, [0, 1.06, 1.76], [-0.1, 0, 0]);

  // Doble parrilla característica + faros dobles rectangulares
  addPart(bodyPivot, new THREE.BoxGeometry(1.80, 0.10, 0.26), mats.trim, [0, 0.25, -1.94]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.30, 0.18, 0.08), mats.secondary, [-0.18, 0.56, -1.91], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.30, 0.18, 0.08), mats.secondary, [0.18, 0.56, -1.91], [0, 0, 0], false);

  [-0.72, -0.48, 0.48, 0.72].forEach((xPos) => {
    addPart(bodyPivot, new THREE.BoxGeometry(0.18, 0.12, 0.08), mats.headlight, [xPos, 0.58, -1.91], [0, 0, 0], false);
  });

  // Pilotos traseros anchos y doble escape
  addPart(bodyPivot, new THREE.BoxGeometry(0.48, 0.14, 0.08), mats.brakeLight, [-0.55, 0.67, 1.94], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.48, 0.14, 0.08), mats.brakeLight, [0.55, 0.67, 1.94], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(1.56, 0.16, 0.14), mats.trim, [0, 0.30, 1.94]);

  const pipeGeom = new THREE.CylinderGeometry(0.06, 0.06, 0.20, 6);
  pipeGeom.rotateX(Math.PI / 2);
  addPart(bodyPivot, pipeGeom, mats.pipe, [-0.46, 0.28, 2.02], [0, 0, 0], false);
  addPart(bodyPivot, pipeGeom, mats.pipe, [-0.30, 0.28, 2.02], [0, 0, 0], false);

  return {
    wheels: {
      fl: [-0.88, 0.34, -1.34, 0.34, 0.27],
      fr: [0.88, 0.34, -1.34, 0.34, 0.27],
      rl: [-0.89, 0.35, 1.24, 0.35, 0.31],
      rr: [0.89, 0.35, 1.24, 0.35, 0.31]
    },
    exhausts: [
      [-0.46, 0.28, 2.04],
      [-0.30, 0.28, 2.04]
    ],
    smokeZ: 1.26,
    smokeHalfTrack: 0.86
  };
}

function buildIntegraleBody(bodyPivot, mats) {
  // Torino HF Integrale: compacto ancho de rally AWD con aletas ensanchadas, toma de aire, alerón elevado y 4 faros auxiliares
  addPart(bodyPivot, new THREE.BoxGeometry(1.86, 0.24, 3.60), mats.trim, [0, 0.32, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(1.80, 0.42, 3.50), mats.primary, [0, 0.65, 0.02]);

  // Franjas laterales e insignia de rally (azul y rojo sobre blanco)
  addPart(bodyPivot, new THREE.BoxGeometry(1.83, 0.08, 3.38), mats.secondary, [0, 0.56, 0.02], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(1.84, 0.045, 3.38), mats.accent, [0, 0.62, 0.02], [0, 0, 0], false);

  // Aletas ensanchadas ("box flares") muy reconocibles en las 4 ruedas
  const flareCoords = [
    [-0.95, 0.53, -1.16],
    [0.95, 0.53, -1.16],
    [-0.96, 0.55, 1.16],
    [0.96, 0.55, 1.16]
  ];
  flareCoords.forEach((pos) => {
    addPart(bodyPivot, new THREE.BoxGeometry(0.24, 0.38, 0.94), mats.primary, pos);
    addPart(bodyPivot, new THREE.BoxGeometry(0.25, 0.10, 0.92), mats.secondary, [pos[0], 0.38, pos[2]], [0, 0, 0], false);
  });

  // Capó abombado con toma de aire prominente
  addPart(bodyPivot, new THREE.BoxGeometry(1.58, 0.16, 1.20), mats.primary, [0, 0.86, -1.06], [0.07, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.58, 0.13, 0.56), mats.trim, [0, 0.95, -0.96], [0.06, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.44, 0.07, 0.10), mats.accent, [0, 0.96, -1.24], [0, 0, 0], false);

  // Habitáculo cuadrado rally + techo con franjas
  const cabinGeom = new THREE.CylinderGeometry(0.78, 1.0, 0.54, 4);
  cabinGeom.rotateY(Math.PI / 4);
  cabinGeom.scale(1.10, 1.0, 1.52);
  addPart(bodyPivot, cabinGeom, mats.glass, [0, 1.12, 0.24]);

  addPart(bodyPivot, new THREE.BoxGeometry(1.18, 0.08, 1.48), mats.primary, [0, 1.39, 0.26]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.32, 0.025, 1.46), mats.secondary, [0, 1.435, 0.26], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.12, 0.03, 1.46), mats.accent, [0, 1.44, 0.26], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.36, 0.10, 0.34), mats.trim, [0, 1.46, -0.05]);

  // Alerón trasero elevado estilo Grupo A
  addPart(bodyPivot, new THREE.BoxGeometry(0.09, 0.34, 0.26), mats.secondary, [-0.62, 1.46, 1.46], [-0.15, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.09, 0.34, 0.26), mats.secondary, [0.62, 1.46, 1.46], [-0.15, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(1.68, 0.09, 0.38), mats.accent, [0, 1.62, 1.54], [-0.34, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.07, 0.24, 0.44), mats.secondary, [-0.86, 1.58, 1.54], [-0.25, 0, 0]);
  addPart(bodyPivot, new THREE.BoxGeometry(0.07, 0.24, 0.44), mats.secondary, [0.86, 1.58, 1.54], [-0.25, 0, 0]);

  // Splitter, parrilla, faros principales y 4 faros auxiliares de rally
  addPart(bodyPivot, new THREE.BoxGeometry(1.90, 0.12, 0.28), mats.trim, [0, 0.27, -1.78]);
  addPart(bodyPivot, new THREE.BoxGeometry(1.00, 0.20, 0.08), mats.trim, [0, 0.62, -1.75], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.32, 0.14, 0.08), mats.headlight, [-0.64, 0.65, -1.75], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.32, 0.14, 0.08), mats.headlight, [0.64, 0.65, -1.75], [0, 0, 0], false);

  // Pod de 4 faros auxiliares delanteros
  addPart(bodyPivot, new THREE.BoxGeometry(0.92, 0.12, 0.18), mats.trim, [0, 0.80, -1.72]);
  const auxLensGeom = new THREE.CylinderGeometry(0.095, 0.095, 0.08, 8);
  auxLensGeom.rotateX(Math.PI / 2);
  [-0.33, -0.11, 0.11, 0.33].forEach((xPos) => {
    addPart(bodyPivot, auxLensGeom, mats.headlight, [xPos, 0.84, -1.80], [0, 0, 0], false);
  });

  // Pilotos traseros, faldillas guardabarros rojas y doble escape
  addPart(bodyPivot, new THREE.BoxGeometry(0.42, 0.16, 0.08), mats.brakeLight, [-0.58, 0.72, 1.77], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.42, 0.16, 0.08), mats.brakeLight, [0.58, 0.72, 1.77], [0, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.30, 0.22, 0.04), mats.accent, [-0.88, 0.19, 1.66], [0.15, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(0.30, 0.22, 0.04), mats.accent, [0.88, 0.19, 1.66], [0.15, 0, 0], false);
  addPart(bodyPivot, new THREE.BoxGeometry(1.62, 0.18, 0.16), mats.trim, [0, 0.31, 1.78]);

  const pipeGeom = new THREE.CylinderGeometry(0.068, 0.068, 0.18, 6);
  pipeGeom.rotateX(Math.PI / 2);
  addPart(bodyPivot, pipeGeom, mats.pipe, [-0.40, 0.30, 1.86], [0, 0, 0], false);
  addPart(bodyPivot, pipeGeom, mats.pipe, [0.40, 0.30, 1.86], [0, 0, 0], false);

  return {
    wheels: {
      fl: [-0.95, 0.35, -1.16, 0.35, 0.31],
      fr: [0.95, 0.35, -1.16, 0.35, 0.31],
      rl: [-0.96, 0.36, 1.16, 0.36, 0.33],
      rr: [0.96, 0.36, 1.16, 0.36, 0.33]
    },
    exhausts: [
      [-0.40, 0.30, 1.88],
      [0.40, 0.30, 1.88]
    ],
    smokeZ: 1.22,
    smokeHalfTrack: 0.92
  };
}

export function createCarModel(carSpec = getCarSpecById(DEFAULT_CAR_ID)) {
  const spec = carSpec || getCarSpecById(DEFAULT_CAR_ID);
  const palette = spec.palette;

  const root = new THREE.Group();
  root.name = `PlayerCar_${spec.id}`;

  // Pivote visual para inclinación por derrape (slipAngle), rotación de escaparate, cabeceo y balanceo
  const visualPivot = new THREE.Group();
  root.add(visualPivot);

  const bodyPivot = new THREE.Group();
  visualPivot.add(bodyPivot);

  const mats = {
    primary: new THREE.MeshStandardMaterial({
      color: palette.primary,
      flatShading: true,
      roughness: 0.36,
      metalness: 0.22
    }),
    secondary: new THREE.MeshStandardMaterial({
      color: palette.secondary,
      flatShading: true,
      roughness: 0.42,
      metalness: 0.2
    }),
    accent: new THREE.MeshStandardMaterial({
      color: palette.accent,
      flatShading: true,
      roughness: 0.44
    }),
    trim: new THREE.MeshStandardMaterial({
      color: palette.trim,
      flatShading: true,
      roughness: 0.78,
      metalness: 0.15
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x1b2735,
      flatShading: true,
      roughness: 0.18,
      metalness: 0.65
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffe6a6,
      emissiveIntensity: 0.95,
      flatShading: true
    }),
    fogLight: new THREE.MeshStandardMaterial({
      color: 0xffe26a,
      emissive: 0xffc42e,
      emissiveIntensity: 0.7,
      flatShading: true
    }),
    brakeLight: new THREE.MeshStandardMaterial({
      color: 0xb81d18,
      emissive: 0xff2b1f,
      emissiveIntensity: 0.5,
      flatShading: true
    }),
    pipe: new THREE.MeshStandardMaterial({
      color: 0x9aa4b0,
      metalness: 0.72,
      roughness: 0.28,
      flatShading: true
    })
  };

  let layout;
  if (spec.bodyStyle === 'coupe') {
    layout = buildCoupeBody(bodyPivot, mats);
  } else if (spec.bodyStyle === 'integrale') {
    layout = buildIntegraleBody(bodyPivot, mats);
  } else {
    layout = buildHatchbackBody(bodyPivot, mats);
  }

  // Llamas de nitro / boost alineadas con los escapes de cada coche
  const flameGeom = new THREE.ConeGeometry(0.11, 0.72, 6);
  flameGeom.rotateX(Math.PI / 2);
  flameGeom.translate(0, 0, 0.36);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38e4ff,
    transparent: true,
    opacity: 0.9
  });
  const flameL = new THREE.Mesh(flameGeom, flameMat);
  flameL.position.set(...layout.exhausts[0]);
  flameL.visible = false;
  const flameR = new THREE.Mesh(flameGeom, flameMat);
  flameR.position.set(...layout.exhausts[1]);
  flameR.visible = false;
  bodyPivot.add(flameL, flameR);

  // Ruedas independientes con llantas personalizadas por modelo
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    flatShading: true,
    roughness: 0.9
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: palette.rim,
    flatShading: true,
    roughness: 0.35,
    metalness: spec.bodyStyle === 'hatchback' ? 0.15 : 0.55
  });

  const makeWheel = ([px, py, pz, radius, width]) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(px, py, pz);
    const spinGroup = new THREE.Group();

    const tireGeom = new THREE.CylinderGeometry(radius, radius, width, 10);
    tireGeom.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeom, tireMat);
    tire.castShadow = true;

    const rimGeom = new THREE.CylinderGeometry(radius * 0.59, radius * 0.59, width + 0.03, 6);
    rimGeom.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeom, rimMat);

    const spokeA = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.05, radius * 0.94, 0.06),
      mats.trim
    );
    const spokeB = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.05, 0.06, radius * 0.94),
      mats.trim
    );

    spinGroup.add(tire, rim, spokeA, spokeB);
    steerPivot.add(spinGroup);
    return { steerPivot, spinGroup };
  };

  const fl = makeWheel(layout.wheels.fl);
  const fr = makeWheel(layout.wheels.fr);
  const rl = makeWheel(layout.wheels.rl);
  const rr = makeWheel(layout.wheels.rr);
  visualPivot.add(fl.steerPivot, fr.steerPivot, rl.steerPivot, rr.steerPivot);

  // Sistema de partículas low poly para humo de derrape (espacio mundial)
  const smokeGeom = new THREE.IcosahedronGeometry(0.28, 0);
  const smokeMat = new THREE.MeshLambertMaterial({
    color: 0xeae5dc,
    flatShading: true,
    transparent: true,
    opacity: 0.65
  });
  const particleMesh = new THREE.InstancedMesh(smokeGeom, smokeMat, PARTICLE_COUNT);
  particleMesh.frustumCulled = false;

  const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
    life: 0,
    maxLife: 0.5,
    pos: new THREE.Vector3(0, -100, 0),
    vel: new THREE.Vector3(),
    scale: 0.1
  }));
  let particleCursor = 0;
  let spawnAccum = 0;
  let hasActiveParticles = false;
  const dummy = new THREE.Object3D();

  const clearParticles = () => {
    dummy.position.set(0, -100, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles[i].life = 0;
      particleMesh.setMatrixAt(i, dummy.matrix);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    hasActiveParticles = false;
  };
  clearParticles();

  let wheelSpin = 0;
  let flickerTime = 0;

  const spawnTireSmoke = (localX, localZ) => {
    const p = particles[particleCursor];
    particleCursor = (particleCursor + 1) % PARTICLE_COUNT;

    const worldPos = new THREE.Vector3(localX, 0.18, localZ);
    visualPivot.localToWorld(worldPos);

    p.pos.copy(worldPos);
    p.vel.set(
      (Math.random() - 0.5) * 1.4,
      0.85 + Math.random() * 0.9,
      (Math.random() - 0.5) * 1.4
    );
    p.life = 0.001;
    p.maxLife = 0.42 + Math.random() * 0.24;
    p.scale = 0.45 + Math.random() * 0.25;
    hasActiveParticles = true;
  };

  function setShowcaseRotation(angle) {
    visualPivot.rotation.y = angle;
    bodyPivot.rotation.set(0, 0, 0);
    fl.steerPivot.rotation.y = 0.18;
    fr.steerPivot.rotation.y = 0.18;
    flameL.visible = false;
    flameR.visible = false;
    mats.brakeLight.emissiveIntensity = 0.7;
  }

  function updateVisuals(state, dt) {
    flickerTime += dt;

    // Derrape visual (cola desplazada en yaw)
    visualPivot.rotation.y = state.slipAngle;

    // Cabeceo y balanceo de carrocería
    const targetPitch = -state.accelRatio * 0.048 + (state.isBraking ? 0.058 : 0);
    const targetRoll = -state.steer * Math.min(1, Math.abs(state.speed) / 28) * 0.068;
    bodyPivot.rotation.x += (targetPitch - bodyPivot.rotation.x) * Math.min(1, dt * 10);
    bodyPivot.rotation.z += (targetRoll - bodyPivot.rotation.z) * Math.min(1, dt * 10);

    // Giro y rotación de ruedas
    const steerAngle = state.steer * 0.42;
    fl.steerPivot.rotation.y = steerAngle;
    fr.steerPivot.rotation.y = steerAngle;

    wheelSpin -= (state.speed / 0.35) * dt;
    fl.spinGroup.rotation.x = wheelSpin;
    fr.spinGroup.rotation.x = wheelSpin;
    rl.spinGroup.rotation.x = wheelSpin;
    rr.spinGroup.rotation.x = wheelSpin;

    // Luces de freno
    mats.brakeLight.emissiveIntensity = state.isBraking || state.isDrifting ? 2.6 : 0.5;

    // Llamas de boost
    if (state.isBoosting) {
      flameL.visible = true;
      flameR.visible = true;
      const pulse = 0.85 + Math.sin(flickerTime * 48) * 0.28 + Math.random() * 0.2;
      flameL.scale.set(1, 1, pulse);
      flameR.scale.set(1, 1, pulse * 0.96);
      flameMat.color.setHex(Math.sin(flickerTime * 35) > 0 ? 0x38e4ff : 0xf4b942);
    } else {
      flameL.visible = false;
      flameR.visible = false;
    }

    // Partículas de humo en derrape
    if (state.isDrifting && Math.abs(state.speed) > 10) {
      spawnAccum += dt;
      while (spawnAccum >= 0.032) {
        spawnAccum -= 0.032;
        spawnTireSmoke(-layout.smokeHalfTrack, layout.smokeZ);
        spawnTireSmoke(layout.smokeHalfTrack, layout.smokeZ);
      }
    } else {
      spawnAccum = 0;
    }

    if (hasActiveParticles) {
      let stillActive = 0;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i];
        if (p.life > 0) {
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.life = 0;
            dummy.position.set(0, -100, 0);
            dummy.scale.setScalar(0.001);
          } else {
            stillActive++;
            const t = p.life / p.maxLife;
            p.pos.addScaledVector(p.vel, dt);
            const s = p.scale * (1 + t * 2.1) * (1 - t * 0.45);
            dummy.position.copy(p.pos);
            dummy.rotation.set(t * 2.2, t * 3.1, 0);
            dummy.scale.setScalar(Math.max(0.01, s));
          }
        } else {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.001);
        }
        dummy.updateMatrix();
        particleMesh.setMatrixAt(i, dummy.matrix);
      }
      particleMesh.instanceMatrix.needsUpdate = true;
      hasActiveParticles = stillActive > 0;
    }
  }

  function dispose() {
    const geometries = new Set();
    const materials = new Set();
    root.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => materials.add(m));
        else materials.add(obj.material);
      }
    });
    geometries.add(smokeGeom);
    materials.add(smokeMat);
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }

  return {
    id: spec.id,
    root,
    visualPivot,
    bodyPivot,
    particleMesh,
    wheels: { fl, fr, rl, rr },
    setShowcaseRotation,
    clearParticles,
    updateVisuals,
    dispose
  };
}
