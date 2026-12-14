import rabassadaPoints from './rabassada.json';

export const rabassadaTrack = {
  id: 'rabassada',
  name: 'La Rabassada',
  code: 'BP-1417',
  region: 'Collserola, Barcelona',
  description:
    'Tramo técnico de montaña entre curvas enlazadas, pinar mediterráneo y desnivel constante hacia el mirador de Collserola.',
  roadWidth: 10.5,
  shoulderWidth: 1.4,
  finishRunoff: 35,
  theme: {
    skyZenith: 0x3b7bc4,
    skyHorizon: 0xf0c999,
    fog: 0xd9e1e6,
    asphalt: 0x454b54,
    marking: 0xf4f0e6,
    curbRed: 0xd6362c,
    curbWhite: 0xf3efe6,
    shoulder: 0xb7a78f,
    grass: 0x6f8443,
    grassWarm: 0x879047,
    soil: 0xb58357,
    rock: 0x998e80,
    pineLight: 0x4e7940,
    pineDark: 0x2e532e,
    trunk: 0x6b4a35,
    guardrail: 0xc2cbd4,
    guardrailPost: 0x5d6773
  },
  // Puntos 3D (x, y, z) reales de OSM (BP-1417, ~5.925 km, 466 puntos generados con scripts/osm-to-track.js)
  points: rabassadaPoints
};
