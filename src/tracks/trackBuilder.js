import * as THREE from 'three';

const WORLD_UP = new THREE.Vector3(0, 1, 0);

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

function terrainNoise(x, z) {
  return (
    Math.sin(x * 0.043 + z * 0.029) * 2.1 +
    Math.cos(x * 0.089 - z * 0.071) * 1.15 +
    Math.sin((x + z) * 0.16) * 0.55
  );
}

function findNearestSample(samples, x, z) {
  let best = samples[0];
  let bestDistSq = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i].point;
    const dx = x - p.x;
    const dz = z - p.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = samples[i];
    }
  }
  return { sample: best, dist: Math.sqrt(bestDistSq) };
}

function createCanvasSignTexture(lines, bgColor, textColor, accentColor) {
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
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 + 2);
  } else {
    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 - 22);
    ctx.font = '700 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[1], canvas.width / 2, canvas.height / 2 + 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckerTexture(cols = 12, rows = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = cols * 32;
  canvas.height = rows * 32;
  const ctx = canvas.getContext('2d');
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f4f0e6' : '#1b1f26';
      ctx.fillRect(c * 32, r * 32, 32, 32);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildRibbonGeometry(samples, getOffsetLeft, getOffsetRight, heightOffset = 0) {
  const positions = [];
  const indices = [];
  const uvs = [];

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const leftOffset = typeof getOffsetLeft === 'function' ? getOffsetLeft(s, i) : getOffsetLeft;
    const rightOffset = typeof getOffsetRight === 'function' ? getOffsetRight(s, i) : getOffsetRight;

    const pL = s.point
      .clone()
      .addScaledVector(s.right, leftOffset)
      .addScaledVector(s.up, heightOffset);
    const pR = s.point
      .clone()
      .addScaledVector(s.right, rightOffset)
      .addScaledVector(s.up, heightOffset);

    positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
    uvs.push(0, s.distance * 0.1, 1, s.distance * 0.1);

    if (i < samples.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // Normal hacia arriba (+up): (+right) x (+tangent) = +up
      indices.push(a, b, c, b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function buildColoredSegmentStrip(samples, innerOffset, outerOffset, heightOffset, getSegmentColor) {
  const positions = [];
  const colors = [];

  const pushTri = (a, b, c, col) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };

  for (let i = 0; i < samples.length - 1; i++) {
    const s0 = samples[i];
    const s1 = samples[i + 1];
    const col = getSegmentColor(s0, i);

    const a0 = s0.point.clone().addScaledVector(s0.right, innerOffset).addScaledVector(s0.up, heightOffset);
    const b0 = s0.point.clone().addScaledVector(s0.right, outerOffset).addScaledVector(s0.up, heightOffset);
    const a1 = s1.point.clone().addScaledVector(s1.right, innerOffset).addScaledVector(s1.up, heightOffset);
    const b1 = s1.point.clone().addScaledVector(s1.right, outerOffset).addScaledVector(s1.up, heightOffset);

    if (innerOffset < outerOffset) {
      // a está a la izquierda de b -> (b0 - a0) x (a1 - a0) = +up
      pushTri(a0, b0, a1, col);
      pushTri(b0, b1, a1, col);
    } else {
      // b está a la izquierda de a -> (a0 - b0) x (b1 - b0) = +up
      pushTri(b0, a0, b1, col);
      pushTri(a0, a1, b1, col);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
}

function buildDashedCenterLine(samples, halfLineWidth, heightOffset) {
  const positions = [];

  const pushTri = (a, b, c) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < samples.length - 1; i++) {
    if (Math.floor(i / 2) % 2 !== 0) continue;

    const s0 = samples[i];
    const s1 = samples[i + 1];

    const a0 = s0.point.clone().addScaledVector(s0.right, -halfLineWidth).addScaledVector(s0.up, heightOffset);
    const b0 = s0.point.clone().addScaledVector(s0.right, halfLineWidth).addScaledVector(s0.up, heightOffset);
    const a1 = s1.point.clone().addScaledVector(s1.right, -halfLineWidth).addScaledVector(s1.up, heightOffset);
    const b1 = s1.point.clone().addScaledVector(s1.right, halfLineWidth).addScaledVector(s1.up, heightOffset);

    pushTri(a0, b0, a1);
    pushTri(b0, b1, a1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

function buildTerrainSide(samples, sideSign, startOffset, theme) {
  // Falda lateral acotada para acompañar las curvas sin cruzar otros tramos
  const bands = [
    { dist: 0.0, drop: -0.05 },
    { dist: 2.8, drop: -0.5 },
    { dist: 7.0, drop: 0.45 },
    { dist: 12.0, drop: -1.2 },
    { dist: 17.5, drop: -5.8 }
  ];

  const cols = bands.length;
  const rows = samples.length;
  const gridPoints = [];
  const clearanceMargin = startOffset + 2.5;

  for (let r = 0; r < rows; r++) {
    const s = samples[r];
    const rowPts = [];
    for (let c = 0; c < cols; c++) {
      const band = bands[c];
      const lateral = sideSign * (startOffset + band.dist);
      const p = s.point.clone().addScaledVector(s.right, lateral);

      if (c === 0) {
        p.y += band.drop;
      } else {
        const slopeBias = sideSign < 0 ? Math.min(2.2, band.dist * 0.08) : -band.dist * 0.05;
        p.y += band.drop + slopeBias + terrainNoise(p.x, p.z) * (0.45 + c * 0.38);

        // Evitar que una curva interior eleve terreno sobre otro segmento de la carretera
        const nearest = findNearestSample(samples, p.x, p.z);
        if (nearest.dist < clearanceMargin) {
          p.y = Math.min(p.y, nearest.sample.point.y - 0.65);
        }
      }
      rowPts.push(p);
    }
    gridPoints.push(rowPts);
  }

  const colGrass = new THREE.Color(theme.grass);
  const colGrassWarm = new THREE.Color(theme.grassWarm);
  const colSoil = new THREE.Color(theme.soil);
  const colRock = new THREE.Color(theme.rock);

  const positions = [];
  const colors = [];

  const pickColor = (p, cIndex) => {
    if (cIndex === 0) return colSoil;
    const n = terrainNoise(p.x * 1.4, p.z * 1.4);
    if (cIndex >= 2 && n > 1.25) return colRock;
    if (cIndex === 1 && n < 0.25) return colSoil;
    return n > 0 ? colGrassWarm : colGrass;
  };

  const pushTri = (a, b, c, col) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const p00 = gridPoints[r][c];
      const p10 = gridPoints[r + 1][c];
      const p01 = gridPoints[r][c + 1];
      const p11 = gridPoints[r + 1][c + 1];

      const colA = pickColor(p00, c);
      const colB = pickColor(p11, c + 1);

      if (sideSign > 0) {
        // (+right) x (+tangent) = +up
        pushTri(p00, p01, p10, colA);
        pushTri(p01, p11, p10, colB);
      } else {
        // (+tangent) x (-right) = +up
        pushTri(p00, p10, p01, colA);
        pushTri(p01, p10, p11, colB);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
}

function buildValleyFloor(samples, clearanceRadius, theme) {
  // Base continua low poly bajo todo el valle para evitar huecos en el horizonte
  const segX = 28;
  const segZ = 42;
  const minX = -260;
  const maxX = 260;
  const minZ = -790;
  const maxZ = 110;

  const grid = [];
  for (let iz = 0; iz <= segZ; iz++) {
    const tz = iz / segZ;
    const z = THREE.MathUtils.lerp(maxZ, minZ, tz);
    const row = [];
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      const x = THREE.MathUtils.lerp(minX, maxX, tx);
      const nearest = findNearestSample(samples, x, z);

      // Mantener siempre por debajo de la carretera cercana
      const distOut = Math.max(0, nearest.dist - (clearanceRadius + 6));
      const hill = Math.min(18, distOut * 0.085) + terrainNoise(x * 0.65, z * 0.65) * 2.2;
      let y = nearest.sample.point.y - 6.5 + (distOut > 12 ? hill - 4 : -2);
      if (nearest.dist < clearanceRadius + 16) {
        y = Math.min(y, nearest.sample.point.y - 4.5);
      }
      row.push(new THREE.Vector3(x, y, z));
    }
    grid.push(row);
  }

  const colGrass = new THREE.Color(theme.grass);
  const colWarm = new THREE.Color(theme.grassWarm);
  const colRock = new THREE.Color(theme.rock);

  const positions = [];
  const colors = [];

  const pushTri = (a, b, c, col) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const p00 = grid[iz][ix];
      const p10 = grid[iz][ix + 1];
      const p01 = grid[iz + 1][ix];
      const p11 = grid[iz + 1][ix + 1];

      const n = terrainNoise(p00.x * 0.8, p00.z * 0.8);
      const col = n > 1.3 ? colRock : n > 0 ? colWarm : colGrass;

      // p00 -> p10 es +X, p00 -> p01 es -Z => (+X) x (-Z) = +Y
      pushTri(p00, p10, p01, col);
      pushTri(p10, p11, p01, col);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.98
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.name = 'ValleyFloor';
  return mesh;
}

function buildGuardrails(samples, edgeOffset, theme) {
  const group = new THREE.Group();
  group.name = 'Guardrails';

  const activeFlags = samples.map((s) => (Math.abs(s.curvature) > 0.011 ? Math.sign(s.curvature) : 0));

  for (let i = 1; i < activeFlags.length - 4; i++) {
    if (activeFlags[i] !== 0) {
      for (let gap = 1; gap <= 3; gap++) {
        if (i + gap + 1 < activeFlags.length && activeFlags[i + gap + 1] === activeFlags[i]) {
          for (let k = 1; k <= gap; k++) activeFlags[i + k] = activeFlags[i];
        }
      }
    }
  }

  const spans = [];
  let current = null;
  for (let i = 0; i < activeFlags.length; i++) {
    const side = activeFlags[i];
    if (side !== 0 && (!current || current.side === side)) {
      if (!current) {
        current = { start: Math.max(0, i - 2), end: i, side };
      } else {
        current.end = Math.min(samples.length - 1, i + 2);
      }
    } else {
      if (current && current.end - current.start >= 4) {
        spans.push(current);
      }
      current = side !== 0 ? { start: Math.max(0, i - 2), end: i, side } : null;
    }
  }
  if (current && current.end - current.start >= 4) {
    spans.push(current);
  }

  const railPositions = [];
  const railIndices = [];
  const postMatrices = [];
  const chevronMatrices = [];
  const dummy = new THREE.Object3D();

  let vertexCursor = 0;

  for (const span of spans) {
    const railOffset = span.side * edgeOffset;
    const spanLen = span.end - span.start + 1;

    for (let i = span.start; i <= span.end; i++) {
      const s = samples[i];
      const base = s.point.clone().addScaledVector(s.right, railOffset);
      const inward = s.right.clone().multiplyScalar(-span.side);

      const pBottom = base.clone().addScaledVector(s.up, 0.38).addScaledVector(inward, 0.08);
      const pTop = base.clone().addScaledVector(s.up, 0.72).addScaledVector(inward, 0.08);
      const pBack = base.clone().addScaledVector(s.up, 0.72).addScaledVector(inward, -0.06);

      railPositions.push(
        pBottom.x, pBottom.y, pBottom.z,
        pTop.x, pTop.y, pTop.z,
        pBack.x, pBack.y, pBack.z
      );

      if (i < span.end) {
        const a = vertexCursor + (i - span.start) * 3;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        const e = a + 4;
        const f = a + 5;

        if (span.side > 0) {
          // Cara interior (-right) y superior (+up)
          railIndices.push(a, b, d, b, e, d);
          railIndices.push(b, c, e, c, f, e);
        } else {
          // Cara interior (+right) y superior (+up)
          railIndices.push(a, d, b, b, d, e);
          railIndices.push(b, e, c, c, e, f);
        }
      }

      if ((i - span.start) % 2 === 0) {
        dummy.position.copy(base).addScaledVector(s.up, 0.36);
        const yaw = Math.atan2(s.tangent.x, s.tangent.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postMatrices.push(dummy.matrix.clone());
      }

      if (Math.abs(s.curvature) > 0.021 && (i - span.start) % 4 === 0) {
        dummy.position.copy(base).addScaledVector(s.up, 1.12).addScaledVector(inward, 0.04);
        const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        chevronMatrices.push(dummy.matrix.clone());
      }
    }

    vertexCursor += spanLen * 3;
  }

  if (railPositions.length > 0) {
    const railGeom = new THREE.BufferGeometry();
    railGeom.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
    railGeom.setIndex(railIndices);
    const nonIndexed = railGeom.toNonIndexed();
    nonIndexed.computeVertexNormals();
    const railMat = new THREE.MeshStandardMaterial({
      color: theme.guardrail,
      flatShading: true,
      roughness: 0.45,
      metalness: 0.45,
      side: THREE.DoubleSide
    });
    const railMesh = new THREE.Mesh(nonIndexed, railMat);
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    group.add(railMesh);
  }

  if (postMatrices.length > 0) {
    const postGeom = new THREE.BoxGeometry(0.14, 0.78, 0.14);
    const postMat = new THREE.MeshStandardMaterial({
      color: theme.guardrailPost,
      flatShading: true,
      roughness: 0.65,
      metalness: 0.35
    });
    const posts = new THREE.InstancedMesh(postGeom, postMat, postMatrices.length);
    postMatrices.forEach((m, idx) => posts.setMatrixAt(idx, m));
    posts.castShadow = true;
    posts.receiveShadow = true;
    group.add(posts);
  }

  if (chevronMatrices.length > 0) {
    const panelGeom = new THREE.BoxGeometry(0.55, 0.42, 0.08);
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0xe6392e,
      emissive: 0x3b0b07,
      flatShading: true,
      roughness: 0.4
    });
    const chevrons = new THREE.InstancedMesh(panelGeom, panelMat, chevronMatrices.length);
    chevronMatrices.forEach((m, idx) => chevrons.setMatrixAt(idx, m));
    chevrons.castShadow = true;
    group.add(chevrons);
  }

  return group;
}

function buildMediterraneanScenery(samples, clearanceRadius, theme) {
  const group = new THREE.Group();
  group.name = 'MediterraneanScenery';
  const rand = mulberry32(1417);

  const isClearOfRoad = (x, z, extraMargin = 0) => {
    const minDistSq = (clearanceRadius + extraMargin) * (clearanceRadius + extraMargin);
    for (let i = 0; i < samples.length; i += 2) {
      const p = samples[i].point;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minDistSq) return false;
    }
    return true;
  };

  const treePlacements = [];
  const rockPlacements = [];

  for (let i = 4; i < samples.length - 4; i++) {
    const s = samples[i];
    for (let attempt = 0; attempt < 2; attempt++) {
      const side = rand() > 0.46 ? 1 : -1;
      const distOut = clearanceRadius + 4.0 + rand() * 30;
      const x = s.point.x + s.right.x * side * distOut + (rand() - 0.5) * 4;
      const z = s.point.z + s.right.z * side * distOut + (rand() - 0.5) * 4;

      if (!isClearOfRoad(x, z, 2.8)) continue;

      const nearest = findNearestSample(samples, x, z);
      const slopeBias = side < 0 ? Math.min(2.0, distOut * 0.07) : -distOut * 0.05;
      const bandDrop = distOut < 11 ? 0.2 : distOut < 22 ? -0.9 : -4.5;
      const y = nearest.sample.point.y + bandDrop + slopeBias + terrainNoise(x, z) * 1.1;

      if (rand() < 0.76 && treePlacements.length < 260) {
        treePlacements.push({
          x,
          y,
          z,
          scale: 0.78 + rand() * 0.68,
          rotY: rand() * Math.PI * 2,
          variant: rand() > 0.5 ? 1 : 0
        });
      } else if (rockPlacements.length < 90) {
        rockPlacements.push({
          x,
          y: y + 0.05,
          z,
          sx: 0.65 + rand() * 1.2,
          sy: 0.45 + rand() * 0.75,
          sz: 0.65 + rand() * 1.1,
          rotY: rand() * Math.PI * 2,
          rotX: (rand() - 0.5) * 0.4
        });
      }
    }
  }

  if (treePlacements.length > 0) {
    const trunkGeom = new THREE.CylinderGeometry(0.18, 0.3, 2.6, 5);
    trunkGeom.translate(0, 1.0, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: theme.trunk,
      flatShading: true,
      roughness: 0.95
    });

    const canopyLowerGeom = new THREE.ConeGeometry(1.75, 2.1, 6);
    canopyLowerGeom.translate(0, 2.8, 0);
    const canopyLowerMat = new THREE.MeshStandardMaterial({
      color: theme.pineDark,
      flatShading: true,
      roughness: 0.88
    });

    const canopyTopGeom = new THREE.DodecahedronGeometry(1.45, 0);
    canopyTopGeom.scale(1.25, 0.52, 1.25);
    canopyTopGeom.translate(0, 3.85, 0);
    const canopyTopMat = new THREE.MeshStandardMaterial({
      color: theme.pineLight,
      flatShading: true,
      roughness: 0.85
    });

    const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, treePlacements.length);
    const canopiesA = new THREE.InstancedMesh(canopyLowerGeom, canopyLowerMat, treePlacements.length);
    const canopiesB = new THREE.InstancedMesh(canopyTopGeom, canopyTopMat, treePlacements.length);

    const dummy = new THREE.Object3D();
    treePlacements.forEach((t, idx) => {
      dummy.position.set(t.x, t.y - 0.4, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale * (0.9 + t.variant * 0.18), t.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);
      canopiesA.setMatrixAt(idx, dummy.matrix);
      canopiesB.setMatrixAt(idx, dummy.matrix);
    });

    trunks.castShadow = true;
    canopiesA.castShadow = true;
    canopiesB.castShadow = true;
    canopiesA.receiveShadow = true;
    canopiesB.receiveShadow = true;

    group.add(trunks, canopiesA, canopiesB);
  }

  if (rockPlacements.length > 0) {
    const rockGeom = new THREE.DodecahedronGeometry(0.95, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: theme.rock,
      flatShading: true,
      roughness: 0.95
    });
    const rocks = new THREE.InstancedMesh(rockGeom, rockMat, rockPlacements.length);
    const dummy = new THREE.Object3D();
    rockPlacements.forEach((r, idx) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(r.rotX, r.rotY, 0);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rocks.setMatrixAt(idx, dummy.matrix);
    });
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    group.add(rocks);
  }

  // Siluetas de montañas lejanas (Collserola / Montserrat) bien alejadas de la calzada
  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0x6f848f,
    flatShading: true,
    roughness: 1.0
  });
  const centerZ = samples[Math.floor(samples.length * 0.55)].point.z;
  for (let m = 0; m < 10; m++) {
    const angle = (m / 10) * Math.PI * 2 + 0.2;
    const dist = 360 + (m % 3) * 65;
    const height = 72 + (m % 4) * 24;
    const radius = 95 + (m % 3) * 30;
    const peakGeom = new THREE.ConeGeometry(radius, height, 5);
    const peak = new THREE.Mesh(peakGeom, mountainMat);
    peak.position.set(Math.cos(angle) * dist, height * 0.22 - 8, centerZ + Math.sin(angle) * dist);
    peak.rotation.y = m * 0.7;
    group.add(peak);
  }

  return group;
}

function createGantry(sample, roadWidth, title, subtitle, isFinish) {
  const gantry = new THREE.Group();
  const halfSpan = roadWidth * 0.5 + 1.15;

  const postGeom = new THREE.BoxGeometry(0.45, 5.9, 0.45);
  const postMat = new THREE.MeshStandardMaterial({
    color: isFinish ? 0x1d232b : 0xd6362c,
    flatShading: true,
    roughness: 0.5
  });

  const leftPost = new THREE.Mesh(postGeom, postMat);
  leftPost.position.set(-halfSpan, 2.95, 0);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(postGeom, postMat);
  rightPost.position.set(halfSpan, 2.95, 0);
  rightPost.castShadow = true;

  const bannerGeom = new THREE.BoxGeometry(halfSpan * 2 + 0.5, 1.35, 0.42);
  const bannerTex = createCanvasSignTexture(
    [title, subtitle],
    isFinish ? '#1a2028' : '#b8251e',
    '#f7f5f0',
    '#f4b942'
  );
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.5
  });
  const banner = new THREE.Mesh(bannerGeom, bannerMat);
  banner.position.set(0, 5.65, 0);
  banner.castShadow = true;

  // Franja de salida / meta sobre el asfalto
  const stripGeom = new THREE.PlaneGeometry(roadWidth, 2.2);
  stripGeom.rotateX(-Math.PI / 2);
  const stripMat = new THREE.MeshStandardMaterial({
    map: createCheckerTexture(14, 2),
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
  const strip = new THREE.Mesh(stripGeom, stripMat);
  strip.position.set(0, 0.055, 0);
  strip.receiveShadow = true;

  gantry.add(leftPost, rightPost, banner, strip);
  gantry.position.copy(sample.point);
  const yaw = Math.atan2(-sample.tangent.x, -sample.tangent.z);
  gantry.rotation.y = yaw;
  return gantry;
}

function createDistanceSign(sample, roadWidth, label) {
  const sign = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.1, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x5d6773, flatShading: true })
  );
  post.position.y = 1.05;
  post.castShadow = true;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.85, 0.1),
    new THREE.MeshStandardMaterial({
      map: createCanvasSignTexture([label], '#f4f0e6', '#1b1f26', '#d6362c'),
      roughness: 0.45
    })
  );
  board.position.y = 2.15;
  board.castShadow = true;

  sign.add(post, board);
  sign.position
    .copy(sample.point)
    .addScaledVector(sample.right, roadWidth * 0.5 + 1.85);
  sign.rotation.y = Math.atan2(-sample.tangent.x, -sample.tangent.z);
  return sign;
}

export function buildTrack(trackData) {
  const controlPoints = trackData.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(controlPoints, false, 'centripetal', 0.5);
  const totalLength = curve.getLength();
  const finishDistance = Math.max(100, totalLength - (trackData.finishRunoff ?? 35));

  const sampleCount = 340;
  const samples = [];

  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    const distance = u * totalLength;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, WORLD_UP).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

    samples.push({
      index: i,
      u,
      distance,
      point,
      tangent,
      right,
      up,
      curvature: 0
    });
  }

  for (let i = 0; i < samples.length; i++) {
    const i0 = Math.max(0, i - 2);
    const i1 = Math.min(samples.length - 1, i + 2);
    const s0 = samples[i0];
    const s1 = samples[i1];

    const h0x = s0.tangent.x;
    const h0z = s0.tangent.z;
    const h1x = s1.tangent.x;
    const h1z = s1.tangent.z;
    const len0 = Math.hypot(h0x, h0z) || 1;
    const len1 = Math.hypot(h1x, h1z) || 1;
    const ax = h0x / len0;
    const az = h0z / len0;
    const bx = h1x / len1;
    const bz = h1z / len1;

    const crossY = az * bx - ax * bz;
    const dot = THREE.MathUtils.clamp(ax * bx + az * bz, -1, 1);
    const angle = Math.acos(dot);
    const ds = Math.max(0.01, s1.distance - s0.distance);
    samples[i].curvature = (crossY >= 0 ? 1 : -1) * (angle / ds);
  }

  const group = new THREE.Group();
  group.name = `Track_${trackData.id}`;

  const theme = trackData.theme;
  const halfW = trackData.roadWidth * 0.5;
  const shoulderW = trackData.shoulderWidth;

  // 1. Calzada de asfalto
  const asphaltGeom = buildRibbonGeometry(samples, -halfW, halfW, 0.02);
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: theme.asphalt,
    flatShading: true,
    roughness: 0.9,
    metalness: 0.05
  });
  const asphaltMesh = new THREE.Mesh(asphaltGeom, asphaltMat);
  asphaltMesh.receiveShadow = true;
  group.add(asphaltMesh);

  // 2. Líneas de borde y línea discontinua central
  const markingMat = new THREE.MeshStandardMaterial({
    color: theme.marking,
    flatShading: true,
    roughness: 0.8
  });
  const leftEdgeGeom = buildRibbonGeometry(samples, -halfW + 0.22, -halfW + 0.42, 0.042);
  const rightEdgeGeom = buildRibbonGeometry(samples, halfW - 0.42, halfW - 0.22, 0.042);
  const centerLineGeom = buildDashedCenterLine(samples, 0.12, 0.042);

  const leftEdge = new THREE.Mesh(leftEdgeGeom, markingMat);
  const rightEdge = new THREE.Mesh(rightEdgeGeom, markingMat);
  const centerLine = new THREE.Mesh(centerLineGeom, markingMat);
  leftEdge.receiveShadow = true;
  rightEdge.receiveShadow = true;
  centerLine.receiveShadow = true;
  group.add(leftEdge, rightEdge, centerLine);

  // 3. Arcenes y bordillos rojo/blanco en curvas
  const colRed = new THREE.Color(theme.curbRed);
  const colWhite = new THREE.Color(theme.curbWhite);
  const colShoulder = new THREE.Color(theme.shoulder);

  const shoulderMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.88
  });

  const leftShoulderGeom = buildColoredSegmentStrip(
    samples,
    -halfW - shoulderW,
    -halfW,
    0.015,
    (s, idx) => (Math.abs(s.curvature) > 0.013 ? (idx % 2 === 0 ? colRed : colWhite) : colShoulder)
  );
  const rightShoulderGeom = buildColoredSegmentStrip(
    samples,
    halfW,
    halfW + shoulderW,
    0.015,
    (s, idx) => (Math.abs(s.curvature) > 0.013 ? (idx % 2 === 0 ? colRed : colWhite) : colShoulder)
  );

  const leftShoulder = new THREE.Mesh(leftShoulderGeom, shoulderMat);
  const rightShoulder = new THREE.Mesh(rightShoulderGeom, shoulderMat);
  leftShoulder.receiveShadow = true;
  rightShoulder.receiveShadow = true;
  group.add(leftShoulder, rightShoulder);

  // 4. Terreno low poly de Collserola a ambos lados + base del valle
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.96
  });
  const leftTerrain = new THREE.Mesh(
    buildTerrainSide(samples, -1, halfW + shoulderW, theme),
    terrainMat
  );
  const rightTerrain = new THREE.Mesh(
    buildTerrainSide(samples, 1, halfW + shoulderW, theme),
    terrainMat
  );
  leftTerrain.receiveShadow = true;
  rightTerrain.receiveShadow = true;
  group.add(leftTerrain, rightTerrain);

  const valleyFloor = buildValleyFloor(samples, halfW + shoulderW, theme);
  group.add(valleyFloor);

  // 5. Quitamiedos en curvas exteriores
  const guardrails = buildGuardrails(samples, halfW + shoulderW + 0.25, theme);
  group.add(guardrails);

  // 6. Pinar mediterráneo, rocas y horizonte
  const scenery = buildMediterraneanScenery(samples, halfW + shoulderW, theme);
  group.add(scenery);

  // Helper de muestreo por distancia
  const sampleAtDistance = (dist) => {
    const clamped = THREE.MathUtils.clamp(dist, 0, totalLength);
    const approxIdx = Math.min(
      samples.length - 2,
      Math.max(0, Math.floor((clamped / totalLength) * (samples.length - 1)))
    );

    let idx = approxIdx;
    while (idx < samples.length - 2 && samples[idx + 1].distance < clamped) idx++;
    while (idx > 0 && samples[idx].distance > clamped) idx--;

    const a = samples[idx];
    const b = samples[idx + 1];
    const span = Math.max(0.0001, b.distance - a.distance);
    const t = THREE.MathUtils.clamp((clamped - a.distance) / span, 0, 1);

    return {
      index: idx,
      distance: clamped,
      point: a.point.clone().lerp(b.point, t),
      tangent: a.tangent.clone().lerp(b.tangent, t).normalize(),
      right: a.right.clone().lerp(b.right, t).normalize(),
      up: a.up.clone().lerp(b.up, t).normalize(),
      curvature: THREE.MathUtils.lerp(a.curvature, b.curvature, t)
    };
  };

  // 7. Arcos de salida (delante de la parrilla para enmarcar el horizonte) y meta
  group.add(createGantry(sampleAtDistance(16), trackData.roadWidth, 'BP-1417', 'LA RABASSADA · SALIDA', false));
  group.add(createGantry(sampleAtDistance(finishDistance), trackData.roadWidth, 'META', 'COLLSEROLA · 800 M', true));

  [500, 300, 100].forEach((remaining) => {
    const markerDist = finishDistance - remaining;
    if (markerDist > 30) {
      group.add(createDistanceSign(sampleAtDistance(markerDist), trackData.roadWidth, `${remaining} m`));
    }
  });

  // Proyección continua de una posición 3D sobre la calzada
  const segVec = new THREE.Vector3();
  const relVec = new THREE.Vector3();
  const interpPt = new THREE.Vector3();

  const projectPoint = (pos, hintIndex = null) => {
    let start = 0;
    let end = samples.length - 2;

    if (hintIndex !== null && hintIndex >= 0 && hintIndex < samples.length) {
      start = Math.max(0, hintIndex - 20);
      end = Math.min(samples.length - 2, hintIndex + 25);
    }

    const findBestInRange = (from, to) => {
      let bestIdx = from;
      let bestT = 0;
      let bestDistSq = Infinity;

      for (let i = from; i <= to; i++) {
        const a = samples[i].point;
        const b = samples[i + 1].point;
        segVec.subVectors(b, a);
        const segLenSq = segVec.lengthSq() || 1;
        relVec.subVectors(pos, a);
        const t = THREE.MathUtils.clamp(relVec.dot(segVec) / segLenSq, 0, 1);
        interpPt.copy(a).addScaledVector(segVec, t);
        const dSq = interpPt.distanceToSquared(pos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
          bestT = t;
        }
      }
      return { bestIdx, bestT, bestDistSq };
    };

    let result = findBestInRange(start, end);
    if (hintIndex !== null && result.bestDistSq > (trackData.roadWidth * 2.2) ** 2) {
      result = findBestInRange(0, samples.length - 2);
    }

    const a = samples[result.bestIdx];
    const b = samples[result.bestIdx + 1];
    const t = result.bestT;

    const point = a.point.clone().lerp(b.point, t);
    const tangent = a.tangent.clone().lerp(b.tangent, t).normalize();
    const right = a.right.clone().lerp(b.right, t).normalize();
    const up = a.up.clone().lerp(b.up, t).normalize();
    const distance = THREE.MathUtils.lerp(a.distance, b.distance, t);
    const curvature = THREE.MathUtils.lerp(a.curvature, b.curvature, t);
    const lateralOffset = relVec.subVectors(pos, point).dot(right);

    return {
      index: result.bestIdx,
      distance,
      progress: THREE.MathUtils.clamp(distance / finishDistance, 0, 1),
      point,
      tangent,
      right,
      up,
      curvature,
      lateralOffset
    };
  };

  return {
    id: trackData.id,
    data: trackData,
    group,
    samples,
    totalLength,
    finishDistance,
    roadWidth: trackData.roadWidth,
    shoulderWidth: trackData.shoulderWidth,
    projectPoint,
    sampleAtDistance
  };
}
