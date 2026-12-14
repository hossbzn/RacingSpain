import * as THREE from 'three';
import { buildGasStation, buildMirador, buildRoadSignage } from './arrabassadaLandmarks.js';
import { buildBarcelonaBackdrop } from './barcelonaBackdrop.js';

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
      pushTri(a0, b0, a1, col);
      pushTri(b0, b1, a1, col);
    } else {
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

function buildTerrainSide(
  chunkSamples,
  allSamples,
  sideSign,
  startOffset,
  theme,
  spatialIndex,
  zones
) {
  const bands = [
    { dist: 0.0, drop: -0.05 },
    { dist: 2.8, drop: -0.5 },
    { dist: 7.0, drop: 0.45 },
    { dist: 12.0, drop: -1.2 },
    { dist: 17.5, drop: -5.8 }
  ];

  const cols = bands.length;
  const rows = chunkSamples.length;
  const gridPoints = [];
  const clearanceMargin = startOffset + 2.5;

  for (let r = 0; r < rows; r++) {
    const s = chunkSamples[r];
    const inMirador = zones.isMirador(s.distance, sideSign);
    const inGas = zones.isGas(s.distance, sideSign);
    const rowPts = [];

    for (let c = 0; c < cols; c++) {
      const band = bands[c];
      let bandDist = band.dist;
      if (inMirador && c >= 1) {
        bandDist = 3.8 + band.dist * 0.9;
      }

      const lateral = sideSign * (startOffset + bandDist);
      const p = s.point.clone().addScaledVector(s.right, lateral);

      if (c === 0) {
        p.y += inGas ? -0.35 : band.drop;
      } else if (inGas) {
        // Dejar libre la plataforma plana bajo la gasolinera
        p.y -= c >= 3 ? 3.5 : 0.42;
      } else if (inMirador) {
        // Caída abrupta tras el murete del mirador para abrir la vista a Barcelona y el mar
        const miradorDrops = [-0.05, -2.4, -6.8, -14.5, -25.0];
        p.y += miradorDrops[c] + terrainNoise(p.x, p.z) * 0.4;
      } else {
        const cutBoost = sideSign < 0 && s.curvature < -0.008 ? 1.4 : 0;
        const slopeBias =
          sideSign < 0
            ? Math.min(2.6, band.dist * 0.095) + cutBoost * (c >= 2 ? 0.8 : 0.2)
            : -band.dist * 0.06;
        p.y += band.drop + slopeBias + terrainNoise(p.x, p.z) * (0.45 + c * 0.38);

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

  const pickColor = (p, cIndex, s) => {
    if (cIndex === 0) return colSoil;
    const n = terrainNoise(p.x * 1.4, p.z * 1.4);
    const isSteepCut = sideSign < 0 && Math.abs(s.curvature) > 0.015;
    if ((cIndex >= 2 && n > 0.95) || (isSteepCut && cIndex >= 1 && n > 0.45)) return colRock;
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

      const colA = pickColor(p00, c, chunkSamples[r]);
      const colB = pickColor(p11, c + 1, chunkSamples[r + 1]);

      if (sideSign > 0) {
        pushTri(p00, p01, p10, colA);
        pushTri(p01, p11, p10, colB);
      } else {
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

      const distOut = Math.max(0, nearest.dist - (clearanceRadius + 6));
      const hill = Math.min(18, distOut * 0.085) + terrainNoise(x * 0.65, z * 0.65) * 2.2;
      let y = nearest.sample.point.y - 6.5 + (distOut > 12 ? hill - 4 : -2);

      // Hacer caer la ladera sur/sureste hacia la llanura de Barcelona (-84 m) para despejar vistas al mar
      const southDrop = Math.max(0, z - (nearest.sample.point.z + 45)) * 0.38;
      const eastDrop = Math.max(0, x - (nearest.sample.point.x + 65)) * 0.30;
      const coastalDrop = southDrop + eastDrop;
      if (coastalDrop > 0) {
        y = Math.max(-84, y - coastalDrop);
      }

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

function buildGuardrailsIntoChunks(samples, edgeOffset, theme, chunks, chunkSamples, zones) {
  const activeFlags = samples.map((s) => {
    if (Math.abs(s.curvature) <= 0.011) return 0;
    const outerSide = Math.sign(s.curvature);
    if (zones.isMirador(s.distance, outerSide) || zones.isGas(s.distance, outerSide)) {
      return 0;
    }
    return outerSide;
  });

  for (let i = 1; i < activeFlags.length - 4; i++) {
    if (activeFlags[i] !== 0) {
      for (let gap = 1; gap <= 3; gap++) {
        if (i + gap + 1 < activeFlags.length && activeFlags[i + gap + 1] === activeFlags[i]) {
          for (let k = 1; k <= gap; k++) {
            const sk = samples[i + k];
            if (!zones.isMirador(sk.distance, activeFlags[i]) && !zones.isGas(sk.distance, activeFlags[i])) {
              activeFlags[i + k] = activeFlags[i];
            }
          }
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

/**
 * Muros de contención de piedra en tramos de ladera y talud (Collserola), manteniendo despejada la cámara.
 */
function buildRetainingWallsIntoChunks(samples, wallOffset, theme, chunks, chunkSamples, zones) {
  const wallFlags = samples.map((s) => {
    const side = -1;
    if (zones.isMirador(s.distance, side) || zones.isGas(s.distance, side)) return false;
    // En zonas de corte de montaña o tramos tempranos de subida
    return s.curvature < -0.008 || (s.distance > 90 && s.distance < 340) || (s.distance > 1950 && s.distance < 2280);
  });

  const spans = [];
  let current = null;
  for (let i = 0; i < wallFlags.length; i++) {
    if (wallFlags[i]) {
      if (!current) current = { start: i, end: i };
      else current.end = i;
    } else {
      if (current && current.end - current.start >= 6) spans.push(current);
      current = null;
    }
  }
  if (current && current.end - current.start >= 6) spans.push(current);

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

  const colStone = new THREE.Color(theme.stoneWall || 0x998e7d);
  const colDark = new THREE.Color(theme.stoneDark || 0x7b7162);
  const colCap = new THREE.Color(theme.stoneCap || 0xbcb19f);
  const wallMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    const chunkSpans = spansByChunk[cIdx];
    if (chunkSpans.length === 0) continue;

    const positions = [];
    const colors = [];

    const pushTri = (a, b, c, col) => {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
    };

    for (const span of chunkSpans) {
      for (let i = span.start; i < span.end; i++) {
        const s0 = samples[i];
        const s1 = samples[i + 1];

        const h = 2.05;
        const base0 = s0.point.clone().addScaledVector(s0.right, -wallOffset).addScaledVector(s0.up, -0.35);
        const top0 = s0.point.clone().addScaledVector(s0.right, -(wallOffset + 0.55)).addScaledVector(s0.up, h);
        const back0 = s0.point.clone().addScaledVector(s0.right, -(wallOffset + 1.45)).addScaledVector(s0.up, h);

        const base1 = s1.point.clone().addScaledVector(s1.right, -wallOffset).addScaledVector(s1.up, -0.35);
        const top1 = s1.point.clone().addScaledVector(s1.right, -(wallOffset + 0.55)).addScaledVector(s1.up, h);
        const back1 = s1.point.clone().addScaledVector(s1.right, -(wallOffset + 1.45)).addScaledVector(s1.up, h);

        const faceCol = i % 2 === 0 ? colStone : colDark;
        // Cara frontal inclinada hacia el carril (+right)
        pushTri(base0, base1, top0, faceCol);
        pushTri(top0, base1, top1, faceCol);
        // Coronación superior (+up)
        pushTri(top0, top1, back0, colCap);
        pushTri(back0, top1, back1, colCap);
      }
    }

    if (positions.length > 0) {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geom.computeVertexNormals();

      const mesh = new THREE.Mesh(geom, wallMat);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      chunks[cIdx].add(mesh);
    }
  }
}

/**
 * Bosque mediterráneo de Collserola (pinos + encinas con variación tonal) respetando miradores, gasolinera y curvas.
 */
function buildCollserolaForest(
  samples,
  clearanceRadius,
  theme,
  spatialIndex,
  totalLength,
  chunks,
  chunkSamples,
  zones
) {
  const rand = mulberry32(1417);

  const pinePlacementsByChunk = Array.from({ length: chunks.length }, () => []);
  const oakPlacementsByChunk = Array.from({ length: chunks.length }, () => []);
  const rockPlacementsByChunk = Array.from({ length: chunks.length }, () => []);
  let treeCount = 0;
  let rockCount = 0;

  const stride = Math.max(1, Math.round(samples.length / 560));
  const maxTrees = Math.max(260, Math.min(1150, Math.round(totalLength * 0.17)));
  const maxRocks = Math.max(90, Math.min(350, Math.round(totalLength * 0.055)));

  for (let i = 4; i < samples.length - 4; i += stride) {
    const s = samples[i];
    const chunkIdx = Math.min(chunks.length - 1, Math.floor(i / chunkSamples));

    for (let attempt = 0; attempt < 2; attempt++) {
      const side = rand() > 0.46 ? 1 : -1;
      // En curvas cerradas, despejar más el interior para mantener visibilidad limpia en apaisado
      const isInnerTightCurve =
        Math.abs(s.curvature) > 0.016 && Math.sign(s.curvature) === -side;
      const curveSightMargin = isInnerTightCurve ? 6.5 : 2.8;

      const distOut = clearanceRadius + 4.2 + (isInnerTightCurve ? 4.0 : 0) + rand() * 32;
      const x = s.point.x + s.right.x * side * distOut + (rand() - 0.5) * 4;
      const z = s.point.z + s.right.z * side * distOut + (rand() - 0.5) * 4;

      if (!spatialIndex.isClearOfRoad(x, z, clearanceRadius + curveSightMargin)) continue;
      if (zones.isPointBlocked(x, z)) continue;

      const nearest = spatialIndex.findNearest(x, z);
      const ns = nearest.sample;
      const actualSide =
        (x - ns.point.x) * ns.right.x + (z - ns.point.z) * ns.right.z >= 0 ? 1 : -1;
      if (zones.isMirador(ns.distance, actualSide)) continue;
      const dShoulder = Math.max(0, nearest.dist - clearanceRadius);
      // Coincidir con las bandas exactas de buildTerrainSide ([0->-0.05, 2.8->-0.5, 7->0.45, 12->-1.2, 17.5->-5.8])
      let bandDrop;
      if (dShoulder <= 2.8) {
        bandDrop = THREE.MathUtils.lerp(-0.05, -0.5, dShoulder / 2.8);
      } else if (dShoulder <= 7.0) {
        bandDrop = THREE.MathUtils.lerp(-0.5, 0.45, (dShoulder - 2.8) / 4.2);
      } else if (dShoulder <= 12.0) {
        bandDrop = THREE.MathUtils.lerp(0.45, -1.2, (dShoulder - 7.0) / 5.0);
      } else if (dShoulder <= 17.5) {
        bandDrop = THREE.MathUtils.lerp(-1.2, -5.8, (dShoulder - 12.0) / 5.5);
      } else {
        bandDrop = -6.5 + Math.min(2.0, (dShoulder - 17.5) * 0.06);
      }
      const slopeBias =
        dShoulder <= 17.5
          ? side < 0
            ? Math.min(2.4, dShoulder * 0.09)
            : -dShoulder * 0.055
          : -1.5;
      const y = nearest.sample.point.y + bandDrop + slopeBias + terrainNoise(x, z) * 0.75;

      if (rand() < 0.78 && treeCount < maxTrees) {
        const entry = {
          x,
          y,
          z,
          scale: 0.78 + rand() * 0.72,
          rotY: rand() * Math.PI * 2,
          tone: rand(),
          variant: rand() > 0.5 ? 1 : 0
        };
        if (rand() < 0.62) {
          pinePlacementsByChunk[chunkIdx].push(entry);
        } else {
          oakPlacementsByChunk[chunkIdx].push(entry);
        }
        treeCount++;
      } else if (rockCount < maxRocks) {
        rockPlacementsByChunk[chunkIdx].push({
          x,
          y: y - 0.28,
          z,
          sx: 0.65 + rand() * 1.25,
          sy: 0.45 + rand() * 0.80,
          sz: 0.65 + rand() * 1.15,
          rotY: rand() * Math.PI * 2,
          rotX: (rand() - 0.5) * 0.4
        });
        rockCount++;
      }
    }
  }

  // Geometrías compartidas de Pino mediterráneo (copa parasol)
  const trunkGeom = new THREE.CylinderGeometry(0.18, 0.3, 2.6, 5, 1, true);
  trunkGeom.translate(0, 1.0, 0);
  const trunkMat = new THREE.MeshLambertMaterial({
    color: theme.trunk,
    flatShading: true
  });

  const pineLowerGeom = new THREE.ConeGeometry(1.75, 2.1, 5);
  pineLowerGeom.translate(0, 2.8, 0);
  const pineTopGeom = new THREE.IcosahedronGeometry(1.45, 0);
  pineTopGeom.scale(1.25, 0.52, 1.25);
  pineTopGeom.translate(0, 3.85, 0);

  // Geometrías compartidas de Encina mediterránea (tronco robusto y copa densa redondeada)
  const oakTrunkGeom = new THREE.CylinderGeometry(0.24, 0.36, 1.9, 5, 1, true);
  oakTrunkGeom.translate(0, 0.75, 0);
  const oakCrownGeom = new THREE.DodecahedronGeometry(1.65, 0);
  oakCrownGeom.scale(1.22, 0.88, 1.18);
  oakCrownGeom.translate(0, 2.35, 0);

  const canopyColorMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true
  });

  const rockGeom = new THREE.OctahedronGeometry(0.95, 0);
  const rockMat = new THREE.MeshLambertMaterial({
    color: theme.rock,
    flatShading: true
  });

  const colPineDark = new THREE.Color(theme.pineDark);
  const colPineLight = new THREE.Color(theme.pineLight);
  const colPineWarm = new THREE.Color(theme.pineWarm || 0x5c8040);
  const colOakDark = new THREE.Color(theme.holmOakDark || 0x294425);
  const colOakLight = new THREE.Color(theme.holmOakLight || 0x456b38);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    const chunk = chunks[cIdx];
    const pines = pinePlacementsByChunk[cIdx];
    const oaks = oakPlacementsByChunk[cIdx];
    const rocksList = rockPlacementsByChunk[cIdx];

    if (pines.length > 0) {
      const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, pines.length);
      const canopiesA = new THREE.InstancedMesh(pineLowerGeom, canopyColorMat, pines.length);
      const canopiesB = new THREE.InstancedMesh(pineTopGeom, canopyColorMat, pines.length);

      pines.forEach((t, idx) => {
        dummy.position.set(t.x, t.y - 0.4, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.scale, t.scale * (0.92 + t.variant * 0.2), t.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);
        canopiesA.setMatrixAt(idx, dummy.matrix);
        canopiesB.setMatrixAt(idx, dummy.matrix);

        tmpColor.copy(colPineDark).lerp(colPineLight, t.tone * 0.45);
        canopiesA.setColorAt(idx, tmpColor);

        tmpColor.copy(colPineLight).lerp(colPineWarm, t.tone);
        canopiesB.setColorAt(idx, tmpColor);
      });

      trunks.castShadow = false;
      canopiesA.castShadow = false;
      canopiesB.castShadow = false;
      canopiesA.receiveShadow = true;
      canopiesB.receiveShadow = true;
      if (canopiesA.instanceColor) canopiesA.instanceColor.needsUpdate = true;
      if (canopiesB.instanceColor) canopiesB.instanceColor.needsUpdate = true;

      chunk.add(trunks, canopiesA, canopiesB);
      chunk.userData.shadowCasters.push(canopiesA, canopiesB);
    }

    if (oaks.length > 0) {
      const oakTrunks = new THREE.InstancedMesh(oakTrunkGeom, trunkMat, oaks.length);
      const oakCrowns = new THREE.InstancedMesh(oakCrownGeom, canopyColorMat, oaks.length);

      oaks.forEach((t, idx) => {
        dummy.position.set(t.x, t.y - 0.35, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        const s = t.scale * 0.92;
        dummy.scale.set(s * (1 + t.variant * 0.12), s, s * (1 + (1 - t.variant) * 0.12));
        dummy.updateMatrix();
        oakTrunks.setMatrixAt(idx, dummy.matrix);
        oakCrowns.setMatrixAt(idx, dummy.matrix);

        tmpColor.copy(colOakDark).lerp(colOakLight, t.tone);
        oakCrowns.setColorAt(idx, tmpColor);
      });

      oakTrunks.castShadow = false;
      oakCrowns.castShadow = false;
      oakCrowns.receiveShadow = true;
      if (oakCrowns.instanceColor) oakCrowns.instanceColor.needsUpdate = true;

      chunk.add(oakTrunks, oakCrowns);
      chunk.userData.shadowCasters.push(oakCrowns);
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

  // Zonas especiales de Gasolinera Meroil y Miradores para abrir vistas y evitar árboles/quitamiedos
  const gasCfg = trackData.landmarks?.gasStation || null;
  const gasSample = gasCfg ? sampleAtDistance(gasCfg.distance) : null;
  const viewpointsCfg = trackData.landmarks?.viewpoints || [];
  const vpAnchors = viewpointsCfg.map((vp) => ({
    cfg: vp,
    start: vp.distance - (vp.spanBefore ?? 55),
    end: vp.distance + (vp.spanAfter ?? 65),
    sample: sampleAtDistance(vp.distance)
  }));

  const zones = {
    isMirador(dist, side) {
      return vpAnchors.some((vp) => vp.cfg.side === side && dist >= vp.start && dist <= vp.end);
    },
    isGas(dist, side) {
      return Boolean(
        gasCfg && gasCfg.side === side && Math.abs(dist - gasCfg.distance) <= 25
      );
    },
    isPointBlocked(x, z) {
      if (gasSample) {
        const dx = x - gasSample.point.x;
        const dz = z - gasSample.point.z;
        if (dx * dx + dz * dz < 39 * 39) return true;
      }
      for (const vp of vpAnchors) {
        const s = vp.sample;
        const dx = x - s.point.x;
        const dz = z - s.point.z;
        const outDot = (dx * s.right.x + dz * s.right.z) * vp.cfg.side;
        const tanDist = Math.abs(dx * s.tangent.x + dz * s.tangent.z);
        // Cono despejado de 155 m hacia el exterior del mirador para ver Barcelona y el mar
        if (outDot > -16 && outDot < 155 && tanDist < 105) {
          return true;
        }
      }
      return false;
    }
  };

  const group = new THREE.Group();
  group.name = `Track_${trackData.id}`;

  const theme = trackData.theme;
  const halfW = trackData.roadWidth * 0.5;
  const shoulderW = trackData.shoulderWidth;
  const CHUNK_SAMPLES = 96;
  const spatialIndex = createSampleSpatialIndex(samples, 45);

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

  // 1-4. Chunks de calzada, líneas, arcenes/bordillos y faldas laterales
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
      buildTerrainSide(chunkSamples, samples, -1, halfW + shoulderW, theme, spatialIndex, zones),
      terrainMat
    );
    const rightTerrain = new THREE.Mesh(
      buildTerrainSide(chunkSamples, samples, 1, halfW + shoulderW, theme, spatialIndex, zones),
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

  // 5. Quitamiedos en curvas exteriores y muros de contención en ladera
  buildGuardrailsIntoChunks(samples, halfW + shoulderW + 0.25, theme, chunks, CHUNK_SAMPLES, zones);
  buildRetainingWallsIntoChunks(samples, halfW + shoulderW + 0.35, theme, chunks, CHUNK_SAMPLES, zones);

  // 6. Bosque de Collserola (pinos + encinas) y rocas
  buildCollserolaForest(
    samples,
    halfW + shoulderW,
    theme,
    spatialIndex,
    totalLength,
    chunks,
    CHUNK_SAMPLES,
    zones
  );

  // 7. Gasolinera Meroil L'Arrabassada y Miradores panorámicos integrados por chunk
  const sectors = [];
  if (gasCfg && gasSample) {
    const gasChunkIdx = Math.min(chunks.length - 1, Math.floor(gasSample.index / CHUNK_SAMPLES));
    const gasGroup = buildGasStation(gasSample, trackData.roadWidth, shoulderW, gasCfg);
    chunks[gasChunkIdx].add(gasGroup);
    chunks[gasChunkIdx].userData.startDist = Math.min(
      chunks[gasChunkIdx].userData.startDist,
      gasCfg.distance - 30
    );
    chunks[gasChunkIdx].userData.endDist = Math.max(
      chunks[gasChunkIdx].userData.endDist,
      gasCfg.distance + 30
    );
    if (gasCfg.sectorId) {
      sectors.push({
        id: gasCfg.sectorId,
        name: gasCfg.name,
        label: gasCfg.sectorLabel,
        distance: gasCfg.distance
      });
    }
  }

  for (const vp of vpAnchors) {
    const vpChunkIdx = Math.min(chunks.length - 1, Math.floor(vp.sample.index / CHUNK_SAMPLES));
    const miradorGroup = buildMirador(samples, trackData.roadWidth, shoulderW, vp.cfg, theme);
    chunks[vpChunkIdx].add(miradorGroup);
    chunks[vpChunkIdx].userData.startDist = Math.min(chunks[vpChunkIdx].userData.startDist, vp.start);
    chunks[vpChunkIdx].userData.endDist = Math.max(chunks[vpChunkIdx].userData.endDist, vp.end);

    if (vp.cfg.sectorId) {
      sectors.push({
        id: vp.cfg.sectorId,
        name: vp.cfg.name,
        label: vp.cfg.sectorLabel,
        distance: vp.cfg.distance
      });
    }
  }
  sectors.sort((a, b) => a.distance - b.distance);

  // 8. Silueta de Barcelona, Tibidabo, mar Mediterráneo y señalización de ruta
  group.add(buildBarcelonaBackdrop(samples, theme));
  group.add(
    buildRoadSignage(
      samples,
      sampleAtDistance,
      totalLength,
      finishDistance,
      trackData.roadWidth,
      shoulderW,
      trackData
    )
  );

  // Arcos de salida y meta
  const finishLabel =
    finishDistance >= 1000
      ? `${(finishDistance / 1000).toFixed(1)} KM`
      : `${Math.round(finishDistance)} M`;
  group.add(
    createGantry(
      sampleAtDistance(16),
      trackData.roadWidth,
      trackData.code || 'BP-1417',
      `${(trackData.shortName || trackData.name || "L'ARRABASSADA").toUpperCase()} · SALIDA`,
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

  let lastVisBucket = -1;
  const updateVisibility = (carDistance) => {
    const bucket = Math.floor(carDistance / 15);
    if (bucket === lastVisBucket) return;
    lastVisBucket = bucket;

    const minVisible = carDistance - 120;
    const maxVisible = carDistance + 560;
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
    sectors,
    projectPoint,
    sampleAtDistance,
    updateVisibility
  };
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
