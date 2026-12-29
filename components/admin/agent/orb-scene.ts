import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, LineSegments, PerspectiveCamera, Points, Scene,
  ShaderMaterial, WebGLRenderer, WireframeGeometry,
} from 'three';

import type { OrbState } from './types';

// The orb: a shell of particles over a fine wire sphere. Everything moves on the GPU; each frame only a
// few numbers change, eased towards the current state's targets so states blend into each other.

const PARTICLES = 2600;
const WAKE_SECONDS = 1.2;

type Look = { bright: number; radius: number; noise: number; swirl: number; pulse: number; red: number };
const LOOKS: Record<OrbState, Look> = {
  asleep: { bright: 0.42, radius: 0.84, noise: 0.03, swirl: 0.12, pulse: 0, red: 0 },
  waking: { bright: 1, radius: 1, noise: 0.05, swirl: 1.1, pulse: 0, red: 0 },
  listening: { bright: 1, radius: 1, noise: 0.05, swirl: 0.3, pulse: 0, red: 0 },
  thinking: { bright: 0.95, radius: 0.94, noise: 0.09, swirl: 2.6, pulse: 0, red: 0 },
  speaking: { bright: 1, radius: 1, noise: 0.05, swirl: 0.45, pulse: 1, red: 0 },
  success: { bright: 1.1, radius: 1.05, noise: 0.03, swirl: 0.5, pulse: 0, red: 0 },
  error: { bright: 1, radius: 0.96, noise: 0.07, swirl: 0.1, pulse: 0, red: 1 },
};

const MOVE = /* glsl */ `
  uniform float uTime, uRadius, uNoise, uLevel, uPulse, uScatter, uSwirl;
  vec3 place(vec3 dir, float seed) {
    float wave = sin(dir.x * 4.0 + uTime * 1.3) * sin(dir.y * 5.0 - uTime * 1.1) * sin(dir.z * 4.5 + uTime * 0.9);
    float voice = sin(dir.y * 9.0 - uTime * 7.0) * 0.5 + 0.5;
    float r = uRadius * (1.0 + sin(uTime * 0.9) * 0.018);
    r += wave * (uNoise + uLevel * 0.42) + voice * uLevel * 0.16;
    r += uPulse * 0.05 * sin(uTime * 8.0 - abs(dir.y) * 5.0);
    r += uScatter * (0.15 + seed * 0.9);
    float a = uSwirl * (1.0 + dir.y * dir.y * 0.35) + uScatter * seed * 2.0;
    vec3 p = dir * r;
    return vec3(p.x * cos(a) - p.z * sin(a), p.y, p.x * sin(a) + p.z * cos(a));
  }
`;

export type OrbScene = { setState: (state: OrbState) => void; dispose: () => void };

export function createOrbScene(host: HTMLElement, getLevel: () => number, onLost: () => void): OrbScene {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 20);
  camera.position.z = 4.5;
  const group = new Group();
  group.rotation.x = 0.28;
  scene.add(group);

  const uniforms = {
    uTime: { value: 0 }, uRadius: { value: 0.84 }, uNoise: { value: 0.03 }, uLevel: { value: 0 }, uPulse: { value: 0 }, uScatter: { value: 0 },
    uSwirl: { value: 0 }, uBright: { value: 0.3 }, uFlash: { value: 0 }, uRedden: { value: 0 }, uPoint: { value: 1 },
    uRed: { value: new Color('#ff1f3d') }, uDeep: { value: new Color('#8b0014') },
  };

  // Evenly spread points (golden-angle spiral), nudged a little so no grid pattern shows.
  const noise = (n: number) => {
    const v = Math.sin(n) * 43758.5453;
    return v - Math.floor(v);
  };
  const dirs = new Float32Array(PARTICLES * 3);
  const seeds = new Float32Array(PARTICLES);
  for (let i = 0; i < PARTICLES; i += 1) {
    const y = 1 - (2 * (i + noise(i * 78.2))) / PARTICLES;
    const ring = Math.sqrt(1 - y * y);
    const turn = i * Math.PI * (3 - Math.sqrt(5)) + noise(i * 39.4) * 0.05;
    dirs.set([Math.cos(turn) * ring, y, Math.sin(turn) * ring], i * 3);
    seeds[i] = noise(i * 127.1);
  }
  const dots = new BufferGeometry();
  dots.setAttribute('position', new BufferAttribute(dirs, 3));
  dots.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  const every4th = Array.from({ length: Math.floor(PARTICLES / 4) }, (_, i) => i * 4);
  const dotMaterial = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      attribute float aSeed; uniform float uPoint; varying float vSeed; varying float vFront; varying float vEdge;
      ${MOVE}
      void main() {
        vec3 p = place(position, aSeed);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vSeed = aSeed;
        vFront = smoothstep(-5.5, -3.5, mv.z);
        gl_Position = projectionMatrix * mv;
        // Fade out before the edge of the canvas, so a burst never looks cut off.
        vEdge = 1.0 - smoothstep(0.62, 0.98, length(gl_Position.xy / gl_Position.w));
        gl_PointSize = max(1.0, uPoint * (0.7 + aSeed * 1.1) * (0.55 + vFront * 0.75));
      }`,
    fragmentShader: `
      uniform vec3 uRed; uniform float uBright, uFlash, uRedden, uLevel, uScatter; varying float vSeed; varying float vFront; varying float vEdge;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float dot = smoothstep(0.5, 0.18, d);
        float isRed = clamp(step(0.7 - uLevel * 0.35, vSeed) + uRedden, 0.0, 1.0);
        vec3 grey = mix(vec3(0.5), vec3(1.0), fract(vSeed * 7.0));
        vec3 c = mix(mix(grey, uRed, isRed), vec3(1.0), uFlash);
        float a = dot * (0.14 + vFront * 0.86) * uBright * (1.0 - uScatter * 0.35) + dot * uFlash * 0.4;
        gl_FragColor = vec4(c, a * vEdge);
      }`,
  });
  group.add(new Points(dots, dotMaterial));

  const ico = new IcosahedronGeometry(1, 3);
  const wire = new WireframeGeometry(ico);
  ico.dispose();
  const wireMaterial = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      varying float vFront;
      ${MOVE}
      void main() {
        vec4 mv = modelViewMatrix * vec4(place(normalize(position), 0.0) * 0.93, 1.0);
        vFront = smoothstep(-5.5, -3.5, mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uRed, uDeep; uniform float uBright, uFlash, uRedden, uScatter; varying float vFront;
      void main() {
        vec3 c = mix(mix(uDeep, uRed, uRedden * 0.7), vec3(1.0), uFlash * 0.8);
        gl_FragColor = vec4(c, (0.07 + vFront * 0.38) * uBright * (1.0 - uScatter));
      }`,
  });
  group.add(new LineSegments(wire, wireMaterial));

  let state: OrbState = 'asleep';
  let since = 0;
  let clock = 0;
  let last = 0;
  let frame = 0;
  let speed = 0.12;

  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    clock += dt;
    since += dt;
    const look = LOOKS[state];
    const ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-dt * rate));
    const u = uniforms;
    u.uTime.value = clock;
    u.uRadius.value = ease(u.uRadius.value, look.radius, 5);
    u.uNoise.value = ease(u.uNoise.value, look.noise, 5);
    u.uPulse.value = ease(u.uPulse.value, look.pulse, 7);
    u.uRedden.value = ease(u.uRedden.value, look.red, 12);
    u.uBright.value = ease(u.uBright.value, look.bright, state === 'waking' ? 9 : 4);
    speed = ease(speed, look.swirl, 4);
    u.uSwirl.value += speed * dt;

    const level = state === 'listening' ? getLevel() : 0;
    u.uLevel.value = ease(u.uLevel.value, level, level > u.uLevel.value ? 22 : 8);

    // Waking: the shell bursts outwards, then the particles fly back and form the sphere.
    const t = state === 'waking' ? since / WAKE_SECONDS : 1;
    u.uScatter.value = t < 0.22 ? 1 - Math.pow(1 - t / 0.22, 3) : t < 1 ? Math.pow(1 - (t - 0.22) / 0.78, 3) : ease(u.uScatter.value, 0, 10);
    u.uFlash.value = state === 'success' ? Math.exp(-since * 4) : ease(u.uFlash.value, 0, 10);
    group.position.x = state === 'error' ? Math.sin(since * 46) * 0.13 * Math.exp(-since * 4) : ease(group.position.x, 0, 12);
    renderer.render(scene, camera);
  };
  const play = () => {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.uPoint.value = Math.max(1.9, (h / 320) * 4.6) * renderer.getPixelRatio();
    // Thousands of dots and lines in a thumbnail blur into a blob, so the small orb draws every 4th dot only.
    const small = h < 120;
    dots.setIndex(small ? every4th : null);
    wireMaterial.visible = !small;
  };
  const watcher = new ResizeObserver(resize);
  watcher.observe(host);
  resize();

  const lost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);
  document.addEventListener('visibilitychange', play);
  play();

  return {
    setState: (next) => {
      if (next === state) return;
      state = next;
      since = 0;
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      document.removeEventListener('visibilitychange', play);
      canvas.removeEventListener('webglcontextlost', lost);
      dots.dispose();
      wire.dispose();
      dotMaterial.dispose();
      wireMaterial.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
