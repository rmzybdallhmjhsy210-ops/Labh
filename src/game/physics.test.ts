import test from 'node:test';
import assert from 'node:assert/strict';
import { getMap } from './maps.ts';
import {
  applyDamageToPlayer,
  computeBlastDamage,
  createPlayer,
  createWorld,
  resolvePlayerCollisions,
  segmentHitsPlayer,
  segmentIntersectsRect,
  stepWorld,
} from './physics.ts';
import { GAME_CONSTANTS, type PlayerInput } from './types.ts';

function neutralInput(): PlayerInput {
  return {
    moveX: 0,
    jet: false,
    jumpPressed: false,
    aimAngle: 0,
    fire: false,
    grenadePressed: false,
    reloadPressed: false,
    dashPressed: false,
  };
}

test('player lands cleanly on floor and platform top', () => {
  const map = getMap('canyon_outpost');
  const p = createPlayer('p1', 'اختبار', 0, map);
  p.x = 0;
  p.y = -2;
  p.vy = -5;
  resolvePlayerCollisions(p, map);
  assert.equal(p.y, map.floorY);
  assert.equal(p.grounded, true);
  assert.equal(p.vy, 0);

  // Land cleanly on an interior solid deck/platform inside the maze
  const deck = map.platforms.find(
    (pl) => pl.material !== 'steel' && pl.w >= 6 && pl.h <= 2.2 && pl.y > 3 && pl.y < map.ceilingY - 4,
  );
  assert.ok(deck, 'maze should contain at least one solid interior platform deck');
  const deckTop = deck.y + deck.h * 0.5;
  p.x = deck.x;
  p.y = deckTop - 0.15;
  p.vy = -3;
  resolvePlayerCollisions(p, map);
  assert.ok(Math.abs(p.y - deckTop) < 0.001, `expected landing on ${deckTop}, got ${p.y}`);
  assert.equal(p.grounded, true);
});

test('jetpack consumes fuel while thrusting and regenerates when idle', () => {
  const map = getMap('canyon_outpost');
  const world = createWorld('canyon_outpost');
  const p = createPlayer('p1', 'طيار', 0, map);
  p.x = 0;
  p.y = 0;
  p.invulnTimer = 0;
  world.players.push(p);

  const inputs = new Map<string, PlayerInput>([
    ['p1', { ...neutralInput(), jet: true }],
  ]);

  for (let i = 0; i < 20; i++) stepWorld(world, inputs, 0.033);
  assert.ok(p.y > 0.5, 'soldier should lift off with jetpack');
  assert.ok(p.fuel < GAME_CONSTANTS.MAX_FUEL, 'fuel should decrease when jetting');

  const fuelAfterJet = p.fuel;
  p.y = 0;
  p.vy = 0;
  inputs.set('p1', neutralInput());
  // Wait past FUEL_REGEN_DELAY (0.36s) so fuel starts recharging cleanly
  for (let i = 0; i < 25; i++) stepWorld(world, inputs, 0.033);
  assert.ok(p.fuel > fuelAfterJet, 'fuel should regenerate after brief cooldown delay');
});

test('jetpack tapers smoothly near cruise climb ceiling and brakes fast falls', () => {
  const map = getMap('canyon_outpost');
  const world = createWorld('canyon_outpost');
  const p = createPlayer('p1', 'متوازن', 0, map);
  p.x = 0;
  p.y = 2;
  p.vy = -12;
  p.invulnTimer = 0;
  world.players.push(p);

  const inputs = new Map<string, PlayerInput>([
    ['p1', { ...neutralInput(), jet: true }],
  ]);

  // Braking a fall should slow downward velocity dramatically within a short burst
  stepWorld(world, inputs, 0.05);
  const afterBrakeVy = p.vy;
  assert.ok(afterBrakeVy > -11.4, 'braking thrust should strongly arrest falling speed');

  // Climb for 1.5s continuously — vertical speed stays smooth and bounded near JETPACK_MAX_UP_SPEED
  p.y = 1;
  p.vy = 0;
  p.fuel = GAME_CONSTANTS.MAX_FUEL;
  for (let i = 0; i < 45; i++) stepWorld(world, inputs, 0.033);
  assert.ok(p.vy <= GAME_CONSTANTS.JETPACK_MAX_UP_SPEED + 0.15, 'jetpack climb should stay moderate and controlled');
});

test('jetpack overheats at empty fuel and unlocks after reaching recovery threshold', () => {
  const map = getMap('canyon_outpost');
  const world = createWorld('canyon_outpost');
  const p = createPlayer('p1', 'اختبار الوقود', 0, map);
  p.x = 0;
  p.y = 0;
  p.fuel = 2;
  p.invulnTimer = 0;
  world.players.push(p);

  const inputs = new Map<string, PlayerInput>([
    ['p1', { ...neutralInput(), jet: true }],
  ]);

  // Drain remaining fuel (with hover-tapered burn rate)
  for (let i = 0; i < 12; i++) stepWorld(world, inputs, 0.033);
  assert.equal(p.jetOverheated, true);
  assert.equal(p.fuel, 0);

  // Release jet to recharge past recovery threshold
  inputs.set('p1', neutralInput());
  for (let i = 0; i < 30; i++) stepWorld(world, inputs, 0.033);
  assert.ok(p.fuel >= GAME_CONSTANTS.FUEL_OVERHEAT_RECOVER, 'fuel should recharge past overheat threshold');
  inputs.set('p1', { ...neutralInput(), jet: true });
  stepWorld(world, inputs, 0.033);
  assert.equal(p.jetOverheated, false, 'jetpack should unlock once cooled/recharged');
});

test('air drag preserves gliding momentum longer than ground friction and landing emits impact event', () => {
  const map = getMap('canyon_outpost');
  const world = createWorld('canyon_outpost');
  const groundP = createPlayer('g', 'أرضي', 0, map);
  groundP.x = -5;
  groundP.y = 0;
  groundP.grounded = true;
  groundP.vx = 8;
  const airP = createPlayer('a', 'جوي', 1, map);
  airP.x = 5;
  airP.y = 10;
  airP.grounded = false;
  airP.vx = 8;
  world.players.push(groundP, airP);

  stepWorld(world, new Map(), 0.05);
  assert.ok(airP.vx > groundP.vx, 'airborne player should glide with less drag than grounded friction');

  // Hard landing event check
  const lander = createPlayer('l', 'هبوط', 2, map);
  lander.x = 0;
  lander.y = 0.2;
  lander.vy = -10;
  lander.grounded = false;
  const landWorld = createWorld('canyon_outpost');
  landWorld.players.push(lander);
  stepWorld(landWorld, new Map(), 0.04);
  assert.ok(landWorld.events.some((e) => e.type === 'land'), 'hard landing should emit a land event');
});

test('segment intersection hits platforms and soldiers accurately', () => {
  const rect = { id: 'r1', x: 0, y: 2, w: 4, h: 2, depth: 1, material: 'concrete' as const };
  assert.equal(segmentIntersectsRect(-5, 2, 5, 2, rect), true);
  assert.equal(segmentIntersectsRect(-5, 8, 5, 8, rect), false);

  const map = getMap('canyon_outpost');
  const p = createPlayer('p1', 'هدف', 1, map);
  p.x = 4;
  p.y = 0;
  assert.equal(segmentHitsPlayer(0, 1.0, 8, 1.0, p), true);
  assert.equal(segmentHitsPlayer(0, 4.0, 8, 4.0, p), false);
});

test('blast damage falls off with distance and hits zero outside radius', () => {
  const center = computeBlastDamage(0, 4, 80);
  const mid = computeBlastDamage(2, 4, 80);
  const edge = computeBlastDamage(4, 4, 80);
  assert.equal(center, 80);
  assert.ok(mid > 0 && mid < center);
  assert.equal(edge, 0);
});

test('match ends when a player reaches target kill count', () => {
  const map = getMap('canyon_outpost');
  const world = createWorld('canyon_outpost', 2);
  const attacker = createPlayer('a', 'أحمد', 0, map);
  const victim = createPlayer('v', 'سعيد', 1, map);
  attacker.invulnTimer = 0;
  victim.invulnTimer = 0;
  world.players.push(attacker, victim);

  // First kill
  applyDamageToPlayer(world, victim, GAME_CONSTANTS.MAX_HP + 20, attacker.id, 'rifle', 0, 0);
  assert.equal(attacker.kills, 1);
  assert.equal(victim.deaths, 1);
  assert.equal(world.phase, 'playing');

  // Second kill triggers victory
  victim.alive = true;
  victim.hp = GAME_CONSTANTS.MAX_HP;
  victim.invulnTimer = 0;
  applyDamageToPlayer(world, victim, GAME_CONSTANTS.MAX_HP + 20, attacker.id, 'sniper', 0, 0);
  assert.equal(attacker.kills, 2);
  assert.equal(world.phase, 'gameover');
  assert.equal(world.winnerId, attacker.id);
});

test('player spawns with 450 HP armor, 220 jetpack fuel, infinite ammo & grenades, and regenerates HP', () => {
  const map = getMap('canyon_outpost');
  const world = createWorld('canyon_outpost', 15);
  const hero = createPlayer('h', 'البطل', 0, map);
  const enemy = createPlayer('e', 'خصم', 1, map);
  hero.x = -6;
  hero.y = 0;
  hero.invulnTimer = 0;
  enemy.x = 6;
  enemy.y = 0;
  enemy.invulnTimer = 0;
  world.players.push(hero, enemy);

  assert.equal(hero.hp, 450);
  assert.equal(hero.fuel, 220);
  assert.equal(hero.grenades, GAME_CONSTANTS.MAX_GRENADES);
  assert.equal(Object.keys(hero.ammo).length, 10);

  // Survives heavy burst damage (210 damage) with plenty of health remaining
  for (let i = 0; i < 15; i++) {
    applyDamageToPlayer(world, hero, 14, enemy.id, 'rifle', 0, 0);
  }
  assert.equal(hero.alive, true);
  assert.equal(hero.hp, 240);

  // After staying unhit past HP_REGEN_DELAY, armor auto-regenerates HP
  const damagedHp = hero.hp;
  const idleInputs = new Map<string, PlayerInput>([['h', neutralInput()], ['e', neutralInput()]]);
  for (let i = 0; i < 120; i++) stepWorld(world, idleInputs, 0.04);
  assert.ok(hero.hp > damagedHp, 'player should slowly regenerate HP after avoiding damage');

  // Firing rifle and throwing grenades keeps infinite stock
  const fireInputs = new Map<string, PlayerInput>([
    ['h', { ...neutralInput(), fire: true, grenadePressed: true, aimAngle: 0 }],
    ['e', neutralInput()],
  ]);
  const initialAmmo = hero.ammo.rifle;
  const initialGrenades = hero.grenades;
  stepWorld(world, fireInputs, 0.04);
  assert.equal(hero.ammo.rifle, initialAmmo, 'infinite ammo keeps rifle magazine full');
  assert.equal(hero.grenades, initialGrenades, 'infinite grenades never run dry');

  // Expanded jetpack fuel preserves >80% after 1 second of steady thrust
  hero.fuel = GAME_CONSTANTS.MAX_FUEL;
  const jetInputs = new Map<string, PlayerInput>([
    ['h', { ...neutralInput(), jet: true }],
    ['e', neutralInput()],
  ]);
  for (let i = 0; i < 30; i++) stepWorld(world, jetInputs, 0.033);
  assert.ok(hero.fuel > GAME_CONSTANTS.MAX_FUEL * 0.8, 'expanded jetpack fuel should last significantly longer');
});

test('railgun pierces through aligned enemies without stopping on the first target', () => {
  const map = getMap('snow_citadel');
  const world = createWorld('snow_citadel', 15);
  const shooter = createPlayer('s', 'رامي', 0, map);
  const targetA = createPlayer('t1', 'هدف ١', 1, map);
  const targetB = createPlayer('t2', 'هدف ٢', 2, map);
  // Room 0 on floor 0 has pattern 0 (open floor center beneath elevated catwalk, crates at ±8.2)
  const roomCount = Math.floor((map.width * 2) / 32);
  const roomW = (map.width * 2) / roomCount;
  const cx = -map.width + roomW * 0.5;
  shooter.x = cx - 5;
  shooter.y = 0;
  shooter.weaponId = 'railgun';
  shooter.invulnTimer = 0;
  targetA.x = cx;
  targetA.y = 0;
  targetA.invulnTimer = 0;
  targetB.x = cx + 5;
  targetB.y = 0;
  targetB.invulnTimer = 0;
  world.players.push(shooter, targetA, targetB);

  const inputs = new Map<string, PlayerInput>([
    ['s', { ...neutralInput(), fire: true, aimAngle: 0 }],
    ['t1', neutralInput()],
    ['t2', neutralInput()],
  ]);
  for (let i = 0; i < 12; i++) stepWorld(world, inputs, 0.033);
  assert.ok(targetA.hp < GAME_CONSTANTS.MAX_HP, 'first target should take railgun damage');
  assert.ok(targetB.hp < GAME_CONSTANTS.MAX_HP, 'second aligned target should also be pierced by railgun');
});

test('all four enclosed maze maps exceed 380m width with perimeter roofs and blast walls', () => {
  const mapIds = ['canyon_outpost', 'steel_bridge', 'snow_citadel', 'volcano_foundry'] as const;
  for (const id of mapIds) {
    const m = getMap(id);
    assert.ok(m.width * 2 >= 380, `${id} should be at least 380m wide`);
    assert.ok(m.platforms.some((pl) => pl.id === `${id}_roof`), `${id} must have an armored roof`);
    assert.ok(m.platforms.some((pl) => pl.id === `${id}_wall_l`), `${id} must have a left blast wall`);
    assert.ok(m.platforms.some((pl) => pl.id === `${id}_wall_r`), `${id} must have a right blast wall`);
  }
});

test('weapons contrast sharply (fast SMG vs slow heavy Bazooka) and grenade launcher bounces', async () => {
  const { WEAPONS } = await import('./types.ts');
  assert.ok(
    WEAPONS.smg.fireRate > WEAPONS.rocket.fireRate * 15,
    'SMG should fire dramatically faster than heavy bazooka',
  );
  assert.ok(WEAPONS.rocket.damage >= 200, 'Bazooka rocket should deal massive damage');
  assert.ok(WEAPONS.rocket.blastRadius >= 6, 'Bazooka rocket should have wide splash blast radius');

  const map = getMap('canyon_outpost');
  const world = createWorld('canyon_outpost', 15);
  const shooter = createPlayer('gl', 'قاذف', 0, map);
  shooter.x = -map.width + 18;
  shooter.y = 0;
  shooter.weaponId = 'grenade_launcher';
  shooter.invulnTimer = 0;
  world.players.push(shooter);

  const fireOnce = new Map<string, PlayerInput>([
    ['gl', { ...neutralInput(), fire: true, aimAngle: -0.55 }],
  ]);
  stepWorld(world, fireOnce, 0.04);
  assert.ok(world.projectiles.some((pr) => pr.weaponId === 'grenade_launcher'), 'should spawn grenade launcher shell');

  let bounced = false;
  const idle = new Map<string, PlayerInput>([['gl', neutralInput()]]);
  for (let i = 0; i < 60; i++) {
    stepWorld(world, idle, 0.033);
    if (world.events.some((e) => e.type === 'bounce')) {
      bounced = true;
      break;
    }
  }
  assert.equal(bounced, true, 'grenade launcher shell should bounce off the maze floor or wall');
});
