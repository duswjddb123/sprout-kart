import * as THREE from "three";

export type SkyStyle = "sun" | "sea" | "nebula";

export interface ArcadeSky {
  object: THREE.Group;
  update: (time: number) => void;
  dispose: () => void;
}

const VERT = `
  varying vec3 vDir;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vDir = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FRAG = `
  varying vec3 vDir;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSun;
  uniform float uTime;
  uniform float uStars;
  uniform float uClouds;
  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y * 1.7, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.48, h));
    vec3 sun = normalize(uSun);
    float d = max(dot(dir, sun), 0.0);
    col += vec3(1.0, 0.96, 0.82) * pow(d, 480.0) * 4.2;
    col += vec3(1.0, 0.68, 0.32) * pow(d, 56.0) * 0.05;
    float band = sin(dir.x * 7.0 + uTime * 0.04) * sin(dir.z * 5.5 - uTime * 0.03);
    float puff = smoothstep(0.25, 0.85, band) * smoothstep(0.08, 0.42, dir.y) * uClouds;
    col = mix(col, vec3(1.0, 0.97, 0.93), puff * 0.5);
    float twinkle = fract(sin(dot(floor(dir * 180.0), vec3(12.9, 78.2, 37.7))) * 43758.5);
    float star = step(0.992, twinkle) * uStars * smoothstep(0.05, 0.4, dir.y);
    col += vec3(0.85, 0.9, 1.0) * star;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function palette(style: SkyStyle): { zenith: number; horizon: number; sun: THREE.Vector3; stars: number; clouds: number } {
  if (style === "sea") {
    return { zenith: 0x2f8fd4, horizon: 0xc9ecff, sun: new THREE.Vector3(0.35, 0.45, 0.2), stars: 0, clouds: 1 };
  }
  if (style === "nebula") {
    return { zenith: 0x140824, horizon: 0x5a3d78, sun: new THREE.Vector3(-0.2, 0.18, 0.4), stars: 1, clouds: 0.15 };
  }
  return { zenith: 0x2ec4ea, horizon: 0xffb15a, sun: new THREE.Vector3(0.45, 0.72, 0.12), stars: 0, clouds: 0.85 };
}

export function createArcadeSky(style: SkyStyle, radius: number): ArcadeSky {
  const group = new THREE.Group();
  const look = palette(style);
  const uniforms = {
    uZenith: { value: new THREE.Color(look.zenith) },
    uHorizon: { value: new THREE.Color(look.horizon) },
    uSun: { value: look.sun },
    uTime: { value: 0 },
    uStars: { value: look.stars },
    uClouds: { value: look.clouds },
  };
  const domeMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 24), domeMat);
  group.add(dome);

  const clouds: THREE.Mesh[] = [];
  const cloudBases: THREE.Vector3[] = [];
  if (look.clouds > 0.2) {
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xfff8f2,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 14; i += 1) {
      const cluster = new THREE.Mesh(puffGeo, puffMat);
      const angle = (i / 14) * Math.PI * 2;
      const dist = radius * (0.28 + (i % 4) * 0.06);
      cluster.position.set(Math.cos(angle) * dist, 70 + (i % 5) * 16, Math.sin(angle) * dist);
      const scale = 14 + (i % 3) * 8;
      cluster.scale.set(scale * 1.6, scale * 0.7, scale);
      group.add(cluster);
      clouds.push(cluster);
      cloudBases.push(cluster.position.clone());
    }
  }

  if (look.stars > 0) {
    const shells = [
      { count: 420, size: 1.4, color: 0xd7e4ff },
      { count: 160, size: 2.6, color: 0xfff6ea },
      { count: 48, size: 4.4, color: 0xffffff },
    ];
    for (const shell of shells) {
      const positions = new Float32Array(shell.count * 3);
      for (let i = 0; i < shell.count; i += 1) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);
        const r = radius * (0.78 + Math.random() * 0.12);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) * 0.72 + 20;
        positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const material = new THREE.PointsMaterial({
        color: shell.color,
        size: shell.size,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      group.add(new THREE.Points(geometry, material));
    }
    const planet = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(26, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xc9b6ff, emissive: 0x6a4ad4, emissiveIntensity: 0.45, roughness: 0.4 }),
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(38, 3.2, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0xffe1a8, emissive: 0xffc56a, emissiveIntensity: 0.35, roughness: 0.45 }),
    );
    ring.rotation.x = Math.PI / 2.4;
    planet.add(body, ring);
    planet.position.set(radius * 0.42, radius * 0.28, -radius * 0.2);
    group.add(planet);
  }

  return {
    object: group,
    update(time: number) {
      uniforms.uTime.value = time;
      clouds.forEach((cloud, index) => {
        const base = cloudBases[index];
        if (!base) return;
        cloud.position.x = base.x + Math.sin(time * 0.08 + index) * 14;
        cloud.position.z = base.z + Math.cos(time * 0.06 + index) * 10;
      });
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          geometries.add(mesh.geometry);
          const material = mesh.material;
          if (Array.isArray(material)) material.forEach((item) => materials.add(item));
          else materials.add(material);
        }
        const points = obj as THREE.Points;
        if (points.isPoints) {
          geometries.add(points.geometry);
          const material = points.material;
          if (Array.isArray(material)) material.forEach((item) => materials.add(item));
          else materials.add(material);
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    },
  };
}
