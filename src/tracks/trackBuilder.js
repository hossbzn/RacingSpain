import * as THREE from 'three';
import {
  buildCasinoRuins,
  buildCollErolaJunction,
  buildGasStation,
  buildHillsideNeighborhoods,
  buildMirador,
  buildRevoltPaella,
  buildRoadSignage,
  buildSantJeroniWall,
  buildUrbanStartBarcelona
} from './arrabassadaLandmarks.js';
import { buildBarcelonaBackdrop } from './barcelonaBackdrop.js';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const SE_BCN_DIR = new THREE.Vector2(0.62, 0.78).normalize();
const NW_VALLES_DIR = new THREE.Vector2(-0.55, -0.83).normalize();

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

/**
 * Devuelve >0 si el lado `sideSign` mira cuesta abajo (hacia Barcelona antes del Coll de l'Erola,
 * o hacia Sant Cugat / Vallès después del Coll de l'Erola), y <0 si mira hacia la pared de montaña.
 */
function getDownhillAlignment(sample, sideSign) {
  const dir = sample.distance < 4850 ? SE_BCN_DIR : NW_VALLES_DIR;
  return sideSign * (sample.right.x * dir.x + sample.right.z * dir.y);
}

function createAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Rich deep charcoal tarmac for unmistakable road contrast against green/terracotta terrain
  ctx.fillStyle = '#282d35';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle darker outer edge gutters for road framing
  const leftGrad = ctx.createLinearGradient(0, 0, 34, 0);
  leftGrad.addColorStop(0, 'rgba(12, 15, 20, 0.42)');
  leftGrad.addColorStop(1, 'rgba(12, 15, 20, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 34, 512);

  const rightGrad = ctx.createLinearGradient(512, 0, 478, 0);
  rightGrad.addColorStop(0, 'rgba(12, 15, 20, 0.42)');
  rightGrad.addColorStop(1, 'rgba(12, 15, 20, 0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(478, 0, 34, 512);

  // Subtle worn wheel ruts in both uphill and downhill lanes
  ctx.fillStyle = 'rgba(14, 17, 22, 0.30)';
  ctx.fillRect(68, 0, 48, 512);
  ctx.fillRect(142, 0, 48, 512);
  ctx.fillRect(322, 0, 48, 512);
  ctx.fillRect(396, 0, 48, 512);

  ctx.fillStyle = 'rgba(16, 20, 26, 0.16)';
  ctx.fillRect(54, 0, 150, 512);
  ctx.fillRect(308, 0, 150, 512);

  // Subtle longitudinal asphalt paving seam along road spine
  ctx.fillStyle = 'rgba(10, 12, 16, 0.36)';
  ctx.fillRect(255, 0, 2, 512);

  // Fine mineral aggregate & subtle micro-wear speckles
  const rand = mulberry32(909);
  for (let i = 0; i < 14000; i++) {
    const x = Math.floor(rand() * 512);
    const y = Math.floor(rand() * 512);
    const size = rand() > 0.78 ? 2 : 1;
    const roll = rand();
    if (roll > 0.62) {
      ctx.fillStyle = 'rgba(215, 224, 238, 0.052)';
    } else if (roll > 0.25) {
      ctx.fillStyle = 'rgba(8, 10, 14, 0.10)';
    } else {
      ctx.fillStyle = 'rgba(140, 152, 170, 0.035)';
    }
    ctx.fillRect(x, y, size, size);
  }

  // Subtle organic transverse tar crack sealer seams
  ctx.strokeStyle = 'rgba(11, 13, 17, 0.55)';
  ctx.lineWidth = 2;
  const seamYs = [96, 268, 412];
  for (const baseY of seamYs) {
    ctx.beginPath();
    let curY = baseY;
    ctx.moveTo(18, curY);
    for (let x = 36; x <= 494; x += 26) {
      curY += (rand() - 0.5) * 6;
      ctx.lineTo(x, curY);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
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
  const ldSq = (x - lp.x) ** 2 + (z - lp.z) ** 2;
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
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 - 22);
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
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
    uvs.push(0, s.distance * 0.14, 1, s.distance * 0.14);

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

/**
 * Línea central: doble línea continua en curvas/horquillas (|curvature| > 0.012) y discontinua en rectas.
 */
function buildCenterLineGeometry(samples, halfLineWidth, heightOffset, indexOffset = 0) {
  const positions = [];

  const pushRect = (s0, s1, offsetCenter, hw) => {
    const a0 = s0.point
      .clone()
      .addScaledVector(s0.right, offsetCenter - hw)
      .addScaledVector(s0.up, heightOffset);
    const b0 = s0.point
      .clone()
      .addScaledVector(s0.right, offsetCenter + hw)
      .addScaledVector(s0.up, heightOffset);
    const a1 = s1.point
      .clone()
      .addScaledVector(s1.right, offsetCenter - hw)
      .addScaledVector(s1.up, heightOffset);
    const b1 = s1.point
      .clone()
      .addScaledVector(s1.right, offsetCenter + hw)
      .addScaledVector(s1.up, heightOffset);
    positions.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, a1.x, a1.y, a1.z);
    positions.push(b0.x, b0.y, b0.z, b1.x, b1.y, b1.z, a1.x, a1.y, a1.z);
  };

  for (let i = 0; i < samples.length - 1; i++) {
    const s0 = samples[i];
    const s1 = samples[i + 1];
    const isDoubleSolid = Math.abs(s0.curvature) > 0.012;

    if (isDoubleSolid) {
      pushRect(s0, s1, -0.17, halfLineWidth * 0.72);
      pushRect(s0, s1, 0.17, halfLineWidth * 0.72);
    } else if (Math.floor((i + indexOffset) / 2) % 2 === 0) {
      pushRect(s0, s1, 0, halfLineWidth);
    }
  }

  if (positions.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

function buildTerrainSide(
  chunkSamples,
  sideSign,
  startOffset,
  theme,
  spatialIndex,
  zones
) {
  const bands = [
    { dist: 0.0, drop: -0.04 },
    { dist: 1.8, drop: -0.18 },
    { dist: 4.8, drop: -0.22 },
    { dist: 9.0, drop: 0.15 },
    { dist: 14.5, drop: -1.1 },
    { dist: 21.0, drop: -3.8 },
    { dist: 29.0, drop: -7.8 }
  ];

  const cols = bands.length;
  const rows = chunkSamples.length;
  const gridPoints = [];
  const clearanceMargin = startOffset + 2.4;

  for (let r = 0; r < rows; r++) {
    const s = chunkSamples[r];
    const inMirador = zones.isMirador(s.distance, sideSign);
    const inGas = zones.isGas(s.distance, sideSign);
    const inCasino = zones.isCasino(s.distance, sideSign);
    const inJunction = zones.isJunction(s.distance, sideSign);
    const downhillAlign = getDownhillAlignment(s, sideSign);
    const isUphill = downhillAlign < -0.15;
    const rowPts = [];

    for (let c = 0; c < cols; c++) {
      const band = bands[c];
      let bandDist = band.dist;
      if (inMirador && c >= 1) {
        bandDist = 4.4 + band.dist * 0.85;
      }

      const lateral = sideSign * (startOffset + bandDist);
      const p = s.point.clone().addScaledVector(s.right, lateral);

      if (c === 0) {
        p.y += inGas || inCasino ? -0.35 : band.drop;
      } else if (inGas || inCasino || inJunction) {
        p.y -= c >= 4 ? 3.8 : 0.42;
      } else if (inMirador) {
        // Caída pronunciada tras el murete del mirador para dejar 100% libre Barcelona y el Vallès
        const miradorDrops = [-0.04, -1.8, -5.2, -10.8, -18.5, -27.0, -36.0];
        p.y += miradorDrops[c] + terrainNoise(p.x, p.z) * 0.32;
      } else {
        const cutBoost = isUphill && Math.abs(s.curvature) > 0.01 ? 1.45 : 0;
        const slopeBias = isUphill
          ? Math.min(5.2, band.dist * 0.16) + cutBoost * (c >= 2 ? 0.85 : 0.25)
          : -band.dist * (0.085 + Math.max(0, downhillAlign) * 0.13);
        p.y += band.drop + slopeBias + terrainNoise(p.x, p.z) * (0.28 + c * 0.22);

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
  const colGrassDry = new THREE.Color(theme.grassDry || 0xb69c5d);
  const colSoil = new THREE.Color(theme.soil);
  const colRock = new THREE.Color(theme.rock);

  const positions = [];
  const colors = [];
  const triAb = new THREE.Vector3();
  const triAc = new THREE.Vector3();
  const triNormal = new THREE.Vector3();
  const tmpCol = new THREE.Color();

  const pickTriColor = (a, b, c, cIndex, s) => {
    triAb.subVectors(b, a);
    triAc.subVectors(c, a);
    triNormal.crossVectors(triAb, triAc).normalize();
    const ny = Math.abs(triNormal.y);

    const cx = (a.x + b.x + c.x) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    const nLow = THREE.MathUtils.clamp((terrainNoise(cx * 0.42, cz * 0.42) + 3.2) / 6.4, 0, 1);
    const nMicro = terrainNoise(cx * 1.65, cz * 1.65);

    if (cIndex === 0) {
      tmpCol.copy(colSoil).lerp(colGrassWarm, 0.24 + nLow * 0.18);
    } else if (
      ny < 0.78 ||
      (ny < 0.85 && getDownhillAlignment(s, sideSign) < -0.25 && cIndex >= 1 && nMicro > 0.6)
    ) {
      tmpCol.copy(colRock).lerp(colSoil, 0.18 + nLow * 0.16);
    } else {
      if (nLow < 0.52) {
        tmpCol.copy(colGrass).lerp(colGrassWarm, nLow / 0.52);
      } else {
        tmpCol.copy(colGrassWarm).lerp(colGrassDry, ((nLow - 0.52) / 0.48) * 0.72);
      }
      if (cIndex === 1) {
        tmpCol.lerp(colSoil, 0.22);
      }
    }

    const mod = 1 + Math.max(-1, Math.min(1, nMicro * 0.35)) * 0.035;
    tmpCol.multiplyScalar(mod);
    return tmpCol;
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

      if (sideSign > 0) {
        pushTri(p00, p01, p10, pickTriColor(p00, p01, p10, c, chunkSamples[r]));
        pushTri(p01, p11, p10, pickTriColor(p01, p11, p10, c, chunkSamples[r + 1]));
      } else {
        pushTri(p00, p10, p01, pickTriColor(p00, p10, p01, c, chunkSamples[r]));
        pushTri(p01, p10, p11, pickTriColor(p01, p10, p11, c, chunkSamples[r + 1]));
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

  const segX = Math.max(26, Math.min(46, Math.round((maxX - minX) / 52)));
  const segZ = Math.max(26, Math.min(46, Math.round((maxZ - minZ) / 52)));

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
      let y = nearest.sample.point.y - 6.8 + (distOut > 12 ? hill - 4 : -2);

      // Hacer caer la ladera sur/sureste hacia la llanura de Barcelona (-84 m) para despejar vistas al mar
      const southDrop = Math.max(0, z - (nearest.sample.point.z + 45)) * 0.4;
      const eastDrop = Math.max(0, x - (nearest.sample.point.x + 55)) * 0.34;
      const coastalDrop = southDrop + eastDrop;
      if (coastalDrop > 0) {
        y = Math.max(-84, y - coastalDrop);
      }

      if (nearest.dist < clearanceRadius + 16) {
        y = Math.min(y, nearest.sample.point.y - 4.8);
      }
      row.push(new THREE.Vector3(x, y, z));
    }
    grid.push(row);
  }

  const colGrass = new THREE.Color(theme.grass);
  const colWarm = new THREE.Color(theme.grassWarm);
  const colDry = new THREE.Color(theme.grassDry || 0xb69c5d);
  const colRock = new THREE.Color(theme.rock);

  const positions = [];
  const colors = [];
  const triAb = new THREE.Vector3();
  const triAc = new THREE.Vector3();
  const triNormal = new THREE.Vector3();
  const tmpCol = new THREE.Color();

  const pickValleyColor = (a, b, c) => {
    triAb.subVectors(b, a);
    triAc.subVectors(c, a);
    triNormal.crossVectors(triAb, triAc).normalize();
    const ny = Math.abs(triNormal.y);

    const cx = (a.x + b.x + c.x) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    const nLow = THREE.MathUtils.clamp((terrainNoise(cx * 0.35, cz * 0.35) + 3.2) / 6.4, 0, 1);
    const nMicro = terrainNoise(cx * 1.1, cz * 1.1);

    if (ny < 0.78) {
      tmpCol.copy(colRock).lerp(colWarm, 0.25);
    } else if (nLow < 0.55) {
      tmpCol.copy(colGrass).lerp(colWarm, nLow / 0.55);
    } else {
      tmpCol.copy(colWarm).lerp(colDry, ((nLow - 0.55) / 0.45) * 0.75);
    }
    tmpCol.multiplyScalar(1 + Math.max(-1, Math.min(1, nMicro * 0.3)) * 0.035);
    return tmpCol;
  };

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

      pushTri(p00, p10, p01, pickValleyColor(p00, p10, p01));
      pushTri(p10, p11, p01, pickValleyColor(p10, p11, p01));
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
    if (
      zones.isMirador(s.distance, outerSide) ||
      zones.isGas(s.distance, outerSide) ||
      zones.isJunction(s.distance, outerSide) ||
      zones.isCasino(s.distance, outerSide)
    ) {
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
            if (
              !zones.isMirador(sk.distance, activeFlags[i]) &&
              !zones.isGas(sk.distance, activeFlags[i]) &&
              !zones.isJunction(sk.distance, activeFlags[i])
            ) {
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
      if (!current) current = { start: Math.max(0, i - 2), end: i, side };
      else current.end = Math.min(samples.length - 1, i + 2);
    } else {
      if (current && current.end - current.start >= 4) spans.push(current);
      current = side !== 0 ? { start: Math.max(0, i - 2), end: i, side } : null;
    }
  }
  if (current && current.end - current.start >= 4) spans.push(current);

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

function createChevronTexture(turnLeft, isHairpin) {
  const w = isHairpin ? 320 : 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isHairpin ? '#ffd100' : '#0f5cb3';
  ctx.fillRect(0, 0, w, h);

  // Outer DGT sign frame
  ctx.strokeStyle = isHairpin ? '#141820' : '#f7f9fc';
  ctx.lineWidth = isHairpin ? 10 : 12;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Draw crisp directional chevron ribbons (2 for blue, 3 for hairpin yellow)
  ctx.fillStyle = isHairpin ? '#141820' : '#f7f9fc';
  const count = isHairpin ? 3 : 2;
  const spacing = isHairpin ? 86 : 96;
  const startX = turnLeft ? 34 : w - 34;
  const armDx = isHairpin ? 46 : 52;
  const armThick = isHairpin ? 34 : 38;
  const topY = 24;
  const botY = h - 24;
  const midY = h * 0.5;
  const dir = turnLeft ? 1 : -1;

  for (let i = 0; i < count; i++) {
    const tipX = startX + dir * i * spacing;
    ctx.beginPath();
    ctx.moveTo(tipX, midY);
    ctx.lineTo(tipX + dir * armDx, topY);
    ctx.lineTo(tipX + dir * (armDx + armThick), topY);
    ctx.lineTo(tipX + dir * armThick, midY);
    ctx.lineTo(tipX + dir * (armDx + armThick), botY);
    ctx.lineTo(tipX + dir * armDx, botY);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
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
  const bluePanelGeom = new THREE.BoxGeometry(0.64, 0.48, 0.06);
  const yellowPanelGeom = new THREE.BoxGeometry(0.95, 0.58, 0.07);

  const makeChevronMat = (turnLeft, isHairpin) => {
    const tex = createChevronTexture(turnLeft, isHairpin);
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: isHairpin ? 0.14 : 0.1,
      roughness: 0.36,
      metalness: 0.08
    });
  };
  const blueLeftMat = makeChevronMat(true, false);
  const blueRightMat = makeChevronMat(false, false);
  const yellowLeftMat = makeChevronMat(true, true);
  const yellowRightMat = makeChevronMat(false, true);

  const dummy = new THREE.Object3D();

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    const chunkSpans = spansByChunk[cIdx];
    if (chunkSpans.length === 0) continue;

    const chunk = chunks[cIdx];
    const railPositions = [];
    const railIndices = [];
    const postMatrices = [];
    const blueLeftMatrices = [];
    const blueRightMatrices = [];
    const yellowLeftMatrices = [];
    const yellowRightMatrices = [];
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

        const absCurv = Math.abs(s.curvature);
        if (absCurv > 0.013 && (i - span.start) % 3 === 0) {
          const isHairpin = absCurv > 0.026;
          dummy.position.copy(base).addScaledVector(s.up, isHairpin ? 1.05 : 0.98).addScaledVector(inward, 0.05);
          const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          const m = dummy.matrix.clone();
          const turnLeft = s.curvature > 0;
          if (isHairpin) {
            if (turnLeft) yellowLeftMatrices.push(m);
            else yellowRightMatrices.push(m);
          } else {
            if (turnLeft) blueLeftMatrices.push(m);
            else blueRightMatrices.push(m);
          }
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

    const addChevronGroup = (matrices, geom, mat) => {
      if (matrices.length === 0) return;
      const inst = new THREE.InstancedMesh(geom, mat, matrices.length);
      matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
      inst.castShadow = false;
      chunk.add(inst);
    };
    addChevronGroup(blueLeftMatrices, bluePanelGeom, blueLeftMat);
    addChevronGroup(blueRightMatrices, bluePanelGeom, blueRightMat);
    addChevronGroup(yellowLeftMatrices, yellowPanelGeom, yellowLeftMat);
    addChevronGroup(yellowRightMatrices, yellowPanelGeom, yellowRightMat);
  }
}

/**
 * Muros de contención de piedra exclusivamente en el lado de ladera/montaña (nunca en el lado panorámico hacia Barcelona).
 */
function buildRetainingWallsIntoChunks(samples, wallOffset, theme, chunks, chunkSamples, zones) {
  const colStone = new THREE.Color(theme.stoneWall || 0xa39580);
  const colDark = new THREE.Color(theme.stoneDark || 0x7b6f5e);
  const colCap = new THREE.Color(theme.stoneCap || 0xc9bda9);
  const wallMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });

  for (const side of [-1, 1]) {
    const wallFlags = samples.map((s) => {
      if (
        zones.isMirador(s.distance, side) ||
        zones.isGas(s.distance, side) ||
        zones.isJunction(s.distance, side) ||
        zones.isCasino(s.distance, side)
      ) {
        return false;
      }
      const isUphill = getDownhillAlignment(s, side) < -0.22;
      if (!isUphill) return false;
      return (
        Math.abs(s.curvature) > 0.009 ||
        (s.distance > 90 && s.distance < 340) ||
        (s.distance > 2050 && s.distance < 2680)
      );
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
      chunks[chunkIdx].userData.startDist = Math.min(
        chunks[chunkIdx].userData.startDist,
        samples[span.start].distance
      );
      chunks[chunkIdx].userData.endDist = Math.max(
        chunks[chunkIdx].userData.endDist,
        samples[span.end].distance
      );
    }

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
          const base0 = s0.point.clone().addScaledVector(s0.right, side * wallOffset).addScaledVector(s0.up, -0.35);
          const top0 = s0.point.clone().addScaledVector(s0.right, side * (wallOffset + 0.55)).addScaledVector(s0.up, h);
          const back0 = s0.point.clone().addScaledVector(s0.right, side * (wallOffset + 1.45)).addScaledVector(s0.up, h);

          const base1 = s1.point.clone().addScaledVector(s1.right, side * wallOffset).addScaledVector(s1.up, -0.35);
          const top1 = s1.point.clone().addScaledVector(s1.right, side * (wallOffset + 0.55)).addScaledVector(s1.up, h);
          const back1 = s1.point.clone().addScaledVector(s1.right, side * (wallOffset + 1.45)).addScaledVector(s1.up, h);

          const faceCol = i % 2 === 0 ? colStone : colDark;
          if (side < 0) {
            pushTri(base0, base1, top0, faceCol);
            pushTri(top0, base1, top1, faceCol);
            pushTri(top0, top1, back0, colCap);
            pushTri(back0, top1, back1, colCap);
          } else {
            pushTri(base0, top0, base1, faceCol);
            pushTri(top0, top1, base1, faceCol);
            pushTri(top0, back0, top1, colCap);
            pushTri(back0, back1, top1, colCap);
          }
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
}

/**
 * Bosque mediterráneo de Collserola (pinos parasol, encinas, cipreses mediterráneos, rocas y matas de hierba Poly Speed).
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
  const cypressPlacementsByChunk = Array.from({ length: chunks.length }, () => []);
  const rockPlacementsByChunk = Array.from({ length: chunks.length }, () => []);
  const grassPlacementsByChunk = Array.from({ length: chunks.length }, () => []);
  let treeCount = 0;
  let rockCount = 0;

  const stride = Math.max(1, Math.round(samples.length / 720));
  const maxTrees = Math.max(360, Math.min(1550, Math.round(totalLength * 0.25)));
  const maxRocks = Math.max(90, Math.min(350, Math.round(totalLength * 0.055)));

  for (let i = 4; i < samples.length - 4; i += stride) {
    const s = samples[i];
    const chunkIdx = Math.min(chunks.length - 1, Math.floor(i / chunkSamples));

    // Briznas de hierba Poly Speed en cunetas limpias fuera de gasolinera/miradores
    for (const gSide of [-1, 1]) {
      if (zones.isMirador(s.distance, gSide) || zones.isGas(s.distance, gSide)) continue;
      if (rand() < 0.72) {
        const gDist = clearanceRadius + 0.8 + rand() * 3.8;
        const gx = s.point.x + s.right.x * gSide * gDist + (rand() - 0.5) * 1.6;
        const gz = s.point.z + s.right.z * gSide * gDist + (rand() - 0.5) * 1.6;
        if (spatialIndex.isClearOfRoad(gx, gz, clearanceRadius + 0.4) && !zones.isPointBlocked(gx, gz)) {
          grassPlacementsByChunk[chunkIdx].push({
            x: gx,
            y: s.point.y - 0.15,
            z: gz,
            scale: 0.7 + rand() * 0.65,
            rotY: rand() * Math.PI * 2,
            tone: rand()
          });
        }
      }
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      const side = rand() > 0.46 ? 1 : -1;
      const isInnerTightCurve = Math.abs(s.curvature) > 0.016 && Math.sign(s.curvature) === -side;
      const curveSightMargin = isInnerTightCurve ? 6.5 : 3.0;

      const distOut = clearanceRadius + 4.4 + (isInnerTightCurve ? 4.0 : 0) + rand() * 34;
      const x = s.point.x + s.right.x * side * distOut + (rand() - 0.5) * 4;
      const z = s.point.z + s.right.z * side * distOut + (rand() - 0.5) * 4;

      if (!spatialIndex.isClearOfRoad(x, z, clearanceRadius + curveSightMargin)) continue;
      if (zones.isPointBlocked(x, z)) continue;

      const nearest = spatialIndex.findNearest(x, z);
      const ns = nearest.sample;
      const actualSide = (x - ns.point.x) * ns.right.x + (z - ns.point.z) * ns.right.z >= 0 ? 1 : -1;
      if (zones.isMirador(ns.distance, actualSide)) continue;

      const dShoulder = Math.max(0, nearest.dist - clearanceRadius);
      let bandDrop;
      if (dShoulder <= 1.8) bandDrop = THREE.MathUtils.lerp(-0.04, -0.18, dShoulder / 1.8);
      else if (dShoulder <= 4.8) bandDrop = THREE.MathUtils.lerp(-0.18, -0.22, (dShoulder - 1.8) / 3.0);
      else if (dShoulder <= 9.0) bandDrop = THREE.MathUtils.lerp(-0.22, 0.15, (dShoulder - 4.8) / 4.2);
      else if (dShoulder <= 14.5) bandDrop = THREE.MathUtils.lerp(0.15, -1.1, (dShoulder - 9.0) / 5.5);
      else if (dShoulder <= 21.0) bandDrop = THREE.MathUtils.lerp(-1.1, -3.8, (dShoulder - 14.5) / 6.5);
      else if (dShoulder <= 29.0) bandDrop = THREE.MathUtils.lerp(-3.8, -7.8, (dShoulder - 21.0) / 8.0);
      else bandDrop = -7.8 - Math.min(3.0, (dShoulder - 29.0) * 0.08);

      const downhillAlign = getDownhillAlignment(ns, actualSide);
      const isUphill = downhillAlign < -0.15;
      const slopeBias =
        dShoulder <= 29.0
          ? isUphill
            ? Math.min(5.0, dShoulder * 0.155)
            : -dShoulder * (0.08 + Math.max(0, downhillAlign) * 0.12)
          : -2.2;

      const y = ns.point.y + bandDrop + slopeBias + terrainNoise(x, z) * 0.56;

      if (rand() < 0.80 && treeCount < maxTrees) {
        const entry = {
          x,
          y,
          z,
          scale: 0.72 + rand() * 0.62,
          rotY: rand() * Math.PI * 2,
          tone: rand(),
          variant: rand() > 0.5 ? 1 : 0
        };
        const rType = rand();
        if (rType < 0.56) pinePlacementsByChunk[chunkIdx].push(entry);
        else if (rType < 0.88) oakPlacementsByChunk[chunkIdx].push(entry);
        else cypressPlacementsByChunk[chunkIdx].push(entry);
        treeCount++;
      } else if (rockCount < maxRocks) {
        rockPlacementsByChunk[chunkIdx].push({
          x,
          y: y - 0.28,
          z,
          sx: 0.65 + rand() * 1.25,
          sy: 0.45 + rand() * 0.8,
          sz: 0.65 + rand() * 1.15,
          rotY: rand() * Math.PI * 2,
          rotX: (rand() - 0.5) * 0.4
        });
        rockCount++;
      }
    }
  }

  // Geometrías compartidas (Pinos parasol mediterráneos con copa ancha y plana)
  const trunkGeom = new THREE.CylinderGeometry(0.16, 0.30, 3.1, 6, 1, true);
  trunkGeom.translate(0, 1.35, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: theme.trunk, flatShading: true });

  const pineLowerGeom = new THREE.CylinderGeometry(2.15, 0.55, 1.0, 7);
  pineLowerGeom.translate(0, 3.05, 0);
  const pineTopGeom = new THREE.IcosahedronGeometry(1.85, 0);
  pineTopGeom.scale(1.36, 0.42, 1.36);
  pineTopGeom.translate(0, 3.72, 0);

  const oakTrunkGeom = new THREE.CylinderGeometry(0.22, 0.34, 1.85, 5, 1, true);
  oakTrunkGeom.translate(0, 0.75, 0);
  const oakCrownGeom = new THREE.DodecahedronGeometry(1.55, 0);
  oakCrownGeom.scale(1.22, 0.85, 1.18);
  oakCrownGeom.translate(0, 2.25, 0);

  const cypressGeom = new THREE.ConeGeometry(0.88, 5.1, 6);
  cypressGeom.translate(0, 2.8, 0);

  const grassGeom = new THREE.ConeGeometry(0.45, 0.72, 4);
  grassGeom.translate(0, 0.36, 0);

  const canopyColorMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const rockGeom = new THREE.OctahedronGeometry(0.95, 0);
  const rockMat = new THREE.MeshLambertMaterial({ color: theme.rock, flatShading: true });

  const colPineDark = new THREE.Color(theme.pineDark);
  const colPineLight = new THREE.Color(theme.pineLight);
  const colPineWarm = new THREE.Color(theme.pineWarm || 0x6ca340);
  const colOakDark = new THREE.Color(theme.holmOakDark || 0x264a22);
  const colOakLight = new THREE.Color(theme.holmOakLight || 0x457c35);
  const colCypress = new THREE.Color(0x2f5a35);
  const colGrassA = new THREE.Color(theme.grass);
  const colGrassB = new THREE.Color(theme.grassWarm);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
    const chunk = chunks[cIdx];
    const pines = pinePlacementsByChunk[cIdx];
    const oaks = oakPlacementsByChunk[cIdx];
    const cypresses = cypressPlacementsByChunk[cIdx];
    const rocksList = rockPlacementsByChunk[cIdx];
    const grasses = grassPlacementsByChunk[cIdx];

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

        tmpColor.copy(colPineDark).lerp(colPineLight, t.tone * 0.5);
        canopiesA.setColorAt(idx, tmpColor);
        tmpColor.copy(colPineLight).lerp(colPineWarm, t.tone);
        canopiesB.setColorAt(idx, tmpColor);
      });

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

      oakCrowns.receiveShadow = true;
      if (oakCrowns.instanceColor) oakCrowns.instanceColor.needsUpdate = true;
      chunk.add(oakTrunks, oakCrowns);
      chunk.userData.shadowCasters.push(oakCrowns);
    }

    if (cypresses.length > 0) {
      const cypTrunks = new THREE.InstancedMesh(oakTrunkGeom, trunkMat, cypresses.length);
      const cypCrowns = new THREE.InstancedMesh(cypressGeom, canopyColorMat, cypresses.length);
      cypresses.forEach((t, idx) => {
        dummy.position.set(t.x, t.y - 0.35, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale * 0.95);
        dummy.updateMatrix();
        cypTrunks.setMatrixAt(idx, dummy.matrix);
        cypCrowns.setMatrixAt(idx, dummy.matrix);
        cypCrowns.setColorAt(idx, colCypress);
      });
      cypCrowns.receiveShadow = true;
      if (cypCrowns.instanceColor) cypCrowns.instanceColor.needsUpdate = true;
      chunk.add(cypTrunks, cypCrowns);
      chunk.userData.shadowCasters.push(cypCrowns);
    }

    if (grasses.length > 0) {
      const grassMesh = new THREE.InstancedMesh(grassGeom, canopyColorMat, grasses.length);
      grasses.forEach((g, idx) => {
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(0, g.rotY, 0);
        dummy.scale.set(g.scale, g.scale * 1.1, g.scale);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(idx, dummy.matrix);
        tmpColor.copy(colGrassA).lerp(colGrassB, g.tone);
        grassMesh.setColorAt(idx, tmpColor);
      });
      if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
      chunk.add(grassMesh);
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

  // Zonas especiales reales de BP-1417
  const gasCfg = trackData.landmarks?.gasStation || null;
  const gasSample = gasCfg ? sampleAtDistance(gasCfg.distance) : null;
  const casinoCfg = trackData.landmarks?.casinoRuins || null;
  const casinoSample = casinoCfg ? sampleAtDistance(casinoCfg.distance) : null;
  const collCfg = trackData.landmarks?.collErola || null;
  const collSample = collCfg ? sampleAtDistance(collCfg.distance) : null;
  const paellaCfg = trackData.landmarks?.paellaHairpin || null;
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
      return Boolean(gasCfg && gasCfg.side === side && Math.abs(dist - gasCfg.distance) <= 28);
    },
    isCasino(dist, side) {
      return Boolean(casinoCfg && casinoCfg.side === side && Math.abs(dist - casinoCfg.distance) <= 24);
    },
    isJunction(dist, side) {
      return Boolean(collCfg && collCfg.side === side && Math.abs(dist - collCfg.distance) <= 22);
    },
    isPointBlocked(x, z) {
      if (gasSample && (x - gasSample.point.x) ** 2 + (z - gasSample.point.z) ** 2 < 40 * 40) {
        return true;
      }
      if (casinoSample && (x - casinoSample.point.x) ** 2 + (z - casinoSample.point.z) ** 2 < 32 * 32) {
        return true;
      }
      if (collSample && (x - collSample.point.x) ** 2 + (z - collSample.point.z) ** 2 < 28 * 28) {
        return true;
      }
      for (const vp of vpAnchors) {
        const s = vp.sample;
        const dx = x - s.point.x;
        const dz = z - s.point.z;
        const outDot = (dx * s.right.x + dz * s.right.z) * vp.cfg.side;
        const tanDist = Math.abs(dx * s.tangent.x + dz * s.tangent.z);
        // Despejar un cono amplio (190 m) desde el mirador para vista limpia sobre Barcelona
        if (outDot > -16 && outDot < 190 && tanDist < 120) {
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
  const knockableProps = [];
  const nightLights = [];

  const createBrakeSkidTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 256);

    const rand = mulberry32(417);
    const tracks = [
      { x: 18, w: 11, a: 0.48 },
      { x: 40, w: 10, a: 0.42 },
      { x: 76, w: 12, a: 0.52 },
      { x: 98, w: 10, a: 0.44 }
    ];
    for (const tr of tracks) {
      const grad = ctx.createLinearGradient(tr.x - 4, 0, tr.x + tr.w + 4, 0);
      grad.addColorStop(0, 'rgba(10, 12, 16, 0)');
      grad.addColorStop(0.25, `rgba(10, 12, 16, ${tr.a})`);
      grad.addColorStop(0.75, `rgba(10, 12, 16, ${tr.a})`);
      grad.addColorStop(1, 'rgba(10, 12, 16, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tr.x - 4, 0, tr.w + 8, 256);
    }

    // Subtle longitudinal streaks & grain inside braking tracks
    for (let i = 0; i < 420; i++) {
      const sx = 12 + rand() * 104;
      const sy = rand() * 240;
      ctx.fillStyle = `rgba(6, 8, 11, ${0.08 + rand() * 0.16})`;
      ctx.fillRect(sx, sy, 1.5, 6 + rand() * 14);
    }

    // Smooth longitudinal feather at start & end of each braking zone
    ctx.globalCompositeOperation = 'destination-in';
    const fade = ctx.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(0.26, 'rgba(0,0,0,1)');
    fade.addColorStop(0.78, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 256);
    ctx.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };

  const buildBrakeSkidRibbon = (zoneSamples, leftOffset, rightOffset, heightOffset) => {
    const positions = [];
    const indices = [];
    const uvs = [];
    const denom = Math.max(1, zoneSamples.length - 1);
    for (let i = 0; i < zoneSamples.length; i++) {
      const s = zoneSamples[i];
      const pL = s.point.clone().addScaledVector(s.right, leftOffset).addScaledVector(s.up, heightOffset);
      const pR = s.point.clone().addScaledVector(s.right, rightOffset).addScaledVector(s.up, heightOffset);
      positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      const v = i / denom;
      uvs.push(0, v, 1, v);
      if (i < zoneSamples.length - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  };

  const kerbW = 0.75;
  const vergeW = 0.95;
  const outerShoulderW = Math.max(shoulderW, kerbW + vergeW);

  const asphaltTex = createAsphaltTexture();
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltTex,
    roughness: 0.88,
    metalness: 0.08
  });
  const brakeSkidMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: createBrakeSkidTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const markingMat = new THREE.MeshLambertMaterial({
    color: theme.marking,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const shoulderMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });
  const terrainMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });

  const colRed = new THREE.Color(0xe23228);
  const colWhite = new THREE.Color(0xf9f6ee);
  const colGutter = new THREE.Color(0x8f8b82);
  const colShoulder = new THREE.Color(theme.shoulder || 0xa86c40);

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
      buildRibbonGeometry(chunkSamples, -halfW + 0.14, -halfW + 0.40, 0.042),
      markingMat
    );
    const rightEdge = new THREE.Mesh(
      buildRibbonGeometry(chunkSamples, halfW - 0.40, halfW - 0.14, 0.042),
      markingMat
    );
    leftEdge.receiveShadow = true;
    rightEdge.receiveShadow = true;
    chunkGroup.add(leftEdge, rightEdge);

    const centerLineGeom = buildCenterLineGeometry(chunkSamples, 0.14, 0.042, startIdx);
    if (centerLineGeom) {
      const centerLine = new THREE.Mesh(centerLineGeom, markingMat);
      centerLine.receiveShadow = true;
      chunkGroup.add(centerLine);
    }

    const leftKerb = new THREE.Mesh(
      buildColoredSegmentStrip(
        chunkSamples,
        -halfW - kerbW,
        -halfW,
        0.022,
        (s, idx) =>
          Math.abs(s.curvature) > 0.011
            ? (startIdx + idx) % 2 === 0
              ? colRed
              : colWhite
            : colGutter
      ),
      shoulderMat
    );
    const rightKerb = new THREE.Mesh(
      buildColoredSegmentStrip(
        chunkSamples,
        halfW,
        halfW + kerbW,
        0.022,
        (s, idx) =>
          Math.abs(s.curvature) > 0.011
            ? (startIdx + idx) % 2 === 0
              ? colRed
              : colWhite
            : colGutter
      ),
      shoulderMat
    );
    const leftVerge = new THREE.Mesh(
      buildColoredSegmentStrip(
        chunkSamples,
        -halfW - outerShoulderW,
        -halfW - kerbW,
        0.012,
        () => colShoulder
      ),
      shoulderMat
    );
    const rightVerge = new THREE.Mesh(
      buildColoredSegmentStrip(
        chunkSamples,
        halfW + kerbW,
        halfW + outerShoulderW,
        0.012,
        () => colShoulder
      ),
      shoulderMat
    );
    leftKerb.receiveShadow = true;
    rightKerb.receiveShadow = true;
    leftVerge.receiveShadow = true;
    rightVerge.receiveShadow = true;
    chunkGroup.add(leftKerb, rightKerb, leftVerge, rightVerge);

    const leftTerrain = new THREE.Mesh(
      buildTerrainSide(chunkSamples, -1, halfW + outerShoulderW, theme, spatialIndex, zones),
      terrainMat
    );
    const rightTerrain = new THREE.Mesh(
      buildTerrainSide(chunkSamples, 1, halfW + outerShoulderW, theme, spatialIndex, zones),
      terrainMat
    );
    leftTerrain.receiveShadow = true;
    rightTerrain.receiveShadow = true;
    chunkGroup.add(leftTerrain, rightTerrain);

    chunks.push(chunkGroup);
    group.add(chunkGroup);
  }

  // Marcas de frenada oscuras 12–48 m antes de curvas cerradas (|curvature| > 0.023)
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i].curvature) > 0.023) {
      const targetDist = samples[i].distance;
      const turnDir = Math.sign(samples[i].curvature);
      let bStart = i;
      while (bStart > 0 && targetDist - samples[bStart].distance < 48) bStart--;
      let bEnd = i;
      while (bEnd > bStart && targetDist - samples[bEnd].distance < 12) bEnd--;

      if (bEnd - bStart >= 3) {
        const zoneSamples = samples.slice(bStart, bEnd + 1);
        const lOff = turnDir > 0 ? 0.9 : -1.8;
        const rOff = turnDir > 0 ? 5.1 : 3.2;
        const skidMesh = new THREE.Mesh(
          buildBrakeSkidRibbon(zoneSamples, lOff, rOff, 0.032),
          brakeSkidMat
        );
        const targetChunk = Math.min(chunks.length - 1, Math.floor(bEnd / CHUNK_SAMPLES));
        chunks[targetChunk].add(skidMesh);
        chunks[targetChunk].userData.startDist = Math.min(
          chunks[targetChunk].userData.startDist,
          samples[bStart].distance
        );
        chunks[targetChunk].userData.endDist = Math.max(
          chunks[targetChunk].userData.endDist,
          samples[bEnd].distance
        );
      }

      while (i < samples.length && Math.abs(samples[i].curvature) > 0.017) i++;
    }
  }

  const valleyFloor = buildValleyFloor(samples, halfW + outerShoulderW, theme, spatialIndex);
  group.add(valleyFloor);

  // Quitamiedos en curvas exteriores y muros de piedra en cortes de montaña reales
  buildGuardrailsIntoChunks(samples, halfW + outerShoulderW + 0.18, theme, chunks, CHUNK_SAMPLES, zones);
  buildRetainingWallsIntoChunks(samples, halfW + outerShoulderW + 0.28, theme, chunks, CHUNK_SAMPLES, zones);

  // Bosque de Collserola + hierba Poly Speed
  buildCollserolaForest(
    samples,
    halfW + outerShoulderW,
    theme,
    spatialIndex,
    totalLength,
    chunks,
    CHUNK_SAMPLES,
    zones
  );

  // Hitos específicos reales de Barcelona & L'Arrabassada
  group.add(
    buildUrbanStartBarcelona(sampleAtDistance, trackData.roadWidth, shoulderW, spatialIndex, nightLights)
  );
  group.add(
    buildHillsideNeighborhoods(sampleAtDistance, trackData.roadWidth, shoulderW, spatialIndex, nightLights)
  );

  if (trackData.landmarks?.santJeroni) {
    const sjSample = sampleAtDistance(trackData.landmarks.santJeroni.distance);
    const sjChunkIdx = Math.min(chunks.length - 1, Math.floor(sjSample.index / CHUNK_SAMPLES));
    chunks[sjChunkIdx].add(buildSantJeroniWall(sjSample, trackData.roadWidth, shoulderW));
  }

  const sectors = [];
  if (gasCfg && gasSample) {
    const gasChunkIdx = Math.min(chunks.length - 1, Math.floor(gasSample.index / CHUNK_SAMPLES));
    const gasGroup = buildGasStation(gasSample, trackData.roadWidth, shoulderW, gasCfg, nightLights);
    chunks[gasChunkIdx].add(gasGroup);
    chunks[gasChunkIdx].userData.startDist = Math.min(chunks[gasChunkIdx].userData.startDist, gasCfg.distance - 35);
    chunks[gasChunkIdx].userData.endDist = Math.max(chunks[gasChunkIdx].userData.endDist, gasCfg.distance + 35);
    if (gasCfg.sectorId) {
      sectors.push({
        id: gasCfg.sectorId,
        name: gasCfg.name,
        label: gasCfg.sectorLabel,
        distance: gasCfg.distance
      });
    }
  }

  if (paellaCfg) {
    const paellaSample = sampleAtDistance(paellaCfg.distance);
    const paellaChunkIdx = Math.min(chunks.length - 1, Math.floor(paellaSample.index / CHUNK_SAMPLES));
    chunks[paellaChunkIdx].add(
      buildRevoltPaella(
        samples,
        sampleAtDistance,
        trackData.roadWidth,
        shoulderW,
        paellaCfg,
        knockableProps
      )
    );
    if (paellaCfg.sectorId) {
      sectors.push({
        id: paellaCfg.sectorId,
        name: paellaCfg.name,
        label: paellaCfg.sectorLabel,
        distance: paellaCfg.distance
      });
    }
  }

  for (const vp of vpAnchors) {
    const vpChunkIdx = Math.min(chunks.length - 1, Math.floor(vp.sample.index / CHUNK_SAMPLES));
    const miradorGroup = buildMirador(
      samples,
      trackData.roadWidth,
      shoulderW,
      vp.cfg,
      theme,
      sampleAtDistance
    );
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

  if (collSample) {
    const collChunkIdx = Math.min(chunks.length - 1, Math.floor(collSample.index / CHUNK_SAMPLES));
    chunks[collChunkIdx].add(
      buildCollErolaJunction(collSample, trackData.roadWidth, shoulderW, spatialIndex)
    );
  }

  if (casinoSample) {
    const casChunkIdx = Math.min(chunks.length - 1, Math.floor(casinoSample.index / CHUNK_SAMPLES));
    chunks[casChunkIdx].add(buildCasinoRuins(casinoSample, trackData.roadWidth, shoulderW));
  }

  // Horizonte completo de Barcelona + Tibidabo + mar Mediterráneo + Montserrat
  const backdropCtrl = buildBarcelonaBackdrop(samples, theme);
  group.add(backdropCtrl.group);

  group.add(
    buildRoadSignage(
      samples,
      sampleAtDistance,
      totalLength,
      finishDistance,
      trackData.roadWidth,
      shoulderW,
      trackData,
      knockableProps,
      nightLights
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
      "BARCELONA · PL. ALFONS COMÍN -> COLLSEROLA",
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

    const minVisible = carDistance - 320;
    const maxVisible = carDistance + 1150;
    const minShadow = carDistance - 65;
    const maxShadow = carDistance + 85;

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

  // Física ligera para conos y bolardos derribables (Poly Speed touch)
  const resetProps = () => {
    for (let i = 0; i < knockableProps.length; i++) {
      const p = knockableProps[i];
      p.knocked = false;
      p.pos.copy(p.origin);
      p.vel.set(0, 0, 0);
      p.rotVel.set(0, 0, 0);
      p.mesh.position.copy(p.origin);
      p.mesh.rotation.set(0, 0, 0);
    }
  };

  const updateProps = (carPos, carForward, carSpeed, dt) => {
    let hitAny = false;
    const absSpeed = Math.abs(carSpeed);

    for (let i = 0; i < knockableProps.length; i++) {
      const p = knockableProps[i];
      if (!p.knocked) {
        const dx = p.pos.x - carPos.x;
        const dz = p.pos.z - carPos.z;
        const dy = Math.abs(p.pos.y - carPos.y);
        if (dy < 2.2 && dx * dx + dz * dz < (p.radius + 1.1) ** 2 && absSpeed > 2.5) {
          p.knocked = true;
          hitAny = true;
          const pushScale = Math.max(7, absSpeed * 0.58);
          p.vel.set(
            carForward.x * pushScale + (dx * 2.5),
            4.5 + Math.min(6, absSpeed * 0.18),
            carForward.z * pushScale + (dz * 2.5)
          );
          p.rotVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14);
        }
      } else if (p.pos.y > p.origin.y - 4 && (Math.abs(p.vel.x) > 0.05 || Math.abs(p.vel.y) > 0.05 || p.pos.y > p.origin.y)) {
        p.vel.y -= 18 * dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.pos.y < p.origin.y) {
          p.pos.y = p.origin.y;
          p.vel.y = Math.abs(p.vel.y) > 1.8 ? -p.vel.y * 0.36 : 0;
          p.vel.x *= 0.65;
          p.vel.z *= 0.65;
          p.rotVel.multiplyScalar(0.6);
        }
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += p.rotVel.x * dt;
        p.mesh.rotation.y += p.rotVel.y * dt;
        p.mesh.rotation.z += p.rotVel.z * dt;
      }
    }
    return hitAny;
  };

  const updateEnvironment = (timeSec, atmosState) => {
    const wetness = atmosState ? atmosState.wetness : 0;
    const glow = atmosState ? atmosState.cityGlow : 0;

    asphaltMat.roughness = THREE.MathUtils.lerp(0.88, 0.22, wetness);
    asphaltMat.metalness = THREE.MathUtils.lerp(0.08, 0.38, wetness);
    asphaltMat.color.setHex(wetness > 0.3 ? 0xc2ccd6 : 0xffffff);

    for (let i = 0; i < nightLights.length; i++) {
      const nl = nightLights[i];
      const baseMin = nl.minIntensity ?? 0;
      nl.mat.emissiveIntensity = THREE.MathUtils.lerp(baseMin, nl.maxIntensity, glow);
    }

    backdropCtrl.update(timeSec, atmosState);
  };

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
    knockableProps,
    projectPoint,
    sampleAtDistance,
    updateVisibility,
    updateProps,
    resetProps,
    updateEnvironment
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
