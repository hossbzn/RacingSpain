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
    ctx.fillRect(0, 0, canvas.width, 18);
    ctx.fillRect(0, canvas.height - 18, canvas.width, 18);
  }

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (lines.length === 1) {
    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 + 2);
  } else {
    ctx.font = '900 46px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 - 24);
    ctx.font = '700 25px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[1], canvas.width / 2, canvas.height / 2 + 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPriceTotemTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f5cb3';
  ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 76);

  ctx.fillStyle = '#141920';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('MEROIL', 128, 39);

  const rows = [
    ['SP 95', '1.549 €', '#3ddc84'],
    ['SP 98', '1.699 €', '#38e4ff'],
    ['DIÈSEL', '1.479 €', '#f4b942'],
    ['GLP', '0.998 €', '#f7f5f0']
  ];
  rows.forEach(([fuel, price, col], idx) => {
    const y = 104 + idx * 66;
    ctx.fillStyle = '#101824';
    ctx.fillRect(16, y, 224, 52);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d4dde8';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(fuel, 28, y + 27);
    ctx.textAlign = 'right';
    ctx.fillStyle = col;
    ctx.font = '900 28px monospace';
    ctx.fillText(price, 228, y + 27);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSectorStripTexture(accentHex = '#f59e0b') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const cols = 12;
  const w = canvas.width / cols;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? accentHex : '#f4f0e6';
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

  ctx.fillStyle = '#f5c528';
  ctx.fillRect(0, 0, 160, 256);
  ctx.fillStyle = '#d6362c';
  ctx.fillRect(0, 0, 160, 64);

  ctx.fillStyle = '#f7f5f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(roadCode, 80, 33);

  ctx.fillStyle = '#181c22';
  ctx.font = '900 94px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(kmNumber), 80, 146);
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('KM', 80, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTriangleWarningTexture(kind, turnLeft = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(0, 0, 192, 192);

  ctx.strokeStyle = '#d62828';
  ctx.lineWidth = 18;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 22);
  ctx.lineTo(172, 166);
  ctx.lineTo(20, 166);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#181c22';
  ctx.strokeStyle = '#181c22';

  if (kind === 'boar') {
    // Silueta estilizada de jabalí (Atenció Senglars de Collserola)
    ctx.beginPath();
    ctx.ellipse(96, 122, 34, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(120, 110);
    ctx.lineTo(142, 126);
    ctx.lineTo(122, 134);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(72, 134, 8, 18);
    ctx.fillRect(108, 134, 8, 18);
  } else {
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
  }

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

function createRoadStencilTexture(kind, primaryText = '', secondaryText = '', turnLeft = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 384);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (kind === 'bp1417') {
    ctx.strokeStyle = 'rgba(242, 238, 228, 0.88)';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 28, 216, 328);

    ctx.fillStyle = 'rgba(242, 238, 228, 0.9)';
    ctx.font = '900 46px system-ui, -apple-system, sans-serif';
    ctx.fillText('▲', 128, 86);
    ctx.font = '900 66px system-ui, -apple-system, sans-serif';
    ctx.fillText('BP', 128, 178);
    ctx.font = '900 62px system-ui, -apple-system, sans-serif';
    ctx.fillText('1417', 128, 268);
  } else {
    // Warning ring + curved arrow + speed numeral
    ctx.strokeStyle = 'rgba(226, 56, 46, 0.88)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(128, 236, 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(244, 240, 230, 0.9)';
    ctx.font = '900 84px system-ui, -apple-system, sans-serif';
    ctx.fillText(primaryText || '50', 128, 240);

    // Directional bend arrow at top (farther ahead along tarmac)
    ctx.strokeStyle = 'rgba(244, 240, 230, 0.9)';
    ctx.fillStyle = 'rgba(244, 240, 230, 0.9)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (turnLeft) {
      ctx.moveTo(154, 122);
      ctx.lineTo(154, 72);
      ctx.quadraticCurveTo(154, 42, 92, 36);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(64, 34);
      ctx.lineTo(106, 16);
      ctx.lineTo(102, 58);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.moveTo(102, 122);
      ctx.lineTo(102, 72);
      ctx.quadraticCurveTo(102, 42, 164, 36);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(192, 34);
      ctx.lineTo(150, 16);
      ctx.lineTo(154, 58);
      ctx.closePath();
      ctx.fill();
    }

    if (secondaryText) {
      ctx.font = '900 28px system-ui, sans-serif';
      ctx.fillText(secondaryText, 128, 356);
    }
  }

  // Subtle tarmac grain cutout so paint looks baked into rough asphalt
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 650; i++) {
    const gx = ((i * 73) % 256);
    const gy = ((i * 139) % 384);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCountdownBoardTexture(meters, bars) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffd100';
  ctx.fillRect(0, 0, 192, 320);

  ctx.strokeStyle = '#141820';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 182, 310);

  ctx.fillStyle = '#141820';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${meters}m`, 96, 62);

  // Diagonal DGT/rally braking marker bars
  for (let b = 0; b < bars; b++) {
    const y = 128 + b * 58;
    ctx.beginPath();
    ctx.moveTo(24, y + 26);
    ctx.lineTo(168, y - 6);
    ctx.lineTo(168, y + 20);
    ctx.lineTo(24, y + 52);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildSpectatorCrowdGroup(count = 6, seed = 42, spanX = 6.5) {
  const crowd = new THREE.Group();
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const jacketColors = [0xd8382c, 0x1d64c2, 0xefc229, 0x199e8e, 0xe8ecf0, 0xf07428, 0x2f7848];
  const pantsMat = new THREE.MeshLambertMaterial({ color: 0x242c38, flatShading: true });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xe6b896, flatShading: true });
  const woodStakeMat = new THREE.MeshLambertMaterial({ color: 0x8d5b35, flatShading: true });
  const tapeRedMat = new THREE.MeshLambertMaterial({ color: 0xe23228, flatShading: true });
  const tapeWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf7f5f0, flatShading: true });

  // Rally red-white safety barrier tape + wooden stakes along local Z = +0.55
  const stakeCount = Math.max(2, Math.round(spanX / 2.2) + 1);
  for (let i = 0; i < stakeCount; i++) {
    const sx = -spanX * 0.5 + (i / (stakeCount - 1)) * spanX;
    const stake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), woodStakeMat);
    stake.position.set(sx, 0.52, 0.55);
    crowd.add(stake);

    if (i < stakeCount - 1) {
      const nextX = -spanX * 0.5 + ((i + 1) / (stakeCount - 1)) * spanX;
      const segLen = nextX - sx;
      const subSegs = 4;
      for (let k = 0; k < subSegs; k++) {
        const tape = new THREE.Mesh(
          new THREE.BoxGeometry(segLen / subSegs + 0.01, 0.09, 0.03),
          k % 2 === 0 ? tapeRedMat : tapeWhiteMat
        );
        tape.position.set(sx + ((k + 0.5) / subSegs) * segLen, 0.92, 0.56);
        crowd.add(tape);
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const px = -spanX * 0.44 + (i / Math.max(1, count - 1)) * spanX * 0.88 + (rand() - 0.5) * 0.45;
    const pz = -0.15 - rand() * 0.95;
    const scaleH = 0.92 + rand() * 0.16;
    const person = new THREE.Group();

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.2), pantsMat);
    legs.position.y = 0.36;

    const jMat = new THREE.MeshLambertMaterial({
      color: jacketColors[Math.floor(rand() * jacketColors.length)],
      flatShading: true
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), jMat);
    torso.position.y = 1.0;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), skinMat);
    head.position.y = 1.42;

    if (rand() > 0.45) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.11), jMat);
      arm.position.set(rand() > 0.5 ? 0.27 : -0.27, 1.32, 0.06);
      arm.rotation.z = rand() > 0.5 ? -0.35 : 0.35;
      person.add(arm);
    }

    person.add(legs, torso, head);
    person.scale.setScalar(scaleH);
    person.position.set(px, 0, pz);
    person.rotation.y = (rand() - 0.5) * 0.35;
    crowd.add(person);
  }

  return crowd;
}

function createParkedVehicleMesh(colorHex, isTaxi = false, isMoto = false) {
  const g = new THREE.Group();
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1e26, flatShading: true });

  if (isMoto) {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.55, 1.8),
      new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true })
    );
    body.position.y = 0.62;
    const wheelF = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 8), dark);
    wheelF.rotation.z = Math.PI / 2;
    wheelF.position.set(0, 0.32, -0.62);
    const wheelR = wheelF.clone();
    wheelR.position.set(0, 0.32, 0.62);
    g.add(body, wheelF, wheelR);
    return g;
  }

  const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.54, 3.8), bodyMat);
  base.position.y = 0.56;
  const cabinMat = new THREE.MeshLambertMaterial({
    color: isTaxi ? 0xf5c528 : 0x223042,
    flatShading: true
  });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 1.9), cabinMat);
  cabin.position.set(0, 1.02, 0.12);
  g.add(base, cabin);

  if (isTaxi) {
    // Puertas y techo amarillos típicos del Taxi de Barcelona
    const doors = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.48, 1.55),
      new THREE.MeshLambertMaterial({ color: 0xf5c528, flatShading: true })
    );
    doors.position.set(0, 0.58, 0.08);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.16, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x3ddc84 })
    );
    sign.position.set(0, 1.31, -0.2);
    g.add(doors, sign);
  }

  [
    [-0.84, 0.30, -1.2],
    [0.84, 0.30, -1.2],
    [-0.84, 0.30, 1.2],
    [0.84, 0.30, 1.2]
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 8), dark);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, wy, wz);
    g.add(w);
  });

  return g;
}

/**
 * Inicio urbano en Barcelona: Plaça d'Alfons Comín / Ronda de Dalt (B-20), taxis de BCN y bloques residenciales.
 */
export function buildUrbanStartBarcelona(
  sampleAtDistance,
  roadWidth,
  shoulderWidth,
  spatialIndex,
  nightLights
) {
  const group = new THREE.Group();
  group.name = 'BarcelonaUrbanStart';

  const halfW = roadWidth * 0.5;
  const clearance = halfW + shoulderWidth + 5.5;
  const wallMats = [
    new THREE.MeshLambertMaterial({ color: 0xdecbb2, flatShading: true }),
    new THREE.MeshLambertMaterial({ color: 0xc98b6c, flatShading: true }),
    new THREE.MeshLambertMaterial({ color: 0xe6e0d4, flatShading: true })
  ];
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38495c,
    emissive: 0xffc66e,
    emissiveIntensity: 0.0,
    flatShading: true
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff5db,
    emissive: 0xffd282,
    emissiveIntensity: 0.15,
    flatShading: true
  });
  nightLights.push({ mat: winGlowMat, maxIntensity: 1.15 });
  nightLights.push({ mat: lampGlowMat, maxIntensity: 1.75 });

  // Bloques de viviendas de Vallcarca/Penitents en los primeros 220 m
  const bldgConfigs = [
    { dist: 38, side: -1, out: 15.5, w: 12, h: 16, d: 18 },
    { dist: 78, side: -1, out: 16.5, w: 14, h: 20, d: 20 },
    { dist: 125, side: -1, out: 16.0, w: 12, h: 14, d: 16 },
    { dist: 52, side: 1, out: 16.5, w: 14, h: 18, d: 20 },
    { dist: 105, side: 1, out: 17.0, w: 12, h: 15, d: 18 },
    { dist: 170, side: 1, out: 17.5, w: 13, h: 13, d: 16 }
  ];

  bldgConfigs.forEach((cfg, idx) => {
    const s = sampleAtDistance(cfg.dist);
    const pos = s.point
      .clone()
      .addScaledVector(s.right, cfg.side * (halfW + shoulderWidth + cfg.out));
    if (!spatialIndex.isClearOfRoad(pos.x, pos.z, clearance)) return;

    const bldg = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d),
      wallMats[idx % wallMats.length]
    );
    core.position.y = cfg.h * 0.5 - 1.5;
    bldg.add(core);
    const floors = Math.max(2, Math.floor(cfg.h / 4));
    for (let fl = 0; fl < floors; fl++) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + 0.18, 1.05, cfg.d * 0.86),
        winGlowMat
      );
      band.position.y = 2.1 + fl * 3.4;
      bldg.add(band);
    }
    bldg.position.copy(pos);
    bldg.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    group.add(bldg);
  });

  // Taxis icónicos negro-amarillo de Barcelona aparcados fuera del arcén en Alfons Comín
  [38, 128].forEach((d) => {
    const s = sampleAtDistance(d);
    const taxi = createParkedVehicleMesh(0x14171d, true, false);
    taxi.position
      .copy(s.point)
      .addScaledVector(s.right, halfW + shoulderWidth + 1.85);
    taxi.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    group.add(taxi);
  });

  // Farolas urbanas hasta d = 230 m + cartel Ronda de Dalt / Parc Natural Collserola
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x3b444f, flatShading: true });
  for (let d = 22; d <= 220; d += 38) {
    const s = sampleAtDistance(d);
    const side = d % 76 === 22 ? 1 : -1;
    const lamp = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.2, 0.16), poleMat);
    mast.position.y = 3.1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), poleMat);
    arm.position.set(-side * 0.72, 6.1, 0);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.32), lampGlowMat);
    bulb.position.set(-side * 1.28, 5.98, 0);
    lamp.add(mast, arm, bulb);
    lamp.position.copy(s.point).addScaledVector(s.right, side * (halfW + shoulderWidth + 0.9));
    lamp.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    group.add(lamp);
  }

  // Cartel B-20 / Plaça d'Alfons Comín
  const sSign = sampleAtDistance(68);
  const b20 = new THREE.Group();
  const b20Post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.16), poleMat);
  b20Post.position.y = 1.2;
  const b20Board = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 1.05, 0.12),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(['BP-1417 · SANT CUGAT', "PL. ALFONS COMÍN · B-20"], '#0f5cb3', '#f7f5f0', '#f7f5f0')
    })
  );
  b20Board.position.y = 2.6;
  b20.add(b20Post, b20Board);
  b20.position.copy(sSign.point).addScaledVector(sSign.right, halfW + shoulderWidth + 1.9);
  b20.rotation.y = Math.atan2(-sSign.tangent.x, -sSign.tangent.z);
  group.add(b20);

  return group;
}

/**
 * Sant Genís dels Agudells, Vall Parc i Font del Bacallà en el primer tercio de la subida.
 */
export function buildHillsideNeighborhoods(
  sampleAtDistance,
  roadWidth,
  shoulderWidth,
  spatialIndex,
  nightLights
) {
  const group = new THREE.Group();
  group.name = 'SantGenisAndVallParc';

  const halfW = roadWidth * 0.5;
  const clearance = halfW + shoulderWidth + 14;
  const plasterMat = new THREE.MeshLambertMaterial({ color: 0xefe6d8, flatShading: true });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xb8593c, flatShading: true });
  const courtMat = new THREE.MeshLambertMaterial({ color: 0xb95c38, flatShading: true });
  const fenceMat = new THREE.MeshLambertMaterial({ color: 0x2f5e39, flatShading: true });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0x3b4c5e,
    emissive: 0xffc66e,
    emissiveIntensity: 0,
    flatShading: true
  });
  nightLights.push({ mat: winGlowMat, maxIntensity: 1.0 });

  // Casitas escalonadas de Sant Genís dels Agudells debajo de la carretera (d = 760..1080)
  for (let d = 760; d <= 1080; d += 65) {
    const s = sampleAtDistance(d);
    const pos = s.point.clone().addScaledVector(s.right, -(halfW + shoulderWidth + 24));
    if (!spatialIndex.isClearOfRoad(pos.x, pos.z, clearance)) continue;

    const house = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(10, 6.5, 11), plasterMat);
    box.position.y = 3.25;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.5, 3.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 8.1;
    const win = new THREE.Mesh(new THREE.BoxGeometry(10.2, 2.2, 7.5), winGlowMat);
    win.position.y = 3.5;
    house.add(box, roof, win);
    house.position.set(pos.x, pos.y - 6.5, pos.z);
    house.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    group.add(house);
  }

  // Pistas de tenis / pádel de Vall Parc (d = 1320 m)
  const vpSample = sampleAtDistance(1320);
  const vpPos = vpSample.point.clone().addScaledVector(vpSample.right, -(halfW + shoulderWidth + 26));
  if (spatialIndex.isClearOfRoad(vpPos.x, vpPos.z, clearance)) {
    const vpGroup = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 1.0, 32), fenceMat);
    const court1 = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.2, 20), courtMat);
    court1.position.set(-5.2, 0.6, 0);
    const court2 = court1.clone();
    court2.position.set(5.2, 0.6, 0);
    vpGroup.add(pad, court1, court2);
    vpGroup.position.set(vpPos.x, vpPos.y - 4.0, vpPos.z);
    vpGroup.rotation.y = Math.atan2(-vpSample.tangent.x, -vpSample.tangent.z);
    group.add(vpGroup);

    const vpSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.85, 0.1),
      new THREE.MeshBasicMaterial({
        map: createPlaqueTexture(['VALL PARC', 'SANT GENÍS · COLLSEROLA'], '#234f32', '#f7f5f0', '#f4b942')
      })
    );
    vpSign.position
      .copy(vpSample.point)
      .addScaledVector(vpSample.right, -(halfW + shoulderWidth + 1.8));
    vpSign.position.y += 1.95;
    vpSign.rotation.y = Math.atan2(-vpSample.tangent.x, -vpSample.tangent.z);
    group.add(vpSign);
  }

  // Font del Bacallà (d = 1950 m, lado izquierdo)
  const fbSample = sampleAtDistance(1950);
  const fbGroup = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x998e7d, flatShading: true });
  const niche = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 1.1), stoneMat);
  niche.position.set(-(halfW + shoulderWidth + 1.7), 1.1, 0);
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.72, 0.1),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(['FONT DEL BACALLÀ', 'CAMÍ DE CAN BORNI'], '#5b3c24', '#f7f5f0', '#f4b942')
    })
  );
  plaque.position.set(-(halfW + shoulderWidth + 1.5), 2.55, 0);
  fbGroup.add(niche, plaque);
  alignGroupToSample(fbGroup, fbSample);
  group.add(fbGroup);

  return group;
}

/**
 * Muro histórico de las ruinas del Monestir de Sant Jeroni de la Vall d'Hebron (1393) antes de Meroil.
 */
export function buildSantJeroniWall(sample, roadWidth, shoulderWidth) {
  const group = new THREE.Group();
  group.name = 'SantJeroniMonasteryRuins';

  const side = -1;
  const baseOffset = side * (roadWidth * 0.5 + shoulderWidth + 1.5);
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x9b8b72, flatShading: true });
  const darkStoneMat = new THREE.MeshLambertMaterial({ color: 0x776852, flatShading: true });

  const wallMain = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 15.5), stoneMat);
  wallMain.position.set(baseOffset - 0.55, 1.8, 0);
  wallMain.castShadow = true;

  const buttressA = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.3, 1.6), darkStoneMat);
  buttressA.position.set(baseOffset - 0.55, 2.15, -4.5);
  const buttressB = buttressA.clone();
  buttressB.position.set(baseOffset - 0.55, 2.15, 4.5);

  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 6.2), stoneMat);
  archBeam.position.set(baseOffset - 0.55, 4.2, 0);

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.9, 2.4),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(['MONESTIR SANT JERONI', "VALL D'HEBRON · 1393"], '#5b3c24', '#f7f5f0', '#f4b942')
    })
  );
  plaque.position.set(baseOffset + 0.05, 2.0, 0);
  plaque.rotation.y = Math.PI / 2;

  group.add(wallMain, buttressA, buttressB, archBeam, plaque);
  alignGroupToSample(group, sample);
  return group;
}

/**
 * Gasolinera Meroil / OilPrix L'Arrabassada (Ctra. de l'Arrabassada, 190 · Km 2.8).
 */
export function buildGasStation(sample, roadWidth, shoulderWidth, config, nightLights = []) {
  const group = new THREE.Group();
  group.name = 'GasStation_Meroil';

  const side = config.side ?? 1;
  const edgeX = side * (roadWidth * 0.5 + shoulderWidth);

  const concreteMat = new THREE.MeshLambertMaterial({ color: 0x626973, flatShading: true });
  const apronMat = new THREE.MeshLambertMaterial({ color: 0x9aa2ab, flatShading: true });
  const blueMat = new THREE.MeshLambertMaterial({ color: 0x0f5cb3, flatShading: true });
  const orangeMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b, flatShading: true });
  const ivoryMat = new THREE.MeshLambertMaterial({ color: 0xf6f2e8, flatShading: true });
  const darkMetalMat = new THREE.MeshLambertMaterial({ color: 0x222831, flatShading: true });
  const redMat = new THREE.MeshLambertMaterial({ color: 0xd93829, flatShading: true });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf9e,
    emissive: 0xffcf78,
    emissiveIntensity: 0.45,
    flatShading: true
  });
  nightLights.push({ mat: warmGlowMat, maxIntensity: 1.45, minIntensity: 0.35 });

  // Explanada pavimentada conectada al arcén
  const padWidth = 22;
  const padLength = 42;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(padWidth, 0.35, padLength), concreteMat);
  pad.position.set(edgeX + side * (padWidth * 0.5 - 0.15), -0.155, 0);
  pad.receiveShadow = true;
  group.add(pad);

  const backCurb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, padLength), apronMat);
  backCurb.position.set(edgeX + side * (padWidth - 0.35), 0.12, 0);
  group.add(backCurb);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  [-13, 13].forEach((zOff) => {
    const laneStripe = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.03, 0.24), lineMat);
    laneStripe.position.set(edgeX + side * 4.5, 0.03, zOff);
    group.add(laneStripe);
  });

  // Franja de Sector 1 sobre la calzada principal
  const sectorStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth, 1.7),
    new THREE.MeshLambertMaterial({
      map: createSectorStripTexture('#f59e0b'),
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  );
  sectorStrip.rotation.x = -Math.PI / 2;
  sectorStrip.position.set(0, 0.052, 0);
  group.add(sectorStrip);

  // Marquesina principal Meroil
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

  const signRoadMat = new THREE.MeshBasicMaterial({
    map: createPlaqueTexture(['MEROIL', "L'ARRABASSADA 190"], '#0f5cb3', '#f7f5f0', '#f59e0b')
  });
  const signRoad = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 0.9), signRoadMat);
  signRoad.position.set(canopyX - side * (canopyW * 0.5 + 0.09), canopyY + 0.05, 0);
  signRoad.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;

  const signEntry = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.85), signRoadMat);
  signEntry.position.set(canopyX, canopyY + 0.05, canopyL * 0.5 + 0.09);
  group.add(signRoad, signEntry);

  [-4.4, 4.4].forEach((zOff) => {
    const lightPanel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 2.2), warmGlowMat);
    lightPanel.position.set(canopyX, canopyY - 0.42, zOff);
    group.add(lightPanel);
  });

  const canopyLight = new THREE.PointLight(0xffcf82, 24, 38, 1.7);
  canopyLight.position.set(canopyX, canopyY - 0.8, 0);
  canopyLight.castShadow = false;
  group.add(canopyLight);

  const pillarGeom = new THREE.BoxGeometry(0.38, 4.3, 0.38);
  const islandGeom = new THREE.BoxGeometry(1.5, 0.24, 5.2);
  const pumpBodyGeom = new THREE.BoxGeometry(0.82, 1.58, 0.64);
  const pumpTopGeom = new THREE.BoxGeometry(0.88, 0.28, 0.7);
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

  // Tienda + coches/motos aparcados (clásico punto de reunión motor)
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

  const parkedCar = createParkedVehicleMesh(0xf2c922, false, false);
  parkedCar.position.set(edgeX + side * 14.2, 0.02, 11.5);
  parkedCar.rotation.y = 0.25;
  const parkedMoto = createParkedVehicleMesh(0xd62828, false, true);
  parkedMoto.position.set(edgeX + side * 14.8, 0.02, -11.5);
  parkedMoto.rotation.y = -0.35;
  group.add(parkedCar, parkedMoto);

  // Monolito de precios 95/98/Dièsel/GLP en la entrada
  const totemX = edgeX + side * 2.1;
  const totem = new THREE.Mesh(new THREE.BoxGeometry(1.45, 5.2, 0.5), blueMat);
  totem.position.set(totemX, 2.6, 17.5);
  totem.castShadow = true;

  const totemBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 2.8, 0.54),
    new THREE.MeshBasicMaterial({ map: createPriceTotemTexture() })
  );
  totemBoard.position.set(totemX, 3.4, 17.5);
  group.add(totem, totemBoard);

  alignGroupToSample(group, sample);
  return group;
}

/**
 * Revolt de la Paella (km 3.8): bolardos naranjas centrales derribables, Passeig de les Aigües (B01) y placa histórica.
 */
export function buildRevoltPaella(samples, sampleAtDistance, roadWidth, shoulderWidth, config, knockableProps) {
  const group = new THREE.Group();
  group.name = 'RevoltDeLaPaella';

  const apexSample = sampleAtDistance(config.distance);
  const startD = config.startDistance ?? 3685;
  const endD = config.endDistance ?? 3800;

  // Franja de Sector 2 en el ápice de La Paella
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth, 1.7),
    new THREE.MeshLambertMaterial({
      map: createSectorStripTexture('#38e4ff'),
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 0.052;
  const stripAnchor = new THREE.Group();
  stripAnchor.add(strip);
  alignGroupToSample(stripAnchor, apexSample);
  group.add(stripAnchor);

  // Bolardos flexibles naranjas de la Generalitat en la línea central (derribables al estilo Poly Speed)
  const bollardBodyMat = new THREE.MeshLambertMaterial({ color: 0xff6b1a, flatShading: true });
  const bollardStripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bollardBaseMat = new THREE.MeshLambertMaterial({ color: 0x1b2028, flatShading: true });

  for (let d = startD + 12; d <= endD - 12; d += 7.5) {
    const s = sampleAtDistance(d);
    const bollard = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.06, 6), bollardBaseMat);
    base.position.y = 0.03;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.72, 6), bollardBodyMat);
    stem.position.y = 0.39;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.18, 6), bollardStripeMat);
    band.position.y = 0.56;
    bollard.add(base, stem, band);
    bollard.position.copy(s.point);
    group.add(bollard);

    if (knockableProps) {
      knockableProps.push({
        mesh: bollard,
        origin: s.point.clone(),
        pos: s.point.clone(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        knocked: false,
        radius: 0.75,
        height: 0.78
      });
    }
  }

  // Pista Passeig de les Aigües (B01) en el exterior de la Paella (side: +1 en el ápice)
  const side = 1;
  const edgeOffset = side * (roadWidth * 0.5 + shoulderWidth);
  const trailPos = apexSample.point.clone().addScaledVector(apexSample.right, edgeOffset + 6);
  const dirtMat = new THREE.MeshLambertMaterial({ color: 0xc29e6c, flatShading: true });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x734b2b, flatShading: true });
  const metalMat = new THREE.MeshLambertMaterial({ color: 0x525d69, flatShading: true });

  const trailStub = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 6.2), dirtMat);
  trailStub.position.copy(trailPos).addScaledVector(apexSample.up, -0.05);
  trailStub.rotation.y = Math.atan2(-apexSample.tangent.x, -apexSample.tangent.z);
  group.add(trailStub);

  // Barrera forestal + cartel Passeig de les Aigües + placa Pujada a la Rabassada
  const signGroup = new THREE.Group();
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), woodMat);
  postL.position.set(-1.1, 1.1, 0);
  const postR = postL.clone();
  postR.position.set(1.1, 1.1, 0);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.1), metalMat);
  bar.position.set(0, 1.0, 0.3);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.95, 0.12),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(
        ['REVOLT DE LA PAELLA · 352m', 'PASSEIG DE LES AIGÜES · B01'],
        '#5b3c24',
        '#f7f5f0',
        '#f4b942'
      )
    })
  );
  board.position.set(0, 2.25, 0);
  signGroup.add(postL, postR, bar, board);
  signGroup.position
    .copy(apexSample.point)
    .addScaledVector(apexSample.right, edgeOffset + 2.5);
  signGroup.rotation.y = Math.atan2(-apexSample.tangent.x, -apexSample.tangent.z);
  group.add(signGroup);

  // Aficionados del rally detrás de cinta roja/blanca en los accesos de La Paella
  [
    { d: config.distance - 24, count: 6, span: 6.2, seed: 3521 },
    { d: config.distance + 22, count: 7, span: 7.0, seed: 3529 }
  ].forEach((spec) => {
    const ss = sampleAtDistance(spec.d);
    const sOut = Math.abs(ss.curvature) > 0.008 ? Math.sign(ss.curvature) : side;
    const crowd = buildSpectatorCrowdGroup(spec.count, spec.seed, spec.span);
    crowd.position.copy(ss.point).addScaledVector(ss.right, sOut * (edgeOffset + 2.4));
    crowd.rotation.y = Math.atan2(-sOut * ss.right.x, -sOut * ss.right.z);
    group.add(crowd);
  });

  return group;
}

/**
 * Mirador exterior con murete bajo de piedra, pórticos de madera reales (en Mirador Arrabassada/Font Groga),
 * motos aparcadas y radar Speed Trap opcional.
 */
export function buildMirador(samples, roadWidth, shoulderWidth, vpConfig, theme, sampleAtDistance) {
  const group = new THREE.Group();
  group.name = `Mirador_${vpConfig.name}`;

  const halfW = roadWidth * 0.5;
  const side = vpConfig.side ?? -1;
  const startDist = vpConfig.distance - (vpConfig.spanBefore ?? 55);
  const endDist = vpConfig.distance + (vpConfig.spanAfter ?? 65);

  const vpSamples = samples.filter((s) => s.distance >= startDist && s.distance <= endDist);
  if (vpSamples.length < 4) return group;

  const terraceWidth = vpConfig.id === 'mirador-arrabassada' ? 5.2 : 3.8;
  const innerOffset = side * (halfW + shoulderWidth);
  const outerOffset = side * (halfW + shoulderWidth + terraceWidth);

  // 1. Explanada pavimentada
  const padPos = [];
  const padIdx = [];
  for (let i = 0; i < vpSamples.length; i++) {
    const s = vpSamples[i];
    const pIn = s.point.clone().addScaledVector(s.right, innerOffset).addScaledVector(s.up, 0.014);
    const pOut = s.point.clone().addScaledVector(s.right, outerOffset).addScaledVector(s.up, 0.014);
    padPos.push(pIn.x, pIn.y, pIn.z, pOut.x, pOut.y, pOut.z);

    if (i < vpSamples.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (side > 0) padIdx.push(a, b, c, b, d, c);
      else padIdx.push(a, c, b, b, c, d);
    }
  }
  const padGeom = new THREE.BufferGeometry();
  padGeom.setAttribute('position', new THREE.Float32BufferAttribute(padPos, 3));
  padGeom.setIndex(padIdx);
  padGeom.computeVertexNormals();
  const padMesh = new THREE.Mesh(
    padGeom,
    new THREE.MeshLambertMaterial({ color: 0x707780, flatShading: true })
  );
  padMesh.receiveShadow = true;
  group.add(padMesh);

  // 2. Murete bajo de piedra (0.64 m) dejando totalmente libre el skyline de Barcelona
  const wallHeight = 0.64;
  const wallThick = 0.48;
  const wallPos = [];
  const wallColors = [];
  const colWall = new THREE.Color(theme.stoneWall || 0xa39580);
  const colCap = new THREE.Color(theme.stoneCap || 0xc9bda9);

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
    const bOut0 = base0.clone().addScaledVector(inward0, -wallThick * 0.5).addScaledVector(s0.up, -2.0);

    const bIn1 = base1.clone().addScaledVector(inward1, wallThick * 0.5);
    const tIn1 = bIn1.clone().addScaledVector(s1.up, wallHeight);
    const tOut1 = base1.clone().addScaledVector(inward1, -wallThick * 0.5).addScaledVector(s1.up, wallHeight);
    const bOut1 = base1.clone().addScaledVector(inward1, -wallThick * 0.5).addScaledVector(s1.up, -2.0);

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

  // 3. Pórticos icónicos de madera que enmarcan la vista de Barcelona (Mirador real de l'Arrabassada)
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x7c5333, flatShading: true });
  if (vpConfig.hasPergolas) {
    const portalFractions = [0.25, 0.43, 0.61, 0.78];
    portalFractions.forEach((f) => {
      const idx = Math.max(1, Math.min(vpSamples.length - 2, Math.floor(vpSamples.length * f)));
      const ps = vpSamples[idx];
      const portal = new THREE.Group();
      const legA = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 0.24), woodMat);
      legA.position.set(0, 1.9, -2.6);
      const legB = legA.clone();
      legB.position.set(0, 1.9, 2.6);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 6.0), woodMat);
      lintel.position.set(0, 3.85, 0);
      portal.add(legA, legB, lintel);
      portal.position
        .copy(ps.point)
        .addScaledVector(ps.right, side * (halfW + shoulderWidth + terraceWidth - 0.5));
      portal.rotation.y = Math.atan2(-ps.tangent.x, -ps.tangent.z);
      group.add(portal);
    });
  }

  // 4. Bancos, motos y coches aparcados en el Mirador de l'Arrabassada
  const midSample = vpSamples[Math.floor(vpSamples.length * 0.5)];
  [-5, 5].forEach((offsetIdx) => {
    const idx = Math.max(1, Math.min(vpSamples.length - 2, Math.floor(vpSamples.length * 0.5) + offsetIdx));
    const bs = vpSamples[idx];
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.46, 2.2), woodMat);
    bench.position
      .copy(bs.point)
      .addScaledVector(bs.right, side * (halfW + shoulderWidth + terraceWidth - 1.25))
      .addScaledVector(bs.up, 0.24);
    bench.rotation.y = Math.atan2(-bs.tangent.x, -bs.tangent.z);
    group.add(bench);
  });

  if (vpConfig.id === 'mirador-arrabassada') {
    const parkedSpecs = [
      { frac: 0.34, color: 0xe6392e, moto: true },
      { frac: 0.38, color: 0x2274e0, moto: true },
      { frac: 0.68, color: 0xf2efe6, moto: false }
    ];
    parkedSpecs.forEach((p) => {
      const idx = Math.max(2, Math.min(vpSamples.length - 3, Math.floor(vpSamples.length * p.frac)));
      const ps = vpSamples[idx];
      const v = createParkedVehicleMesh(p.color, false, p.moto);
      v.position
        .copy(ps.point)
        .addScaledVector(ps.right, side * (halfW + shoulderWidth + 2.4));
      v.rotation.y = Math.atan2(-ps.tangent.x, -ps.tangent.z) + side * 0.32;
      group.add(v);
    });

    // Radar Speed Trap en la salida del Mirador (d = 4390 m)
    if (sampleAtDistance) {
      const trapSample = sampleAtDistance(4390);
      const trap = new THREE.Group();
      const postMat = new THREE.MeshLambertMaterial({ color: 0x3b444f, flatShading: true });
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), postMat);
      pole.position.y = 1.8;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 0.5), postMat);
      box.position.y = 3.2;
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.1, 8),
        new THREE.MeshBasicMaterial({ color: 0x2dd4f5 })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 3.3, 0.26);
      const radarSign = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.72, 0.1),
        new THREE.MeshBasicMaterial({
          map: createPlaqueTexture(['SPEED TRAP', 'RADAR MIRADOR'], '#182232', '#2dd4f5', '#f59e0b')
        })
      );
      radarSign.position.y = 4.25;
      trap.add(pole, box, lens, radarSign);
      trap.position
        .copy(trapSample.point)
        .addScaledVector(trapSample.right, halfW + shoulderWidth + 1.25);
      trap.rotation.y = Math.atan2(-trapSample.tangent.x, -trapSample.tangent.z);
      group.add(trap);
    }
  }

  // Cartel del mirador
  const entrySample = vpSamples[2];
  const signGroup = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0x4f5863, flatShading: true });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), postMat);
  postL.position.set(-0.75, 1.0, 0);
  const postR = postL.clone();
  postR.position.set(0.75, 1.0, 0);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.9, 0.1),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(['MIRADOR', vpConfig.name.toUpperCase()], '#5b3c24', '#f7f5f0', '#f4b942')
    })
  );
  board.position.set(0, 1.98, 0);
  signGroup.add(postL, postR, board);
  signGroup.position
    .copy(entrySample.point)
    .addScaledVector(entrySample.right, side * (halfW + shoulderWidth + 2.3));
  signGroup.rotation.y = Math.atan2(-entrySample.tangent.x, -entrySample.tangent.z);
  group.add(signGroup);

  if (vpConfig.id === 'mirador-arrabassada' && vpSamples.length >= 8) {
    [
      { s: vpSamples[Math.min(vpSamples.length - 2, 4)], count: 5, span: 5.5, seed: 4271 },
      { s: vpSamples[Math.max(1, vpSamples.length - 4)], count: 6, span: 6.4, seed: 4279 }
    ].forEach((spec) => {
      const crowd = buildSpectatorCrowdGroup(spec.count, spec.seed, spec.span);
      crowd.position
        .copy(spec.s.point)
        .addScaledVector(spec.s.right, side * (halfW + shoulderWidth + 3.6));
      crowd.rotation.y = Math.atan2(-side * spec.s.right.x, -side * spec.s.right.z);
      group.add(crowd);
    });
  }

  if (vpConfig.sectorId) {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(roadWidth, 1.7),
      new THREE.MeshLambertMaterial({
        map: createSectorStripTexture('#f59e0b'),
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
 * Coll de l'Erola (km 5.0 · 396 m): desvío BV-1418 hacia Tibidabo y pórtico direccional catalán.
 */
export function buildCollErolaJunction(sample, roadWidth, shoulderWidth, spatialIndex) {
  const group = new THREE.Group();
  group.name = 'CollDeLErolaJunction';

  const halfW = roadWidth * 0.5;
  const side = -1; // Izquierda hacia Tibidabo / Vallvidrera
  const edgeX = side * (halfW + shoulderWidth);

  // Ramal asfaltado BV-1418 saliendo hacia el Tibidabo
  const branchMat = new THREE.MeshLambertMaterial({ color: 0x3b414a, flatShading: true });
  const branch = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 7.6), branchMat);
  branch.position.set(edgeX - 9.5, -0.04, 4.5);
  branch.rotation.y = 0.58;
  group.add(branch);

  // Pórtico direccional azul de carretera catalana
  const postMat = new THREE.MeshLambertMaterial({ color: 0x5d6773, flatShading: true });
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.2, 0.28), postMat);
  pillar.position.set(edgeX - 0.9, 2.6, -4);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 0.24), postMat);
  arm.position.set(edgeX + 2.4, 5.1, -4);
  const dirBoard = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.45, 0.16),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(
        ['← BV-1418 TIBIDABO', '↑ BP-1417 SANT CUGAT · COLL EROLA 396m'],
        '#0f5cb3',
        '#f7f5f0',
        '#f7f5f0'
      )
    })
  );
  dirBoard.position.set(edgeX + 2.6, 5.1, -3.85);
  group.add(pillar, arm, dirBoard);

  // Placa de puerto Coll de l'Erola
  const passSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.95, 0.12),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(["COLL DE L'EROLA", 'ALTITUD 396 m · COLLSEROLA'], '#f7f5f0', '#181c22', '#d6362c')
    })
  );
  passSign.position.set(-edgeX + 1.4, 2.15, 0);
  const passPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.0, 0.14), postMat);
  passPost.position.set(-edgeX + 1.4, 1.0, 0);
  group.add(passSign, passPost);

  alignGroupToSample(group, sample);

  // Chalets de Vista Rica colocados de forma segura lejos de la calzada
  if (spatialIndex) {
    const plasterMat = new THREE.MeshLambertMaterial({ color: 0xf0e7d8, flatShading: true });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xba5b3f, flatShading: true });
    [
      [-28, 12],
      [-34, -18]
    ].forEach(([lat, fwd]) => {
      const worldP = sample.point
        .clone()
        .addScaledVector(sample.right, lat)
        .addScaledVector(sample.tangent, fwd);
      if (spatialIndex.isClearOfRoad(worldP.x, worldP.z, halfW + shoulderWidth + 10)) {
        const villa = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(10, 6.2, 11), plasterMat);
        body.position.y = 3.1;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(8.5, 3.0, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 7.7;
        villa.add(body, roof);
        villa.position.copy(worldP);
        villa.position.y -= 1.0;
        group.parent?.add(villa);
      }
    });
  }

  return group;
}

/**
 * Ruinas neoclásicas del Gran Casino de l'Arrabassada (1899–1940), km 6.6 real / d = 5260 m.
 */
export function buildCasinoRuins(sample, roadWidth, shoulderWidth) {
  const group = new THREE.Group();
  group.name = 'CasinoArrabassadaRuins';

  const side = 1;
  const baseX = side * (roadWidth * 0.5 + shoulderWidth + 8.5);
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xb9aa93, flatShading: true });
  const darkStoneMat = new THREE.MeshLambertMaterial({ color: 0x8d7f6a, flatShading: true });

  // Terraza y escalinata monumental
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 24), darkStoneMat);
  terrace.position.set(baseX + side * 4.5, 0.5, 0);
  terrace.receiveShadow = true;
  group.add(terrace);

  for (let st = 0; st < 4; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 8.5), stoneMat);
    step.position.set(baseX - side * (2.6 - st * 0.7), 0.18 + st * 0.32, 0);
    group.add(step);
  }

  // Columnata neoclásica con pilares rotos y arquitrabe parcial bien apoyado
  const colSpecs = [
    [-7.5, 5.6],
    [-3.8, 5.6],
    [0.0, 5.6],
    [3.8, 3.6],
    [7.5, 2.8],
  ];
  colSpecs.forEach(([zOff, h]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, h, 8), stoneMat);
    col.position.set(baseX + side * 2.2, 1.2 + h * 0.5, zOff);
    col.castShadow = true;
    group.add(col);
  });

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 8.6), stoneMat);
  lintel.position.set(baseX + side * 2.2, 7.12, -3.75);
  group.add(lintel);

  // Muro de fachada derruida al fondo
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.8, 18), darkStoneMat);
  backWall.position.set(baseX + side * 8.2, 3.6, 0);
  group.add(backWall);

  // Placa informativa histórica del Casino
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.95, 0.12),
    new THREE.MeshBasicMaterial({
      map: createPlaqueTexture(["CASINO DE L'ARRABASSADA", 'RUÏNES MODERNISTES · 1899'], '#5b3c24', '#f7f5f0', '#f4b942')
    })
  );
  sign.position.set(baseX - side * 4.5, 2.05, 8.5);
  sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  group.add(sign);

  alignGroupToSample(group, sample);
  return group;
}

function buildWildBoarMesh() {
  const g = new THREE.Group();
  const furMat = new THREE.MeshLambertMaterial({ color: 0x3b2c23, flatShading: true });
  const snoutMat = new THREE.MeshLambertMaterial({ color: 0x7c5a4a, flatShading: true });
  const tuskMat = new THREE.MeshLambertMaterial({ color: 0xf4efe2, flatShading: true });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 1.2), furMat);
  body.position.y = 0.48;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.48), furMat);
  head.position.set(0, 0.52, -0.72);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.22), snoutMat);
  snout.position.set(0, 0.46, -0.98);
  const tuskL = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 4), tuskMat);
  tuskL.position.set(-0.12, 0.44, -0.95);
  tuskL.rotation.x = -0.7;
  const tuskR = tuskL.clone();
  tuskR.position.x = 0.12;
  g.add(body, head, snout, tuskL, tuskR);

  [
    [-0.2, 0.18, -0.38],
    [0.2, 0.18, -0.38],
    [-0.2, 0.18, 0.38],
    [0.2, 0.18, 0.38]
  ].forEach((p) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.12), furMat);
    leg.position.set(...p);
    g.add(leg);
  });
  return g;
}

/**
 * Señalización catalana BP-1417, señales Atenció Senglars + jabalíes en linde, hitos reflectantes y conos derribables.
 */
export function buildRoadSignage(
  samples,
  sampleAtDistance,
  totalLength,
  finishDistance,
  roadWidth,
  shoulderWidth,
  trackData,
  knockableProps = null,
  nightLights = []
) {
  const group = new THREE.Group();
  group.name = 'RoadSignage';

  const rightBaseOffset = roadWidth * 0.5 + shoulderWidth + 1.15;
  const postMat = new THREE.MeshLambertMaterial({ color: 0x5d6773, flatShading: true });

  // 1. Hitos kilométricos catalanes (KM 1 .. KM 5)
  for (let km = 1; km <= Math.floor((finishDistance - 150) / 1000); km++) {
    const s = sampleAtDistance(km * 1000);
    const milestone = new THREE.Group();
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.8, 0.14),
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

  // 2. Señales de curva cerrada
  const texWarnLeft = createTriangleWarningTexture('curve', true);
  const texWarnRight = createTriangleWarningTexture('curve', false);
  const texWarnBoar = createTriangleWarningTexture('boar');
  let lastWarnDist = -300;

  for (let i = 20; i < samples.length - 25; i++) {
    const s = samples[i];
    if (s.distance - lastWarnDist < 235) continue;
    if (Math.abs(s.curvature) > 0.03) {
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

  // 3. Señales "ATENCIÓ SENGLARS" y jabalíes seguros en el borde del bosque
  [2250, 4560].forEach((d, idx) => {
    const s = sampleAtDistance(d);
    const boarSign = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.1), postMat);
    post.position.y = 1.0;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.92, 0.08),
      new THREE.MeshBasicMaterial({ map: texWarnBoar })
    );
    plate.position.y = 2.08;
    const sub = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.36, 0.08),
      new THREE.MeshBasicMaterial({
        map: createPlaqueTexture(['SENGLARS'], '#f5f2ea', '#181c22', '#d62828')
      })
    );
    sub.position.y = 1.42;
    boarSign.add(post, plate, sub);
    boarSign.position.copy(s.point).addScaledVector(s.right, rightBaseOffset + 0.35);
    boarSign.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    group.add(boarSign);

    // Pareja de jabalíes a 7.5 m fuera de la calzada en el pinar
    const side = idx === 0 ? -1 : 1;
    const adult = buildWildBoarMesh();
    adult.position
      .copy(s.point)
      .addScaledVector(s.right, side * (roadWidth * 0.5 + shoulderWidth + 5.8))
      .addScaledVector(s.tangent, 12);
    adult.rotation.y = Math.atan2(s.right.x * -side, s.right.z * -side);
    const piglet = buildWildBoarMesh();
    piglet.scale.setScalar(0.55);
    piglet.position.copy(adult.position).addScaledVector(s.tangent, 1.4);
    piglet.rotation.y = adult.rotation.y + 0.3;
    group.add(adult, piglet);
  });

  // 4. Hitos de arista reflectantes densos (cada 28 m en ambos lados en curva, cada 38 m en recta)
  const delinPostMat = new THREE.MeshLambertMaterial({ color: 0xf4f0e6, flatShading: true });
  const delinGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff9e22,
    emissive: 0xff7b1a,
    emissiveIntensity: 0.25,
    flatShading: true
  });
  nightLights.push({ mat: delinGlowMat, maxIntensity: 1.5, minIntensity: 0.25 });

  const outerVergeEdge = roadWidth * 0.5 + Math.max(shoulderWidth, 1.7) + 0.14;
  let delinDist = 140;
  let delinStep = 0;
  while (delinDist < finishDistance - 60) {
    const s = sampleAtDistance(delinDist);
    const isCurve = Math.abs(s.curvature) > 0.011;
    const sides = isCurve ? [-1, 1] : delinStep % 2 === 0 ? [-1, 1] : [1];
    for (const side of sides) {
      const delin = new THREE.Group();
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.08), delinPostMat);
      p.position.y = 0.42;
      const ref = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.1), delinGlowMat);
      ref.position.y = 0.72;
      delin.add(p, ref);
      delin.position.copy(s.point).addScaledVector(s.right, side * outerVergeEdge);
      delin.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      group.add(delin);
    }
    delinDist += isCurve ? 28 : 38;
    delinStep++;
  }

  // 4b. Señales horizontales pintadas sobre el asfalto (BP-1417 + velocidad/flecha antes de curvas)
  const placeRoadStencil = (dist, tex, latOffset = roadWidth * 0.25) => {
    if (dist < 18 || dist > finishDistance - 25) return;
    const s = sampleAtDistance(dist);
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 4.8),
      new THREE.MeshLambertMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3
      })
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(latOffset, 0.044, 0);
    decal.receiveShadow = true;
    const anchor = new THREE.Group();
    anchor.add(decal);
    alignGroupToSample(anchor, s);
    group.add(anchor);
  };

  const texBpStencil = createRoadStencilTexture('bp1417');
  placeRoadStencil(42, texBpStencil);
  if (trackData.landmarks?.gasStation) {
    placeRoadStencil(trackData.landmarks.gasStation.distance + 24, texBpStencil);
  }
  const miradorMain = trackData.landmarks?.viewpoints?.find((v) => v.id === 'mirador-arrabassada');
  if (miradorMain) {
    placeRoadStencil(miradorMain.distance + 32, texBpStencil);
  }

  const stencilCache = {};
  let lastStencilDist = -260;
  for (let i = 24; i < samples.length - 30; i++) {
    const s = samples[i];
    if (s.distance - lastStencilDist < 260) continue;
    const absCurv = Math.abs(s.curvature);
    if (absCurv > 0.026) {
      const turnLeft = s.curvature > 0;
      const speedLabel = absCurv > 0.042 ? '40' : absCurv > 0.032 ? '50' : '60';
      const key = `${speedLabel}_${turnLeft ? 'L' : 'R'}`;
      if (!stencilCache[key]) {
        stencilCache[key] = createRoadStencilTexture('curve', speedLabel, 'CURVA', turnLeft);
      }
      placeRoadStencil(s.distance - 46, stencilCache[key]);
      lastStencilDist = s.distance;
    }
  }

  // 4c. Público de salida detrás de cinta de rally en Plaça d'Alfons Comín
  [
    { d: 28, side: -1, count: 6, span: 6.2, seed: 101 },
    { d: 30, side: 1, count: 6, span: 6.2, seed: 107 }
  ].forEach((spec) => {
    const ss = sampleAtDistance(spec.d);
    const crowd = buildSpectatorCrowdGroup(spec.count, spec.seed, spec.span);
    crowd.position
      .copy(ss.point)
      .addScaledVector(ss.right, spec.side * (roadWidth * 0.5 + Math.max(shoulderWidth, 1.7) + 1.85));
    crowd.rotation.y = Math.atan2(-spec.side * ss.right.x, -spec.side * ss.right.z);
    group.add(crowd);
  });

  // 5. Conos naranjas derribables (Poly Speed touch) en el borde de arcenes cerca de hitos
  if (knockableProps) {
    const coneMat = new THREE.MeshLambertMaterial({ color: 0xff6b1a, flatShading: true });
    const coneBandMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const conePositions = [
      { d: 2790, lat: roadWidth * 0.5 + 0.7 },
      { d: 2800, lat: roadWidth * 0.5 + 0.7 },
      { d: 4235, lat: -(roadWidth * 0.5 + 0.7) },
      { d: 4245, lat: -(roadWidth * 0.5 + 0.7) },
      { d: 4800, lat: -(roadWidth * 0.5 + 0.7) },
      { d: 5235, lat: roadWidth * 0.5 + 0.7 }
    ];
    conePositions.forEach((cp) => {
      const s = sampleAtDistance(cp.d);
      const cone = new THREE.Group();
      const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), coneMat);
      cBase.position.y = 0.03;
      const cBody = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 6), coneMat);
      cBody.position.y = 0.36;
      const cBand = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 0.14, 6), coneBandMat);
      cBand.position.y = 0.40;
      cone.add(cBase, cBody, cBand);
      const worldPos = s.point.clone().addScaledVector(s.right, cp.lat);
      cone.position.copy(worldPos);
      group.add(cone);

      knockableProps.push({
        mesh: cone,
        origin: worldPos.clone(),
        pos: worldPos.clone(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        knocked: false,
        radius: 0.75,
        height: 0.7
      });
    });
  }

  // 6. Carteles anticipados de hitos y cuenta atrás a meta
  const addRoadBoard = (dist, line1, line2, bg, fg, accent) => {
    if (dist < 30 || dist >= totalLength - 20) return;
    const s = sampleAtDistance(dist);
    const sign = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.05, 0.14), postMat);
    post.position.y = 1.02;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.92, 0.1),
      new THREE.MeshBasicMaterial({
        map: createPlaqueTexture(line2 ? [line1, line2] : [line1], bg, fg, accent)
      })
    );
    board.position.y = 2.15;
    sign.add(post, board);
    sign.position.copy(s.point).addScaledVector(s.right, rightBaseOffset + 0.45);
    sign.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    group.add(sign);
  };

  if (trackData.landmarks?.gasStation) {
    addRoadBoard(
      trackData.landmarks.gasStation.distance - 180,
      'MEROIL · 180 m',
      "CTRA. L'ARRABASSADA 190",
      '#0f5cb3',
      '#f7f5f0',
      '#f59e0b'
    );
  }
  if (trackData.landmarks?.paellaHairpin) {
    const pDist = trackData.landmarks.paellaHairpin.distance;
    addRoadBoard(
      pDist - 165,
      'REVOLT DE LA PAELLA',
      'FORQUILLA 210° · 165 m',
      '#d62828',
      '#f7f5f0',
      '#f5c528'
    );
    [
      { offset: 150, bars: 3 },
      { offset: 100, bars: 2 },
      { offset: 50, bars: 1 }
    ].forEach(({ offset, bars }) => {
      const bDist = pDist - offset;
      if (bDist < 30 || bDist >= finishDistance - 20) return;
      const s = sampleAtDistance(bDist);
      const marker = new THREE.Group();
      const mPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), postMat);
      mPost.position.y = 0.95;
      const mBoard = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.55, 0.08),
        new THREE.MeshBasicMaterial({ map: createCountdownBoardTexture(offset, bars) })
      );
      mBoard.position.y = 1.95;
      marker.add(mPost, mBoard);
      marker.position.copy(s.point).addScaledVector(s.right, rightBaseOffset + 0.35);
      marker.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      group.add(marker);
    });
  }
  const mainVp = trackData.landmarks?.viewpoints?.find((v) => v.id === 'mirador-arrabassada');
  if (mainVp) {
    addRoadBoard(
      mainVp.distance - 170,
      'MIRADOR BARCELONA',
      "L'ARRABASSADA · 170 m",
      '#5b3c24',
      '#f7f5f0',
      '#f4b942'
    );
  }
  if (trackData.landmarks?.casinoRuins) {
    addRoadBoard(
      trackData.landmarks.casinoRuins.distance - 160,
      'ANTIC CASINO · 1899',
      '160 m · COSTADO DRET',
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
