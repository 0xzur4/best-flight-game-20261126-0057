// Aurora Ridge terrain: a winding valley carved through procedural
// mountains, with a river, pine forest, clouds and the runway at the end.
// The same height function drives the mesh and the flight collisions.

import { COURSE_POINTS, RINGS, RING_RADIUS, RUNWAY, WORLD } from './config.js';
import { fbm, ridged } from './noise.js';

const SEED = WORLD.seed;

// --- Course polyline helpers ---------------------------------------------

const SEGMENTS = [];
let COURSE_LENGTH = 0;
for (let i = 0; i < COURSE_POINTS.length - 1; i++) {
  const [x1, z1] = COURSE_POINTS[i];
  const [x2, z2] = COURSE_POINTS[i + 1];
  const len = Math.hypot(x2 - x1, z2 - z1);
  SEGMENTS.push({ x1, z1, x2, z2, len, start: COURSE_LENGTH });
  COURSE_LENGTH += len;
}

// Distance from (x, z) to the course centreline, plus the distance along
// the course of the nearest point and the nearest point itself.
export function courseInfo(x, z) {
  let bestD = Infinity;
  let bestAlong = 0;
  let bestX = 0;
  let bestZ = 0;
  for (const s of SEGMENTS) {
    const dx = s.x2 - s.x1;
    const dz = s.z2 - s.z1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (z - s.z1) * dz) / (s.len * s.len)));
    const px = s.x1 + dx * t;
    const pz = s.z1 + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < bestD) {
      bestD = d;
      bestAlong = s.start + t * s.len;
      bestX = px;
      bestZ = pz;
    }
  }
  return { dist: bestD, along: bestAlong, x: bestX, z: bestZ };
}

function smoothstep(a, b, t) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

// Valley floor elevation: gentle rise from the mouth to the runway,
// with a slow undulation so the river feels alive.
function floorHeight(along) {
  const t = along / COURSE_LENGTH;
  return 18 + t * 28 + Math.sin(along * 0.004) * 2.5;
}

// Mountain height: ridged peaks with fractal detail.
function mountainHeight(x, z) {
  const r = ridged(x * 0.0009 + 31.7, z * 0.0009 + 11.3, SEED, 4);
  const detail = fbm(x * 0.004, z * 0.004, SEED + 5, 3);
  return 55 + r * 330 + detail * 45;
}

// The one height function: valley floor near the course, mountains away.
export function terrainHeight(x, z) {
  const info = courseInfo(x, z);
  const floor = floorHeight(info.along) + fbm(x * 0.012, z * 0.012, SEED + 9, 2) * 2.2;
  const mountain = mountainHeight(x, z);
  const t = smoothstep(110, 540, info.dist);
  return floor * (1 - t) + mountain * t;
}

// --- Terrain mesh ---------------------------------------------------------

function colourFor(x, z, h, slope, dist) {
  // Returns [r, g, b] in 0..1.
  const n = fbm(x * 0.02, z * 0.02, SEED + 21, 2) * 0.5 + 0.5;
  let r, g, b;
  if (h < 32 && dist < 55) {
    // Sandy riverbank, only right beside the river.
    r = 0.76; g = 0.69; b = 0.5;
  } else if (h < 95) {
    // Meadow green, varied by noise.
    r = 0.32 + n * 0.1; g = 0.52 + n * 0.12; b = 0.22 + n * 0.06;
  } else if (h < 185) {
    // Dark forest green to brown.
    r = 0.36 + n * 0.08; g = 0.4 + n * 0.08; b = 0.22;
  } else if (h < 285) {
    // Rock.
    r = 0.48; g = 0.42; b = 0.36;
  } else {
    // Snow.
    r = 0.9; g = 0.92; b = 0.95;
  }
  if (slope > 0.55) {
    // Steep faces are bare rock whatever their height.
    r = 0.45; g = 0.4; b = 0.35;
  }
  return [r, g, b];
}

export function buildTerrain() {
  const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, WORLD.segments, WORLD.segments);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, WORLD.centreZ);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    // Slope from finite differences.
    const hx = terrainHeight(x + 6, z) - terrainHeight(x - 6, z);
    const hz = terrainHeight(x, z + 6) - terrainHeight(x, z - 6);
    const slope = Math.hypot(hx, hz) / 12;
    const dist = courseInfo(x, z).dist;
    const [r, g, b] = colourFor(x, z, h, slope, dist);
    colours[i * 3] = r;
    colours[i * 3 + 1] = g;
    colours[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'terrain';
  return mesh;
}

// --- River -----------------------------------------------------------------

export function buildRiver() {
  const positions = [];
  const indices = [];
  const step = 20;
  let vi = 0;
  for (let along = 0; along <= COURSE_LENGTH; along += step) {
    const t = along / COURSE_LENGTH;
    const segIndex = Math.min(SEGMENTS.length - 1, Math.floor(t * SEGMENTS.length));
    const s = SEGMENTS[segIndex];
    const local = (along - s.start) / s.len;
    const cx = s.x1 + (s.x2 - s.x1) * Math.max(0, Math.min(1, local));
    const cz = s.z1 + (s.z2 - s.z1) * Math.max(0, Math.min(1, local));
    const dx = s.x2 - s.x1;
    const dz = s.z2 - s.z1;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len * 13;
    const pz = dx / len * 13;
    const y = floorHeight(along) + 0.7;
    positions.push(cx - px, y, cz - pz, cx + px, y, cz + pz);
    if (along > 0) {
      const a = vi - 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    vi += 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({
    color: 0x2f7fc4,
    transparent: true,
    opacity: 0.88,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'river';
  return mesh;
}

// --- Trees -----------------------------------------------------------------

export function buildTrees() {
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 5, 6);
  const canopyGeo = new THREE.ConeGeometry(3.4, 11, 7);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a4128 });
  const canopyMat = new THREE.MeshLambertMaterial({ color: 0x2c5a24 });
  const spots = [];
  let guard = 0;
  while (spots.length < 170 && guard < 4000) {
    guard++;
    const x = (Math.random() - 0.5) * 4800;
    const z = WORLD.centreZ + (Math.random() - 0.5) * 4800;
    const info = courseInfo(x, z);
    if (info.dist < 75 || info.dist > 420) continue;
    const h = terrainHeight(x, z);
    if (h > 135) continue;
    if (z < -4400 && Math.abs(x) < 70) continue; // keep the runway clear
    spots.push({ x, z, h, s: 0.7 + Math.random() * 0.8, r: Math.random() * Math.PI * 2 });
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  spots.forEach((s, i) => {
    e.set(0, s.r, 0);
    q.setFromEuler(e);
    sc.set(s.s, s.s, s.s);
    v.set(s.x, s.h + 2.5 * s.s, s.z);
    m.compose(v, q, sc);
    trunks.setMatrixAt(i, m);
    v.set(s.x, s.h + (5 + 5.5) * s.s, s.z);
    m.compose(v, q, sc);
    canopies.setMatrixAt(i, m);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  const group = new THREE.Group();
  group.name = 'trees';
  group.add(trunks);
  group.add(canopies);
  return group;
}

// --- Clouds -----------------------------------------------------------------

export function buildClouds() {
  const group = new THREE.Group();
  group.name = 'clouds';
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 3);
    for (let j = 0; j < puffs; j++) {
      const r = 26 + Math.random() * 34;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
      puff.position.set((Math.random() - 0.5) * 110, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 50);
      puff.scale.y = 0.38;
      cloud.add(puff);
    }
    cloud.position.set((Math.random() - 0.5) * 4800, 390 + Math.random() * 150, WORLD.centreZ + (Math.random() - 0.5) * 4400);
    cloud.userData.speed = 1.5 + Math.random() * 2;
    group.add(cloud);
  }
  return group;
}

// --- Runway -----------------------------------------------------------------

export function buildRunway() {
  const group = new THREE.Group();
  group.name = 'runway';
  const y = RUNWAY.elevation;
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.width, RUNWAY.length),
    new THREE.MeshLambertMaterial({ color: 0x2e2e33 }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(RUNWAY.x, y + 0.4, RUNWAY.z);
  group.add(strip);
  // Centreline dashes.
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 10; i++) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 9), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, y + 0.55, RUNWAY.z - RUNWAY.length / 2 + 24 + i * 30);
    group.add(dash);
  }
  // Threshold bars at both ends.
  for (const end of [-1, 1]) {
    for (let k = -2; k <= 2; k++) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 12), dashMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(RUNWAY.x + k * 5, y + 0.55, RUNWAY.z + end * (RUNWAY.length / 2 - 10));
      group.add(bar);
    }
  }
  // Edge lights.
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  const lightGeo = new THREE.SphereGeometry(0.9, 8, 6);
  for (let i = 0; i <= 11; i++) {
    for (const side of [-1, 1]) {
      const light = new THREE.Mesh(lightGeo, lightMat);
      light.position.set(RUNWAY.x + side * (RUNWAY.width / 2 + 1.5), y + 1, RUNWAY.z - RUNWAY.length / 2 + i * 30);
      group.add(light);
    }
  }
  // Windsock.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 9, 6),
    new THREE.MeshLambertMaterial({ color: 0xcccccc }),
  );
  pole.position.set(RUNWAY.x + 26, y + 4.5, RUNWAY.z - 60);
  group.add(pole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 4.5, 8),
    new THREE.MeshLambertMaterial({ color: 0xff6a00 }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(RUNWAY.x + 23.5, y + 8.6, RUNWAY.z - 60);
  group.add(sock);
  // Small hangar beside the strip.
  const hangar = new THREE.Mesh(
    new THREE.BoxGeometry(24, 9, 18),
    new THREE.MeshLambertMaterial({ color: 0x5a6b52 }),
  );
  hangar.position.set(RUNWAY.x + 42, y + 4.5, RUNWAY.z - 100);
  group.add(hangar);
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(9, 9, 24, 10, 1, false, 0, Math.PI),
    new THREE.MeshLambertMaterial({ color: 0x46543f }),
  );
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.position.set(RUNWAY.x + 42, y + 9, RUNWAY.z - 100);
  group.add(roof);
  return group;
}

// --- Rings -------------------------------------------------------------------

export function buildRings() {
  const group = new THREE.Group();
  group.name = 'rings';
  const geo = new THREE.TorusGeometry(RING_RADIUS, 1.6, 12, 42);
  const meshes = RINGS.map((ring, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.92 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(ring.x, ring.y, ring.z);
    // Face the ring along the course direction.
    const next = RINGS[Math.min(i + 1, RINGS.length - 1)];
    const dx = next.x - ring.x;
    const dz = next.z - ring.z;
    mesh.rotation.y = Math.atan2(dx, dz);
    mesh.userData.index = i;
    group.add(mesh);
    return mesh;
  });
  return { group, meshes };
}

// --- Sky: sun disc ------------------------------------------------------------

export function buildSun() {
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(90, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }),
  );
  sun.position.set(1600, 1500, -4200);
  sun.name = 'sun';
  return sun;
}
