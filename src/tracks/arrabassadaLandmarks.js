import * as THREE from 'three';

function createPlaqueTexture(lines, bgColor, textColor, accentColor = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (accentColor) {
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, canvas.width, 20);
    ctx.fillRect(0, canvas.height - 20, canvas.width, 20);
  }

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (lines.length === 1) {
    ctx.font = '900 66px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 + 2);
  } else {
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 - 24);
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[1], canvas.width / 2, canvas.height / 2 + 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSectorStripTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const cols = 12;
  const w = canvas.width / cols;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#f59e0b' : '#f4f0e6';
    ctx.fillRect(c * w, 0, w + 1, canvas.height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKilometerPostTexture(kmNumber, roadCode) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Hito kilométrico clásico amarillo/rojo de carretera autonómica catalana/española
  ctx.fillStyle = '#f5c528';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#d6362c';
  ctx.fillRect(0, 0, canvas.width, 64);

  ctx.fillStyle = '#f7f5f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(roadCode, canvas.width / 2, 33);

  ctx.fillStyle = '#181c22';
  ctx.font = '900 94px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(kmNumber), canvas.width / 2, 146);

  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('KM', canvas.width / 2, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurveWarningTexture(turnLeft) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(0, 0, 192, 192);

  // Triángulo de peligro rojo
  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 18;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 22);
  ctx.lineTo(172, 166);
  ctx.lineTo(20, 166);
  ctx.closePath();
  ctx.stroke();

  // Flecha estilizada de curva
  ctx.strokeStyle = '#181c22';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (turnLeft) {
    ctx.moveTo(112, 148);
    ctx.lineTo(112, 114);
    ctx.quadraticCurveTo(112, 88, 76, 84);
  } else {
    ctx.moveTo(80, 148);
    ctx.lineTo(80, 114);
    ctx.quadraticCurveTo(80, 88, 116, 84);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function alignGroupToSample(group, sample) {
  const basis = new THREE.Matrix4().makeBasis(
    sample.right,
    sample.up,
    sample.tangent.clone().negate()
  );
  group.position.copy(sample.point);
  group.quaternion.setFromRotationMatrix(basis);
}

/**
 * Construye una gasolinera estilizada inspirada en Meroil L'Arrabassada (Ctra. de l'Arrabassada, 190).
 */
export function buildGasStation(sample, roadWidth, shoulderWidth, config) {
  const group = new THREE.Group();
  group.name = 'GasStation_Meroil';

  const side = config.side ?? 1;
  const edgeX = side * (roadWidth * 0.5 + shoulderWidth);

  const concreteMat = new THREE.MeshLambertMaterial({
    color: 0x626973,
    flatShading: true
  });
  const apronMat = new THREE.MeshLambertMaterial({
    color: 0x9aa2ab,
    flatShading: true
  });
  const blueMat = new THREE.MeshLambertMaterial({
    color: 0x0f5cb3,
    flatShading: true
  });
  const orangeMat = new THREE.MeshLambertMaterial({
    color: 0xf59e0b,
    flatShading: true
  });
  const ivoryMat = new THREE.MeshLambertMaterial({
    color: 0xf6f2e8,
    flatShading: true
  });
  const darkMetalMat = new THREE.MeshLambertMaterial({
    color: 0x222831,
    flatShading: true
  });
  const redMat = new THREE.MeshLambertMaterial({
    color: 0xd93829,
    flatShading: true
  });
  const warmGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffdf9e
  });

  // Explanada pavimentada conectada al arcén sin escalones ni z-fighting
  const padWidth = 22;
  const padLength = 38;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(padWidth, 0.35, padLength), concreteMat);
  pad.position.set(edgeX + side * (padWidth * 0.5 - 0.15), -0.155, 0);
  pad.receiveShadow = true;
  group.add(pad);

  // Bordillo trasero perimetral
  const backCurb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, padLength), apronMat);
  backCurb.position.set(edgeX + side * (padWidth - 0.35), 0.12, 0);
  group.add(backCurb);

  // Líneas amarillas de entrada/salida hacia la marquesina
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  [-12, 12].forEach((zOff) => {
    const laneStripe = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.03, 0.24), lineMat);
    laneStripe.position.set(edgeX + side * 4.5, 0.03, zOff);
    group.add(laneStripe);
  });

  // Franja de Sector 1 sobre la calzada principal
  const sectorStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth, 1.7),
    new THREE.MeshLambertMaterial({
      map: createSectorStripTexture(),
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  );
  sectorStrip.rotation.x = -Math.PI / 2;
  sectorStrip.position.set(0, 0.052, 0);
  group.add(sectorStrip);

  // Marquesina principal Meroil (azul cobalto + franja naranja + pilares)
  const canopyX = edgeX + side * 9.2;
  const canopyW = 9.4;
  const canopyL = 17.5;
  const canopyY = 4.65;

  const canopyCore = new THREE.Mesh(new THREE.BoxGeometry(canopyW, 0.56, canopyL), blueMat);
  canopyCore.position.set(canopyX, canopyY + 0.14, 0);
  canopyCore.castShadow = true;

  const canopyOrangeBand = new THREE.Mesh(
    new THREE.BoxGeometry(canopyW + 0.14, 0.28, canopyL + 0.14),
    orangeMat
  );
  canopyOrangeBand.position.set(canopyX, canopyY - 0.26, 0);

  const canopyRoofCap = new THREE.Mesh(
    new THREE.BoxGeometry(canopyW + 0.1, 0.12, canopyL + 0.1),
    ivoryMat
  );
  canopyRoofCap.position.set(canopyX, canopyY + 0.46, 0);
  group.add(canopyCore, canopyOrangeBand, canopyRoofCap);

  // Rótulos luminosos en la marquesina mirando a la carretera y al tráfico entrante
  const signRoadMat = new THREE.MeshBasicMaterial({
    map: createPlaqueTexture(['MEROIL', "L'ARRABASSADA 190"], '#0f5cb3', '#f7f5f0', '#f59e0b')
  });
  const signRoad = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 0.9), signRoadMat);
  signRoad.position.set(canopyX - side * (canopyW * 0.5 + 0.09), canopyY + 0.05, 0);
  signRoad.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;

  const signEntry = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.85), signRoadMat);
  signEntry.position.set(canopyX, canopyY + 0.05, canopyL * 0.5 + 0.09);
  group.add(signRoad, signEntry);

  // Paneles de luz cálida bajo la marquesina + 1 luz puntual cálida de bajo coste
  [-4.4, 4.4].forEach((zOff) => {
    const lightPanel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 2.2), warmGlowMat);
    lightPanel.position.set(canopyX, canopyY - 0.42, zOff);
    group.add(lightPanel);
  });

  const canopyLight = new THREE.PointLight(0xffcf82, 22, 34, 1.8);
  canopyLight.position.set(canopyX, canopyY - 0.8, 0);
  canopyLight.castShadow = false;
  group.add(canopyLight);

  // 4 pilares metálicos + 2 isletas con surtidores low poly en bloque
  const pillarGeom = new THREE.BoxGeometry(0.38, 4.3, 0.38);
  const islandGeom = new THREE.BoxGeometry(1.5, 0.24, 5.2);
  const pumpBodyGeom = new THREE.BoxGeometry(0.82, 1.58, 0.64);
  const pumpTopGeom = new THREE.BoxGeometry(0.88, 0.28, 0.70);
  const pumpScreenGeom = new THREE.BoxGeometry(0.56, 0.34, 0.68);

  [-4.2, 4.2].forEach((zIsland) => {
    const island = new THREE.Mesh(islandGeom, apronMat);
    island.position.set(canopyX, 0.12, zIsland);
    group.add(island);

    [-1.7, 1.7].forEach((zOffset) => {
      const pumpZ = zIsland + zOffset;
      const pump = new THREE.Mesh(pumpBodyGeom, ivoryMat);
      pump.position.set(canopyX, 1.02, pumpZ);
      pump.castShadow = true;

      const pumpTop = new THREE.Mesh(pumpTopGeom, zOffset < 0 ? blueMat : orangeMat);
      pumpTop.position.set(canopyX, 1.92, pumpZ);

      const screen = new THREE.Mesh(pumpScreenGeom, darkMetalMat);
      screen.position.set(canopyX, 1.38, pumpZ);

      const nozzleAccent = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.14), redMat);
      nozzleAccent.position.set(canopyX, 1.0, pumpZ);

      group.add(pump, pumpTop, screen, nozzleAccent);
    });
  });

  [
    [canopyX - 3.1, -6.4],
    [canopyX + 3.1, -6.4],
    [canopyX - 3.1, 6.4],
    [canopyX + 3.1, 6.4]
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(pillarGeom, ivoryMat);
    pillar.position.set(px, 2.15, pz);
    pillar.castShadow = true;
    const baseCollar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.75, 0.52), orangeMat);
    baseCollar.position.set(px, 0.38, pz);
    group.add(pillar, baseCollar);
  });

  // Edificio de tienda/cafetería tras los surtidores
  const shopX = edgeX + side * 18.2;
  const shopBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 13.5), ivoryMat);
  shopBody.position.set(shopX, 1.6, -1.5);
  shopBody.castShadow = true;
  shopBody.receiveShadow = true;

  const shopFascia = new THREE.Mesh(new THREE.BoxGeometry(5.36, 0.6, 13.66), blueMat);
  shopFascia.position.set(shopX, 3.15, -1.5);

  const shopStripe = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.22, 13.68), orangeMat);
  shopStripe.position.set(shopX, 2.75, -1.5);

  const shopWindow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 8.2), warmGlowMat);
  shopWindow.position.set(shopX - side * 2.6, 1.45, -1.5);

  group.add(shopBody, shopFascia, shopStripe, shopWindow);

  // Tótem vertical en la entrada de la gasolinera (fuera de la calzada)
  const totemX = edgeX + side * 1.9;
  const totem = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.4, 0.45), blueMat);
  totem.position.set(totemX, 2.2, 15.5);
  totem.castShadow = true;

  const totemBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 1.6, 0.48),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(['MEROIL', 'SECTOR 1'], '#f59e0b', '#141920')
    })
  );
  totemBoard.position.set(totemX, 3.3, 15.5);
  group.add(totem, totemBoard);

  alignGroupToSample(group, sample);
  return group;
}

/**
 * Construye un mirador exterior con murete bajo de piedra, ensanche pavimentado y cartel turístico.
 */
export function buildMirador(samples, roadWidth, shoulderWidth, vpConfig, theme) {
  const group = new THREE.Group();
  group.name = `Mirador_${vpConfig.name}`;

  const halfW = roadWidth * 0.5;
  const side = vpConfig.side ?? -1;
  const startDist = vpConfig.distance - (vpConfig.spanBefore ?? 55);
  const endDist = vpConfig.distance + (vpConfig.spanAfter ?? 65);

  const vpSamples = samples.filter((s) => s.distance >= startDist && s.distance <= endDist);
  if (vpSamples.length < 4) return group;

  const terraceWidth = 3.8;
  const innerOffset = side * (halfW + shoulderWidth);
  const outerOffset = side * (halfW + shoulderWidth + terraceWidth);

  // 1. Ensanche panorámico pavimentado junto al borde exterior
  const padPos = [];
  const padIdx = [];
  for (let i = 0; i < vpSamples.length; i++) {
    const s = vpSamples[i];
    const pIn = s.point.clone().addScaledVector(s.right, innerOffset).addScaledVector(s.up, 0.012);
    const pOut = s.point.clone().addScaledVector(s.right, outerOffset).addScaledVector(s.up, 0.012);
    padPos.push(pIn.x, pIn.y, pIn.z, pOut.x, pOut.y, pOut.z);

    if (i < vpSamples.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (side > 0) {
        padIdx.push(a, b, c, b, d, c);
      } else {
        padIdx.push(a, c, b, b, c, d);
      }
    }
  }
  const padGeom = new THREE.BufferGeometry();
  padGeom.setAttribute('position', new THREE.Float32BufferAttribute(padPos, 3));
  padGeom.setIndex(padIdx);
  padGeom.computeVertexNormals();
  const padMesh = new THREE.Mesh(
    padGeom,
    new THREE.MeshLambertMaterial({ color: 0x777d85, flatShading: true })
  );
  padMesh.receiveShadow = true;
  group.add(padMesh);

  // 2. Murete bajo de piedra (0.68 m) para ver la panorámica de Barcelona por encima
  const wallHeight = 0.68;
  const wallThick = 0.48;
  const wallPos = [];
  const wallColors = [];
  const colWall = new THREE.Color(theme.stoneWall || 0x998e7d);
  const colCap = new THREE.Color(theme.stoneCap || 0xbcb19f);

  const pushTri = (a, b, c, col) => {
    wallPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    wallColors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };

  for (let i = 0; i < vpSamples.length - 1; i++) {
    const s0 = vpSamples[i];
    const s1 = vpSamples[i + 1];
    const inward0 = s0.right.clone().multiplyScalar(-side);
    const inward1 = s1.right.clone().multiplyScalar(-side);

    const base0 = s0.point.clone().addScaledVector(s0.right, outerOffset);
    const base1 = s1.point.clone().addScaledVector(s1.right, outerOffset);

    const bIn0 = base0.clone().addScaledVector(inward0, wallThick * 0.5);
    const tIn0 = bIn0.clone().addScaledVector(s0.up, wallHeight);
    const tOut0 = base0.clone().addScaledVector(inward0, -wallThick * 0.5).addScaledVector(s0.up, wallHeight);
    const bOut0 = base0.clone().addScaledVector(inward0, -wallThick * 0.5).addScaledVector(s0.up, -1.6);

    const bIn1 = base1.clone().addScaledVector(inward1, wallThick * 0.5);
    const tIn1 = bIn1.clone().addScaledVector(s1.up, wallHeight);
    const tOut1 = base1.clone().addScaledVector(inward1, -wallThick * 0.5).addScaledVector(s1.up, wallHeight);
    const bOut1 = base1.clone().addScaledVector(inward1, -wallThick * 0.5).addScaledVector(s1.up, -1.6);

    if (side > 0) {
      pushTri(bIn0, tIn0, bIn1, colWall);
      pushTri(tIn0, tIn1, bIn1, colWall);
      pushTri(tIn0, tOut0, tIn1, colCap);
      pushTri(tOut0, tOut1, tIn1, colCap);
      pushTri(tOut0, bOut0, tOut1, colWall);
      pushTri(bOut0, bOut1, tOut1, colWall);
    } else {
      pushTri(bIn0, bIn1, tIn0, colWall);
      pushTri(tIn0, bIn1, tIn1, colWall);
      pushTri(tIn0, tIn1, tOut0, colCap);
      pushTri(tOut0, tIn1, tOut1, colCap);
      pushTri(tOut0, tOut1, bOut0, colWall);
      pushTri(bOut0, tOut1, bOut1, colWall);
    }
  }

  const wallGeom = new THREE.BufferGeometry();
  wallGeom.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
  wallGeom.setAttribute('color', new THREE.Float32BufferAttribute(wallColors, 3));
  wallGeom.computeVertexNormals();
  const wallMesh = new THREE.Mesh(
    wallGeom,
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  );
  wallMesh.receiveShadow = true;
  group.add(wallMesh);

  // 3. Bancos sencillos y cartel turístico del mirador
  const midSample = vpSamples[Math.floor(vpSamples.length * 0.45)];
  const benchMat = new THREE.MeshLambertMaterial({ color: 0x805a3b, flatShading: true });
  [-6, 6].forEach((offsetIdx) => {
    const idx = Math.max(1, Math.min(vpSamples.length - 2, Math.floor(vpSamples.length * 0.5) + offsetIdx));
    const bs = vpSamples[idx];
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.46, 2.1), benchMat);
    bench.position
      .copy(bs.point)
      .addScaledVector(bs.right, side * (halfW + shoulderWidth + terraceWidth - 1.1))
      .addScaledVector(bs.up, 0.24);
    bench.rotation.y = Math.atan2(-bs.tangent.x, -bs.tangent.z);
    group.add(bench);
  });

  // Cartel turístico bajo en el arranque del mirador
  const entrySample = vpSamples[2];
  const signGroup = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0x4f5863, flatShading: true });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), postMat);
  postL.position.set(-0.7, 1.0, 0);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), postMat);
  postR.position.set(0.7, 1.0, 0);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.85, 0.1),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(['MIRADOR', vpConfig.name.toUpperCase()], '#5b3c24', '#f7f5f0', '#f4b942')
    })
  );
  board.position.set(0, 1.95, 0);
  signGroup.add(postL, postR, board);
  signGroup.position
    .copy(entrySample.point)
    .addScaledVector(entrySample.right, side * (halfW + shoulderWidth + 2.3));
  signGroup.rotation.y = Math.atan2(-entrySample.tangent.x, -entrySample.tangent.z);
  group.add(signGroup);

  // Franja de Sector 2 si este mirador marca parcial
  if (vpConfig.sectorId) {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(roadWidth, 1.6),
      new THREE.MeshLambertMaterial({
        map: createSectorStripTexture(),
        polygonOffset: true,
        polygonOffsetFactor: -1
      })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.052;
    const stripAnchor = new THREE.Group();
    stripAnchor.add(strip);
    alignGroupToSample(stripAnchor, midSample);
    group.add(stripAnchor);
  }

  return group;
}

/**
 * Construye hitos kilométricos BP-1417, señales de curva cerrada, carteles de hitos y cuenta atrás de meta.
 */
export function buildRoadSignage(
  samples,
  sampleAtDistance,
  totalLength,
  finishDistance,
  roadWidth,
  shoulderWidth,
  trackData
) {
  const group = new THREE.Group();
  group.name = 'RoadSignage';

  const rightBaseOffset = roadWidth * 0.5 + shoulderWidth + 1.15;
  const postMat = new THREE.MeshLambertMaterial({ color: 0x5d6773, flatShading: true });

  // 1. Hitos kilométricos (KM 1 .. KM 5) bajos fuera del arcén derecho
  for (let km = 1; km <= Math.floor((finishDistance - 150) / 1000); km++) {
    const s = sampleAtDistance(km * 1000);
    const milestone = new THREE.Group();
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.78, 0.14),
      new THREE.MeshBasicMaterial({
        map: createKilometerPostTexture(km, trackData.code || 'BP-1417')
      })
    );
    block.position.y = 0.74;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.12), postMat);
    stem.position.y = 0.21;
    milestone.add(stem, block);

    milestone.position.copy(s.point).addScaledVector(s.right, rightBaseOffset);
    milestone.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    group.add(milestone);
  }

  // 2. Señalización de curvas cerradas (espaciadas >= 230 m para mantener limpieza visual)
  const texWarnLeft = createCurveWarningTexture(true);
  const texWarnRight = createCurveWarningTexture(false);
  let lastWarnDist = -300;

  for (let i = 20; i < samples.length - 25; i++) {
    const s = samples[i];
    if (s.distance - lastWarnDist < 230) continue;
    if (Math.abs(s.curvature) > 0.030) {
      const warnDist = Math.max(45, s.distance - 48);
      const ws = sampleAtDistance(warnDist);
      const turnLeft = s.curvature > 0;

      const warnGroup = new THREE.Group();
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.1), postMat);
      post.position.y = 1.0;
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.92, 0.08),
        new THREE.MeshBasicMaterial({ map: turnLeft ? texWarnLeft : texWarnRight })
      );
      plate.position.y = 2.08;
      warnGroup.add(post, plate);

      warnGroup.position.copy(ws.point).addScaledVector(ws.right, rightBaseOffset + 0.4);
      warnGroup.rotation.y = Math.atan2(-ws.tangent.x, -ws.tangent.z);
      group.add(warnGroup);

      lastWarnDist = s.distance;
    }
  }

  // 3. Carteles anticipados de gasolinera y mirador + cuenta atrás a meta
  const addRoadBoard = (dist, line1, line2, bg, fg, accent) => {
    if (dist < 30 || dist >= totalLength - 20) return;
    const s = sampleAtDistance(dist);
    const sign = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.05, 0.14), postMat);
    post.position.y = 1.02;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.88, 0.1),
      new THREE.MeshBasicMaterial({
        map: createPlaqueTexture(line2 ? [line1, line2] : [line1], bg, fg, accent)
      })
    );
    board.position.y = 2.12;
    sign.add(post, board);
    sign.position.copy(s.point).addScaledVector(s.right, rightBaseOffset + 0.45);
    sign.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    group.add(sign);
  };

  if (trackData.landmarks?.gasStation) {
    addRoadBoard(
      trackData.landmarks.gasStation.distance - 175,
      'MEROIL',
      'GASOLINERA · 180 m',
      '#0f5cb3',
      '#f7f5f0',
      '#f59e0b'
    );
  }
  const mainVp = trackData.landmarks?.viewpoints?.[0];
  if (mainVp) {
    addRoadBoard(
      mainVp.distance - 170,
      'MIRADOR',
      'BARCELONA · 170 m',
      '#5b3c24',
      '#f7f5f0',
      '#f4b942'
    );
  }

  [3000, 2000, 1000, 500, 300, 100].forEach((remaining) => {
    const markerDist = finishDistance - remaining;
    if (markerDist > 30) {
      const label = remaining >= 1000 ? `${remaining / 1000} km` : `${remaining} m`;
      addRoadBoard(markerDist, label, null, '#f4f0e6', '#1b1f26', '#d6362c');
    }
  });

  return group;
}
