import * as THREE from 'three';

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class CarPhysics {
  constructor(track) {
    this.track = track;

    this.position = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.forward = new THREE.Vector3(0, 0, -1);

    this.yaw = 0;
    this.speed = 0;
    this.steer = 0;
    this.slipAngle = 0;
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
    this._right = new THREE.Vector3();
    this._back = new THREE.Vector3();
    this._basis = new THREE.Matrix4();

    this.reset();
  }

  reset() {
    const startSample = this.track.sampleAtDistance(5);
    this.position.copy(startSample.point);
    this.position.y += 0.02;
    this.yaw = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);
    this.speed = 0;
    this.steer = 0;
    this.slipAngle = 0;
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
    const throttle = allowDrive ? input.throttle : 0;
    const brakeInput = allowDrive ? input.brake : 0;
    const steerInput = allowDrive ? input.steer : 0;
    const driftKey = allowDrive ? input.drift : false;
    const touchDriftBrake = allowDrive ? input.touchDriftBrake : false;
    const boostKey = allowDrive ? input.boost : false;

    // Suavizado rápido de dirección (+1 izquierda, -1 derecha)
    const steerRate = Math.abs(steerInput) > 0.01 ? 9.5 : 12.0;
    this.steer += (steerInput - this.steer) * Math.min(1, dt * steerRate);

    // En pantalla táctil, el botón FRENO/DRIFT derrapa si giramos a velocidad, o frena en recta/baja velocidad
    const wantsTouchDrift =
      touchDriftBrake &&
      this.speed > 12 &&
      (Math.abs(steerInput) > 0.15 || this.isDrifting);
    const wantsTouchBrake = touchDriftBrake && !wantsTouchDrift;

    const effectiveBrake = Math.max(brakeInput, wantsTouchBrake ? 1 : 0);
    const wantsDrift =
      (driftKey || wantsTouchDrift) &&
      this.speed > 11 &&
      (Math.abs(this.steer) > 0.12 || Math.abs(this.slipAngle) > 0.08);

    this.isDrifting = wantsDrift;

    // Gestión de Nitro / Boost
    this.isBoosting = boostKey && this.boost > 2.5 && this.speed > 5;
    if (this.isBoosting) {
      this.boost = Math.max(0, this.boost - 29 * dt);
    } else if (this.isDrifting) {
      // Derrapar recarga el boost rápidamente
      const driftIntensity = Math.min(1, Math.abs(this.steer) * 0.9 + 0.25);
      this.boost = Math.min(100, this.boost + 28 * driftIntensity * dt);
    } else if (this.speed > 14 && !this.isOffRoad) {
      // Recarga pasiva suave en asfalto
      this.boost = Math.min(100, this.boost + 3.5 * dt);
    }

    // Aceleración, freno y resistencia aerodinámica
    const maxForwardSpeed = this.isBoosting ? 58 : 45; // ~209 km/h boost / ~162 km/h normal
    const maxReverseSpeed = -12;
    const accelForce = this.isBoosting ? 36 : 24;
    const brakeForce = 34;

    let longitudinalAccel = 0;
    this.isBraking = false;

    if (this.isBoosting) {
      longitudinalAccel += accelForce;
    } else if (throttle > 0) {
      const speedRatio = Math.max(0, this.speed / maxForwardSpeed);
      longitudinalAccel += throttle * accelForce * (1 - speedRatio * 0.42);
    }

    if (effectiveBrake > 0) {
      if (this.speed > 1.5) {
        longitudinalAccel -= effectiveBrake * brakeForce;
        this.isBraking = true;
      } else {
        longitudinalAccel -= effectiveBrake * 15;
        this.isBraking = true;
      }
    } else if (wantsTouchDrift && this.speed > 18) {
      // Ligero apoyo de freno al entrar en derrape táctil
      longitudinalAccel -= 4.5;
    }

    // Arrastre natural y fricción extra en arcén/gravilla
    const rollingDrag = this.isOffRoad ? 1.55 : 0.34;
    const aeroDrag = 0.0085 * Math.abs(this.speed);
    longitudinalAccel -= this.speed * (rollingDrag + aeroDrag);

    this.speed += longitudinalAccel * dt;
    this.speed = THREE.MathUtils.clamp(this.speed, maxReverseSpeed, maxForwardSpeed);

    // Si está prácticamente detenido y sin acelerar/frenar, parar limpio
    if (Math.abs(this.speed) < 0.15 && throttle === 0 && effectiveBrake === 0) {
      this.speed = 0;
    }

    this.accelRatio = THREE.MathUtils.clamp(longitudinalAccel / 24, -1, 1);

    // Dirección y ángulo de derrape arcade
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 10, 0, 1);
    const reverseSign = this.speed >= -0.1 ? 1 : -1;
    const baseTurnRate = this.isDrifting ? 2.15 : 1.52;
    const highSpeedDamp = 1 - THREE.MathUtils.clamp((Math.abs(this.speed) - 26) / 65, 0, 0.3);

    this.yaw += this.steer * baseTurnRate * speedFactor * highSpeedDamp * reverseSign * dt;
    this.yaw = normalizeAngle(this.yaw);

    const targetSlip = this.isDrifting ? this.steer * 0.36 : 0;
    this.slipAngle += (targetSlip - this.slipAngle) * Math.min(1, dt * (this.isDrifting ? 8.5 : 10.5));

    // Avance en plano XZ (el derrape desvía ligeramente el vector velocidad hacia fuera)
    const moveYaw = this.yaw - this.slipAngle * 0.38;
    const vx = -Math.sin(moveYaw) * this.speed;
    const vz = -Math.cos(moveYaw) * this.speed;

    this.position.x += vx * dt;
    this.position.z += vz * dt;

    // Proyectar sobre el tramo para ajustar elevación, peralte, arcén y quitamiedos
    let proj = this.track.projectPoint(this.position, this.hintIndex);
    this.hintIndex = proj.index;

    // Evitar salir marcha atrás antes de la línea de salida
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

      // Redirigir suavemente el morro paralelo al quitamiedos sin bloquear al jugador
      const trackYaw = Math.atan2(-proj.tangent.x, -proj.tangent.z);
      const yawDiff = normalizeAngle(trackYaw - this.yaw);
      this.yaw = normalizeAngle(this.yaw + yawDiff * Math.min(1, dt * 8.5));
      this.speed *= Math.max(0.88, 1 - 1.4 * dt);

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
    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    // Proyectar dirección delantera sobre el plano de la calzada
    this._fwd.addScaledVector(up, -this._fwd.dot(up)).normalize();
    this._right.crossVectors(this._fwd, up).normalize();
    this._back.copy(this._fwd).negate();

    this._basis.makeBasis(this._right, up, this._back);
    this.quaternion.setFromRotationMatrix(this._basis);
    this.forward.copy(this._fwd);
  }

  getState() {
    const kmh = Math.round(Math.abs(this.speed) * 3.6);
    return {
      speed: this.speed,
      speedKmh: kmh,
      topSpeedKmh: this.topSpeedKmh,
      steer: this.steer,
      slipAngle: this.slipAngle,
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
