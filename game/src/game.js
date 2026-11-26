// Aurora Ridge — main game: scene, arcade flight model, HUD, rings,
// runway landing, states, sounds and a demo autopilot for screenshots.
//
// Forward is -z. Heading 0 faces -z (north on the HUD compass).
// Pitch positive = nose up, roll positive = bank left.

import {
  GAME_NAME,
  GAME_SUBTITLE,
  RINGS,
  RING_RADIUS,
  RING_POINTS,
  RUNWAY,
  START,
  PHYSICS,
  WORLD,
  SCORE,
} from './config.js';
import {
  terrainHeight,
  buildTerrain,
  buildRiver,
  buildTrees,
  buildClouds,
  buildRunway,
  buildRings,
  buildSun,
} from './terrain.js';
import { buildAircraft } from './aircraft.js';
import { createAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const DEMO = params.get('demo') === '1';

// --- DOM --------------------------------------------------------------------

const $ = (id) => document.getElementById(id);
const els = {
  hud: $('hud'),
  speed: $('speed'),
  alt: $('alt'),
  vspeed: $('vspeed'),
  heading: $('heading'),
  compass: $('compass-strip'),
  score: $('score'),
  rings: $('rings'),
  timer: $('timer'),
  throttleFill: $('throttle-fill'),
  horizon: $('horizon-inner'),
  nextRing: $('next-ring'),
  warn: $('warn'),
  announce: $('announce'),
  overlay: $('overlay'),
  overlayTitle: $('overlay-title'),
  overlaySub: $('overlay-sub'),
  overlayBody: $('overlay-body'),
  overlayBtn: $('overlay-btn'),
  dash: $('dash'),
  dashSpeed: $('dash-speed'),
  dashAlt: $('dash-alt'),
  dashHdg: $('dash-hdg'),
  dashNeedle: $('dash-needle'),
  muteBtn: $('mute-btn'),
  camBtn: $('cam-btn'),
};

// --- Scene -------------------------------------------------------------------

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.id = 'scene';
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(WORLD.skyColor);
scene.fog = new THREE.Fog(WORLD.fogColor, WORLD.fogNear, WORLD.fogFar);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.5, 9000);
camera.position.set(0, 170, 160);

const sunLight = new THREE.DirectionalLight(WORLD.sunColor, WORLD.sunIntensity);
sunLight.position.set(1800, 2200, 1200);
scene.add(sunLight);
scene.add(new THREE.HemisphereLight(WORLD.hemiSky, WORLD.hemiGround, WORLD.hemiIntensity));

scene.add(buildTerrain());
scene.add(buildRiver());
scene.add(buildTrees());
const clouds = buildClouds();
scene.add(clouds);
scene.add(buildRunway());
scene.add(buildSun());

const { group: ringGroup, meshes: ringMeshes } = buildRings();
scene.add(ringGroup);

const plane = buildAircraft();
scene.add(plane);
const propeller = plane.userData.propeller;
const navLights = plane.userData.navLights;

// --- State ---------------------------------------------------------------------

const state = {
  mode: 'menu', // menu | flying | crashed | landed
  pos: new THREE.Vector3(START.x, START.y, START.z),
  heading: START.heading,
  pitch: 0,
  roll: 0,
  speed: START.speed,
  throttle: START.throttle,
  ringIndex: 0,
  score: 0,
  time: 0,
  verticalSpeed: 0,
  cameraMode: 'chase', // chase | cockpit
  paused: false,
  muted: false,
  warnTimer: 0,
  announceTimer: 0,
  crashedReason: '',
  finalScore: 0,
  landTimer: 0,
};

const audio = createAudio();

// --- Input ---------------------------------------------------------------------

const keys = {};
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  if (e.key === 'Enter' && state.mode === 'menu') startGame();
  if ((e.key === 'r' || e.key === 'R') && state.mode !== 'flying') startGame();
  if ((e.key === 'c' || e.key === 'C') && state.mode === 'flying') toggleCamera();
  if ((e.key === 'p' || e.key === 'P') && state.mode === 'flying') togglePause();
  if (e.key === 'm' || e.key === 'M') toggleMute();
});
window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

els.overlayBtn.addEventListener('click', () => {
  audio.start();
  audio.click();
  if (state.mode !== 'flying') startGame();
});
els.muteBtn.addEventListener('click', () => toggleMute());
els.camBtn.addEventListener('click', () => {
  if (state.mode === 'flying') toggleCamera();
});
renderer.domElement.addEventListener('click', () => audio.start());

function toggleMute() {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  els.muteBtn.textContent = state.muted ? 'Sound: Off' : 'Sound: On';
}

function toggleCamera() {
  state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
  els.dash.classList.toggle('hidden', state.cameraMode !== 'cockpit');
  els.camBtn.textContent = state.cameraMode === 'chase' ? 'View: Chase' : 'View: Cockpit';
  // In the cockpit the camera sits inside the plane, and when the plane
  // banks its own wings, gear and propeller swing into the frame as dark
  // bars. Hide the whole aircraft in cockpit view: the view over the nose
  // plus the dashboard gauges is the cockpit.
  plane.visible = state.cameraMode !== 'cockpit';
}

function togglePause() {
  state.paused = !state.paused;
  announce(state.paused ? 'PAUSED — press P to resume' : '', 0);
}

// --- Helpers -------------------------------------------------------------------

function announce(text, seconds) {
  els.announce.textContent = text;
  els.announce.classList.toggle('hidden', !text);
  state.announceTimer = seconds || 0;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function headingDeg() {
  return ((state.heading * 180) / Math.PI % 360 + 360) % 360;
}

// --- Game flow -------------------------------------------------------------------

function resetPlane() {
  state.pos.set(START.x, START.y, START.z);
  state.heading = START.heading;
  state.pitch = 0;
  state.roll = 0;
  state.speed = START.speed;
  state.throttle = START.throttle;
  state.ringIndex = 0;
  state.score = 0;
  state.time = 0;
  state.verticalSpeed = 0;
  state.landTimer = 0;
  ringMeshes.forEach((mesh, i) => {
    mesh.material.color.set(i === 0 ? 0xff8c1a : 0x8a7a5a);
    mesh.scale.set(1, 1, 1);
  });
}

function startGame() {
  resetPlane();
  state.mode = 'flying';
  state.paused = false;
  els.overlay.classList.add('hidden');
  els.hud.classList.remove('hidden');
  els.dash.classList.toggle('hidden', state.cameraMode !== 'cockpit');
  announce('Fly through the rings, then land on the runway!', 4);
  audio.start();
}

function crash(reason) {
  if (state.mode !== 'flying') return;
  if (DEMO) {
    // Demo mode resets instead of ending, so screenshots keep working.
    resetPlane();
    return;
  }
  state.mode = 'crashed';
  state.crashedReason = reason;
  state.finalScore = state.score;
  audio.crash();
  showOverlay(
    'CRASHED',
    reason,
    'Score: ' + state.score + ' · Rings: ' + state.ringIndex + ' / ' + RINGS.length,
    'Fly again',
  );
}

function land() {
  if (state.mode !== 'flying') return;
  state.mode = 'landed';
  const timeBonus = Math.max(0, Math.round((SCORE.parTime - state.time) * SCORE.timeBonusPerSecond));
  state.finalScore = state.score + SCORE.landing + timeBonus;
  audio.land();
  showOverlay(
    'COURSE COMPLETE',
    'You flew all ' + RINGS.length + ' rings and landed on the runway.',
    'Rings ' + state.score + ' + Landing ' + SCORE.landing + ' + Time bonus ' + timeBonus +
      ' = ' + state.finalScore + ' points in ' + formatTime(state.time),
    'Fly again',
  );
}

function showOverlay(title, sub, body, btn) {
  els.overlayTitle.textContent = title;
  els.overlaySub.textContent = sub;
  els.overlayBody.textContent = body;
  els.overlayBtn.textContent = btn;
  els.overlay.classList.remove('hidden');
  els.hud.classList.add('hidden');
  els.dash.classList.add('hidden');
}

// --- Flight model -----------------------------------------------------------------

function stepFlight(dt) {
  // Read the controls.
  const pitchUp = keys['arrowup'] || keys['w'] ? 1 : 0;
  const pitchDown = keys['arrowdown'] || keys['s'] ? 1 : 0;
  const rollLeft = keys['arrowleft'] || keys['a'] ? 1 : 0;
  const rollRight = keys['arrowright'] || keys['d'] ? 1 : 0;
  const throttleUp = keys['shift'] || keys['+'] || keys['='] ? 1 : 0;
  const throttleDown = keys['control'] || keys['-'] || keys['_'] ? 1 : 0;

  let pitchTarget = 0;
  let rollTarget = 0;

  if (DEMO) {
    // Autopilot: steer toward the next ring, or the runway when done.
    // It slows down to turn tighter when far off course, so it threads
    // the rings instead of circling past them. On final approach it
    // comes in low and slow, the way a landing needs.
    const allRingsDone = state.ringIndex >= RINGS.length;
    const target = allRingsDone
      ? { x: RUNWAY.x, z: RUNWAY.z + 20, y: RUNWAY.elevation + 9 }
      : RINGS[state.ringIndex];
    const dx = target.x - state.pos.x;
    const dz = target.z - state.pos.z;
    const wantHeading = Math.atan2(-dx, -dz);
    const err = wrapAngle(wantHeading - state.heading);
    rollTarget = clamp(err * 1.6, -PHYSICS.maxRoll, PHYSICS.maxRoll);
    const altErr = target.y - state.pos.y;
    pitchTarget = clamp(altErr * 0.02, -PHYSICS.maxPitch * 0.7, PHYSICS.maxPitch * 0.7);
    // Slow down to turn tighter when far off course or close to a ring,
    // so it threads the ring instead of overshooting and looping back.
    const distToTarget = Math.hypot(dx, dz);
    state.throttle = allRingsDone
      ? 0.35
      : (Math.abs(err) > 0.7 || distToTarget < 160) ? 0.45 : 0.8;
  } else {
    pitchTarget = (pitchUp - pitchDown) * PHYSICS.maxPitch;
    rollTarget = (rollLeft - rollRight) * PHYSICS.maxRoll;
    state.throttle = clamp(state.throttle + (throttleUp - throttleDown) * dt * 0.5, 0, 1);
  }

  // Smooth toward the targets.
  const pitchRate = PHYSICS.pitchRate;
  state.pitch += clamp(pitchTarget - state.pitch, -pitchRate * dt, pitchRate * dt);
  const rollRate = PHYSICS.rollRate;
  state.roll += clamp(rollTarget - state.roll, -rollRate * dt, rollRate * dt);

  // Banking turns the plane.
  state.heading += state.roll * PHYSICS.turnRate * dt;

  // Speed: throttle pulls it up, climbing bleeds it, diving adds it.
  const targetSpeed = state.throttle * PHYSICS.maxSpeed;
  state.speed += (targetSpeed - state.speed) * PHYSICS.accel * dt;
  state.speed += -Math.sin(state.pitch) * 13 * dt;
  state.speed = clamp(state.speed, 0, PHYSICS.maxSpeed * 1.15);

  // Stall: too slow and the wing stops flying.
  let sink = 0;
  if (state.speed < PHYSICS.minSpeed) {
    sink = PHYSICS.sinkRate * (1 - state.speed / PHYSICS.minSpeed);
  }

  // Move along the forward vector.
  const cp = Math.cos(state.pitch);
  const fx = -Math.sin(state.heading) * cp;
  const fy = Math.sin(state.pitch);
  const fz = -Math.cos(state.heading) * cp;
  state.pos.x += fx * state.speed * dt;
  state.pos.y += fy * state.speed * dt - sink * dt;
  state.pos.z += fz * state.speed * dt;
  state.verticalSpeed = fy * state.speed - sink;
  state.time += dt;

  // Pose the model.
  plane.position.copy(state.pos);
  plane.rotation.order = 'YXZ';
  plane.rotation.y = state.heading;
  plane.rotation.x = state.pitch;
  plane.rotation.z = state.roll;
  propeller.rotation.z += dt * (4 + state.throttle * 26);

  // Blink the navigation lights.
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  navLights.forEach((l) => { l.visible = blink; });

  // Ring collection: only the next ring in order counts.
  if (state.ringIndex < RINGS.length) {
    const ring = RINGS[state.ringIndex];
    const d = Math.hypot(
      state.pos.x - ring.x,
      state.pos.y - ring.y,
      state.pos.z - ring.z,
    );
    if (d < RING_RADIUS) {
      const bonus = state.speed > 55 ? SCORE.ringSpeedBonus : 0;
      state.score += RING_POINTS + bonus;
      ringMeshes[state.ringIndex].material.color.set(0x2ecc40);
      state.ringIndex++;
      if (state.ringIndex < RINGS.length) {
        ringMeshes[state.ringIndex].material.color.set(0xff8c1a);
      }
      audio.ring();
      announce(
        'RING ' + state.ringIndex + ' / ' + RINGS.length + (bonus ? ' — fast pass, +' + bonus : ''),
        1.6,
      );
    }
  }

  // Ground and runway.
  const ground = terrainHeight(state.pos.x, state.pos.z);
  const overRunway =
    Math.abs(state.pos.x - RUNWAY.x) < RUNWAY.width / 2 - 1 &&
    state.pos.z > RUNWAY.z - RUNWAY.length / 2 &&
    state.pos.z < RUNWAY.z + RUNWAY.length / 2;
  const runwayTop = RUNWAY.elevation + 0.4;

  if (overRunway && state.pos.y <= runwayTop + 3.5) {
    if (state.speed < 65 && state.verticalSpeed > -9 && Math.abs(state.roll) < 0.35) {
      land();
      return;
    }
    if (state.pos.y <= runwayTop + 1.2) {
      crash('You hit the runway too fast. Slow down and come in gently.');
      return;
    }
  } else if (state.pos.y < ground + PHYSICS.groundClearance) {
    crash('You flew into the mountainside.');
    return;
  }

  // Low-altitude warning.
  const clearance = state.pos.y - ground;
  if (clearance < 30 && state.mode === 'flying') {
    els.warn.classList.remove('hidden');
    if (state.warnTimer <= 0) {
      audio.warn();
      state.warnTimer = 0.7;
    }
  } else {
    els.warn.classList.add('hidden');
  }
  state.warnTimer -= dt;

  // Out-of-bounds nudge.
  if (Math.abs(state.pos.x) > 2600 || state.pos.z > 420 || state.pos.z < -4950) {
    announce('TURN BACK — you are leaving the valley', 0.5);
  }

  audio.update(state.throttle, state.speed);
}

// --- Camera -------------------------------------------------------------------------

const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
const lookPoint = new THREE.Vector3();

function stepCamera(dt) {
  if (state.cameraMode === 'cockpit') {
    // Sit in the cockpit, look along the nose.
    const cp = Math.cos(state.pitch);
    const fx = -Math.sin(state.heading) * cp;
    const fy = Math.sin(state.pitch);
    const fz = -Math.cos(state.heading) * cp;
    camPos.copy(state.pos);
    camPos.x += fx * 1.6;
    camPos.y += 1.05;
    camPos.z += fz * 1.6;
    camera.position.copy(camPos);
    lookPoint.set(
      state.pos.x + fx * 60,
      state.pos.y + fy * 60 + 1,
      state.pos.z + fz * 60,
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(lookPoint);
    camera.rotateZ(state.roll * 0.25);
    return;
  }
  // Chase: behind and above the plane, eased.
  const cp = Math.cos(state.pitch);
  const bx = Math.sin(state.heading) * cp;
  const bz = Math.cos(state.heading) * cp;
  camTarget.set(
    state.pos.x + bx * 12,
    state.pos.y + 3.8 - Math.sin(state.pitch) * 3,
    state.pos.z + bz * 12,
  );
  const k = 1 - Math.exp(-dt * 5);
  camera.position.lerp(camTarget, k);
  lookPoint.set(
    state.pos.x - bx * 26,
    state.pos.y + 1.5,
    state.pos.z - bz * 26,
  );
  camera.up.set(0, 1, 0);
  camera.lookAt(lookPoint);
  camera.rotateZ(state.roll * 0.3);
}

// --- HUD -------------------------------------------------------------------------------

function stepHUD() {
  const kmh = Math.round(state.speed * 3.6);
  els.speed.textContent = kmh + ' km/h';
  els.alt.textContent = Math.round(state.pos.y) + ' m';
  const vs = state.verticalSpeed;
  els.vspeed.textContent = (vs >= 0 ? '+' : '') + vs.toFixed(1) + ' m/s';
  const deg = Math.round(headingDeg());
  els.heading.textContent = String(deg).padStart(3, '0') + '°';
  els.compass.textContent = compassStrip(deg);
  els.score.textContent = String(state.score);
  els.rings.textContent = state.ringIndex + ' / ' + RINGS.length;
  els.timer.textContent = formatTime(state.time);
  els.throttleFill.style.height = Math.round(state.throttle * 100) + '%';

  // Artificial horizon: rotate with roll, slide with pitch.
  els.horizon.style.transform =
    'rotate(' + (-state.roll * 57.3) + 'deg) translateY(' + state.pitch * 90 + 'px)';

  // Next ring: distance and an edge arrow when it is off-screen.
  if (state.ringIndex < RINGS.length) {
    const ring = RINGS[state.ringIndex];
    const d = Math.round(Math.hypot(
      state.pos.x - ring.x,
      state.pos.y - ring.y,
      state.pos.z - ring.z,
    ));
    els.nextRing.textContent = 'Next ring: ' + d + ' m';
  } else {
    els.nextRing.textContent = 'All rings done — land on the runway';
  }

  // Cockpit dashboard gauges.
  els.dashSpeed.textContent = kmh;
  els.dashAlt.textContent = Math.round(state.pos.y);
  els.dashHdg.textContent = String(deg).padStart(3, '0');
  els.dashNeedle.style.transform = 'rotate(' + (state.throttle * 240 - 120) + 'deg)';

  if (state.announceTimer > 0) {
    state.announceTimer -= 1 / 60;
    if (state.announceTimer <= 0) announce('', 0);
  }
}

function compassStrip(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(deg / 45) % 8;
  return points[idx] + ' ' + String(deg).padStart(3, '0') + '°';
}

// --- Menu pose ---------------------------------------------------------------------------

function stepMenu(dt) {
  // Slow orbit around the parked plane for the title screen.
  const t = performance.now() / 1000;
  const radius = 26;
  const cx = START.x;
  const cz = START.z - 30;
  camera.position.set(
    cx + Math.sin(t * 0.12) * radius,
    START.y + 9 + Math.sin(t * 0.3) * 1.5,
    cz + Math.cos(t * 0.12) * radius,
  );
  camera.lookAt(START.x, START.y + 1, START.z - 10);
  propeller.rotation.z += dt * 2;
}

// --- Main loop ------------------------------------------------------------------------------

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Drift the clouds.
  clouds.children.forEach((c) => {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 2600) c.position.x = -2600;
  });

  // Pulse the next ring.
  if (state.mode === 'flying' && state.ringIndex < RINGS.length) {
    const s = 1 + Math.sin(now / 260) * 0.05;
    ringMeshes[state.ringIndex].scale.set(s, s, s);
  }

  if (state.mode === 'flying' && !state.paused) {
    stepFlight(dt);
    stepCamera(dt);
    stepHUD();
  } else if (state.mode === 'menu') {
    stepMenu(dt);
  } else {
    // Crashed or landed: hold the camera where it is.
    stepCamera(dt);
  }

  renderer.render(scene, camera);
}

// --- Boot --------------------------------------------------------------------------------------

plane.position.copy(state.pos);
plane.rotation.order = 'YXZ';
els.overlayTitle.textContent = GAME_NAME;
els.overlaySub.textContent = GAME_SUBTITLE;
els.overlayBody.textContent =
  'Fly the canyon, thread all ' + RINGS.length + ' rings, then land on the runway. ' +
  'Arrows or WASD to steer, Shift / Ctrl for throttle, C for cockpit view, P to pause, M to mute. ' +
  'Mind the mountains — the valley floor is a long way down.';
els.overlayBtn.textContent = 'Take off';
els.muteBtn.textContent = 'Sound: On';
els.camBtn.textContent = 'View: Chase';

if (DEMO) {
  startGame();
}

requestAnimationFrame(loop);
