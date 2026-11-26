// Aurora Ridge aircraft: a small red-and-white prop plane built from
// primitives. Forward is -z. The group origin sits at the centre of mass;
// the propeller spins around the nose.

export function buildAircraft() {
  const plane = new THREE.Group();
  plane.name = 'aircraft';

  const red = new THREE.MeshLambertMaterial({ color: 0xc22e2e });
  const white = new THREE.MeshLambertMaterial({ color: 0xf2f0e8 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2b2b30 });
  const glass = new THREE.MeshLambertMaterial({
    color: 0x1d3f5e,
    transparent: true,
    opacity: 0.85,
  });

  // Fuselage: a tapered cylinder lying along z, nose at -z.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.5, 5.4, 12), red);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(0, 0, 0.4);
  plane.add(fuselage);

  // Nose cone.
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.7, 12), white);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0, -3.1);
  plane.add(nose);

  // Tail cone.
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.9, 10), red);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0, 3.9);
  plane.add(tail);

  // Canopy: a flattened half sphere on top, just behind the nose.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.78, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  canopy.scale.set(1, 0.75, 1.9);
  canopy.position.set(0, 0.45, -1.1);
  plane.add(canopy);

  // Main wing: one long slab with red tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.18, 1.9), white);
  wing.position.set(0, -0.1, -0.4);
  plane.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 1.9), red);
    tip.position.set(side * 5.0, -0.1, -0.4);
    plane.add(tip);
  }

  // Tailplane and fin.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.15), white);
  tailplane.position.set(0, 0.25, 4.2);
  plane.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 1.5), red);
  fin.position.set(0, 0.85, 4.1);
  plane.add(fin);

  // Propeller: hub, two blades and a faint disc.
  const prop = new THREE.Group();
  prop.name = 'propeller';
  prop.position.set(0, 0, -4.05);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), dark);
  prop.add(hub);
  const blades = [];
  for (const angle of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.1), dark);
    blade.rotation.z = angle;
    blade.position.set(0, 0, 0);
    prop.add(blade);
    blades.push(blade);
  }
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.85, 24),
    new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.16, side: THREE.DoubleSide }),
  );
  disc.position.set(0, 0, -0.05);
  prop.add(disc);
  plane.add(prop);
  plane.userData.propeller = prop;
  plane.userData.propBlades = blades;
  plane.userData.propDisc = disc;

  // Landing gear: two struts and wheels.
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    strut.position.set(side * 0.85, -0.95, -0.9);
    plane.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 10), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 0.85, -1.5, -0.9);
    plane.add(wheel);
  }

  // Navigation lights: red on the left tip, green on the right, white tail.
  const navLights = [];
  const lightDefs = [
    { color: 0xff2222, pos: [-5.55, -0.1, -0.4] },
    { color: 0x22ff66, pos: [5.55, -0.1, -0.4] },
    { color: 0xffffff, pos: [0, 0.3, 4.9] },
  ];
  for (const def of lightDefs) {
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: def.color }),
    );
    light.position.set(def.pos[0], def.pos[1], def.pos[2]);
    plane.add(light);
    navLights.push(light);
  }
  plane.userData.navLights = navLights;

  // A small dashboard panel, only really seen from the cockpit view.
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.55, 0.12),
    new THREE.MeshLambertMaterial({ color: 0x1c1c22 }),
  );
  panel.position.set(0, 0.35, -2.05);
  panel.rotation.x = -0.35;
  plane.add(panel);
  plane.userData.panel = panel;

  return plane;
}
