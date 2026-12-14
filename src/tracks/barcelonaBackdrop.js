import * as THREE from 'three';
import { BARCELONA_LANDMARKS, SEA_LEVEL_Y } from './geoBarcelona.js';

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

/**
 * Línea de costa real Barcelona (Barceloneta -> Port Olímpic -> Fòrum -> Sant Adrià).
 * Devuelve la coordenada X donde empieza el mar Mediterráneo para una Z dada.
 */
function coastEdgeX(z) {
  return 6920 - 0.49 * z;
}

function createTibidaboAndCollserola(nightMats) {
  const group = new THREE.Group();
  group.name = 'TibidaboAndCollserola';

  const ridgeMat = new THREE.MeshLambertMaterial({ color: 0x4b743c, flatShading: true });
  const ridgeWarmMat = new THREE.MeshLambertMaterial({ color: 0x5c8442, flatShading: true });
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xf0e9dc, flatShading: true });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd4dce6,
    metalness: 0.45,
    roughness: 0.35,
    flatShading: true
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c542,
    emissive: 0x6b4b09,
    emissiveIntensity: 0.35,
    metalness: 0.6,
    roughness: 0.25,
    flatShading: true
  });
  const templeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf6efe2,
    emissive: 0xffc66e,
    emissiveIntensity: 0.0,
    flatShading: true
  });
  nightMats.push({ mat: templeGlowMat, maxIntensity: 0.85 });

  // 1. Tibidabo (512 m ASL -> y=364)
  const tib = BARCELONA_LANDMARKS.tibidabo;
  const tibHill = new THREE.Mesh(new THREE.ConeGeometry(470, 410, 8), ridgeMat);
  tibHill.position.set(tib.x, tib.y - 208, tib.z);
  tibHill.rotation.y = 0.35;
  group.add(tibHill);

  const tibShoulderE = new THREE.Mesh(new THREE.ConeGeometry(340, 345, 7), ridgeWarmMat);
  tibShoulderE.position.set(tib.x + 210, tib.y - 210, tib.z + 115);
  tibShoulderE.rotation.y = 0.9;
  group.add(tibShoulderE);

  const tibShoulderW = new THREE.Mesh(new THREE.ConeGeometry(360, 355, 7), ridgeMat);
  tibShoulderW.position.set(tib.x - 240, tib.y - 212, tib.z + 80);
  tibShoulderW.rotation.y = 1.2;
  group.add(tibShoulderW);

  // Temple Expiatori del Sagrat Cor
  const sagratGroup = new THREE.Group();
  sagratGroup.position.set(tib.x, tib.y - 4, tib.z);

  const crypt = new THREE.Mesh(new THREE.BoxGeometry(44, 24, 44), templeGlowMat);
  crypt.position.y = 12;
  const upperChurch = new THREE.Mesh(new THREE.BoxGeometry(28, 26, 28), templeGlowMat);
  upperChurch.position.y = 35;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(11, 34, 4), templeGlowMat);
  spire.position.y = 63;
  spire.rotation.y = Math.PI / 4;
  const statue = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.0, 12, 5), goldMat);
  statue.position.y = 84;
  const turretL = new THREE.Mesh(new THREE.ConeGeometry(5, 22, 4), stoneMat);
  turretL.position.set(-18, 33, 0);
  const turretR = turretL.clone();
  turretR.position.set(18, 33, 0);
  sagratGroup.add(crypt, upperChurch, spire, statue, turretL, turretR);
  group.add(sagratGroup);

  // Noria Giradabo animada del Parc d'Atraccions del Tibidabo con terraza de apoyo en ladera
  const ferrisMound = new THREE.Mesh(
    new THREE.CylinderGeometry(44, 96, 86, 8),
    ridgeWarmMat
  );
  ferrisMound.position.set(tib.x + 78, tib.y - 55, tib.z + 36);
  group.add(ferrisMound);

  const ferrisBase = new THREE.Group();
  ferrisBase.position.set(tib.x + 78, tib.y - 14, tib.z + 36);
  ferrisBase.rotation.y = 0.52;

  const terracePad = new THREE.Mesh(new THREE.CylinderGeometry(28, 32, 8, 8), stoneMat);
  terracePad.position.set(0, -1, 0);
  ferrisBase.add(terracePad);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(4, 34, 4), stoneMat);
  legL.position.set(-10, 16, 0);
  legL.rotation.z = -0.26;
  const legR = new THREE.Mesh(new THREE.BoxGeometry(4, 34, 4), stoneMat);
  legR.position.set(10, 16, 0);
  legR.rotation.z = 0.26;
  ferrisBase.add(legL, legR);

  const ferrisWheel = new THREE.Group();
  ferrisWheel.position.set(0, 32, 0);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe6392e,
    emissive: 0xff493b,
    emissiveIntensity: 0.15,
    flatShading: true
  });
  nightMats.push({ mat: rimMat, maxIntensity: 1.25 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(21, 2.1, 6, 16), rimMat);
  ferrisWheel.add(rim);

  const spokeMat = new THREE.MeshLambertMaterial({ color: 0xf7f5ef, flatShading: true });
  const gondolaColors = [0xf59e0b, 0x2dd4f5, 0x3ddc84, 0xff4d6d];
  for (let s = 0; s < 6; s++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.1, 41, 1.1), spokeMat);
    spoke.rotation.z = (s / 6) * Math.PI;
    ferrisWheel.add(spoke);
  }
  for (let g = 0; g < 8; g++) {
    const a = (g / 8) * Math.PI * 2;
    const cabinMat = new THREE.MeshStandardMaterial({
      color: gondolaColors[g % gondolaColors.length],
      emissive: gondolaColors[g % gondolaColors.length],
      emissiveIntensity: 0.1,
      flatShading: true
    });
    nightMats.push({ mat: cabinMat, maxIntensity: 1.0 });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.2, 4.2), cabinMat);
    cabin.position.set(Math.cos(a) * 21, Math.sin(a) * 21, 0);
    ferrisWheel.add(cabin);
  }
  ferrisBase.add(ferrisWheel);
  group.add(ferrisBase);

  // 2. Torre de Collserola (445 m base + 288.4 m torre)
  const tc = BARCELONA_LANDMARKS.torreCollserola;
  const tcHill = new THREE.Mesh(new THREE.ConeGeometry(420, 360, 7), ridgeMat);
  tcHill.position.set(tc.x, tc.y - 185, tc.z);
  tcHill.rotation.y = 0.7;
  group.add(tcHill);

  const tcGroup = new THREE.Group();
  tcGroup.position.set(tc.x, tc.y - 6, tc.z);

  const mainShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 5.5, 195, 6), stoneMat);
  mainShaft.position.y = 97.5;
  const podLower = new THREE.Mesh(new THREE.CylinderGeometry(28, 22, 16, 3), steelMat);
  podLower.position.y = 104;
  podLower.rotation.y = 0.4;
  const podMid = new THREE.Mesh(new THREE.CylinderGeometry(30, 28, 18, 3), templeGlowMat);
  podMid.position.y = 121;
  podMid.rotation.y = 0.4;
  const podTop = new THREE.Mesh(new THREE.CylinderGeometry(18, 28, 14, 3), steelMat);
  podTop.position.y = 136;
  podTop.rotation.y = 0.4;
  const upperMast = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 2.8, 102, 5), stoneMat);
  upperMast.position.y = 242;
  tcGroup.add(mainShaft, podLower, podMid, podTop, upperMast);

  // 3 tirantes de anclaje característicos de Norman Foster
  const cableMat = new THREE.MeshBasicMaterial({ color: 0xc2ccd6 });
  for (let c = 0; c < 3; c++) {
    const ang = (c / 3) * Math.PI * 2 + 0.4;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 165, 4), cableMat);
    cable.position.set(Math.cos(ang) * 42, 68, Math.sin(ang) * 42);
    cable.rotation.order = 'YXZ';
    cable.rotation.y = -ang;
    cable.rotation.z = 0.56;
    tcGroup.add(cable);
  }

  // Baliza roja aérea parpadeante en la punta
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(4.5, 8, 6), beaconMat);
  beacon.position.y = 292;
  tcGroup.add(beacon);
  group.add(tcGroup);

  // 3. Observatori Fabra (415 m ASL)
  const fab = BARCELONA_LANDMARKS.observatoriFabra;
  const fabHill = new THREE.Mesh(new THREE.ConeGeometry(280, 320, 7), ridgeWarmMat);
  fabHill.position.set(fab.x, fab.y - 165, fab.z);
  fabHill.rotation.y = 0.4;
  const fabBase = new THREE.Mesh(new THREE.CylinderGeometry(24, 27, 18, 8), stoneMat);
  fabBase.position.set(fab.x, fab.y + 4, fab.z);
  const fabDome = new THREE.Mesh(new THREE.SphereGeometry(14, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), steelMat);
  fabDome.position.set(fab.x, fab.y + 13, fab.z);
  group.add(fabHill, fabBase, fabDome);

  return { group, ferrisWheel, beaconMat };
}

function createBarcelonaCityAndIcons(nightMats) {
  const group = new THREE.Group();
  group.name = 'BarcelonaSkyline';
  const rand = mulberry32(1892);

  // 1. Planicie urbana costera y laderas suaves hasta la línea de costa real
  const plainGrid = new THREE.PlaneGeometry(8800, 9200, 34, 34);
  plainGrid.rotateX(-Math.PI / 2);
  plainGrid.translate(3600, 0, 1750);

  const pPos = plainGrid.attributes.position;
  const pCols = new Float32Array(pPos.count * 3);
  const cPlainUrban = new THREE.Color(0xb8a68d);
  const cPlainGreen = new THREE.Color(0x6e8c48);
  const cSand = new THREE.Color(0xdcc38f);
  const tmpC = new THREE.Color();

  for (let i = 0; i < pPos.count; i++) {
    const wx = pPos.getX(i);
    const wz = pPos.getZ(i);
    const coastX = coastEdgeX(wz);

    let y = SEA_LEVEL_Y + 6;
    if (wx > coastX + 80) {
      y = SEA_LEVEL_Y - 14;
      tmpC.copy(cSand);
    } else if (wx > coastX - 130) {
      // Franja de playa de la Barceloneta / Bogatell / Mar Bella
      y = SEA_LEVEL_Y + 1.5;
      tmpC.copy(cSand);
    } else {
      // Subida suave desde la costa (y=-144) hacia la falda de Collserola (x < 600)
      const inland = Math.max(0, coastX - wx);
      const foothill = Math.max(0, 950 - wx) * 0.085;
      y = SEA_LEVEL_Y + 4 + Math.min(48, inland * 0.008) + foothill;
      tmpC.copy(wx < 900 ? cPlainGreen : cPlainUrban);
    }
    pPos.setY(i, y);
    pCols[i * 3] = tmpC.r;
    pCols[i * 3 + 1] = tmpC.g;
    pCols[i * 3 + 2] = tmpC.b;
  }
  plainGrid.setAttribute('color', new THREE.BufferAttribute(pCols, 3));
  plainGrid.computeVertexNormals();

  const plainMesh = new THREE.Mesh(
    plainGrid,
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  );
  group.add(plainMesh);

  // Helper para calcular la altura del terreno urbano bajo cualquier bloque (x, z)
  const getUrbanGroundY = (wx, wz) => {
    const coastX = coastEdgeX(wz);
    if (wx > coastX - 120) return SEA_LEVEL_Y + 1.5;
    const inland = Math.max(0, coastX - wx);
    const foothill = Math.max(0, 950 - wx) * 0.085;
    return SEA_LEVEL_Y + 4 + Math.min(48, inland * 0.008) + foothill;
  };

  // 2. Malla de manzanas del Eixample (orientación Cerdà a 45°) + capa de ventanas iluminadas nocturnas
  const excludedCenters = [
    BARCELONA_LANDMARKS.sagradaFamilia,
    BARCELONA_LANDMARKS.torreGlories,
    BARCELONA_LANDMARKS.catedral,
    BARCELONA_LANDMARKS.hotelArts,
    BARCELONA_LANDMARKS.torreMapfre,
    BARCELONA_LANDMARKS.wBarcelona,
    BARCELONA_LANDMARKS.parcForum,
    BARCELONA_LANDMARKS.tresXemeneies,
    BARCELONA_LANDMARKS.montjuicCastle,
    BARCELONA_LANDMARKS.torreCalatrava,
    BARCELONA_LANDMARKS.campNou,
    BARCELONA_LANDMARKS.parcGuell,
    BARCELONA_LANDMARKS.turoRovira,
    BARCELONA_LANDMARKS.vallHebron
  ];

  const blocks = [];
  for (let gx = 420; gx <= 6700; gx += 235) {
    for (let gz = -1350; gz <= 4900; gz += 235) {
      const px = gx + (rand() - 0.5) * 65;
      const pz = gz + (rand() - 0.5) * 65;

      // No invadir el mar ni las playas
      if (px > coastEdgeX(pz) - 170) continue;
      // No invadir la carretera (x < 250, z < 100) ni Montjuïc al suroeste
      if (px < 520 && pz < 150) continue;
      if (px < 2500 && pz > 4800) continue;

      let tooClose = false;
      for (const ex of excludedCenters) {
        if (Math.hypot(px - ex.x, pz - ex.z) < 260) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const isDiagonalCorridor = Math.abs(pz - (1800 - (px - 2800) * 0.25)) < 380;
      const w = 95 + rand() * 55;
      const d = 95 + rand() * 55;
      const h = (isDiagonalCorridor ? 75 : 44) + rand() * (isDiagonalCorridor ? 62 : 44);
      const yBase = getUrbanGroundY(px, pz);
      blocks.push({ x: px, y: yBase, z: pz, w, d, h, shade: rand() });
    }
  }

  if (blocks.length > 0) {
    const blockGeom = new THREE.BoxGeometry(1, 1, 1);
    const blockMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const cityMesh = new THREE.InstancedMesh(blockGeom, blockMat, blocks.length);

    const winMat = new THREE.MeshBasicMaterial({
      color: 0xffbf5e,
      transparent: true,
      opacity: 0.0
    });
    nightMats.push({ mat: winMat, maxOpacity: 0.85, isBasicOpacity: true });
    const winMesh = new THREE.InstancedMesh(blockGeom, winMat, blocks.length);

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    blocks.forEach((b, idx) => {
      dummy.position.set(b.x, b.y + b.h * 0.5, b.z);
      dummy.rotation.set(0, Math.PI / 4 + ((idx % 3) - 1) * 0.03, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      cityMesh.setMatrixAt(idx, dummy.matrix);

      if (b.shade < 0.34) col.setHex(0xdfcdb2);
      else if (b.shade < 0.68) col.setHex(0xc89a78);
      else col.setHex(0xa8b5c0);
      cityMesh.setColorAt(idx, col);

      // Ventanas cálidas nocturnas como banda envolvente ligeramente menor en altura
      dummy.position.set(b.x, b.y + b.h * 0.46, b.z);
      dummy.scale.set(b.w * 1.015, b.h * 0.72, b.d * 1.015);
      dummy.updateMatrix();
      winMesh.setMatrixAt(idx, dummy.matrix);
    });
    cityMesh.instanceMatrix.needsUpdate = true;
    if (cityMesh.instanceColor) cityMesh.instanceColor.needsUpdate = true;
    winMesh.instanceMatrix.needsUpdate = true;
    group.add(cityMesh, winMesh);
  }

  // Materiales arquitectónicos compartidos
  const stoneWarmMat = new THREE.MeshLambertMaterial({ color: 0xe6d2b5, flatShading: true });
  const stoneFloodMat = new THREE.MeshStandardMaterial({
    color: 0xe8d5b9,
    emissive: 0xffae4a,
    emissiveIntensity: 0,
    flatShading: true
  });
  nightMats.push({ mat: stoneFloodMat, maxIntensity: 0.85 });

  const greenHillMat = new THREE.MeshLambertMaterial({ color: 0x5c8a3c, flatShading: true });
  const glassBlueMat = new THREE.MeshStandardMaterial({
    color: 0x3b7fb8,
    metalness: 0.55,
    roughness: 0.25,
    flatShading: true
  });
  const whiteSteelMat = new THREE.MeshLambertMaterial({ color: 0xf4f6f8, flatShading: true });
  const darkNavyMat = new THREE.MeshLambertMaterial({ color: 0x1e2c42, flatShading: true });
  const terracottaMat = new THREE.MeshLambertMaterial({ color: 0xc95e42, flatShading: true });

  // 3. Hospital Vall d'Hebron (pie de Collserola)
  const vh = BARCELONA_LANDMARKS.vallHebron;
  const vhGroup = new THREE.Group();
  vhGroup.position.set(vh.x, vh.y, vh.z);
  const vhMain = new THREE.Mesh(new THREE.BoxGeometry(110, 44, 52), whiteSteelMat);
  vhMain.position.y = 22;
  const vhWing = new THREE.Mesh(new THREE.BoxGeometry(64, 34, 88), stoneWarmMat);
  vhWing.position.set(70, 17, 15);
  vhGroup.add(vhMain, vhWing);
  group.add(vhGroup);

  // 4. Turó de la Rovira (Búnquers) y Park Güell
  const tr = BARCELONA_LANDMARKS.turoRovira;
  const trHill = new THREE.Mesh(new THREE.ConeGeometry(340, 260, 7), greenHillMat);
  trHill.position.set(tr.x, tr.y - 132, tr.z);
  const bunkerDeck = new THREE.Mesh(new THREE.CylinderGeometry(42, 54, 14, 6), stoneWarmMat);
  bunkerDeck.position.set(tr.x, tr.y + 4, tr.z);
  group.add(trHill, bunkerDeck);

  const pg = BARCELONA_LANDMARKS.parcGuell;
  const pgHill = new THREE.Mesh(new THREE.ConeGeometry(280, 185, 7), greenHillMat);
  pgHill.position.set(pg.x, pg.y - 95, pg.z);
  const pgTerrace = new THREE.Mesh(new THREE.BoxGeometry(95, 14, 55), stoneWarmMat);
  pgTerrace.position.set(pg.x, pg.y + 5, pg.z);
  const pgDomeL = new THREE.Mesh(new THREE.ConeGeometry(16, 26, 6), terracottaMat);
  pgDomeL.position.set(pg.x - 24, pg.y + 22, pg.z + 24);
  const pgDomeR = new THREE.Mesh(new THREE.ConeGeometry(14, 24, 6), glassBlueMat);
  pgDomeR.position.set(pg.x + 22, pg.y + 20, pg.z + 24);
  group.add(pgHill, pgTerrace, pgDomeL, pgDomeR);

  // 5. Basílica de la Sagrada Família (2026: Torre de Jesús completa + Mare de Déu con estrella + 4 Evangelistas + 8 Fachadas)
  const sf = BARCELONA_LANDMARKS.sagradaFamilia;
  const sfGroup = new THREE.Group();
  sfGroup.position.set(sf.x, sf.y, sf.z);
  sfGroup.scale.setScalar(sf.scale);

  const sfNave = new THREE.Mesh(new THREE.BoxGeometry(88, 64, 118), stoneFloodMat);
  sfNave.position.y = 32;
  sfGroup.add(sfNave);

  // 4 torres Nacimiento (Este) + 4 Pasión (Oeste)
  [
    [-34, -46, 108], [-34, -22, 114], [-34, 22, 114], [-34, 46, 108],
    [34, -46, 112], [34, -22, 118], [34, 22, 118], [34, 46, 112]
  ].forEach(([dx, dz, h]) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 7.5, h, 6), stoneFloodMat);
    t.position.set(dx, h * 0.5, dz);
    sfGroup.add(t);
  });

  // 4 Evangelistas
  [
    [-16, -16, 135], [16, -16, 135], [-16, 16, 135], [16, 16, 135]
  ].forEach(([dx, dz, h]) => {
    const ev = new THREE.Mesh(new THREE.CylinderGeometry(5, 8.5, h, 6), stoneFloodMat);
    ev.position.set(dx, h * 0.5, dz);
    sfGroup.add(ev);
  });

  // Torre de la Mare de Déu + estrella luminosa
  const maryTower = new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 138, 8), stoneFloodMat);
  maryTower.position.set(0, 69, -28);
  const maryStarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff0b0,
    emissiveIntensity: 0.9,
    flatShading: true
  });
  const maryStar = new THREE.Mesh(new THREE.OctahedronGeometry(7.5, 0), maryStarMat);
  maryStar.position.set(0, 145, -28);
  sfGroup.add(maryTower, maryStar);

  // Torre central de Jesucristo (172.5 m * 1.42 = ~245 m) + Cruz de 4 brazos
  const jesusTower = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 16, 165, 8), stoneFloodMat);
  jesusTower.position.set(0, 82.5, 0);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(5, 22, 5), whiteSteelMat);
  crossV.position.set(0, 174, 0);
  const crossH1 = new THREE.Mesh(new THREE.BoxGeometry(16, 4.5, 4.5), whiteSteelMat);
  crossH1.position.set(0, 176, 0);
  const crossH2 = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.5, 16), whiteSteelMat);
  crossH2.position.set(0, 176, 0);
  sfGroup.add(jesusTower, crossV, crossH1, crossH2);
  group.add(sfGroup);

  // 6. Torre Glòries (Agbar) — silueta ovoide con anillos rojo/azul + LED nocturno
  const tg = BARCELONA_LANDMARKS.torreGlories;
  const tgGroup = new THREE.Group();
  tgGroup.position.set(tg.x, tg.y, tg.z);
  tgGroup.scale.setScalar(tg.scale);

  const tgLowerMat = new THREE.MeshStandardMaterial({
    color: 0xc93b3b,
    emissive: 0xd92b4c,
    emissiveIntensity: 0.05,
    metalness: 0.4,
    roughness: 0.3,
    flatShading: true
  });
  const tgUpperMat = new THREE.MeshStandardMaterial({
    color: 0x2665b8,
    emissive: 0x2dd4f5,
    emissiveIntensity: 0.05,
    metalness: 0.5,
    roughness: 0.25,
    flatShading: true
  });
  nightMats.push({ mat: tgLowerMat, maxIntensity: 1.15, isGlories: true });
  nightMats.push({ mat: tgUpperMat, maxIntensity: 1.25, isGlories: true });

  const tgLower = new THREE.Mesh(new THREE.CylinderGeometry(20, 22, 74, 10), tgLowerMat);
  tgLower.position.y = 37;
  const tgUpper = new THREE.Mesh(new THREE.CylinderGeometry(16, 20, 48, 10), tgUpperMat);
  tgUpper.position.y = 98;
  const tgDome = new THREE.Mesh(new THREE.SphereGeometry(16, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), tgUpperMat);
  tgDome.scale.set(1, 1.55, 1);
  tgDome.position.y = 121;
  tgGroup.add(tgLower, tgUpper, tgDome);
  group.add(tgGroup);

  // 7. Catedral de Barcelona (Barri Gòtic)
  const cat = BARCELONA_LANDMARKS.catedral;
  const catGroup = new THREE.Group();
  catGroup.position.set(cat.x, cat.y, cat.z);
  catGroup.scale.setScalar(cat.scale);
  const catBody = new THREE.Mesh(new THREE.BoxGeometry(58, 36, 92), stoneFloodMat);
  catBody.position.y = 18;
  const catTowerL = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, 68, 8), stoneFloodMat);
  catTowerL.position.set(-20, 34, 34);
  const catTowerR = catTowerL.clone();
  catTowerR.position.set(20, 34, 34);
  const catSpire = new THREE.Mesh(new THREE.ConeGeometry(8, 52, 8), stoneFloodMat);
  catSpire.position.set(0, 62, 16);
  catGroup.add(catBody, catTowerL, catTowerR, catSpire);
  group.add(catGroup);

  // 8. Torres Gemelas del Port Olímpic (Hotel Arts + Torre Mapfre) + Peix d'Or
  const arts = BARCELONA_LANDMARKS.hotelArts;
  const artsGroup = new THREE.Group();
  artsGroup.position.set(arts.x, arts.y, arts.z);
  artsGroup.scale.setScalar(arts.scale);
  const artsCore = new THREE.Mesh(new THREE.BoxGeometry(28, 154, 28), glassBlueMat);
  artsCore.position.y = 77;
  // Exoesqueleto blanco característico del Hotel Arts
  const artsCage = new THREE.Mesh(new THREE.BoxGeometry(31, 155, 31), new THREE.MeshBasicMaterial({
    color: 0xf4f6f8,
    wireframe: true
  }));
  artsCage.position.y = 77.5;
  // Peix d'Or de Frank Gehry
  const peixMat = new THREE.MeshStandardMaterial({
    color: 0xf2ba3d,
    metalness: 0.78,
    roughness: 0.25,
    flatShading: true
  });
  const peix = new THREE.Mesh(new THREE.OctahedronGeometry(16, 0), peixMat);
  peix.scale.set(2.4, 0.9, 1.1);
  peix.position.set(-35, 16, 26);
  artsGroup.add(artsCore, artsCage, peix);
  group.add(artsGroup);

  const mapfre = BARCELONA_LANDMARKS.torreMapfre;
  const mapfreGroup = new THREE.Group();
  mapfreGroup.position.set(mapfre.x, mapfre.y, mapfre.z);
  mapfreGroup.scale.setScalar(mapfre.scale);
  const mapfreBody = new THREE.Mesh(new THREE.BoxGeometry(29, 154, 29), darkNavyMat);
  mapfreBody.position.y = 77;
  const mapfreCrown = new THREE.Mesh(new THREE.BoxGeometry(31, 10, 31), whiteSteelMat);
  mapfreCrown.position.y = 149;
  mapfreGroup.add(mapfreBody, mapfreCrown);
  group.add(mapfreGroup);

  // 9. W Barcelona (Hotel Vela) en el espigón de la Barceloneta
  const wPos = BARCELONA_LANDMARKS.wBarcelona;
  const wGroup = new THREE.Group();
  wGroup.position.set(wPos.x, wPos.y, wPos.z);
  wGroup.scale.setScalar(wPos.scale);
  wGroup.rotation.y = 0.45;
  const wPodium = new THREE.Mesh(new THREE.BoxGeometry(95, 12, 48), stoneWarmMat);
  wPodium.position.y = 6;
  // Silueta en vela curva low poly (prismas escalonados formando el arco de Ricardo Bofill)
  const wBase = new THREE.Mesh(new THREE.BoxGeometry(16, 52, 62), glassBlueMat);
  wBase.position.set(0, 34, 0);
  const wUpper = new THREE.Mesh(new THREE.CylinderGeometry(8, 22, 66, 4), glassBlueMat);
  wUpper.rotation.y = Math.PI / 4;
  wUpper.scale.set(0.5, 1, 2.2);
  wUpper.position.set(0, 74, -6);
  const wFin = new THREE.Mesh(new THREE.BoxGeometry(17, 94, 4), whiteSteelMat);
  wFin.position.set(0, 56, -24);
  wGroup.add(wPodium, wBase, wUpper, wFin);
  group.add(wGroup);

  // 10. Montjuïc + Castell + Torre Calatrava + Grúas del Puerto
  const mjc = BARCELONA_LANDMARKS.montjuicCastle;
  const mjcHill = new THREE.Mesh(new THREE.ConeGeometry(780, 195, 8), greenHillMat);
  mjcHill.position.set(mjc.x, SEA_LEVEL_Y + 95, mjc.z);
  mjcHill.rotation.y = 0.3;
  const castle = new THREE.Mesh(new THREE.BoxGeometry(130, 26, 110), stoneWarmMat);
  castle.position.set(mjc.x, mjc.y + 8, mjc.z);
  group.add(mjcHill, castle);

  const cal = BARCELONA_LANDMARKS.torreCalatrava;
  const calGroup = new THREE.Group();
  calGroup.position.set(cal.x, cal.y, cal.z);
  calGroup.scale.setScalar(cal.scale);
  const calNeedle = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 8, 136, 6), whiteSteelMat);
  calNeedle.position.set(0, 64, 0);
  calNeedle.rotation.z = -0.24;
  const calRing = new THREE.Mesh(new THREE.TorusGeometry(24, 3.2, 5, 14), whiteSteelMat);
  calRing.position.set(10, 68, 0);
  calRing.rotation.y = Math.PI / 2;
  calGroup.add(calNeedle, calRing);
  group.add(calGroup);

  // 11. Spotify Camp Nou (Les Corts)
  const cn = BARCELONA_LANDMARKS.campNou;
  const cnGroup = new THREE.Group();
  cnGroup.position.set(cn.x, SEA_LEVEL_Y + 42, cn.z);
  cnGroup.scale.setScalar(cn.scale);
  const cnBowl = new THREE.Mesh(new THREE.CylinderGeometry(118, 102, 46, 16, 1, true), stoneWarmMat);
  cnBowl.scale.set(1.22, 1, 0.96);
  cnBowl.position.y = 23;
  const cnRimMat = new THREE.MeshStandardMaterial({
    color: 0x0f4c9c,
    emissive: 0xa50044,
    emissiveIntensity: 0.25,
    flatShading: true
  });
  nightMats.push({ mat: cnRimMat, maxIntensity: 1.0 });
  const cnRim = new THREE.Mesh(new THREE.TorusGeometry(114, 7, 5, 16), cnRimMat);
  cnRim.rotation.x = Math.PI / 2;
  cnRim.scale.set(1.22, 0.96, 1);
  cnRim.position.y = 46;
  cnGroup.add(cnBowl, cnRim);
  group.add(cnGroup);

  // 12. Parc del Fòrum (Pèrgola fotovoltaica + Edifici Fòrum)
  const pf = BARCELONA_LANDMARKS.parcForum;
  const pfGroup = new THREE.Group();
  pfGroup.position.set(pf.x, pf.y, pf.z);
  pfGroup.scale.setScalar(pf.scale);
  const pfEsplanade = new THREE.Mesh(new THREE.BoxGeometry(210, 8, 170), stoneWarmMat);
  pfEsplanade.position.y = 4;
  const pfSolar = new THREE.Mesh(new THREE.BoxGeometry(110, 7, 68), glassBlueMat);
  pfSolar.position.set(22, 50, -14);
  pfSolar.rotation.set(0.28, 0.2, -0.16);
  const pfLeg1 = new THREE.Mesh(new THREE.BoxGeometry(8, 52, 8), whiteSteelMat);
  pfLeg1.position.set(-15, 26, -32);
  const pfLeg2 = pfLeg1.clone();
  pfLeg2.position.set(55, 26, 12);
  const pfTriangle = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 28, 3), darkNavyMat);
  pfTriangle.position.set(-55, 26, 35);
  pfGroup.add(pfEsplanade, pfSolar, pfLeg1, pfLeg2, pfTriangle);
  group.add(pfGroup);

  // 13. Les Tres Xemeneies (Sant Adrià del Besòs)
  const tx = BARCELONA_LANDMARKS.tresXemeneies;
  const txGroup = new THREE.Group();
  txGroup.position.set(tx.x, tx.y, tx.z);
  txGroup.scale.setScalar(tx.scale);
  const txBase = new THREE.Mesh(new THREE.BoxGeometry(140, 26, 52), stoneWarmMat);
  txBase.position.y = 13;
  txGroup.add(txBase);
  [-42, 0, 42].forEach((dx) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 9.5, 185, 8), whiteSteelMat);
    stack.position.set(dx, 92.5, 0);
    const redBand = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.4, 14, 8), terracottaMat);
    redBand.position.set(dx, 170, 0);
    txGroup.add(stack, redBand);
  });
  group.add(txGroup);

  return group;
}

function createMediterraneanSea(theme, nightMats) {
  const seaGroup = new THREE.Group();
  seaGroup.name = 'MediterraneanSea';

  const seaGeom = new THREE.PlaneGeometry(24000, 28000, 20, 20);
  seaGeom.rotateX(-Math.PI / 2);
  const seaPos = seaGeom.attributes.position;
  const seaColors = new Float32Array(seaPos.count * 3);
  const colDeep = new THREE.Color(theme.sea || 0x2489c8);
  const colGlint = new THREE.Color(theme.seaGlint || 0x52b6e8);
  const tmp = new THREE.Color();

  for (let i = 0; i < seaPos.count; i++) {
    const x = seaPos.getX(i);
    const t = THREE.MathUtils.clamp((x + 12000) / 24000, 0, 1);
    tmp.copy(colGlint).lerp(colDeep, Math.pow(t, 0.7));
    seaColors[i * 3] = tmp.r;
    seaColors[i * 3 + 1] = tmp.g;
    seaColors[i * 3 + 2] = tmp.b;
  }
  seaGeom.setAttribute('color', new THREE.BufferAttribute(seaColors, 3));

  const seaMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.28,
    metalness: 0.25
  });
  const seaMesh = new THREE.Mesh(seaGeom, seaMat);
  // Orientar el borde interior del mar (-26.1°) siguiendo exactamente la costa Barceloneta -> Fòrum -> Sant Adrià
  seaMesh.rotation.y = -0.4556;
  seaMesh.position.set(16620, SEA_LEVEL_Y, 6610);
  seaGroup.add(seaMesh);

  // Veleros low poly y un crucero frente al Port de Barcelona / Port Olímpic
  const hullMat = new THREE.MeshLambertMaterial({ color: 0xf6f4ee, flatShading: true });
  const sailMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const boatCoords = [
    [5400, 3900],
    [6100, 3100],
    [5200, 4800],
    [7600, 1400]
  ];
  boatCoords.forEach(([bx, bz], i) => {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(18, 6, 42), hullMat);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(16, 48, 3), sailMat);
    sail.position.y = 28;
    boat.add(hull, sail);
    boat.position.set(bx, SEA_LEVEL_Y + 3, bz);
    boat.rotation.y = 0.4 + i * 0.6;
    seaGroup.add(boat);
  });

  // Crucero iluminado frente a la Bocana / W Barcelona
  const cruise = new THREE.Group();
  const cHull = new THREE.Mesh(new THREE.BoxGeometry(36, 20, 180), hullMat);
  cHull.position.y = 10;
  const cDeckMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5ef,
    emissive: 0xffd584,
    emissiveIntensity: 0.05,
    flatShading: true
  });
  nightMats.push({ mat: cDeckMat, maxIntensity: 0.9 });
  const cDeck = new THREE.Mesh(new THREE.BoxGeometry(32, 22, 145), cDeckMat);
  cDeck.position.y = 30;
  cruise.add(cHull, cDeck);
  cruise.position.set(5350, SEA_LEVEL_Y + 2, 5950);
  cruise.rotation.y = 0.75;
  seaGroup.add(cruise);

  return { seaGroup, seaMat };
}

function createVallesAndMontserrat(samples) {
  const group = new THREE.Group();
  group.name = 'VallesAndMontserrat';

  const vallesMat = new THREE.MeshLambertMaterial({ color: 0x5c7d48, flatShading: true });
  const distantMat = new THREE.MeshLambertMaterial({ color: 0x677c88, flatShading: true });
  const montserratMat = new THREE.MeshLambertMaterial({ color: 0x8f827c, flatShading: true });

  // Suelo amplio del Vallès (al NO de Collserola, bajo Sant Cugat)
  const vallesFloor = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000, 10, 10), vallesMat);
  vallesFloor.rotation.x = -Math.PI / 2;
  vallesFloor.position.set(-5400, -45, -6200);
  group.add(vallesFloor);

  // Macizo de Montserrat en su acimut real (306° NW) con sus agujas serradas características
  const ms = BARCELONA_LANDMARKS.montserrat;
  const msGroup = new THREE.Group();
  msGroup.position.set(ms.x, -45, ms.z);
  msGroup.rotation.y = 0.65;

  const baseRidge = new THREE.Mesh(new THREE.ConeGeometry(2800, 880, 7), montserratMat);
  baseRidge.scale.set(2.1, 1, 0.8);
  baseRidge.position.y = 420;
  msGroup.add(baseRidge);

  const needles = [
    [-1400, 720, 420, 980],
    [-750, 960, 360, 1180],
    [-120, 1100, 380, 1280], // Sant Jeroni
    [480, 980, 340, 1150],
    [1080, 860, 380, 1020],
    [1680, 720, 350, 900]
  ];
  needles.forEach(([nx, h, rad, peakY], idx) => {
    const needle = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 5), montserratMat);
    needle.position.set(nx, peakY - h * 0.2, (idx % 2 === 0 ? 1 : -1) * 140);
    needle.rotation.y = idx * 0.7;
    msGroup.add(needle);
  });
  group.add(msGroup);

  // Cordilleras suaves de Sant Llorenç del Munt / Serra de Marina al N/NE
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i].point;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;

  for (let m = 0; m < 10; m++) {
    const angle = Math.PI * 0.92 + (m / 9) * Math.PI * 0.72; // Arco Oeste -> Norte -> Noreste
    const dist = 5400 + (m % 3) * 1400;
    const h = 420 + (m % 4) * 130;
    const rad = 950 + (m % 3) * 320;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), distantMat);
    peak.position.set(midX + Math.cos(angle) * dist, h * 0.25 - 60, midZ + Math.sin(angle) * dist);
    peak.rotation.y = m * 0.55;
    group.add(peak);
  }

  return group;
}

export function buildBarcelonaBackdrop(samples, theme) {
  const backdrop = new THREE.Group();
  backdrop.name = 'BarcelonaHorizonBackdrop';

  const nightMats = [];
  const { seaGroup, seaMat } = createMediterraneanSea(theme, nightMats);
  backdrop.add(seaGroup);

  backdrop.add(createBarcelonaCityAndIcons(nightMats));
  const { group: tibGroup, ferrisWheel, beaconMat } = createTibidaboAndCollserola(nightMats);
  backdrop.add(tibGroup);
  backdrop.add(createVallesAndMontserrat(samples));

  const update = (timeSec, atmosState) => {
    // Rotación suave de la noria Giradabo del Tibidabo
    ferrisWheel.rotation.z = timeSec * 0.14;

    // Baliza aérea roja de la Torre de Collserola
    const pulse = Math.sin(timeSec * 3.8) > 0.25 ? 0xff2222 : 0x451212;
    beaconMat.color.setHex(pulse);

    const glow = atmosState ? atmosState.cityGlow : 0;
    const rain = atmosState ? atmosState.isRain : false;

    seaMat.roughness = rain ? 0.52 : 0.25;
    seaMat.color.setHex(atmosState && atmosState.isNight ? 0x162f4f : 0xffffff);

    for (let i = 0; i < nightMats.length; i++) {
      const entry = nightMats[i];
      if (entry.isBasicOpacity) {
        entry.mat.opacity = glow * entry.maxOpacity;
        continue;
      }
      if (entry.isGlories) {
        if (glow > 0.1) {
          const wave = 0.5 + 0.5 * Math.sin(timeSec * 1.4);
          entry.mat.emissive.setHSL(0.95 - wave * 0.38, 0.85, 0.55);
          entry.mat.emissiveIntensity = glow * entry.maxIntensity;
        } else {
          entry.mat.emissiveIntensity = 0.05;
        }
        continue;
      }
      entry.mat.emissiveIntensity = glow * entry.maxIntensity;
    }
  };

  return { group: backdrop, update };
}
