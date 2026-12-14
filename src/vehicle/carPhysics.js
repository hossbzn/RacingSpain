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
  return Math.atan2(dir.x, dir.z);
}

/**
 * Smooth Pacejka-inspired lateral tire curve:
 * - Linear/sine ramp up to peak slip angle `peakAlpha` (~10-13 deg)
 * - Graceful progressive falloff to `slideFloor` so slides stay controllable & readable
 */
function tireForceRatio(alphaRad, peakAlpha, slideFloor) {
  const absA = Math.abs(alphaRad);
  if (absA < 1e-4) return 0;
  const u = absA / peakAlpha;
  let mag;
  if (u <= 1.0) {
    mag = Math.sin(u * Math.PI * 0.5);
  } else {
    mag = slideFloor + (1.0 - slideFloor) * Math.exp(-(u - 1.0) * 0.9);
  }
  return Math.sign(alphaRad) * mag;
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
    this.velocityDir = new THREE.Vector3(0, 0, 1);

    // Assist mode: 'rally' (subtle countersteer assist = art of rally default) vs 'pro' (raw manual)
    this.assistMode = 'rally';
    this.espEnabled = true;

    // 2D Planar Rigid Body State (World XZ)
    this.vx = 0;
    this.vz = 0;
    this.speed = 0; // signed longitudinal speed (m/s)
    this.velocityAngle = 0;
    this.carHeading = 0;
    this.yawRate = 0;
    this.slipAngle = 0; // real carHeading - velocityAngle
    this.driftAngle = 0; // alias of slipAngle for compatibility

    // Progressive steering & weight transfer
    this.steerFiltered = 0;
    this.steerAngle = 0;
    this.frontLoad = 0.5;
    this.latG = 0;
    this.longG = 0;
    this.frontSlipRatio = 0;
    this.rearSlipRatio = 0;

    // Scandinavian flick tracking
    this.flickPrimeDir = 0;
    this.flickPrimeTimer = 0;
    this.flickSlipTimer = 0;
    this.flickCooldown = 0;
    this.justScandiFlick = false;

    // Drivetrain / Transmission / Turbo Anti-Lag
    this.gear = 1;
    this.rpm = carSpec.idleRpm || 900;
    this.justShifted = null;
    this.shiftCooldown = 0;
    this.throttlePrev = 0;
    this.justLiftedTurbo = false;
    this.backfireTimer = 0;

    // Countdown Launch Revving
    this.launchRevNormalized = 0;
    this.launchBurstTimer = 0;
    this.launchResult = null; // 'perfect' | 'good' | 'bog' | null

    this.boost = 70;
    this.slipstreamStrength = 0;
    this.topSpeedKmh = 0;

    this.isDrifting = false;
    this.isBoosting = false;
    this.isDriftBoosting = false;
    this.driftDuration = 0;
    this.driftChargeLevel = 0; // 0..3
    this.driftMiniBoostTimer = 0;

    // Skill & Drift Scoring
    this.activeDriftPoints = 0;
    this.driftMultiplier = 1.0;
    this.totalDriftScore = 0;
    this.justBankedDrift = 0;
    this.justLostDrift = false;
    this.driftGraceTimer = 0;

    // Apex Clip Detection
    this.apexCooldown = 0;
    this.justHitApex = false;

    // Surface / Damage / Barrier Physics
    this.onCurb = false;
    this.isOffRoad = false;
    this.wallScrape = false;
    this.prevScrape = false;
    this.wallImpactStrength = 0;
    this.damagePct = 0;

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
    this.assistMode = this.espEnabled ? 'rally' : 'pro';
  }

  toggleEsp() {
    this.setEspEnabled(!this.espEnabled);
    return this.espEnabled;
  }

  setSlipstream(strength) {
    this.slipstreamStrength = clamp(strength || 0, 0, 1);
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
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.velocityAngle = h;
    this.carHeading = h;
    this.yawRate = 0;
    this.slipAngle = 0;
    this.driftAngle = 0;

    this.steerFiltered = 0;
    this.steerAngle = 0;
    this.frontLoad = this.spec.weightBiasF ?? 0.52;
    this.latG = 0;
    this.longG = 0;
    this.frontSlipRatio = 0;
    this.rearSlipRatio = 0;

    this.flickPrimeDir = 0;
    this.flickPrimeTimer = 0;
    this.flickSlipTimer = 0;
    this.flickCooldown = 0;
    this.justScandiFlick = false;

    this.topSpeedKmh = 0;
    this.gear = 1;
    this.rpm = this.spec.idleRpm || 900;
    this.justShifted = null;
    this.shiftCooldown = 0;
    this.throttlePrev = 0;
    this.justLiftedTurbo = false;
    this.backfireTimer = 0;

    this.launchRevNormalized = 0;
    this.launchBurstTimer = 0;
    this.launchResult = null;

    this.boost = Math.min(this.spec.boostCapacity || 100, 75);
    this.slipstreamStrength = 0;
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

    this.apexCooldown = 0;
    this.justHitApex = false;

    this.onCurb = false;
    this.isOffRoad = false;
    this.wallScrape = false;
    this.prevScrape = false;
    this.wallImpactStrength = 0;
    this.damagePct = 0;

    this._updateTransformFromHeading(sample.up);
  }

  /**
   * Update RPM gauge during 3-2-1 countdown so players can target the green Launch Zone (55-85%).
   */
  updateCountdownRev(throttle, dt) {
    const safeDt = Math.min(dt, 0.05);
    const idle = this.spec.idleRpm || 900;
    const redline = this.spec.redlineRpm || 7800;
    if (throttle > 0.15) {
      this.launchRevNormalized = clamp(this.launchRevNormalized + safeDt * 1.18, 0, 1.04);
      if (this.launchRevNormalized > 0.99) {
        // Bounce off rev limiter cleanly
        this.launchRevNormalized = 0.94 + Math.random() * 0.05;
      }
    } else {
      this.launchRevNormalized = Math.max(0, this.launchRevNormalized - safeDt * 1.45);
    }
    this.rpm = Math.round(idle + this.launchRevNormalized * (redline - idle));
    return this.launchRevNormalized;
  }

  /**
   * Evaluate countdown launch RPM when countdown hits GAS!
   */
  triggerLaunch() {
    const r = this.launchRevNormalized;
    const h = this.carHeading;
    if (r >= 0.55 && r <= 0.85) {
      this.launchResult = 'perfect';
      this.launchBurstTimer = 1.1;
      const cap = this.spec.boostCapacity || 100;
      this.boost = Math.min(cap, this.boost + 20);
      this.vx = Math.sin(h) * 14.5;
      this.vz = Math.cos(h) * 14.5;
      this.speed = 14.5;
      this.backfireTimer = 0.28;
    } else if (r >= 0.30 && r < 0.55) {
      this.launchResult = 'good';
      this.launchBurstTimer = 0.5;
      this.vx = Math.sin(h) * 8.5;
      this.vz = Math.cos(h) * 8.5;
      this.speed = 8.5;
    } else if (r > 0.85) {
      this.launchResult = 'wheelspin';
      this.rearSlipRatio = 1.35;
      this.vx = Math.sin(h) * 6.0;
      this.vz = Math.cos(h) * 6.0;
      this.speed = 6.0;
    } else {
      this.launchResult = null;
    }
    return this.launchResult;
  }

  _updateTransformFromHeading(roadUp) {
    const sinH = Math.sin(this.carHeading);
    const cosH = Math.cos(this.carHeading);

    V_FWD.set(sinH, 0, cosH);
    const dotUp = V_FWD.dot(roadUp);
    V_FWD.addScaledVector(roadUp, -dotUp).normalize();

    V_UP.copy(roadUp).normalize();
    V_LEFT.crossVectors(V_UP, V_FWD).normalize();
    V_FWD.crossVectors(V_LEFT, V_UP).normalize();

    this.forward.copy(V_FWD);
    M_BASIS.makeBasis(V_LEFT, V_UP, V_FWD);
    this.quaternion.setFromRotationMatrix(M_BASIS);

    // World velocity unit vector projected onto road plane
    const spdSq = this.vx * this.vx + this.vz * this.vz;
    if (spdSq > 0.25) {
      const invS = 1 / Math.sqrt(spdSq);
      this.velocityDir.set(this.vx * invS, 0, this.vz * invS);
      const vDotUp = this.velocityDir.dot(roadUp);
      this.velocityDir.addScaledVector(roadUp, -vDotUp).normalize();
    } else {
      this.velocityDir.copy(this.forward);
    }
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
    this.justScandiFlick = false;
    this.justHitApex = false;
    this.wallScrape = false;
    this.wallImpactStrength = 0;

    if (!allowDrive) {
      this.updateCountdownRev(input?.throttle || 0, safeDt);
      return;
    }

    this.flickPrimeTimer = Math.max(0, this.flickPrimeTimer - safeDt);
    this.flickSlipTimer = Math.max(0, this.flickSlipTimer - safeDt);
    this.flickCooldown = Math.max(0, this.flickCooldown - safeDt);
    this.apexCooldown = Math.max(0, this.apexCooldown - safeDt);
    this.backfireTimer = Math.max(0, this.backfireTimer - safeDt);
    this.launchBurstTimer = Math.max(0, this.launchBurstTimer - safeDt);

    const spec = this.spec;
    const drivetrain = spec.drivetrain || 'RWD';
    const boostMax = spec.boostCapacity || 100;
    const boostMult = spec.boostPower || 1.15;
    const weatherGrip = atmosState?.gripMultiplier ?? 1.0;

    const throttle = clamp(input?.throttle || 0, 0, 1);
    const brake = clamp(input?.brake || 0, 0, 1);
    const steerIn = clamp(input?.steer || 0, -1, 1);
    const wantDrift = Boolean(input?.handbrake || input?.drift);
    const wantBoost = Boolean(input?.boost);

    // Detect throttle lift after hard acceleration for Group B anti-lag backfire
    if (this.throttlePrev > 0.72 && throttle < 0.25 && this.speed > 18) {
      this.justLiftedTurbo = true;
      this.backfireTimer = 0.16;
    }
    this.throttlePrev = throttle;

    // 1) Boost & Anti-Lag Logic (earned by skill, minimal passive trickle)
    this.isBoosting = wantBoost && this.boost > 2 && this.speed > 4;
    if (this.isBoosting) {
      this.boost = Math.max(0, this.boost - 24 * safeDt);
      this.backfireTimer = Math.max(this.backfireTimer, 0.05);
    } else {
      const passiveRegen = this.speed > 26 && !this.isOffRoad ? 1.2 : 0.35;
      const slipBoost = this.slipstreamStrength * 9.0;
      this.boost = Math.min(boostMax, this.boost + (passiveRegen + slipBoost) * safeDt);
    }

    if (this.driftMiniBoostTimer > 0) {
      this.driftMiniBoostTimer = Math.max(0, this.driftMiniBoostTimer - safeDt);
      this.isDriftBoosting = true;
    } else {
      this.isDriftBoosting = false;
    }

    const damageSpeedMult = 1 - Math.max(0, this.damagePct - 35) * 0.002;
    const slipstreamSpeedBonus = 1 + this.slipstreamStrength * 0.11;
    const activeBoostScale = this.isBoosting
      ? boostMult
      : this.launchBurstTimer > 0
      ? 1.15
      : this.isDriftBoosting
      ? 1.11
      : 1.0;

    const effectiveTopSpeed =
      spec.topSpeed *
      activeBoostScale *
      slipstreamSpeedBonus *
      damageSpeedMult *
      (atmosState?.isRain ? 0.96 : 1.0);

    // 2) Scandinavian Flick Detection
    const absSpeedPre = Math.hypot(this.vx, this.vz);
    if (Math.abs(this.steerFiltered) > 0.45 && Math.sign(this.steerFiltered) !== Math.sign(steerIn)) {
      this.flickPrimeDir = Math.sign(this.steerFiltered);
      this.flickPrimeTimer = 0.5;
    }
    if (
      Math.abs(steerIn) > 0.55 &&
      this.flickPrimeTimer > 0 &&
      Math.sign(steerIn) === -this.flickPrimeDir &&
      absSpeedPre > 15 &&
      this.flickCooldown <= 0
    ) {
      this.flickSlipTimer = 0.54;
      this.flickPrimeTimer = 0;
      this.flickCooldown = 2.6;
      this.yawRate += -steerIn * 1.48;
      this.justScandiFlick = true;
      this.activeDriftPoints += 260;
      this.boost = Math.min(boostMax, this.boost + 9);
    }

    // 3) 2-Substep Planar Dynamic Bicycle + Tire Slip Physics
    const steps = safeDt > 0.012 ? 2 : 1;
    const hDt = safeDt / steps;

    // Geometry constants (meters)
    const lf = 1.28;
    const lr = 1.32;
    const invMass = 1 / Math.max(800, spec.weightKg || 1220);
    // Low polar moment for MR mid-engine, slightly higher pendulum inertia for RR rear-engine
    const izFactor =
      drivetrain === 'MR' ? 1.02 : drivetrain === 'RR' ? 1.24 : drivetrain === 'FWD' ? 1.12 : 1.14;
    const invIz = 1 / ((spec.weightKg || 1220) * izFactor);

    const surfaceGrip = this.isOffRoad
      ? drivetrain === 'AWD'
        ? 0.82
        : 0.62
      : this.onCurb
      ? 0.95
      : 1.0;

    let sumLatAccel = 0;
    let sumLongAccel = 0;
    let lastFrontSlipRatio = 0;
    let lastRearSlipRatio = 0;

    for (let step = 0; step < steps; step++) {
      const sinH = Math.sin(this.carHeading);
      const cosH = Math.cos(this.carHeading);

      // Local frame velocities: vFwd (+nose), vLeft (+left = up x fwd)
      const vFwd = this.vx * sinH + this.vz * cosH;
      const vLeft = this.vx * cosH - this.vz * sinH;
      const absV = Math.hypot(this.vx, this.vz);
      const speedRatio = clamp(absV / Math.max(1, spec.topSpeed), 0, 1.3);

      // Progressive speed-sensitive steering filter (smooth & responsive)
      const isCountering =
        Math.abs(this.slipAngle) > 0.14 &&
        Math.abs(steerIn) > 0.05 &&
        Math.sign(-steerIn) !== Math.sign(this.slipAngle);
      const steerRampRate = isCountering || Math.abs(steerIn) < 0.05 ? 15.0 : 9.4;
      this.steerFiltered += (steerIn - this.steerFiltered) * Math.min(1, steerRampRate * hDt);

      // Assist mode: let slides initiate cleanly up to ~10deg before smooth countersteer catch assists balance
      const slipMag = Math.abs(this.slipAngle);
      const excessSlip = Math.max(0, slipMag - 0.17) * Math.sign(this.slipAngle);
      const hbAssistScale = wantDrift ? 0.25 : 1.0;
      const assistSteer = this.espEnabled
        ? clamp(-Math.sin(excessSlip) * 0.42 * hbAssistScale, -0.36, 0.36)
        : clamp(-Math.sin(excessSlip) * 0.06, -0.07, 0.07);

      const maxSteerAtSpeed = isCountering
        ? 0.64
        : THREE.MathUtils.lerp(0.56, 0.24, clamp(absV / 56, 0, 1));
      this.steerAngle = clamp(-this.steerFiltered * maxSteerAtSpeed + assistSteer * 0.72, -0.68, 0.68);

      // Longitudinal Drive / Brake Forces (normalized to m/s^2 acceleration)
      const maxAccel =
        spec.acceleration *
        (this.isBoosting
          ? 1.38
          : this.launchBurstTimer > 0
          ? 1.34
          : this.isDriftBoosting
          ? 1.18
          : 1.0) *
        (1 + this.slipstreamStrength * 0.12);

      const maxBrakeDecel = (spec.brakeG || 2.45) * 9.81 * weatherGrip * surfaceGrip;
      const grade = this.roadSample ? this.roadSample.tangent.y : 0;
      const gradePull = -grade * 5.2;

      let aDrive = 0;
      let aBrake = 0;
      if (throttle > 0) {
        if (vFwd < -0.8) {
          aDrive = maxBrakeDecel * 0.85 * throttle;
        } else {
          const capScale = clamp(1 - Math.pow(Math.max(0, vFwd) / Math.max(1, effectiveTopSpeed), 1.9), -0.35, 1.05);
          aDrive = maxAccel * throttle * Math.max(0, capScale);
        }
      }
      if (brake > 0) {
        if (vFwd > 0.6) {
          aBrake = -maxBrakeDecel * brake;
        } else {
          // Reverse
          aDrive = vFwd > -16 ? -11.5 * brake : 0;
        }
      }

      // Rolling + Aero + Off-road drag
      const aeroDrag = 0.0046 * vFwd * Math.abs(vFwd) + 0.075 * vFwd;
      const offroadDrag = this.isOffRoad && absV > 7 ? Math.sign(vFwd) * (2.6 + absV * 0.22) : 0;
      const handbrakeDrag = wantDrift && vFwd > 6 ? -4.2 : 0;

      const aLongCmd = aDrive + aBrake + handbrakeDrag - aeroDrag - offroadDrag + gradePull;

      // Dynamic Longitudinal Weight Transfer
      const rawTransfer = clamp((-aLongCmd / (9.81 * 2.5)) * 0.16, -0.15, 0.16);
      this.frontLoad += (clamp((spec.weightBiasF ?? 0.52) + rawTransfer, 0.26, 0.74) - this.frontLoad) * Math.min(1, 14 * hDt);

      // Total Lateral Acceleration Capacity (with real speed-based downforce!)
      const downforceG = (spec.aeroDownforceG || 0.12) * speedRatio * speedRatio;
      const totalLatAccelCap =
        ((spec.maxLatG || 2.15) + downforceG) * 9.81 * weatherGrip * surfaceGrip;

      // Per-axle lateral capacity factoring weight transfer + camber setup
      const frontWeightScale = clamp(1.0 + rawTransfer * 1.15 + (spec.frontBiteBonus || 0) * 0.35, 0.65, 1.38);
      const rearWeightScale = clamp(1.0 - rawTransfer * 1.15 - (spec.rearSlideBias || 0) * 0.30, 0.56, 1.32);

      // Friction circle reduction from longitudinal traction demand on driven axle(s)
      const driveDemand = clamp(Math.abs(aDrive + aBrake) / Math.max(12, maxBrakeDecel), 0, 1.05);
      let frontDriveShare = 0;
      let rearDriveShare = 0;
      if (aBrake < -0.5) {
        frontDriveShare = 0.62;
        rearDriveShare = 0.38;
      } else if (aDrive > 0.5) {
        if (drivetrain === 'FWD') frontDriveShare = 0.92;
        else if (drivetrain === 'AWD') {
          frontDriveShare = 0.38;
          rearDriveShare = 0.62;
        } else {
          rearDriveShare = 0.96;
        }
      }
      const frontCircle = Math.sqrt(Math.max(0.24, 1 - 0.68 * Math.pow(driveDemand * frontDriveShare, 2)));
      const rearCircle = Math.sqrt(Math.max(0.22, 1 - 0.74 * Math.pow(driveDemand * rearDriveShare, 2)));

      const handbrakeRearGrip = wantDrift ? 0.22 : this.flickSlipTimer > 0 ? 0.48 : 1.0;

      // Axle Lateral Force Ceilings (half-and-half baseline modulated by weight transfer & friction circle)
      const fyFMax = 0.50 * totalLatAccelCap * frontWeightScale * frontCircle;
      const fyRMax = 0.50 * totalLatAccelCap * rearWeightScale * rearCircle * handbrakeRearGrip;

      // Tire Velocity Slip Angles in Axle Frames (valid both forward & reverse!)
      const cosS = Math.cos(this.steerAngle);
      const sinS = Math.sin(this.steerAngle);
      const vLatF = vLeft + this.yawRate * lf;
      const vLatR = vLeft - this.yawRate * lr;
      const vLongF = vFwd * cosS + vLatF * sinS;
      const vPerpF = vLatF * cosS - vFwd * sinS;

      const minVelDen = 3.2;
      const alphaF = Math.atan2(-vPerpF, Math.max(minVelDen, Math.abs(vLongF)));
      const alphaR = Math.atan2(-vLatR, Math.max(minVelDen, Math.abs(vFwd)));

      const peakAlphaF = 0.19;
      const peakAlphaR = drivetrain === 'AWD' ? 0.20 : 0.175;
      const slideFloor = spec.driftSlideGrip ?? 0.80;

      lastFrontSlipRatio = Math.abs(alphaF) / peakAlphaF;
      lastRearSlipRatio = Math.abs(alphaR) / peakAlphaR;

      const fyF = fyFMax * tireForceRatio(alphaF, peakAlphaF, slideFloor * 0.92);
      const fyR = fyRMax * tireForceRatio(alphaR, peakAlphaR, slideFloor);

      // Sum Accelerations in Local Frame (converted cleanly from axle accelerations)
      const axLocal = aLongCmd - fyF * sinS * 0.28;
      const ayLocal = fyF * cosS + fyR;

      // Yaw Torque + Progressive Rally Damping + Caster Countersteer Self-Alignment
      const yawTorqueAccel = (fyF * cosS * lf - fyR * lr) * (0.88 / izFactor);
      const alignGain = wantDrift
        ? 0.0
        : isCountering
        ? (this.espEnabled ? 3.4 : 2.5)
        : Math.abs(steerIn) < 0.18
        ? (this.espEnabled ? 2.2 : 1.1)
        : 0.0;
      const selfAlignYaw =
        alignGain > 0 ? -Math.sin(this.slipAngle) * alignGain * clamp(absV / 18, 0.35, 1.25) : 0;
      const espYawDamp =
        this.espEnabled && Math.abs(this.slipAngle) > 0.68
          ? -this.yawRate * 3.8 - Math.sign(this.slipAngle) * (Math.abs(this.slipAngle) - 0.68) * 4.5
          : -this.yawRate * 0.42;

      // Convert local (axLocal, ayLocal) to world (axW, azW) and integrate
      if (absV < 2.2 && Math.abs(aLongCmd) < 2.5 && brake === 0 && throttle === 0) {
        // Clean low-speed resting stop without numeric drift
        this.vx *= Math.max(0, 1 - 12 * hDt);
        this.vz *= Math.max(0, 1 - 12 * hDt);
        this.yawRate *= Math.max(0, 1 - 14 * hDt);
      } else {
        const axWorld = axLocal * sinH + ayLocal * cosH;
        const azWorld = axLocal * cosH - ayLocal * sinH;
        this.vx += axWorld * hDt;
        this.vz += azWorld * hDt;
        this.yawRate = clamp(this.yawRate + (yawTorqueAccel + selfAlignYaw + espYawDamp) * hDt, -4.4, 4.4);
      }

      this.carHeading = wrapAngle(this.carHeading + this.yawRate * hDt);

      // Blend clean kinematic alignment below 3.5 m/s so zero-speed turns don't crab sideways
      const newAbsV = Math.hypot(this.vx, this.vz);
      if (newAbsV > 0.25 && newAbsV < 3.5) {
        const fwdDot = (this.vx * Math.sin(this.carHeading) + this.vz * Math.cos(this.carHeading)) >= 0 ? 1 : -1;
        const blend = clamp((3.5 - newAbsV) / 3.5, 0, 1) * 10 * hDt;
        const targetVx = fwdDot * newAbsV * Math.sin(this.carHeading);
        const targetVz = fwdDot * newAbsV * Math.cos(this.carHeading);
        this.vx += (targetVx - this.vx) * Math.min(1, blend);
        this.vz += (targetVz - this.vz) * Math.min(1, blend);
      }

      // Clamp global maximum speed cleanly
      const hardSpeedCap = Math.max(20, effectiveTopSpeed * 1.05);
      if (newAbsV > hardSpeedCap) {
        const s = hardSpeedCap / newAbsV;
        this.vx *= s;
        this.vz *= s;
      }

      // Compute updated real slipAngle for next substep / state
      if (Math.hypot(this.vx, this.vz) > 2.2) {
        const curVFwd = this.vx * Math.sin(this.carHeading) + this.vz * Math.cos(this.carHeading);
        this.velocityAngle = Math.atan2(this.vx, this.vz);
        if (curVFwd >= 0) {
          this.slipAngle = wrapAngle(this.carHeading - this.velocityAngle);
        } else {
          this.slipAngle = 0;
        }
      } else {
        this.slipAngle *= 0.85;
        this.velocityAngle = this.carHeading;
      }

      // Advance world position projected onto road surface tangent plane
      const stepFwd = new THREE.Vector3(this.vx, 0, this.vz);
      if (this.roadSample && stepFwd.lengthSq() > 1e-6) {
        const uDot = stepFwd.dot(this.roadSample.up);
        stepFwd.addScaledVector(this.roadSample.up, -uDot);
      }
      this.position.addScaledVector(stepFwd, hDt);

      sumLatAccel += ayLocal;
      sumLongAccel += axLocal;
    }

    // Update smoothed G-forces & tire slip telemetry
    this.latG = (sumLatAccel / steps) / 9.81;
    this.longG = (sumLongAccel / steps) / 9.81;
    this.frontSlipRatio = lastFrontSlipRatio;
    this.rearSlipRatio = lastRearSlipRatio;
    this.driftAngle = this.slipAngle;

    const sinFinal = Math.sin(this.carHeading);
    const cosFinal = Math.cos(this.carHeading);
    this.speed = this.vx * sinFinal + this.vz * cosFinal;
    const absSpeed = Math.hypot(this.vx, this.vz);

    // 4) Project onto Road & Handle Surface / Curbs / Real Barrier Collision
    const proj = this.track.projectPoint(this.position, this.roadIndex);
    this.roadSample = proj;
    this.roadIndex = proj.index;
    this.distance = proj.distance;
    this.progress = proj.progress;
    this.lateralOffset = proj.lateralOffset;
    this.curvature = proj.curvature;

    const halfRoad = this.track.roadWidth * 0.5;
    const maxLateral = halfRoad + this.track.shoulderWidth - 0.85;
    this.onCurb = Math.abs(this.lateralOffset) > halfRoad - 0.7 && Math.abs(this.lateralOffset) <= halfRoad + 0.55;
    this.isOffRoad = Math.abs(this.lateralOffset) > halfRoad + 0.55;

    if (Math.abs(this.lateralOffset) > maxLateral) {
      const sign = Math.sign(this.lateralOffset);
      this.lateralOffset = sign * maxLateral;
      this.position.copy(proj.point).addScaledVector(proj.right, this.lateralOffset);

      if (absSpeed > 4.5) {
        const tangentAngle = headingFromDir(proj.tangent);
        const impactAngle = Math.abs(wrapAngle(this.velocityAngle - tangentAngle));
        const sinImp = Math.sin(clamp(impactAngle, 0, Math.PI * 0.5));
        this.wallScrape = true;
        this.wallImpactStrength = clamp(sinImp * 1.45 + (absSpeed / 60) * 0.35, 0.15, 1.0);

        // Velocity retention drops steeply on angled crashes (stops guardrail-riding)
        const keep = clamp(1 - 0.14 - sinImp * 0.72, 0.34, 0.88);
        const targetAng = wrapAngle(tangentAngle + sign * 0.14);
        const nextSpd = absSpeed * keep;
        this.vx = Math.sin(targetAng) * nextSpd;
        this.vz = Math.cos(targetAng) * nextSpd;
        this.velocityAngle = targetAng;
        this.carHeading = wrapAngle(this.carHeading + wrapAngle(targetAng - this.carHeading) * 0.78);
        this.yawRate *= 0.25;
        this.slipAngle = wrapAngle(this.carHeading - this.velocityAngle);
        this.driftAngle = this.slipAngle;
        this.speed = this.vx * Math.sin(this.carHeading) + this.vz * Math.cos(this.carHeading);

        if (sinImp > 0.18 || absSpeed > 19) {
          this.damagePct = Math.min(100, this.damagePct + Math.round(sinImp * 14 + (absSpeed > 32 ? 4 : 1)));
          this._loseActiveDrift();
        }
      }
    } else {
      this.position.y = proj.point.y;
    }

    this._updateTransformFromHeading(proj.up);

    // 5) Drift State, Charge Tiers, Exit Boost & Style Scoring
    const absSlip = Math.abs(this.slipAngle);
    const slidingCleanly = absSpeed > 13.5 && (absSlip > 0.19 || (wantDrift && absSlip > 0.12));

    if (slidingCleanly && !this.isOffRoad) {
      if (!this.isDrifting) {
        this.isDrifting = true;
        this.driftDuration = 0;
        this.driftChargeLevel = 0;
      }
      this.driftDuration += safeDt;
      if (this.driftDuration >= 2.05) this.driftChargeLevel = 3;
      else if (this.driftDuration >= 1.15) this.driftChargeLevel = 2;
      else if (this.driftDuration >= 0.45) this.driftChargeLevel = 1;

      this.boost = Math.min(boostMax, this.boost + spec.boostRate * 0.44 * safeDt);

      this.driftGraceTimer = 0.82;
      const proBonus = this.espEnabled ? 1.0 : 1.25;
      const ptsPerSec = absSpeed * Math.min(1.0, absSlip) * 20.5 * proBonus;
      this.activeDriftPoints += ptsPerSec * safeDt;
      const rawMult = 1 + Math.floor(this.driftDuration / 1.05) * 0.5;
      this.driftMultiplier = clamp(rawMult, 1.0, 5.0);
    } else {
      if (this.isDrifting) {
        if (this.driftChargeLevel >= 1 && absSpeed > 14 && !this.isOffRoad) {
          this.driftMiniBoostTimer = 0.42 + this.driftChargeLevel * 0.25;
          this.isDriftBoosting = true;
          this.boost = Math.min(boostMax, this.boost + this.driftChargeLevel * 5.5);
          this.backfireTimer = 0.22;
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
    }

    // 6) Apex Clip Detection (rewarding hugging inside line smoothly!)
    if (
      this.apexCooldown <= 0 &&
      !this.wallScrape &&
      absSpeed > 17 &&
      Math.abs(this.curvature) > 0.011
    ) {
      // Note: track curvature > 0 curves left or right; check sign against sample curvature & lateralOffset
      // Positive curvature = left turn where inner apex curb is -right (-Math.sign(curvature))
      const insideSign = -Math.sign(this.curvature);
      const distFromInsideCurb = Math.abs(this.lateralOffset - insideSign * (halfRoad - 0.8));
      if (distFromInsideCurb < 1.6) {
        this.apexCooldown = 3.5;
        this.justHitApex = true;
        this.totalDriftScore += 250;
        this.boost = Math.min(boostMax, this.boost + 8);
      }
    }

    // 7) 6/7-Speed Multi-Gear Transmission & Dynamic RPM
    const gearCount = spec.gears || 6;
    const idle = spec.idleRpm || 900;
    const redline = spec.redlineRpm || 7800;
    const speedRatio = clamp(absSpeed / Math.max(30, spec.topSpeed * boostMult), 0, 1.05);

    this.shiftCooldown = Math.max(0, this.shiftCooldown - safeDt);
    const idealGear = clamp(Math.floor(speedRatio * gearCount) + 1, 1, gearCount);
    if (this.shiftCooldown <= 0 && idealGear !== this.gear) {
      if (idealGear > this.gear) {
        this.gear = idealGear;
        this.justShifted = 'up';
        this.shiftCooldown = 0.22;
        this.backfireTimer = 0.14;
      } else {
        this.gear = idealGear;
        this.justShifted = 'down';
        this.shiftCooldown = 0.18;
      }
    }

    const lowBand = ((this.gear - 1) / gearCount) * 0.92;
    const highBand = (this.gear / gearCount) * 1.02;
    const inGearFrac = clamp((speedRatio - lowBand) / Math.max(0.08, highBand - lowBand), 0, 1.04);
    const wheelspinFlare = Math.max(0, lastRearSlipRatio - 0.95) * 900;
    const targetRpm =
      absSpeed < 1.0 && throttle > 0.1
        ? clamp(idle + throttle * 3200, idle, redline)
        : clamp(
            idle +
              inGearFrac * (redline - idle) +
              wheelspinFlare +
              (this.justShifted === 'down' ? 750 : 0) +
              (this.isBoosting ? 280 : 0),
            idle,
            redline + 200
          );
    this.rpm += (targetRpm - this.rpm) * Math.min(1, safeDt * 18);

    const kmh = Math.round(absSpeed * 3.6);
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;

    this.prevScrape = this.wallScrape;
  }

  getState() {
    const absSpeed = Math.hypot(this.vx, this.vz);
    return {
      position: this.position,
      quaternion: this.quaternion,
      forward: this.forward,
      velocityDir: this.velocityDir,
      speed: this.speed,
      speedKmh: Math.round(absSpeed * 3.6),
      topSpeedKmh: this.topSpeedKmh,
      gear: this.gear,
      maxGears: this.spec.gears || 6,
      rpm: Math.round(this.rpm),
      redlineRpm: this.spec.redlineRpm || 7800,
      justShifted: this.justShifted,
      justLiftedTurbo: this.justLiftedTurbo,
      backfireTimer: this.backfireTimer,
      assistMode: this.assistMode,
      espEnabled: this.espEnabled,
      boost: this.boost,
      boostCapacity: this.spec.boostCapacity || 100,
      boostPct: clamp((this.boost / (this.spec.boostCapacity || 100)) * 100, 0, 100),
      steerAngle: this.steerAngle,
      slipAngle: this.slipAngle,
      slipAngleDeg: Math.round((this.slipAngle * 180) / Math.PI),
      driftAngle: this.driftAngle,
      frontLoad: this.frontLoad,
      latG: Number(this.latG.toFixed(2)),
      longG: Number(this.longG.toFixed(2)),
      frontSlipRatio: Number(this.frontSlipRatio.toFixed(2)),
      rearSlipRatio: Number(this.rearSlipRatio.toFixed(2)),
      justScandiFlick: this.justScandiFlick,
      justHitApex: this.justHitApex,
      launchRevNormalized: this.launchRevNormalized,
      launchResult: this.launchResult,
      onCurb: this.onCurb,
      damagePct: this.damagePct,
      wallImpactStrength: this.wallImpactStrength,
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
