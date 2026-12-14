export const TRACK_ORIGIN = {
  lat: 41.4177,
  lon: 2.1385,
  elevationASL: 148
};

export const METERS_PER_DEG_LON = 111320 * Math.cos((TRACK_ORIGIN.lat * Math.PI) / 180);
export const METERS_PER_DEG_LAT = 110540;
export const SEA_LEVEL_Y = -TRACK_ORIGIN.elevationASL;

/**
 * Convierte coordenadas geográficas WGS84 (lat, lon, altitud m.s.n.m.)
 * al sistema local 3D de La Rabassada (+X Este, -Z Norte, +Y Altitud relativa).
 */
export function gpsToWorld(lat, lon, elevationASL = TRACK_ORIGIN.elevationASL) {
  return {
    x: Number(((lon - TRACK_ORIGIN.lon) * METERS_PER_DEG_LON).toFixed(1)),
    y: Number((elevationASL - TRACK_ORIGIN.elevationASL).toFixed(1)),
    z: Number((-(lat - TRACK_ORIGIN.lat) * METERS_PER_DEG_LAT).toFixed(1))
  };
}

/**
 * Referencias icónicas de Barcelona, Collserola y el Vallès en sus coordenadas reales.
 * Escala 1.0x para hitos cercanos (<3 km) y escala monumental controlada (1.35x-1.48x)
 * para siluetas urbanas lejanas (5-9 km) manteniendo su posición GPS exacta.
 */
export const BARCELONA_LANDMARKS = {
  tibidabo: {
    id: 'tibidabo',
    name: 'Tibidabo · Temple del Sagrat Cor',
    lat: 41.4225,
    lon: 2.11861,
    elevationASL: 512,
    scale: 1.0,
    ...gpsToWorld(41.4225, 2.11861, 512)
  },
  torreCollserola: {
    id: 'torre-collserola',
    name: 'Torre de Collserola (Norman Foster)',
    lat: 41.41722,
    lon: 2.11417,
    elevationASL: 445,
    towerHeight: 288.4,
    scale: 1.0,
    ...gpsToWorld(41.41722, 2.11417, 445)
  },
  observatoriFabra: {
    id: 'observatori-fabra',
    name: 'Observatori Fabra (1904)',
    lat: 41.41841,
    lon: 2.12405,
    elevationASL: 415,
    scale: 1.0,
    ...gpsToWorld(41.41841, 2.12405, 415)
  },
  vallHebron: {
    id: 'vall-hebron',
    name: "Hospital Universitari Vall d'Hebron",
    lat: 41.4275,
    lon: 2.1416,
    elevationASL: 120,
    scale: 1.0,
    ...gpsToWorld(41.4275, 2.1416, 120)
  },
  parcGuell: {
    id: 'parc-guell',
    name: 'Park Güell · Turó del Carmel',
    lat: 41.41361,
    lon: 2.15278,
    elevationASL: 185,
    scale: 1.05,
    ...gpsToWorld(41.41361, 2.15278, 185)
  },
  turoRovira: {
    id: 'turo-rovira',
    name: 'Turó de la Rovira (Búnquers del Carmel)',
    lat: 41.41917,
    lon: 2.16167,
    elevationASL: 262,
    scale: 1.05,
    ...gpsToWorld(41.41917, 2.16167, 262)
  },
  sagradaFamilia: {
    id: 'sagrada-familia',
    name: 'Basílica de la Sagrada Família',
    lat: 41.40369,
    lon: 2.17433,
    elevationASL: 38,
    scale: 1.42,
    ...gpsToWorld(41.40369, 2.17433, 38)
  },
  torreGlories: {
    id: 'torre-glories',
    name: 'Torre Glòries',
    lat: 41.40333,
    lon: 2.18944,
    elevationASL: 18,
    scale: 1.42,
    ...gpsToWorld(41.40333, 2.18944, 18)
  },
  catedral: {
    id: 'catedral',
    name: 'Catedral de Barcelona · Barri Gòtic',
    lat: 41.384,
    lon: 2.1762,
    elevationASL: 15,
    scale: 1.45,
    ...gpsToWorld(41.384, 2.1762, 15)
  },
  hotelArts: {
    id: 'hotel-arts',
    name: 'Hotel Arts Barcelona',
    lat: 41.38667,
    lon: 2.19611,
    elevationASL: 4,
    scale: 1.42,
    ...gpsToWorld(41.38667, 2.19611, 4)
  },
  torreMapfre: {
    id: 'torre-mapfre',
    name: 'Torre Mapfre · Port Olímpic',
    lat: 41.38778,
    lon: 2.1975,
    elevationASL: 4,
    scale: 1.42,
    ...gpsToWorld(41.38778, 2.1975, 4)
  },
  wBarcelona: {
    id: 'w-barcelona',
    name: 'W Barcelona (Hotel Vela)',
    lat: 41.36847,
    lon: 2.19024,
    elevationASL: 4,
    scale: 1.48,
    ...gpsToWorld(41.36847, 2.19024, 4)
  },
  parcForum: {
    id: 'parc-forum',
    name: 'Parc del Fòrum · Pèrgola Fotovoltaica',
    lat: 41.41132,
    lon: 2.2246,
    elevationASL: 5,
    scale: 1.45,
    ...gpsToWorld(41.41132, 2.2246, 5)
  },
  tresXemeneies: {
    id: 'tres-xemeneies',
    name: 'Les Tres Xemeneies (Sant Adrià)',
    lat: 41.4281,
    lon: 2.2347,
    elevationASL: 5,
    scale: 1.45,
    ...gpsToWorld(41.4281, 2.2347, 5)
  },
  montjuicCastle: {
    id: 'montjuic',
    name: 'Muntanya i Castell de Montjuïc',
    lat: 41.36417,
    lon: 2.16083,
    elevationASL: 178,
    scale: 1.25,
    ...gpsToWorld(41.36417, 2.16083, 178)
  },
  torreCalatrava: {
    id: 'torre-calatrava',
    name: 'Torre de Calatrava · Anella Olímpica',
    lat: 41.36417,
    lon: 2.15056,
    elevationASL: 110,
    scale: 1.45,
    ...gpsToWorld(41.36417, 2.15056, 110)
  },
  campNou: {
    id: 'camp-nou',
    name: 'Spotify Camp Nou (Les Corts)',
    lat: 41.3809,
    lon: 2.12282,
    elevationASL: 65,
    scale: 1.35,
    ...gpsToWorld(41.3809, 2.12282, 65)
  },
  montserrat: {
    id: 'montserrat',
    name: 'Massís de Montserrat (NW · 306°)',
    lat: 41.59167,
    lon: 1.83778,
    elevationASL: 1236,
    scale: 1.0,
    // Escalado radialmente a 13 km en el acimut exacto (306°) para visibilidad clara dentro del horizonte
    x: -10320,
    y: 220,
    z: -7906
  }
};

/**
 * Hitos reales a pie de la BP-1417 (Carretera de l'Arrabassada) ordenados por distancia.
 */
export const ARRABASSADA_POIS = [
  {
    id: 'alfons-comin',
    name: "Plaça d'Alfons Comín · Ronda de Dalt",
    subtitle: 'BARCELONA · KM 0 BP-1417',
    distance: 45,
    side: 0,
    type: 'city',
    kmMark: 'KM 0.0'
  },
  {
    id: 'sant-genis',
    name: 'Sant Genís dels Agudells · Vall Parc',
    subtitle: 'BARRI DE MUNTANYA · HORTA-GUINARDÓ',
    distance: 1320,
    side: -1,
    type: 'town',
    kmMark: 'KM 1.3'
  },
  {
    id: 'mirador-baix',
    name: 'Mirador Baix · Sant Genís',
    subtitle: 'PRIMERA PANORÀMICA DE BARCELONA',
    distance: 1580,
    side: -1,
    type: 'viewpoint',
    kmMark: 'KM 1.6'
  },
  {
    id: 'font-bacalla',
    name: 'Font del Bacallà · Camí de Can Borni',
    subtitle: 'PARC NATURAL DE COLLSEROLA',
    distance: 1950,
    side: -1,
    type: 'nature',
    kmMark: 'KM 2.0'
  },
  {
    id: 'sant-jeroni',
    name: "Monestir de Sant Jeroni de la Vall d'Hebron",
    subtitle: 'RUÏNES HISTÒRIQUES · 1393',
    distance: 2760,
    side: -1,
    type: 'historic',
    kmMark: 'KM 2.7'
  },
  {
    id: 'meroil',
    name: "Meroil / OilPrix L'Arrabassada",
    subtitle: "CTRA. DE L'ARRABASSADA, 190 · SECTOR 1",
    distance: 2825,
    side: 1,
    type: 'gas',
    kmMark: 'KM 2.8'
  },
  {
    id: 'paella',
    name: 'Revolt de la Paella · Passeig de les Aigües',
    subtitle: 'FORQUILLA DE 210° · 352 m · SECTOR 2',
    distance: 3742,
    side: 1,
    type: 'hairpin',
    kmMark: 'KM 3.8'
  },
  {
    id: 'mirador-arrabassada',
    name: "Mirador de l'Arrabassada",
    subtitle: 'SKYLINE DE BARCELONA · 377 m · SECTOR 3',
    distance: 4310,
    side: -1,
    type: 'viewpoint',
    kmMark: 'KM 4.5'
  },
  {
    id: 'coll-erola',
    name: "Coll de l'Erola · Cruïlla BV-1418 Tibidabo",
    subtitle: 'COTA MÀXIMA BP-1417 · 396 m',
    distance: 4820,
    side: -1,
    type: 'pass',
    kmMark: 'KM 5.0'
  },
  {
    id: 'casino',
    name: "Ruïnes del Gran Casino de l'Arrabassada",
    subtitle: 'PALAU MODERNISTA · 1899–1940',
    distance: 5260,
    side: 1,
    type: 'historic',
    kmMark: 'KM 5.3'
  },
  {
    id: 'font-groga',
    name: 'Mirador de la Font Groga',
    subtitle: 'VISTES AL VALLÈS, SANT CUGAT I MONTSERRAT',
    distance: 5680,
    side: 1,
    type: 'viewpoint',
    kmMark: 'KM 5.7'
  }
];
