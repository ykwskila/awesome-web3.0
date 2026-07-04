import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060a);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(0, 0.3, 7.2);

// Reflections for the aluminum can
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

// The grass world lives far below the space world; the re-entry flash hides the jump
const GO = new THREE.Vector3(0, -1000, 0);
const isSmallScreen = Math.min(window.innerWidth, window.innerHeight) < 700;

// ---------------------------------------------------------------------------
// Canvas-painted can label
// ---------------------------------------------------------------------------
function makeLabelTexture() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');

  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#0b0f0c');
  bg.addColorStop(0.5, '#101812');
  bg.addColorStop(1, '#070a08');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);

  // faint circuit lines
  g.strokeStyle = 'rgba(125,255,63,0.10)';
  g.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    g.beginPath();
    let x = Math.random() * c.width, y = Math.random() * c.height;
    g.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (Math.random() - 0.5) * 340;
      y += (Math.random() - 0.5) * 200;
      g.lineTo(x, y);
    }
    g.stroke();
  }

  // lightning bolt behind the wordmark (drawn twice so it shows on the back too)
  const bolt = (cx) => {
    g.save();
    g.translate(cx, 512);
    g.fillStyle = 'rgba(125,255,63,0.92)';
    g.shadowColor = '#7dff3f';
    g.shadowBlur = 60;
    g.beginPath();
    g.moveTo(60, -330);
    g.lineTo(-90, 40);
    g.lineTo(-5, 40);
    g.lineTo(-60, 330);
    g.lineTo(105, -60);
    g.lineTo(15, -60);
    g.closePath();
    g.fill();
    g.restore();
  };
  bolt(512); bolt(1536);

  // wordmark, front and back of the can
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const word = (cx) => {
    g.save();
    g.font = '900 300px "Archivo Black", "Arial Black", sans-serif';
    g.lineWidth = 10;
    g.strokeStyle = '#eafbe2';
    g.fillStyle = 'rgba(6,10,7,0.55)';
    g.shadowColor = 'rgba(125,255,63,0.8)';
    g.shadowBlur = 34;
    g.fillText('VOLT', cx, 470);
    g.strokeText('VOLT', cx, 470);
    g.shadowBlur = 0;
    g.font = '500 56px "Space Grotesk", sans-serif';
    g.fillStyle = '#bfe8b2';
    const sub = 'E N E R G Y';
    g.fillText(sub, cx, 680);
    g.font = '400 30px "Space Grotesk", sans-serif';
    g.fillStyle = 'rgba(191,232,178,0.55)';
    g.fillText('200MG CAFFEINE — ZERO SUGAR — 473ML', cx, 760);
    g.restore();
  };
  word(512); word(1536);

  // top & bottom trim bands
  g.fillStyle = 'rgba(125,255,63,0.85)';
  g.fillRect(0, 36, c.width, 10);
  g.fillRect(0, c.height - 46, c.width, 10);
  g.fillStyle = 'rgba(234,251,226,0.25)';
  g.fillRect(0, 58, c.width, 2);
  g.fillRect(0, c.height - 60, c.width, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

// ---------------------------------------------------------------------------
// The can
// ---------------------------------------------------------------------------
function buildCan() {
  const can = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: 0xd8dde0, metalness: 1.0, roughness: 0.22, envMapIntensity: 1.4,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 2.1, 96, 1, true),
    new THREE.MeshStandardMaterial({
      map: makeLabelTexture(),
      metalness: 0.62, roughness: 0.3, envMapIntensity: 1.1,
    })
  );
  can.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 0.18, 96, 1, true), metal);
  neck.position.y = 1.14;
  can.add(neck);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.05, 96), metal);
  lid.position.y = 1.255;
  can.add(lid);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.028, 24, 96), metal);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.28;
  can.add(rim);

  // pull tab
  const tab = new THREE.Group();
  const tabRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 12, 40), metal);
  tabRing.rotation.x = Math.PI / 2;
  tabRing.position.set(0.1, 0, 0);
  const tabPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.09), metal);
  tabPlate.position.set(-0.04, 0, 0);
  tab.add(tabRing, tabPlate);
  tab.position.y = 1.29;
  tab.rotation.y = 0.7;
  can.add(tab);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.16, 96, 1, true), metal);
  base.position.y = -1.13;
  can.add(base);

  const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 96), metal);
  baseCap.position.y = -1.2;
  can.add(baseCap);

  return can;
}

const can = buildCan();
scene.add(can);

// ---------------------------------------------------------------------------
// Space: stars, Earth, energy particles
// ---------------------------------------------------------------------------
const spaceGroup = new THREE.Group();
scene.add(spaceGroup);

// round sprite so points render as soft dots, not squares
function makeDotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const dotTex = makeDotTexture();

function buildStars() {
  const N = 2600;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 160 + Math.random() * 340;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    pos[i * 3 + 2] = r * Math.cos(ph);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xdfefff, size: 1.1, sizeAttenuation: true,
    map: dotTex, transparent: true, opacity: 0.95, depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}
const stars = buildStars();
spaceGroup.add(stars);

function makeEarthTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');

  const ocean = g.createLinearGradient(0, 0, 0, c.height);
  ocean.addColorStop(0, '#0d3f7a');
  ocean.addColorStop(0.5, '#155d9e');
  ocean.addColorStop(1, '#0d3f7a');
  g.fillStyle = ocean;
  g.fillRect(0, 0, c.width, c.height);

  // stylized continents: clustered blobs
  const land = ['#2f7d3a', '#3c8f42', '#6e8f3c', '#8a7f45'];
  for (let k = 0; k < 9; k++) {
    const cx = Math.random() * c.width;
    const cy = 80 + Math.random() * (c.height - 160);
    for (let b = 0; b < 34; b++) {
      g.fillStyle = land[(Math.random() * land.length) | 0];
      g.globalAlpha = 0.85;
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * 66;
      g.beginPath();
      g.ellipse(
        (cx + Math.cos(a) * d * 1.7 + c.width) % c.width,
        cy + Math.sin(a) * d,
        12 + Math.random() * 30, 8 + Math.random() * 20,
        Math.random() * Math.PI, 0, Math.PI * 2
      );
      g.fill();
    }
  }
  g.globalAlpha = 1;

  // polar caps
  g.fillStyle = '#e8f4ff';
  g.fillRect(0, 0, c.width, 26);
  g.fillRect(0, c.height - 26, c.width, 26);

  // soft cloud streaks
  g.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 60; i++) {
    const y = Math.random() * c.height;
    g.globalAlpha = 0.12 + Math.random() * 0.22;
    g.beginPath();
    g.ellipse(Math.random() * c.width, y, 40 + Math.random() * 90, 6 + Math.random() * 10, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const EARTH_POS = new THREE.Vector3(0, -13, -58);
const earth = new THREE.Mesh(
  new THREE.SphereGeometry(17, 96, 96),
  new THREE.MeshStandardMaterial({
    map: makeEarthTexture(), roughness: 1, metalness: 0,
    color: 0x9fb4c4, // tone the texture down so it doesn't blow out under bloom
  })
);
earth.position.copy(EARTH_POS);
spaceGroup.add(earth);

// fresnel atmosphere glow
const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(17 * 1.12, 64, 64),
  new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0x5fb7ff) } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vP;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vP = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      varying vec3 vN; varying vec3 vP;
      void main() {
        float f = pow(1.0 + dot(normalize(vP), normalize(vN)), 4.0);
        gl_FragColor = vec4(uColor, f * 0.32);
      }`,
  })
);
atmosphere.position.copy(EARTH_POS);
spaceGroup.add(atmosphere);

// orbiting energy sparks around the can
const SPARKS = 320;
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARKS * 3);
const sparkSeed = [];
for (let i = 0; i < SPARKS; i++) {
  sparkSeed.push({
    r: 1.1 + Math.random() * 2.6,
    a: Math.random() * Math.PI * 2,
    y: (Math.random() - 0.5) * 3.4,
    s: 0.3 + Math.random() * 1.1,
  });
}
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkMat = new THREE.PointsMaterial({
  color: 0x8dffab, size: 0.06, map: dotTex, transparent: true, opacity: 0.9,
  blending: THREE.AdditiveBlending, depthWrite: false,
});
const sparks = new THREE.Points(sparkGeo, sparkMat);
spaceGroup.add(sparks);

// ---------------------------------------------------------------------------
// Space lighting
// ---------------------------------------------------------------------------
const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
keyLight.position.set(5, 8, 6);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7dff3f, 2.4);
rimLight.position.set(-6, 2, -5);
scene.add(rimLight);

const fillLight = new THREE.AmbientLight(0x223344, 0.6);
scene.add(fillLight);

// ---------------------------------------------------------------------------
// Grass world: sky dome, ground, instanced grass, sun
// ---------------------------------------------------------------------------
const grassGroup = new THREE.Group();
grassGroup.position.copy(GO);
scene.add(grassGroup);

const SUN_DIR = new THREE.Vector3(-0.32, 0.30, -1).normalize();

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(700, 32, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSunDir: { value: SUN_DIR } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 zenith = vec3(0.10, 0.34, 0.80);
        vec3 horizon = vec3(0.62, 0.78, 0.92);
        vec3 col = mix(horizon, zenith, pow(h, 0.55));
        float s = clamp(dot(vDir, uSunDir), 0.0, 1.0);
        col += vec3(1.0, 0.92, 0.7) * pow(s, 600.0) * 6.0;  // sun disc
        col += vec3(1.0, 0.85, 0.55) * pow(s, 24.0) * 0.22; // halo
        col += vec3(1.0, 0.78, 0.5) * pow(1.0 - h, 5.0) * 0.12; // warm horizon haze
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
grassGroup.add(sky);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(700, 64),
  new THREE.MeshLambertMaterial({ color: 0x1e5a1c })
);
ground.rotation.x = -Math.PI / 2;
grassGroup.add(ground);

// instanced grass blades with wind sway + custom fog
const GRASS_COUNT = isSmallScreen ? 15000 : 42000;
const FIELD = { x: 46, z0: 40, z1: 250 };

const grassFogColor = new THREE.Color(0x9fc4de);
const grassUniforms = {
  uTime: { value: 0 },
  uBase: { value: new THREE.Color(0x0c3a12) },
  uTip: { value: new THREE.Color(0x8fd44c) },
  uFogColor: { value: grassFogColor },
  uFogNear: { value: 26 },
  uFogFar: { value: 210 },
};

const bladeGeo = new THREE.PlaneGeometry(0.11, 1.5, 1, 3);
bladeGeo.translate(0, 0.75, 0);
const bladeRand = new Float32Array(GRASS_COUNT);

const grassMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: grassUniforms,
  vertexShader: /* glsl */`
    uniform float uTime;
    attribute float aRand;
    varying vec2 vUv;
    varying float vRand;
    varying float vFog;
    void main() {
      vUv = uv;
      vRand = aRand;
      vec3 pos = position;
      pos.x *= 1.0 - uv.y * 0.85; // taper to the tip
      vec4 inst = instanceMatrix * vec4(pos, 1.0);
      float bend = uv.y * uv.y;
      inst.x += sin(uTime * 1.7 + aRand * 6.28 + inst.x * 0.32 + inst.z * 0.21) * bend * 0.38;
      inst.z += cos(uTime * 1.3 + aRand * 9.4 + inst.x * 0.18) * bend * 0.2;
      vec4 mv = viewMatrix * modelMatrix * inst;
      vFog = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uBase;
    uniform vec3 uTip;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    varying vec2 vUv;
    varying float vRand;
    varying float vFog;
    void main() {
      vec3 col = mix(uBase, uTip, vUv.y);
      col *= 0.8 + vRand * 0.4;
      col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, vFog));
      gl_FragColor = vec4(col, 1.0);
    }`,
});

const grass = new THREE.InstancedMesh(bladeGeo, grassMat, GRASS_COUNT);
{
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let i = 0; i < GRASS_COUNT; i++) {
    // keep a clearing around the can's landing spot at (0, 60)
    do {
      p.set(
        (Math.random() * 2 - 1) * FIELD.x,
        0,
        FIELD.z0 + Math.random() * (FIELD.z1 - FIELD.z0)
      );
    } while (p.x * p.x + (p.z - 60) * (p.z - 60) < 2.8 * 2.8);
    e.set((Math.random() - 0.5) * 0.28, Math.random() * Math.PI, (Math.random() - 0.5) * 0.28);
    q.setFromEuler(e);
    const h = 0.55 + Math.random() * 0.9;
    s.set(1, h, 1);
    m.compose(p, q, s);
    grass.setMatrixAt(i, m);
    bladeRand[i] = Math.random();
  }
  grass.instanceMatrix.needsUpdate = true;
}
bladeGeo.setAttribute('aRand', new THREE.InstancedBufferAttribute(bladeRand, 1));
grass.frustumCulled = false;
grassGroup.add(grass);

// grass-world lighting (only lights the ground + can once we're down there)
const sunLight = new THREE.DirectionalLight(0xfff2d0, 0);
sunLight.position.copy(GO).add(SUN_DIR.clone().multiplyScalar(180));
sunLight.target.position.copy(GO).add(new THREE.Vector3(0, 0, 120));
scene.add(sunLight, sunLight.target);

const hemiLight = new THREE.HemisphereLight(0xbfe0ff, 0x2a5a20, 0);
scene.add(hemiLight);

// floating pollen / light motes in the field
const MOTES = 500;
const moteGeo = new THREE.BufferGeometry();
const motePos = new Float32Array(MOTES * 3);
for (let i = 0; i < MOTES; i++) {
  motePos[i * 3] = (Math.random() * 2 - 1) * FIELD.x;
  motePos[i * 3 + 1] = 0.3 + Math.random() * 4;
  motePos[i * 3 + 2] = FIELD.z0 + Math.random() * (FIELD.z1 - FIELD.z0);
}
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
  color: 0xfff6c8, size: 0.09, transparent: true, opacity: 0.7,
  blending: THREE.AdditiveBlending, depthWrite: false,
}));
motes.position.copy(GO);
scene.add(motes);

// ---------------------------------------------------------------------------
// Post-processing
// ---------------------------------------------------------------------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.65, 0.82
);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------------------
// Scroll timeline
// ---------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const g = (x, y, z) => V(x, y, z).add(GO);

const SWITCH_T = 0.58; // space -> grass world jump, hidden by the flash

const CAM_KEYS = [
  { t: 0.00, v: V(0, 0.3, 7.2) },
  { t: 0.16, v: V(4.6, 1.7, 4.4) },
  { t: 0.32, v: V(-4.5, 0.5, 4.8) },
  { t: 0.46, v: V(0, 1.4, 9.5) },
  { t: SWITCH_T, v: V(0, -0.6, -18) },
  { t: SWITCH_T + 0.002, v: g(0, 16, 235) },
  { t: 0.70, v: g(0, 2.4, 178) },
  { t: 0.86, v: g(0.6, 0.85, 112) },
  { t: 0.95, v: g(3.2, 1.6, 72) },
  { t: 1.00, v: g(-0.6, 1.5, 63.4) },
];

const LOOK_KEYS = [
  { t: 0.00, v: V(0, 0.1, 0) },
  { t: 0.36, v: V(0, 0.2, 0) },
  { t: 0.46, v: V(0, -1.6, -22) },
  { t: SWITCH_T, v: V(0, -4, -46) },
  { t: SWITCH_T + 0.002, v: g(0, 4, 150) },
  { t: 0.70, v: g(0, 1.2, 120) },
  { t: 0.86, v: g(0, 1.0, 72) },
  { t: 1.00, v: g(-1.5, 1.1, 60) },
];

const CAN_KEYS = [
  { t: 0.00, v: V(0, 0, 0) },
  { t: 0.46, v: V(0, 0.4, 0) },
  { t: SWITCH_T, v: V(0, -2.4, -32) },          // dives toward Earth first
  { t: SWITCH_T + 0.002, v: g(0, 11, 130) },    // falling out of the sky
  { t: 0.78, v: g(0, 3.4, 85) },
  { t: 0.92, v: g(0, 1.14, 60) },               // touchdown in the grass
  { t: 1.00, v: g(0, 1.14, 60) },
];

function sampleKeys(keys, t, out) {
  if (t <= keys[0].t) return out.copy(keys[0].v);
  const last = keys[keys.length - 1];
  if (t >= last.t) return out.copy(last.v);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      let u = (t - a.t) / (b.t - a.t);
      u = u * u * (3 - 2 * u); // smoothstep easing per segment
      return out.copy(a.v).lerp(b.v, u);
    }
  }
  return out.copy(last.v);
}

// scroll state (smoothed)
let scrollTarget = 0;
let scrollT = 0;
function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  scrollTarget = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

// ---------------------------------------------------------------------------
// DOM bits: flash, progress bar, reveals, loader
// ---------------------------------------------------------------------------
const flashEl = document.getElementById('flash');
const progressEl = document.getElementById('progressBar');

const io = new IntersectionObserver(
  (entries) => entries.forEach((en) => en.target.classList.toggle('in', en.isIntersecting)),
  { threshold: 0.25 }
);
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// ---------------------------------------------------------------------------
// Render loop
// ---------------------------------------------------------------------------
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const canPos = new THREE.Vector3();
const spaceBg = new THREE.Color(0x04060a);
const skyBg = new THREE.Color(0x9fc4de);
const clock = new THREE.Clock();

const spaceFog = new THREE.Fog(0x04060a, 60, 480);
const grassFog = new THREE.Fog(grassFogColor.getHex(), 26, 230);

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  // smoothed scroll
  scrollT += (scrollTarget - scrollT) * (1 - Math.exp(-dt * 5));
  const t = scrollT;

  // camera along the timeline
  sampleKeys(CAM_KEYS, t, camPos);
  sampleKeys(LOOK_KEYS, t, camLook);
  // gentle handheld drift
  camPos.x += Math.sin(time * 0.4) * 0.05;
  camPos.y += Math.cos(time * 0.53) * 0.04;
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  // speed-based FOV punch during re-entry
  const dive = Math.exp(-Math.pow((t - SWITCH_T) / 0.055, 2));
  camera.fov = 50 + dive * 22;
  camera.updateProjectionMatrix();

  // the can
  sampleKeys(CAN_KEYS, t, canPos);
  const landed = THREE.MathUtils.smoothstep(t, 0.88, 0.94);
  canPos.y += Math.sin(time * 1.3) * 0.12 * (1 - landed); // idle float until touchdown
  can.position.copy(canPos);
  const spin = t * Math.PI * 7 * (1 - landed * 0.985);
  can.rotation.set(
    Math.sin(time * 0.6) * 0.08 * (1 - landed),
    spin + time * 0.25 * (1 - landed),
    Math.cos(time * 0.5) * 0.06 * (1 - landed)
  );

  // world phase: space vs grass
  const inGrass = t >= SWITCH_T;
  spaceGroup.visible = !inGrass;
  grassGroup.visible = inGrass;
  motes.visible = inGrass;
  scene.background = inGrass ? skyBg : spaceBg;
  scene.fog = inGrass ? grassFog : spaceFog;

  // light blend between the two worlds
  const lg = inGrass ? 1 : 0;
  keyLight.intensity = 2.6 * (1 - lg) + 2.2 * lg;
  keyLight.color.setHex(inGrass ? 0xfff2d0 : 0xffffff);
  if (inGrass) keyLight.position.copy(sunLight.position);
  else keyLight.position.set(5, 8, 6);
  rimLight.intensity = 2.4 * (1 - lg) + 0.6 * lg;
  sunLight.intensity = 2.4 * lg;
  hemiLight.intensity = 1.15 * lg;
  fillLight.intensity = 0.6 * (1 - lg) + 0.25 * lg;
  bloom.strength = 0.55 * (1 - lg) + 0.28 * lg;
  bloom.threshold = 0.82 * (1 - lg) + 0.92 * lg;

  if (!inGrass) {
    // space idle motion
    earth.rotation.y = time * 0.02 + t * 1.2;
    stars.rotation.y = time * 0.004;
    const sp = sparkGeo.attributes.position.array;
    for (let i = 0; i < SPARKS; i++) {
      const k = sparkSeed[i];
      const a = k.a + time * k.s;
      sp[i * 3] = canPos.x + Math.cos(a) * k.r;
      sp[i * 3 + 1] = canPos.y + k.y + Math.sin(time * 0.8 + k.a) * 0.3;
      sp[i * 3 + 2] = canPos.z + Math.sin(a) * k.r;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkMat.opacity = 0.9 * (1 - THREE.MathUtils.smoothstep(t, 0.42, 0.55));
  } else {
    grassUniforms.uTime.value = time;
    motes.rotation.y = Math.sin(time * 0.1) * 0.02;
  }

  // re-entry flash + progress bar
  flashEl.style.opacity = Math.min(1, dive * 1.6).toFixed(3);
  progressEl.style.width = (scrollTarget * 100).toFixed(2) + '%';

  composer.render();
  requestAnimationFrame(animate);
}

// ---------------------------------------------------------------------------
// Resize + boot
// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// wait for fonts so the canvas label renders with the right typeface
const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
fontsReady.then(() => {
  // repaint label after webfonts load
  can.children[0].material.map = makeLabelTexture();
  can.children[0].material.needsUpdate = true;
});

animate();
requestAnimationFrame(() => {
  setTimeout(() => document.getElementById('loader').classList.add('done'), 600);
});
