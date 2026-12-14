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

function findNearestSampleCoarse(samples, x, z) {
  const step = 4;
  let bestIdx = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < samples.length; i += step) {
    const p = samples[i].point;
    const dx = x - p.x;
    const dz = z - p.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = i;
    }
  }
  const from = Math.max(0, bestIdx - step);
  const to = Math.min(samples.length - 1, bestIdx + step);
  for (let i = from; i <= to; i++) {
    const p = samples[i].point;
    const dx = x - p.x;
    const dz = z - p.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = i;
    }
  }
  const lastIdx = samples.length - 1;
  const lp = samples[lastIdx].point;
  const ldx = x - lp.x;
  const ldz = z - lp.z;
  const ldSq = ldx * ldx + ldz * ldz;
  if (ldSq < bestDistSq) {
    bestDistSq = ldSq;
    bestIdx = lastIdx;
  }
  return { sample: samples[bestIdx], dist: Math.sqrt(bestDistSq) };
}

function createSampleSpatialIndex(samples, cellSize = 45) {
  const cells = new Map();
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i].point;
    const cx = Math.floor(p.x / cellSize);
    const cz = Math.floor(p.z / cellSize);
    const key = `${cx},${cz}`;
    let bucket = cells.get(key);
    if (!bucket) {
      bucket = [];
      cells.set(key, bucket);
    }
    bucket.push(i);
  }

  const maxExactSq = cellSize * cellSize;

  const findNearest = (x, z) => {
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);
    let best = null;
    let bestDistSq = Infinity;

    for (let dxCell = -1; dxCell <= 1; dxCell++) {
      for (let dzCell = -1; dzCell <= 1; dzCell++) {
        const bucket = cells.get(`${cx + dxCell},${cz + dzCell}`);
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) {
          const s = samples[bucket[k]];
          const dx = x - s.point.x;
          const dz = z - s.point.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = s;
          }
        }
      }
    }

    if (best && bestDistSq <= maxExactSq) {
      return { sample: best, dist: Math.sqrt(bestDistSq) };
    }
    return findNearestSampleCoarse(samples, x, z);
  };

  const isClearOfRoad = (x, z, radius) => {
    const radiusSq = radius * radius;
    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);
    const range = Math.max(1, Math.ceil(radius / cellSize));

    for (let dxCell = -range; dxCell <= range; dxCell++) {
      for (let dzCell = -range; dzCell <= range; dzCell++) {
        const bucket = cells.get(`${cx + dxCell},${cz + dzCell}`);
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) {
          const p = samples[bucket[k]].point;
          const dx = x - p.x;
          const dz = z - p.z;
          if (dx * dx + dz * dz < radiusSq) {
            return false;
          }
        }
      }
    }
    return true;
  };

  return { findNearest, isClearOfRoad };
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

function buildDashedCenterLine(samples, halfLineWidth, heightOffset, indexOffset = 0) {
  const positions = [];

  const pushTri = (a, b, c) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < samples.length - 1; i++) {
    if (Math.floor((i + indexOffset) / 2) % 2 !== 0) continue;

    const s0 = samples[i];
    const s1 = samples[i + 1];

    const a0 = s0.point.clone().addScaledVector(s0.right, -halfLineWidth).addScaledVector(s0.up, heightOffset);
    const b0 = s0.point.clone().addScaledVector(s0.right, halfLineWidth).addScaledVector(s0.up, heightOffset);
    const a1 = s1.point.clone().addScaledVector(s1.right, -halfLineWidth).addScaledVector(s1.up, heightOffset);
    const b1 = s1.point.clone().addScaledVector(s1.right, halfLineWidth).addScaledVector(s1.up, heightOffset);

    pushTri(a0, b0, a1);
    pushTri(b0, b1, a1);
  }

  if (positions.length === 0) return null;

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

function buildTerrainSide(samples, sideSign, startOffset, theme, spatialIndex) {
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
        const nearest = spatialIndex.findNearest(p.x, p.z);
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

function buildValleyFloor(samples, clearanceRadius, theme, spatialIndex) {
  // Base continua low poly bajo todo el valle adaptada a la extensión real del tramo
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
  const margin = 240;
  minX -= margin;
  maxX += margin;
  minZ -= margin;
  maxZ += margin;

  const segX = Math.max(24, Math.min(44, Math.round((maxX - minX) / 55)));
  const segZ = Math.max(24, Math.min(44, Math.round((maxZ - minZ) / 55)));

  const grid = [];
  for (let iz = 0; iz <= segZ; iz++) {
    const tz = iz / segZ;
    const z = THREE.MathUtils.lerp(maxZ, minZ, tz);
    const row = [];
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      const x = THREE.MathUtils.lerp(minX, maxX, tx);
      const nearest = spatialIndex.findNearest(x, z);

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

  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.name = 'ValleyFloor';
  return mesh;
}

function buildGuardrailsIntoChunks(samples, edgeOffset, theme, chunks, chunkSamples) {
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

  const spansByChunk = Array.from({ length: chunks.length }, () => []);
  for (const span of spans) {
    const chunkIdx = Math.min(
      chunks.length - 1,
      Math.floor(((span.start + span.end) * 0.5) / chunkSamples)
    );
    spansByChunk[chunkIdx].push(span);
    const chunk = chunks[chunkIdx];
    chunk.userData.startDist = Math.min(chunk.userData.startDist, samples[span.start].distance);
    chunk.userData.endDist = Math.max(chunk.userData.endDist, samples[span.end].distance);
  }

  const railMat = new THREE.MeshStandardMaterial({
    color: theme.guardrail,
    flatShading: true,
    roughness: 0.45,
    metalness: 0.45,
    side: THREE.DoubleSide
  });
  const postGeom = new THREE.BoxGeometry(0.14, 0.78, 0.14);
  const postMat = new THREE.MeshStandardMaterial({
    color: theme.guardrailPost,
    flatShading: true,
    roughness: 0.65,
    metalness: 0.35
  });
  const panelGeom = new THREE.BoxGeometry(0.55, 0.42, 0.08);
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0xe6392e,
    emissive: 0x3b0b07,
    flatShading: true,
    roughness: 0.4
  });

  const dummy = new THREE.Object3D();

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    const chunkSpans = spansByChunk[cIdx];
    if (chunkSpans.length === 0) continue;

    const chunk = chunks[cIdx];
    const railPositions = [];
    const railIndices = [];
    const postMatrices = [];
    const chevronMatrices = [];
    let vertexCursor = 0;

    for (const span of chunkSpans) {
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
            railIndices.push(a, b, d, b, e, d);
            railIndices.push(b, c, e, c, f, e);
          } else {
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
      const railMesh = new THREE.Mesh(nonIndexed, railMat);
      railMesh.castShadow = false;
      railMesh.receiveShadow = true;
      chunk.add(railMesh);
      chunk.userData.shadowCasters.push(railMesh);
    }

    if (postMatrices.length > 0) {
      const posts = new THREE.InstancedMesh(postGeom, postMat, postMatrices.length);
      postMatrices.forEach((m, idx) => posts.setMatrixAt(idx, m));
      posts.castShadow = false;
      posts.receiveShadow = true;
      chunk.add(posts);
      chunk.userData.shadowCasters.push(posts);
    }

    if (chevronMatrices.length > 0) {
      const chevrons = new THREE.InstancedMesh(panelGeom, panelMat, chevronMatrices.length);
      chevronMatrices.forEach((m, idx) => chevrons.setMatrixAt(idx, m));
      chevrons.castShadow = false;
      chunk.add(chevrons);
    }
  }
}

function buildMediterraneanScenery(samples, clearanceRadius, theme, spatialIndex, totalLength, chunks, chunkSamples) {
  const rand = mulberry32(1417);

  const treePlacementsByChunk = Array.from({ length: chunks.length }, () => []);
  const rockPlacementsByChunk = Array.from({ length: chunks.length }, () => []);
  let treeCount = 0;
  let rockCount = 0;

  const stride = Math.max(1, Math.round(samples.length / 550));
  const maxTrees = Math.max(260, Math.min(1100, Math.round(totalLength * 0.16)));
  const maxRocks = Math.max(90, Math.min(350, Math.round(totalLength * 0.05)));

  for (let i = 4; i < samples.length - 4; i += stride) {
    const s = samples[i];
    const chunkIdx = Math.min(chunks.length - 1, Math.floor(i / chunkSamples));

    for (let attempt = 0; attempt < 2; attempt++) {
      const side = rand() > 0.46 ? 1 : -1;
      const distOut = clearanceRadius + 4.0 + rand() * 30;
      const x = s.point.x + s.right.x * side * distOut + (rand() - 0.5) * 4;
      const z = s.point.z + s.right.z * side * distOut + (rand() - 0.5) * 4;

      if (!spatialIndex.isClearOfRoad(x, z, clearanceRadius + 2.8)) continue;

      const nearest = spatialIndex.findNearest(x, z);
      const slopeBias = side < 0 ? Math.min(2.0, distOut * 0.07) : -distOut * 0.05;
      const bandDrop = distOut < 11 ? 0.2 : distOut < 22 ? -0.9 : -4.5;
      const y = nearest.sample.point.y + bandDrop + slopeBias + terrainNoise(x, z) * 1.1;

      if (rand() < 0.76 && treeCount < maxTrees) {
        treePlacementsByChunk[chunkIdx].push({
          x,
          y,
          z,
          scale: 0.78 + rand() * 0.68,
          rotY: rand() * Math.PI * 2,
          variant: rand() > 0.5 ? 1 : 0
        });
        treeCount++;
      } else if (rockCount < maxRocks) {
        rockPlacementsByChunk[chunkIdx].push({
          x,
          y: y + 0.05,
          z,
          sx: 0.65 + rand() * 1.2,
          sy: 0.45 + rand() * 0.75,
          sz: 0.65 + rand() * 1.1,
          rotY: rand() * Math.PI * 2,
          rotX: (rand() - 0.5) * 0.4
        });
        rockCount++;
      }
    }
  }

  const trunkGeom = new THREE.CylinderGeometry(0.18, 0.3, 2.6, 5, 1, true);
  trunkGeom.translate(0, 1.0, 0);
  const trunkMat = new THREE.MeshLambertMaterial({
    color: theme.trunk,
    flatShading: true
  });

  const canopyLowerGeom = new THREE.ConeGeometry(1.75, 2.1, 5);
  canopyLowerGeom.translate(0, 2.8, 0);
  const canopyLowerMat = new THREE.MeshLambertMaterial({
    color: theme.pineDark,
    flatShading: true
  });

  const canopyTopGeom = new THREE.IcosahedronGeometry(1.45, 0);
  canopyTopGeom.scale(1.25, 0.52, 1.25);
  canopyTopGeom.translate(0, 3.85, 0);
  const canopyTopMat = new THREE.MeshLambertMaterial({
    color: theme.pineLight,
    flatShading: true
  });

  const rockGeom = new THREE.OctahedronGeometry(0.95, 0);
  const rockMat = new THREE.MeshLambertMaterial({
    color: theme.rock,
    flatShading: true
  });

  const dummy = new THREE.Object3D();

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    const chunk = chunks[cIdx];
    const trees = treePlacementsByChunk[cIdx];
    const rocksList = rockPlacementsByChunk[cIdx];

    if (trees.length > 0) {
      const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, trees.length);
      const canopiesA = new THREE.InstancedMesh(canopyLowerGeom, canopyLowerMat, trees.length);
      const canopiesB = new THREE.InstancedMesh(canopyTopGeom, canopyTopMat, trees.length);

      trees.forEach((t, idx) => {
        dummy.position.set(t.x, t.y - 0.4, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.scale, t.scale * (0.9 + t.variant * 0.18), t.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);
        canopiesA.setMatrixAt(idx, dummy.matrix);
        canopiesB.setMatrixAt(idx, dummy.matrix);
      });

      trunks.castShadow = false;
      trunks.receiveShadow = false;
      canopiesA.castShadow = false;
      canopiesB.castShadow = false;
      canopiesA.receiveShadow = true;
      canopiesB.receiveShadow = true;

      chunk.add(trunks, canopiesA, canopiesB);
      chunk.userData.shadowCasters.push(canopiesA, canopiesB);
    }

    if (rocksList.length > 0) {
      const rocks = new THREE.InstancedMesh(rockGeom, rockMat, rocksList.length);
      rocksList.forEach((r, idx) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(r.rotX, r.rotY, 0);
        dummy.scale.set(r.sx, r.sy, r.sz);
        dummy.updateMatrix();
        rocks.setMatrixAt(idx, dummy.matrix);
      });
      rocks.castShadow = false;
      rocks.receiveShadow = true;
      chunk.add(rocks);
    }
  }

  // Siluetas de montañas lejanas (Collserola / Montserrat) bien alejadas de la calzada
  const distantMountains = new THREE.Group();
  distantMountains.name = 'DistantMountains';
  const mountainMat = new THREE.MeshLambertMaterial({
    color: 0x6f848f,
    flatShading: true
  });
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumY = 0;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i].point;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    sumY += p.y;
  }
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;
  const avgY = sumY / samples.length;
  const trackRadius = Math.hypot(maxX - minX, maxZ - minZ) * 0.5;

  for (let m = 0; m < 10; m++) {
    const angle = (m / 10) * Math.PI * 2 + 0.2;
    const dist = trackRadius + 280 + (m % 3) * 90;
    const height = 72 + (m % 4) * 24;
    const radius = 95 + (m % 3) * 30;
    const peakGeom = new THREE.ConeGeometry(radius, height, 5);
    const peak = new THREE.Mesh(peakGeom, mountainMat);
    peak.position.set(
      midX + Math.cos(angle) * dist,
      avgY + height * 0.22 - 8,
      midZ + Math.sin(angle) * dist
    );
    peak.rotation.y = m * 0.7;
    peak.castShadow = false;
    peak.receiveShadow = false;
    distantMountains.add(peak);
  }

  return distantMountains;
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
  curve.arcLengthDivisions = Math.max(400, controlPoints.length * 4);
  const totalLength = curve.getLength();
  const finishDistance = Math.max(100, totalLength - (trackData.finishRunoff ?? 35));

  const sampleCount = Math.max(340, Math.min(2000, Math.round(totalLength / 3.5)));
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
  const CHUNK_SAMPLES = 96;
  const spatialIndex = createSampleSpatialIndex(samples, 45);

  // Materiales Lambert ligeros compartidos para toda la geometría low-poly estática
  const asphaltMat = new THREE.MeshLambertMaterial({
    color: theme.asphalt,
    flatShading: true
  });
  const markingMat = new THREE.MeshLambertMaterial({
    color: theme.marking,
    flatShading: true
  });
  const shoulderMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });
  const terrainMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });

  const colRed = new THREE.Color(theme.curbRed);
  const colWhite = new THREE.Color(theme.curbWhite);
  const colShoulder = new THREE.Color(theme.shoulder);

  // 1-4. Chunks de calzada, líneas, arcenes/bordillos y faldas laterales (~335 m por chunk)
  const chunks = [];
  for (let startIdx = 0; startIdx < samples.length - 1; startIdx += CHUNK_SAMPLES) {
    const endIdx = Math.min(samples.length - 1, startIdx + CHUNK_SAMPLES);
    const chunkSamples = samples.slice(startIdx, endIdx + 1);

    const chunkGroup = new THREE.Group();
    chunkGroup.name = `TrackChunk_${chunks.length}`;
    chunkGroup.userData = {
      startDist: samples[startIdx].distance,
      endDist: samples[endIdx].distance,
      shadowCasters: []
    };

    const asphaltMesh = new THREE.Mesh(
      buildRibbonGeometry(chunkSamples, -halfW, halfW, 0.02),
      asphaltMat
    );
    asphaltMesh.receiveShadow = true;
    chunkGroup.add(asphaltMesh);

    const leftEdge = new THREE.Mesh(
      buildRibbonGeometry(chunkSamples, -halfW + 0.22, -halfW + 0.42, 0.042),
      markingMat
    );
    const rightEdge = new THREE.Mesh(
      buildRibbonGeometry(chunkSamples, halfW - 0.42, halfW - 0.22, 0.042),
      markingMat
    );
    leftEdge.receiveShadow = true;
    rightEdge.receiveShadow = true;
    chunkGroup.add(leftEdge, rightEdge);

    const centerLineGeom = buildDashedCenterLine(chunkSamples, 0.12, 0.042, startIdx);
    if (centerLineGeom) {
      const centerLine = new THREE.Mesh(centerLineGeom, markingMat);
      centerLine.receiveShadow = true;
      chunkGroup.add(centerLine);
    }

    const leftShoulder = new THREE.Mesh(
      buildColoredSegmentStrip(
        chunkSamples,
        -halfW - shoulderW,
        -halfW,
        0.015,
        (s, idx) =>
          Math.abs(s.curvature) > 0.013
            ? (startIdx + idx) % 2 === 0
              ? colRed
              : colWhite
            : colShoulder
      ),
      shoulderMat
    );
    const rightShoulder = new THREE.Mesh(
      buildColoredSegmentStrip(
        chunkSamples,
        halfW,
        halfW + shoulderW,
        0.015,
        (s, idx) =>
          Math.abs(s.curvature) > 0.013
            ? (startIdx + idx) % 2 === 0
              ? colRed
              : colWhite
            : colShoulder
      ),
      shoulderMat
    );
    leftShoulder.receiveShadow = true;
    rightShoulder.receiveShadow = true;
    chunkGroup.add(leftShoulder, rightShoulder);

    const leftTerrain = new THREE.Mesh(
      buildTerrainSide(chunkSamples, -1, halfW + shoulderW, theme, spatialIndex),
      terrainMat
    );
    const rightTerrain = new THREE.Mesh(
      buildTerrainSide(chunkSamples, 1, halfW + shoulderW, theme, spatialIndex),
      terrainMat
    );
    leftTerrain.receiveShadow = true;
    rightTerrain.receiveShadow = true;
    chunkGroup.add(leftTerrain, rightTerrain);

    chunks.push(chunkGroup);
    group.add(chunkGroup);
  }

  const valleyFloor = buildValleyFloor(samples, halfW + shoulderW, theme, spatialIndex);
  group.add(valleyFloor);

  // 5. Quitamiedos en curvas exteriores agrupados por chunk
  buildGuardrailsIntoChunks(samples, halfW + shoulderW + 0.25, theme, chunks, CHUNK_SAMPLES);

  // 6. Pinar mediterráneo y rocas por chunk + montañas lejanas
  const distantMountains = buildMediterraneanScenery(
    samples,
    halfW + shoulderW,
    theme,
    spatialIndex,
    totalLength,
    chunks,
    CHUNK_SAMPLES
  );
  group.add(distantMountains);

  let lastVisBucket = -1;
  const updateVisibility = (carDistance) => {
    const bucket = Math.floor(carDistance / 15);
    if (bucket === lastVisBucket) return;
    lastVisBucket = bucket;

    const minVisible = carDistance - 110;
    const maxVisible = carDistance + 450;
    const minShadow = carDistance - 65;
    const maxShadow = carDistance + 70;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const { startDist, endDist, shadowCasters } = chunk.userData;
      const isVisible = endDist >= minVisible && startDist <= maxVisible;
      chunk.visible = isVisible;

      const castsShadow = isVisible && endDist >= minShadow && startDist <= maxShadow;
      for (let j = 0; j < shadowCasters.length; j++) {
        shadowCasters[j].castShadow = castsShadow;
      }
    }
  };
  updateVisibility(0);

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
  const finishLabel =
    finishDistance >= 1000
      ? `${(finishDistance / 1000).toFixed(1)} KM`
      : `${Math.round(finishDistance)} M`;
  group.add(
    createGantry(
      sampleAtDistance(16),
      trackData.roadWidth,
      trackData.code || 'BP-1417',
      `${(trackData.name || 'LA RABASSADA').toUpperCase()} · SALIDA`,
      false
    )
  );
  group.add(
    createGantry(
      sampleAtDistance(finishDistance),
      trackData.roadWidth,
      'META',
      `COLLSEROLA · ${finishLabel}`,
      true
    )
  );

  [3000, 2000, 1000, 500, 300, 100].forEach((remaining) => {
    const markerDist = finishDistance - remaining;
    if (markerDist > 30) {
      const label = remaining >= 1000 ? `${remaining / 1000} km` : `${remaining} m`;
      group.add(createDistanceSign(sampleAtDistance(markerDist), trackData.roadWidth, label));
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
    sampleAtDistance,
    updateVisibility
  };
}
