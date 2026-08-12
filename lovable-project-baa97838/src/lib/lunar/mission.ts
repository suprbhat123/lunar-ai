import * as THREE from "three";
import gsap from "gsap";

export type Telemetry = {
  altitude: number;
  vSpeed: number;
  hSpeed: number;
  fuel: number;
  range: number;
  met: number;
  signal: number;
  temp: number;
  status: string;
  phase: number;
  progress: number;
  landed: boolean;
  scanning: boolean;
  lat: number;
  lon: number;
  scans: { id: number; label: string; kind: string; x: number; y: number }[];
};

export const PHASES = [
  "Orbital approach",
  "Descent initiation",
  "Attitude correction",
  "Powered descent",
  "Landing gear deployment",
  "Final braking",
  "Touchdown",
  "Dust dispersion",
  "Surface stabilization",
  "Scientific scanning",
];

const PHASE_BOUNDS = [0, 0.1, 0.18, 0.28, 0.48, 0.58, 0.78, 0.84, 0.9, 0.96, 1];
const DURATION = 52; // seconds of mission animation

export type CameraMode = "chase" | "orbit" | "ground" | "top";

const rd = (a: Float32Array, i: number): number => a[i] ?? 0;

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function smoothNoise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}
function fbm(x: number, y: number) {
  let amp = 1;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < 5; i++) {
    sum += amp * smoothNoise(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return sum / norm;
}

type Crater = { x: number; z: number; r: number; d: number };

export function createMission(
  container: HTMLElement,
  onTelemetry: (t: Telemetry) => void,
) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060c);
  scene.fog = new THREE.FogExp2(0x05070d, 0.00065);

  const camera = new THREE.PerspectiveCamera(
    50,
    container.clientWidth / container.clientHeight,
    0.1,
    20000,
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  // ---------- lighting ----------
  const sun = new THREE.DirectionalLight(0xfff4e6, 3.1);
  sun.position.set(-260, 190, 160);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera as THREE.OrthographicCamera;
  sc.left = -220;
  sc.right = 220;
  sc.top = 220;
  sc.bottom = -220;
  sc.near = 1;
  sc.far = 900;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x2a3550, 0x0a0a0c, 0.35));
  const earthLight = new THREE.DirectionalLight(0x6d92ff, 0.35);
  earthLight.position.set(320, 120, -420);
  scene.add(earthLight);

  // ---------- stars ----------
  const starCount = 5000;
  const starPos = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const v = new THREE.Vector3().setFromSphericalCoords(
      6000 + Math.random() * 2000,
      Math.acos(2 * Math.random() - 1),
      Math.random() * Math.PI * 2,
    );
    starPos.set([v.x, Math.abs(v.y) * 0.9 + 40, v.z], i * 3);
    starSize[i] = Math.random() * 12 + 4;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("size", new THREE.BufferAttribute(starSize, 1));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xdfe7ff, size: 9, sizeAttenuation: true, transparent: true, opacity: 0.9 }),
  );
  scene.add(stars);

  // ---------- earth ----------
  const earth = new THREE.Group();
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x2b5fa8, roughness: 0.85, metalness: 0 });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 48), earthMat);
  earth.add(earthMesh);
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(152.5, 40, 40),
    new THREE.MeshStandardMaterial({ color: 0xdfe9f5, transparent: true, opacity: 0.22, roughness: 1 }),
  );
  earth.add(clouds);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(168, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0x5f8bd8, transparent: true, opacity: 0.09, side: THREE.BackSide }),
  );
  earth.add(halo);
  earth.position.set(900, 620, -2600);
  scene.add(earth);

  // ---------- lunar terrain ----------
  const craters: Crater[] = [];
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 40 + Math.random() * 640;
    craters.push({
      x: Math.cos(a) * d,
      z: Math.sin(a) * d,
      r: 12 + Math.random() * 60,
      d: 1.5 + Math.random() * 6,
    });
  }
  // keep landing pad clear
  const PAD = new THREE.Vector3(0, 0, 0);

  function heightAt(x: number, z: number) {
    let h = (fbm(x * 0.006 + 10, z * 0.006 - 4) - 0.5) * 22;
    h += (fbm(x * 0.03, z * 0.03) - 0.5) * 3.2;
    for (const c of craters) {
      const dx = x - c.x;
      const dz = z - c.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < c.r * 1.5) {
        const t = dist / c.r;
        if (t < 1) h -= c.d * (1 - t * t) * 1.4;
        else h += c.d * 0.5 * (1 - (t - 1) / 0.5);
      }
    }
    const padD = Math.sqrt(x * x + z * z);
    if (padD < 40) h *= Math.min(1, Math.max(0, (padD - 12) / 28)) * 0.25;
    return h;
  }

  const SIZE = 1800;
  const SEG = 260;
  const terrainGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes['position'] as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x9a958d,
    roughness: 1,
    metalness: 0,
    flatShading: false,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // scattered boulders
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7d786f, roughness: 1 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 420);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const rockPoints: THREE.Vector3[] = [];
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 18 + Math.random() * 700;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const y = heightAt(x, z);
    const s = 0.5 + Math.random() * 3.2;
    dummy.position.set(x, y + s * 0.4, z);
    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    dummy.scale.set(s, s * (0.6 + Math.random() * 0.5), s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    if (d < 220) rockPoints.push(new THREE.Vector3(x, y, z));
  }
  scene.add(rocks);

  // landing pad marker ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(11, 12.6, 64),
    new THREE.MeshBasicMaterial({ color: 0x76d3ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(PAD.x, heightAt(PAD.x, PAD.z) + 0.25, PAD.z);
  scene.add(ring);

  // ---------- spacecraft ----------
  const craft = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.42, metalness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.35, metalness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.6, metalness: 0.5 });

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 3.2, 8), bodyMat);
  hull.castShadow = true;
  craft.add(hull);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.1, 0.9, 8), goldMat);
  skirt.position.y = -1.8;
  skirt.castShadow = true;
  craft.add(skirt);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 1.2, 8), darkMat);
  deck.position.y = 2.1;
  deck.castShadow = true;
  craft.add(deck);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat);
  dish.position.set(1.6, 2.9, 0);
  dish.rotation.z = -0.7;
  craft.add(dish);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), darkMat);
  mast.position.set(-1.2, 3.2, 0.4);
  craft.add(mast);

  // solar panels
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x1b2a52, roughness: 0.25, metalness: 0.7 });
  const panels: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    const p = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 2.2), panelMat);
    p.position.x = s * 3.6;
    p.castShadow = true;
    arm.add(p);
    craft.add(arm);
    panels.push(arm);
  }

  // legs
  const legs: { group: THREE.Group; strut: THREE.Mesh }[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.rotation.y = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 6), bodyMat);
    strut.position.set(0, -1.5, 1.4);
    strut.rotation.x = 0.35;
    strut.castShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.75, 0.22, 12), darkMat);
    foot.position.set(0, -1.75, 0.65);
    strut.add(foot);
    const holder = new THREE.Group();
    holder.position.set(0, -1.2, 0);
    holder.add(strut);
    g.add(holder);
    craft.add(g);
    legs.push({ group: holder, strut });
  }
  const legState = { deploy: 0 };
  function applyLegs() {
    const t = legState.deploy;
    for (const l of legs) {
      l.strut.rotation.x = 0.05 + t * 0.62;
      l.strut.position.z = 0.35 + t * 1.5;
      l.strut.position.y = -1.2 - t * 0.5;
    }
  }
  applyLegs();

  // engine glow + thruster
  const engineGlow = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 6, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x9fd4ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  engineGlow.position.y = -5.2;
  engineGlow.rotation.x = Math.PI;
  craft.add(engineGlow);
  const engineCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xdff0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  engineCore.position.y = -2.4;
  craft.add(engineCore);
  const engineLight = new THREE.PointLight(0x8fc6ff, 0, 90, 2);
  engineLight.position.y = -3.5;
  craft.add(engineLight);

  // RCS thrusters
  const rcs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 1.4, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    const a = (i / 4) * Math.PI * 2;
    m.position.set(Math.cos(a) * 2.3, 0.9, Math.sin(a) * 2.3);
    m.rotation.z = Math.cos(a) * -1.57;
    m.rotation.x = Math.sin(a) * 1.57;
    craft.add(m);
    rcs.push(m);
  }
  scene.add(craft);

  // ---------- exhaust particles ----------
  const EX = 300;
  const exPos = new Float32Array(EX * 3);
  const exVel = new Float32Array(EX * 3);
  const exLife = new Float32Array(EX);
  const exGeo = new THREE.BufferGeometry();
  exGeo.setAttribute("position", new THREE.BufferAttribute(exPos, 3));
  const exhaust = new THREE.Points(
    exGeo,
    new THREE.PointsMaterial({
      color: 0xbfe0ff,
      size: 0.7,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(exhaust);

  // ---------- dust particles ----------
  const DU = 900;
  const duPos = new Float32Array(DU * 3);
  const duVel = new Float32Array(DU * 3);
  const duLife = new Float32Array(DU);
  const duGeo = new THREE.BufferGeometry();
  duGeo.setAttribute("position", new THREE.BufferAttribute(duPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xb9b1a4,
    size: 1.5,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const dust = new THREE.Points(duGeo, dustMat);
  scene.add(dust);

  // ---------- scanning ----------
  const scanBeam = new THREE.Mesh(
    new THREE.ConeGeometry(26, 40, 48, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x66d9ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scanBeam.rotation.x = Math.PI;
  scene.add(scanBeam);
  const scanRing = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 1.4, 64),
    new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0, side: THREE.DoubleSide }),
  );
  scanRing.rotation.x = -Math.PI / 2;
  scene.add(scanRing);

  const markers: THREE.Mesh[] = [];
  const detected: Telemetry["scans"] = [];
  const KINDS = ["Basalt boulder", "Impact crater", "Ilmenite deposit", "Regolith sample", "Anorthosite ridge"];

  // ---------- state ----------
  const state = {
    running: false,
    paused: false,
    t: 0,
    landed: false,
    scanning: false,
    scanT: 0,
    fuel: 100,
    cameraMode: "chase" as CameraMode,
    orbitAngle: 0,
    userAngle: 0,
    userZoom: 1,
  };

  const START = new THREE.Vector3(-520, 240, 420);
  const padY = heightAt(0, 0);
  const TOUCH = new THREE.Vector3(0, padY + 3.05, 0);

  function ease(t: number, p: number) {
    return Math.pow(t, p);
  }

  function craftTargetAt(p: number) {
    // p: 0..1 progress
    const k = p < 0.78 ? p / 0.78 : 1;
    const hEase = 1 - Math.pow(1 - k, 2.6);
    const vEase = 1 - Math.pow(1 - k, 3.4);
    const x = THREE.MathUtils.lerp(START.x, TOUCH.x, hEase);
    const z = THREE.MathUtils.lerp(START.z, TOUCH.z, hEase);
    let y = THREE.MathUtils.lerp(START.y, TOUCH.y, vEase);
    if (p >= 0.78) y = TOUCH.y;
    return new THREE.Vector3(x, y, z);
  }

  function phaseOf(p: number) {
    for (let i = PHASE_BOUNDS.length - 1; i >= 0; i--) {
      if (p >= (PHASE_BOUNDS[i] ?? 0)) return Math.min(i, 9);
    }
    return 0;
  }

  let lastPhase = -1;
  const prevPos = craftTargetAt(0).clone();
  craft.position.copy(prevPos);

  function spawnDust(count: number, strength: number) {
    dustMat.opacity = 0.85;
    for (let i = 0; i < DU; i++) {
      if (rd(duLife, i) > 0 || count-- <= 0) continue;
      const a = Math.random() * Math.PI * 2;
      const r = 2 + Math.random() * 5;
      duPos[i * 3] = craft.position.x + Math.cos(a) * r;
      duPos[i * 3 + 1] = padY + 0.4;
      duPos[i * 3 + 2] = craft.position.z + Math.sin(a) * r;
      const sp = (5 + Math.random() * 16) * strength;
      duVel[i * 3] = Math.cos(a) * sp;
      duVel[i * 3 + 1] = (1.5 + Math.random() * 5) * strength;
      duVel[i * 3 + 2] = Math.sin(a) * sp;
      duLife[i] = 1.6 + Math.random() * 2.6;
    }
  }

  function onPhaseEnter(i: number) {
    if (i === 2) {
      gsap.to(craft.rotation, { x: 0.28, z: -0.18, duration: 2.4, ease: "power2.inOut" });
      gsap.to(rcs.map((r) => r.material), { opacity: 0.9, duration: 0.3, yoyo: true, repeat: 7, ease: "none" });
    }
    if (i === 3) {
      gsap.to(craft.rotation, { x: 0.06, z: 0.04, duration: 3, ease: "power2.inOut" });
      gsap.to(engineGlow.material, { opacity: 0.55, duration: 1.2 });
      gsap.to(engineCore.material, { opacity: 0.9, duration: 1.2 });
      gsap.to(engineLight, { intensity: 220, duration: 1.2 });
    }
    if (i === 4) {
      gsap.to(legState, { deploy: 1, duration: 2.6, ease: "back.out(1.3)", onUpdate: applyLegs });
      gsap.to(panels.map((p) => p.rotation), { z: 0.18, duration: 2, ease: "power2.out" });
    }
    if (i === 5) {
      gsap.to(craft.rotation, { x: 0, z: 0, duration: 2.4, ease: "power2.inOut" });
      gsap.to(engineGlow.material, { opacity: 0.8, duration: 1 });
      gsap.to(engineGlow.scale, { y: 1.35, duration: 1 });
    }
    if (i === 6) {
      state.landed = true;
      gsap.fromTo(craft.position, { y: TOUCH.y + 0.6 }, { y: TOUCH.y, duration: 0.9, ease: "bounce.out" });
      gsap.to(engineGlow.material, { opacity: 0, duration: 1.4 });
      gsap.to(engineCore.material, { opacity: 0, duration: 1.2 });
      gsap.to(engineLight, { intensity: 0, duration: 1.4 });
      spawnDust(700, 1.4);
    }
    if (i === 7) spawnDust(400, 0.9);
    if (i === 9) {
      state.scanning = true;
      gsap.to(scanBeam.material, { opacity: 0.16, duration: 1.6 });
      gsap.to(scanRing.material, { opacity: 0.6, duration: 1.2 });
    }
  }

  function addMarker(p: THREE.Vector3, kind: string) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 2.9, 32),
      new THREE.MeshBasicMaterial({ color: 0x7ce0c0, transparent: true, opacity: 0, side: THREE.DoubleSide }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, heightAt(p.x, p.z) + 0.35, p.z);
    scene.add(m);
    markers.push(m);
    gsap.to(m.material, { opacity: 0.85, duration: 0.6 });
    gsap.fromTo(m.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: 0.8, ease: "back.out(2)" });
    detected.push({
      id: detected.length + 1,
      label: `${kind} ${String(detected.length + 1).padStart(2, "0")}`,
      kind,
      x: p.x,
      y: p.z,
    });
  }

  // ---------- camera ----------
  const camTarget = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  camera.position.set(START.x - 90, START.y + 60, START.z + 120);

  function updateCamera(dt: number) {
    const c = craft.position;
    state.orbitAngle += dt * 0.12;
    const zoom = state.userZoom;
    if (state.cameraMode === "chase") {
      camPos.set(c.x - 34 * zoom, c.y + 16 * zoom, c.z + 40 * zoom);
      camTarget.copy(c);
    } else if (state.cameraMode === "orbit") {
      const a = state.orbitAngle + state.userAngle;
      const rad = (state.landed ? 42 : 90) * zoom;
      camPos.set(c.x + Math.cos(a) * rad, c.y + 22 * zoom, c.z + Math.sin(a) * rad);
      camTarget.copy(c);
    } else if (state.cameraMode === "ground") {
      camPos.set(38, padY + 6, 34);
      camTarget.copy(c);
    } else {
      camPos.set(c.x + 1, c.y + 95 * zoom, c.z + 1);
      camTarget.copy(c);
    }
    camera.position.lerp(camPos, 1 - Math.pow(0.001, dt));
    camera.lookAt(camTarget);
  }

  // ---------- loop ----------
  let raf = 0;
  const clock = new THREE.Clock();
  let telAcc = 0;

  function emit(alt: number, vs: number, hs: number, range: number, p: number) {
    onTelemetry({
      altitude: alt,
      vSpeed: vs,
      hSpeed: hs,
      fuel: state.fuel,
      range,
      met: state.t,
      signal: THREE.MathUtils.clamp(96 - alt * 0.02 + Math.sin(state.t * 2.3) * 2.5, 62, 100),
      temp: -18 + Math.sin(state.t * 0.7) * 4 + (state.landed ? 22 : 0),
      status: state.scanning ? "SCANNING" : state.landed ? "LANDED" : state.running ? "DESCENDING" : "STANDBY",
      phase: phaseOf(p),
      progress: p,
      landed: state.landed,
      scanning: state.scanning,
      lat: -3.01 + craft.position.z * 0.0009,
      lon: 23.47 + craft.position.x * 0.0009,
      scans: [...detected],
    });
  }

  function tick() {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (state.running && !state.paused) state.t += dt;
    const p = Math.min(state.t / DURATION, 1);

    if (state.running && !state.paused) {
      const target = craftTargetAt(p);
      const dpos = target.clone().sub(craft.position);
      craft.position.copy(target);
      const vs = -dpos.y / dt;
      const hs = Math.sqrt(dpos.x * dpos.x + dpos.z * dpos.z) / dt;
      (state as any).vs = vs;
      (state as any).hs = hs;

      const ph = phaseOf(p);
      if (ph !== lastPhase) {
        lastPhase = ph;
        onPhaseEnter(ph);
      }

      if (!state.landed) {
        state.fuel = Math.max(12, 100 - p * 74);
        craft.rotation.y += dt * (0.5 - p * 0.45);
      } else {
        craft.rotation.y += dt * 0.02;
      }

      if (p >= 1 && !state.scanning) {
        lastPhase = 9;
        onPhaseEnter(9);
      }
    }

    // exhaust
    const thrust = (engineGlow.material as THREE.MeshBasicMaterial).opacity;
    if (thrust > 0.05) {
      for (let i = 0; i < EX; i++) {
        if (rd(exLife, i) <= 0) {
          if (Math.random() > 0.35) continue;
          exPos[i * 3] = craft.position.x + (Math.random() - 0.5) * 1.2;
          exPos[i * 3 + 1] = craft.position.y - 2.4;
          exPos[i * 3 + 2] = craft.position.z + (Math.random() - 0.5) * 1.2;
          exVel[i * 3] = (Math.random() - 0.5) * 4;
          exVel[i * 3 + 1] = -18 - Math.random() * 14;
          exVel[i * 3 + 2] = (Math.random() - 0.5) * 4;
          exLife[i] = 0.5 + Math.random() * 0.5;
        }
      }
    }
    for (let i = 0; i < EX; i++) {
      if (rd(exLife, i) > 0) {
        exLife[i] = rd(exLife, i) - dt;
        exPos[i * 3] = rd(exPos, i * 3) + rd(exVel, i * 3) * dt;
        exPos[i * 3 + 1] = rd(exPos, i * 3 + 1) + rd(exVel, i * 3 + 1) * dt;
        exPos[i * 3 + 2] = rd(exPos, i * 3 + 2) + rd(exVel, i * 3 + 2) * dt;
      } else {
        exPos[i * 3 + 1] = -9999;
      }
    }
    (exGeo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
    (exhaust.material as THREE.PointsMaterial).opacity = 0.2 + thrust * 0.6;

    // hover dust when close to ground with thrust
    if (thrust > 0.3 && craft.position.y - padY < 40) spawnDust(6, 0.5);

    let dustAlive = 0;
    for (let i = 0; i < DU; i++) {
      if (rd(duLife, i) > 0) {
        dustAlive++;
        duLife[i] = rd(duLife, i) - dt;
        duVel[i * 3 + 1] = rd(duVel, i * 3 + 1) - 1.62 * dt;
        duVel[i * 3] = rd(duVel, i * 3) * (1 - 0.35 * dt);
        duVel[i * 3 + 2] = rd(duVel, i * 3 + 2) * (1 - 0.35 * dt);
        duPos[i * 3] = rd(duPos, i * 3) + rd(duVel, i * 3) * dt;
        duPos[i * 3 + 1] = rd(duPos, i * 3 + 1) + rd(duVel, i * 3 + 1) * dt;
        duPos[i * 3 + 2] = rd(duPos, i * 3 + 2) + rd(duVel, i * 3 + 2) * dt;
        if (rd(duPos, i * 3 + 1) < padY + 0.1) duLife[i] = 0;
      } else {
        duPos[i * 3 + 1] = -9999;
      }
    }
    (duGeo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
    dustMat.opacity = dustAlive > 0 ? 0.7 : 0;

    // scanning
    if (state.scanning && !state.paused) {
      state.scanT += dt;
      const r = 6 + ((state.scanT * 9) % 30);
      scanRing.position.set(craft.position.x, padY + 0.4, craft.position.z);
      scanRing.scale.set(r, r, r);
      (scanRing.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - ((state.scanT * 9) % 30) / 30);
      scanBeam.position.set(craft.position.x, padY + 20, craft.position.z);
      scanBeam.rotation.y += dt * 0.6;
      if (detected.length < 6 && state.scanT > detected.length * 2.4 + 1.4) {
        const src = rockPoints[Math.floor(Math.random() * rockPoints.length)] ?? new THREE.Vector3(30, 0, 30);
        addMarker(src, KINDS[detected.length % KINDS.length] ?? 'Regolith sample');
      }
    }

    earth.rotation.y += dt * 0.02;
    ring.material.opacity = 0.3 + Math.sin(state.t * 3) * 0.18;

    updateCamera(dt);
    renderer.render(scene, camera);

    telAcc += dt;
    if (telAcc > 0.1) {
      telAcc = 0;
      const alt = Math.max(0, craft.position.y - padY - 3);
      const range = Math.sqrt(craft.position.x ** 2 + craft.position.z ** 2);
      emit(alt, state.running && !state.paused ? (state as any).vs ?? 0 : 0, state.running && !state.paused ? (state as any).hs ?? 0 : 0, range, p);
    }
  }
  tick();

  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", onResize);

  emit(START.y - padY, 0, 0, Math.hypot(START.x, START.z), 0);

  return {
    start() {
      if (state.running) return;
      state.running = true;
      state.paused = false;
    },
    pause() {
      state.paused = !state.paused;
      return state.paused;
    },
    reset() {
      gsap.killTweensOf("*");
      state.running = false;
      state.paused = false;
      state.t = 0;
      state.landed = false;
      state.scanning = false;
      state.scanT = 0;
      state.fuel = 100;
      lastPhase = -1;
      detected.length = 0;
      markers.forEach((m) => scene.remove(m));
      markers.length = 0;
      legState.deploy = 0;
      applyLegs();
      craft.position.copy(craftTargetAt(0));
      craft.rotation.set(0, 0, 0);
      panels.forEach((pn) => (pn.rotation.z = 0));
      (engineGlow.material as THREE.MeshBasicMaterial).opacity = 0;
      engineGlow.scale.set(1, 1, 1);
      (engineCore.material as THREE.MeshBasicMaterial).opacity = 0;
      engineLight.intensity = 0;
      (scanBeam.material as THREE.MeshBasicMaterial).opacity = 0;
      (scanRing.material as THREE.MeshBasicMaterial).opacity = 0;
      for (let i = 0; i < DU; i++) duLife[i] = 0;
      for (let i = 0; i < EX; i++) exLife[i] = 0;
      camera.position.set(START.x - 90, START.y + 60, START.z + 120);
      emit(START.y - padY, 0, 0, Math.hypot(START.x, START.z), 0);
    },
    setCamera(mode: CameraMode) {
      state.cameraMode = mode;
    },
    nudge(dir: number) {
      state.userAngle += dir * 0.4;
    },
    zoom(f: number) {
      state.userZoom = THREE.MathUtils.clamp(state.userZoom * f, 0.4, 2.4);
    },
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      gsap.killTweensOf("*");
      renderer.dispose();
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
    },
  };
}

export { DURATION };
