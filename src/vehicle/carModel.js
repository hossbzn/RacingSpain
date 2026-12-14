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

function makeWheelAssembly({ radius, width, rimStyle, rimColorHex, caliperColorHex, sideSign, isRival }) {
  // mount -> steerPivot -> camberPivot -> [caliper (non-spinning), tire+rim spinPivot]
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
    metalness: 0.8,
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

  // Outer tire barrel
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  tireGeo.rotateZ(Math.PI * 0.5);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = !isRival;
  tireMesh.receiveShadow = true;
  spinPivot.add(tireMesh);

  // Narrowed dark inner barrel pushed slightly inward so outer spokes, rotor & caliper stay crisp
  const rimOuterGeo = new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, width * 0.68, 16);
  rimOuterGeo.rotateZ(Math.PI * 0.5);
  const rimOuterMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.52, metalness: 0.38 });
  const rimOuterMesh = new THREE.Mesh(rimOuterGeo, rimOuterMat);
  rimOuterMesh.position.x = -sideSign * (width * 0.1);
  spinPivot.add(rimOuterMesh);

  // Inner brake rotor visible behind wheel spokes
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width * 0.08, 14);
  rotorGeo.rotateZ(Math.PI * 0.5);
  const rotorMesh = new THREE.Mesh(rotorGeo, rotorMat);
  rotorMesh.position.x = sideSign * (width * 0.22);
  spinPivot.add(rotorMesh);

  // Fixed brake caliper behind outer spokes (does NOT spin)
  const caliperGeo = new THREE.BoxGeometry(width * 0.16, radius * 0.36, radius * 0.26);
  const caliperMesh = new THREE.Mesh(caliperGeo, caliperMat);
  caliperMesh.position.set(sideSign * width * 0.29, radius * 0.16, -radius * 0.2);
  camberPivot.add(caliperMesh);

  // Three distinct rim styles inside spinPivot
  const rimGroups = {};
  const outerOffset = sideSign * (width * 0.45);

  // 1) 5-spoke sport rim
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
  const lipRing5 = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.62, radius * 0.05, 8, 16),
    rimMat
  );
  lipRing5.rotation.y = Math.PI * 0.5;
  lipRing5.position.x = outerOffset;
  g5.add(lipRing5);
  spinPivot.add(g5);
  rimGroups['5spoke'] = g5;

  // 2) Deep Dish aero disc / wide lip
  const gDish = new THREE.Group();
  const dishRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.63, radius * 0.068, 8, 18),
    rimMat
  );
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

  // 3) Motorsport BBS Mesh (multi-Y spoke)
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
  const lipMesh = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.62, radius * 0.048, 8, 18),
    rimMat
  );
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

function addLiveryMeshes(bodyPivot, dims, mats) {
  const { hoodY, hoodZ, roofY, roofZ, roofLen, rearZ, rearY, width } = dims;
  const halfW = width * 0.5;

  // 1) Twin GT racing stripes
  const stripesGroup = new THREE.Group();
  for (const xOff of [-0.17, 0.17]) {
    const hoodStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.022, 1.32),
      mats.liveryPrimary
    );
    hoodStripe.position.set(xOff, hoodY + 0.014, hoodZ);
    hoodStripe.rotation.x = 0.08;
    stripesGroup.add(hoodStripe);

    const roofStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.022, roofLen * 0.92),
      mats.liveryPrimary
    );
    roofStripe.position.set(xOff, roofY + 0.015, roofZ);
    stripesGroup.add(roofStripe);

    const rearStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.022, 0.72),
      mats.liveryPrimary
    );
    rearStripe.position.set(xOff, rearY + 0.016, rearZ);
    stripesGroup.add(rearStripe);
  }
  bodyPivot.add(stripesGroup);

  // 2) Side motorsport blades + door number plate
  const sideGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.14, 2.25),
      mats.liveryAccent
    );
    blade.position.set(s * (halfW + 0.008), 0.36, 0.0);
    sideGroup.add(blade);

    const pinStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.045, 2.3),
      mats.liveryPrimary
    );
    pinStripe.position.set(s * (halfW + 0.01), 0.46, 0.02);
    sideGroup.add(pinStripe);

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.28, 0.42),
      mats.numberPlate
    );
    plate.position.set(s * (halfW + 0.012), 0.56, 0.12);
    sideGroup.add(plate);
  }
  bodyPivot.add(sideGroup);

  // 3) Rally 92 iconic diagonal tri-color livery (Barcelona 92 heritage)
  const rallyGroup = new THREE.Group();
  const rallyRoofBanner = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.74, 0.024, 0.42),
    mats.liveryPrimary
  );
  rallyRoofBanner.position.set(0, roofY + 0.018, roofZ - 0.05);
  rallyGroup.add(rallyRoofBanner);

  for (const s of [-1, 1]) {
    const slash1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.17, 1.55),
      mats.liveryPrimary
    );
    slash1.position.set(s * (halfW + 0.01), 0.52, -0.35);
    slash1.rotation.x = 0.24;
    rallyGroup.add(slash1);

    const slash2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.037, 0.11, 1.38),
      mats.liveryAccent
    );
    slash2.position.set(s * (halfW + 0.012), 0.42, -0.2);
    slash2.rotation.x = 0.24;
    rallyGroup.add(slash2);

    const plateR = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.3, 0.44),
      mats.numberPlate
    );
    plateR.position.set(s * (halfW + 0.014), 0.58, 0.18);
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

  // Factory spoiler reference built separately per body; we mount ducktail + gt_wing here:
  const spoilerDucktail = new THREE.Group();
  const duckLip = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.88, 0.16, 0.28),
    mats.paint
  );
  duckLip.position.set(0, rearDeckY + 0.07, rearEdgeZ + 0.04);
  duckLip.rotation.x = -0.38;
  duckLip.castShadow = true;
  spoilerDucktail.add(duckLip);
  bodyPivot.add(spoilerDucktail);

  const spoilerGtWing = new THREE.Group();
  const wingBlade = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.06, 0.055, 0.34),
    mats.carbon
  );
  wingBlade.position.set(0, rearDeckY + 0.38, rearEdgeZ - 0.04);
  wingBlade.rotation.x = 0.11;
  wingBlade.castShadow = true;
  spoilerGtWing.add(wingBlade);

  const gurneyFlap = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.06, 0.04, 0.03),
    mats.accent
  );
  gurneyFlap.position.set(0, rearDeckY + 0.41, rearEdgeZ - 0.2);
  spoilerGtWing.add(gurneyFlap);

  for (const x of [-0.52, 0.52]) {
    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.35, 0.2),
      mats.carbon
    );
    pylon.position.set(x, rearDeckY + 0.2, rearEdgeZ + 0.04);
    pylon.rotation.x = -0.18;
    spoilerGtWing.add(pylon);
  }
  for (const s of [-1, 1]) {
    const endplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.22, 0.42),
      mats.carbon
    );
    endplate.position.set(s * (width * 0.54), rearDeckY + 0.37, rearEdgeZ - 0.04);
    spoilerGtWing.add(endplate);
  }
  bodyPivot.add(spoilerGtWing);

  // Race front splitter with carbon rods & end canards
  const splitterRace = new THREE.Group();
  const lipPlate = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.05, 0.042, 0.36),
    mats.carbon
  );
  lipPlate.position.set(0, frontSplitY, noseZ + 0.1);
  lipPlate.castShadow = true;
  splitterRace.add(lipPlate);
  const lipEdge = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.04, 0.02, 0.04),
    mats.accent
  );
  lipEdge.position.set(0, frontSplitY + 0.015, noseZ + 0.27);
  splitterRace.add(lipEdge);
  for (const s of [-1, 1]) {
    const endFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.14, 0.24),
      mats.carbon
    );
    endFin.position.set(s * (width * 0.52), frontSplitY + 0.05, noseZ + 0.08);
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
  // Cabin tub
  const tub = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.28, 1.48),
    mats.trim
  );
  tub.position.set(0, yBase, zOffset);
  interior.add(tub);

  // Two sport bucket seats (LHD driver at +X, passenger at -X)
  for (const x of [-0.34, 0.34]) {
    const seatBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.54, 0.14),
      mats.interiorSeat
    );
    seatBack.position.set(x, yBase + 0.3, zOffset - 0.32);
    seatBack.rotation.x = -0.16;
    interior.add(seatBack);

    const headrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.11),
      mats.accent
    );
    headrest.position.set(x, yBase + 0.62, zOffset - 0.36);
    interior.add(headrest);
  }

  // Dashboard & steering wheel (+X is LHD Barcelona side!)
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(1.34, 0.22, 0.36),
    mats.trim
  );
  dash.position.set(0, yBase + 0.32, zOffset + 0.52);
  interior.add(dash);

  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.025, 6, 12),
    mats.trim
  );
  steeringWheel.position.set(0.34, yBase + 0.46, zOffset + 0.32);
  steeringWheel.rotation.x = 0.35;
  interior.add(steeringWheel);

  bodyPivot.add(interior);
}

function buildBodyGeometry(bodyStyle, mats, isRival) {
  const bodyPivot = new THREE.Group();
  let spoilerFactory = new THREE.Group();
  let dims;
  let headlightPos;
  let taillightPos;
  let exhaustPositions;

  if (bodyStyle === 'hatchback') {
    // Ibérico Cupra GT: crisp compact hot hatch (+Z nose, -Z tail)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 3.84), mats.paint);
    chassis.position.set(0, 0.52, 0);
    chassis.castShadow = !isRival;
    chassis.receiveShadow = true;
    bodyPivot.add(chassis);

    const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.15, 3.92), mats.trim);
    lowerSkirt.position.set(0, 0.24, 0);
    bodyPivot.add(lowerSkirt);

    // Sculpted hood + vent
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.14, 1.18), mats.paint);
    hood.position.set(0, 0.78, 1.24);
    hood.rotation.x = 0.1;
    hood.castShadow = !isRival;
    bodyPivot.add(hood);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.24, 0.08), mats.trim);
    grille.position.set(0, 0.44, 1.94);
    bodyPivot.add(grille);

    const grilleAccent = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.05, 0.09), mats.accent);
    grilleAccent.position.set(0, 0.36, 1.94);
    bodyPivot.add(grilleAccent);

    // Interior + Greenhouse
    addLowPolyInterior(bodyPivot, mats, -0.22, 0.48);

    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 1.94), mats.glass);
    cabinGlass.position.set(0, 0.99, -0.34);
    bodyPivot.add(cabinGlass);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 1.65), mats.paint);
    roof.position.set(0, 1.24, -0.36);
    roof.castShadow = !isRival;
    bodyPivot.add(roof);

    // Hatch rear pillars & black rear diffuser
    for (const s of [-1, 1]) {
      const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.24), mats.paint);
      cPillar.position.set(s * 0.69, 0.98, -1.26);
      cPillar.rotation.x = 0.42;
      bodyPivot.add(cPillar);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.18, 0.14), mats.carbon);
    diffuser.position.set(0, 0.24, -1.93);
    bodyPivot.add(diffuser);

    // Factory roof hatch wing
    const roofWing = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 0.36), mats.trim);
    roofWing.position.set(0, 1.25, -1.32);
    roofWing.rotation.x = 0.22;
    spoilerFactory.add(roofWing);
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.64, y: 0.56, z: 1.93, w: 0.34, h: 0.14 };
    taillightPos = { x: 0.64, y: 0.62, z: -1.93, w: 0.38, h: 0.14 };
    exhaustPositions = [
      [-0.44, 0.22, -1.98],
      [0.44, 0.22, -1.98],
    ];
    dims = {
      width: 1.78,
      hoodY: 0.85,
      hoodZ: 1.24,
      roofY: 1.28,
      roofZ: -0.36,
      roofLen: 1.56,
      rearZ: -1.55,
      rearY: 0.82,
      rearEdgeZ: -1.76,
      rearDeckY: 0.82,
      noseZ: 1.88,
      frontSplitY: 0.19,
      wheelbaseHalf: 1.28,
      trackHalf: 0.84,
      wheelRadius: 0.33,
      wheelWidth: 0.27,
    };
  } else if (bodyStyle === 'coupe') {
    // Bavaria M46 Coupé: sleek E46 stance
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.46, 4.22), mats.paint);
    chassis.position.set(0, 0.48, 0);
    chassis.castShadow = !isRival;
    chassis.receiveShadow = true;
    bodyPivot.add(chassis);

    const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 4.28), mats.trim);
    lowerSkirt.position.set(0, 0.22, 0);
    bodyPivot.add(lowerSkirt);

    // Box flares
    for (const z of [-1.32, 1.32]) {
      const flare = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.3, 0.88), mats.paint);
      flare.position.set(0, 0.48, z);
      flare.castShadow = !isRival;
      bodyPivot.add(flare);
    }

    const hoodDome = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.18), mats.paint);
    hoodDome.position.set(0, 0.74, 1.34);
    bodyPivot.add(hoodDome);

    // Twin kidney grille
    for (const s of [-0.19, 0.19]) {
      const kidney = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.08), mats.trim);
      kidney.position.set(s, 0.5, 2.13);
      bodyPivot.add(kidney);
    }

    addLowPolyInterior(bodyPivot, mats, -0.22, 0.44);

    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.42, 1.72), mats.glass);
    cabinGlass.position.set(0, 0.9, -0.22);
    bodyPivot.add(cabinGlass);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 1.24), mats.paint);
    roof.position.set(0, 1.12, -0.26);
    roof.castShadow = !isRival;
    bodyPivot.add(roof);

    // C-pillars sloping to rear deck
    for (const s of [-1, 1]) {
      const cPil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.34), mats.paint);
      cPil.position.set(s * 0.68, 0.88, -1.04);
      cPil.rotation.x = 0.55;
      bodyPivot.add(cPil);
    }

    // Factory subtle trunk lip
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.09, 0.22), mats.trim);
    lip.position.set(0, 0.76, -1.96);
    spoilerFactory.add(lip);
    bodyPivot.add(spoilerFactory);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.12), mats.carbon);
    diffuser.position.set(0, 0.23, -2.12);
    bodyPivot.add(diffuser);

    headlightPos = { x: 0.67, y: 0.52, z: 2.12, w: 0.36, h: 0.13 };
    taillightPos = { x: 0.66, y: 0.58, z: -2.12, w: 0.4, h: 0.13 };
    exhaustPositions = [
      [-0.46, 0.21, -2.16],
      [-0.3, 0.21, -2.16],
      [0.3, 0.21, -2.16],
      [0.46, 0.21, -2.16],
    ];
    dims = {
      width: 1.88,
      hoodY: 0.74,
      hoodZ: 1.32,
      roofY: 1.15,
      roofZ: -0.26,
      roofLen: 1.2,
      rearZ: -1.65,
      rearY: 0.72,
      rearEdgeZ: -1.96,
      rearDeckY: 0.74,
      noseZ: 2.08,
      frontSplitY: 0.18,
      wheelbaseHalf: 1.35,
      trackHalf: 0.88,
      wheelRadius: 0.34,
      wheelWidth: 0.28,
    };
  } else if (bodyStyle === 'integrale') {
    // Torino Integrale Evo: wide box arches & rally attitude
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.5, 3.92), mats.paint);
    chassis.position.set(0, 0.5, 0);
    chassis.castShadow = !isRival;
    chassis.receiveShadow = true;
    bodyPivot.add(chassis);

    const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 3.98), mats.trim);
    lowerSkirt.position.set(0, 0.23, 0);
    bodyPivot.add(lowerSkirt);

    // Signature wide Evo box fenders
    for (const z of [-1.24, 1.24]) {
      const boxFlare = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.38, 0.94), mats.paint);
      boxFlare.position.set(0, 0.5, z);
      boxFlare.castShadow = !isRival;
      bodyPivot.add(boxFlare);
    }

    // Hood louvre bulge
    const bulge = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.96), mats.paint);
    bulge.position.set(0, 0.78, 1.18);
    bodyPivot.add(bulge);
    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.22, 0.1), mats.trim);
    grilleBar.position.set(0, 0.52, 1.98);
    bodyPivot.add(grilleBar);

    addLowPolyInterior(bodyPivot, mats, -0.2, 0.46);

    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.44, 1.76), mats.glass);
    cabinGlass.position.set(0, 0.94, -0.32);
    bodyPivot.add(cabinGlass);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 1.48), mats.paint);
    roof.position.set(0, 1.18, -0.36);
    roof.castShadow = !isRival;
    bodyPivot.add(roof);

    // Classic angled Group A roof wing
    const evoWing = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.09, 0.34), mats.paint);
    evoWing.position.set(0, 1.28, -1.32);
    evoWing.rotation.x = 0.46;
    spoilerFactory.add(evoWing);
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.64, y: 0.54, z: 1.98, w: 0.38, h: 0.14 };
    taillightPos = { x: 0.64, y: 0.58, z: -1.97, w: 0.38, h: 0.14 };
    exhaustPositions = [
      [-0.46, 0.22, -2.0],
      [0.46, 0.22, -2.0],
    ];
    dims = {
      width: 1.94,
      hoodY: 0.81,
      hoodZ: 1.2,
      roofY: 1.21,
      roofZ: -0.36,
      roofLen: 1.44,
      rearZ: -1.62,
      rearY: 0.78,
      rearEdgeZ: -1.82,
      rearDeckY: 0.78,
      noseZ: 1.92,
      frontSplitY: 0.18,
      wheelbaseHalf: 1.24,
      trackHalf: 0.91,
      wheelRadius: 0.34,
      wheelWidth: 0.29,
    };
  } else if (bodyStyle === 'porsche964') {
    // Stuttgart 964 Carrera: iconic air-cooled silhouette
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.42, 4.08), mats.paint);
    chassis.position.set(0, 0.44, 0);
    chassis.castShadow = !isRival;
    chassis.receiveShadow = true;
    bodyPivot.add(chassis);

    const lowerSill = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.13, 4.12), mats.trim);
    lowerSill.position.set(0, 0.21, 0);
    bodyPivot.add(lowerSill);

    // Wide rear Carrera haunches
    const rearHaunch = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.38, 1.32), mats.paint);
    rearHaunch.position.set(0, 0.48, -1.26);
    rearHaunch.castShadow = !isRival;
    bodyPivot.add(rearHaunch);

    // Raised front fender barrels ("frog eye" pods)
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 1.28), mats.paint);
      pod.position.set(s * 0.68, 0.64, 1.28);
      pod.castShadow = !isRival;
      bodyPivot.add(pod);
    }

    // Sloping center hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 1.18), mats.paint);
    hood.position.set(0, 0.63, 1.32);
    hood.rotation.x = 0.16;
    bodyPivot.add(hood);

    addLowPolyInterior(bodyPivot, mats, -0.08, 0.4);

    // Signature curved greenhouse + fastback slope
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.4, 1.38), mats.glass);
    cabinGlass.position.set(0, 0.85, -0.05);
    bodyPivot.add(cabinGlass);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.02), mats.paint);
    roof.position.set(0, 1.06, -0.08);
    roof.castShadow = !isRival;
    bodyPivot.add(roof);

    const fastback = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 1.08), mats.paint);
    fastback.position.set(0, 0.84, -1.08);
    fastback.rotation.x = -0.34;
    fastback.castShadow = !isRival;
    bodyPivot.add(fastback);

    // Iconic engine grill vent on decklid
    const engineVent = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.44), mats.trim);
    engineVent.position.set(0, 0.72, -1.56);
    engineVent.rotation.x = -0.15;
    bodyPivot.add(engineVent);

    // Factory subtle Carrera bridge wing
    const bridgeWing = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 0.34), mats.paint);
    bridgeWing.position.set(0, 0.84, -1.82);
    spoilerFactory.add(bridgeWing);
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.68, y: 0.64, z: 1.94, w: 0.24, h: 0.2 };
    taillightPos = { x: 0.0, y: 0.56, z: -2.05, w: 1.66, h: 0.11, singleBar: true };
    exhaustPositions = [
      [-0.44, 0.21, -2.08],
      [0.44, 0.21, -2.08],
    ];
    dims = {
      width: 1.88,
      hoodY: 0.69,
      hoodZ: 1.28,
      roofY: 1.09,
      roofZ: -0.08,
      roofLen: 0.96,
      rearZ: -1.52,
      rearY: 0.72,
      rearEdgeZ: -1.86,
      rearDeckY: 0.69,
      noseZ: 2.0,
      frontSplitY: 0.16,
      wheelbaseHalf: 1.26,
      trackHalf: 0.89,
      wheelRadius: 0.34,
      wheelWidth: 0.3,
    };
  } else {
    // Bologna V10 Corsa: dramatic low wedge mid-engine supercar
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.36, 4.38), mats.paint);
    chassis.position.set(0, 0.4, 0);
    chassis.castShadow = !isRival;
    chassis.receiveShadow = true;
    bodyPivot.add(chassis);

    const lowerCarbon = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 4.44), mats.carbon);
    lowerCarbon.position.set(0, 0.18, 0);
    bodyPivot.add(lowerCarbon);

    // Sloping wedge front nose
    const wedgeNose = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 1.48), mats.paint);
    wedgeNose.position.set(0, 0.52, 1.42);
    wedgeNose.rotation.x = 0.16;
    wedgeNose.castShadow = !isRival;
    bodyPivot.add(wedgeNose);

    // Dramatic side intake pods behind doors
    for (const s of [-1, 1]) {
      const intakeScoop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.96), mats.carbon);
      intakeScoop.position.set(s * 0.98, 0.5, -0.78);
      bodyPivot.add(intakeScoop);
    }

    addLowPolyInterior(bodyPivot, mats, 0.24, 0.34);

    // Forward-shifted mid-engine fighter-jet canopy
    const canopyGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.44), mats.glass);
    canopyGlass.position.set(0, 0.75, 0.18);
    bodyPivot.add(canopyGlass);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 1.02), mats.paint);
    roof.position.set(0, 0.94, 0.12);
    roof.castShadow = !isRival;
    bodyPivot.add(roof);

    // Rear engine bay glass + glowing V10 gold/crimson intake plenums!
    const engineDeckGlass = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.32), mats.glass);
    engineDeckGlass.position.set(0, 0.66, -1.16);
    bodyPivot.add(engineDeckGlass);

    for (const x of [-0.22, 0.22]) {
      const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.95), mats.accent);
      plenum.position.set(x, 0.58, -1.16);
      bodyPivot.add(plenum);
    }

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.2, 0.18), mats.carbon);
    diffuser.position.set(0, 0.22, -2.2);
    bodyPivot.add(diffuser);

    // Factory active aero wing
    const activeWing = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.055, 0.28), mats.carbon);
    activeWing.position.set(0, 0.78, -2.02);
    spoilerFactory.add(activeWing);
    bodyPivot.add(spoilerFactory);

    headlightPos = { x: 0.72, y: 0.46, z: 2.16, w: 0.38, h: 0.1 };
    taillightPos = { x: 0.68, y: 0.5, z: -2.2, w: 0.44, h: 0.1 };
    exhaustPositions = [
      [-0.24, 0.28, -2.24],
      [0.24, 0.28, -2.24],
    ];
    dims = {
      width: 2.04,
      hoodY: 0.61,
      hoodZ: 1.44,
      roofY: 0.97,
      roofZ: 0.12,
      roofLen: 0.96,
      rearZ: -1.86,
      rearY: 0.62,
      rearEdgeZ: -2.06,
      rearDeckY: 0.61,
      noseZ: 2.14,
      frontSplitY: 0.15,
      wheelbaseHalf: 1.34,
      trackHalf: 0.96,
      wheelRadius: 0.35,
      wheelWidth: 0.32,
    };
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
 * Poly Speed inspired low-poly glossy vehicle builder + dynamic lighting + neon underglow + blue boost cone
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

  // Materials owned by this car instance
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCustom.paintHex),
      metalness: 0.12,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.45,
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
      color: 0x101c2c,
      metalness: 0.1,
      roughness: 0.06,
      transparent: true,
      opacity: 0.62,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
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

  const built = buildBodyGeometry(carSpec.bodyStyle || 'hatchback', mats, isRival);
  const { bodyPivot, spoilerFactory, dims, headlightPos, taillightPos, exhaustPositions } = built;
  visualPivot.add(bodyPivot);

  const liveries = addLiveryMeshes(bodyPivot, dims, mats);
  const aero = addSpoilerAndSplitterOptions(bodyPivot, dims, mats);

  // Headlight emissive lenses + low ground-hugging soft beam pools + SpotLights (player only)
  const beamCones = [];
  const headSpotLights = [];

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(headlightPos.w, headlightPos.h, 0.07),
      mats.headlightMat
    );
    hl.position.set(s * headlightPos.x, headlightPos.y, headlightPos.z);
    bodyPivot.add(hl);

    // Subtle ground-hugging soft headlight pool on asphalt (avoids opaque 3D cones blocking camera)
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

  // Twin/Quad Exhaust tips + Snappy Group B Anti-Lag Orange/Cyan Backfire Flames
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
    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, 0.16, 10),
      exhaustTipMat
    );
    tip.rotation.x = Math.PI * 0.5;
    tip.position.set(ex, ey, ez);
    bodyPivot.add(tip);

    // Compact fiery backfire / anti-lag pulse pointing backward (-Z)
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

  // Anti-lag spill light on asphalt behind car (player only)
  let boostSpillLight = null;
  if (!isRival) {
    boostSpillLight = new THREE.PointLight(0xff7b28, 0, 9.5, 2);
    boostSpillLight.position.set(0, 0.35, dims.rearEdgeZ - 0.5);
    bodyPivot.add(boostSpillLight);
  }

  // Customizable Neon Underglow (soft radial floor halo mesh + 1 PointLight for player)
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
  underglowPlane.position.set(0, 0.035, 0);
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

  // Drift smoke + wet rain spray instanced particles (attached to scene in main.js)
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
    isSpark: false,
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

    // 1) Paint & Finish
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

    // 2) Liveries
    Object.entries(liveries).forEach(([key, grp]) => {
      if (grp) grp.visible = key === custom.livery;
    });

    // 3) Spoilers & Splitter
    spoilerFactory.visible = custom.spoiler === 'factory';
    aero.ducktail.visible = custom.spoiler === 'ducktail';
    aero.gt_wing.visible = custom.spoiler === 'gt_wing';
    aero.splitterRace.visible = custom.splitter === 'race';

    // 4) Ride height
    bodyBaseY = custom.rideHeight;
    bodyPivot.position.y = bodyBaseY;

    // 5) Wheels: scale, rim style, rim color, caliper color, camber!
    const fCamberRad = (custom.frontCamber * Math.PI) / 180;
    const rCamberRad = (custom.rearCamber * Math.PI) / 180;

    for (const wk of wheelKeys) {
      const w = wheels[wk.key];
      w.setRimStyle(custom.rimStyle);
      w.rimMat.color.set(custom.rimColor);
      w.caliperMat.color.set(custom.caliperColor);
      w.mount.scale.setScalar(custom.wheelScale);
      w.mount.position.y = dims.wheelRadius * custom.wheelScale;
      // Right-hand Z tilt inward toward x=0: +xSign * camberRad
      const camberAngle = (wk.front ? fCamberRad : rCamberRad) * wk.xSign;
      w.camberPivot.rotation.z = camberAngle;
    }

    // 6) Underglow neon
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

    // 1) Sync root transform directly from physical carHeading quaternion (no fake double yaw)
    root.position.copy(state.position);
    root.quaternion.copy(state.quaternion);
    visualPivot.rotation.set(0, 0, 0);

    // 2) Expressive Suspension Pitch & Roll from real G-forces + Curb Bounce
    const longG = state.longG ?? ((input?.throttle || 0) * 0.7 - (input?.brake || 0) * 1.1);
    const latG = state.latG ?? 0;
    const pitchTarget = Math.max(-0.068, Math.min(0.055, longG * 0.042));
    const rollTarget = Math.max(-0.09, Math.min(0.09, -latG * 0.045));
    const curbJitter = state.onCurb && Math.abs(speed) > 8 ? (Math.sin(pulseClock * 65) * 0.025) : 0;

    bodyPivot.rotation.x += (-pitchTarget - bodyPivot.rotation.x) * Math.min(1, dt * 11);
    bodyPivot.rotation.z += (rollTarget - bodyPivot.rotation.z) * Math.min(1, dt * 10);
    bodyPivot.position.y = bodyBaseY + Math.max(0, curbJitter);

    // 3) Spin wheels + Turn front wheels directly by real steerAngle (countersteer shows!)
    const spinDelta = (speed * dt) / (dims.wheelRadius * (activeCustom.wheelScale || 1));
    const frontSteerAngle =
      state.steerAngle !== undefined ? state.steerAngle : -steer * 0.42;
    for (const wk of wheelKeys) {
      const w = wheels[wk.key];
      w.spinPivot.rotation.x += spinDelta;
      if (wk.front) {
        w.steerPivot.rotation.y += (frontSteerAngle - w.steerPivot.rotation.y) * Math.min(1, dt * 18);
      }
    }

    // 4) Dynamic Brake Lights & Headlights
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

    // 5) Group B Anti-Lag Backfire Pops & Overboost Exhaust Flames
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

    // 6) Tire Smoke / Dirt / Wet Spray / Wall Impact Sparks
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

  return {
    id: carSpec.id,
    root,
    visualPivot,
    bodyPivot,
    particleMesh,
    wheels,
    dims,
    applyCustomization,
    getRearWheelWorldPositions,
    getFrontWheelWorldPositions,
    setShowcaseRotation,
    clearParticles,
    updateVisuals,
    dispose,
  };
}
