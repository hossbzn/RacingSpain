import * as THREE from 'three';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export const CAMERA_MODES = ['chase', 'far', 'hood'];

const WORLD_UP = new THREE.Vector3(0, 1, 0);

export class ChaseCamera {
  constructor(track, aspect = 1.6) {
    this.track = track;
    // Near 0.35, Far 26000 so Barcelona, Mediterranean Sea & Montserrat never clip!
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.35, 26000);

    this.mode = 'chase';
    this.orbitMode = false;
    this.orbitYaw = 0.65;
    this.orbitPitch = 0.22;
    this.orbitDist = 7.2;

    // Interactive Studio Garage orbit angles
    this.garageYaw = 0.58;
    this.garagePitch = 0.24;
    this.garageDist = 6.2;
    this.garageAutoRotate = true;
    this.garageUserInteractTimer = 0;

    this.currentPos = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.smoothedForward = new THREE.Vector3(0, 0, 1);
    this.initialized = false;
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  setMode(mode) {
    if (CAMERA_MODES.includes(mode)) {
      this.mode = mode;
    }
  }

  cycleMode() {
    if (this.orbitMode) {
      this.orbitMode = false;
    }
    const idx = CAMERA_MODES.indexOf(this.mode);
    this.mode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    return this.mode;
  }

  toggleOrbitMode(car) {
    this.orbitMode = !this.orbitMode;
    if (this.orbitMode && car) {
      const fwdAngle = Math.atan2(car.forward.x, car.forward.z);
      this.orbitYaw = fwdAngle + Math.PI * 0.85;
      this.orbitPitch = 0.18;
      this.orbitDist = 7.2;
    }
    return this.orbitMode;
  }

  pointAtWorldTarget(carPos, targetWorldVec, dist = 7.8, pitch = 0.14) {
    // Orient Photo/Mirador camera from slightly behind/beside car looking toward Barcelona/Sagrada Família!
    const dx = targetWorldVec.x - carPos.x;
    const dz = targetWorldVec.z - carPos.z;
    const yawToTarget = Math.atan2(dx, dz);
    this.orbitMode = true;
    // Camera is offset opposite to yawToTarget so camera looks toward targetWorldVec over car roof/mirador!
    this.orbitYaw = yawToTarget + Math.PI;
    this.orbitPitch = pitch;
    this.orbitDist = dist;
  }

  addDrag(dx, dy, isGarage) {
    if (isGarage) {
      this.garageYaw -= dx * 0.008;
      this.garagePitch = clamp(this.garagePitch + dy * 0.006, 0.06, 0.85);
      this.garageUserInteractTimer = 4.0;
    } else if (this.orbitMode) {
      this.orbitYaw -= dx * 0.008;
      this.orbitPitch = clamp(this.orbitPitch + dy * 0.006, -0.15, 0.95);
    }
  }

  addZoom(delta, isGarage) {
    if (isGarage) {
      this.garageDist = clamp(this.garageDist + delta * 0.004, 4.2, 10.5);
    } else if (this.orbitMode) {
      this.orbitDist = clamp(this.orbitDist + delta * 0.005, 4.0, 22.0);
    }
  }

  snapTo(car) {
    if (!car) return;
    this.smoothedForward.copy(car.forward).normalize();
    const back = this.smoothedForward.clone().multiplyScalar(-6.8);
    this.currentPos.copy(car.position).add(back).addScaledVector(WORLD_UP, 2.55);
    this.currentLookAt.copy(car.position).addScaledVector(this.smoothedForward, 10.5).addScaledVector(WORLD_UP, 0.9);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    this.initialized = true;
  }

  updateShowcase(carPos, dt, elapsedSec = 0) {
    if (!carPos) return;
    if (this.garageUserInteractTimer > 0) {
      this.garageUserInteractTimer = Math.max(0, this.garageUserInteractTimer - dt);
    } else if (this.garageAutoRotate) {
      this.garageYaw += dt * 0.24;
    }

    const horizontalR = Math.cos(this.garagePitch) * this.garageDist;
    const heightY = Math.sin(this.garagePitch) * this.garageDist + 0.85;
    const targetCamPos = new THREE.Vector3(
      carPos.x + Math.sin(this.garageYaw) * horizontalR,
      carPos.y + heightY + Math.sin(elapsedSec * 0.7) * 0.05,
      carPos.z + Math.cos(this.garageYaw) * horizontalR
    );

    const lookTarget = new THREE.Vector3(carPos.x, carPos.y + 0.78, carPos.z);

    if (!this.initialized) {
      this.currentPos.copy(targetCamPos);
      this.currentLookAt.copy(lookTarget);
      this.initialized = true;
    } else {
      this.currentPos.lerp(targetCamPos, Math.min(1, dt * 8));
      this.currentLookAt.lerp(lookTarget, Math.min(1, dt * 10));
    }

    if (Math.abs(this.camera.fov - 50) > 0.2) {
      this.camera.fov += (50 - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }

  update(car, dt, speedRatio = 0) {
    if (!car) return;
    const safeDt = Math.min(dt, 0.05);

    if (this.orbitMode) {
      const horizR = Math.cos(this.orbitPitch) * this.orbitDist;
      const offsetY = Math.sin(this.orbitPitch) * this.orbitDist + 1.45;
      const targetPos = new THREE.Vector3(
        car.position.x + Math.sin(this.orbitYaw) * horizR,
        car.position.y + offsetY,
        car.position.z + Math.cos(this.orbitYaw) * horizR
      );
      // Look past car slightly toward camera direction
      const lookDirX = -Math.sin(this.orbitYaw);
      const lookDirZ = -Math.cos(this.orbitYaw);
      const lookTarget = new THREE.Vector3(
        car.position.x + lookDirX * 14,
        car.position.y + 1.25 - Math.sin(this.orbitPitch) * 2.2,
        car.position.z + lookDirZ * 14
      );
      this.currentPos.lerp(targetPos, Math.min(1, safeDt * 12));
      this.currentLookAt.lerp(lookTarget, Math.min(1, safeDt * 12));
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLookAt);
      if (Math.abs(this.camera.fov - 60) > 0.2) {
        this.camera.fov += (60 - this.camera.fov) * Math.min(1, safeDt * 8);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    this.smoothedForward.lerp(car.forward, Math.min(1, safeDt * 7.5)).normalize();

    const boostExtra = car.isBoosting ? 1.0 : 0;
    const baseFov = this.mode === 'hood' ? 68 : this.mode === 'far' ? 63 : 60;
    const targetFov = baseFov + clamp(speedRatio * 10 + (car.isBoosting ? 7.5 : 0), 0, 17);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, safeDt * 6.5);
      this.camera.updateProjectionMatrix();
    }

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (this.mode === 'hood') {
      desiredPos
        .copy(car.position)
        .addScaledVector(car.forward, 0.75)
        .addScaledVector(WORLD_UP, 1.24);
      desiredLook
        .copy(car.position)
        .addScaledVector(car.forward, 26)
        .addScaledVector(WORLD_UP, 0.9);
    } else if (this.mode === 'far') {
      const distBack = 9.0 + boostExtra;
      desiredPos
        .copy(car.position)
        .addScaledVector(this.smoothedForward, -distBack)
        .addScaledVector(WORLD_UP, 3.45);
      desiredLook
        .copy(car.position)
        .addScaledVector(this.smoothedForward, 13.5)
        .addScaledVector(WORLD_UP, 1.05);
    } else {
      // Poly Speed energetic tight chase camera
      const distBack = 6.2 + boostExtra * 0.7;
      desiredPos
        .copy(car.position)
        .addScaledVector(this.smoothedForward, -distBack)
        .addScaledVector(WORLD_UP, 2.38);
      desiredLook
        .copy(car.position)
        .addScaledVector(this.smoothedForward, 11.0)
        .addScaledVector(WORLD_UP, 0.92);
    }

    // Subtle speed shake when boosting hard
    if (car.isBoosting) {
      desiredPos.x += (Math.random() - 0.5) * 0.045;
      desiredPos.y += (Math.random() - 0.5) * 0.035;
    }

    if (!this.initialized) {
      this.currentPos.copy(desiredPos);
      this.currentLookAt.copy(desiredLook);
      this.initialized = true;
    } else {
      const posRate = this.mode === 'hood' ? 28 : 11.5;
      this.currentPos.lerp(desiredPos, Math.min(1, safeDt * posRate));
      this.currentLookAt.lerp(desiredLook, Math.min(1, safeDt * 16));
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }
}
