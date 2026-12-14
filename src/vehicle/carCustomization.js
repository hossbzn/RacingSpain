import { CAR_CATALOG, getCarSpecById } from './carCatalog.js';

const STORAGE_KEY = 'racingspain_garage_custom_v2_90s';

export const PAINT_SWATCHES = [
  { id: 'kiwi_seat', name: 'Kiwi SEAT', hex: '#d6e619' },
  { id: 'henna_red', name: 'Rojo Henna', hex: '#dc2626' },
  { id: 'martini_white', name: 'Blanco Martini', hex: '#f5f6fa' },
  { id: 'wrc_555_blue', name: 'Azul 555 WRC', hex: '#124ec2' },
  { id: 'mint_964', name: 'Mint 964 RS', hex: '#2fd084' },
  { id: 'arancio_sv', name: 'Arancio Diablo', hex: '#ff6a14' },
  { id: 'ginestra_yellow', name: 'Amarillo Ginestra', hex: '#ffd100' },
  { id: 'avus_blue', name: 'Azul Avus', hex: '#1d4ed8' },
  { id: 'obsidian', name: 'Carbono Mate', hex: '#1e2430' },
  { id: 'rubystone', name: 'Rosa Rubystone', hex: '#d9387a' },
];

export const RIM_COLOR_SWATCHES = [
  { name: 'Plata', hex: '#e6edf6' },
  { name: 'Antracita', hex: '#28303e' },
  { name: 'Bronce', hex: '#c89b54' },
  { name: 'Blanco', hex: '#ffffff' },
  { name: 'Dorado', hex: '#ffd147' },
];

export const UNDERGLOW_OPTIONS = [
  { id: 'none', name: 'Sin Neón', hex: null },
  { id: 'cyan', name: 'Cian', hex: '#00e5ff' },
  { id: 'blue', name: 'Azul', hex: '#2678ff' },
  { id: 'lime', name: 'Verde', hex: '#38ff7a' },
  { id: 'amber', name: 'Naranja', hex: '#ff6b1a' },
  { id: 'magenta', name: 'Magenta', hex: '#ff2e93' },
];

export const FINISH_OPTIONS = [
  { id: 'gloss', label: 'Brillo' },
  { id: 'metallic', label: 'Metálico' },
  { id: 'matte', label: 'Mate' },
];

export const LIVERY_OPTIONS = [
  { id: 'clean', label: 'Limpio' },
  { id: 'stripes', label: 'Bandas GT' },
  { id: 'side', label: 'Lateral' },
  { id: 'rally92', label: 'Rally 92' },
];

export const SPOILER_OPTIONS = [
  { id: 'factory', label: 'Serie' },
  { id: 'none', label: 'Sin Alerón' },
  { id: 'ducktail', label: 'Ducktail' },
  { id: 'gt_wing', label: 'GT Carbono' },
];

export const SPLITTER_OPTIONS = [
  { id: 'factory', label: 'Serie' },
  { id: 'race', label: 'Splitter Race' },
];

export const RIM_STYLE_OPTIONS = [
  { id: '5spoke', label: '5 Radios' },
  { id: 'dish', label: 'Deep Dish' },
  { id: 'mesh', label: 'BBS Mesh' },
];

export const TUNING_PRESETS = {
  street: {
    label: 'Street Grip',
    patch: {
      frontCamber: 2.5,
      rearCamber: 2.0,
      rideHeight: -0.015,
      spoiler: 'factory',
      splitter: 'factory',
      engineStage: 1,
      nitroStage: 1,
      weightStage: 1,
    },
  },
  drift: {
    label: 'Drift Spec',
    patch: {
      frontCamber: 7.5,
      rearCamber: 9.0,
      rideHeight: -0.035,
      spoiler: 'ducktail',
      splitter: 'race',
      engineStage: 2,
      nitroStage: 3,
      weightStage: 2,
    },
  },
  rally: {
    label: 'Arrabassada Time Attack',
    patch: {
      frontCamber: 4.0,
      rearCamber: 3.5,
      rideHeight: -0.01,
      spoiler: 'gt_wing',
      splitter: 'race',
      engineStage: 3,
      nitroStage: 3,
      weightStage: 3,
    },
  },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function readAllStored() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllStored(map) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function getDefaultCustomization(carId) {
  const base = getCarSpecById(carId);
  return {
    ...(base.defaultCustom || {}),
    paintHex: base.defaultCustom?.paintHex || base.swatch || '#ffd100',
    finish: base.defaultCustom?.finish || 'gloss',
    livery: base.defaultCustom?.livery || 'clean',
    spoiler: base.defaultCustom?.spoiler || 'factory',
    splitter: base.defaultCustom?.splitter || 'factory',
    underglow: base.defaultCustom?.underglow ?? null,
    rimStyle: base.defaultCustom?.rimStyle || '5spoke',
    rimColor: base.defaultCustom?.rimColor || '#e6edf6',
    caliperColor: base.defaultCustom?.caliperColor || '#ff3b2f',
    wheelScale: base.defaultCustom?.wheelScale ?? 1.0,
    frontCamber: base.defaultCustom?.frontCamber ?? 2.5,
    rearCamber: base.defaultCustom?.rearCamber ?? 2.0,
    rideHeight: base.defaultCustom?.rideHeight ?? 0,
    engineStage: base.defaultCustom?.engineStage ?? 0,
    nitroStage: base.defaultCustom?.nitroStage ?? 0,
    weightStage: base.defaultCustom?.weightStage ?? 0,
  };
}

export function loadCarCustomization(carId) {
  const all = readAllStored();
  const def = getDefaultCustomization(carId);
  const saved = all[carId];
  if (!saved || typeof saved !== 'object') {
    return def;
  }
  return sanitizeCustomization({ ...def, ...saved }, def);
}

export function saveCarCustomization(carId, custom) {
  const all = readAllStored();
  const def = getDefaultCustomization(carId);
  const clean = sanitizeCustomization(custom, def);
  all[carId] = clean;
  writeAllStored(all);
  return clean;
}

export function resetCarCustomization(carId) {
  const all = readAllStored();
  delete all[carId];
  writeAllStored(all);
  return getDefaultCustomization(carId);
}

export function sanitizeCustomization(raw, fallback) {
  const f = fallback || getDefaultCustomization(CAR_CATALOG[0].id);
  return {
    paintHex: typeof raw.paintHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.paintHex) ? raw.paintHex : f.paintHex,
    finish: FINISH_OPTIONS.some((o) => o.id === raw.finish) ? raw.finish : f.finish,
    livery: LIVERY_OPTIONS.some((o) => o.id === raw.livery) ? raw.livery : f.livery,
    spoiler: SPOILER_OPTIONS.some((o) => o.id === raw.spoiler) ? raw.spoiler : f.spoiler,
    splitter: SPLITTER_OPTIONS.some((o) => o.id === raw.splitter) ? raw.splitter : f.splitter,
    underglow:
      raw.underglow === null || (typeof raw.underglow === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.underglow))
        ? raw.underglow
        : f.underglow,
    rimStyle: RIM_STYLE_OPTIONS.some((o) => o.id === raw.rimStyle) ? raw.rimStyle : f.rimStyle,
    rimColor: typeof raw.rimColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.rimColor) ? raw.rimColor : f.rimColor,
    caliperColor:
      typeof raw.caliperColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.caliperColor)
        ? raw.caliperColor
        : f.caliperColor,
    wheelScale: clamp(Number(raw.wheelScale ?? f.wheelScale), 0.9, 1.12),
    frontCamber: clamp(Number(raw.frontCamber ?? f.frontCamber), 0, 12),
    rearCamber: clamp(Number(raw.rearCamber ?? f.rearCamber), 0, 12),
    rideHeight: clamp(Number(raw.rideHeight ?? f.rideHeight), -0.06, 0.04),
    engineStage: clamp(Math.round(Number(raw.engineStage ?? f.engineStage)), 0, 3),
    nitroStage: clamp(Math.round(Number(raw.nitroStage ?? f.nitroStage)), 0, 3),
    weightStage: clamp(Math.round(Number(raw.weightStage ?? f.weightStage)), 0, 3),
  };
}

/**
 * Derive tuned physics + Poly Speed UI spec metrics + 0–30 s acceleration curve
 * from a base carCatalog entry and user customization state.
 */
export function computeTunedSpec(baseSpec, customInput) {
  const custom = sanitizeCustomization(customInput || {}, getDefaultCustomization(baseSpec.id));
  const eStage = custom.engineStage;
  const nStage = custom.nitroStage;
  const wStage = custom.weightStage;

  // Aero grip vs slight top speed drag tradeoff
  const spoilerGripBonus =
    custom.spoiler === 'gt_wing' ? 0.08 : custom.spoiler === 'ducktail' ? 0.035 : custom.spoiler === 'none' ? -0.02 : 0.015;
  const spoilerDragPenalty = custom.spoiler === 'gt_wing' ? 0.015 : custom.spoiler === 'none' ? -0.012 : 0;
  const splitterGripBonus = custom.splitter === 'race' ? 0.04 : 0;

  // Camber trade-off: high camber makes drifting easier + adds turn-in, slightly lowers straight grip
  const avgCamber = (custom.frontCamber + custom.rearCamber) * 0.5;
  const camberDriftBonus = (avgCamber / 12) * 0.16;
  const camberStraightGripOffset = -(Math.max(0, avgCamber - 4.5) / 7.5) * 0.06;

  // Engine & Weight effects
  const hpMult = 1 + eStage * 0.11;
  const weightMult = 1 - wStage * 0.055;
  const tunedHp = Math.round(baseSpec.hp * hpMult);
  const tunedWeightKg = Math.round(baseSpec.weightKg * weightMult);

  const powerToWeightRatio = (tunedHp / tunedWeightKg) / (baseSpec.hp / baseSpec.weightKg);

  const topSpeed =
    baseSpec.topSpeed * (1 + eStage * 0.042 - spoilerDragPenalty) + wStage * 0.35;
  const acceleration =
    baseSpec.acceleration * Math.pow(powerToWeightRatio, 0.85) * (1 + eStage * 0.065);
  const boostPower = 1.14 + nStage * 0.035;
  const boostCapacity = 100 + nStage * 18;
  const boostRate = baseSpec.boostRate * (1 + nStage * 0.14);

  const frontBiteBonus = (custom.frontCamber / 12) * 0.14 + (custom.splitter === 'race' ? 0.05 : 0);
  const rearSlideBias = (custom.rearCamber / 12) * 0.16;

  const maxLatG = clamp(
    (baseSpec.maxLatG || 2.15) +
      wStage * 0.06 +
      (custom.splitter === 'race' ? 0.05 : 0) +
      frontBiteBonus * 0.25 -
      rearSlideBias * 0.18,
    1.65,
    2.95
  );
  const brakeG = clamp((baseSpec.brakeG || 2.45) + wStage * 0.10, 1.9, 3.4);
  const aeroDownforceG = clamp(
    (baseSpec.aeroDownforceG || 0.12) +
      (custom.spoiler === 'gt_wing' ? 0.15 : custom.spoiler === 'ducktail' ? 0.05 : custom.spoiler === 'none' ? -0.04 : 0.02) +
      (custom.splitter === 'race' ? 0.05 : 0),
    0.02,
    0.85
  );
  const weightBiasF = baseSpec.weightBiasF ?? 0.52;
  const driftSlideGrip = clamp((baseSpec.driftSlideGrip ?? 0.80) - rearSlideBias * 0.25, 0.65, 0.92);

  const gripFactor = clamp(
    baseSpec.gripFactor * (1 + wStage * 0.035 + spoilerGripBonus + splitterGripBonus + camberStraightGripOffset),
    0.72,
    1.36
  );
  const driftFactor = clamp(baseSpec.driftFactor + camberDriftBonus, 0.68, 1.18);
  const turnRate = baseSpec.turnRate * (1 + wStage * 0.025 + (custom.frontCamber / 12) * 0.05);

  // Derived realistic display metrics
  const topKmh = Math.round(topSpeed * 3.6);
  const pw = tunedHp / (tunedWeightKg / 1000); // CV per metric ton
  const dtMult =
    baseSpec.drivetrain === 'AWD'
      ? 0.88
      : baseSpec.drivetrain === 'MR'
      ? 0.91
      : baseSpec.drivetrain === 'RR'
      ? 0.94
      : baseSpec.drivetrain === 'RWD'
      ? 1.0
      : 1.06;
  const zeroTo100 = clamp((1180 / Math.max(120, pw)) * dtMult, 2.3, 7.2);

  // Compute 0..30s speed samples (at t = 2, 4, 6, 9, 12, 16, 20, 25, 30s) for Poly Speed bar chart
  const sampleTimes = [2, 4, 6, 9, 12, 16, 20, 25, 30];
  const vmaxMs = topKmh / 3.6;
  const tau = clamp(zeroTo100 * 1.55, 4.0, 12.0);
  const accelCurve = sampleTimes.map((t) => {
    const vMs = vmaxMs * (1 - Math.exp(-t / tau));
    return {
      t,
      kmh: Math.round(vMs * 3.6),
      pct: Math.round((vMs / 82) * 100), // normalized against 295 km/h max bar height
    };
  });

  // Overall rating & class badge bump only when upgraded past stock
  const baseClassScore = Math.round(
    (tunedHp / Math.max(850, tunedWeightKg)) * 980 + topKmh * 1.15 + gripFactor * 45
  );
  let classBadge = baseSpec.classBadge;
  if (eStage + nStage + wStage > 0) {
    if (baseClassScore >= 720) classBadge = 'S+';
    else if (baseClassScore >= 600) classBadge = 'S';
    else if (baseClassScore >= 510) classBadge = 'A';
    else if (baseClassScore >= 420) classBadge = 'B';
    else classBadge = 'C';
  }

  const stats = {
    speed: Math.min(99, Math.round(baseSpec.stats.speed + eStage * 4.5 + wStage * 1.5)),
    grip: Math.min(99, Math.round(baseSpec.stats.grip + (gripFactor - baseSpec.gripFactor) * 55)),
    drift: Math.min(99, Math.round(baseSpec.stats.drift + camberDriftBonus * 60 + nStage * 2)),
  };

  return {
    ...baseSpec,
    classBadge,
    hp: tunedHp,
    weightKg: tunedWeightKg,
    topKmh,
    zeroTo100: Number(zeroTo100.toFixed(1)),
    rating: baseClassScore,
    topSpeed,
    acceleration,
    maxLatG,
    brakeG,
    weightBiasF,
    aeroDownforceG,
    driftSlideGrip,
    frontBiteBonus,
    rearSlideBias,
    turnRate,
    gripFactor,
    driftFactor,
    boostPower,
    boostCapacity,
    boostRate,
    stats,
    accelCurve,
    custom,
    palette: {
      ...baseSpec.palette,
      primary: parseInt(custom.paintHex.replace('#', ''), 16),
      rim: parseInt(custom.rimColor.replace('#', ''), 16),
      caliper: parseInt(custom.caliperColor.replace('#', ''), 16),
    },
  };
}
