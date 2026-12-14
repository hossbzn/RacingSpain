import * as THREE from 'three';

const PARTICLE_COUNT = 42;

export function createCarModel() {
  const root = new THREE.Group();
  root.name = 'PlayerCar';

  // Pivote visual para inclinación por derrape (slipAngle), cabeceo y balanceo
  const visualPivot = new THREE.Group();
  root.add(visualPivot);

  const bodyPivot = new THREE.Group();
  visualPivot.add(bodyPivot);

  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xdc2f2f,
    flatShading: true,
    roughness: 0.38,
    metalness: 0.22
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    flatShading: true,
    roughness: 0.78,
    metalness: 0.15
  });

  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe4,
    flatShading: true,
    roughness: 0.45
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4b942,
    flatShading: true,
    roughness: 0.4,
    metalness: 0.35
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1f2d3b,
    flatShading: true,
    roughness: 0.18,
    metalness: 0.65
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.85,
    flatShading: true
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xb81d18,
    emissive: 0xff2b1f,
    emissiveIntensity: 0.45,
    flatShading: true
  });

  // Base inferior y faldones
  const underbody = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.26, 3.76), trimMat);
  underbody.position.set(0, 0.35, 0);
  underbody.castShadow = true;
  bodyPivot.add(underbody);

  // Carrocería principal
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.44, 3.62), paintMat);
  mainBody.position.set(0, 0.64, 0.02);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyPivot.add(mainBody);

  // Capó delantero ligeramente inclinado (-Z es delante)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 1.32), paintMat);
  hood.position.set(0, 0.84, -1.06);
  hood.rotation.x = 0.09;
  hood.castShadow = true;
  bodyPivot.add(hood);

  // Franja racing longitudinal
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 1.3), stripeMat);
  hoodStripe.position.set(0, 0.94, -1.06);
  hoodStripe.rotation.x = 0.09;
  bodyPivot.add(hoodStripe);

  const hoodAccent = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 1.3), goldMat);
  hoodAccent.position.set(0, 0.945, -1.06);
  hoodAccent.rotation.x = 0.09;
  bodyPivot.add(hoodAccent);

  // Habitáculo low poly (prisma trapezoide)
  const cabinGeom = new THREE.CylinderGeometry(0.76, 1.0, 0.56, 4);
  cabinGeom.rotateY(Math.PI / 4);
  cabinGeom.scale(1.06, 1.0, 1.48);
  const cabin = new THREE.Mesh(cabinGeom, glassMat);
  cabin.position.set(0, 1.11, 0.2);
  cabin.castShadow = true;
  bodyPivot.add(cabin);

  // Techo pintado encima del habitáculo
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 1.36), paintMat);
  roof.position.set(0, 1.39, 0.2);
  roof.castShadow = true;
  bodyPivot.add(roof);

  const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 1.34), stripeMat);
  roofStripe.position.set(0, 1.44, 0.2);
  bodyPivot.add(roofStripe);

  // Toma de aire en el techo estilo rally
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.36), trimMat);
  scoop.position.set(0, 1.48, -0.05);
  scoop.castShadow = true;
  bodyPivot.add(scoop);

  // Splitter frontal y parrilla
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.1, 0.28), trimMat);
  splitter.position.set(0, 0.26, -1.86);
  splitter.castShadow = true;
  bodyPivot.add(splitter);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.08), trimMat);
  grille.position.set(0, 0.54, -1.82);
  bodyPivot.add(grille);

  // Faros delanteros
  const hlGeom = new THREE.BoxGeometry(0.32, 0.14, 0.08);
  const hlLeft = new THREE.Mesh(hlGeom, headlightMat);
  hlLeft.position.set(-0.62, 0.64, -1.81);
  const hlRight = new THREE.Mesh(hlGeom, headlightMat);
  hlRight.position.set(0.62, 0.64, -1.81);
  bodyPivot.add(hlLeft, hlRight);

  // Luces traseras de freno
  const tlGeom = new THREE.BoxGeometry(0.42, 0.14, 0.08);
  const tlLeft = new THREE.Mesh(tlGeom, brakeLightMat);
  tlLeft.position.set(-0.56, 0.72, 1.84);
  const tlRight = new THREE.Mesh(tlGeom, brakeLightMat);
  tlRight.position.set(0.56, 0.72, 1.84);
  bodyPivot.add(tlLeft, tlRight);

  // Alerón trasero rally
  const strutGeom = new THREE.BoxGeometry(0.08, 0.32, 0.22);
  const strutL = new THREE.Mesh(strutGeom, trimMat);
  strutL.position.set(-0.58, 1.02, 1.62);
  const strutR = new THREE.Mesh(strutGeom, trimMat);
  strutR.position.set(0.58, 1.02, 1.62);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.09, 0.36), paintMat);
  wing.position.set(0, 1.19, 1.68);
  wing.rotation.x = -0.14;
  wing.castShadow = true;
  const wingPlateL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.42), trimMat);
  wingPlateL.position.set(-0.89, 1.17, 1.68);
  const wingPlateR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.42), trimMat);
  wingPlateR.position.set(0.89, 1.17, 1.68);
  bodyPivot.add(strutL, strutR, wing, wingPlateL, wingPlateR);

  // Difusor y escapes dobles
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 0.18), trimMat);
  diffuser.position.set(0, 0.32, 1.86);
  bodyPivot.add(diffuser);

  const pipeGeom = new THREE.CylinderGeometry(0.065, 0.065, 0.18, 6);
  pipeGeom.rotateX(Math.PI / 2);
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x8f9aa6, metalness: 0.7, roughness: 0.3 });
  const pipeL = new THREE.Mesh(pipeGeom, pipeMat);
  pipeL.position.set(-0.42, 0.32, 1.94);
  const pipeR = new THREE.Mesh(pipeGeom, pipeMat);
  pipeR.position.set(0.42, 0.32, 1.94);
  bodyPivot.add(pipeL, pipeR);

  // Llamas de nitro / boost
  const flameGeom = new THREE.ConeGeometry(0.11, 0.72, 6);
  flameGeom.rotateX(Math.PI / 2);
  flameGeom.translate(0, 0, 0.36);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38e4ff,
    transparent: true,
    opacity: 0.9
  });
  const flameL = new THREE.Mesh(flameGeom, flameMat);
  flameL.position.set(-0.42, 0.32, 1.96);
  flameL.visible = false;
  const flameR = new THREE.Mesh(flameGeom, flameMat);
  flameR.position.set(0.42, 0.32, 1.96);
  flameR.visible = false;
  bodyPivot.add(flameL, flameR);

  // Ruedas (las delanteras llevan pivote de dirección)
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    flatShading: true,
    roughness: 0.9
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xdad5c9,
    flatShading: true,
    roughness: 0.35,
    metalness: 0.55
  });

  const makeWheel = (radius, width) => {
    const steerPivot = new THREE.Group();
    const spinGroup = new THREE.Group();

    const tireGeom = new THREE.CylinderGeometry(radius, radius, width, 10);
    tireGeom.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeom, tireMat);
    tire.castShadow = true;

    const rimGeom = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.03, 6);
    rimGeom.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeom, rimMat);

    const spokeGeom = new THREE.BoxGeometry(width + 0.05, radius * 0.9, 0.06);
    const spoke = new THREE.Mesh(spokeGeom, trimMat);

    spinGroup.add(tire, rim, spoke);
    steerPivot.add(spinGroup);
    return { steerPivot, spinGroup };
  };

  const fl = makeWheel(0.34, 0.28);
  fl.steerPivot.position.set(-0.88, 0.34, -1.24);
  const fr = makeWheel(0.34, 0.28);
  fr.steerPivot.position.set(0.88, 0.34, -1.24);
  const rl = makeWheel(0.36, 0.32);
  rl.steerPivot.position.set(-0.9, 0.36, 1.22);
  const rr = makeWheel(0.36, 0.32);
  rr.steerPivot.position.set(0.9, 0.36, 1.22);

  visualPivot.add(fl.steerPivot, fr.steerPivot, rl.steerPivot, rr.steerPivot);

  // Sistema de partículas low poly para humo de derrape (espacio mundial)
  const smokeGeom = new THREE.IcosahedronGeometry(0.28, 0);
  const smokeMat = new THREE.MeshLambertMaterial({
    color: 0xeae5dc,
    flatShading: true,
    transparent: true,
    opacity: 0.65
  });
  const particleMesh = new THREE.InstancedMesh(smokeGeom, smokeMat, PARTICLE_COUNT);
  particleMesh.frustumCulled = false;

  const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
    life: 0,
    maxLife: 0.5,
    pos: new THREE.Vector3(0, -100, 0),
    vel: new THREE.Vector3(),
    scale: 0.1
  }));
  let particleCursor = 0;
  let spawnAccum = 0;
  let hasActiveParticles = false;
  const dummy = new THREE.Object3D();

  // Inicializar matrices fuera de pantalla
  dummy.position.set(0, -100, 0);
  dummy.scale.setScalar(0.001);
  dummy.updateMatrix();
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particleMesh.setMatrixAt(i, dummy.matrix);
  }

  let wheelSpin = 0;
  let flickerTime = 0;

  const spawnTireSmoke = (localX, localZ) => {
    const p = particles[particleCursor];
    particleCursor = (particleCursor + 1) % PARTICLE_COUNT;

    const worldPos = new THREE.Vector3(localX, 0.18, localZ);
    visualPivot.localToWorld(worldPos);

    p.pos.copy(worldPos);
    p.vel.set(
      (Math.random() - 0.5) * 1.4,
      0.85 + Math.random() * 0.9,
      (Math.random() - 0.5) * 1.4
    );
    p.life = 0.001;
    p.maxLife = 0.42 + Math.random() * 0.24;
    p.scale = 0.45 + Math.random() * 0.25;
    hasActiveParticles = true;
  };

  function updateVisuals(state, dt) {
    flickerTime += dt;

    // Derrape visual (cola desplazada en yaw)
    visualPivot.rotation.y = state.slipAngle;

    // Cabeceo y balanceo de carrocería
    const targetPitch = -state.accelRatio * 0.045 + (state.isBraking ? 0.055 : 0);
    const targetRoll = -state.steer * Math.min(1, Math.abs(state.speed) / 28) * 0.065;
    bodyPivot.rotation.x += (targetPitch - bodyPivot.rotation.x) * Math.min(1, dt * 10);
    bodyPivot.rotation.z += (targetRoll - bodyPivot.rotation.z) * Math.min(1, dt * 10);

    // Giro y rotación de ruedas
    const steerAngle = state.steer * 0.42;
    fl.steerPivot.rotation.y = steerAngle;
    fr.steerPivot.rotation.y = steerAngle;

    wheelSpin -= (state.speed / 0.35) * dt;
    fl.spinGroup.rotation.x = wheelSpin;
    fr.spinGroup.rotation.x = wheelSpin;
    rl.spinGroup.rotation.x = wheelSpin;
    rr.spinGroup.rotation.x = wheelSpin;

    // Luces de freno
    brakeLightMat.emissiveIntensity = state.isBraking || state.isDrifting ? 2.6 : 0.45;

    // Llamas de boost
    if (state.isBoosting) {
      flameL.visible = true;
      flameR.visible = true;
      const pulse = 0.85 + Math.sin(flickerTime * 48) * 0.28 + Math.random() * 0.2;
      flameL.scale.set(1, 1, pulse);
      flameR.scale.set(1, 1, pulse * 0.96);
      flameMat.color.setHex(Math.sin(flickerTime * 35) > 0 ? 0x38e4ff : 0xf4b942);
    } else {
      flameL.visible = false;
      flameR.visible = false;
    }

    // Partículas de humo en derrape
    if (state.isDrifting && Math.abs(state.speed) > 10) {
      spawnAccum += dt;
      while (spawnAccum >= 0.032) {
        spawnAccum -= 0.032;
        spawnTireSmoke(-0.85, 1.25);
        spawnTireSmoke(0.85, 1.25);
      }
    } else {
      spawnAccum = 0;
    }

    if (hasActiveParticles) {
      let stillActive = 0;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i];
        if (p.life > 0) {
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.life = 0;
            dummy.position.set(0, -100, 0);
            dummy.scale.setScalar(0.001);
          } else {
            stillActive++;
            const t = p.life / p.maxLife;
            p.pos.addScaledVector(p.vel, dt);
            const s = p.scale * (1 + t * 2.1) * (1 - t * 0.45);
            dummy.position.copy(p.pos);
            dummy.rotation.set(t * 2.2, t * 3.1, 0);
            dummy.scale.setScalar(Math.max(0.01, s));
          }
        } else {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.001);
        }
        dummy.updateMatrix();
        particleMesh.setMatrixAt(i, dummy.matrix);
      }
      particleMesh.instanceMatrix.needsUpdate = true;
      hasActiveParticles = stillActive > 0;
    }
  }

  return {
    root,
    visualPivot,
    bodyPivot,
    particleMesh,
    wheels: { fl, fr, rl, rr },
    updateVisuals
  };
}
