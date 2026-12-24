import * as THREE from "three";

export type SkyStyle = "sun" | "sea" | "nebula" | "meadow" | "city" | "moonlit";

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
  uniform float uAurora;
  uniform float uNebula;
  uniform vec3 uAuroraA;
  uniform vec3 uAuroraB;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShade;
  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y * 1.65, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.55, h));
    vec3 sun = normalize(uSun);
    float d = max(dot(dir, sun), 0.0);
    col += vec3(1.0, 0.96, 0.84) * pow(d, 380.0) * 3.6;
    col += vec3(1.0, 0.70, 0.38) * pow(d, 36.0) * 0.14;

    // Ecstatic cosmic nebula swirls (Image 1 & 2)
    if (uNebula > 0.01) {
      float n1 = sin(dir.x * 4.2 + dir.y * 5.4 + uTime * 0.04) * cos(dir.z * 3.8 - dir.y * 3.1 - uTime * 0.03);
      float n2 = sin(dir.x * 9.5 - dir.z * 8.2 + n1 * 2.2 + uTime * 0.05);
      float veil = smoothstep(0.05, 0.88, n1 * 0.55 + n2 * 0.45 + 0.35) * smoothstep(-0.02, 0.42, dir.y);
      vec3 nebCol = mix(uAuroraA, uAuroraB, smoothstep(-0.5, 0.7, n2));
      col += nebCol * veil * uNebula * 0.62;
    }

    // Blazing aurora / cosmic lightning ribbons (Image 2)
    if (uAurora > 0.01) {
      float waveA = sin(dir.x * 7.5 + sin(dir.z * 5.2 + uTime * 0.18) * 1.8 + uTime * 0.12);
      float waveB = cos(dir.z * 11.0 - sin(dir.x * 6.4 - uTime * 0.15) * 1.6 + uTime * 0.09);
      float ribbon = pow(max(0.0, 1.0 - abs(waveA * 0.65 + waveB * 0.35)), 5.5);
      float filament = pow(max(0.0, 1.0 - abs(sin(dir.x * 19.0 + waveB * 2.6 - uTime * 0.24))), 11.0);
      float skyMask = smoothstep(0.02, 0.32, dir.y) * smoothstep(0.98, 0.28, dir.y);
      vec3 aurCol = mix(uAuroraA, uAuroraB, clamp(waveB * 0.5 + 0.5, 0.0, 1.0));
      col += aurCol * ribbon * skyMask * uAurora * 0.95;
      col += mix(aurCol, vec3(1.0, 0.92, 0.98), 0.55) * filament * skyMask * uAurora * 0.85;
    }

    float band = sin(dir.x * 6.4 + uTime * 0.035) * sin(dir.z * 4.8 - uTime * 0.028);
    float wisps = sin(dir.x * 13.0 - dir.z * 9.0 + uTime * 0.02) * 0.35;
    float puff = smoothstep(0.18, 0.82, band + wisps) * smoothstep(0.06, 0.38, dir.y) * uClouds;
    col = mix(col, mix(uCloudShade, uCloudLit, smoothstep(0.12, 0.55, dir.y)), puff * 0.55);
    col += vec3(1.0, 0.90, 0.76) * pow(d, 14.0) * 0.11;
    float twinkle = fract(sin(dot(floor(dir * 210.0), vec3(12.9, 78.2, 37.7))) * 43758.5);
    float pulse = 0.7 + 0.3 * sin(uTime * 2.4 + twinkle * 40.0);
    float star = step(0.989, twinkle) * uStars * pulse * smoothstep(0.03, 0.36, dir.y);
    col += vec3(0.92, 0.95, 1.0) * star * 1.35;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function palette(style: SkyStyle): {
  zenith: number;
  horizon: number;
  sun: THREE.Vector3;
  stars: number;
  clouds: number;
  aurora: number;
  nebula: number;
  auroraA: number;
  auroraB: number;
  cloudLit: number;
  cloudShade: number;
  puff: number;
  puffShade: number;
} {
  if (style === "sea") {
    // Aurora Ice Coast (Image 2: Deep sapphire night-twilight + magenta-crimson & cyan cosmic aurora ribbons)
    return {
      zenith: 0x0b1636,
      horizon: 0x7cc6ec,
      sun: new THREE.Vector3(0.35, 0.34, 0.42),
      stars: 0.95,
      clouds: 0.45,
      aurora: 1.0,
      nebula: 0.75,
      auroraA: 0xff3b8d,
      auroraB: 0x38e8ff,
      cloudLit: 0xffd6f0,
      cloudShade: 0x4b5c96,
      puff: 0xf4e8ff,
      puffShade: 0x6f82b8,
    };
  }
  if (style === "moonlit") {
    return {
      zenith: 0x0d1628,
      horizon: 0x283750,
      sun: new THREE.Vector3(-0.42, 0.48, 0.22),
      stars: 1,
      clouds: 0,
      aurora: 0,
      nebula: 0,
      auroraA: 0x283750,
      auroraB: 0x9dbce8,
      cloudLit: 0x9dbce8,
      cloudShade: 0x1a263c,
      puff: 0x9dbce8,
      puffShade: 0x1a263c,
    };
  }
  if (style === "city") {
    return {
      zenith: 0x6d8eb4,
      horizon: 0xa8bdd6,
      sun: new THREE.Vector3(0.38, 0.58, -0.28),
      stars: 0,
      clouds: 0.42,
      aurora: 0,
      nebula: 0,
      auroraA: 0xa8bdd6,
      auroraB: 0xd7e3f0,
      cloudLit: 0xe8eef5,
      cloudShade: 0x9aadc4,
      puff: 0xe4ebf3,
      puffShade: 0x9aadc4,
    };
  }
  if (style === "meadow") {
    // Sunny Village Hill (STYLE_GUIDE.md: crisp cobalt-blue daytime zenith + soft sky-blue horizon + fluffy white cumulus clouds)
    return {
      zenith: 0x1a75d1,
      horizon: 0x8fd3f4,
      sun: new THREE.Vector3(0.42, 0.64, -0.34),
      stars: 0,
      clouds: 0.76,
      aurora: 0,
      nebula: 0,
      auroraA: 0x8fd3f4,
      auroraB: 0xffffff,
      cloudLit: 0xffffff,
      cloudShade: 0xc9e2f5,
      puff: 0xffffff,
      puffShade: 0xc9e2f5,
    };
  }
  if (style === "nebula") {
    // Crystal Mine cave sky: deep indigo zenith + teal cave horizon
    return {
      zenith: 0x0b1224,
      horizon: 0x1a3a42,
      sun: new THREE.Vector3(-0.18, 0.32, 0.38),
      stars: 0.55,
      clouds: 0.16,
      aurora: 0.28,
      nebula: 0.34,
      auroraA: 0x1f6f78,
      auroraB: 0x38e8ff,
      cloudLit: 0x2c4a52,
      cloudShade: 0x14242c,
      puff: 0x2a454c,
      puffShade: 0x163038,
    };
  }
  // Italian desert golden hour: clear blue zenith + warm apricot horizon
  return {
    zenith: 0x3d8fd4,
    horizon: 0xffc48a,
    sun: new THREE.Vector3(0.48, 0.38, 0.18),
    stars: 0.08,
    clouds: 0.42,
    aurora: 0,
    nebula: 0,
    auroraA: 0xffb070,
    auroraB: 0xffe0a8,
    cloudLit: 0xfff4e4,
    cloudShade: 0xe0b48a,
    puff: 0xfff6ea,
    puffShade: 0xd4a078,
  };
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
    uAurora: { value: look.aurora },
    uNebula: { value: look.nebula },
    uAuroraA: { value: new THREE.Color(look.auroraA) },
    uAuroraB: { value: new THREE.Color(look.auroraB) },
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
    if (style === "meadow") {
      // Giant glowing celestial moon wrapped in sapphire-violet nebula rings (Image 1)
      const moonCore = new THREE.Mesh(
        new THREE.SphereGeometry(54, 28, 22),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4d4).multiplyScalar(1.45), fog: false }),
      );
      const moonHalo = new THREE.Mesh(
        new THREE.SphereGeometry(68, 24, 18),
        new THREE.MeshBasicMaterial({
          color: 0xffd27d,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      const swirlA = new THREE.Mesh(
        new THREE.TorusGeometry(76, 8.5, 10, 40, Math.PI * 1.35),
        new THREE.MeshBasicMaterial({
          color: 0x4f86ff,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      swirlA.rotation.set(0.45, 0.3, -0.5);
      const swirlB = new THREE.Mesh(
        new THREE.TorusGeometry(88, 6.0, 10, 40, Math.PI * 1.15),
        new THREE.MeshBasicMaterial({
          color: 0xb56cff,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      swirlB.rotation.set(-0.35, -0.4, 0.65);
      planet.add(moonCore, moonHalo, swirlA, swirlB);
      planet.position.set(radius * 0.26, radius * 0.38, -radius * 0.48);
      group.add(planet);
    } else if (style === "moonlit") {
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(22, 20, 16),
        new THREE.MeshBasicMaterial({ color: 0xe8eef8, fog: false }),
      );
      const bite = new THREE.Mesh(
        new THREE.SphereGeometry(18.5, 18, 14),
        new THREE.MeshBasicMaterial({ color: 0x0d1628, fog: false }),
      );
      bite.position.set(8.5, 3.2, 6);
      planet.add(moon, bite);
      planet.position.set(radius * 0.28, radius * 0.42, -radius * 0.36);
      group.add(planet);
    } else if (style === "nebula" || style === "sun") {
      const isSun = style === "sun";
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(isSun ? 34 : 28, 22, 16),
        new THREE.MeshStandardMaterial({
          color: isSun ? 0xffe4a0 : 0xc9b6ff,
          emissive: isSun ? 0xff9e3d : 0x7c4dff,
          emissiveIntensity: isSun ? 1.15 : 0.65,
          roughness: 0.35,
        }),
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(isSun ? 48 : 42, 3.4, 8, 32),
        new THREE.MeshBasicMaterial({
          color: isSun ? 0xffd166 : 0x38e8ff,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      ring.rotation.x = Math.PI / 2.35;
      planet.add(body, ring);
      planet.position.set(radius * 0.4, radius * 0.32, isSun ? radius * 0.25 : -radius * 0.24);
      group.add(planet);
    }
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
