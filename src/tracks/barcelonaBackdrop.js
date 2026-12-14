import * as THREE from 'three';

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

function createTibidaboLandmark(mountainMat, ivoryMat, accentMat) {
  const group = new THREE.Group();
  group.name = 'TibidaboRidge';

  // Loma principal del Tibidabo (Suroeste de la carretera, >500 m libre de la calzada)
  const mainRidge = new THREE.Mesh(new THREE.ConeGeometry(360, 346, 7), mountainMat);
  mainRidge.position.set(-1540, 173, -75);
  mainRidge.rotation.y = 0.4;
  group.add(mainRidge);

  const panoramaShoulder = new THREE.Mesh(new THREE.ConeGeometry(190, 290, 6), mountainMat);
  panoramaShoulder.position.set(-1445, 145, -30);
  panoramaShoulder.rotation.y = 0.9;
  group.add(panoramaShoulder);

  const eastShoulder = new THREE.Mesh(new THREE.ConeGeometry(260, 270, 6), mountainMat);
  eastShoulder.position.set(-1320, 135, -490);
  eastShoulder.rotation.y = 1.1;
  group.add(eastShoulder);

  const westShoulder = new THREE.Mesh(new THREE.ConeGeometry(280, 290, 6), mountainMat);
  westShoulder.position.set(-1800, 145, 35);
  westShoulder.rotation.y = 0.8;
  group.add(westShoulder);

  // Silueta simplificada del Temple del Sagrat Cor en la cima del Tibidabo
  const basilicaBase = new THREE.Mesh(new THREE.BoxGeometry(36, 26, 36), ivoryMat);
  basilicaBase.position.set(-1540, 344, -75);

  const basilicaMid = new THREE.Mesh(new THREE.BoxGeometry(22, 24, 22), ivoryMat);
  basilicaMid.position.set(-1540, 366, -75);

  const basilicaSpire = new THREE.Mesh(new THREE.ConeGeometry(9, 34, 4), accentMat);
  basilicaSpire.position.set(-1540, 392, -75);
  basilicaSpire.rotation.y = Math.PI / 4;
  group.add(basilicaBase, basilicaMid, basilicaSpire);

  // Área Panorámica del Tibidabo: noria estilizada asentada sobre su propia terraza
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0xe6392e, flatShading: true });
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(16, 2.2, 5, 12), wheelMat);
  wheel.position.set(-1445, 304, -30);
  wheel.rotation.y = 0.6;
  const wheelStand = new THREE.Mesh(new THREE.ConeGeometry(10, 28, 4), ivoryMat);
  wheelStand.position.set(-1445, 286, -30);
  group.add(wheel, wheelStand);

  // Torre de Collserola (aguja esbelta + módulo triangular en su propia loma)
  const towerBaseX = -1320;
  const towerBaseZ = -490;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 4.5, 125, 5), ivoryMat);
  mast.position.set(towerBaseX, 315, towerBaseZ);
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(22, 18, 18, 3), accentMat);
  pod.position.set(towerBaseX, 328, towerBaseZ);
  group.add(mast, pod);

  return group;
}

function createBarcelonaCity(samples, theme) {
  const group = new THREE.Group();
  group.name = 'BarcelonaSkyline';
  const rand = mulberry32(1888);

  const plainY = -8;

  // Planicie urbana costera bajo Barcelona (franja este-sureste, >395 m libre de la calzada)
  const plainGeom = new THREE.PlaneGeometry(660, 1850, 8, 10);
  plainGeom.rotateX(-Math.PI / 2);
  const plain = new THREE.Mesh(
    plainGeom,
    new THREE.MeshLambertMaterial({ color: 0xbda98e, flatShading: true })
  );
  plain.position.set(660, plainY, -420);
  group.add(plain);

  // Bloques urbanos del Eixample, Diagonal y frente marítimo en 1 solo InstancedMesh
  const candidates = [];
  for (let gx = 430; gx <= 910; gx += 62) {
    for (let gz = -1180; gz <= 260; gz += 62) {
      const px = gx + (rand() - 0.5) * 20;
      const pz = gz + (rand() - 0.5) * 20;
      // Dejar pasillo para Montjuïc al suroeste del frente urbano
      if (px < 520 && pz > 180) continue;

      const corridorBoost = pz >= -920 && pz <= -480 ? 35 : 0;
      const baseH = 62 + rand() * 75 + corridorBoost;
      candidates.push({
        x: px,
        z: pz,
        w: 32 + rand() * 20,
        d: 32 + rand() * 20,
        h: baseH,
        shade: rand()
      });
    }
  }

  if (candidates.length > 0) {
    const blockGeom = new THREE.BoxGeometry(1, 1, 1);
    const blockMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      flatShading: true
    });
    const cityMesh = new THREE.InstancedMesh(blockGeom, blockMat, candidates.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    candidates.forEach((b, idx) => {
      dummy.position.set(b.x, plainY + b.h * 0.5, b.z);
      dummy.rotation.set(0, (idx % 3) * 0.04, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      cityMesh.setMatrixAt(idx, dummy.matrix);

      if (b.shade < 0.35) {
        col.setHex(0xdccbb4);
      } else if (b.shade < 0.7) {
        col.setHex(0xc8a282);
      } else {
        col.setHex(0x9fb0be);
      }
      cityMesh.setColorAt(idx, col);
    });
    cityMesh.instanceMatrix.needsUpdate = true;
    if (cityMesh.instanceColor) cityMesh.instanceColor.needsUpdate = true;
    group.add(cityMesh);
  }

  // Hitos simplificados de Barcelona (Sagrada Família, Torre Glòries, Torres Olímpicas, Montjuïc)
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xe3cfb2, flatShading: true });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x6f96b8, flatShading: true });
  const coralMat = new THREE.MeshLambertMaterial({ color: 0xd16a56, flatShading: true });
  const towerWhiteMat = new THREE.MeshLambertMaterial({ color: 0xeff2f5, flatShading: true });

  // Sagrada Família (4 torres esbeltas características)
  const sfX = 540;
  const sfZ = -640;
  const sfBase = new THREE.Mesh(new THREE.BoxGeometry(72, 92, 56), stoneMat);
  sfBase.position.set(sfX, plainY + 46, sfZ);
  group.add(sfBase);
  [
    [-20, -16, 170],
    [20, -16, 170],
    [-16, 16, 195],
    [16, 16, 195]
  ].forEach(([dx, dz, h]) => {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(10, h, 5), stoneMat);
    spire.position.set(sfX + dx, plainY + 86 + h * 0.5, sfZ + dz);
    group.add(spire);
  });

  // Torre Glòries (silueta cónica facetada)
  const gloriesBody = new THREE.Mesh(new THREE.CylinderGeometry(16, 25, 180, 8), glassMat);
  gloriesBody.position.set(690, plainY + 90, -820);
  const gloriesCap = new THREE.Mesh(new THREE.SphereGeometry(16, 8, 5), coralMat);
  gloriesCap.scale.set(1, 1.5, 1);
  gloriesCap.position.set(690, plainY + 180, -820);
  group.add(gloriesBody, gloriesCap);

  // Torres gemelas frente al mar (Hotel Arts / Torre Mapfre)
  const arts = new THREE.Mesh(new THREE.BoxGeometry(30, 210, 30), glassMat);
  arts.position.set(885, plainY + 105, -670);
  const mapfre = new THREE.Mesh(new THREE.BoxGeometry(30, 206, 30), towerWhiteMat);
  mapfre.position.set(925, plainY + 103, -725);
  group.add(arts, mapfre);

  // Montjuïc cerrando el puerto al sur
  const montjuicMat = new THREE.MeshLambertMaterial({
    color: theme.grass || 0x6f8443,
    flatShading: true
  });
  const montjuic = new THREE.Mesh(new THREE.ConeGeometry(220, 195, 6), montjuicMat);
  montjuic.position.set(450, plainY + 88, 320);
  montjuic.rotation.y = 0.5;
  group.add(montjuic);

  return group;
}

export function buildBarcelonaBackdrop(samples, theme) {
  const backdrop = new THREE.Group();
  backdrop.name = 'BarcelonaHorizonBackdrop';

  // 1. Franja amplia de mar Mediterráneo al este/sureste del horizonte
  const seaGeom = new THREE.PlaneGeometry(4200, 5800, 14, 10);
  seaGeom.rotateX(-Math.PI / 2);
  const seaPos = seaGeom.attributes.position;
  const seaColors = new Float32Array(seaPos.count * 3);
  const colSea = new THREE.Color(theme.sea || 0x4b89b5);
  const colGlint = new THREE.Color(theme.seaGlint || 0x6ea6cc);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < seaPos.count; i++) {
    const x = seaPos.getX(i);
    const t = THREE.MathUtils.clamp((x + 2100) / 4200, 0, 1);
    tmpCol.copy(colSea).lerp(colGlint, t * 0.75);
    seaColors[i * 3] = tmpCol.r;
    seaColors[i * 3 + 1] = tmpCol.g;
    seaColors[i * 3 + 2] = tmpCol.b;
  }
  seaGeom.setAttribute('color', new THREE.BufferAttribute(seaColors, 3));

  const seaMesh = new THREE.Mesh(
    seaGeom,
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  );
  seaMesh.position.set(2950, -18, -350);
  backdrop.add(seaMesh);

  // 2. Silueta urbana simplificada de Barcelona
  backdrop.add(createBarcelonaCity(samples, theme));

  // 3. Loma de Tibidabo / Área Panorámica y Torre de Collserola
  const ridgeMat = new THREE.MeshLambertMaterial({
    color: 0x5c7554,
    flatShading: true
  });
  const ivoryMat = new THREE.MeshLambertMaterial({
    color: 0xf0ece1,
    flatShading: true
  });
  const accentMat = new THREE.MeshLambertMaterial({
    color: 0xc2ccd6,
    flatShading: true
  });
  backdrop.add(createTibidaboLandmark(ridgeMat, ivoryMat, accentMat));

  // 4. Relieves lejanos del Vallès / Montserrat en el resto del horizonte (oeste / norte, sin invadir el mar)
  const mountainMat = new THREE.MeshLambertMaterial({
    color: 0x6f848f,
    flatShading: true
  });

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumY = 0;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i].point;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    sumY += p.y;
  }
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;
  const avgY = sumY / samples.length;
  const trackRadius = Math.hypot(maxX - minX, maxZ - minZ) * 0.5;

  for (let m = 0; m < 9; m++) {
    // Arco oeste -> norte (sin invadir la franja marítima del este/sureste)
    const angle = Math.PI * 0.78 + (m / 8) * Math.PI * 0.88;
    const dist = trackRadius + 380 + (m % 3) * 110;
    const height = 110 + (m % 4) * 34;
    const radius = 140 + (m % 3) * 40;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 5), mountainMat);
    peak.position.set(
      midX + Math.cos(angle) * dist,
      avgY + height * 0.25 - 15,
      midZ + Math.sin(angle) * dist
    );
    peak.rotation.y = m * 0.7;
    backdrop.add(peak);
  }

  return backdrop;
}
