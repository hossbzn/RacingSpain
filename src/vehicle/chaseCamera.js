import * as THREE from 'three';

const WORLD_UP = new THREE.Vector3(0, 1, 0);

export class ChaseCamera {
  constructor(track, aspect = 16 / 9) {
    this.track = track;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.25, 750);

    this.currentPos = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.initialized = false;

    this._desiredPos = new THREE.Vector3();
    this._desiredLookAt = new THREE.Vector3();
    this._carForward = new THREE.Vector3();
    this._carRight = new THREE.Vector3();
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
    this._carForward.copy(car.forward).normalize();

    this.currentPos
      .copy(car.position)
      .addScaledVector(this._carForward, -7.4)
      .add(new THREE.Vector3(0, 3.15, 0));

    this.currentLookAt
      .copy(car.position)
      .addScaledVector(this._carForward, 10)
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
    const boostPullback = car.isBoosting ? 0.95 : 0;
    const followDist = 7.1 + speedRatio * 0.7 + boostPullback;
    const followHeight = 2.95 + speedRatio * 0.25;

    this._carForward.copy(car.forward).normalize();

    // Muestrear la trazada 26-34 m por delante para anticipar la siguiente curva
    const currentDist = car.projection ? car.projection.distance : 0;
    const lookAheadDist = currentDist + 24 + speedRatio * 12;
    const ahead = this.track.sampleAtDistance(lookAheadDist);

    // Suave anticipación lateral de la cámara hacia el interior de la curva
    const curveHint = THREE.MathUtils.clamp(ahead.curvature * 32, -1.6, 1.6);

    this._desiredPos
      .copy(car.position)
      .addScaledVector(this._carForward, -followDist)
      .addScaledVector(ahead.right, curveHint * 0.65);
    this._desiredPos.y = Math.max(
      car.position.y + followHeight,
      ahead.point.y * 0.15 + car.position.y * 0.85 + followHeight - 0.35
    );

    this._lookAhead
      .copy(car.position)
      .addScaledVector(this._carForward, 12.5)
      .lerp(ahead.point, 0.34);
    this._lookAhead.y += 1.05;
    this._desiredLookAt.copy(this._lookAhead);

    const posAlpha = 1 - Math.exp(-8.5 * dt);
    const lookAlpha = 1 - Math.exp(-10.5 * dt);
    this.currentPos.lerp(this._desiredPos, posAlpha);
    this.currentLookAt.lerp(this._desiredLookAt, lookAlpha);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);

    // FOV dinámico en velocidad y nitro
    const targetFov = 58 + speedRatio * 7 + (car.isBoosting ? 7.5 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6.5 * dt));
    this.camera.updateProjectionMatrix();
  }
}
