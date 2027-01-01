import * as THREE from "three";

const geometries = new Map<string, THREE.BufferGeometry>();

export function markSharedGpu<T extends THREE.BufferGeometry>(geometry: T): T {
  geometry.userData.sharedGpu = true;
  return geometry;
}

export function sharedGeometry<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  const hit = geometries.get(key);
  if (hit) return hit as T;
  const geometry = markSharedGpu(make());
  geometries.set(key, geometry);
  return geometry;
}

export function isSharedGpuResource(resource: { userData?: { sharedGpu?: boolean; shared?: boolean } } | null | undefined): boolean {
  return Boolean(resource?.userData?.sharedGpu || resource?.userData?.shared);
}

export function disposeOwnedGeometry(geometry: THREE.BufferGeometry | undefined): void {
  if (!geometry || isSharedGpuResource(geometry)) return;
  geometry.dispose();
}

export function disposeOwnedMaterial(material: THREE.Material | undefined): void {
  if (!material || isSharedGpuResource(material)) return;
  material.dispose();
}

export const UNIT_BOX = sharedGeometry("unit-box", () => new THREE.BoxGeometry(1, 1, 1));
export const UNIT_CYLINDER_8 = sharedGeometry("unit-cyl-8", () => new THREE.CylinderGeometry(1, 1, 1, 8));

const scratchObject = new THREE.Object3D();
const scratchMatrix = new THREE.Matrix4();

export function writeInstance(
  mesh: THREE.InstancedMesh,
  index: number,
  position: THREE.Vector3 | { x: number; y: number; z: number },
  rotationY: number,
  scale: { x: number; y: number; z: number },
  rotationX = 0,
  rotationZ = 0,
): void {
  scratchObject.position.set(position.x, position.y, position.z);
  scratchObject.rotation.set(rotationX, rotationY, rotationZ);
  scratchObject.scale.set(scale.x, scale.y, scale.z);
  scratchObject.updateMatrix();
  mesh.setMatrixAt(index, scratchObject.matrix);
}

export function hideInstance(mesh: THREE.InstancedMesh, index: number): void {
  scratchMatrix.makeScale(0, 0, 0);
  mesh.setMatrixAt(index, scratchMatrix);
}

export function finishInstances(mesh: THREE.InstancedMesh): void {
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  mesh.userData.visualOnly = true;
}
