export const DEFAULT_CAR_ID = 'iberico';

export const CAR_CATALOG = [
  {
    id: 'iberico',
    name: 'Ibérico GTI 16V',
    shortName: 'Ibérico GTI',
    drivetrain: 'FWD',
    drivetrainLabel: 'Tracción delantera (FWD)',
    tagline: 'Compacto 90s ágil · drift corto y preciso',
    bodyStyle: 'hatchback',
    topSpeed: 44.5, // ~160 km/h (boost ~207 km/h)
    acceleration: 25.0,
    turnRate: 1.78,
    driftFactor: 0.78,
    driftAngleMin: 0.35,
    driftAngleMax: 0.44,
    driftSpeedRetention: 0.94,
    driftTurnMult: 1.36,
    driftRecoveryRate: 11.5,
    boostRate: 1.0,
    gripFactor: 1.14,
    color: 0xf2c922,
    swatch: '#f2c922',
    palette: {
      primary: 0xf2c922,
      secondary: 0x1652b8,
      accent: 0xf6f4ef,
      rim: 0xf6f4ef,
      trim: 0x1b2028
    },
    stats: {
      speed: 78,
      grip: 86,
      drift: 70
    }
  },
  {
    id: 'bavaria',
    name: 'Bavaria Coupé 36',
    shortName: 'Bavaria 36',
    drivetrain: 'RWD',
    drivetrainLabel: 'Tracción trasera (RWD)',
    tagline: 'Coupé 3 volúmenes · drift amplio (+30% carga nitro)',
    bodyStyle: 'coupe',
    topSpeed: 48.5, // ~175 km/h (boost ~225 km/h)
    acceleration: 24.0,
    turnRate: 1.52,
    driftFactor: 1.35,
    driftAngleMin: 0.48,
    driftAngleMax: 0.65,
    driftSpeedRetention: 0.92,
    driftTurnMult: 1.44,
    driftRecoveryRate: 8.2,
    boostRate: 1.3,
    gripFactor: 0.94,
    color: 0xd62828,
    swatch: '#d62828',
    palette: {
      primary: 0xd62828,
      secondary: 0x161a21,
      accent: 0xede8dd,
      rim: 0xcfd5dc,
      trim: 0x14171d
    },
    stats: {
      speed: 94,
      grip: 72,
      drift: 96
    }
  },
  {
    id: 'torino',
    name: 'Torino HF Integrale',
    shortName: 'Torino HF',
    drivetrain: 'AWD',
    drivetrainLabel: 'Tracción total (AWD)',
    tagline: 'Rally ancho 4×4 · paso por curva rápido y máximo agarre',
    bodyStyle: 'integrale',
    topSpeed: 46.0, // ~166 km/h (boost ~214 km/h)
    acceleration: 29.5,
    turnRate: 1.68,
    driftFactor: 0.98,
    driftAngleMin: 0.40,
    driftAngleMax: 0.53,
    driftSpeedRetention: 0.96,
    driftTurnMult: 1.42,
    driftRecoveryRate: 10.2,
    boostRate: 1.08,
    gripFactor: 1.28,
    color: 0xf2efe6,
    swatch: '#f2efe6',
    palette: {
      primary: 0xf2efe6,
      secondary: 0x1b3a70,
      accent: 0xd92b2b,
      rim: 0xd9b24c,
      trim: 0x181c22
    },
    stats: {
      speed: 84,
      grip: 98,
      drift: 82
    }
  }
];

export function getCarSpecById(id) {
  return CAR_CATALOG.find((car) => car.id === id) || CAR_CATALOG[0];
}
