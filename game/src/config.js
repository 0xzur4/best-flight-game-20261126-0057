// Aurora Ridge — configuration: course, physics tuning and palette.
// The course is a winding valley that runs from z = 0 toward -z, about
// 4.2 km long, ending at a runway on the valley floor.

export const GAME_NAME = 'Aurora Ridge';
export const GAME_SUBTITLE = 'Canyon Run';

// Course centreline waypoints (x, z) in metres. The valley, the river,
// the rings and the runway all follow this line.
export const COURSE_POINTS = [
  [0, 0],
  [-130, -420],
  [90, -840],
  [-210, -1260],
  [160, -1680],
  [-90, -2100],
  [210, -2520],
  [-160, -2940],
  [10, -3360],
  [110, -3780],
  [0, -4140],
];

// Ring gates: [x, z, altitude above sea level]. The rings hang over the
// valley floor along the course, one per leg.
export const RINGS = [
  { x: -60, z: -210, y: 95 },
  { x: -130, z: -420, y: 110 },
  { x: 0, z: -630, y: 100 },
  { x: 90, z: -840, y: 120 },
  { x: -80, z: -1050, y: 105 },
  { x: -210, z: -1260, y: 125 },
  { x: -30, z: -1470, y: 110 },
  { x: 160, z: -1680, y: 130 },
  { x: 40, z: -1890, y: 115 },
  { x: -90, z: -2100, y: 125 },
  { x: 60, z: -2310, y: 120 },
  { x: 210, z: -2520, y: 135 },
  { x: 30, z: -2730, y: 115 },
  { x: -160, z: -2940, y: 130 },
  { x: -80, z: -3150, y: 120 },
  { x: 10, z: -3360, y: 125 },
  { x: 60, z: -3570, y: 120 },
  { x: 110, z: -3780, y: 130 },
  { x: 55, z: -3960, y: 100 },
  { x: 0, z: -4080, y: 85 },
];

export const RING_RADIUS = 26;
export const RING_POINTS = 100;

// Runway: a flat strip at the end of the course, aligned with the valley.
export const RUNWAY = {
  x: 0,
  z: -4300,
  length: 340,
  width: 34,
  heading: 0, // along -z
  elevation: 46,
};

// Start: in the air above the valley mouth, heading down the course.
export const START = {
  x: 0,
  y: 150,
  z: 120,
  heading: 0, // facing -z, down the course
  speed: 42,
  throttle: 0.62,
};

// Arcade flight model.
export const PHYSICS = {
  maxSpeed: 96, // m/s at full throttle, level flight
  minSpeed: 18, // below this the wing stops flying and the plane sinks
  accel: 0.55, // how fast speed chases the throttle target
  climbCost: 0.42, // speed lost per second while climbing hard
  diveGain: 0.5, // speed gained per second while diving
  pitchRate: 0.85, // rad/s toward the pitch target
  maxPitch: 0.55, // rad, about 31 degrees
  rollRate: 1.9, // rad/s toward the roll target
  maxRoll: 1.15, // rad, about 66 degrees
  turnRate: 0.85, // heading change per second at full bank
  sinkRate: 14, // m/s extra descent when stalled
  groundClearance: 2.5, // metres above terrain before a crash
};

// World size and look.
export const WORLD = {
  size: 5600, // terrain plane, metres
  centreZ: -2150,
  segments: 200,
  seed: 1337,
  fogNear: 700,
  fogFar: 4200,
  skyColor: 0x8ec2ea,
  fogColor: 0x9fc6e8,
  sunColor: 0xfff2d8,
  sunIntensity: 1.05,
  hemiSky: 0xbfd9ff,
  hemiGround: 0x8a7a5a,
  hemiIntensity: 0.75,
};

// Scoring.
export const SCORE = {
  ring: 100,
  ringSpeedBonus: 60, // extra when passing a ring fast
  landing: 500,
  timeBonusPerSecond: 4, // bonus for finishing under par time
  parTime: 180, // seconds
};
