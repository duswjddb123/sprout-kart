import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const CELL_M = 160;

function materialKey(material: THREE.Material): string | null {
  const std = material as THREE.MeshStandardMaterial;
  if (material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return null;
  if (material.transparent) return null;
  if (std.isMeshStandardMaterial) {
    if ((material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) return null;
    if (std.normalMap || std.alphaMap || std.aoMap || std.lightMap || std.envMap || std.metalnessMap || std.displacementMap) return null;
    return [
      "std", std.color.r, std.color.g, std.color.b, std.emissive.r, std.emissive.g, std.emissive.b, std.emissiveIntensity, std.roughness, std.metalness,
      std.map?.uuid ?? "", std.roughnessMap?.uuid ?? "", std.bumpMap?.uuid ?? "", std.bumpScale, std.emissiveMap?.uuid ?? "",
      std.side, std.flatShading, std.vertexColors, std.polygonOffset, std.polygonOffsetFactor, std.polygonOffsetUnits,
      std.envMapIntensity, std.depthWrite, std.depthTest, std.fog, std.toneMapped, std.alphaTest, std.wireframe,
    ].join("|");
  }
  const basic = material as THREE.MeshBasicMaterial;
  if (basic.isMeshBasicMaterial) {
    if (basic.alphaMap || basic.envMap || basic.aoMap || basic.lightMap || basic.specularMap) return null;
    return [
      "basic", basic.color.r, basic.color.g, basic.color.b, basic.map?.uuid ?? "", basic.side, basic.vertexColors,
      basic.polygonOffset, basic.polygonOffsetFactor, basic.polygonOffsetUnits,
      basic.depthWrite, basic.depthTest, basic.fog, basic.toneMapped, basic.alphaTest, basic.wireframe,
    ].join("|");
  }
  return null;
}

function geometryKey(geometry: THREE.BufferGeometry): string {
  const params = (geometry as THREE.BoxGeometry).parameters;
  return params ? `${geometry.type}${JSON.stringify(params)}` : geometry.uuid;
}

function normalized(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, withUv: boolean): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  out.setAttribute("position", source.getAttribute("position").clone());
  if (source.getAttribute("normal")) out.setAttribute("normal", source.getAttribute("normal").clone());
  else out.computeVertexNormals();
  if (withUv) {
    const uv = source.getAttribute("uv");
    out.setAttribute("uv", uv ? uv.clone() : new THREE.Float32BufferAttribute(new Float32Array(source.getAttribute("position").count * 2), 2));
  }
  if (source !== geometry) source.dispose();
  out.applyMatrix4(matrix);
  return out;
}

/**
 * Collapses static meshes that share a material into one InstancedMesh or merged mesh per spatial cell.
 * Only meshes passed in `candidates` are touched, so animated or toggled objects stay intact.
 */
export function batchStaticMeshes(
  root: THREE.Object3D,
  candidates: Iterable<THREE.Object3D>,
  keep: (geometry: THREE.BufferGeometry) => void,
  exclude: ReadonlySet<THREE.Object3D> = new Set(),
): number {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map<string, { material: THREE.Material; items: { mesh: THREE.Mesh; matrix: THREE.Matrix4 }[] }>();
  const center = new THREE.Vector3();
  const visit = (obj: THREE.Object3D): void => {
    if (exclude.has(obj)) return;
    if (!obj.visible && !obj.userData.pitHubInterior) return;
    const flags = obj.userData;
    if (flags.spentPitBarrier || flags.pitEntryGuide || flags.icePitGuide || flags.portalDisk || flags.portalTunnel || flags.pitCinemaHide || flags.yBillboard || flags.pitBanner || flags.hubFence) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(mesh.material) && mesh.children.length === 0 && mesh.frustumCulled) {
      const geometry = mesh.geometry;
      const attrs = Object.keys(geometry.attributes);
      const simple = attrs.every((name) => name === "position" || name === "normal" || name === "uv") && geometry.morphAttributes.position === undefined;
      const key = simple && !mesh.userData.yBillboard && !mesh.userData.pitCinemaHide && !mesh.userData.loopOccluder ? materialKey(mesh.material) : null;
      if (key) {
        const matrix = new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld);
        if (matrix.determinant() > 0) {
          if (!geometry.boundingSphere) geometry.computeBoundingSphere();
          center.copy(geometry.boundingSphere!.center).applyMatrix4(matrix);
          const cell = `${Math.floor(center.x / CELL_M)},${Math.floor(center.z / CELL_M)}`;
          const full = `${key}|${mesh.castShadow}|${mesh.receiveShadow}|${mesh.renderOrder}|${cell}`;
          let group = groups.get(full);
          if (!group) {
            group = { material: mesh.material, items: [] };
            groups.set(full, group);
          }
          group.items.push({ mesh, matrix });
        }
      }
    }
    for (const child of obj.children) visit(child);
  };
  for (const candidate of candidates) visit(candidate);

  let saved = 0;
  for (const { material, items } of groups.values()) {
    if (items.length < 2) continue;
    const first = items[0].mesh;
    const firstGeo = geometryKey(first.geometry);
    let batch: THREE.Mesh;
    if (items.every((item) => geometryKey(item.mesh.geometry) === firstGeo)) {
      const instanced = new THREE.InstancedMesh(first.geometry, material, items.length);
      items.forEach((item, index) => instanced.setMatrixAt(index, item.matrix));
      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingSphere();
      batch = instanced;
    } else {
      const withUv = Boolean((material as THREE.MeshStandardMaterial).map || (material as THREE.MeshStandardMaterial).bumpMap || (material as THREE.MeshStandardMaterial).roughnessMap || (material as THREE.MeshStandardMaterial).emissiveMap);
      const parts = items.map((item) => normalized(item.mesh.geometry, item.matrix, withUv));
      const geometry = mergeGeometries(parts);
      parts.forEach((part) => part.dispose());
      if (!geometry) continue;
      geometry.computeBoundingSphere();
      keep(geometry);
      batch = new THREE.Mesh(geometry, material);
    }
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.renderOrder = first.renderOrder;
    batch.userData.staticBatch = true;
    batch.userData.pitForkKeep = true;
    batch.matrixAutoUpdate = false;
    batch.updateMatrix();
    for (const item of items) item.mesh.removeFromParent();
    root.add(batch);
    saved += items.length - 1;
  }
  return saved;
}
