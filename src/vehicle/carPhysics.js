import * as THREE from 'three';
import { DEFAULT_CAR_ID, getCarSpecById } from './carCatalog.js';

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class CarPhysics {
  constructor(track, carSpec = getCarSpecById(DEFAULT_CAR_ID)) {
    this.track = track;
    this.spec = carSpec || getCarSpecById(DEFAULT_CAR_ID);

    this.position = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.forward = new THREE.Vector3(0, 0, -1);
    this.velocityForward = new THREE.Vector3(0, 0, -1);

    // Desacoplamiento OutRun / Ridge Racer: dirección de avance vs orientación del morro
    this.velocityAngle = 0;
    this.carHeading = 0;
    this.driftAngle = 0;
    this.driftDir = 0;
    this.driftTimer = 0;
    this.driftChargeLevel = 0;
    this.driftFloorSpeed = 0;

    // Mini-boost automático al soltar un drift cargado
    this.driftBoostTimer = 0;
    this.driftBoostDuration = 0;
    this.driftBoostLevel = 0;
    this.isDriftBoosting = false;
    this.justTriggeredDriftBoost = 0;
    this.justReachedDriftLevel = 0;

    this.speed = 0;
    this.steer = 0;
    this.boost = 65; // 0..100
    this.topSpeedKmh = 0;

    this.isDrifting = false;
    this.isBoosting = false;
    this.isBraking = false;
    this.isOffRoad = false;
    this.accelRatio = 0;

    this.projection = null;
    this.hintIndex = 0;

    // Vectores temporales sin asignaciones por frame
    this._up = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._velFwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._back = new THREE.Vector3();
    this._basis = new THREE.Matrix4();

    this.reset();
  }

  // Compatibilidad con código previo que consultaba yaw / slipAngle
  get yaw() {
    return this.carHeading;
  }

  get slipAngle() {
    return this.driftAngle;
  }

  setCarSpec(carSpec) {
    this.spec = carSpec || getCarSpecById(DEFAULT_CAR_ID);
    this.reset();
  }

  reset(startDistance = 5) {
    const startSample = this.track.sampleAtDistance(startDistance);
    const startAngle = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);

    this.position.copy(startSample.point);
    this.position.y += 0.02;
    this.velocityAngle = startAngle;
    this.carHeading = startAngle;
    this.driftAngle = 0;
    this.driftDir = 0;
    this.driftTimer = 0;
    this.driftChargeLevel = 0;
    this.driftFloorSpeed = 0;

    this.driftBoostTimer = 0;
    this.driftBoostDuration = 0;
    this.driftBoostLevel = 0;
    this.isDriftBoosting = false;
    this.justTriggeredDriftBoost = 0;
    this.justReachedDriftLevel = 0;

    this.speed = 0;
    this.steer = 0;
    this.boost = 65;
    this.topSpeedKmh = 0;
    this.isDrifting = false;
    this.isBoosting = false;
    this.isBraking = false;
    this.isOffRoad = false;
    this.accelRatio = 0;
    this.hintIndex = startSample.index;
    this.projection = this.track.projectPoint(this.position, this.hintIndex);
    this._syncTransform();
  }

  update(input, dt, allowDrive = true) {
    const spec = this.spec;
    const throttle = allowDrive ? input.throttle : 0;
    const brakeInput = allowDrive ? input.brake : 0;
    const steerInput = allowDrive ? input.steer : 0;
    const driftKey = allowDrive ? input.drift : false;
    const touchDriftBrake = allowDrive ? input.touchDriftBrake : false;
    const boostKey = allowDrive ? input.boost : false;

    const gripFactor = spec.gripFactor ?? 1.0;
    const driftFactor = spec.driftFactor ?? 1.0;
    const boostRate = spec.boostRate ?? 1.0;
    const driftSpeedRetention = spec.driftSpeedRetention ?? 0.92;
    const driftAngleMin = spec.driftAngleMin ?? 0.35;
    const driftAngleMax = spec.driftAngleMax ?? 0.65;
    const driftTurnMult = spec.driftTurnMult ?? 1.4;
    const driftRecoveryRate = spec.driftRecoveryRate ?? 10.0;

    this.justTriggeredDriftBoost = 0;
    this.justReachedDriftLevel = 0;

    // Suavizado rápido de dirección (+1 izquierda, -1 derecha)
    const steerSnap = 9.0 + gripFactor * 1.4;
    const steerRate = Math.abs(steerInput) > 0.01 ? steerSnap : steerSnap + 2.5;
    this.steer += (steerInput - this.steer) * Math.min(1, dt * steerRate);

    const driftEntrySpeed = Math.max(10.5, 14.5 - driftFactor * 2.0);
    const wantsTouchDrift =
      touchDriftBrake &&
      ((this.isDrifting && this.speed > 9.5) ||
        (this.speed >= driftEntrySpeed && Math.abs(steerInput) > 0.12));
    const wantsTouchBrake = touchDriftBrake && !wantsTouchDrift && !this.isDrifting;

    const effectiveBrake = Math.max(brakeInput, wantsTouchBrake ? 1 : 0);
    const holdingDriftInput = driftKey || wantsTouchDrift;
    const wasDrifting = this.isDrifting;

    // 1. Ciclo de vida del Drift arcade (permite contravolante sin cancelar el derrape)
    if (!wasDrifting) {
      if (holdingDriftInput && this.speed >= driftEntrySpeed && Math.abs(steerInput) > 0.12) {
        this.isDrifting = true;
        this.driftDir = Math.sign(steerInput);
        this.driftTimer = 0;
        this.driftChargeLevel = 0;
        this.driftFloorSpeed = Math.max(11.5, this.speed * driftSpeedRetention);
      }
    } else {
      if (!holdingDriftInput || this.speed < 9.5) {
        this.isDrifting = false;
      }
    }

    // 2. Mini-boost de salida al soltar el drift (nivel 1 a 0.8s, nivel 2 a 1.6s)
    if (wasDrifting && !this.isDrifting) {
      if (this.driftChargeLevel >= 1) {
        const level = this.driftChargeLevel;
        this.driftBoostLevel = level;
        this.driftBoostDuration = level >= 2 ? 1.15 : 0.65;
        this.driftBoostTimer = this.driftBoostDuration;
        this.justTriggeredDriftBoost = level;

        const kick = level >= 2 ? 5.2 : 3.0;
        const capWithCatapult = spec.topSpeed * 1.29 + (level >= 2 ? 4.0 : 2.0);
        this.speed = Math.min(capWithCatapult, this.speed + kick);
        this.boost = Math.min(100, this.boost + (level >= 2 ? 12 : 6));
      }
      this.driftDir = 0;
      this.driftTimer = 0;
      this.driftChargeLevel = 0;
    }

    if (this.driftBoostTimer > 0) {
      this.driftBoostTimer = Math.max(0, this.driftBoostTimer - dt);
      if (this.driftBoostTimer === 0) {
        this.driftBoostLevel = 0;
      }
    }
    this.isDriftBoosting = this.driftBoostTimer > 0;

    // 3. Carga de nivel durante el derrape y gestión de Nitro manual
    this.isBoosting = boostKey && this.boost > 2.5 && this.speed > 5;
    if (this.isBoosting) {
      this.boost = Math.max(0, this.boost - 29 * dt);
    }

    if (this.isDrifting) {
      const prevLevel = this.driftChargeLevel;
      this.driftTimer += dt * boostRate;
      if (this.driftTimer >= 1.6) {
        this.driftChargeLevel = 2;
      } else if (this.driftTimer >= 0.8) {
        this.driftChargeLevel = 1;
      }
      if (this.driftChargeLevel > prevLevel) {
        this.justReachedDriftLevel = this.driftChargeLevel;
      }

      if (!this.isBoosting) {
        const chargeIntensity = 0.72 + Math.min(0.45, Math.abs(this.steer) * 0.45);
        this.boost = Math.min(100, this.boost + 26 * boostRate * chargeIntensity * dt);
      }
    } else if (!this.isBoosting && this.speed > 14 && !this.isOffRoad) {
      this.boost = Math.min(100, this.boost + 3.5 * boostRate * dt);
    }

    // 4. Aceleración, freno y conservación de velocidad en drift (>= 92%)
    const catapultSpeedBonus = this.isDriftBoosting
      ? this.driftBoostLevel >= 2
        ? 11.5
        : 7.0
      : 0;
    const baseMaxForward = this.isBoosting ? spec.topSpeed * 1.29 : spec.topSpeed;
    const maxForwardSpeed = Math.max(baseMaxForward, spec.topSpeed + catapultSpeedBonus);
    const maxReverseSpeed = -12;

    const catapultAccelBonus = this.isDriftBoosting
      ? this.driftBoostLevel >= 2
        ? 22
        : 14
      : 0;
    const accelForce = (this.isBoosting ? spec.acceleration * 1.48 : spec.acceleration) + catapultAccelBonus;
    const brakeForce = 33 + gripFactor * 2.5;

    let longitudinalAccel = 0;
    this.isBraking = false;

    if (this.isBoosting || this.isDriftBoosting) {
      longitudinalAccel += accelForce;
    } else if (throttle > 0) {
      const speedRatio = Math.max(0, this.speed / maxForwardSpeed);
      longitudinalAccel += throttle * accelForce * (1 - speedRatio * 0.38);
    }

    if (effectiveBrake > 0) {
      if (this.speed > 1.5) {
        longitudinalAccel -= effectiveBrake * brakeForce;
        this.isBraking = true;
      } else {
        longitudinalAccel -= effectiveBrake * 15;
        this.isBraking = true;
      }
    }

    // En drift hay leve arrastre lateral compensado por la retención mínima (>= 92%) según tracción
    const offRoadDrag = gripFactor >= 1.2 ? 0.95 : 1.45;
    const cornerScrub = this.isDrifting
      ? Math.abs(this.driftAngle) * Math.max(0.18, 0.52 - (gripFactor - 0.9) * 0.45)
      : 0;
    const rollingDrag = this.isOffRoad ? offRoadDrag : 0.34 + cornerScrub;
    const aeroDrag = 0.0085 * Math.abs(this.speed);
    longitudinalAccel -= this.speed * (rollingDrag + aeroDrag);

    this.speed += longitudinalAccel * dt;
    this.speed = THREE.MathUtils.clamp(this.speed, maxReverseSpeed, maxForwardSpeed);

    // Garantizar retención mínima >= 92% durante el drift mientras aceleramos sin frenar
    if (
      this.isDrifting &&
      effectiveBrake === 0 &&
      (throttle > 0 || this.isBoosting || this.isDriftBoosting)
    ) {
      const minCornerSpeed = Math.min(this.driftFloorSpeed, maxForwardSpeed);
      if (this.speed < minCornerSpeed) {
        this.speed = this.isOffRoad ? Math.max(this.speed, minCornerSpeed * 0.94) : minCornerSpeed;
      }
    }

    if (Math.abs(this.speed) < 0.15 && throttle === 0 && effectiveBrake === 0) {
      this.speed = 0;
    }

    this.accelRatio = THREE.MathUtils.clamp(longitudinalAccel / spec.acceleration, -1, 1);

    // 5. Giro de velocityAngle (trayectoria) y driftAngle (morro hacia el interior)
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 10, 0, 1);
    const reverseSign = this.speed >= -0.1 ? 1 : -1;
    const highSpeedStability = 0.32 - Math.min(0.16, (gripFactor - 0.9) * 0.35);
    const highSpeedDamp =
      1 - THREE.MathUtils.clamp((Math.abs(this.speed) - 26) / 65, 0, highSpeedStability);

    if (this.isDrifting) {
      // insideSteer ∈ [-1, +1]: +1 cierra la trazada hacia el interior, -1 la abre con contravolante
      const insideSteer = this.steer * this.driftDir;
      const radiusMod = 0.58 + insideSteer * 0.42;
      const driftTurnRate = spec.turnRate * driftTurnMult * radiusMod;

      this.velocityAngle = normalizeAngle(
        this.velocityAngle + this.driftDir * driftTurnRate * speedFactor * highSpeedDamp * dt
      );

      const targetMag = THREE.MathUtils.lerp(
        driftAngleMin,
        driftAngleMax,
        (insideSteer + 1) * 0.5
      );
      const targetDriftAngle = this.driftDir * targetMag;
      this.driftAngle += (targetDriftAngle - this.driftAngle) * Math.min(1, dt * 8.5);
    } else {
      this.velocityAngle = normalizeAngle(
        this.velocityAngle + this.steer * spec.turnRate * speedFactor * highSpeedDamp * reverseSign * dt
      );
      this.driftAngle += (0 - this.driftAngle) * Math.min(1, dt * driftRecoveryRate);
      if (Math.abs(this.driftAngle) < 0.004) this.driftAngle = 0;
    }

    this.carHeading = normalizeAngle(this.velocityAngle + this.driftAngle);

    // 6. Avance en plano XZ siguiendo velocityAngle (desacoplado de carHeading)
    const vx = -Math.sin(this.velocityAngle) * this.speed;
    const vz = -Math.cos(this.velocityAngle) * this.speed;
    this.position.x += vx * dt;
    this.position.z += vz * dt;

    let proj = this.track.projectPoint(this.position, this.hintIndex);
    this.hintIndex = proj.index;

    if (proj.distance < 1.5 && this.speed < 0) {
      this.speed = 0;
      const clampSample = this.track.sampleAtDistance(1.5);
      this.position.x = clampSample.point.x + clampSample.right.x * proj.lateralOffset;
      this.position.z = clampSample.point.z + clampSample.right.z * proj.lateralOffset;
      proj = this.track.projectPoint(this.position, this.hintIndex);
    }

    const halfRoad = this.track.roadWidth * 0.5;
    this.isOffRoad = Math.abs(proj.lateralOffset) > halfRoad - 0.2;

    const maxLateral = halfRoad + this.track.shoulderWidth - 0.85;
    if (Math.abs(proj.lateralOffset) > maxLateral) {
      const side = Math.sign(proj.lateralOffset);
      this.position.x = proj.point.x + proj.right.x * side * maxLateral;
      this.position.z = proj.point.z + proj.right.z * side * maxLateral;

      const trackAngle = Math.atan2(-proj.tangent.x, -proj.tangent.z);
      const angleDiff = normalizeAngle(trackAngle - this.velocityAngle);
      this.velocityAngle = normalizeAngle(this.velocityAngle + angleDiff * Math.min(1, dt * 8.5));
      this.driftAngle *= Math.max(0.75, 1 - 3.0 * dt);
      this.carHeading = normalizeAngle(this.velocityAngle + this.driftAngle);
      this.speed *= Math.max(0.9, 1 - 1.1 * dt);

      proj = this.track.projectPoint(this.position, this.hintIndex);
    }

    this.position.y = proj.point.y + 0.02;
    this.projection = proj;

    const kmh = Math.round(Math.abs(this.speed) * 3.6);
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;

    this._syncTransform();
  }

  _syncTransform() {
    const up = this.projection ? this.projection.up : this._up.set(0, 1, 0);

    // Orientación visual del chasis (carHeading)
    this._fwd.set(-Math.sin(this.carHeading), 0, -Math.cos(this.carHeading));
    this._fwd.addScaledVector(up, -this._fwd.dot(up)).normalize();
    this._right.crossVectors(this._fwd, up).normalize();
    this._back.copy(this._fwd).negate();

    this._basis.makeBasis(this._right, up, this._back);
    this.quaternion.setFromRotationMatrix(this._basis);
    this.forward.copy(this._fwd);

    // Dirección real de trayectoria para la cámara (velocityAngle)
    this._velFwd.set(-Math.sin(this.velocityAngle), 0, -Math.cos(this.velocityAngle));
    this._velFwd.addScaledVector(up, -this._velFwd.dot(up)).normalize();
    this.velocityForward.copy(this._velFwd);
  }

  getState() {
    const kmh = Math.round(Math.abs(this.speed) * 3.6);
    return {
      carId: this.spec.id,
      carName: this.spec.name,
      drivetrain: this.spec.drivetrain,
      speed: this.speed,
      speedKmh: kmh,
      topSpeedKmh: this.topSpeedKmh,
      steer: this.steer,
      velocityAngle: this.velocityAngle,
      carHeading: this.carHeading,
      driftAngle: this.driftAngle,
      driftDir: this.driftDir,
      driftTimer: this.driftTimer,
      driftChargeLevel: this.driftChargeLevel,
      isDriftBoosting: this.isDriftBoosting,
      driftBoostLevel: this.driftBoostLevel,
      driftBoostProgress:
        this.driftBoostDuration > 0 ? this.driftBoostTimer / this.driftBoostDuration : 0,
      justTriggeredDriftBoost: this.justTriggeredDriftBoost,
      justReachedDriftLevel: this.justReachedDriftLevel,
      slipAngle: this.driftAngle,
      boost: this.boost,
      accelRatio: this.accelRatio,
      isDrifting: this.isDrifting,
      isBoosting: this.isBoosting,
      isBraking: this.isBraking,
      isOffRoad: this.isOffRoad,
      distance: this.projection ? this.projection.distance : 0,
      progress: this.projection ? this.projection.progress : 0,
      lateralOffset: this.projection ? this.projection.lateralOffset : 0
    };
  }
}
