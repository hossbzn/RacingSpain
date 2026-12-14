import * as THREE from 'three';

const WORLD_UP = new THREE.Vector3(0, 1, 0);

export class ChaseCamera {
  constructor(track, aspect = 16 / 9) {
    this.track = track;
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.25, 4200);

    this.currentPos = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.initialized = false;

    this._followDir = new THREE.Vector3(0, 0, -1);
    this._lateralLag = 0;

    this._desiredPos = new THREE.Vector3();
    this._desiredLookAt = new THREE.Vector3();
    this._carForward = new THREE.Vector3();
    this._carRight = new THREE.Vector3();
    this._velForward = new THREE.Vector3();
    this._velRight = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._viewDir = new THREE.Vector3();
    this._lookAhead = new THREE.Vector3();
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  snapTo(car) {
    const dist = car.projection ? car.projection.distance : 5;
    const ahead = this.track.sampleAtDistance(dist + 24);
    const velFwd = car.velocityForward || car.forward;
    this._followDir.copy(velFwd).normalize();
    this._lateralLag = 0;

    this.currentPos
      .copy(car.position)
      .addScaledVector(this._followDir, -7.4)
      .add(new THREE.Vector3(0, 3.15, 0));

    this.currentLookAt
      .copy(car.position)
      .addScaledVector(this._followDir, 10)
      .lerp(ahead.point, 0.28);
    this.currentLookAt.y += 1.05;

    this.camera.fov = 58;
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    this.camera.updateProjectionMatrix();
    this.initialized = true;
  }

  updateShowcase(car, dt = 0.016) {
    this._carForward.copy(car.forward).normalize();
    this._carRight.crossVectors(this._carForward, WORLD_UP).normalize();

    // Posición baja en 3/4 sobre el asfalto con el arco de salida de fondo
    this._desiredPos
      .copy(car.position)
      .addScaledVector(this._carForward, -5.6)
      .addScaledVector(this._carRight, 2.45);
    this._desiredPos.y = car.position.y + 1.98;

    // Desplazar el objetivo ligeramente a la derecha de pantalla para dejar el coche despejado a la izquierda
    this._viewDir.subVectors(car.position, this._desiredPos).normalize();
    this._camRight.crossVectors(this._viewDir, WORLD_UP).normalize();

    this._desiredLookAt
      .copy(car.position)
      .addScaledVector(this._camRight, 1.32);
    this._desiredLookAt.y = car.position.y + 0.72;

    if (!this.initialized) {
      this.currentPos.copy(this._desiredPos);
      this.currentLookAt.copy(this._desiredLookAt);
      this.initialized = true;
    } else {
      const alpha = 1 - Math.exp(-7 * dt);
      this.currentPos.lerp(this._desiredPos, alpha);
      this.currentLookAt.lerp(this._desiredLookAt, alpha);
    }

    this.camera.fov += (46 - this.camera.fov) * (1 - Math.exp(-7 * dt));
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    this.camera.updateProjectionMatrix();
  }

  update(car, dt) {
    if (!this.initialized) {
      this.snapTo(car);
      return;
    }

    const speedRatio = THREE.MathUtils.clamp(Math.abs(car.speed) / 48, 0, 1.25);
    const boostPullback = (car.isBoosting ? 0.9 : 0) + (car.isDriftBoosting ? 0.55 : 0);
    const followDist = 7.1 + speedRatio * 0.65 + boostPullback;
    const followHeight = 2.95 + speedRatio * 0.25;

    // Seguir velocityAngle (dirección real de avance) con retraso suave en derrape para mostrar el perfil
    const velFwd = car.velocityForward || car.forward;
    this._velForward.copy(velFwd).normalize();
    const dirRate = car.isDrifting ? 5.2 : 10.5;
    this._followDir.lerp(this._velForward, 1 - Math.exp(-dirRate * dt)).normalize();
    this._velRight.crossVectors(this._followDir, WORLD_UP).normalize();

    // Ligero retraso lateral en curva para ver el coche de costado y abrir la vista al ápice
    const driftAngle = car.driftAngle ?? 0;
    const targetLag = THREE.MathUtils.clamp(-driftAngle * 2.25, -1.45, 1.45);
    this._lateralLag += (targetLag - this._lateralLag) * (1 - Math.exp(-6.2 * dt));

    const currentDist = car.projection ? car.projection.distance : 0;
    const lookAheadDist = currentDist + 24 + speedRatio * 12;
    const ahead = this.track.sampleAtDistance(lookAheadDist);

    const curveHint = THREE.MathUtils.clamp(ahead.curvature * 28, -1.35, 1.35);

    this._desiredPos
      .copy(car.position)
      .addScaledVector(this._followDir, -followDist)
      .addScaledVector(this._velRight, this._lateralLag)
      .addScaledVector(ahead.right, curveHint * 0.5);

    this._desiredPos.y = Math.max(
      car.position.y + followHeight,
      ahead.point.y * 0.15 + car.position.y * 0.85 + followHeight - 0.35
    );

    this._lookAhead
      .copy(car.position)
      .addScaledVector(this._followDir, 12.5)
      .lerp(ahead.point, 0.34);
    this._lookAhead.y += 1.05;
    this._desiredLookAt.copy(this._lookAhead);

    const posAlpha = 1 - Math.exp(-(car.isDrifting ? 7.8 : 9.2) * dt);
    const lookAlpha = 1 - Math.exp(-10.8 * dt);
    this.currentPos.lerp(this._desiredPos, posAlpha);
    this.currentLookAt.lerp(this._desiredLookAt, lookAlpha);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);

    // FOV dinámico: +6 grados suavizados al activar mini-boost de salida, +7.5 en nitro manual
    const driftBoostFov = car.isDriftBoosting ? (car.driftBoostLevel >= 2 ? 6.5 : 5.8) : 0;
    const manualBoostFov = car.isBoosting ? 7.5 : 0;
    const targetFov = 58 + speedRatio * 6.5 + Math.max(driftBoostFov, manualBoostFov) + (car.isBoosting && car.isDriftBoosting ? 2.5 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-7.5 * dt));
    this.camera.updateProjectionMatrix();
  }
}
