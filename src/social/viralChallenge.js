const PROFILE_STORAGE_KEY = 'racingspain_viral_profile_v1';
export const PUBLIC_GAME_URL = 'https://hossbzn.github.io/RacingSpain/';

export const VALID_CAR_IDS = ['iberico', 'bavaria', 'torino', 'fuji', 'stuttgart', 'bologna'];
export const VALID_WEATHER_IDS = ['day', 'sunset', 'night', 'rain'];
export const VALID_MODE_IDS = ['time', 'race', 'drift', 'daily'];

export const CAR_DISPLAY_NAMES = {
  iberico: "Ibiza Kit Car '97",
  bavaria: "Bavaria M30 Evo '91",
  torino: "Torino Delta Evo '93",
  fuji: "Fuji 555 WRC '97",
  stuttgart: "Stuttgart 964 RS '92",
  bologna: "Bologna Diablo SV '95",
};

const WEATHER_EMOJIS = {
  day: '☀️',
  sunset: '🌇',
  night: '🌙',
  rain: '🌧️',
};

const WEATHER_LABELS = {
  day: 'Migdia',
  sunset: 'Capvespre',
  night: 'Nit',
  rain: 'Pluja',
};

export const LOCAL_LEGENDS = [
  { id: 'lg_1', name: 'CARLES · SARRIÀ', carId: 'bologna', timeMs: 126800, isLegend: true },
  { id: 'lg_2', name: 'ORIOL · TIBIDABO', carId: 'stuttgart', timeMs: 131400, isLegend: true },
  { id: 'lg_3', name: 'LAIA · GRÀCIA', carId: 'fuji', timeMs: 134900, isLegend: true },
  { id: 'lg_4', name: 'MARC · EIXAMPLE', carId: 'torino', timeMs: 139600, isLegend: true },
  { id: 'lg_5', name: 'PAU · VALLVIDRERA', carId: 'bavaria', timeMs: 146200, isLegend: true },
  { id: 'lg_6', name: 'NÚRIA · SANT CUGAT', carId: 'iberico', timeMs: 153800, isLegend: true },
  { id: 'lg_7', name: 'JORDI · HORTA', carId: 'bavaria', timeMs: 164500, isLegend: true },
  { id: 'lg_8', name: 'ÀLEX · POBLENOU', carId: 'iberico', timeMs: 178400, isLegend: true },
];

export function formatTimeStr(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '--:--.--';
  const clamped = Math.max(0, Math.round(ms));
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const hund = Math.floor((clamped % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hund).padStart(2, '0')}`;
}

export function sanitizeDriverName(raw) {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
  return cleaned.length >= 2 ? cleaned : 'PILOTO BCN';
}

export function derivePlateFromName(name) {
  const clean = sanitizeDriverName(name);
  if (clean === 'PILOTO BCN') return 'B-1417-RS';
  const letters = clean.replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'RS';
  return `B-1417-${letters.slice(0, 2)}`;
}

export function loadDriverProfile() {
  const fallback = {
    name: 'PILOTO BCN',
    plate: 'B-1417-RS',
    dailyStreak: 0,
    lastDailyDate: null,
    dailyRecords: {},
    carBests: {},
  };
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const name = sanitizeDriverName(parsed?.name || fallback.name);
    return {
      name,
      plate: typeof parsed?.plate === 'string' && parsed.plate ? parsed.plate : derivePlateFromName(name),
      dailyStreak: Number.isFinite(parsed?.dailyStreak) ? Math.max(0, Math.round(parsed.dailyStreak)) : 0,
      lastDailyDate: typeof parsed?.lastDailyDate === 'string' ? parsed.lastDailyDate : null,
      dailyRecords: parsed?.dailyRecords && typeof parsed.dailyRecords === 'object' ? parsed.dailyRecords : {},
      carBests: parsed?.carBests && typeof parsed.carBests === 'object' ? parsed.carBests : {},
    };
  } catch {
    return fallback;
  }
}

export function saveDriverProfile(profile) {
  if (typeof window === 'undefined' || !window.localStorage) return profile;
  const cleanName = sanitizeDriverName(profile?.name);
  const next = {
    ...profile,
    name: cleanName,
    plate: derivePlateFromName(cleanName),
  };
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function getMadridDateKey(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function daysBetweenDateKeys(aKey, bKey) {
  const [ay, am, ad] = aKey.split('-').map(Number);
  const [by, bm, bd] = bKey.split('-').map(Number);
  const aUtc = Date.UTC(ay, am - 1, ad);
  const bUtc = Date.UTC(by, bm - 1, bd);
  return Math.round((bUtc - aUtc) / 86400000);
}

export function getDailyChallenge(date = new Date()) {
  const dateKey = getMadridDateKey(date);
  const dayNumber = Math.max(1, daysBetweenDateKeys('2026-12-01', dateKey) + 1);
  const h = hashString(`bp1417_${dateKey}`);

  const carId = VALID_CAR_IDS[h % VALID_CAR_IDS.length];
  const weather = VALID_WEATHER_IDS[(h >>> 4) % VALID_WEATHER_IDS.length];

  const titlesByWeather = {
    rain: ['Pluja a La Paella', 'Diluvio en Collserola', 'Asfalto Mojado BP-1417'],
    night: ['Nit de Grup A', 'Fars al Tibidabo', 'Nocturna L\'Arrabassada'],
    sunset: ['Capvespre al Mirador', 'Hora Daurada BCN', 'Sol Ponent Collserola'],
    day: ['Attack a Ple Sol', 'Crono Matinal BP-1417', 'Pujada Rècord Migdia'],
  };
  const titlePool = titlesByWeather[weather] || titlesByWeather.day;
  const title = titlePool[(h >>> 8) % titlePool.length];

  const baseGoldByCar = {
    iberico: 146000,
    bavaria: 138000,
    torino: 133000,
    fuji: 131500,
    stuttgart: 130000,
    bologna: 126500,
  };
  const weatherFactor = weather === 'rain' ? 1.07 : weather === 'night' ? 1.025 : weather === 'sunset' ? 1.01 : 1.0;
  const goldMs = Math.round((baseGoldByCar[carId] || 135000) * weatherFactor);
  const silverMs = Math.round(goldMs * 1.075);
  const bronzeMs = Math.round(goldMs * 1.18);

  return {
    dateKey,
    dayNumber,
    carId,
    carName: CAR_DISPLAY_NAMES[carId] || carId,
    weather,
    weatherIcon: WEATHER_EMOJIS[weather] || '☀️',
    weatherLabel: WEATHER_LABELS[weather] || 'Migdia',
    title,
    goldMs,
    silverMs,
    bronzeMs,
  };
}

export function recordDailyCompletion(dateKey, timeMs, medalCls = 'bronze') {
  const profile = loadDriverProfile();
  const prevRec = profile.dailyRecords[dateKey];
  const isNewDailyBest = !prevRec || timeMs < prevRec.bestMs;

  let nextStreak = profile.dailyStreak || 0;
  if (profile.lastDailyDate !== dateKey) {
    const gapDays = profile.lastDailyDate ? daysBetweenDateKeys(profile.lastDailyDate, dateKey) : null;
    if (gapDays === 1) {
      nextStreak += 1;
    } else if (gapDays === 0) {
      nextStreak = Math.max(1, nextStreak);
    } else {
      nextStreak = 1;
    }
  } else {
    nextStreak = Math.max(1, nextStreak);
  }

  const medalOrder = { master: 4, gold: 3, silver: 2, bronze: 1 };
  const prevMedalRank = medalOrder[prevRec?.medal] || 0;
  const curMedalRank = medalOrder[medalCls] || 1;
  const nextMedal = curMedalRank >= prevMedalRank ? medalCls : prevRec.medal;

  const updated = saveDriverProfile({
    ...profile,
    dailyStreak: nextStreak,
    lastDailyDate: dateKey,
    dailyRecords: {
      ...profile.dailyRecords,
      [dateKey]: {
        bestMs: prevRec ? Math.min(prevRec.bestMs, Math.round(timeMs)) : Math.round(timeMs),
        medal: nextMedal,
      },
    },
  });

  return {
    profile: updated,
    isNewDailyBest,
    streak: updated.dailyStreak,
  };
}

export function updatePersonalCarBest(carId, timeMs) {
  if (!VALID_CAR_IDS.includes(carId) || !Number.isFinite(timeMs) || timeMs < 15000) return false;
  const profile = loadDriverProfile();
  const prev = profile.carBests?.[carId];
  const isNew = !prev || timeMs < prev;
  if (isNew) {
    saveDriverProfile({
      ...profile,
      carBests: {
        ...(profile.carBests || {}),
        [carId]: Math.round(timeMs),
      },
    });
  }
  return isNew;
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64Url) {
  const norm = String(b64Url || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  let bytes;
  if (typeof atob === 'function') {
    const bin = atob(padded);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    bytes = new Uint8Array(Buffer.from(padded, 'base64'));
  }
  return new TextDecoder().decode(bytes);
}

export function synthesizeGhostSamples(totalTimeMs, finishDistance = 5900, count = 26) {
  const safeTotal = Math.max(45000, Math.round(totalTimeMs || 140000));
  const out = [];
  for (let i = 0; i < count; i++) {
    const frac = i / Math.max(1, count - 1);
    const wave = Math.sin(frac * Math.PI * 6) * 0.015;
    const t = Math.round(safeTotal * (frac + wave * (1 - frac) * frac));
    const d = Number((finishDistance * frac).toFixed(2));
    const lat = Number((Math.sin(frac * Math.PI * 10) * 1.9).toFixed(2));
    out.push({ t, d, lat, da: 0 });
  }
  out[0].t = 0;
  out[out.length - 1].t = safeTotal;
  return out;
}

export function sampleCompactGhost(samples, targetCount = 22) {
  if (!Array.isArray(samples) || samples.length < 4) return [];
  const startD = samples[0].d || 0;
  const endD = samples[samples.length - 1].d || 5900;
  const spanD = Math.max(100, endD - startD);
  const compact = [];
  let cursor = 0;

  for (let i = 0; i < targetCount; i++) {
    const targetD = startD + (i / (targetCount - 1)) * spanD;
    while (cursor < samples.length - 2 && samples[cursor + 1].d < targetD) {
      cursor++;
    }
    const a = samples[cursor];
    const b = samples[Math.min(samples.length - 1, cursor + 1)];
    const seg = Math.max(0.01, b.d - a.d);
    const alpha = Math.max(0, Math.min(1, (targetD - a.d) / seg));
    const t = a.t + (b.t - a.t) * alpha;
    const lat = a.lat + (b.lat - a.lat) * alpha;
    compact.push([Math.round(t / 100), Math.round(lat * 10)]);
  }
  return compact;
}

export function expandCompactGhost(compactSamples, totalTimeMs, finishDistance = 5900) {
  if (!Array.isArray(compactSamples) || compactSamples.length < 4) {
    return synthesizeGhostSamples(totalTimeMs, finishDistance);
  }
  const n = compactSamples.length;
  const out = [];
  let lastT = -1;
  for (let i = 0; i < n; i++) {
    const pair = compactSamples[i];
    if (!Array.isArray(pair) || pair.length < 2) continue;
    const rawT = Math.max(lastT + 10, Math.round((Number(pair[0]) || 0) * 100));
    lastT = rawT;
    const frac = i / Math.max(1, n - 1);
    const lat = Math.max(-6, Math.min(6, (Number(pair[1]) || 0) / 10));
    out.push({
      t: rawT,
      d: Number((finishDistance * frac).toFixed(2)),
      lat: Number(lat.toFixed(2)),
      da: 0,
    });
  }
  if (out.length < 4) return synthesizeGhostSamples(totalTimeMs, finishDistance);
  if (Number.isFinite(totalTimeMs) && totalTimeMs > 10000) {
    out[out.length - 1].t = Math.max(out[out.length - 1].t, Math.round(totalTimeMs));
  }
  // Estimate subtle drift slip angle from lateral change
  for (let i = 1; i < out.length - 1; i++) {
    const dLat = out[i + 1].lat - out[i - 1].lat;
    const dd = Math.max(1, out[i + 1].d - out[i - 1].d);
    out[i].da = Number(Math.max(-0.32, Math.min(0.32, (dLat / dd) * 1.4)).toFixed(3));
  }
  return out;
}

export function encodeChallengeLink({
  driverName = 'PILOTO BCN',
  carId = 'torino',
  weather = 'day',
  mode = 'time',
  timeMs,
  driftScore = 0,
  topSpeedKmh = 0,
  radarKmh = 0,
  sectorColors = 'GGG',
  dayNumber = 0,
  ghostSamples = [],
  finishDistance = 5900,
  baseUrl = PUBLIC_GAME_URL,
}) {
  const safeCar = VALID_CAR_IDS.includes(carId) ? carId : 'torino';
  const safeWeather = VALID_WEATHER_IDS.includes(weather) ? weather : 'day';
  const safeMode = VALID_MODE_IDS.includes(mode) ? mode : 'time';
  const safeTime = Math.max(45000, Math.round(timeMs || 140000));

  const payload = {
    v: 1,
    n: sanitizeDriverName(driverName),
    car: safeCar,
    w: safeWeather,
    m: safeMode,
    t: safeTime,
    d: Math.max(0, Math.round(driftScore || 0)),
    k: Math.max(0, Math.round(topSpeedKmh || 0)),
    r: Math.max(0, Math.round(radarKmh || 0)),
    s: String(sectorColors || 'GGG').slice(0, 3),
    day: Math.max(0, Math.round(dayNumber || 0)),
    g: sampleCompactGhost(ghostSamples, 14),
  };

  const token = toBase64Url(JSON.stringify(payload));
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}c=${token}`;
}

export function decodeChallengeFromUrl(searchStr = '', hashStr = '', finishDistance = 5900) {
  let token = '';
  try {
    const sp = new URLSearchParams(searchStr || '');
    token = sp.get('c') || '';
    if (!token && hashStr) {
      const cleanedHash = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
      const hp = new URLSearchParams(cleanedHash);
      token = hp.get('c') || '';
    }
  } catch {
    return null;
  }
  if (!token || token.length < 8 || token.length > 2400) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(token));
    if (!parsed || parsed.v !== 1) return null;
    const carId = VALID_CAR_IDS.includes(parsed.car) ? parsed.car : 'torino';
    const weather = VALID_WEATHER_IDS.includes(parsed.w) ? parsed.w : 'day';
    const mode = VALID_MODE_IDS.includes(parsed.m) ? parsed.m : 'time';
    const timeMs = Number(parsed.t);
    if (!Number.isFinite(timeMs) || timeMs < 40000 || timeMs > 900000) return null;

    return {
      driverName: sanitizeDriverName(parsed.n || 'RIVAL BCN'),
      carId,
      carName: CAR_DISPLAY_NAMES[carId] || carId,
      weather,
      mode,
      timeMs: Math.round(timeMs),
      driftScore: Number.isFinite(Number(parsed.d)) ? Math.max(0, Math.round(Number(parsed.d))) : 0,
      topSpeedKmh: Number.isFinite(Number(parsed.k)) ? Math.max(0, Math.round(Number(parsed.k))) : 0,
      radarKmh: Number.isFinite(Number(parsed.r)) ? Math.max(0, Math.round(Number(parsed.r))) : 0,
      sectorColors: typeof parsed.s === 'string' && parsed.s.length ? parsed.s.slice(0, 3) : 'GGG',
      dayNumber: Number.isFinite(Number(parsed.day)) ? Math.max(0, Math.round(Number(parsed.day))) : 0,
      ghostSamples: expandCompactGhost(parsed.g, Math.round(timeMs), finishDistance),
      rawToken: token,
    };
  } catch {
    return null;
  }
}

export function buildLocalLeaderboard(playerEntry, challengerEntry = null) {
  const entries = LOCAL_LEGENDS.map((l) => ({ ...l }));

  if (challengerEntry && Number.isFinite(challengerEntry.timeMs) && challengerEntry.timeMs > 0) {
    entries.push({
      id: 'challenger',
      name: `⚔️ ${sanitizeDriverName(challengerEntry.driverName || challengerEntry.name)}`,
      carId: challengerEntry.carId || 'torino',
      timeMs: Math.round(challengerEntry.timeMs),
      isChallenger: true,
    });
  }

  if (playerEntry && Number.isFinite(playerEntry.timeMs) && playerEntry.timeMs > 0) {
    entries.push({
      id: 'player',
      name: sanitizeDriverName(playerEntry.name || 'TÚ'),
      carId: playerEntry.carId || 'iberico',
      timeMs: Math.round(playerEntry.timeMs),
      isPlayer: true,
    });
  }

  entries.sort((a, b) => a.timeMs - b.timeMs);

  const ranked = entries.map((row, idx) => ({
    ...row,
    rank: idx + 1,
    carName: CAR_DISPLAY_NAMES[row.carId] || row.carId,
  }));

  const pIdx = ranked.findIndex((r) => r.isPlayer);
  const playerRank = pIdx >= 0 ? pIdx + 1 : ranked.length;
  const nextRow = pIdx > 0 ? ranked[pIdx - 1] : null;
  const gapToNextMs = nextRow && pIdx > 0 ? Math.max(0, ranked[pIdx].timeMs - nextRow.timeMs) : 0;

  return {
    rows: ranked,
    playerRank,
    totalRows: ranked.length,
    gapToNextMs,
    nextDriverName: nextRow ? nextRow.name : null,
  };
}

export function evaluateRunBadges(runSummary, duelResult = null, leaderboardRank = 99) {
  const badges = [];
  if (leaderboardRank === 1 || runSummary.medalCls === 'master') {
    badges.push({ id: 'king', icon: '👑', label: 'REY ARRABASSADA', tone: 'gold' });
  }
  if (duelResult?.won) {
    badges.push({ id: 'duel_win', icon: '⚔️', label: 'GUANTE DEVUELTO', tone: 'cyan' });
  }
  if ((runSummary.speedTrapKmh || 0) >= 180) {
    badges.push({ id: 'radar', icon: '📸', label: `RADAR ${runSummary.speedTrapKmh}`, tone: 'red' });
  }
  if ((runSummary.driftScore || 0) >= 8000) {
    badges.push({ id: 'drift', icon: '🔥', label: 'REY DEL DRIFT', tone: 'gold' });
  }
  if ((runSummary.flickCount || 0) >= 2) {
    badges.push({ id: 'flick', icon: '⚡', label: 'SCANDI MASTER', tone: 'cyan' });
  }
  if (!runSummary.startedMidStage && (runSummary.damagePct || 0) === 0) {
    badges.push({ id: 'clean', icon: '🛡️', label: 'IMPECABLE 0%', tone: 'green' });
  }
  if (runSummary.dailyInfo?.isDaily) {
    badges.push({ id: 'daily', icon: '📅', label: `RETO #${runSummary.dailyInfo.dayNumber}`, tone: 'amber' });
  }
  return badges.slice(0, 5);
}

export function computeSectorSquares(sectorColors = 'GGG') {
  const map = {
    G: '🟩',
    Y: '🟨',
    R: '🟥',
  };
  return String(sectorColors || 'GGG')
    .slice(0, 3)
    .split('')
    .map((c) => map[c] || '🟩')
    .join('');
}

export function buildViralShareText(runSummary, shareUrl = PUBLIC_GAME_URL) {
  const squares = computeSectorSquares(runSummary.sectorColors);
  const wIcon = WEATHER_EMOJIS[runSummary.weather] || '☀️';
  const wLabel = WEATHER_LABELS[runSummary.weather] || 'Migdia';
  const header = runSummary.dailyInfo?.isDaily
    ? `🏁 Racing Spain · Reto Diario #${runSummary.dailyInfo.dayNumber} · L'Arrabassada (BP-1417)`
    : `🏁 Racing Spain · Subida L'Arrabassada (BP-1417)`;

  const timeLine = `⏱️ ${formatTimeStr(runSummary.totalTimeMs)} ${runSummary.medalLabel || ''} · ${squares}`;
  const carLine = `🚗 ${runSummary.carName || CAR_DISPLAY_NAMES[runSummary.carId] || ''} · ${wIcon} ${wLabel}`;
  const statsParts = [];
  if (runSummary.speedTrapKmh > 0) statsParts.push(`📸 Radar Mirador: ${runSummary.speedTrapKmh} km/h`);
  if (runSummary.driftScore > 0) statsParts.push(`🔥 Drift: ${Number(runSummary.driftScore).toLocaleString()} pts`);
  const statsLine = statsParts.length ? statsParts.join(' · ') : '';

  let duelLine = '';
  if (runSummary.duelResult) {
    const absDelta = (Math.abs(runSummary.duelResult.deltaMs) / 1000).toFixed(2);
    duelLine = runSummary.duelResult.won
      ? `⚔️ ¡Le gané el fantasma a ${runSummary.duelResult.opponentName} por -${absDelta}s!`
      : `⚔️ A +${absDelta}s del fantasma de ${runSummary.duelResult.opponentName}`;
  }

  return [
    header,
    timeLine,
    carLine,
    statsLine,
    duelLine,
    `👇 ¿Mejoras mi fantasma en tu móvil o PC?\n${shareUrl}`,
  ]
    .filter(Boolean)
    .join('\n');
}
