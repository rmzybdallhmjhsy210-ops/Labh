import * as THREE from 'three';
import { PLAYER_PALETTES, type MapDef, type PickupState, type WeaponId } from './types.ts';
import type { ArenaTextures } from './textures.ts';

export interface SoldierRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  armPivot: THREE.Group;
  weapons: Record<WeaponId, THREE.Group>;
  jetFlameL: THREE.Mesh;
  jetFlameR: THREE.Mesh;
  hitMats: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  shadowDisc: THREE.Mesh;
}

function buildWeaponMesh(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.35, metalness: 0.85 });
  const gunBody = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.42, metalness: 0.7 });
  const accentWood = new THREE.MeshStandardMaterial({ color: 0x7d5834, roughness: 0.82, metalness: 0.05 });

  if (id === 'rifle') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.13), gunBody);
    rec.position.set(0.32, 0, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.45, 8), darkMetal);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.76, 0.02, 0);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.08), darkMetal);
    mag.position.set(0.36, -0.14, 0);
    mag.rotation.z = 0.2;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.11), accentWood);
    stock.position.set(-0.08, -0.02, 0);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.08), darkMetal);
    sight.position.set(0.26, 0.11, 0);
    g.add(rec, barrel, mag, stock, sight);
  } else if (id === 'shotgun') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.17, 0.15), gunBody);
    rec.position.set(0.28, 0, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.56, 8), darkMetal);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.62, 0.03, 0);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.16), accentWood);
    pump.position.set(0.45, -0.06, 0);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.12), accentWood);
    stock.position.set(-0.1, -0.03, 0);
    g.add(rec, barrel, pump, stock);
  } else if (id === 'sniper') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.12), gunBody);
    rec.position.set(0.36, 0, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.85, 8), darkMetal);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(1.02, 0.01, 0);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.34, 10), darkMetal);
    scope.rotation.z = Math.PI / 2;
    scope.position.set(0.34, 0.15, 0);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.02, 8),
      new THREE.MeshBasicMaterial({ color: 0x6dd5fa })
    );
    lens.rotation.z = Math.PI / 2;
    lens.position.set(0.51, 0.15, 0);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.11), accentWood);
    stock.position.set(-0.12, -0.02, 0);
    g.add(rec, barrel, scope, lens, stock);
  } else if (id === 'rocket') {
    // Rocket Launcher
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0x4f5a3f, roughness: 0.65, metalness: 0.35 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.05, 10), tubeMat);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0.32, 0.05, 0);
    const muzzleRing = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.09, 10), darkMetal);
    muzzleRing.rotation.z = Math.PI / 2;
    muzzleRing.position.set(0.82, 0.05, 0);
    const backRing = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.11, 0.12, 10), darkMetal);
    backRing.rotation.z = Math.PI / 2;
    backRing.position.set(-0.2, 0.05, 0);
    const warhead = new THREE.Mesh(
      new THREE.ConeGeometry(0.095, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: 0xd94b34, roughness: 0.4, metalness: 0.4 })
    );
    warhead.rotation.z = -Math.PI / 2;
    warhead.position.set(0.95, 0.05, 0);
    g.add(tube, muzzleRing, backRing, warhead);
  } else if (id === 'minigun') {
    // Heavy rotary minigun cluster
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.24), gunBody);
    housing.position.set(0.2, -0.02, 0);
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: 0xd49a38, roughness: 0.45, metalness: 0.6 })
    );
    drum.position.set(0.22, -0.22, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), darkMetal);
      b.rotation.z = Math.PI / 2;
      b.position.set(0.76, Math.sin(a) * 0.055, Math.cos(a) * 0.055);
      g.add(b);
    }
    const clampRing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 10), darkMetal);
    clampRing.rotation.z = Math.PI / 2;
    clampRing.position.set(0.98, 0, 0);
    g.add(housing, drum, clampRing);
  } else if (id === 'railgun') {
    // Sci-fi cyan coil railgun
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.14), gunBody);
    frame.position.set(0.38, 0, 0);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.04, 0.09), darkMetal);
    railTop.position.set(0.68, 0.08, 0);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.04, 0.09), darkMetal);
    railBot.position.set(0.68, -0.05, 0);
    const coil = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.05, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x4de8ff })
    );
    coil.position.set(0.66, 0.015, 0);
    const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 10), darkMetal);
    optic.rotation.z = Math.PI / 2;
    optic.position.set(0.34, 0.14, 0);
    g.add(frame, railTop, railBot, coil, optic);
  } else if (id === 'plasma') {
    // Purple plasma repeater
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.19, 0.16), gunBody);
    body.position.set(0.32, 0, 0);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xb07cff })
    );
    core.position.set(0.46, 0.05, 0);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.3, 8), darkMetal);
    muzzle.rotation.z = Math.PI / 2;
    muzzle.position.set(0.76, 0.02, 0);
    g.add(body, core, muzzle);
  } else {
    // Flamethrower with pressurized tank
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.85, 8), darkMetal);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0.44, 0.02, 0);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0xd9481f, roughness: 0.42, metalness: 0.45 })
    );
    tank.position.set(0.24, -0.18, 0);
    const pilot = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8c2b })
    );
    pilot.position.set(0.9, 0.02, 0);
    g.add(pipe, tank, pilot);
  }

  return g;
}

export function buildSoldierModel(paletteIndex: number, shadowTex: THREE.CanvasTexture): SoldierRig {
  const pal = PLAYER_PALETTES[paletteIndex % PLAYER_PALETTES.length];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const suitMat = new THREE.MeshStandardMaterial({ color: pal.suit, roughness: 0.78, metalness: 0.1 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x383a34, roughness: 0.62, metalness: 0.22 });
  const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.42, metalness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd7ac84, roughness: 0.75, metalness: 0.0 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x26221d, roughness: 0.85, metalness: 0.12 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x7a8085, roughness: 0.28, metalness: 0.85 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x1e2c36, roughness: 0.14, metalness: 0.85 });

  const hitMats = [suitMat, vestMat, trimMat, skinMat];
  const baseColors = hitMats.map((m) => m.color.clone());

  // Legs (articulated at hip pivot)
  const makeLeg = (zOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.56, zOffset);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.22), suitMat);
    thigh.position.set(0, -0.18, 0);
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.24), vestMat);
    knee.position.set(0.02, -0.34, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.24), bootMat);
    boot.position.set(0.04, -0.47, 0);
    boot.castShadow = true;
    leg.add(thigh, knee, boot);
    return leg;
  };
  const leftLeg = makeLeg(0.15);
  const rightLeg = makeLeg(-0.15);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso & tactical vest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.54), suitMat);
  torso.position.set(0, 0.86, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.42, 0.57), vestMat);
  vest.position.set(0, 0.89, 0);
  vest.castShadow = true;
  bodyGroup.add(vest);

  // Belt & pouches
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.58), trimMat);
  belt.position.set(0, 0.62, 0);
  bodyGroup.add(belt);

  // Twin-nozzle Jetpack on back (-X side in facing=+1 frame)
  const pack = new THREE.Group();
  pack.position.set(-0.34, 0.9, 0);
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.46), metalMat);
  packBody.castShadow = true;
  const canisterL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.48, 10), trimMat);
  canisterL.position.set(-0.04, 0, 0.15);
  const canisterR = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.48, 10), trimMat);
  canisterR.position.set(-0.04, 0, -0.15);
  const nozzleL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.14, 8), bootMat);
  nozzleL.position.set(-0.04, -0.28, 0.15);
  const nozzleR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.14, 8), bootMat);
  nozzleR.position.set(-0.04, -0.28, -0.15);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.92,
  });
  const flameGeo = new THREE.ConeGeometry(0.095, 0.68, 8);
  flameGeo.translate(0, -0.34, 0);
  const jetFlameL = new THREE.Mesh(flameGeo, flameMat);
  jetFlameL.position.set(-0.04, -0.32, 0.15);
  jetFlameL.rotation.x = Math.PI;
  jetFlameL.rotation.z = Math.PI;
  jetFlameL.visible = false;
  const jetFlameR = new THREE.Mesh(flameGeo, flameMat);
  jetFlameR.position.set(-0.04, -0.32, -0.15);
  jetFlameR.rotation.x = Math.PI;
  jetFlameR.rotation.z = Math.PI;
  jetFlameR.visible = false;

  pack.add(packBody, canisterL, canisterR, nozzleL, nozzleR, jetFlameL, jetFlameR);
  bodyGroup.add(pack);

  // Head + round tactical helmet + glossy visor + headband accent
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
  head.position.set(0.02, 1.33, 0);
  head.castShadow = true;
  bodyGroup.add(head);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    suitMat
  );
  helmet.position.set(0, 1.34, 0);
  helmet.castShadow = true;
  bodyGroup.add(helmet);

  const helmetRim = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.305, 0.06, 14), trimMat);
  helmetRim.position.set(0, 1.37, 0);
  bodyGroup.add(helmetRim);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.34), visorMat);
  visor.position.set(0.19, 1.34, 0);
  bodyGroup.add(visor);

  // Articulated weapon arm (pivots around shoulder at world local center)
  const armPivot = new THREE.Group();
  armPivot.position.set(0.02, 1.0, 0.3);
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.16), suitMat);
  sleeve.position.set(0.14, 0, 0);
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bootMat);
  glove.position.set(0.32, 0, 0);
  armPivot.add(sleeve, glove);

  const weapons: Record<WeaponId, THREE.Group> = {
    rifle: buildWeaponMesh('rifle'),
    shotgun: buildWeaponMesh('shotgun'),
    sniper: buildWeaponMesh('sniper'),
    rocket: buildWeaponMesh('rocket'),
    minigun: buildWeaponMesh('minigun'),
    railgun: buildWeaponMesh('railgun'),
    plasma: buildWeaponMesh('plasma'),
    flamethrower: buildWeaponMesh('flamethrower'),
  };
  (Object.keys(weapons) as WeaponId[]).forEach((k) => {
    weapons[k].position.set(0.18, 0, 0);
    weapons[k].visible = k === 'rifle';
    armPivot.add(weapons[k]);
  });
  bodyGroup.add(armPivot);

  // Soft ground contact shadow disc (managed independently of body y)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 16),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    armPivot,
    weapons,
    jetFlameL,
    jetFlameR,
    hitMats,
    baseColors,
    shadowDisc,
  };
}

export interface PickupVisual {
  id: string;
  group: THREE.Group;
  beacon: THREE.Mesh;
}

export interface ArenaBuild {
  group: THREE.Group;
  radarDish: THREE.Object3D | null;
  pickups: Map<string, PickupVisual>;
  dispose: () => void;
}

function buildRadarTower(): { group: THREE.Group; dish: THREE.Group } {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4b5357, roughness: 0.55, metalness: 0.7 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xd46a3e, roughness: 0.5, metalness: 0.35 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xdad3c2, roughness: 0.45, metalness: 0.45 });

  // Tapered 4-leg lattice tower
  const legGeo = new THREE.CylinderGeometry(0.14, 0.22, 14, 6);
  const offsets = [
    [-1.6, -1.6],
    [1.6, -1.6],
    [-1.6, 1.6],
    [1.6, 1.6],
  ];
  for (const [ox, oz] of offsets) {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(ox * 0.68, 7, oz * 0.68);
    leg.rotation.z = ox > 0 ? 0.095 : -0.095;
    leg.rotation.x = oz > 0 ? -0.095 : 0.095;
    leg.castShadow = true;
    g.add(leg);
  }

  for (let y = 2.8; y <= 12; y += 3.0) {
    const w = 3.2 - y * 0.14;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, w), y > 8 ? accentMat : frameMat);
    beam.position.set(0, y, 0);
    g.add(beam);
  }

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 2.6), frameMat);
  deck.position.set(0, 14.0, 0);
  g.add(deck);

  const dish = new THREE.Group();
  dish.position.set(0, 15.1, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 8), frameMat);
  mast.position.y = -0.3;
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
    dishMat
  );
  bowl.material.side = THREE.DoubleSide;
  bowl.rotation.z = -Math.PI * 0.32;
  bowl.position.set(0.35, 0.4, 0);
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 6), accentMat);
  horn.rotation.z = -Math.PI * 0.32;
  horn.position.set(1.05, 0.9, 0);
  const light = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff5a36 })
  );
  light.position.set(0, 1.9, 0);
  dish.add(mast, bowl, horn, light);
  g.add(dish);

  return { group: g, dish };
}

function buildPickupMesh(pk: PickupState): PickupVisual {
  const g = new THREE.Group();
  g.position.set(pk.x, pk.y, 0);

  let color = 0x4ade80;
  if (pk.kind === 'medkit') {
    color = 0x3ec973;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.52, 0.38),
      new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.45, metalness: 0.1 })
    );
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.11, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xd93b3b, roughness: 0.4 })
    );
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.34, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xd93b3b, roughness: 0.4 })
    );
    g.add(box, crossH, crossV);
  } else if (pk.kind === 'fuel') {
    color = 0xf59e0b;
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.64, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.5 })
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0x333638, roughness: 0.4, metalness: 0.8 })
    );
    cap.position.y = 0.38;
    g.add(tank, cap);
  } else if (pk.kind === 'ammo') {
    color = 0xe5b869;
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.48, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x4e633b, roughness: 0.68, metalness: 0.25 })
    );
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.1, 0.46),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 })
    );
    g.add(crate, stripe);
  } else {
    color = 0xf26a4b;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: 0x4f5a3f, roughness: 0.55, metalness: 0.45 })
    );
    body.rotation.z = -Math.PI / 4;
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: 0xd94b34, roughness: 0.35, metalness: 0.3 })
    );
    nose.rotation.z = -Math.PI * 0.75;
    nose.position.set(0.32, 0.32, 0);
    g.add(body, nose);
  }

  const beacon = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.58, 18),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  g.add(beacon);

  return { id: pk.id, group: g, beacon };
}

export function buildArenaEnvironment(map: MapDef, textures: ArenaTextures): ArenaBuild {
  const group = new THREE.Group();
  let radarDish: THREE.Object3D | null = null;

  const th = map.theme;

  // Painted biome sky gradient dome sized for massive 192m labyrinths
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(440, 28, 18),
    new THREE.MeshBasicMaterial({
      map: textures.skyTextures[map.id],
      color: 0xffffff,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  group.add(skyDome);

  // Expansive ground extending well beyond playable arena
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.sandMap,
    bumpMap: textures.sandBump,
    bumpScale: 0.08,
    color: th.groundTint,
    roughness: map.id === 'snow_citadel' ? 0.65 : 0.94,
    metalness: map.id === 'snow_citadel' ? 0.14 : 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(580, 340), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = map.floorY;
  ground.receiveShadow = true;
  group.add(ground);

  // Combat lane strip directly along Z=0 (offset Y by +0.02 to avoid Z-fighting)
  const laneMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    color: th.laneTint,
    roughness: 0.88,
    metalness: 0.08,
  });
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(map.width * 2 + 4, 5.4), laneMat);
  lane.rotation.x = -Math.PI / 2;
  lane.position.y = map.floorY + 0.02;
  lane.receiveShadow = true;
  group.add(lane);

  // Glowing magma river strips for Volcano Foundry background
  if (map.id === 'volcano_foundry') {
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    const lavaStrip = new THREE.Mesh(new THREE.PlaneGeometry(map.width * 3.4, 24), lavaMat);
    lavaStrip.rotation.x = -Math.PI / 2;
    lavaStrip.position.set(0, map.floorY + 0.03, -24);
    group.add(lavaStrip);
  }

  // Playable solid platforms
  const matSandstone = new THREE.MeshStandardMaterial({
    map: textures.sandstoneMap,
    bumpMap: textures.sandstoneBump,
    bumpScale: 0.12,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.04,
  });
  const matConcrete = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.08,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.08,
  });
  const matSteel = new THREE.MeshStandardMaterial({
    map: textures.steelMap,
    color: map.id === 'volcano_foundry' ? 0xc0a098 : 0xffffff,
    roughness: 0.36,
    metalness: 0.78,
  });
  const matCrate = new THREE.MeshStandardMaterial({
    map: textures.crateMap,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.05,
  });
  const matIce = new THREE.MeshStandardMaterial({
    map: textures.iceMap,
    color: 0xe6f6ff,
    roughness: 0.18,
    metalness: 0.22,
  });
  const matObsidian = new THREE.MeshStandardMaterial({
    map: textures.obsidianMap,
    color: 0xffffff,
    emissive: 0x3b1206,
    emissiveIntensity: 0.65,
    roughness: 0.52,
    metalness: 0.34,
  });
  const matBunkerInterior = new THREE.MeshStandardMaterial({
    color:
      map.id === 'snow_citadel'
        ? 0x284359
        : map.id === 'volcano_foundry'
          ? 0x1b100e
          : map.id === 'steel_bridge'
            ? 0x1c252d
            : 0x2b241d,
    roughness: 0.95,
    metalness: 0.1,
  });
  const accentStripMat = new THREE.MeshBasicMaterial({
    color: th.accentGlow ?? 0xf5b942,
  });

  for (const plat of map.platforms) {
    const mat =
      plat.material === 'sandstone'
        ? matSandstone
        : plat.material === 'concrete'
          ? matConcrete
          : plat.material === 'steel'
            ? matSteel
            : plat.material === 'ice'
              ? matIce
              : plat.material === 'obsidian'
                ? matObsidian
                : matCrate;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(plat.w, plat.h, plat.depth), mat);
    mesh.position.set(plat.x, plat.y, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Enclosed 3D bunker interiors: recessed dark back-wall + glowing tactical strip light
    if (plat.id.endsWith('_roof')) {
      const interiorH = 5.6;
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(plat.w - 0.6, interiorH, 0.35),
        matBunkerInterior
      );
      backWall.position.set(plat.x, plat.y - plat.h * 0.5 - interiorH * 0.5, -plat.depth * 0.48);
      backWall.receiveShadow = true;
      group.add(backWall);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(5.0, plat.w * 0.42), 0.16, 0.3),
        accentStripMat
      );
      strip.position.set(plat.x, plat.y - plat.h * 0.5 - 0.12, -plat.depth * 0.2);
      group.add(strip);

      // Subtle glowing doorway frame beacons on left & right bunker edges
      for (const side of [-1, 1]) {
        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.7, 0.24),
          accentStripMat
        );
        beacon.position.set(
          plat.x + side * (plat.w * 0.5 - 0.12),
          plat.y - plat.h * 0.5 - 1.5,
          plat.depth * 0.45
        );
        group.add(beacon);
      }
    }

    // Subtle steel railing struts on catwalks for visual craft
    if (plat.material === 'steel') {
      const railGeo = new THREE.BoxGeometry(plat.w, 0.09, 0.09);
      const rail = new THREE.Mesh(railGeo, matSteel);
      rail.position.set(plat.x, plat.y + plat.h * 0.5 + 0.55, -plat.depth * 0.45);
      group.add(rail);
      for (let sx = -plat.w * 0.45; sx <= plat.w * 0.45 + 0.01; sx += Math.max(2.2, plat.w / 3)) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.1), matSteel);
        post.position.set(plat.x + sx, plat.y + plat.h * 0.5 + 0.28, -plat.depth * 0.45);
        group.add(post);
      }
      // Subtle recessed vertical support struts stopping cleanly on underlying decks/bunker roofs
      const catwalkBottom = plat.y - plat.h * 0.5;
      for (const side of [-1, 1]) {
        const strutX = plat.x + side * (plat.w * 0.4);
        let supportTop = map.floorY;
        for (const other of map.platforms) {
          if (other.id === plat.id) continue;
          const oTop = other.y + other.h * 0.5;
          if (
            oTop <= catwalkBottom + 0.05 &&
            oTop > supportTop &&
            Math.abs(strutX - other.x) <= other.w * 0.5 + 0.14
          ) {
            supportTop = oTop;
          }
        }
        const underH = catwalkBottom - supportTop;
        if (underH <= 0.25) continue;
        const strut = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, underH, 0.22),
          matSteel
        );
        strut.position.set(
          strutX,
          supportTop + underH * 0.5,
          -plat.depth * 0.49
        );
        group.add(strut);
      }
    }

    // Ground ledges with recessed piers so nothing looks floating
    if (
      (plat.material === 'sandstone' ||
        plat.material === 'concrete' ||
        plat.material === 'ice' ||
        plat.material === 'obsidian') &&
      plat.y > 2.2 &&
      plat.h < 2.2
    ) {
      const rawBottom = plat.y - plat.h * 0.5;
      if (rawBottom - map.floorY > 0.3) {
        const pierW = Math.min(2.0, plat.w * 0.22);
        const pierMat =
          plat.material === 'sandstone'
            ? matSandstone
            : plat.material === 'ice'
              ? matIce
              : plat.material === 'obsidian'
                ? matObsidian
                : matConcrete;
        for (const side of [-1, 1]) {
          const px = plat.x + side * (plat.w * 0.36);
          let supportTop = map.floorY;
          for (const other of map.platforms) {
            if (other.id === plat.id) continue;
            const oTop = other.y + other.h * 0.5;
            if (
              oTop <= rawBottom + 0.05 &&
              oTop > supportTop &&
              Math.abs(px - other.x) <= other.w * 0.5 + pierW * 0.4
            ) {
              supportTop = oTop;
            }
          }
          const pierH = rawBottom - supportTop;
          if (pierH <= 0.25) continue;
          const pier = new THREE.Mesh(
            new THREE.BoxGeometry(pierW * 0.85, pierH, plat.depth * 0.24),
            pierMat
          );
          pier.position.set(px, supportTop + pierH * 0.5, -plat.depth * 0.48);
          pier.receiveShadow = true;
          group.add(pier);
        }
      }
    }
  }

  // Natural perimeter cliffs bounding left/right edges
  const cliffMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneMap,
    color: th.cliffTint,
    roughness: 0.94,
    metalness: 0.02,
  });
  for (const side of [-1, 1]) {
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(18, 34, 34), cliffMat);
    cliff.position.set(side * (map.width + 9.2), 16.5, -2);
    cliff.receiveShadow = true;
    group.add(cliff);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(24, 18, 30), cliffMat);
    ridge.position.set(side * (map.width + 20), 25, -10);
    group.add(ridge);
  }

  // Distant mesas / peaks scaled across massive 192m maps
  const mesaCoords = [
    [-130, 16, -64, 52, 34, 24],
    [-82, 18, -72, 58, 38, 26],
    [-34, 15, -66, 48, 30, 22],
    [22, 16, -70, 52, 34, 24],
    [76, 19, -62, 54, 38, 26],
    [128, 17, -68, 56, 36, 26],
    [0, 24, -124, 160, 48, 32],
    [-150, 26, -110, 90, 52, 30],
    [150, 25, -112, 88, 50, 30],
  ];
  mesaCoords.forEach(([x, y, z, w, h, d], idx) => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(
        map.id === 'snow_citadel' ? w * 0.08 : w * 0.38,
        w * 0.56,
        h,
        7
      ),
      new THREE.MeshStandardMaterial({
        color: th.mesaColors[idx % th.mesaColors.length],
        roughness: map.id === 'snow_citadel' ? 0.55 : 0.95,
        metalness: 0.0,
      })
    );
    m.position.set(x, y - 0.5, z);
    m.scale.set(1, 1, d / w);
    group.add(m);
  });

  // Hero Landmarks unique to each world
  if (map.id === 'canyon_outpost') {
    const tower = buildRadarTower();
    tower.group.position.set(-14.0, 0, -16);
    group.add(tower.group);
    radarDish = tower.dish;
    const tower2 = buildRadarTower();
    tower2.group.position.set(52.0, 0, -16);
    group.add(tower2.group);
  } else if (map.id === 'steel_bridge') {
    for (const px of [-60, -28, 0, 28, 60]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.4, 38, 2.4), matSteel);
      pylon.position.set(px, 19, -9.5);
      group.add(pylon);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 10.0), matConcrete);
      beam.position.set(px, 36.5, -4.5);
      group.add(beam);
    }
  } else if (map.id === 'snow_citadel') {
    const tower = buildRadarTower();
    tower.group.position.set(0, 0, -18);
    group.add(tower.group);
    radarDish = tower.dish;
    for (const ix of [-68, -32, 32, 68]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(5.2, 30, 6), matIce);
      spire.position.set(ix, 15, -18);
      group.add(spire);
    }
  } else if (map.id === 'volcano_foundry') {
    for (const sx of [-68, -32, 32, 68]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.4, 36, 10), matObsidian);
      stack.position.set(sx, 18, -16);
      group.add(stack);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.42, 8, 12),
        new THREE.MeshBasicMaterial({ color: 0xff6229 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(sx, 36, -16);
      group.add(rim);
    }
  }

  // Instanced background boulders tinted to match world biome
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: th.rockColor,
    roughness: map.id === 'snow_citadel' ? 0.55 : 0.92,
    metalness: 0.05,
  });
  const rockCount = 54;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const t = i / rockCount;
    const x = -110 + t * 220 + Math.sin(i * 4.3) * 5;
    const z = -9 - (i % 5) * 9.0;
    const s = 1.0 + ((i * 37) % 100) / 48;
    dummy.position.set(x, s * 0.45, z);
    dummy.rotation.set(i * 0.5, i * 1.1, 0);
    dummy.scale.set(s * 1.3, s * 0.76, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    tint.setHex(th.rockColor).offsetHSL(0, 0, ((i % 4) - 1.5) * 0.04);
    rocks.setColorAt(i, tint);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // Distant tactical base hangars & illuminated bunker beacons
  const tentMat = new THREE.MeshStandardMaterial({
    color: map.id === 'volcano_foundry' ? 0x2e2321 : map.id === 'snow_citadel' ? 0x5c7388 : 0x615d4a,
    roughness: 0.88,
    metalness: 0.12,
  });
  for (const tx of [-72, -32, 32, 72]) {
    const tent = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.4, 6.2), tentMat);
    tent.position.set(tx, 2.2, -19);
    tent.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.5, 4), tentMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.25, 1, 0.9);
    roof.position.set(tx, 5.6, -19);
    group.add(tent, roof);
  }

  // Pickups
  const pickups = new Map<string, PickupVisual>();
  for (const sp of map.pickupSpawns) {
    const pv = buildPickupMesh({ ...sp, active: true, respawnTimer: 0 });
    pickups.set(sp.id, pv);
    group.add(pv.group);
  }

  return {
    group,
    radarDish,
    pickups,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
