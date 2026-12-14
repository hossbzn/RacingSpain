import * as THREE from 'three';

const MAX_QUADS = 1280;
const VERTS_PER_QUAD = 6;
const MIN_SEGMENT_DIST = 0.4;
const MAX_SEGMENT_DIST = 6.0;
const SKID_WIDTH = 0.34;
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
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'TireSkidmarks';
    this.mesh.frustumCulled = false;

    this.writeIndex = 0;
    this.activeCount = 0;
    this.hasPrevFront = false;
    this.hasPrevRear = false;

    this._prevFL = new THREE.Vector3();
    this._prevFR = new THREE.Vector3();
    this._prevRL = new THREE.Vector3();
    this._prevRR = new THREE.Vector3();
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

    pos[base + 0] = p0x; pos[base + 1] = p0y; pos[base + 2] = p0z;
    pos[base + 3] = p1x; pos[base + 4] = p1y; pos[base + 5] = p1z;
    pos[base + 6] = p2x; pos[base + 7] = p2y; pos[base + 8] = p2z;

    pos[base + 9] = p1x; pos[base + 10] = p1y; pos[base + 11] = p1z;
    pos[base + 12] = p3x; pos[base + 13] = p3y; pos[base + 14] = p3z;
    pos[base + 15] = p2x; pos[base + 16] = p2y; pos[base + 17] = p2z;

    this.writeIndex = (this.writeIndex + 1) % MAX_QUADS;
    if (this.activeCount < MAX_QUADS) {
      this.activeCount++;
    }
  }

  _updatePair(isMarking, hasPrevKey, prevL, prevR, curL, curR, roadUp) {
    if (!isMarking) {
      this[hasPrevKey] = false;
      return false;
    }
    if (!this[hasPrevKey]) {
      prevL.copy(curL);
      prevR.copy(curR);
      this[hasPrevKey] = true;
      return false;
    }
    const distL = prevL.distanceTo(curL);
    const distR = prevR.distanceTo(curR);
    if (distL > MAX_SEGMENT_DIST || distR > MAX_SEGMENT_DIST) {
      prevL.copy(curL);
      prevR.copy(curR);
      return false;
    }
    if (distL >= MIN_SEGMENT_DIST || distR >= MIN_SEGMENT_DIST) {
      this._appendQuad(prevL, curL, roadUp);
      this._appendQuad(prevR, curR, roadUp);
      prevL.copy(curL);
      prevR.copy(curR);
      return true;
    }
    return false;
  }

  updateAxles(frontMark, rearMark, flWorld, frWorld, rlWorld, rrWorld, roadUp) {
    const fChanged = this._updatePair(frontMark, 'hasPrevFront', this._prevFL, this._prevFR, flWorld, frWorld, roadUp);
    const rChanged = this._updatePair(rearMark, 'hasPrevRear', this._prevRL, this._prevRR, rlWorld, rrWorld, roadUp);
    if (fChanged || rChanged) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.setDrawRange(0, this.activeCount * VERTS_PER_QUAD);
    }
  }

  update(isMarking, rearLeftWorld, rearRightWorld, roadUp) {
    const changed = this._updatePair(
      isMarking,
      'hasPrevRear',
      this._prevRL,
      this._prevRR,
      rearLeftWorld,
      rearRightWorld,
      roadUp
    );
    if (changed) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.setDrawRange(0, this.activeCount * VERTS_PER_QUAD);
    }
  }

  clear() {
    this.positions.fill(0);
    this.writeIndex = 0;
    this.activeCount = 0;
    this.hasPrevFront = false;
    this.hasPrevRear = false;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.setDrawRange(0, 0);
  }
}
