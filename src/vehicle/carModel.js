import * as THREE from 'three';
import { getDefaultCustomization, sanitizeCustomization } from './carCustomization.js';

const TEMP_VEC_A = new THREE.Vector3();

let cachedUnderglowTex = null;
function getUnderglowTexture() {
  if (cachedUnderglowTex) return cachedUnderglowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedUnderglowTex = tex;
  return tex;
}

let cachedContactShadowTex = null;
function getContactShadowTexture() {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(5, 8, 14, 0.92)');
  grad.addColorStop(0.52, 'rgba(5, 8, 14, 0.62)');
  grad.addColorStop(0.82, 'rgba(5, 8, 14, 0.22)');
  grad.addColorStop(1.0, 'rgba(5, 8, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedContactShadowTex = tex;
  return tex;
}

const cachedPlateMap = new Map();
function getLicensePlateTexture(plateText = 'B-1417-RS') {
  const key = String(plateText || 'B-1417-RS').toUpperCase().slice(0, 11);
  if (cachedPlateMap.has(key)) return cachedPlateMap.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f5f6f8';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1246a8';
  ctx.fillRect(0, 0, 34, 64);
  ctx.fillStyle = '#ffd100';
  ctx.fillRect(10, 14, 14, 14);
  ctx.fillStyle = '#f5f6f8';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('E', 17, 50);
  ctx.fillStyle = '#141820';
  ctx.font = '900 32px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(key, 146, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedPlateMap.set(key, tex);
  return tex;
}

/**
 * Extrude a side silhouette in (z, y) coordinates so +Z faces forward, +Y up, X centered in [-width/2, +width/2].
 */
function createExtrudedProfile(pointsZY, width, bevel, mat, castShadow = true) {
  const shape = new THREE.Shape();
  shape.moveTo(-pointsZY[0][0], pointsZY[0][1]);
  for (let i = 1; i < pointsZY.length; i++) {
    shape.lineTo(-pointsZY[i][0], pointsZY[i][1]);
  }
  shape.closePath();

  const innerW = Math.max(0.05, width - bevel * 2);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: bevel > 0.001,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 4,
  });
  geom.translate(0, 0, -innerW * 0.5);
  geom.rotateY(Math.PI * 0.5);
  const flatGeom = geom.index ? geom.toNonIndexed() : geom;
  if (flatGeom !== geom) geom.dispose();
  flatGeom.computeVertexNormals();

  const mesh = new THREE.Mesh(flatGeom, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 8-corner tapered frustum (automotive tumblehome + raked windshield + angled rear glass).
 */
function createTaperedPrism(
  bottomW,
  topW,
  bottomFrontZ,
  bottomRearZ,
  topFrontZ,
  topRearZ,
  bottomY,
  topY,
  mat,
  castShadow = true
) {
  const bw = bottomW * 0.5;
  const tw = topW * 0.5;
  const bfl = [bw, bottomY, bottomFrontZ];
  const bfr = [-bw, bottomY, bottomFrontZ];
  const brl = [bw, bottomY, bottomRearZ];
  const brr = [-bw, bottomY, bottomRearZ];

  const tfl = [tw, topY, topFrontZ];
  const tfr = [-tw, topY, topFrontZ];
  const trl = [tw, topY, topRearZ];
  const trr = [-tw, topY, topRearZ];

  const pos = [];
  const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);

  // Front windshield (+Z), Rear window (-Z), Left (+X), Right (-X), Top (+Y)
  pushTri(bfr, bfl, tfl);
  pushTri(bfr, tfl, tfr);
  pushTri(brl, brr, trr);
  pushTri(brl, trr, trl);
  pushTri(bfl, brl, trl);
  pushTri(bfl, trl, tfl);
  pushTri(brr, bfr, tfr);
  pushTri(brr, tfr, trr);
  pushTri(tfr, tfl, trl);
  pushTri(tfr, trl, trr);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

function makeWheelAssembly({ radius, width, rimStyle, rimColorHex, caliperColorHex, sideSign, isRival }) {
  const mount = new THREE.Group();
  const steerPivot = new THREE.Group();
  const camberPivot = new THREE.Group();
  const spinPivot = new THREE.Group();

  mount.add(steerPivot);
  steerPivot.add(camberPivot);
  camberPivot.add(spinPivot);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
  });

  const rimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(rimColorHex || '#e6edf6'),
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 0.65,
    flatShading: true,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x8d99a8,
    metalness: 0.82,
    roughness: 0.3,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(caliperColorHex || '#ff3b2f'),
    metalness: 0.35,
    roughness: 0.35,
    flatShading: true,
  });

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  tireGeo.rotateZ(Math.PI * 0.5);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = !isRival;
  tireMesh.receiveShadow = true;
  spinPivot.add(tireMesh);

  const rimOuterGeo = new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, width * 0.68, 16);
  rimOuterGeo.rotateZ(Math.PI * 0.5);
  const rimOuterMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.52, metalness: 0.38 });
  const rimOuterMesh = new THREE.Mesh(rimOuterGeo, rimOuterMat);
  rimOuterMesh.position.x = -sideSign * (width * 0.1);
  spinPivot.add(rimOuterMesh);

  const rotorGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width * 0.08, 14);
  rotorGeo.rotateZ(Math.PI * 0.5);
  const rotorMesh = new THREE.Mesh(rotorGeo, rotorMat);
  rotorMesh.position.x = sideSign * (width * 0.22);
  spinPivot.add(rotorMesh);

  const caliperGeo = new THREE.BoxGeometry(width * 0.16, radius * 0.36, radius * 0.26);
  const caliperMesh = new THREE.Mesh(caliperGeo, caliperMat);
  caliperMesh.position.set(sideSign * width * 0.29, radius * 0.16, -radius * 0.2);
  camberPivot.add(caliperMesh);

  const rimGroups = {};
  const outerOffset = sideSign * (width * 0.45);

  const g5 = new THREE.Group();
  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width * 0.2, 10);
  hubGeo.rotateZ(Math.PI * 0.5);
  const hub5 = new THREE.Mesh(hubGeo, rimMat);
  hub5.position.x = outerOffset;
  g5.add(hub5);
  const spoke5Geo = new THREE.BoxGeometry(width * 0.14, radius * 0.62, radius * 0.14);
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(spoke5Geo, rimMat);
    const a = (i / 5) * Math.PI * 2;
    sp.position.set(outerOffset, Math.cos(a) * radius * 0.32, Math.sin(a) * radius * 0.32);
    sp.rotation.x = a;
    g5.add(sp);
  }
  const lipRing5 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, radius * 0.05, 8, 16), rimMat);
  lipRing5.rotation.y = Math.PI * 0.5;
  lipRing5.position.x = outerOffset;
  g5.add(lipRing5);
  spinPivot.add(g5);
  rimGroups['5spoke'] = g5;

  const gDish = new THREE.Group();
  const dishRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.63, radius * 0.068, 8, 18), rimMat);
  dishRing.rotation.y = Math.PI * 0.5;
  dishRing.position.x = sideSign * (width * 0.46);
  gDish.add(dishRing);
  const dishFaceGeo = new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, width * 0.16, 14);
  dishFaceGeo.rotateZ(Math.PI * 0.5);
  const dishFace = new THREE.Mesh(dishFaceGeo, rimMat);
  dishFace.position.x = sideSign * (width * 0.34);
  gDish.add(dishFace);
  const spokeDGeo = new THREE.BoxGeometry(width * 0.14, radius * 0.48, radius * 0.11);
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(spokeDGeo, rimMat);
    const a = (i / 6) * Math.PI * 2;
    sp.position.set(sideSign * (width * 0.39), Math.cos(a) * radius * 0.25, Math.sin(a) * radius * 0.25);
    sp.rotation.x = a;
    gDish.add(sp);
  }
  spinPivot.add(gDish);
  rimGroups.dish = gDish;

  const gMesh = new THREE.Group();
  const hubM = new THREE.Mesh(hubGeo, rimMat);
  hubM.position.x = outerOffset;
  gMesh.add(hubM);
  const thinSpokeGeo = new THREE.BoxGeometry(width * 0.12, radius * 0.58, radius * 0.075);
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Mesh(thinSpokeGeo, rimMat);
    const a = (i / 10) * Math.PI * 2;
    sp.position.set(outerOffset, Math.cos(a) * radius * 0.31, Math.sin(a) * radius * 0.31);
    sp.rotation.x = a;
    gMesh.add(sp);
  }
  const lipMesh = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, radius * 0.048, 8, 18), rimMat);
  lipMesh.rotation.y = Math.PI * 0.5;
  lipMesh.position.x = outerOffset;
  gMesh.add(lipMesh);
  spinPivot.add(gMesh);
  rimGroups.mesh = gMesh;

  const setRimStyle = (style) => {
    Object.entries(rimGroups).forEach(([key, grp]) => {
      grp.visible = key === style;
    });
  };
  setRimStyle(rimStyle || '5spoke');

  return {
    mount,
    steerPivot,
    camberPivot,
    spinPivot,
    rimMat,
    caliperMat,
    setRimStyle,
    baseRadius: radius,
  };
}

function addLiveryMeshes(bodyPivot, dims, mats, bodyStyle) {
  const { hoodY, hoodZ, roofY, roofZ, roofLen, rearZ, rearY, width } = dims;
  const halfW = width * 0.5;

  // 1) Twin racing stripes
  const stripesGroup = new THREE.Group();
  for (const xOff of [-0.18, 0.18]) {
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 1.24), mats.liveryPrimary);
    hoodStripe.position.set(xOff, hoodY + 0.014, hoodZ);
    hoodStripe.rotation.x = 0.08;
    stripesGroup.add(hoodStripe);

    const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, roofLen * 0.88), mats.liveryPrimary);
    roofStripe.position.set(xOff, roofY + 0.015, roofZ);
    stripesGroup.add(roofStripe);

    const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.64), mats.liveryPrimary);
    rearStripe.position.set(xOff, rearY + 0.016, rearZ);
    stripesGroup.add(rearStripe);
  }
  bodyPivot.add(stripesGroup);

  // 2) Side motorsport stripe / 555 gold swoosh / Diablo SV slash + door plate
  const sideGroup = new THREE.Group();
  const is555 = bodyStyle === 'impreza97';
  const isDiablo = bodyStyle === 'diablo95';
  const bladeMat = is555 ? mats.liveryAccent : isDiablo ? mats.carbon : mats.liveryAccent;
  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, is555 ? 0.16 : 0.13, isDiablo ? 1.85 : 2.18),
      bladeMat
    );
    blade.position.set(s * (halfW + 0.008), isDiablo ? 0.43 : 0.37, isDiablo ? -0.15 : 0.0);
    if (is555 || isDiablo) blade.rotation.x = -0.14;
    sideGroup.add(blade);

    const pinStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.048, isDiablo ? 1.55 : 2.24),
      is555 ? mats.liveryAccent : mats.liveryPrimary
    );
    pinStripe.position.set(s * (halfW + 0.01), isDiablo ? 0.54 : 0.47, 0.02);
    sideGroup.add(pinStripe);

    if (!isDiablo) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.26, 0.40), mats.numberPlate);
      plate.position.set(s * (halfW + 0.012), 0.58, 0.1);
      sideGroup.add(plate);
    }
  }
  bodyPivot.add(sideGroup);

  // 3) Rally '92 / Works Martini & F2 Kit Car graphic pack
  const rallyGroup = new THREE.Group();
  const rallyRoofBanner = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.64, 0.024, 0.38),
    mats.liveryPrimary
  );
  rallyRoofBanner.position.set(0, roofY + 0.018, roofZ - 0.04);
  rallyGroup.add(rallyRoofBanner);

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: bodyStyle === 'delta93' ? 0x0f3b8c : 0x161b24,
    roughness: 0.35,
    metalness: 0.15,
    flatShading: true,
  });

  for (const s of [-1, 1]) {
    const slash1 = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.16, 1.55), secondaryMat);
    slash1.position.set(s * (halfW + 0.01), 0.51, -0.32);
    slash1.rotation.x = 0.22;
    rallyGroup.add(slash1);

    const slash2 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.10, 1.42), mats.liveryAccent);
    slash2.position.set(s * (halfW + 0.012), 0.42, -0.18);
    slash2.rotation.x = 0.22;
    rallyGroup.add(slash2);

    const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.42), mats.numberPlate);
    plateR.position.set(s * (halfW + 0.014), 0.58, 0.16);
    rallyGroup.add(plateR);
  }
  bodyPivot.add(rallyGroup);

  return {
    clean: null,
    stripes: stripesGroup,
    side: sideGroup,
    rally92: rallyGroup,
  };
}

function addSpoilerAndSplitterOptions(bodyPivot, dims, mats) {
  const { width, rearEdgeZ, rearDeckY, noseZ, frontSplitY } = dims;

  const spoilerDucktail = new THREE.Group();
  const duckLip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.16, 0.28), mats.paint);
  duckLip.position.set(0, rearDeckY + 0.07, rearEdgeZ + 0.04);
  duckLip.rotation.x = -0.38;
  duckLip.castShadow = true;
  spoilerDucktail.add(duckLip);
  bodyPivot.add(spoilerDucktail);

  const spoilerGtWing = new THREE.Group();
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(width * 1.04, 0.055, 0.34), mats.carbon);
  wingBlade.position.set(0, rearDeckY + 0.38, rearEdgeZ - 0.04);
  wingBlade.rotation.x = 0.11;
  wingBlade.castShadow = true;
  spoilerGtWing.add(wingBlade);

  const gurneyFlap = new THREE.Mesh(new THREE.BoxGeometry(width * 1.04, 0.04, 0.03), mats.accent);
  gurneyFlap.position.set(0, rearDeckY + 0.41, rearEdgeZ - 0.2);
  spoilerGtWing.add(gurneyFlap);

  for (const x of [-0.5, 0.5]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.2), mats.carbon);
    pylon.position.set(x, rearDeckY + 0.2, rearEdgeZ + 0.04);
    pylon.rotation.x = -0.18;
    spoilerGtWing.add(pylon);
  }
  for (const s of [-1, 1]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.42), mats.carbon);
    endplate.position.set(s * (width * 0.53), rearDeckY + 0.37, rearEdgeZ - 0.04);
    spoilerGtWing.add(endplate);
  }
  bodyPivot.add(spoilerGtWing);

  const splitterRace = new THREE.Group();
  const lipPlate = new THREE.Mesh(new THREE.BoxGeometry(width * 1.03, 0.042, 0.34), mats.carbon);
  lipPlate.position.set(0, frontSplitY, noseZ + 0.08);
  lipPlate.castShadow = true;
  splitterRace.add(lipPlate);
  const lipEdge = new THREE.Mesh(new THREE.BoxGeometry(width * 1.02, 0.02, 0.04), mats.accent);
  lipEdge.position.set(0, frontSplitY + 0.015, noseZ + 0.24);
  splitterRace.add(lipEdge);
  for (const s of [-1, 1]) {
    const endFin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.22), mats.carbon);
    endFin.position.set(s * (width * 0.51), frontSplitY + 0.05, noseZ + 0.06);
    splitterRace.add(endFin);
  }
  bodyPivot.add(splitterRace);

  return {
    ducktail: spoilerDucktail,
    gt_wing: spoilerGtWing,
    splitterRace,
  };
}

function addLowPolyInterior(bodyPivot, mats, zOffset = -0.12, yBase = 0.44) {
  const interior = new THREE.Group();
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.26, 1.42), mats.trim);
  tub.position.set(0, yBase, zOffset);
  interior.add(tub);

  for (const x of [-0.33, 0.33]) {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.14), mats.interiorSeat);
    seatBack.position.set(x, yBase + 0.28, zOffset - 0.3);
    seatBack.rotation.x = -0.16;
    interior.add(seatBack);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), mats.accent);
    headrest.position.set(x, yBase + 0.58, zOffset - 0.34);
    interior.add(headrest);
  }

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.2, 0.34), mats.trim);
  dash.position.set(0, yBase + 0.3, zOffset + 0.48);
  interior.add(dash);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 6, 12), mats.trim);
  steeringWheel.position.set(0.33, yBase + 0.44, zOffset + 0.3);
  steeringWheel.rotation.x = 0.35;
  interior.add(steeringWheel);

  bodyPivot.add(interior);
}

function add90sRallyTrim(bodyPivot, dims, mats, opts = {}) {
  const halfW = dims.width * 0.5;

  // 1) Wing mirrors
  const mirrorZ = opts.mirrorZ ?? dims.roofZ + dims.roofLen * 0.42;
  const mirrorY = opts.mirrorY ?? dims.hoodY + 0.11;
  for (const s of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.06), mats.trim);
    stalk.position.set(s * (halfW - 0.05), mirrorY - 0.02, mirrorZ);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.13), mats.paint);
    cap.position.set(s * (halfW + 0.02), mirrorY, mirrorZ);
    bodyPivot.add(stalk, cap);
  }

  // 2) Wheel-well dark arch liners (prevents hollow underside gaps)
  const wellMat = new THREE.MeshBasicMaterial({ color: 0x090b10 });
  for (const zW of [dims.wheelbaseHalf, -dims.wheelbaseHalf]) {
    for (const s of [-1, 1]) {
      const liner = new THREE.Mesh(
        new THREE.BoxGeometry(dims.wheelWidth * 1.15, dims.wheelRadius * 1.38, dims.wheelRadius * 2.15),
        wellMat
      );
      liner.position.set(s * (dims.trackHalf - 0.1), dims.wheelRadius * 1.05, zW);
      bodyPivot.add(liner);
    }
  }

  // 3) Rear license plate canvas
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.14),
    new THREE.MeshBasicMaterial({ map: getLicensePlateTexture() })
  );
  plate.name = 'licensePlate';
  plate.position.set(0, opts.plateY ?? 0.42, (opts.plateZ ?? dims.rearEdgeZ - 0.04) - 0.02);
  plate.rotation.y = Math.PI;
  bodyPivot.add(plate);

  // 4) Rear rally mudflaps (Group F2 / A / WRC)
  if (opts.mudflaps) {
    const flapMat = new THREE.MeshLambertMaterial({
      color: opts.flapColor ?? 0xd62828,
      flatShading: true,
    });
    for (const s of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.03), flapMat);
      flap.position.set(s * (dims.trackHalf + 0.02), 0.17, -dims.wheelbaseHalf - dims.wheelRadius - 0.04);
      flap.rotation.x = 0.14;
      bodyPivot.add(flap);
    }
  }

  // 5) Auxiliary round yellow rally foglamps in bumper
  if (opts.foglamps) {
    const fogBezelMat = mats.trim;
    const fogLensMat = new THREE.MeshStandardMaterial({
      color: 0xffd84a,
      emissive: 0xffb800,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    const fRadius = opts.fogRadius ?? 0.125;
    for (const s of [-1, 1]) {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(fRadius * 1.15, fRadius * 1.15, 0.08, 12), fogBezelMat);
      housing.rotation.x = Math.PI * 0.5;
      housing.position.set(s * (opts.fogX ?? 0.38), opts.fogY ?? 0.34, (opts.fogZ ?? dims.noseZ + 0.02) - 0.01);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(fRadius, fRadius, 0.06, 12), fogLensMat);
      lens.rotation.x = Math.PI * 0.5;
      lens.position.set(s * (opts.fogX ?? 0.38), opts.fogY ?? 0.34, opts.fogZ ?? dims.noseZ + 0.03);
      bodyPivot.add(housing, lens);
    }
  }
}

function buildBodyGeometry(bodyStyle, mats, isRival) {
  const bodyPivot = new THREE.Group();
  let spoilerFactory = new THREE.Group();
  let dims;
  let headlightPos;
  let taillightPos;
  let exhaustPositions;

  if (bodyStyle === 'ibiza97' || bodyStyle === 'hatchback') {
    // 1997 SEAT Ibiza Cupra Kit Car Evo2 (Martorell F2 legend)
    const sideProfile = [
      [1.94, 0.22],
      [1.98, 0.48],
      [1.82, 0.72],
      [0.84, 0.85],
      [-1.34, 0.88],
      [-1.92, 0.76],
      [-1.96, 0.30],
      [-1.82, 0.20],
    ];
    const shell = createExtrudedProfile(sideProfile, 1.78, 0.045, mats.paint, !isRival);
    bodyPivot.add(shell);

    const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 3.88), mats.trim);
    lowerSill.position.set(0, 0.22, -0.02);
    bodyPivot.add(lowerSill);

    // Wide Kit Car blister box fenders
    for (const z of [-1.26, 1.24]) {
      const flare = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.36, 0.94), mats.paint);
      flare.position.set(0, 0.45, z);
      flare.castShadow = !isRival;
      bodyPivot.add(flare);
    }

    // Black hood cooling louvres + front slatted grille
    for (const x of [-0.36, 0.36]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.38), mats.trim);
      vent.position.set(x, 0.81, 1.32);
      vent.rotation.x = 0.12;
      bodyPivot.add(vent);
    }
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.08), mats.trim);
    grille.position.set(0, 0.56, 1.94);
    bodyPivot.add(grille);

    const bumperMouth = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.2, 0.1), mats.carbon);
    bumperMouth.position.set(0, 0.32, 1.95);
    bodyPivot.add(bumperMouth);

    addLowPolyInterior(bodyPivot, mats, -0.24, 0.48);

    const cabinGlass = createTaperedPrism(1.52, 1.26, 0.82, -1.62, 0.28, -1.24, 0.78, 1.25, mats.glass, false);
    bodyPivot.add(cabinGlass);

    const roof = createTaperedPrism(1.34, 1.26, 0.30, -1.26, 0.24, -1.22, 1.23, 1.30, mats.paint, !isRival);
    bodyPivot.add(roof);

    // Roof rally air scoop
    const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.34), mats.paint);
    roofScoop.position.set(0, 1.33, 0.04);
    bodyPivot.add(roofScoop);

    for (const s of [-1, 1]) {
      const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.26), mats.paint);
      cPillar.position.set(s * 0.65, 1.0, -1.36);
      cPillar.rotation.x = 0.52;
      bodyPivot.add(cPillar);
    }

    // Iconic Kit Car steep roof hatch wing with twin endplates
    const f2Wing = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.075, 0.38), mats.paint);
    f2Wing.position.set(0, 1.32, -1.46);
    f2Wing.rotation.x = 0.32;
    f2Wing.castShadow = !isRival;
    spoilerFactory.add(f2Wing);
    for (const s of [-1, 1]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.4), mats.accent);
      ep.position.set(s * 0.77, 1.28, -1.46);
      spoilerFactory.add(ep);
    }
    bodyPivot.add(spoilerFactory);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 0.14), mats.carbon);
    diffuser.position.set(0, 0.22, -1.94);
    bodyPivot.add(diffuser);

    headlightPos = { x: 0.64, y: 0.58, z: 1.94, w: 0.36, h: 0.15, style: 'rect' };
    taillightPos = { x: 0.58, y: 0.62, z: -1.94, w: 0.44, h: 0.14 };
    exhaustPositions = [[-0.44, 0.21, -1.98]];
    dims = {
      width: 1.88,
      hoodY: 0.83,
      hoodZ: 1.3,
      roofY: 1.30,
      roofZ: -0.45,
      roofLen: 1.48,
      rearZ: -1.62,
      rearY: 0.84,
      rearEdgeZ: -1.88,
      rearDeckY: 0.84,
      noseZ: 1.90,
      frontSplitY: 0.18,
      wheelbaseHalf: 1.26,
      trackHalf: 0.87,
      wheelRadius: 0.33,
      wheelWidth: 0.27,
    };
    add90sRallyTrim(bodyPivot, dims, mats, {
      mudflaps: true,
      flapColor: 0xe63229,
      foglamps: true,
      fogX: 0.38,
      fogY: 0.33,
      fogZ: 1.97,
      fogRadius: 0.11,
      plateY: 0.42,
      plateZ: -1.96,
    });
  } else if (bodyStyle === 'e30evo' || bodyStyle === 'coupe') {
    // 1991 BMW M3 E30 Sport Evolution (DTM 3-box sculpted icon)
    const sideProfile = [
      [2.08, 0.22],
      [2.12, 0.48],
      [2.04, 0.68],
      [0.78, 0.78],
      [-1.22, 0.78],
      [-2.04, 0.76],
      [-2.10, 0.32],
      [-1.96, 0.20],
    ];
    const shell = createExtrudedProfile(sideProfile, 1.76, 0.035, mats.paint, !isRival);
    bodyPivot.add(shell);

    const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.13, 4.14), mats.trim);
    lowerSill.position.set(0, 0.21, 0);
    bodyPivot.add(lowerSill);

    // Classic E30 square DTM box-flares
    for (const z of [-1.32, 1.32]) {
      const boxArch = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.32, 0.88), mats.paint);
      boxArch.position.set(0, 0.45, z);
      boxArch.castShadow = !isRival;
      bodyPivot.add(boxArch);
    }

    // Recessed dark front grille + twin signature kidneys
    const darkMask = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.20, 0.08), mats.trim);
    darkMask.position.set(0, 0.56, 2.09);
    bodyPivot.add(darkMask);
    const chromeRimMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, metalness: 0.85, roughness: 0.2 });
    for (const sx of [-0.14, 0.14]) {
      const kidneyBorder = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.09), chromeRimMat);
      kidneyBorder.position.set(sx, 0.56, 2.10);
      const kidneyCore = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.10), mats.trim);
      kidneyCore.position.set(sx, 0.56, 2.10);
      bodyPivot.add(kidneyBorder, kidneyCore);
    }

    // Sport Evo adjustable chin lip + red motorsport accent
    const evoChin = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.06, 0.22), mats.trim);
    evoChin.position.set(0, 0.17, 2.12);
    const evoRedPin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.025, 0.04), mats.accent);
    evoRedPin.position.set(0, 0.22, 2.15);
    bodyPivot.add(evoChin, evoRedPin);

    addLowPolyInterior(bodyPivot, mats, -0.22, 0.44);

    const cabinGlass = createTaperedPrism(1.48, 1.24, 0.78, -1.26, 0.28, -0.84, 0.74, 1.18, mats.glass, false);
    bodyPivot.add(cabinGlass);

    const roof = createTaperedPrism(1.30, 1.24, 0.30, -0.86, 0.26, -0.82, 1.16, 1.23, mats.paint, !isRival);
    bodyPivot.add(roof);

    // Classic upright C-pillars framing rear deck
    for (const s of [-1, 1]) {
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.32), mats.paint);
      cPil.position.set(s * 0.63, 0.94, -1.06);
      cPil.rotation.x = 0.58;
      bodyPivot.add(cPil);
    }

    // Raised E30 Sport Evo trunk wing with black Gurney flap
    const evoDeckWing = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 0.32), mats.paint);
    evoDeckWing.position.set(0, 0.98, -1.90);
    evoDeckWing.rotation.x = 0.14;
    evoDeckWing.castShadow = !isRival;
    const gurney = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.045, 0.045), mats.trim);
    gurney.position.set(0, 1.02, -2.04);
    for (const s of [-1, 1]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.24), mats.paint);
      stand.position.set(s * 0.66, 0.86, -1.90);
      spoilerFactory.add(stand);
    }
    spoilerFactory.add(evoDeckWing, gurney);
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.58, y: 0.56, z: 2.13, w: 0.22, h: 0.22, style: 'quadround', innerX: 0.37 };
    taillightPos = { x: 0.62, y: 0.60, z: -2.09, w: 0.42, h: 0.14 };
    exhaustPositions = [
      [-0.46, 0.20, -2.14],
      [-0.31, 0.20, -2.14],
    ];
    dims = {
      width: 1.86,
      hoodY: 0.78,
      hoodZ: 1.38,
      roofY: 1.23,
      roofZ: -0.28,
      roofLen: 1.12,
      rearZ: -1.68,
      rearY: 0.77,
      rearEdgeZ: -1.96,
      rearDeckY: 0.76,
      noseZ: 2.06,
      frontSplitY: 0.16,
      wheelbaseHalf: 1.33,
      trackHalf: 0.87,
      wheelRadius: 0.335,
      wheelWidth: 0.27,
    };
    add90sRallyTrim(bodyPivot, dims, mats, {
      mudflaps: false,
      foglamps: false,
      plateY: 0.44,
      plateZ: -2.09,
    });
  } else if (bodyStyle === 'delta93' || bodyStyle === 'integrale') {
    // 1993 Lancia Delta HF Integrale Evoluzione (unmistakable rally legend)
    const sideProfile = [
      [1.94, 0.22],
      [1.98, 0.56],
      [1.90, 0.74],
      [0.74, 0.84],
      [-1.38, 0.85],
      [-1.92, 0.76],
      [-1.96, 0.32],
      [-1.82, 0.20],
    ];
    const shell = createExtrudedProfile(sideProfile, 1.82, 0.04, mats.paint, !isRival);
    bodyPivot.add(shell);

    const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.14, 3.92), mats.trim);
    lowerSill.position.set(0, 0.22, 0);
    bodyPivot.add(lowerSill);

    // Wide squared Delta Integrale blister arches + side front fender vents
    for (const z of [-1.24, 1.22]) {
      const boxFlare = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.40, 0.94), mats.paint);
      boxFlare.position.set(0, 0.48, z);
      boxFlare.castShadow = !isRival;
      bodyPivot.add(boxFlare);
    }

    // Iconic raised louvered Integrale hood power bulge
    const powerBulge = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.92), mats.paint);
    powerBulge.position.set(0, 0.83, 1.18);
    powerBulge.rotation.x = 0.08;
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.34), mats.trim);
    hoodVent.position.set(0, 0.87, 1.05);
    bodyPivot.add(powerBulge, hoodVent);

    // Upright boxy dark grille + lower bumper cooling intake
    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.22, 0.10), mats.trim);
    grilleBar.position.set(0, 0.58, 1.96);
    const chinIntake = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 0.10), mats.carbon);
    chinIntake.position.set(0, 0.31, 1.97);
    bodyPivot.add(grilleBar, chinIntake);

    addLowPolyInterior(bodyPivot, mats, -0.22, 0.46);

    const cabinGlass = createTaperedPrism(1.54, 1.32, 0.76, -1.62, 0.28, -1.24, 0.78, 1.24, mats.glass, false);
    bodyPivot.add(cabinGlass);

    const roof = createTaperedPrism(1.38, 1.32, 0.30, -1.26, 0.24, -1.22, 1.22, 1.29, mats.paint, !isRival);
    bodyPivot.add(roof);

    // Steeply pitched signature Delta Evo roof spoiler (~34 deg upright)
    const evoWing = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 0.38), mats.paint);
    evoWing.position.set(0, 1.35, -1.42);
    evoWing.rotation.x = 0.58;
    evoWing.castShadow = !isRival;
    spoilerFactory.add(evoWing);
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.64, y: 0.58, z: 1.98, w: 0.20, h: 0.20, style: 'quadround', innerX: 0.43 };
    taillightPos = { x: 0.64, y: 0.60, z: -1.95, w: 0.38, h: 0.16 };
    exhaustPositions = [
      [-0.48, 0.21, -1.99],
      [-0.34, 0.21, -1.99],
    ];
    dims = {
      width: 1.94,
      hoodY: 0.85,
      hoodZ: 1.22,
      roofY: 1.29,
      roofZ: -0.45,
      roofLen: 1.48,
      rearZ: -1.64,
      rearY: 0.82,
      rearEdgeZ: -1.86,
      rearDeckY: 0.82,
      noseZ: 1.92,
      frontSplitY: 0.17,
      wheelbaseHalf: 1.24,
      trackHalf: 0.91,
      wheelRadius: 0.34,
      wheelWidth: 0.29,
    };
    add90sRallyTrim(bodyPivot, dims, mats, {
      mudflaps: true,
      flapColor: 0xe62b38,
      foglamps: true,
      fogX: 0.44,
      fogY: 0.34,
      fogZ: 1.99,
      fogRadius: 0.105,
      plateY: 0.44,
      plateZ: -1.95,
    });
  } else if (bodyStyle === 'impreza97') {
    // 1997 Subaru Impreza WRC (GC8 22B sculpted 2-door rally icon)
    const sideProfile = [
      [2.12, 0.22],
      [2.16, 0.46],
      [2.02, 0.68],
      [0.80, 0.79],
      [-1.18, 0.79],
      [-2.04, 0.76],
      [-2.10, 0.32],
      [-1.94, 0.20],
    ];
    const shell = createExtrudedProfile(sideProfile, 1.84, 0.04, mats.paint, !isRival);
    bodyPivot.add(shell);

    const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.13, 4.18), mats.trim);
    lowerSill.position.set(0, 0.21, 0);
    bodyPivot.add(lowerSill);

    // Wide GC8 WRC blister fenders
    for (const z of [-1.32, 1.32]) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.34, 0.92), mats.paint);
      arch.position.set(0, 0.44, z);
      arch.castShadow = !isRival;
      bodyPivot.add(arch);
    }

    // Iconic central hood intercooler scoop + dual hood vents
    const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.44), mats.paint);
    hoodScoop.position.set(0, 0.80, 1.24);
    const scoopMouth = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.07, 0.08), mats.trim);
    scoopMouth.position.set(0, 0.81, 1.46);
    bodyPivot.add(hoodScoop, scoopMouth);
    for (const s of [-0.52, 0.52]) {
      const hVent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.36), mats.trim);
      hVent.position.set(s, 0.76, 1.18);
      hVent.rotation.x = 0.08;
      bodyPivot.add(hVent);
    }

    const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.08), mats.trim);
    frontGrille.position.set(0, 0.55, 2.13);
    const frontGrillMesh = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.18, 0.09), mats.carbon);
    frontGrillMesh.position.set(0, 0.32, 2.14);
    bodyPivot.add(frontGrille, frontGrillMesh);

    addLowPolyInterior(bodyPivot, mats, -0.22, 0.45);

    const cabinGlass = createTaperedPrism(1.52, 1.28, 0.80, -1.24, 0.26, -0.82, 0.76, 1.21, mats.glass, false);
    bodyPivot.add(cabinGlass);

    const roof = createTaperedPrism(1.34, 1.28, 0.28, -0.84, 0.22, -0.80, 1.19, 1.26, mats.paint, !isRival);
    bodyPivot.add(roof);

    const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.34), mats.paint);
    roofScoop.position.set(0, 1.29, 0.02);
    bodyPivot.add(roofScoop);

    // Towering iconic Impreza WRC multi-plane wing
    const wrcWingTop = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.065, 0.34), mats.paint);
    wrcWingTop.position.set(0, 1.10, -1.90);
    wrcWingTop.rotation.x = 0.12;
    wrcWingTop.castShadow = !isRival;
    const wrcWingMid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.045, 0.24), mats.paint);
    wrcWingMid.position.set(0, 0.92, -1.92);
    spoilerFactory.add(wrcWingTop, wrcWingMid);
    for (const s of [-1, 1]) {
      const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.42), mats.paint);
      endPlate.position.set(s * 0.82, 0.96, -1.90);
      spoilerFactory.add(endPlate);
    }
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.67, y: 0.56, z: 2.13, w: 0.38, h: 0.14, style: 'rect' };
    taillightPos = { x: 0.64, y: 0.59, z: -2.09, w: 0.44, h: 0.15 };
    exhaustPositions = [[0.52, 0.22, -2.14]];
    dims = {
      width: 1.94,
      hoodY: 0.79,
      hoodZ: 1.4,
      roofY: 1.26,
      roofZ: -0.28,
      roofLen: 1.08,
      rearZ: -1.68,
      rearY: 0.78,
      rearEdgeZ: -1.94,
      rearDeckY: 0.77,
      noseZ: 2.08,
      frontSplitY: 0.17,
      wheelbaseHalf: 1.30,
      trackHalf: 0.91,
      wheelRadius: 0.34,
      wheelWidth: 0.29,
    };
    add90sRallyTrim(bodyPivot, dims, mats, {
      mudflaps: true,
      flapColor: 0x0e3da8,
      foglamps: true,
      fogX: 0.46,
      fogY: 0.34,
      fogZ: 2.16,
      fogRadius: 0.145,
      plateY: 0.44,
      plateZ: -2.08,
    });
  } else if (bodyStyle === 'porsche964') {
    // 1992 Porsche 911 (964) Carrera RS / Turbo silhouette (beltline shell + exposed fastback greenhouse)
    const sideProfile = [
      [1.98, 0.20],
      [2.02, 0.42],
      [1.82, 0.62],
      [1.06, 0.72],
      [-1.58, 0.74],
      [-1.98, 0.64],
      [-2.04, 0.28],
      [-1.88, 0.18],
    ];
    const shell = createExtrudedProfile(sideProfile, 1.74, 0.05, mats.paint, !isRival);
    bodyPivot.add(shell);

    const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.12, 4.02), mats.trim);
    lowerSill.position.set(0, 0.19, 0);
    bodyPivot.add(lowerSill);

    // Wide 964 Turbo/RS rear haunches
    const rearHaunch = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.40, 1.30), mats.paint);
    rearHaunch.position.set(0, 0.46, -1.24);
    rearHaunch.castShadow = !isRival;
    bodyPivot.add(rearHaunch);

    // Sculpted cylindrical upright frog-eye front fender pods
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 1.18, 12), mats.paint);
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(s * 0.68, 0.58, 1.32);
      pod.castShadow = !isRival;
      bodyPivot.add(pod);
    }

    addLowPolyInterior(bodyPivot, mats, -0.06, 0.36);

    const cabinGlass = createTaperedPrism(1.46, 1.18, 0.86, -1.44, 0.24, -0.58, 0.70, 1.13, mats.glass, false);
    bodyPivot.add(cabinGlass);

    const roofCap = createTaperedPrism(1.24, 1.18, 0.24, -0.58, 0.20, -0.54, 1.12, 1.19, mats.paint, !isRival);
    bodyPivot.add(roofCap);

    // Sloped C-pillar fastback ribs flanking the rear window
    for (const s of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.92), mats.paint);
      rib.position.set(s * 0.57, 0.92, -0.96);
      rib.rotation.x = -0.39;
      rib.rotation.z = s * -0.14;
      bodyPivot.add(rib);
    }

    // Engine decklid grille
    const engineVent = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.42), mats.trim);
    engineVent.position.set(0, 0.75, -1.56);
    engineVent.rotation.x = -0.22;
    bodyPivot.add(engineVent);

    // Classic 964 Whale-Tail rear wing with black rubber perimeter lip
    const whaleBase = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 0.46), mats.paint);
    whaleBase.position.set(0, 0.80, -1.72);
    whaleBase.castShadow = !isRival;
    const whaleRubber = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.10, 0.54), mats.trim);
    whaleRubber.position.set(0, 0.82, -1.73);
    const rubberInner = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.11, 0.36), mats.paint);
    rubberInner.position.set(0, 0.83, -1.72);
    spoilerFactory.add(whaleRubber, whaleBase, rubberInner);
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.68, y: 0.62, z: 1.90, w: 0.23, h: 0.23, style: 'round' };
    taillightPos = { x: 0.0, y: 0.52, z: -2.03, w: 1.66, h: 0.11, singleBar: true };
    exhaustPositions = [
      [-0.44, 0.20, -2.06],
      [0.44, 0.20, -2.06],
    ];
    dims = {
      width: 1.86,
      hoodY: 0.69,
      hoodZ: 1.32,
      roofY: 1.19,
      roofZ: -0.18,
      roofLen: 0.88,
      rearZ: -1.62,
      rearY: 0.72,
      rearEdgeZ: -1.86,
      rearDeckY: 0.72,
      noseZ: 1.94,
      frontSplitY: 0.16,
      wheelbaseHalf: 1.24,
      trackHalf: 0.88,
      wheelRadius: 0.315,
      wheelWidth: 0.29,
    };
    add90sRallyTrim(bodyPivot, dims, mats, {
      mudflaps: false,
      foglamps: true,
      fogX: 0.48,
      fogY: 0.32,
      fogZ: 2.02,
      fogRadius: 0.08,
      mirrorZ: 0.44,
      mirrorY: 0.78,
      plateY: 0.34,
      plateZ: -2.04,
    });
  } else {
    // 1995 Bologna Diablo SV (Gandini wedge beltline + exposed cab-forward dark glass canopy)
    const sideProfile = [
      [2.16, 0.18],
      [2.20, 0.34],
      [1.62, 0.56],
      [1.06, 0.67],
      [-1.78, 0.70],
      [-2.18, 0.62],
      [-2.20, 0.24],
      [-2.04, 0.16],
    ];
    const shell = createExtrudedProfile(sideProfile, 2.04, 0.035, mats.paint, !isRival);
    bodyPivot.add(shell);

    const lowerCarbon = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.11, 4.40), mats.carbon);
    lowerCarbon.position.set(0, 0.16, 0);
    bodyPivot.add(lowerCarbon);

    // Sculpted front wheel arch fenders & pop-up headlight housings
    for (const s of [-1, 1]) {
      const archCrown = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.96), mats.paint);
      archCrown.position.set(s * 0.84, 0.59, 1.34);
      archCrown.castShadow = !isRival;
      bodyPivot.add(archCrown);

      const popPod = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.10, 0.32), mats.paint);
      popPod.position.set(s * 0.66, 0.52, 1.72);
      popPod.rotation.x = 0.24;
      bodyPivot.add(popPod);

      // Dramatic side NACA brake & V12 cooling scoops behind doors
      const nacaPod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 1.02), mats.carbon);
      nacaPod.position.set(s * 0.98, 0.48, -0.80);
      bodyPivot.add(nacaPod);

      // SV upper roof/pillar air intake nacelles & flying buttresses
      const topScoop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.72), mats.carbon);
      topScoop.position.set(s * 0.44, 0.98, -0.58);
      topScoop.rotation.x = -0.18;
      bodyPivot.add(topScoop);

      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.12), mats.paint);
      buttress.position.set(s * 0.68, 0.81, -0.96);
      buttress.rotation.x = -0.22;
      bodyPivot.add(buttress);

      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.72), mats.trim);
      aPillar.position.set(s * 0.72, 0.81, 0.74);
      aPillar.rotation.x = 0.48;
      aPillar.rotation.y = s * -0.20;
      bodyPivot.add(aPillar);
    }

    addLowPolyInterior(bodyPivot, mats, 0.22, 0.32);

    const canopyGlass = createTaperedPrism(1.60, 1.30, 1.06, -0.46, 0.44, -0.22, 0.65, 0.96, mats.glass, false);
    bodyPivot.add(canopyGlass);

    const roof = createTaperedPrism(1.34, 1.28, 0.46, -0.34, 0.42, -0.28, 0.95, 1.01, mats.paint, !isRival);
    bodyPivot.add(roof);

    // Louvered rear engine deck + visible V12 intake plenums
    const engineDeckGlass = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 1.22), mats.glass);
    engineDeckGlass.position.set(0, 0.75, -1.16);
    engineDeckGlass.rotation.x = -0.14;
    bodyPivot.add(engineDeckGlass);

    for (const x of [-0.22, 0.22]) {
      const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.11, 0.92), mats.accent);
      plenum.position.set(x, 0.66, -1.14);
      bodyPivot.add(plenum);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 0.18), mats.carbon);
    diffuser.position.set(0, 0.20, -2.20);
    bodyPivot.add(diffuser);

    // Classic Diablo SV high rear wing
    const svWing = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 0.34), mats.carbon);
    svWing.position.set(0, 0.96, -2.02);
    svWing.rotation.x = 0.08;
    svWing.castShadow = !isRival;
    spoilerFactory.add(svWing);
    for (const s of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.24), mats.carbon);
      pylon.position.set(s * 0.78, 0.80, -2.00);
      spoilerFactory.add(pylon);
    }
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.66, y: 0.50, z: 1.88, w: 0.34, h: 0.11, style: 'rect' };
    taillightPos = { x: 0.72, y: 0.50, z: -2.20, w: 0.44, h: 0.12 };
    exhaustPositions = [
      [-0.24, 0.26, -2.24],
      [-0.08, 0.26, -2.24],
      [0.08, 0.26, -2.24],
      [0.24, 0.26, -2.24],
    ];
    dims = {
      width: 2.04,
      hoodY: 0.56,
      hoodZ: 1.48,
      roofY: 1.01,
      roofZ: 0.08,
      roofLen: 0.72,
      rearZ: -1.86,
      rearY: 0.64,
      rearEdgeZ: -2.06,
      rearDeckY: 0.65,
      noseZ: 2.12,
      frontSplitY: 0.14,
      wheelbaseHalf: 1.34,
      trackHalf: 0.94,
      wheelRadius: 0.29,
      wheelWidth: 0.30,
    };
    add90sRallyTrim(bodyPivot, dims, mats, {
      mudflaps: false,
      foglamps: false,
      mirrorZ: 0.68,
      mirrorY: 0.69,
      plateY: 0.38,
      plateZ: -2.20,
    });
  }

  return {
    bodyPivot,
    spoilerFactory,
    dims,
    headlightPos,
    taillightPos,
    exhaustPositions,
  };
}

/**
 * Sculpted low-poly 1990s rally/street car builder + contact shadows + dynamic headlights + anti-lag backfire.
 */
export function createCarModel(carSpec, customConfig = null, options = {}) {
  const isRival = Boolean(options.isRival);
  const root = new THREE.Group();
  const visualPivot = new THREE.Group();
  root.add(visualPivot);

  const initialCustom = sanitizeCustomization(
    customConfig || carSpec.custom || carSpec.defaultCustom || getDefaultCustomization(carSpec.id),
    getDefaultCustomization(carSpec.id)
  );

  const mats = {
    paint: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCustom.paintHex),
      metalness: 0.12,
      roughness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.05,
      flatShading: true,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: new THREE.Color(carSpec.palette?.accent ?? 0xff3b2f),
      metalness: 0.35,
      roughness: 0.32,
      flatShading: true,
    }),
    trim: new THREE.MeshStandardMaterial({
      color: new THREE.Color(carSpec.palette?.trim ?? 0x11151d),
      roughness: 0.72,
      metalness: 0.18,
      flatShading: true,
    }),
    carbon: new THREE.MeshStandardMaterial({
      color: 0x161a22,
      roughness: 0.42,
      metalness: 0.45,
      flatShading: true,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x0e1826,
      metalness: 0.15,
      roughness: 0.06,
      transparent: true,
      opacity: 0.70,
      clearcoat: 1.0,
      envMapIntensity: 1.65,
      flatShading: true,
    }),
    interiorSeat: new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.85,
      flatShading: true,
    }),
    liveryPrimary: new THREE.MeshStandardMaterial({
      color: 0xf7f9fc,
      roughness: 0.3,
      metalness: 0.15,
      flatShading: true,
    }),
    liveryAccent: new THREE.MeshStandardMaterial({
      color: new THREE.Color(carSpec.palette?.accent ?? 0xff3b2f),
      roughness: 0.32,
      metalness: 0.2,
      flatShading: true,
    }),
    numberPlate: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.5,
      flatShading: true,
    }),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5dc,
      emissiveIntensity: 1.6,
      roughness: 0.1,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xff2233,
      emissive: 0xff1122,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  };

  const built = buildBodyGeometry(carSpec.bodyStyle || 'ibiza97', mats, isRival);
  const { bodyPivot, spoilerFactory, dims, headlightPos, taillightPos, exhaustPositions } = built;
  visualPivot.add(bodyPivot);

  // Baked dark ground contact shadow grounding chassis to asphalt / turntable
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(dims.width * 1.24, dims.wheelbaseHalf * 3.15),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI * 0.5;
  shadowPlane.position.set(0, 0.032, 0);
  visualPivot.add(shadowPlane);

  const liveries = addLiveryMeshes(bodyPivot, dims, mats, carSpec.bodyStyle);
  const aero = addSpoilerAndSplitterOptions(bodyPivot, dims, mats);

  // Headlight emissive lenses (rect / round / quadround) + low ground beam pools + SpotLights
  const beamCones = [];
  const headSpotLights = [];

  for (const s of [-1, 1]) {
    if (headlightPos.style === 'round' || headlightPos.style === 'quadround') {
      const outerLamp = new THREE.Mesh(
        new THREE.CylinderGeometry(headlightPos.w * 0.5, headlightPos.w * 0.5, 0.07, 14),
        mats.headlightMat
      );
      outerLamp.rotation.x = Math.PI * 0.5;
      outerLamp.position.set(s * headlightPos.x, headlightPos.y, headlightPos.z);
      bodyPivot.add(outerLamp);

      if (headlightPos.style === 'quadround') {
        const innerLamp = new THREE.Mesh(
          new THREE.CylinderGeometry(headlightPos.w * 0.42, headlightPos.w * 0.42, 0.07, 12),
          mats.headlightMat
        );
        innerLamp.rotation.x = Math.PI * 0.5;
        innerLamp.position.set(s * (headlightPos.innerX ?? headlightPos.x - 0.22), headlightPos.y, headlightPos.z);
        bodyPivot.add(innerLamp);
      }
    } else {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(headlightPos.w, headlightPos.h, 0.07), mats.headlightMat);
      hl.position.set(s * headlightPos.x, headlightPos.y, headlightPos.z);
      bodyPivot.add(hl);
    }

    const coneGeo = new THREE.PlaneGeometry(2.6, 13.5);
    coneGeo.rotateX(-Math.PI * 0.5);
    coneGeo.translate(0, 0, 7.2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfff3d4,
      map: getUnderglowTexture(),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(s * headlightPos.x * 0.9, 0.06, headlightPos.z - 0.15);
    cone.visible = false;
    visualPivot.add(cone);
    beamCones.push({ mesh: cone, mat: coneMat });

    if (!isRival) {
      const spot = new THREE.SpotLight(0xfff4dd, 0, 72, Math.PI * 0.24, 0.55, 1.45);
      spot.position.set(s * headlightPos.x, headlightPos.y, headlightPos.z + 0.05);
      const target = new THREE.Object3D();
      target.position.set(s * headlightPos.x * 0.7, -0.45, headlightPos.z + 24);
      bodyPivot.add(target);
      spot.target = target;
      bodyPivot.add(spot);
      headSpotLights.push(spot);
    }
  }

  // Taillight meshes
  if (taillightPos.singleBar) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(taillightPos.w, taillightPos.h, 0.07),
      mats.taillightMat
    );
    bar.position.set(0, taillightPos.y, taillightPos.z);
    bodyPivot.add(bar);
  } else {
    for (const s of [-1, 1]) {
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(taillightPos.w, taillightPos.h, 0.07),
        mats.taillightMat
      );
      tl.position.set(s * taillightPos.x, taillightPos.y, taillightPos.z);
      bodyPivot.add(tl);
    }
  }

  // Twin/Quad Exhaust tips + Snappy Group B/A Anti-Lag Backfire Flames
  const exhaustTipMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd8, metalness: 0.85, roughness: 0.25 });
  const boostFlames = [];
  const boostOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const boostCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffe89e,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const [ex, ey, ez] of exhaustPositions) {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.16, 10), exhaustTipMat);
    tip.rotation.x = Math.PI * 0.5;
    tip.position.set(ex, ey, ez);
    bodyPivot.add(tip);

    const flameGroup = new THREE.Group();
    flameGroup.position.set(ex, ey, ez - 0.08);
    const outerGeo = new THREE.ConeGeometry(0.09, 0.58, 8);
    outerGeo.rotateX(-Math.PI * 0.5);
    outerGeo.translate(0, 0, -0.28);
    const coreGeo = new THREE.ConeGeometry(0.048, 0.34, 8);
    coreGeo.rotateX(-Math.PI * 0.5);
    coreGeo.translate(0, 0, -0.17);
    flameGroup.add(new THREE.Mesh(outerGeo, boostOuterMat));
    flameGroup.add(new THREE.Mesh(coreGeo, boostCoreMat));
    flameGroup.visible = false;
    bodyPivot.add(flameGroup);
    boostFlames.push(flameGroup);
  }

  let boostSpillLight = null;
  if (!isRival) {
    boostSpillLight = new THREE.PointLight(0xff7b28, 0, 9.5, 2);
    boostSpillLight.position.set(0, 0.35, dims.rearEdgeZ - 0.5);
    bodyPivot.add(boostSpillLight);
  }

  // Customizable Neon Underglow
  const underglowGeo = new THREE.PlaneGeometry(dims.width * 1.48, dims.wheelbaseHalf * 2.85);
  underglowGeo.rotateX(-Math.PI * 0.5);
  const underglowMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    map: getUnderglowTexture(),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowPlane = new THREE.Mesh(underglowGeo, underglowMat);
  underglowPlane.position.set(0, 0.036, 0);
  underglowPlane.visible = false;
  visualPivot.add(underglowPlane);

  let underglowLight = null;
  if (!isRival) {
    underglowLight = new THREE.PointLight(0x00e5ff, 0, 7.5, 2);
    underglowLight.position.set(0, 0.25, 0);
    visualPivot.add(underglowLight);
  }

  // Build 4 Wheels
  const wheelKeys = [
    { key: 'fl', front: true, xSign: 1, z: dims.wheelbaseHalf },
    { key: 'fr', front: true, xSign: -1, z: dims.wheelbaseHalf },
    { key: 'rl', front: false, xSign: 1, z: -dims.wheelbaseHalf },
    { key: 'rr', front: false, xSign: -1, z: -dims.wheelbaseHalf },
  ];

  const wheels = {};
  for (const wk of wheelKeys) {
    const w = makeWheelAssembly({
      radius: dims.wheelRadius,
      width: dims.wheelWidth,
      rimStyle: initialCustom.rimStyle,
      rimColorHex: initialCustom.rimColor,
      caliperColorHex: initialCustom.caliperColor,
      sideSign: wk.xSign,
      isRival,
    });
    w.xSign = wk.xSign;
    w.front = wk.front;
    w.baseZ = wk.z;
    w.mount.position.set(wk.xSign * dims.trackHalf, dims.wheelRadius, wk.z);
    visualPivot.add(w.mount);
    wheels[wk.key] = w;
  }

  // Drift smoke + wet rain spray instanced particles
  const MAX_PARTICLES = isRival ? 1 : 96;
  const partGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const partMat = new THREE.MeshBasicMaterial({
    color: 0xe6ecf5,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const particleMesh = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
  particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particleMesh.frustumCulled = false;

  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    life: 0,
    maxLife: 0.6,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    scale: 1,
  }));
  const dummy = new THREE.Object3D();
  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let i = 0; i < MAX_PARTICLES; i++) {
    particleMesh.setMatrixAt(i, dummy.matrix);
  }
  particleMesh.instanceMatrix.needsUpdate = true;

  let particleCursor = 0;
  let spawnAccum = 0;
  let activeCustom = initialCustom;
  let bodyBaseY = 0;

  function spawnParticle(pos, speed, isBoost, isRain) {
    if (isRival) return;
    const p = particles[particleCursor];
    particleCursor = (particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.life = 0;
    p.maxLife = isBoost ? 0.36 : isRain ? 0.45 : 0.65;
    p.pos.copy(pos);
    p.vel.set(
      (Math.random() - 0.5) * 1.4,
      isRain ? 1.8 + Math.random() * 1.6 : 0.9 + Math.random() * 1.1,
      (Math.random() - 0.5) * 1.4
    );
    if (speed > 2) {
      p.vel.y += Math.min(1.4, speed * 0.03);
    }
    p.scale = isBoost ? 0.85 : isRain ? 0.65 : 0.95;
  }

  function applyCustomization(nextCustomOrSpec) {
    const rawCustom = nextCustomOrSpec?.custom || nextCustomOrSpec || initialCustom;
    const custom = sanitizeCustomization(rawCustom, getDefaultCustomization(carSpec.id));
    activeCustom = custom;

    mats.paint.color.set(custom.paintHex);
    if (custom.finish === 'metallic') {
      mats.paint.metalness = 0.72;
      mats.paint.roughness = 0.24;
      mats.paint.clearcoat = 0.88;
      mats.paint.clearcoatRoughness = 0.14;
      mats.paint.envMapIntensity = 1.65;
    } else if (custom.finish === 'matte') {
      mats.paint.metalness = 0.08;
      mats.paint.roughness = 0.74;
      mats.paint.clearcoat = 0.02;
      mats.paint.clearcoatRoughness = 0.8;
      mats.paint.envMapIntensity = 0.7;
    } else {
      mats.paint.metalness = 0.14;
      mats.paint.roughness = 0.16;
      mats.paint.clearcoat = 1.0;
      mats.paint.clearcoatRoughness = 0.07;
      mats.paint.envMapIntensity = 1.45;
    }
    mats.paint.needsUpdate = true;

    Object.entries(liveries).forEach(([key, grp]) => {
      if (grp) grp.visible = key === custom.livery;
    });

    spoilerFactory.visible = custom.spoiler === 'factory';
    aero.ducktail.visible = custom.spoiler === 'ducktail';
    aero.gt_wing.visible = custom.spoiler === 'gt_wing';
    aero.splitterRace.visible = custom.splitter === 'race';

    bodyBaseY = custom.rideHeight;
    bodyPivot.position.y = bodyBaseY;

    const fCamberRad = (custom.frontCamber * Math.PI) / 180;
    const rCamberRad = (custom.rearCamber * Math.PI) / 180;

    for (const wk of wheelKeys) {
      const w = wheels[wk.key];
      w.setRimStyle(custom.rimStyle);
      w.rimMat.color.set(custom.rimColor);
      w.caliperMat.color.set(custom.caliperColor);
      w.mount.scale.setScalar(custom.wheelScale);
      w.mount.position.y = dims.wheelRadius * custom.wheelScale;
      const camberAngle = (wk.front ? fCamberRad : rCamberRad) * wk.xSign;
      w.camberPivot.rotation.z = camberAngle;
    }

    if (custom.underglow) {
      underglowPlane.visible = true;
      underglowMat.color.set(custom.underglow);
      underglowMat.opacity = 0.44;
      if (underglowLight) {
        underglowLight.color.set(custom.underglow);
        underglowLight.intensity = 2.4;
      }
    } else {
      underglowPlane.visible = false;
      underglowMat.opacity = 0;
      if (underglowLight) underglowLight.intensity = 0;
    }
  }

  applyCustomization(initialCustom);

  let pulseClock = 0;

  function getRearWheelWorldPositions(outLeft, outRight) {
    const rY = 0.04;
    outLeft.set(dims.trackHalf, rY, -dims.wheelbaseHalf);
    outRight.set(-dims.trackHalf, rY, -dims.wheelbaseHalf);
    visualPivot.localToWorld(outLeft);
    visualPivot.localToWorld(outRight);
  }

  function getFrontWheelWorldPositions(outLeft, outRight) {
    const rY = 0.04;
    outLeft.set(dims.trackHalf, rY, dims.wheelbaseHalf);
    outRight.set(-dims.trackHalf, rY, dims.wheelbaseHalf);
    visualPivot.localToWorld(outLeft);
    visualPivot.localToWorld(outRight);
  }

  function setShowcaseRotation(yaw, timeSec = 0) {
    visualPivot.rotation.set(0, yaw, 0);
    bodyPivot.rotation.set(0, 0, 0);
    bodyPivot.position.y = bodyBaseY + Math.sin(timeSec * 2.2) * 0.004;
    for (const wk of wheelKeys) {
      const w = wheels[wk.key];
      w.steerPivot.rotation.y = 0;
      w.spinPivot.rotation.x += 0.012;
    }
    for (const fg of boostFlames) fg.visible = false;
    if (boostSpillLight) boostSpillLight.intensity = 0;
  }

  function clearParticles() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      particles[i].active = false;
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      particleMesh.setMatrixAt(i, dummy.matrix);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
  }

  function updateVisuals(state, input, dt, atmosState = null) {
    pulseClock += dt;
    const speed = state.speed || 0;
    const steer = input?.steer ?? 0;

    root.position.copy(state.position);
    root.quaternion.copy(state.quaternion);
    visualPivot.rotation.set(0, 0, 0);

    const longG = state.longG ?? ((input?.throttle || 0) * 0.7 - (input?.brake || 0) * 1.1);
    const latG = state.latG ?? 0;
    const pitchTarget = Math.max(-0.068, Math.min(0.055, longG * 0.042));
    const rollTarget = Math.max(-0.09, Math.min(0.09, -latG * 0.045));
    const curbJitter = state.onCurb && Math.abs(speed) > 8 ? Math.sin(pulseClock * 65) * 0.025 : 0;

    bodyPivot.rotation.x += (-pitchTarget - bodyPivot.rotation.x) * Math.min(1, dt * 11);
    bodyPivot.rotation.z += (rollTarget - bodyPivot.rotation.z) * Math.min(1, dt * 10);
    bodyPivot.position.y = bodyBaseY + Math.max(0, curbJitter);

    const spinDelta = (speed * dt) / (dims.wheelRadius * (activeCustom.wheelScale || 1));
    const frontSteerAngle = state.steerAngle !== undefined ? state.steerAngle : -steer * 0.42;
    for (const wk of wheelKeys) {
      const w = wheels[wk.key];
      w.spinPivot.rotation.x += spinDelta;
      if (wk.front) {
        w.steerPivot.rotation.y += (frontSteerAngle - w.steerPivot.rotation.y) * Math.min(1, dt * 18);
      }
    }

    const braking = (input?.brake || 0) > 0.1 || (input?.handbrake && speed > 5);
    mats.taillightMat.emissiveIntensity = braking ? 4.2 : atmosState?.isNight || atmosState?.isRain ? 1.85 : 0.9;

    const hlIntensity = atmosState?.headlightIntensity ?? 0;
    const beamActive = hlIntensity > 0.08;
    mats.headlightMat.emissiveIntensity = beamActive ? 3.2 : 1.1;
    for (let i = 0; i < beamCones.length; i++) {
      beamCones[i].mesh.visible = beamActive;
      beamCones[i].mat.opacity = hlIntensity * (atmosState?.isRain ? 0.34 : 0.28);
    }
    for (let i = 0; i < headSpotLights.length; i++) {
      headSpotLights[i].intensity = hlIntensity * 14;
    }

    if (activeCustom.underglow) {
      const boostFactor = atmosState?.isNight ? 1.0 : atmosState?.isDusk || atmosState?.isRain ? 0.85 : 0.42;
      underglowMat.opacity = 0.52 * boostFactor;
      if (underglowLight) underglowLight.intensity = 2.9 * boostFactor;
    }

    const backfirePop = (state.backfireTimer || 0) > 0;
    const boostOn = Boolean(state.isBoosting || state.isDriftBoosting || backfirePop);
    for (const fg of boostFlames) {
      fg.visible = boostOn;
      if (boostOn) {
        const flicker = 0.75 + Math.sin(pulseClock * 68) * 0.22 + Math.random() * 0.2;
        const pulseScale = state.isBoosting ? 1.18 : backfirePop ? 0.92 : 0.78;
        fg.scale.set(0.85 + Math.random() * 0.15, 0.85 + Math.random() * 0.15, flicker * pulseScale);
      }
    }
    if (boostSpillLight) {
      boostSpillLight.intensity = boostOn ? 4.0 + Math.sin(pulseClock * 48) * 1.2 : 0;
    }

    if (!isRival) {
      const rainActive = Boolean(atmosState?.isRain);
      const isSparks = (state.wallImpactStrength || 0) > 0.15;
      const rearSliding = (state.rearSlipRatio || 0) > 1.02 || state.isDrifting;
      const shouldEmit =
        isSparks ||
        (rearSliding && Math.abs(speed) > 9) ||
        (state.isOffRoad && Math.abs(speed) > 8) ||
        (rainActive && Math.abs(speed) > 18);

      partMat.color.setHex(
        isSparks
          ? 0xffb732
          : state.isOffRoad
          ? 0x9b8667
          : rainActive && !rearSliding
          ? 0xd9ecff
          : 0xf2f5fb
      );

      if (shouldEmit) {
        const emitHz = isSparks ? 85 : rearSliding ? 58 : rainActive ? 34 : 32;
        spawnAccum += dt * emitHz;
        while (spawnAccum >= 1) {
          spawnAccum -= 1;
          for (const xSign of [-1, 1]) {
            TEMP_VEC_A.set(xSign * dims.trackHalf, isSparks ? 0.42 : 0.14, isSparks ? 0.4 * xSign : -dims.wheelbaseHalf);
            visualPivot.localToWorld(TEMP_VEC_A);
            spawnParticle(TEMP_VEC_A, speed, isSparks, rainActive);
          }
        }
      }

      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          dummy.scale.set(0, 0, 0);
        } else {
          const t = p.life / p.maxLife;
          p.pos.addScaledVector(p.vel, dt);
          const s = p.scale * (0.55 + t * 1.4) * (1 - t * 0.85);
          dummy.position.copy(p.pos);
          dummy.rotation.set(p.life * 2.1, p.life * 1.7, 0);
          dummy.scale.setScalar(Math.max(0.01, s));
        }
        dummy.updateMatrix();
        particleMesh.setMatrixAt(i, dummy.matrix);
      }
      particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    partGeo.dispose();
    partMat.dispose();
  }

  function setLicensePlate(plateText) {
    const plateMesh = bodyPivot.getObjectByName('licensePlate');
    if (plateMesh && plateMesh.material) {
      plateMesh.material.map = getLicensePlateTexture(plateText);
      plateMesh.material.needsUpdate = true;
    }
  }

  return {
    id: carSpec.id,
    root,
    visualPivot,
    bodyPivot,
    particleMesh,
    wheels,
    dims,
    applyCustomization,
    setLicensePlate,
    getRearWheelWorldPositions,
    getFrontWheelWorldPositions,
    setShowcaseRotation,
    clearParticles,
    updateVisuals,
    dispose,
  };
}
