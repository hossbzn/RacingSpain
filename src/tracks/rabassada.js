import rabassadaPoints from './rabassada.json';

export const rabassadaTrack = {
  id: 'rabassada',
  name: "Carretera de l'Arrabassada",
  shortName: "L'Arrabassada",
  code: 'BP-1417',
  region: 'Collserola · Barcelona',
  description:
    "Subida mítica de la Carretera de l'Arrabassada (BP-1417) entre pinar y encinar de Collserola con vistas a Barcelona, el Tibidabo y el mar Mediterráneo.",
  roadWidth: 12.2,
  shoulderWidth: 1.5,
  finishRunoff: 35,
  theme: {
    skyZenith: 0x3b7bc4,
    skyHorizon: 0xf0c999,
    fog: 0xd6e0e8,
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
    pineWarm: 0x5c8040,
    holmOakLight: 0x456b38,
    holmOakDark: 0x294425,
    trunk: 0x6b4a35,
    stoneWall: 0x998e7d,
    stoneDark: 0x7b7162,
    stoneCap: 0xbcb19f,
    guardrail: 0xc2cbd4,
    guardrailPost: 0x5d6773,
    sea: 0x4b89b5,
    seaGlint: 0x6ea6cc
  },
  landmarks: {
    gasStation: {
      name: "Meroil L'Arrabassada",
      address: "Ctra. de l'Arrabassada, 190",
      distance: 1050,
      side: 1,
      sectorId: 'S1',
      sectorLabel: "SECTOR 1 · MEROIL L'ARRABASSADA"
    },
    viewpoints: [
      {
        name: "Mirador de l'Arrabassada",
        distance: 1615,
        spanBefore: 50,
        spanAfter: 40,
        side: -1,
        sectorId: 'S2',
        sectorLabel: "SECTOR 2 · MIRADOR DE L'ARRABASSADA"
      },
      {
        name: 'Mirador de Collserola',
        distance: 2945,
        spanBefore: 55,
        spanAfter: 55,
        side: 1
      },
      {
        name: 'Balcó de Barcelona',
        distance: 3960,
        spanBefore: 60,
        spanAfter: 70,
        side: -1
      }
    ]
  },
  // Puntos 3D (x, y, z) reales de OSM (BP-1417, ~5.936 km, 466 puntos generados con scripts/osm-to-track.js)
  points: rabassadaPoints
};
