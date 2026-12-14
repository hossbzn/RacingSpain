import rabassadaPoints from './rabassada.json';
import { ARRABASSADA_POIS } from './geoBarcelona.js';

export const rabassadaTrack = {
  id: 'rabassada',
  name: "Carretera de l'Arrabassada",
  shortName: "L'Arrabassada",
  code: 'BP-1417',
  region: 'Collserola · Barcelona',
  description:
    "Subida real de la Carretera de l'Arrabassada (BP-1417) desde Plaça d'Alfons Comín hasta el Coll de l'Erola y el Casino, con Barcelona, Tibidabo y el Mediterráneo en su orientación real.",
  roadWidth: 12.2,
  shoulderWidth: 1.5,
  finishRunoff: 35,
  theme: {
    skyZenith: 0x2f7be5,
    skyHorizon: 0xffe0b2,
    fog: 0xd8e8f2,
    asphalt: 0x3b414a,
    marking: 0xf7f5ef,
    curbRed: 0xe6392e,
    curbWhite: 0xf7f5ef,
    shoulder: 0xb79f80,
    grass: 0x6ba83a,
    grassWarm: 0x89b33e,
    soil: 0xba824f,
    rock: 0x9b8f7e,
    pineLight: 0x52913c,
    pineDark: 0x2c5c2b,
    pineWarm: 0x6ca340,
    holmOakLight: 0x457c35,
    holmOakDark: 0x264a22,
    trunk: 0x6e472f,
    stoneWall: 0xa39580,
    stoneDark: 0x7b6f5e,
    stoneCap: 0xc9bda9,
    guardrail: 0xcad3dc,
    guardrailPost: 0x525d69,
    sea: 0x2489c8,
    seaGlint: 0x52b6e8
  },
  pois: ARRABASSADA_POIS,
  spawnPresets: [
    { id: 'start', label: 'Sortida BCN · Km 0', distance: 5 },
    { id: 'meroil', label: 'Meroil · Km 2.8', distance: 2660 },
    { id: 'paella', label: 'La Paella · Km 3.8', distance: 3570 },
    { id: 'mirador', label: 'Mirador BCN · Km 4.5', distance: 4160 }
  ],
  speedTraps: [
    {
      id: 'trap-mirador',
      name: "RADAR MIRADOR DE L'ARRABASSADA",
      distance: 4390,
      targetSpeeds: [110, 145, 175]
    }
  ],
  landmarks: {
    urbanStart: {
      distance: 0,
      endDistance: 250
    },
    santGenis: {
      distance: 920,
      vallParcDistance: 1320
    },
    fontBacalla: {
      distance: 1950,
      side: -1
    },
    santJeroni: {
      distance: 2760,
      side: -1
    },
    gasStation: {
      name: "Meroil L'Arrabassada",
      address: "Ctra. de l'Arrabassada, 190",
      distance: 2825,
      side: 1,
      sectorId: 'S1',
      sectorLabel: 'SECTOR 1 · MEROIL (KM 2.8)'
    },
    paellaHairpin: {
      name: 'Revolt de la Paella',
      distance: 3742,
      startDistance: 3675,
      endDistance: 3810,
      sectorId: 'S2',
      sectorLabel: 'SECTOR 2 · REVOLT DE LA PAELLA (KM 3.8)'
    },
    collErola: {
      name: "Coll de l'Erola · Cruïlla Tibidabo",
      distance: 4820,
      side: -1,
      elevationASL: 396
    },
    casinoRuins: {
      name: "Casino de l'Arrabassada",
      distance: 5260,
      side: 1
    },
    viewpoints: [
      {
        id: 'mirador-baix',
        name: 'Mirador Baix · Sant Genís',
        distance: 1580,
        spanBefore: 38,
        spanAfter: 38,
        side: -1,
        hasPergolas: false
      },
      {
        id: 'mirador-arrabassada',
        name: "Mirador de l'Arrabassada",
        distance: 4310,
        spanBefore: 68,
        spanAfter: 72,
        side: -1,
        hasPergolas: true,
        sectorId: 'S3',
        sectorLabel: "SECTOR 3 · MIRADOR DE L'ARRABASSADA (KM 4.5)"
      },
      {
        id: 'mirador-font-groga',
        name: 'Mirador de la Font Groga',
        distance: 5680,
        spanBefore: 52,
        spanAfter: 52,
        side: 1,
        hasPergolas: true
      }
    ]
  },
  // Puntos 3D (x, y, z) reales de OSM (BP-1417, ~5.936 km, 466 puntos generados con scripts/osm-to-track.js)
  points: rabassadaPoints
};
