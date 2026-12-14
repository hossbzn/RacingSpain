import * as THREE from 'three';

const MAX_QUADS = 720;
const VERTS_PER_QUAD = 6;
const MIN_SEGMENT_DIST = 0.42;
const MAX_SEGMENT_DIST = 6.0;
const SKID_WIDTH = 0.36;
const SURFACE_LIFT = 0.065;

export class SkidmarkManager {
  constructor() {
    this.positions = new Float32Array(MAX_QUADS * VERTS_PER_QUAD * 3);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.MeshBasicMaterial({
      color: 0x050608,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'TireSkidmarks';
    this.mesh.frustumCulled = false;

    this.writeIndex = 0;
    this.activeCount = 0;
    this.hasPrev = false;

    this._prevLeft = new THREE.Vector3();
    this._prevRight = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
  }

  _appendQuad(fromPos, toPos, up) {
    this._dir.subVectors(toPos, fromPos);
    const len = this._dir.length();
    if (len < 0.01) return;
    this._dir.divideScalar(len);

    this._side.crossVectors(this._dir, up).normalize().multiplyScalar(SKID_WIDTH * 0.5);

    this._a.copy(fromPos).addScaledVector(up, SURFACE_LIFT);
    this._b.copy(toPos).addScaledVector(up, SURFACE_LIFT);

    const p0x = this._a.x - this._side.x;
    const p0y = this._a.y - this._side.y;
    const p0z = this._a.z - this._side.z;

    const p1x = this._a.x + this._side.x;
    const p1y = this._a.y + this._side.y;
    const p1z = this._a.z + this._side.z;

    const p2x = this._b.x - this._side.x;
    const p2y = this._b.y - this._side.y;
    const p2z = this._b.z - this._side.z;

    const p3x = this._b.x + this._side.x;
    const p3y = this._b.y + this._side.y;
    const p3z = this._b.z + this._side.z;

    const base = this.writeIndex * VERTS_PER_QUAD * 3;
    const pos = this.positions;

    // Triángulo 1: p0, p1, p2
    pos[base + 0] = p0x; pos[base + 1] = p0y; pos[base + 2] = p0z;
    pos[base + 3] = p1x; pos[base + 4] = p1y; pos[base + 5] = p1z;
    pos[base + 6] = p2x; pos[base + 7] = p2y; pos[base + 8] = p2z;

    // Triángulo 2: p1, p3, p2
    pos[base + 9] = p1x; pos[base + 10] = p1y; pos[base + 11] = p1z;
    pos[base + 12] = p3x; pos[base + 13] = p3y; pos[base + 14] = p3z;
    pos[base + 15] = p2x; pos[base + 16] = p2y; pos[base + 17] = p2z;

    this.writeIndex = (this.writeIndex + 1) % MAX_QUADS;
    if (this.activeCount < MAX_QUADS) {
      this.activeCount++;
    }
  }

  update(isMarking, rearLeftWorld, rearRightWorld, roadUp) {
    if (!isMarking) {
      this.hasPrev = false;
      return;
    }

    if (!this.hasPrev) {
      this._prevLeft.copy(rearLeftWorld);
      this._prevRight.copy(rearRightWorld);
      this.hasPrev = true;
      return;
    }

    const distL = this._prevLeft.distanceTo(rearLeftWorld);
    const distR = this._prevRight.distanceTo(rearRightWorld);

    if (distL > MAX_SEGMENT_DIST || distR > MAX_SEGMENT_DIST) {
      this._prevLeft.copy(rearLeftWorld);
      this._prevRight.copy(rearRightWorld);
      return;
    }

    if (distL >= MIN_SEGMENT_DIST || distR >= MIN_SEGMENT_DIST) {
      this._appendQuad(this._prevLeft, rearLeftWorld, roadUp);
      this._appendQuad(this._prevRight, rearRightWorld, roadUp);
      this._prevLeft.copy(rearLeftWorld);
      this._prevRight.copy(rearRightWorld);

      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.setDrawRange(0, this.activeCount * VERTS_PER_QUAD);
    }
  }

  clear() {
    this.positions.fill(0);
    this.writeIndex = 0;
    this.activeCount = 0;
    this.hasPrev = false;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.setDrawRange(0, 0);
  }
}
