import * as THREE from 'three';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export const CAMERA_MODES = ['rally', 'rally_high', 'chase', 'hood'];

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const TMP_FWD = new THREE.Vector3();
const TMP_RIGHT = new THREE.Vector3();

export class ChaseCamera {
  constructor(track, aspect = 1.6) {
    this.track = track;
    // Near 0.35, Far 26000 so Barcelona, Mediterranean Sea & Montserrat never clip!
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.35, 26000);

    // Default signature art of rally elevated 3/4 view!
    this.mode = 'rally';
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
    this.smoothedTrackDir = new THREE.Vector3(0, 0, 1);
    this.rollTilt = 0;
    this.shakeAmp = 0;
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

  pointAtWorldTarget(carPos, targetWorldVec, dist = 7.2, pitch = 0.09) {
    const dx = targetWorldVec.x - carPos.x;
    const dz = targetWorldVec.z - carPos.z;
    const yawToTarget = Math.atan2(dx, dz);
    this.orbitMode = true;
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

  _computeDesiredPose(car, speedRatio = 0) {
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    let targetFov = 48;

    const velDir = car.velocityDir || car.forward;
    const sampleAhead = this.track?.sampleAtDistance
      ? this.track.sampleAtDistance(Math.min(this.track.finishDistance || 5900, (car.distance || 0) + 36))
      : null;

    if (this.mode === 'rally' || this.mode === 'rally_high') {
      // art of rally signature elevated 3/4 view anchored to road+velocity flow (slides stay crisp, never dizzy!)
      const isHigh = this.mode === 'rally_high';
      const flowDir = TMP_FWD.copy(sampleAhead ? sampleAhead.tangent : car.forward)
        .multiplyScalar(0.68)
        .addScaledVector(velDir, 0.32)
        .normalize();
      this.smoothedTrackDir.lerp(flowDir, 0.14).normalize();

      const t = clamp(speedRatio, 0, 1.15);
      const backDist = isHigh ? THREE.MathUtils.lerp(21.0, 29.0, t) : THREE.MathUtils.lerp(15.5, 22.5, t);
      const height = isHigh ? THREE.MathUtils.lerp(23.5, 32.0, t) : THREE.MathUtils.lerp(14.5, 22.0, t);
      const lookAhead = isHigh ? THREE.MathUtils.lerp(15.0, 36.0, t) : THREE.MathUtils.lerp(10.5, 28.0, t);
      targetFov = isHigh ? 46 + t * 5 : 45 + t * 7 + (car.isBoosting ? 2.5 : 0);

      // Slight right/outside offset gives gorgeous diorama depth to car & hairpin walls
      TMP_RIGHT.crossVectors(this.smoothedTrackDir, WORLD_UP).normalize();
      desiredPos
        .copy(car.position)
        .addScaledVector(this.smoothedTrackDir, -backDist)
        .addScaledVector(TMP_RIGHT, isHigh ? 2.6 : 1.8)
        .addScaledVector(WORLD_UP, height);
      desiredLook
        .copy(car.position)
        .addScaledVector(this.smoothedTrackDir, lookAhead)
        .addScaledVector(WORLD_UP, 0.7);
    } else if (this.mode === 'hood') {
      desiredPos
        .copy(car.position)
        .addScaledVector(car.forward, 0.78)
        .addScaledVector(WORLD_UP, 1.24);
      desiredLook
        .copy(car.position)
        .addScaledVector(car.forward, 28)
        .addScaledVector(WORLD_UP, 0.9);
      targetFov = 68 + clamp(speedRatio * 8 + (car.isBoosting ? 5 : 0), 0, 12);
    } else {
      // 'chase': Velocity-blended drift follow + apex look-ahead
      const slipBlend = clamp(Math.abs(car.slipAngle || 0) * 1.35, 0, 0.65);
      const baseDir = TMP_FWD.copy(car.forward).lerp(velDir, slipBlend).normalize();
      if (sampleAhead) {
        baseDir.lerp(sampleAhead.tangent, 0.18).normalize();
      }
      this.smoothedForward.lerp(baseDir, 0.16).normalize();

      const boostPull = car.isBoosting ? 0.9 : 0;
      const brakePush = (car.longG || 0) < -0.55 ? -0.55 : 0;
      const distBack = 6.3 + boostPull + brakePush;
      desiredPos
        .copy(car.position)
        .addScaledVector(this.smoothedForward, -distBack)
        .addScaledVector(WORLD_UP, 2.38);
      desiredLook
        .copy(car.position)
        .addScaledVector(this.smoothedForward, 12.0)
        .addScaledVector(WORLD_UP, 0.95);
      targetFov = 58 + clamp(speedRatio * 12 + (car.isBoosting ? 6.5 : 0), 0, 18);
    }

    return { desiredPos, desiredLook, targetFov };
  }

  snapTo(car) {
    if (!car) return;
    this.smoothedForward.copy(car.forward).normalize();
    this.smoothedTrackDir.copy(car.forward).normalize();
    const { desiredPos, desiredLook, targetFov } = this._computeDesiredPose(car, 0);
    this.currentPos.copy(desiredPos);
    this.currentLookAt.copy(desiredLook);
    this.camera.fov = targetFov;
    this.camera.updateProjectionMatrix();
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

    const { desiredPos, desiredLook, targetFov } = this._computeDesiredPose(car, speedRatio);

    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, safeDt * 5.5);
      this.camera.updateProjectionMatrix();
    }

    // Decaying barrier/gear impact shake + curb rumble
    if (car.wallImpactStrength > 0.1) {
      this.shakeAmp = Math.max(this.shakeAmp, car.wallImpactStrength * 0.42);
    } else if (car.justShifted === 'up') {
      this.shakeAmp = Math.max(this.shakeAmp, 0.045);
    }
    this.shakeAmp = Math.max(0, this.shakeAmp - safeDt * 1.4);

    if (car.onCurb && Math.abs(car.speed || 0) > 10) {
      desiredPos.y += (Math.random() - 0.5) * 0.055;
    }
    if (car.isBoosting || car.isDriftBoosting) {
      desiredPos.x += (Math.random() - 0.5) * 0.035;
      desiredPos.y += (Math.random() - 0.5) * 0.03;
    }
    if (this.shakeAmp > 0.005) {
      desiredPos.x += (Math.random() - 0.5) * this.shakeAmp;
      desiredPos.y += (Math.random() - 0.5) * this.shakeAmp * 0.8;
    }

    if (!this.initialized) {
      this.currentPos.copy(desiredPos);
      this.currentLookAt.copy(desiredLook);
      this.initialized = true;
    } else {
      const posRate =
        this.mode === 'hood' ? 28 : this.mode === 'rally' || this.mode === 'rally_high' ? 8.5 : 11.5;
      const lookRate = this.mode === 'rally' || this.mode === 'rally_high' ? 10.5 : 16;
      this.currentPos.lerp(desiredPos, Math.min(1, safeDt * posRate));
      this.currentLookAt.lerp(desiredLook, Math.min(1, safeDt * lookRate));
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);

    // Subtle cornering Dutch tilt on low chase cam
    const targetTilt = this.mode === 'chase' ? clamp((car.latG || 0) * -0.012, -0.032, 0.032) : 0;
    this.rollTilt += (targetTilt - this.rollTilt) * Math.min(1, safeDt * 8);
    if (Math.abs(this.rollTilt) > 0.0005) {
      this.camera.rotateZ(this.rollTilt);
    }
  }
}
