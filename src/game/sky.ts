import * as THREE from "three";

export type SkyStyle = "sun" | "sea" | "nebula" | "meadow";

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
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShade;
  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y * 1.7, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.48, h));
    vec3 sun = normalize(uSun);
    float d = max(dot(dir, sun), 0.0);
    col += vec3(1.0, 0.96, 0.82) * pow(d, 480.0) * 4.2;
    col += vec3(1.0, 0.68, 0.32) * pow(d, 56.0) * 0.05;
    float band = sin(dir.x * 6.4 + uTime * 0.035) * sin(dir.z * 4.8 - uTime * 0.028);
    float wisps = sin(dir.x * 13.0 - dir.z * 9.0 + uTime * 0.02) * 0.35;
    float puff = smoothstep(0.18, 0.82, band + wisps) * smoothstep(0.06, 0.38, dir.y) * uClouds;
    vec3 cloudLit = uCloudLit;
    vec3 cloudShade = uCloudShade;
    col = mix(col, mix(cloudShade, cloudLit, smoothstep(0.12, 0.55, dir.y)), puff * 0.62);
    col += vec3(1.0, 0.92, 0.78) * pow(d, 18.0) * 0.08;
    float twinkle = fract(sin(dot(floor(dir * 180.0), vec3(12.9, 78.2, 37.7))) * 43758.5);
    float star = step(0.992, twinkle) * uStars * smoothstep(0.05, 0.4, dir.y);
    col += vec3(0.85, 0.9, 1.0) * star;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function palette(style: SkyStyle): {
  zenith: number;
  horizon: number;
  sun: THREE.Vector3;
  stars: number;
  clouds: number;
  cloudLit: number;
  cloudShade: number;
  puff: number;
  puffShade: number;
} {
  if (style === "sea") {
    return { zenith: 0x1f78c8, horizon: 0xbfe8ff, sun: new THREE.Vector3(0.35, 0.52, 0.2), stars: 0, clouds: 1, cloudLit: 0xffffff, cloudShade: 0xc9e2f5, puff: 0xffffff, puffShade: 0xc9e2f5 };
  }
  if (style === "meadow") {
    return { zenith: 0x1a75d1, horizon: 0x8fd3f4, sun: new THREE.Vector3(0.38, 0.7, 0.18), stars: 0, clouds: 1, cloudLit: 0xffffff, cloudShade: 0xc9e2f5, puff: 0xffffff, puffShade: 0xc9e2f5 };
  }
  if (style === "nebula") {
    return { zenith: 0x0b0f1a, horizon: 0x1f2a3e, sun: new THREE.Vector3(-0.2, 0.22, 0.4), stars: 1, clouds: 0.18, cloudLit: 0x2c3e55, cloudShade: 0x3d4e66, puff: 0x2c3e55, puffShade: 0x3d4e66 };
  }
  return { zenith: 0x2ea1d4, horizon: 0xfce3b6, sun: new THREE.Vector3(0.42, 0.68, 0.16), stars: 0, clouds: 0.92, cloudLit: 0xfff8e7, cloudShade: 0xe8c9a1, puff: 0xfff8e7, puffShade: 0xe8c9a1 };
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
    uCloudLit: { value: new THREE.Color(look.cloudLit) },
    uCloudShade: { value: new THREE.Color(look.cloudShade) },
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

  const clouds: THREE.Object3D[] = [];
  const cloudBases: THREE.Vector3[] = [];
  if (look.clouds > 0.2) {
    const puffMat = new THREE.MeshStandardMaterial({
      color: look.puff,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: look.puffShade,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 16; i += 1) {
      const cluster = new THREE.Group();
      const angle = (i / 16) * Math.PI * 2 + (i % 3) * 0.18;
      const dist = radius * (0.26 + (i % 5) * 0.05);
      cluster.position.set(Math.cos(angle) * dist, 78 + (i % 5) * 16, Math.sin(angle) * dist);
      const scale = 9 + (i % 4) * 3.5;
      const parts = [
        { x: 0, y: 0.2, z: 0, s: 1, shade: false },
        { x: 0.85, y: 0.05, z: 0.2, s: 0.72, shade: false },
        { x: -0.78, y: 0.08, z: -0.15, s: 0.66, shade: false },
        { x: 0.15, y: -0.28, z: 0.1, s: 0.8, shade: true },
      ];
      for (const part of parts) {
        const puff = new THREE.Mesh(puffGeo, part.shade ? shadeMat : puffMat);
        puff.position.set(part.x * scale, part.y * scale, part.z * scale);
        puff.scale.set(scale * part.s * 1.35, scale * part.s * 0.62, scale * part.s);
        cluster.add(puff);
      }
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
