import * as THREE from 'three';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function wrapAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function headingFromDir(dir) {
  // Matches Object3D rotation around +Y with local forward = +Z:
  // forward = (sin(h), 0, cos(h))
  return Math.atan2(dir.x, dir.z);
}

const V_LEFT = new THREE.Vector3();
const V_UP = new THREE.Vector3();
const V_FWD = new THREE.Vector3();
const M_BASIS = new THREE.Matrix4();

export class CarPhysics {
  constructor(track, carSpec) {
    this.track = track;
    this.spec = carSpec;

    this.position = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.forward = new THREE.Vector3(0, 0, 1);

    this.espEnabled = true;

    this.speed = 0; // m/s signed forward/reverse
    this.velocityAngle = 0;
    this.carHeading = 0;
    this.driftAngle = 0;

    this.gear = 1;
    this.rpm = carSpec.idleRpm || 900;
    this.justShifted = null;
    this.shiftCooldown = 0;
    this.throttlePrev = 0;
    this.justLiftedTurbo = false;

    this.boost = 70;
    this.topSpeedKmh = 0;

    this.isDrifting = false;
    this.isBoosting = false;
    this.isDriftBoosting = false;
    this.driftDuration = 0;
    this.driftChargeLevel = 0; // 0..3
    this.driftMiniBoostTimer = 0;

    // Poly Speed Drift Scoring
    this.activeDriftPoints = 0;
    this.driftMultiplier = 1.0;
    this.totalDriftScore = 0;
    this.justBankedDrift = 0;
    this.justLostDrift = false;
    this.driftGraceTimer = 0;

    this.isOffRoad = false;
    this.wallScrape = false;
    this.prevScrape = false;

    this.distance = 0;
    this.progress = 0;
    this.lateralOffset = 0;
    this.roadIndex = 0;
    this.roadSample = null;
    this.curvature = 0;

    this.reset(5, 0);
  }

  setCarSpec(newSpec) {
    this.spec = newSpec;
    const maxCap = newSpec.boostCapacity || 100;
    this.boost = clamp(this.boost, 0, maxCap);
  }

  applyCustomization(tunedSpec) {
    this.setCarSpec(tunedSpec);
  }

  setEspEnabled(enabled) {
    this.espEnabled = Boolean(enabled);
  }

  toggleEsp() {
    this.espEnabled = !this.espEnabled;
    return this.espEnabled;
  }

  reset(startDistance = 5, laneOffset = 0) {
    const sample = this.track.sampleAtDistance(startDistance);
    this.roadSample = sample;
    this.roadIndex = sample.index;
    this.distance = sample.distance;
    this.progress = clamp(sample.distance / Math.max(1, this.track.finishDistance), 0, 1);
    this.lateralOffset = laneOffset;
    this.curvature = sample.curvature || 0;

    this.position.copy(sample.point).addScaledVector(sample.right, laneOffset);
    const h = headingFromDir(sample.tangent);
    this.velocityAngle = h;
    this.carHeading = h;
    this.driftAngle = 0;
    this.speed = 0;
    this.topSpeedKmh = 0;

    this.gear = 1;
    this.rpm = this.spec.idleRpm || 900;
    this.justShifted = null;
    this.shiftCooldown = 0;
    this.throttlePrev = 0;
    this.justLiftedTurbo = false;

    this.boost = Math.min(this.spec.boostCapacity || 100, 75);
    this.isDrifting = false;
    this.isBoosting = false;
    this.isDriftBoosting = false;
    this.driftDuration = 0;
    this.driftChargeLevel = 0;
    this.driftMiniBoostTimer = 0;

    this.activeDriftPoints = 0;
    this.driftMultiplier = 1.0;
    this.totalDriftScore = 0;
    this.justBankedDrift = 0;
    this.justLostDrift = false;
    this.driftGraceTimer = 0;

    this.isOffRoad = false;
    this.wallScrape = false;
    this.prevScrape = false;

    this._updateTransformFromHeading(sample.up);
  }

  _updateTransformFromHeading(roadUp) {
    const sinH = Math.sin(this.carHeading);
    const cosH = Math.cos(this.carHeading);
    // Project horizontal heading onto road tangent plane so car pitches cleanly up/down BP-1417 grade!
    V_FWD.set(sinH, 0, cosH);
    const dotUp = V_FWD.dot(roadUp);
    V_FWD.addScaledVector(roadUp, -dotUp).normalize();

    V_UP.copy(roadUp).normalize();
    V_LEFT.crossVectors(V_UP, V_FWD).normalize();
    // Re-orthogonalize forward just in case
    V_FWD.crossVectors(V_LEFT, V_UP).normalize();

    this.forward.copy(V_FWD);
    M_BASIS.makeBasis(V_LEFT, V_UP, V_FWD);
    this.quaternion.setFromRotationMatrix(M_BASIS);
  }

  _bankActiveDrift() {
    if (this.activeDriftPoints >= 45) {
      const banked = Math.round(this.activeDriftPoints * this.driftMultiplier);
      this.totalDriftScore += banked;
      this.justBankedDrift = banked;
    }
    this.activeDriftPoints = 0;
    this.driftMultiplier = 1.0;
    this.driftGraceTimer = 0;
  }

  _loseActiveDrift() {
    if (this.activeDriftPoints >= 60) {
      this.justLostDrift = true;
    }
    this.activeDriftPoints = 0;
    this.driftMultiplier = 1.0;
    this.driftGraceTimer = 0;
  }

  update(input, dt, allowDrive = true, atmosState = null) {
    const safeDt = Math.min(dt, 0.05);
    this.justShifted = null;
    this.justLiftedTurbo = false;
    this.justBankedDrift = 0;
    this.justLostDrift = false;
    this.wallScrape = false;

    const spec = this.spec;
    const boostMax = spec.boostCapacity || 100;
    const boostMult = spec.boostPower || 1.24;
    const weatherGrip = atmosState?.gripMultiplier ?? 1.0;
    const espMult = this.espEnabled ? 1.0 : 0.84;
    const effGrip = spec.gripFactor * weatherGrip * espMult;

    const throttle = allowDrive ? clamp(input?.throttle || 0, 0, 1) : 0;
    const brake = allowDrive ? clamp(input?.brake || 0, 0, 1) : 0;
    const steer = allowDrive ? clamp(input?.steer || 0, -1, 1) : 0;
    const wantDrift = allowDrive && Boolean(input?.handbrake || input?.drift);
    const wantBoost = allowDrive && Boolean(input?.boost);

    // Detect turbo lift for BOV audio cue
    if (this.throttlePrev > 0.72 && throttle < 0.25 && this.speed > 18) {
      this.justLiftedTurbo = true;
    }
    this.throttlePrev = throttle;

    // 1) Boost & Mini-Boost logic
    this.isBoosting = wantBoost && this.boost > 2 && this.speed > 4;
    if (this.isBoosting) {
      this.boost = Math.max(0, this.boost - 24 * safeDt);
    } else {
      // Passive slow regen + faster regen when driving fast cleanly
      const passiveRegen = this.speed > 20 && !this.isOffRoad ? 3.5 : 1.5;
      this.boost = Math.min(boostMax, this.boost + passiveRegen * safeDt);
    }

    if (this.driftMiniBoostTimer > 0) {
      this.driftMiniBoostTimer = Math.max(0, this.driftMiniBoostTimer - safeDt);
      this.isDriftBoosting = true;
    } else {
      this.isDriftBoosting = false;
    }

    const activeBoostScale = this.isBoosting
      ? boostMult
      : this.isDriftBoosting
      ? 1.15
      : 1.0;

    // 2) Longitudinal Acceleration / Braking / Coasting / Off-road Drag
    const grade = this.roadSample ? this.roadSample.tangent.y : 0; // uphill positive
    const gradeForce = -grade * 4.2;

    const maxSpeed =
      spec.topSpeed *
      activeBoostScale *
      (this.isOffRoad ? 0.64 : 1.0) *
      (atmosState?.isRain ? 0.96 : 1.0);

    if (throttle > 0) {
      if (this.speed < 0) {
        this.speed += spec.acceleration * 1.9 * throttle * safeDt;
      } else {
        const speedRatio = clamp(this.speed / Math.max(1, maxSpeed), 0, 1.35);
        const accelCurve = Math.max(0.18, 1.15 - speedRatio * 0.85);
        this.speed += spec.acceleration * accelCurve * activeBoostScale * throttle * safeDt;
      }
    } else if (brake > 0) {
      if (this.speed > 0.6) {
        this.speed -= 34 * clamp(weatherGrip, 0.75, 1.05) * brake * safeDt;
      } else {
        // Reverse
        this.speed = Math.max(-16, this.speed - 14 * brake * safeDt);
      }
    } else {
      // Engine braking + aero roll drag
      const drag = 4.8 + Math.abs(this.speed) * 0.16;
      if (Math.abs(this.speed) <= drag * safeDt) {
        this.speed = 0;
      } else {
        this.speed -= Math.sign(this.speed) * drag * safeDt;
      }
    }

    if (this.isOffRoad && this.speed > 8) {
      this.speed -= (this.speed * 0.65 + 4) * safeDt;
    }

    if (allowDrive && Math.abs(this.speed) > 2) {
      this.speed += gradeForce * safeDt;
    }

    // Clamp speeds smoothly
    if (this.speed > maxSpeed) {
      this.speed += (maxSpeed - this.speed) * Math.min(1, safeDt * 4.5);
    }

    // 3) Arcade OutRun / Ridge Racer Decoupled Drift & Steering Physics
    const absSpeed = Math.abs(this.speed);
    const canDrift =
      absSpeed > 13.5 &&
      (wantDrift || (this.isDrifting && Math.abs(this.driftAngle) > 0.1 && Math.abs(steer) > 0.18));

    const speedTurnFactor = clamp(absSpeed / 12, 0, 1) * (1 - clamp((absSpeed - 42) / 90, 0, 0.25));
    const maxAngle = spec.driftAngleMax * (this.espEnabled ? 1.0 : 1.24) * (atmosState?.isRain ? 1.12 : 1.0);
    const minAngle = spec.driftAngleMin;

    if (canDrift && (Math.abs(steer) > 0.08 || Math.abs(this.driftAngle) > 0.08)) {
      if (!this.isDrifting) {
        this.isDrifting = true;
        this.driftDuration = 0;
        this.driftChargeLevel = 0;
      }

      // Direction sign: steer < 0 (left) produces positive visual driftAngle (+Y yaw toward left)
      const driftInputDir =
        Math.abs(steer) > 0.08
          ? -Math.sign(steer)
          : Math.sign(this.driftAngle) || 1;

      const targetSlip =
        driftInputDir *
        clamp(
          minAngle + (maxAngle - minAngle) * (Math.abs(steer) * 0.78 + (wantDrift ? 0.28 : 0.05)),
          minAngle,
          maxAngle
        );

      const slipBuildRate = (this.espEnabled ? 5.2 : 6.4) * spec.driftFactor;
      this.driftAngle += (targetSlip - this.driftAngle) * Math.min(1, slipBuildRate * safeDt);

      // Velocity turns cleanly with enhanced drift turn rate!
      const turnInput = Math.abs(steer) > 0.05 ? -steer : driftInputDir * 0.52;
      const yawVel =
        turnInput *
        spec.turnRate *
        spec.driftTurnMult *
        (0.75 + 0.35 / Math.max(0.72, effGrip)) *
        speedTurnFactor *
        safeDt;

      this.velocityAngle = wrapAngle(this.velocityAngle + yawVel);

      // Drift retains momentum around hairpins
      const retain = 1 - (1 - spec.driftSpeedRetention) * safeDt * 1.4;
      this.speed *= clamp(retain, 0.92, 1.0);

      // Drift charge & boost refill
      this.driftDuration += safeDt;
      if (this.driftDuration >= 2.2) this.driftChargeLevel = 3;
      else if (this.driftDuration >= 1.25) this.driftChargeLevel = 2;
      else if (this.driftDuration >= 0.5) this.driftChargeLevel = 1;

      this.boost = Math.min(boostMax, this.boost + spec.boostRate * 0.36 * safeDt);

      // Poly Speed Drift Score accumulation (smooth on-road angle)
      if (!this.isOffRoad && Math.abs(this.driftAngle) > 0.14) {
        this.driftGraceTimer = 0.75;
        const ptsPerSec = absSpeed * Math.abs(this.driftAngle) * 18.5;
        this.activeDriftPoints += ptsPerSec * safeDt;
        const rawMult = 1 + Math.floor(this.driftDuration / 1.1) * 0.5;
        this.driftMultiplier = clamp(rawMult, 1.0, 5.0);
      }
    } else {
      // Transition out of drift -> release Mini-Boost!
      if (this.isDrifting) {
        if (this.driftChargeLevel >= 1 && absSpeed > 15 && !this.isOffRoad) {
          this.driftMiniBoostTimer = 0.45 + this.driftChargeLevel * 0.28;
          this.boost = Math.min(boostMax, this.boost + this.driftChargeLevel * 6.5);
        }
        this.isDrifting = false;
        this.driftDuration = 0;
        this.driftChargeLevel = 0;
      }

      if (this.activeDriftPoints > 0) {
        this.driftGraceTimer -= safeDt;
        if (this.driftGraceTimer <= 0) {
          this._bankActiveDrift();
        }
      }

      // Snap/recover driftAngle cleanly back to 0 (ESP recovers faster)
      const recRate = spec.driftRecoveryRate * (this.espEnabled ? 1.2 : 0.72);
      this.driftAngle += (0 - this.driftAngle) * Math.min(1, recRate * safeDt);
      if (Math.abs(this.driftAngle) < 0.005) this.driftAngle = 0;

      // Normal grippy steering (forward or reverse)
      const dirSign = this.speed >= -0.2 ? 1 : -1;
      const steerTurn =
        -steer *
        dirSign *
        spec.turnRate *
        clamp(effGrip, 0.76, 1.22) *
        speedTurnFactor *
        safeDt;
      this.velocityAngle = wrapAngle(this.velocityAngle + steerTurn);
    }

    // Without ESP on wet/high speed corners without handbrake, allow slight tail-out excitement
    if (!this.espEnabled && !canDrift && absSpeed > 26 && Math.abs(steer) > 0.55) {
      const naturalSlip = -steer * 0.14 * (atmosState?.isRain ? 1.45 : 1.0);
      this.driftAngle += (naturalSlip - this.driftAngle) * Math.min(1, safeDt * 3.5);
    }

    this.carHeading = this.velocityAngle;

    // 4) Advance Position along velocityAngle projected to road plane
    const velX = Math.sin(this.velocityAngle);
    const velZ = Math.cos(this.velocityAngle);
    const fwdDir = new THREE.Vector3(velX, 0, velZ);
    if (this.roadSample) {
      const dotUp = fwdDir.dot(this.roadSample.up);
      fwdDir.addScaledVector(this.roadSample.up, -dotUp).normalize();
    }
    this.position.addScaledVector(fwdDir, this.speed * safeDt);

    // 5) Project onto road & snap Y + clamp within guardrails
    const proj = this.track.projectPoint(this.position, this.roadIndex);
    this.roadSample = proj;
    this.roadIndex = proj.index;
    this.distance = proj.distance;
    this.progress = proj.progress;
    this.lateralOffset = proj.lateralOffset;
    this.curvature = proj.curvature;

    const halfRoad = this.track.roadWidth * 0.5;
    const maxLateral = halfRoad + this.track.shoulderWidth - 0.85;
    this.isOffRoad = Math.abs(this.lateralOffset) > halfRoad + 0.25;

    if (Math.abs(this.lateralOffset) > maxLateral) {
      const sign = Math.sign(this.lateralOffset);
      this.lateralOffset = sign * maxLateral;
      this.position.copy(proj.point).addScaledVector(proj.right, this.lateralOffset);

      // Wall scrape & gentle deflection along track tangent
      if (absSpeed > 6) {
        this.wallScrape = true;
        this.speed *= 0.94;
        const tangentHeading = headingFromDir(proj.tangent);
        const angleDiff = wrapAngle(tangentHeading - this.velocityAngle);
        this.velocityAngle = wrapAngle(this.velocityAngle + angleDiff * 0.38);
        this.carHeading = this.velocityAngle;
        this.driftAngle *= 0.6;
        if (absSpeed > 18) {
          this._loseActiveDrift();
        }
      }
    } else {
      // Track exact asphalt elevation seamlessly
      this.position.y = proj.point.y;
    }

    this._updateTransformFromHeading(proj.up);

    // 6) Multi-Gear Transmission & RPM calculation
    const gearCount = spec.gears || 6;
    const idle = spec.idleRpm || 900;
    const redline = spec.redlineRpm || 7800;
    const effectiveMaxMs = Math.max(30, spec.topSpeed * boostMult);
    const speedRatio = clamp(absSpeed / effectiveMaxMs, 0, 1.05);

    this.shiftCooldown = Math.max(0, this.shiftCooldown - safeDt);
    // Target speed bands per gear
    const gearFloat = speedRatio * gearCount;
    const idealGear = clamp(Math.floor(gearFloat) + 1, 1, gearCount);
    if (this.shiftCooldown <= 0 && idealGear !== this.gear) {
      if (idealGear > this.gear) {
        this.gear = idealGear;
        this.justShifted = 'up';
        this.shiftCooldown = 0.22;
      } else if (idealGear < this.gear) {
        this.gear = idealGear;
        this.justShifted = 'down';
        this.shiftCooldown = 0.18;
      }
    }

    const lowBand = ((this.gear - 1) / gearCount) * 0.92;
    const highBand = (this.gear / gearCount) * 1.02;
    const inGearFrac = clamp((speedRatio - lowBand) / Math.max(0.08, highBand - lowBand), 0, 1.04);
    const targetRpm =
      this.speed < 0.5 && throttle > 0.1
        ? clamp(idle + throttle * 2600, idle, redline)
        : clamp(
            idle + inGearFrac * (redline - idle) * (this.isDrifting ? 1.06 : 1.0) + (this.isBoosting ? 280 : 0),
            idle,
            redline + 180
          );
    this.rpm += (targetRpm - this.rpm) * Math.min(1, safeDt * 18);

    const kmh = Math.round(absSpeed * 3.6);
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;

    this.prevScrape = this.wallScrape;
  }

  getState() {
    const absSpeed = Math.abs(this.speed);
    return {
      position: this.position,
      quaternion: this.quaternion,
      forward: this.forward,
      speed: this.speed,
      speedKmh: Math.round(absSpeed * 3.6),
      topSpeedKmh: this.topSpeedKmh,
      gear: this.gear,
      maxGears: this.spec.gears || 6,
      rpm: Math.round(this.rpm),
      redlineRpm: this.spec.redlineRpm || 7800,
      justShifted: this.justShifted,
      justLiftedTurbo: this.justLiftedTurbo,
      espEnabled: this.espEnabled,
      boost: this.boost,
      boostCapacity: this.spec.boostCapacity || 100,
      boostPct: clamp((this.boost / (this.spec.boostCapacity || 100)) * 100, 0, 100),
      driftAngle: this.driftAngle,
      isDrifting: this.isDrifting,
      isBoosting: this.isBoosting,
      isDriftBoosting: this.isDriftBoosting,
      driftDuration: this.driftDuration,
      driftChargeLevel: this.driftChargeLevel,
      activeDriftPoints: Math.round(this.activeDriftPoints),
      driftMultiplier: this.driftMultiplier,
      totalDriftScore: this.totalDriftScore,
      justBankedDrift: this.justBankedDrift,
      justLostDrift: this.justLostDrift,
      isOffRoad: this.isOffRoad,
      wallScrape: this.wallScrape,
      distance: this.distance,
      progress: this.progress,
      lateralOffset: this.lateralOffset,
      curvature: this.curvature,
      roadIndex: this.roadIndex,
    };
  }
}
