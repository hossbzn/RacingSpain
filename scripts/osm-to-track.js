#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import readline from 'node:readline/promises';

const METERS_PER_DEG_LON_AT_EQUATOR = 111320;
const METERS_PER_DEG_LAT = 110540;
const DEFAULT_SLOPE_PERCENT = 5.5;
const DEFAULT_DECIMALS = 2;

const NON_LINE_GEOMETRIES = new Set([
  'Point',
  'MultiPoint',
  'Polygon',
  'MultiPolygon',
]);

/**
 * Normalizes a file path typed, pasted, or dragged into a terminal.
 * Strips surrounding quotes and unescapes backslash-escaped spaces/chars on POSIX.
 */
export function normalizeInputPath(raw) {
  if (typeof raw !== 'string') return '';
  let p = raw.trim();
  if (
    p.length >= 2 &&
    ((p.startsWith('"') && p.endsWith('"')) || (p.startsWith("'") && p.endsWith("'")))
  ) {
    p = p.slice(1, -1);
  }
  if (process.platform !== 'win32') {
    p = p.replace(/\\([ ()'"&])/g, '$1');
  }
  return p.trim();
}

function parseSlopeValue(raw) {
  const cleaned = String(raw).trim().replace(/%$/, '').trim();
  if (cleaned === '') {
    throw new Error('La pendiente (--slope) no puede estar vacía.');
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value)) {
    throw new Error(`Pendiente inválida: "${raw}". Debe ser un número (por ejemplo 5.5 o 6%).`);
  }
  return value;
}

function parseDecimalsValue(raw) {
  const value = Number(String(raw).trim());
  if (!Number.isInteger(value) || value < 0 || value > 10) {
    throw new Error(`Número de decimales inválido: "${raw}". Debe ser un entero entre 0 y 10.`);
  }
  return value;
}

/**
 * Parses CLI arguments for osm-to-track.
 */
export function parseCliArgs(argv) {
  const result = {
    input: null,
    output: null,
    pick: false,
    slope: DEFAULT_SLOPE_PERCENT,
    slopeProvided: false,
    reverse: false,
    decimals: DEFAULT_DECIMALS,
    ignoreElevation: false,
    pretty: false,
    help: false,
  };

  const positionals = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === '-h' || arg === '--help') {
      result.help = true;
      continue;
    }
    if (arg === '-p' || arg === '--pick') {
      result.pick = true;
      continue;
    }
    if (arg === '-r' || arg === '--reverse') {
      result.reverse = true;
      continue;
    }
    if (arg === '--ignore-elevation') {
      result.ignoreElevation = true;
      continue;
    }
    if (arg === '--pretty') {
      result.pretty = true;
      continue;
    }

    if (arg === '-i' || arg === '--input') {
      const next = argv[++i];
      if (next === undefined) {
        throw new Error(`Falta la ruta después de ${arg}.`);
      }
      result.input = next;
      continue;
    }
    if (arg.startsWith('--input=')) {
      result.input = arg.slice('--input='.length);
      continue;
    }

    if (arg === '-o' || arg === '--output') {
      const next = argv[++i];
      if (next === undefined) {
        throw new Error(`Falta la ruta después de ${arg}.`);
      }
      result.output = next;
      continue;
    }
    if (arg.startsWith('--output=')) {
      result.output = arg.slice('--output='.length);
      continue;
    }

    if (arg === '-s' || arg === '--slope') {
      const next = argv[++i];
      if (next === undefined) {
        throw new Error(`Falta el valor porcentual después de ${arg}.`);
      }
      result.slope = parseSlopeValue(next);
      result.slopeProvided = true;
      continue;
    }
    if (arg.startsWith('--slope=')) {
      result.slope = parseSlopeValue(arg.slice('--slope='.length));
      result.slopeProvided = true;
      continue;
    }

    if (arg === '-d' || arg === '--decimals') {
      const next = argv[++i];
      if (next === undefined) {
        throw new Error(`Falta el número de decimales después de ${arg}.`);
      }
      result.decimals = parseDecimalsValue(next);
      continue;
    }
    if (arg.startsWith('--decimals=')) {
      result.decimals = parseDecimalsValue(arg.slice('--decimals='.length));
      continue;
    }

    if (arg.startsWith('-') && arg !== '-') {
      throw new Error(`Opción desconocida: ${arg}. Usa --help para ver las opciones disponibles.`);
    }

    positionals.push(arg);
  }

  if (positionals.length > 2) {
    throw new Error(
      `Demasiados argumentos posicionales (${positionals.length}). Máximo esperado: [entrada] [salida].`
    );
  }

  if (positionals[0] !== undefined) {
    if (result.input !== null) {
      throw new Error('No combines --input con un primer argumento posicional.');
    }
    result.input = positionals[0];
  }
  if (positionals[1] !== undefined) {
    if (result.output !== null) {
      throw new Error('No combines --output con un segundo argumento posicional.');
    }
    result.output = positionals[1];
  }

  return result;
}

function getUsageText() {
  return `
Uso:
  node scripts/osm-to-track.js [entrada.geojson] [salida.json] [opciones]

Opciones:
  -i, --input <ruta>      Archivo GeoJSON de entrada
  -o, --output <ruta>     Archivo JSON de salida (por defecto: src/tracks/<nombre>.json)
  -p, --pick              Abre el selector gráfico de archivos del sistema operativo
  -s, --slope <pct>       Pendiente simulada en % si no hay elevación (por defecto: 5.5)
  -r, --reverse           Invierte el sentido del trazado resultante
  -d, --decimals <n>      Decimales de redondeo (por defecto: 2)
      --ignore-elevation  Ignora la 3ª coordenada (altitud) y usa pendiente simulada
      --pretty            Formatea el JSON con indentación en lugar de una sola línea
  -h, --help              Muestra esta ayuda

Ejemplos:
  node scripts/osm-to-track.js
  node scripts/osm-to-track.js --pick
  node scripts/osm-to-track.js raw/rabassada.geojson
  node scripts/osm-to-track.js -i raw/tramo.geojson -o src/tracks/tramo.json -s 6 --reverse
`.trimStart();
}

/**
 * Lists .geojson / .json files inside <cwd>/raw, placing rabassada.geojson first if found.
 */
export function listRawGeoJSONFiles(cwd = process.cwd()) {
  const rawDir = path.join(cwd, 'raw');
  if (!fs.existsSync(rawDir)) return [];

  let entries;
  try {
    const stat = fs.statSync(rawDir);
    if (!stat.isDirectory()) return [];
    entries = fs.readdirSync(rawDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (ext !== '.geojson' && ext !== '.json') continue;

    const fullPath = path.join(rawDir, entry.name);
    let isFile = entry.isFile();
    if (!isFile && entry.isSymbolicLink()) {
      try {
        isFile = fs.statSync(fullPath).isFile();
      } catch {
        isFile = false;
      }
    }
    if (!isFile) continue;

    files.push({
      name: entry.name,
      relPath: path.join('raw', entry.name),
      fullPath,
    });
  }

  files.sort((a, b) => {
    const aIsDefault = a.name.toLowerCase() === 'rabassada.geojson';
    const bIsDefault = b.name.toLowerCase() === 'rabassada.geojson';
    if (aIsDefault && !bIsDefault) return -1;
    if (!aIsDefault && bIsDefault) return 1;
    return a.name.localeCompare(b.name, 'es');
  });

  return files;
}

/**
 * Opens a native OS file picker dialog (Windows PowerShell, macOS AppleScript, Linux zenity/kdialog).
 */
export function openNativeFileDialog(cwd = process.cwd()) {
  if (process.platform === 'win32') {
    const psScript = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$dlg = New-Object System.Windows.Forms.OpenFileDialog',
      '$dlg.Title = "Selecciona un archivo GeoJSON"',
      '$dlg.Filter = "GeoJSON (*.geojson;*.json)|*.geojson;*.json|Todos (*.*)|*.*"',
      'if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.FileName }',
    ].join('; ');
    const res = spawnSync('powershell', ['-NoProfile', '-Sta', '-Command', psScript], {
      encoding: 'utf8',
    });
    if (res.error) {
      return { status: 'unavailable', reason: res.error.message };
    }
    if (res.status === 0) {
      const selected = (res.stdout || '').trim();
      return selected ? { status: 'ok', path: selected } : { status: 'cancelled' };
    }
    return {
      status: 'unavailable',
      reason: (res.stderr || '').trim() || 'No se pudo abrir el selector de Windows.',
    };
  }

  if (process.platform === 'darwin') {
    const res = spawnSync(
      'osascript',
      [
        '-e',
        'POSIX path of (choose file with prompt "Selecciona un archivo GeoJSON" of type {"geojson", "json", "public.json"})',
      ],
      { encoding: 'utf8' }
    );
    if (res.error) {
      return { status: 'unavailable', reason: res.error.message };
    }
    if (res.status === 0) {
      const selected = (res.stdout || '').trim();
      return selected ? { status: 'ok', path: selected } : { status: 'cancelled' };
    }
    const stderr = (res.stderr || '').trim();
    if (stderr.includes('-128') || /cancel/i.test(stderr)) {
      return { status: 'cancelled' };
    }
    return {
      status: 'unavailable',
      reason: stderr || 'No se pudo abrir el selector de macOS.',
    };
  }

  if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
    return {
      status: 'unavailable',
      reason: 'Entorno sin sesión gráfica (DISPLAY/WAYLAND_DISPLAY no definido).',
    };
  }

  const zenity = spawnSync(
    'zenity',
    [
      '--file-selection',
      '--title=Selecciona un archivo GeoJSON',
      '--file-filter=GeoJSON | *.geojson *.json',
      '--file-filter=Todos | *',
    ],
    { encoding: 'utf8', cwd }
  );
  if (!zenity.error) {
    if (zenity.status === 0) {
      const selected = (zenity.stdout || '').trim();
      return selected ? { status: 'ok', path: selected } : { status: 'cancelled' };
    }
    if (zenity.status === 1 || zenity.status === 5) {
      return { status: 'cancelled' };
    }
  }

  const kdialog = spawnSync(
    'kdialog',
    ['--getopenfilename', cwd, '*.geojson *.json|GeoJSON'],
    { encoding: 'utf8', cwd }
  );
  if (!kdialog.error) {
    if (kdialog.status === 0) {
      const selected = (kdialog.stdout || '').trim();
      return selected ? { status: 'ok', path: selected } : { status: 'cancelled' };
    }
    if (kdialog.status === 1) {
      return { status: 'cancelled' };
    }
  }

  return {
    status: 'unavailable',
    reason: 'No se encontró zenity ni kdialog en el sistema.',
  };
}

function cleanCoordinateSequence(coords) {
  if (!Array.isArray(coords)) return [];
  const cleaned = [];
  for (const c of coords) {
    if (!Array.isArray(c) || c.length < 2) continue;
    const lon = Number(c[0]);
    const lat = Number(c[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;

    const hasEle = c.length >= 3 && c[2] !== null && c[2] !== undefined && Number.isFinite(Number(c[2]));
    const point = hasEle ? [lon, lat, Number(c[2])] : [lon, lat];

    const prev = cleaned[cleaned.length - 1];
    if (prev && prev[0] === point[0] && prev[1] === point[1]) {
      continue;
    }
    cleaned.push(point);
  }
  return cleaned;
}

function parseOneway(props) {
  if (!props || typeof props !== 'object') return 'none';
  const raw = props.oneway;
  if (raw === true || raw === 1) return 'forward';
  if (raw === -1) return 'backward';
  if (typeof raw !== 'string') return 'none';
  const v = raw.trim().toLowerCase();
  if (v === 'yes' || v === 'true' || v === '1') return 'forward';
  if (v === '-1' || v === 'reverse') return 'backward';
  return 'none';
}

/**
 * Extracts all valid LineString/MultiLineString segments from a GeoJSON object.
 * Preserves per-segment oneway direction from Feature.properties.oneway and skips non-line geometries.
 */
export function extractSegments(geojson) {
  if (!geojson || typeof geojson !== 'object') {
    throw new Error('El contenido del GeoJSON no es un objeto válido.');
  }

  const segments = [];
  const segmentMeta = [];
  let skippedNonLine = 0;

  function visit(node, currentOneway = 'none') {
    if (!node || typeof node !== 'object') return;

    switch (node.type) {
      case 'FeatureCollection':
        if (Array.isArray(node.features)) {
          for (const f of node.features) visit(f, 'none');
        }
        break;
      case 'Feature':
        if (node.geometry) {
          visit(node.geometry, parseOneway(node.properties));
        }
        break;
      case 'GeometryCollection':
        if (Array.isArray(node.geometries)) {
          for (const g of node.geometries) visit(g, currentOneway);
        }
        break;
      case 'LineString': {
        const cleaned = cleanCoordinateSequence(node.coordinates);
        if (cleaned.length >= 2) {
          segments.push(cleaned);
          segmentMeta.push({ oneway: currentOneway });
        }
        break;
      }
      case 'MultiLineString':
        if (Array.isArray(node.coordinates)) {
          for (const line of node.coordinates) {
            const cleaned = cleanCoordinateSequence(line);
            if (cleaned.length >= 2) {
              segments.push(cleaned);
              segmentMeta.push({ oneway: currentOneway });
            }
          }
        }
        break;
      default:
        if (NON_LINE_GEOMETRIES.has(node.type)) {
          skippedNonLine += 1;
        }
        break;
    }
  }

  visit(geojson);

  if (segments.length === 0) {
    throw new Error(
      'No se encontró ninguna geometría LineString o MultiLineString con al menos 2 coordenadas válidas.'
    );
  }

  return { segments, segmentMeta, skippedNonLine };
}

/**
 * Orders and stitches multiple OSM ways/segments into one continuous polyline.
 * When segmentMeta provides OSM oneway tags with bifurcations (e.g. dual carriageways),
 * extracts a single continuous directed path between road terminals.
 */
export function orderSegments(segments, segmentMeta = null) {
  if (!Array.isArray(segments) || segments.length === 0) {
    throw new Error('Se requiere al menos un segmento para ordenar.');
  }

  const refLon = segments[0][0][0];
  const refLat = segments[0][0][1];
  const cosRefLat = Math.cos((refLat * Math.PI) / 180);

  const toMeters = (p) => [
    (p[0] - refLon) * METERS_PER_DEG_LON_AT_EQUATOR * cosRefLat,
    -(p[1] - refLat) * METERS_PER_DEG_LAT,
  ];

  const distMeters = (a, b) => {
    const [ax, az] = toMeters(a);
    const [bx, bz] = toMeters(b);
    return Math.hypot(bx - ax, bz - az);
  };

  const polylineLength = (coords) => {
    let sum = 0;
    for (let i = 1; i < coords.length; i++) {
      sum += distMeters(coords[i - 1], coords[i]);
    }
    return sum;
  };

  const cleanConsecutiveClosePoints = (ordered) => {
    const cleaned = [ordered[0]];
    for (let i = 1; i < ordered.length; i++) {
      if (distMeters(cleaned[cleaned.length - 1], ordered[i]) >= 1e-4) {
        cleaned.push(ordered[i]);
      }
    }
    return cleaned.length >= 2 ? cleaned : ordered;
  };

  const unitVec = (fromPt, toPt) => {
    const [fx, fz] = toMeters(fromPt);
    const [tx, tz] = toMeters(toPt);
    const dx = tx - fx;
    const dz = tz - fz;
    const len = Math.hypot(dx, dz);
    if (len < 1e-9) return [0, 0];
    return [dx / len, dz / len];
  };

  const outgoingDir = (chain) => {
    const last = chain[chain.length - 1];
    for (let k = chain.length - 2; k >= 0; k--) {
      if (distMeters(chain[k], last) > 1e-6) {
        return unitVec(chain[k], last);
      }
    }
    return [0, 0];
  };

  const incomingDir = (chain) => {
    const first = chain[0];
    for (let k = 1; k < chain.length; k++) {
      if (distMeters(first, chain[k]) > 1e-6) {
        return unitVec(first, chain[k]);
      }
    }
    return [0, 0];
  };

  const keyOf = (p) => `${Math.round(p[0] * 1e7)},${Math.round(p[1] * 1e7)}`;
  const segmentCount = segments.length;

  // Stage 0: Directed dual-carriageway extraction when OSM oneway tags and bifurcations exist
  const hasOneway =
    Array.isArray(segmentMeta) &&
    segmentMeta.length === segments.length &&
    segmentMeta.some((m) => m && m.oneway !== 'none');

  if (hasOneway && segments.length > 2) {
    const incidentWays = new Map();
    const nodes = new Map();
    const adj = new Map();
    const inDeg = new Map();
    const outDeg = new Map();

    const ensureNode = (k, coord) => {
      if (!nodes.has(k)) nodes.set(k, coord);
      if (!incidentWays.has(k)) incidentWays.set(k, new Set());
      if (!adj.has(k)) adj.set(k, []);
      if (!inDeg.has(k)) inDeg.set(k, 0);
      if (!outDeg.has(k)) outDeg.set(k, 0);
    };

    const addDirectedEdge = (u, v, wayIdx, rev, len) => {
      adj.get(u).push({ to: v, wayIdx, rev, len });
      outDeg.set(u, (outDeg.get(u) || 0) + 1);
      inDeg.set(v, (inDeg.get(v) || 0) + 1);
    };

    for (let i = 0; i < segments.length; i++) {
      const c = segments[i];
      const u = keyOf(c[0]);
      const v = keyOf(c[c.length - 1]);
      ensureNode(u, c[0]);
      ensureNode(v, c[c.length - 1]);
      incidentWays.get(u).add(i);
      incidentWays.get(v).add(i);

      const len = polylineLength(c);
      const ow = (segmentMeta[i] && segmentMeta[i].oneway) || 'none';
      if (ow === 'forward') {
        addDirectedEdge(u, v, i, false, len);
      } else if (ow === 'backward') {
        addDirectedEdge(v, u, i, true, len);
      } else {
        addDirectedEdge(u, v, i, false, len);
        addDirectedEdge(v, u, i, true, len);
      }
    }

    const hasBifurcation = [...incidentWays.values()].some((s) => s.size >= 3);
    if (hasBifurcation) {
      const terminals = [...nodes.keys()].filter(
        (k) =>
          incidentWays.get(k).size === 1 ||
          (inDeg.get(k) || 0) === 0 ||
          (outDeg.get(k) || 0) === 0
      );

      if (terminals.length >= 2) {
        const candidates = [];

        for (const s of terminals) {
          const dist = new Map([[s, 0]]);
          const prev = new Map();
          const visited = new Set();

          while (true) {
            let bestNode = null;
            let bestDist = Infinity;
            for (const [nodeKey, d] of dist.entries()) {
              if (!visited.has(nodeKey) && d < bestDist) {
                bestNode = nodeKey;
                bestDist = d;
              }
            }
            if (bestNode === null) break;
            visited.add(bestNode);

            for (const edge of adj.get(bestNode) || []) {
              const nd = bestDist + edge.len;
              if (nd < (dist.get(edge.to) ?? Infinity)) {
                dist.set(edge.to, nd);
                prev.set(edge.to, { from: bestNode, edge });
              }
            }
          }

          for (const t of terminals) {
            if (s === t || !dist.has(t)) continue;
            const pathEdges = [];
            let cur = t;
            while (cur !== s) {
              const step = prev.get(cur);
              if (!step) break;
              pathEdges.push(step.edge);
              cur = step.from;
            }
            if (cur === s && pathEdges.length > 0) {
              pathEdges.reverse();
              candidates.push({ s, t, pathLen: dist.get(t), pathEdges });
            }
          }
        }

        if (candidates.length > 0) {
          const maxLen = Math.max(...candidates.map((c) => c.pathLen));
          const topCandidates = candidates.filter((c) => c.pathLen >= maxLen * 0.99);
          const originalFirst = segments[0][0];

          let chosen = topCandidates[0];
          let chosenStartDist = distMeters(originalFirst, nodes.get(chosen.s));
          for (let i = 1; i < topCandidates.length; i++) {
            const cand = topCandidates[i];
            const d = distMeters(originalFirst, nodes.get(cand.s));
            if (
              d + 1e-3 < chosenStartDist ||
              (Math.abs(d - chosenStartDist) <= 1e-3 && cand.pathLen > chosen.pathLen)
            ) {
              chosen = cand;
              chosenStartDist = d;
            }
          }

          if (chosen.pathEdges.length >= 2 && chosen.pathEdges.length / segments.length >= 0.35) {
            const ordered = [];
            for (const edge of chosen.pathEdges) {
              let coords = segments[edge.wayIdx].slice();
              if (edge.rev) coords.reverse();
              if (ordered.length > 0) coords = coords.slice(1);
              ordered.push(...coords);
            }

            return {
              points: cleanConsecutiveClosePoints(ordered),
              warnings: [],
              segmentCount,
              usedSegmentCount: chosen.pathEdges.length,
              omittedSegmentCount: segmentCount - chosen.pathEdges.length,
            };
          }
        }
      }
    }
  }

  const warnings = [];
  let chains = segments.map((seg) => seg.slice());

  if (chains.length > 1) {
    // Stage 1: Fast exact degree-2 endpoint collapse
    let mergedInStage1 = true;
    while (mergedInStage1 && chains.length > 1) {
      mergedInStage1 = false;
      const endpointMap = new Map();

      for (let idx = 0; idx < chains.length; idx++) {
        const c = chains[idx];
        const sk = keyOf(c[0]);
        const ek = keyOf(c[c.length - 1]);
        if (!endpointMap.has(sk)) endpointMap.set(sk, []);
        endpointMap.get(sk).push({ chainIdx: idx, end: 'start' });
        if (!endpointMap.has(ek)) endpointMap.set(ek, []);
        endpointMap.get(ek).push({ chainIdx: idx, end: 'end' });
      }

      for (const entries of endpointMap.values()) {
        if (entries.length !== 2) continue;
        const [a, b] = entries;
        if (a.chainIdx === b.chainIdx) continue;

        let chainA = chains[a.chainIdx];
        let chainB = chains[b.chainIdx];
        if (a.end === 'start') chainA = chainA.slice().reverse();
        if (b.end === 'end') chainB = chainB.slice().reverse();

        const combined = chainA.concat(chainB.slice(1));
        const keepIdx = Math.min(a.chainIdx, b.chainIdx);
        const dropIdx = Math.max(a.chainIdx, b.chainIdx);
        chains[keepIdx] = combined;
        chains.splice(dropIdx, 1);
        mergedInStage1 = true;
        break;
      }
    }

    // Stage 2: Greedy minimum-distance + tangent-continuity merger
    const isBetterCandidate = (cand, best) => {
      if (!best) return true;
      if (cand.dist <= 2 && best.dist <= 2) {
        if (Math.abs(cand.cos - best.cos) > 1e-9) {
          return cand.cos > best.cos;
        }
        return cand.dist < best.dist;
      }
      return cand.dist < best.dist;
    };

    while (chains.length > 1) {
      let best = null;

      for (let i = 0; i < chains.length; i++) {
        for (let j = i + 1; j < chains.length; j++) {
          const ci = chains[i];
          const cj = chains[j];

          const combinations = [
            { revA: false, revB: false }, // end-start
            { revA: false, revB: true },  // end-end
            { revA: true, revB: false },  // start-start
            { revA: true, revB: true },   // start-end
          ];

          for (const { revA, revB } of combinations) {
            const chainA = revA ? ci.slice().reverse() : ci;
            const chainB = revB ? cj.slice().reverse() : cj;
            const dist = distMeters(chainA[chainA.length - 1], chainB[0]);
            const v1 = outgoingDir(chainA);
            const v2 = incomingDir(chainB);
            const cos = v1[0] * v2[0] + v1[1] * v2[1];

            const candidate = { i, j, chainA, chainB, dist, cos };
            if (isBetterCandidate(candidate, best)) {
              best = candidate;
            }
          }
        }
      }

      if (best.dist > 5) {
        warnings.push(`Separación de ${best.dist.toFixed(1)} m al unir segmentos.`);
      }

      const tail = best.dist <= 0.5 ? best.chainB.slice(1) : best.chainB;
      chains[best.i] = best.chainA.concat(tail);
      chains.splice(best.j, 1);
    }
  }

  const ordered = chains[0].slice();

  // Orient according to first original point
  const originalFirst = segments[0][0];
  const distToStart = distMeters(originalFirst, ordered[0]);
  const distToEnd = distMeters(originalFirst, ordered[ordered.length - 1]);
  if (distToEnd + 1e-3 < distToStart) {
    ordered.reverse();
  }

  return {
    points: cleanConsecutiveClosePoints(ordered),
    warnings,
    segmentCount,
    usedSegmentCount: segmentCount,
    omittedSegmentCount: 0,
  };
}

/**
 * Converts a parsed GeoJSON object into 3D track coordinates [{ x, y, z }, ...].
 */
export function convertGeoJSONToTrack(geojson, options = {}) {
  const {
    slopePercent = DEFAULT_SLOPE_PERCENT,
    reverse = false,
    decimals = DEFAULT_DECIMALS,
    ignoreElevation = false,
  } = options;

  const { segments, segmentMeta, skippedNonLine } = extractSegments(geojson);
  const {
    points: orderedPoints,
    warnings,
    segmentCount,
    usedSegmentCount,
    omittedSegmentCount,
  } = orderSegments(segments, segmentMeta);
  const points = reverse ? orderedPoints.slice().reverse() : orderedPoints;

  const lon0 = points[0][0];
  const lat0 = points[0][1];
  const cosLat0 = Math.cos((lat0 * Math.PI) / 180);

  const hasRealElevation =
    !ignoreElevation &&
    points.every((p) => Number.isFinite(p[2])) &&
    points.some((p) => p[2] !== 0);

  const ele0 = hasRealElevation ? points[0][2] : 0;
  const factor = 10 ** decimals;
  const round = (v) => {
    const r = Math.round(v * factor) / factor;
    return r === 0 ? 0 : r;
  };

  const track = [];
  let cumDist = 0;
  let prevRawX = 0;
  let prevRawZ = 0;

  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  let minZ = 0;
  let maxZ = 0;

  for (let i = 0; i < points.length; i++) {
    const [lon, lat, ele] = points[i];
    const rawX = i === 0 ? 0 : (lon - lon0) * METERS_PER_DEG_LON_AT_EQUATOR * cosLat0;
    const rawZ = i === 0 ? 0 : -(lat - lat0) * METERS_PER_DEG_LAT;

    if (i > 0) {
      cumDist += Math.hypot(rawX - prevRawX, rawZ - prevRawZ);
    }
    prevRawX = rawX;
    prevRawZ = rawZ;

    const rawY =
      i === 0
        ? 0
        : hasRealElevation
          ? ele - ele0
          : cumDist * (slopePercent / 100);

    const pt = {
      x: round(rawX),
      y: round(rawY),
      z: round(rawZ),
    };
    track.push(pt);

    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
    if (pt.z < minZ) minZ = pt.z;
    if (pt.z > maxZ) maxZ = pt.z;
  }

  return {
    track,
    stats: {
      segmentCount,
      usedSegmentCount,
      omittedSegmentCount,
      skippedNonLine,
      pointCount: track.length,
      totalLengthMeters: cumDist,
      elevationMode: hasRealElevation ? 'geojson' : 'simulated',
      slopePercent,
      minY,
      maxY,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ },
      warnings,
    },
  };
}

function defaultOutputPathFor(inputPath) {
  const baseName = path.basename(inputPath, path.extname(inputPath)) || 'track';
  return path.join('src', 'tracks', `${baseName}.json`);
}

function readAndParseGeoJSON(filePath) {
  const rawContent = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(rawContent);
}

function isReadableFile(filePath) {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function createPromptReader() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: Boolean(process.stdin.isTTY),
  });

  const lineQueue = [];
  const waiters = [];
  let closed = false;

  rl.on('line', (line) => {
    if (waiters.length > 0) {
      const resolve = waiters.shift();
      resolve({ value: line, eof: false });
    } else {
      lineQueue.push(line);
    }
  });

  rl.on('close', () => {
    closed = true;
    while (waiters.length > 0) {
      const resolve = waiters.shift();
      resolve({ value: null, eof: true });
    }
  });

  return {
    async question(promptText) {
      process.stdout.write(promptText);
      if (lineQueue.length > 0) {
        return lineQueue.shift();
      }
      if (closed) {
        return null;
      }
      const res = await new Promise((resolve) => waiters.push(resolve));
      return res.eof ? null : res.value;
    },
    close() {
      rl.close();
    },
  };
}

async function runInteractiveSelection(cwd, args, rl) {
  let selectedInput = null;
  let parsedGeoJSON = null;

  while (!selectedInput) {
    const rawFiles = listRawGeoJSONFiles(cwd);

    console.log('\n=== Conversor GeoJSON -> Puntos 3D (x, y, z) ===');
    if (rawFiles.length > 0) {
      console.log('Archivos detectados en raw/:');
      rawFiles.forEach((f, idx) => {
        console.log(`  ${idx + 1}. ${f.relPath}`);
      });
    } else {
      console.log('No se detectaron archivos .geojson/.json en raw/.');
    }

    const defaultHint = rawFiles.length > 0 ? ' [Enter = 1]' : '';
    const promptMsg = `\nElige número${rawFiles.length > 0 ? ` (1-${rawFiles.length})` : ''}, escribe 'e' para abrir explorador, 'q' para salir o pega una ruta${defaultHint}: `;

    const answer = await rl.question(promptMsg);
    if (answer === null) {
      return { cancelled: true };
    }

    const trimmed = answer.trim();
    if (trimmed.toLowerCase() === 'q') {
      return { cancelled: true };
    }

    let candidate = null;
    if (trimmed === '') {
      if (rawFiles.length > 0) {
        candidate = rawFiles[0].relPath;
      } else {
        console.log('Por favor, indica la ruta a un archivo GeoJSON o escribe "e".');
        continue;
      }
    } else if (trimmed.toLowerCase() === 'e') {
      const dlg = openNativeFileDialog(cwd);
      if (dlg.status === 'ok') {
        candidate = dlg.path;
      } else if (dlg.status === 'cancelled') {
        console.log('Selección de archivo cancelada.');
        continue;
      } else {
        console.log(`No se pudo abrir el explorador nativo: ${dlg.reason}`);
        continue;
      }
    } else if (/^\d+$/.test(trimmed) && rawFiles.length > 0) {
      const idx = Number(trimmed) - 1;
      if (idx >= 0 && idx < rawFiles.length) {
        candidate = rawFiles[idx].relPath;
      } else {
        console.log(`Número fuera de rango. Debe estar entre 1 y ${rawFiles.length}.`);
        continue;
      }
    } else {
      candidate = normalizeInputPath(answer);
    }

    if (!candidate || !isReadableFile(candidate)) {
      console.log(`Archivo no encontrado o no legible: ${candidate || '(vacío)'}`);
      continue;
    }

    try {
      const json = readAndParseGeoJSON(candidate);
      extractSegments(json);
      selectedInput = candidate;
      parsedGeoJSON = json;
    } catch (err) {
      console.log(`Error al leer GeoJSON "${candidate}": ${err.message}`);
    }
  }

  // Determine if GeoJSON already contains real elevation
  const { segments } = extractSegments(parsedGeoJSON);
  const allPoints = segments.flat();
  const hasRealEle =
    !args.ignoreElevation &&
    allPoints.every((p) => Number.isFinite(p[2])) &&
    allPoints.some((p) => p[2] !== 0);

  let selectedOutput = args.output ? normalizeInputPath(args.output) : null;
  if (!selectedOutput) {
    const defaultOut = defaultOutputPathFor(selectedInput);
    const outAnswer = await rl.question(`Archivo de salida [${defaultOut}]: `);
    if (outAnswer === null) {
      return { cancelled: true };
    }
    const cleanedOut = normalizeInputPath(outAnswer);
    selectedOutput = cleanedOut || defaultOut;
  }

  let slopePercent = args.slope;
  if (!args.slopeProvided && !hasRealEle) {
    while (true) {
      const slopeAnswer = await rl.question(`Pendiente simulada en % [${DEFAULT_SLOPE_PERCENT}]: `);
      if (slopeAnswer === null) {
        return { cancelled: true };
      }
      const trimmedSlope = slopeAnswer.trim();
      if (trimmedSlope === '') {
        slopePercent = DEFAULT_SLOPE_PERCENT;
        break;
      }
      try {
        slopePercent = parseSlopeValue(trimmedSlope);
        break;
      } catch (err) {
        console.log(err.message);
      }
    }
  }

  return {
    cancelled: false,
    inputPath: selectedInput,
    outputPath: selectedOutput,
    slopePercent,
    geojson: parsedGeoJSON,
  };
}

function printSummary(inputPath, outputPath, stats, byteLength) {
  const {
    segmentCount,
    usedSegmentCount = segmentCount,
    omittedSegmentCount = 0,
    skippedNonLine,
    pointCount,
    totalLengthMeters,
    elevationMode,
    slopePercent,
    minY,
    maxY,
    bounds,
    warnings,
  } = stats;

  const km = (totalLengthMeters / 1000).toFixed(3);
  const elevLabel =
    elevationMode === 'geojson'
      ? `GeoJSON real (rango Y: ${minY} m a ${maxY} m)`
      : `Simulada al ${slopePercent}% (rango Y: ${minY} m a ${maxY} m)`;

  const notes = [];
  if (omittedSegmentCount > 0) {
    notes.push(`${omittedSegmentCount} tramo(s) de sentido contrario omitido(s)`);
  }
  if (skippedNonLine > 0) {
    notes.push(`${skippedNonLine} geometría(s) no lineal(es) omitida(s)`);
  }
  const segLabel =
    omittedSegmentCount > 0
      ? `${usedSegmentCount} de ${segmentCount} way(s) en un sentido`
      : `${segmentCount} way(s) ordenado(s)`;

  console.log('\nConversión completada:');
  console.log(`  Entrada:    ${inputPath}`);
  console.log(`  Salida:     ${outputPath} (${byteLength} bytes)`);
  console.log(`  Segmentos:  ${segLabel}${notes.length > 0 ? ` (${notes.join('; ')})` : ''}`);
  console.log(`  Puntos:     ${pointCount}`);
  console.log(`  Longitud:   ${totalLengthMeters.toFixed(1)} m (${km} km)`);
  console.log(`  Elevación:  ${elevLabel}`);
  console.log(
    `  Límites:    X[${bounds.minX}, ${bounds.maxX}]  Y[${bounds.minY}, ${bounds.maxY}]  Z[${bounds.minZ}, ${bounds.maxZ}]`
  );

  if (warnings.length > 0) {
    console.log('  Avisos:');
    for (const w of warnings) {
      console.log(`    - ${w}`);
    }
  }
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    console.log(getUsageText());
    return;
  }

  const cwd = process.cwd();
  const isInteractive = Boolean(process.stdin.isTTY || process.env.FORCE_INTERACTIVE === '1');

  let inputPath = args.input ? normalizeInputPath(args.input) : null;
  let outputPath = args.output ? normalizeInputPath(args.output) : null;
  let slopePercent = args.slope;
  let geojson = null;

  let rl = null;
  try {
    if (args.pick) {
      const dlg = openNativeFileDialog(cwd);
      if (dlg.status === 'ok') {
        inputPath = dlg.path;
      } else if (dlg.status === 'cancelled') {
        if (!isInteractive) {
          console.log('Selección de archivo cancelada.');
          return;
        }
        console.log('Selector cancelado; pasando al menú interactivo.');
      } else {
        if (!isInteractive) {
          throw new Error(`No se pudo abrir el selector gráfico: ${dlg.reason}`);
        }
        console.log(`Selector gráfico no disponible (${dlg.reason}). Pasando al menú interactivo.`);
      }
    }

    if (!inputPath) {
      if (isInteractive) {
        rl = createPromptReader();
        const sel = await runInteractiveSelection(cwd, args, rl);
        if (sel.cancelled) {
          console.log('Operación cancelada.');
          return;
        }
        inputPath = sel.inputPath;
        outputPath = sel.outputPath;
        slopePercent = sel.slopePercent;
        geojson = sel.geojson;
      } else {
        const defaultRaw = path.join('raw', 'rabassada.geojson');
        if (isReadableFile(path.join(cwd, defaultRaw))) {
          inputPath = defaultRaw;
        } else {
          console.error(
            'Error: No se especificó ningún archivo GeoJSON de entrada y no existe raw/rabassada.geojson.\n'
          );
          console.error(getUsageText());
          process.exit(1);
        }
      }
    }

    const resolvedInput = path.resolve(cwd, inputPath);
    if (!isReadableFile(resolvedInput)) {
      throw new Error(`No se encuentra el archivo de entrada: ${inputPath}`);
    }

    if (!geojson) {
      geojson = readAndParseGeoJSON(resolvedInput);
    }

    if (!outputPath) {
      outputPath = defaultOutputPathFor(inputPath);
    }

    const { track, stats } = convertGeoJSONToTrack(geojson, {
      slopePercent,
      reverse: args.reverse,
      decimals: args.decimals,
      ignoreElevation: args.ignoreElevation,
    });

    const resolvedOutput = path.resolve(cwd, outputPath);
    fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
    const serialized = args.pretty
      ? `${JSON.stringify(track, null, 2)}\n`
      : JSON.stringify(track);

    fs.writeFileSync(resolvedOutput, serialized, 'utf8');
    printSummary(inputPath, outputPath, stats, Buffer.byteLength(serialized, 'utf8'));
  } finally {
    if (rl) {
      rl.close();
    }
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  });
}
