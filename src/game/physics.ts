import {
  GAME_CONSTANTS,
  WEAPON_ORDER,
  WEAPONS,
  type BotArchetype,
  type GrenadeState,
  type MapDef,
  type MapId,
  type PickupState,
  type PlayerInput,
  type PlayerState,
  type ProjectileState,
  type RectPlatform,
  type WeaponId,
  type WorldState,
} from './types.ts';
import { getMap } from './maps.ts';

let idSeq = 1;
export function nextEntityId(prefix: string): string {
  idSeq += 1;
  return `${prefix}_${idSeq}`;
}

export function createDefaultAmmo(): Record<WeaponId, number> {
  return {
    smg: WEAPONS.smg.magSize,
    rifle: WEAPONS.rifle.magSize,
    shotgun: WEAPONS.shotgun.magSize,
    sniper: WEAPONS.sniper.magSize,
    rocket: WEAPONS.rocket.magSize,
    grenade_launcher: WEAPONS.grenade_launcher.magSize,
    minigun: WEAPONS.minigun.magSize,
    railgun: WEAPONS.railgun.magSize,
    plasma: WEAPONS.plasma.magSize,
    flamethrower: WEAPONS.flamethrower.magSize,
  };
}

export function createPlayer(
  id: string,
  name: string,
  paletteIndex: number,
  map: MapDef,
  isBot = false,
  botArchetype?: BotArchetype,
  spawnIndex = 0
): PlayerState {
  const sp = map.spawnPoints[spawnIndex % map.spawnPoints.length];
  return {
    id,
    name,
    isBot,
    botArchetype,
    paletteIndex,
    x: sp.x,
    y: sp.y,
    vx: 0,
    vy: 0,
    aimAngle: sp.x >= 0 ? Math.PI : 0,
    facing: sp.x >= 0 ? -1 : 1,
    grounded: false,
    coyoteTimer: 0,
    jetting: false,
    jetPower: 0,
    jetOverheated: false,
    fuelRegenDelay: 0,
    prevJetting: false,
    hp: GAME_CONSTANTS.MAX_HP,
    hpRegenDelay: 0,
    fuel: GAME_CONSTANTS.MAX_FUEL,
    weaponId: 'rifle',
    ammo: createDefaultAmmo(),
    reloadTimer: 0,
    fireCooldown: 0,
    grenades: GAME_CONSTANTS.MAX_GRENADES,
    grenadeCooldown: 0,
    dashCooldown: 0,
    dashTimer: 0,
    respawnTimer: 0,
    invulnTimer: 1.5,
    hitFlashTimer: 0,
    kills: 0,
    deaths: 0,
    streak: 0,
    alive: true,
    walkDist: 0,
    aiDecisionTimer: 0.2,
    aiTargetId: null,
    aiStrafeDir: Math.random() > 0.5 ? 1 : -1,
    aiTelegraphTimer: 0,
    aiLastFireTime: 0,
  };
}

export function createInitialPickups(map: MapDef): PickupState[] {
  return map.pickupSpawns.map((s) => ({
    id: s.id,
    x: s.x,
    y: s.y,
    kind: s.kind,
    active: true,
    respawnTimer: 0,
  }));
}

export function createWorld(
  mapId: MapId,
  targetKills = GAME_CONSTANTS.MATCH_DEFAULT_TARGET_KILLS,
  timeLimit = GAME_CONSTANTS.MATCH_TIME_LIMIT
): WorldState {
  const map = getMap(mapId);
  return {
    mapId,
    phase: 'playing',
    timeElapsed: 0,
    targetKills,
    timeLimit,
    winnerId: null,
    winnerName: null,
    players: [],
    projectiles: [],
    grenades: [],
    pickups: createInitialPickups(map),
    killFeed: [],
    events: [],
  };
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function pointInsideRect(px: number, py: number, r: RectPlatform): boolean {
  const hw = r.w * 0.5;
  const hh = r.h * 0.5;
  return px >= r.x - hw && px <= r.x + hw && py >= r.y - hh && py <= r.y + hh;
}

export function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: RectPlatform
): boolean {
  const minX = r.x - r.w * 0.5;
  const maxX = r.x + r.w * 0.5;
  const minY = r.y - r.h * 0.5;
  const maxY = r.y + r.h * 0.5;

  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;

  const check = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };

  return (
    check(-dx, x1 - minX) &&
    check(dx, maxX - x1) &&
    check(-dy, y1 - minY) &&
    check(dy, maxY - y1)
  );
}

export function segmentHitsPlayer(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  p: PlayerState
): boolean {
  const hw = GAME_CONSTANTS.PLAYER_WIDTH * 0.52;
  const hh = GAME_CONSTANTS.PLAYER_HEIGHT * 0.5;
  const rect: RectPlatform = {
    id: p.id,
    x: p.x,
    y: p.y + hh,
    w: hw * 2,
    h: GAME_CONSTANTS.PLAYER_HEIGHT,
    depth: 1,
    material: 'concrete',
  };
  return segmentIntersectsRect(x1, y1, x2, y2, rect);
}

export function computeBlastDamage(
  dist: number,
  radius: number,
  maxDamage: number
): number {
  if (dist >= radius) return 0;
  const ratio = 1 - dist / radius;
  return Math.round(maxDamage * (0.25 + 0.75 * ratio * ratio));
}

export function pickSafeSpawn(
  map: MapDef,
  players: PlayerState[],
  excludeId: string
): { x: number; y: number } {
  let best = map.spawnPoints[0];
  let bestScore = -1;
  for (const sp of map.spawnPoints) {
    let minD = 999;
    for (const p of players) {
      if (!p.alive || p.id === excludeId) continue;
      const d = Math.hypot(p.x - sp.x, p.y - sp.y);
      if (d < minD) minD = d;
    }
    const jitter = Math.random() * 0.8;
    if (minD + jitter > bestScore) {
      bestScore = minD + jitter;
      best = sp;
    }
  }
  return best;
}

export function resolvePlayerCollisions(
  p: PlayerState,
  map: MapDef
): void {
  const hw = GAME_CONSTANTS.PLAYER_WIDTH * 0.5;
  const h = GAME_CONSTANTS.PLAYER_HEIGHT;
  p.grounded = false;

  // Arena horizontal bounds
  if (p.x - hw < -map.width) {
    p.x = -map.width + hw;
    if (p.vx < 0) p.vx = 0;
  }
  if (p.x + hw > map.width) {
    p.x = map.width - hw;
    if (p.vx > 0) p.vx = 0;
  }

  // Floor
  if (p.y < map.floorY) {
    p.y = map.floorY;
    if (p.vy < 0) p.vy = 0;
    p.grounded = true;
  }

  // Ceiling
  if (p.y + h > map.ceilingY) {
    p.y = map.ceilingY - h;
    if (p.vy > 0) p.vy = 0;
  }

  // Solid platforms AABB push-out (minimum penetration axis)
  for (const plat of map.platforms) {
    const pMinX = plat.x - plat.w * 0.5;
    const pMaxX = plat.x + plat.w * 0.5;
    const pMinY = plat.y - plat.h * 0.5;
    const pMaxY = plat.y + plat.h * 0.5;

    const uMinX = p.x - hw;
    const uMaxX = p.x + hw;
    const uMinY = p.y;
    const uMaxY = p.y + h;

    if (uMaxX <= pMinX || uMinX >= pMaxX || uMaxY <= pMinY || uMinY >= pMaxY) {
      continue;
    }

    const overlapLeft = uMaxX - pMinX;
    const overlapRight = pMaxX - uMinX;
    const overlapTop = pMaxY - uMinY;
    const overlapBottom = uMaxY - pMinY;

    const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

    if (minOverlap === overlapTop && p.vy <= 0.6) {
      p.y = pMaxY;
      p.vy = 0;
      p.grounded = true;
    } else if (minOverlap === overlapBottom && p.vy >= -0.6) {
      p.y = pMinY - h;
      if (p.vy > 0) p.vy = 0;
    } else if (minOverlap === overlapLeft) {
      p.x = pMinX - hw;
      if (p.vx > 0) p.vx = 0;
    } else if (minOverlap === overlapRight) {
      p.x = pMaxX + hw;
      if (p.vx < 0) p.vx = 0;
    }
  }
}

export function applyDamageToPlayer(
  world: WorldState,
  target: PlayerState,
  damage: number,
  attackerId: string,
  weaponId: WeaponId | 'grenade',
  knockVx: number,
  knockVy: number
): void {
  if (!target.alive || target.invulnTimer > 0 || world.phase !== 'playing') return;

  target.hp = Math.max(0, target.hp - damage);
  target.hpRegenDelay = GAME_CONSTANTS.HP_REGEN_DELAY;
  target.hitFlashTimer = 0.08;
  target.vx += knockVx;
  target.vy += knockVy;

  world.events.push({
    type: 'hit',
    targetId: target.id,
    attackerId,
    x: target.x,
    y: target.y + GAME_CONSTANTS.PLAYER_HEIGHT * 0.55,
    damage,
    heavy: damage >= 30 || weaponId === 'rocket' || weaponId === 'grenade' || weaponId === 'sniper',
  });

  if (target.hp <= 0) {
    target.alive = false;
    target.deaths += 1;
    target.streak = 0;
    target.respawnTimer = GAME_CONSTANTS.RESPAWN_TIME;
    target.jetting = false;

    const killer = world.players.find((pl) => pl.id === attackerId);
    const isSelf = attackerId === target.id;
    if (killer && !isSelf) {
      killer.kills += 1;
      killer.streak += 1;
    }

    const weaponNameAr = weaponId === 'grenade' ? 'قنبلة يدوية' : WEAPONS[weaponId].nameAr;
    world.killFeed.unshift({
      id: nextEntityId('kf'),
      killerName: killer && !isSelf ? killer.name : 'البيئة',
      victimName: target.name,
      weaponNameAr,
      time: world.timeElapsed,
    });
    if (world.killFeed.length > 4) world.killFeed.length = 4;

    world.events.push({
      type: 'kill',
      killerId: attackerId,
      victimId: target.id,
      killerName: killer ? killer.name : '',
      victimName: target.name,
      weaponId: weaponId === 'grenade' ? 'rocket' : weaponId,
    });

    if (killer && !isSelf && killer.kills >= world.targetKills) {
      world.phase = 'gameover';
      world.winnerId = killer.id;
      world.winnerName = killer.name;
    }
  }
}

export function triggerExplosion(
  world: WorldState,
  x: number,
  y: number,
  radius: number,
  maxDamage: number,
  ownerId: string,
  sourceWeapon: WeaponId | 'grenade',
  maxKnockback = 14
): void {
  world.events.push({ type: 'explosion', x, y, radius, ownerId });

  for (const p of world.players) {
    if (!p.alive) continue;
    const py = p.y + GAME_CONSTANTS.PLAYER_HEIGHT * 0.5;
    const dx = p.x - x;
    const dy = py - y;
    const dist = Math.hypot(dx, dy);
    if (dist < radius) {
      let dmg = computeBlastDamage(dist, radius, maxDamage);
      if (p.id === ownerId) {
        dmg = Math.round(dmg * 0.55); // reduced self blast so rocket jumping stays fun
      }
      const nx = dist > 0.01 ? dx / dist : 0;
      const ny = dist > 0.01 ? dy / dist : 1;
      const falloff = 1 - dist / radius;
      applyDamageToPlayer(
        world,
        p,
        dmg,
        ownerId,
        sourceWeapon,
        nx * maxKnockback * falloff,
        (ny + 0.35) * maxKnockback * falloff
      );
    }
  }
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  map: MapDef
): boolean {
  for (const plat of map.platforms) {
    if (segmentIntersectsRect(x1, y1, x2, y2, plat)) {
      return false;
    }
  }
  return true;
}

export function computeBotInput(
  bot: PlayerState,
  world: WorldState,
  map: MapDef,
  dt: number
): PlayerInput {
  const input: PlayerInput = {
    moveX: 0,
    jet: false,
    jumpPressed: false,
    aimAngle: bot.aimAngle,
    fire: false,
    grenadePressed: false,
    reloadPressed: false,
    dashPressed: false,
  };

  if (!bot.alive) return input;

  // Pick closest living opponent
  let target: PlayerState | null = null;
  let bestDist = Infinity;
  for (const other of world.players) {
    if (other.id === bot.id || !other.alive) continue;
    const d = Math.hypot(other.x - bot.x, other.y - bot.y);
    if (d < bestDist) {
      bestDist = d;
      target = other;
    }
  }

  if (!target) return input;

  bot.aiDecisionTimer -= dt;
  if (bot.aiDecisionTimer <= 0) {
    bot.aiDecisionTimer = 0.5 + Math.random() * 0.7;
    if (Math.random() < 0.35) bot.aiStrafeDir = bot.aiStrafeDir === 1 ? -1 : 1;
  }

  const archetype = bot.botArchetype ?? 'rusher';
  const bx = bot.x;
  const by = bot.y + 1.05;
  const tx = target.x;
  const ty = target.y + 1.05;
  const dx = tx - bx;
  const dy = ty - by;
  const dist = Math.hypot(dx, dy);
  const clearSight = hasLineOfSight(bx, by, tx, ty, map);

  // Pick preferred weapon by archetype & range across all 10 weapons
  if (archetype === 'sniper') {
    if (dist > 14) input.weaponId = bot.paletteIndex % 2 === 0 ? 'sniper' : 'railgun';
    else input.weaponId = 'rifle';
  } else if (archetype === 'flanker') {
    if (dist > 12 && Math.random() < 0.08) input.weaponId = 'rocket';
    else if (dist > 9 && Math.random() < 0.06) input.weaponId = 'grenade_launcher';
    else if (dist < 6.5) input.weaponId = bot.paletteIndex % 2 === 0 ? 'flamethrower' : 'shotgun';
    else input.weaponId = bot.paletteIndex % 2 === 0 ? 'smg' : 'plasma';
  } else {
    if (dist < 7.0) input.weaponId = 'shotgun';
    else if (dist < 14) input.weaponId = bot.paletteIndex % 2 === 0 ? 'minigun' : 'smg';
    else input.weaponId = 'rifle';
  }

  // Movement policies differ visibly per archetype
  const desiredRange =
    archetype === 'sniper' ? 17 : archetype === 'flanker' ? 10 : 6;

  if (!clearSight) {
    input.moveX = dx > 0 ? 0.85 : -0.85;
    if (dy > 1.2 || (Math.abs(bot.vx) < 0.8 && bot.fuel > 25)) {
      input.jet = true;
      if (bot.grounded) input.jumpPressed = true;
    }
  } else if (dist > desiredRange + 2.5) {
    input.moveX = dx > 0 ? 0.9 : -0.9;
  } else if (dist < desiredRange - 2.5) {
    input.moveX = dx > 0 ? -0.75 : 0.75;
  } else {
    input.moveX = bot.aiStrafeDir * (archetype === 'flanker' ? 0.95 : 0.55);
  }

  // Vertical jetpack positioning
  if (archetype === 'sniper' && bot.y < 8.5 && bot.fuel > 35) {
    input.jet = true;
  } else if (archetype === 'flanker' && dy > 2.0 && bot.fuel > 25) {
    input.jet = true;
  } else if (archetype === 'rusher' && dy > 3.2 && bot.fuel > 30) {
    input.jet = true;
  }

  // Aiming with slight organic lead & inaccuracy
  const aimLead = dist * 0.012;
  const targetAngle = Math.atan2(dy + target.vy * aimLead, dx + target.vx * aimLead);
  const spreadErr = archetype === 'sniper' ? 0.06 : 0.14;
  input.aimAngle = targetAngle + Math.sin(world.timeElapsed * 2.7 + bot.paletteIndex) * spreadErr;

  // Fire only with sightline (fair opening window on spawn via world.timeElapsed check)
  if (clearSight && dist < (archetype === 'sniper' ? 30 : 21) && world.timeElapsed > 1.5) {
    const burst = Math.sin(world.timeElapsed * 3.1 + bot.paletteIndex * 2.0) > -0.15;
    if (burst) {
      input.fire = true;
    }
    if (
      bot.grenades > 0 &&
      dist > 7 &&
      dist < 16 &&
      Math.random() < (archetype === 'flanker' ? 0.004 : 0.0018)
    ) {
      input.grenadePressed = true;
    }
  }

  // Reload if empty
  const wId = input.weaponId ?? bot.weaponId;
  if (bot.ammo[wId] <= 0 && bot.reloadTimer <= 0) {
    input.reloadPressed = true;
  }

  // Avoid staying trapped on edges
  if (bot.x > map.width - 3) input.moveX = -0.8;
  if (bot.x < -map.width + 3) input.moveX = 0.8;

  return input;
}

export function stepWorld(
  world: WorldState,
  inputs: Map<string, PlayerInput>,
  rawDt: number
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (world.phase !== 'playing' || dt <= 0) return;

  const map = getMap(world.mapId);
  world.timeElapsed += dt;
  world.events = [];

  // Match timer check
  if (world.timeElapsed >= world.timeLimit) {
    let leader: PlayerState | null = null;
    for (const p of world.players) {
      if (!leader || p.kills > leader.kills || (p.kills === leader.kills && p.deaths < leader.deaths)) {
        leader = p;
      }
    }
    world.phase = 'gameover';
    world.winnerId = leader?.id ?? null;
    world.winnerName = leader?.name ?? null;
    return;
  }

  // Update players
  for (const p of world.players) {
    if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.grenadeCooldown > 0) p.grenadeCooldown = Math.max(0, p.grenadeCooldown - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);

    if (!p.alive) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        const sp = pickSafeSpawn(map, world.players, p.id);
        p.x = sp.x;
        p.y = sp.y;
        p.vx = 0;
        p.vy = 0;
        p.hp = GAME_CONSTANTS.MAX_HP;
        p.hpRegenDelay = 0;
        p.fuel = GAME_CONSTANTS.MAX_FUEL;
        p.jetPower = 0;
        p.jetOverheated = false;
        p.fuelRegenDelay = 0;
        p.prevJetting = false;
        p.grenades = GAME_CONSTANTS.MAX_GRENADES;
        p.grenadeCooldown = 0;
        p.ammo = createDefaultAmmo();
        p.reloadTimer = 0;
        p.alive = true;
        p.invulnTimer = 1.8;
      }
      continue;
    }

    // Automatic armor HP shield regen when staying unhit
    if (p.hpRegenDelay > 0) {
      p.hpRegenDelay = Math.max(0, p.hpRegenDelay - dt);
    } else if (p.hp < GAME_CONSTANTS.MAX_HP) {
      p.hp = Math.min(GAME_CONSTANTS.MAX_HP, p.hp + GAME_CONSTANTS.HP_REGEN_RATE * dt);
    }

    const input = p.isBot
      ? computeBotInput(p, world, map, dt)
      : (inputs.get(p.id) ?? {
          moveX: 0,
          jet: false,
          jumpPressed: false,
          aimAngle: p.aimAngle,
          fire: false,
          grenadePressed: false,
          reloadPressed: false,
          dashPressed: false,
        });

    // Weapon switch
    if (input.weaponId && input.weaponId !== p.weaponId && WEAPON_ORDER.includes(input.weaponId)) {
      p.weaponId = input.weaponId;
      p.reloadTimer = 0;
    }

    // Aiming
    p.aimAngle = input.aimAngle;
    p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;

    // Reloading
    if (input.reloadPressed && p.reloadTimer <= 0 && p.ammo[p.weaponId] < WEAPONS[p.weaponId].magSize) {
      p.reloadTimer = WEAPONS[p.weaponId].reloadTime;
    }
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.ammo[p.weaponId] = WEAPONS[p.weaponId].magSize;
        p.reloadTimer = 0;
      }
    }

    // Horizontal movement with distinct ground friction vs smooth air drag
    const hasMoveInput = Math.abs(input.moveX) > 0.06;
    const targetVx = clamp(input.moveX, -1, 1) * GAME_CONSTANTS.MOVE_SPEED;
    if (p.dashTimer <= 0) {
      if (hasMoveInput) {
        const accel = p.grounded ? GAME_CONSTANTS.GROUND_ACCEL : GAME_CONSTANTS.AIR_ACCEL;
        const deltaVx = targetVx - p.vx;
        const step = accel * dt;
        if (Math.abs(deltaVx) <= step) p.vx = targetVx;
        else p.vx += Math.sign(deltaVx) * step;
      } else {
        const decel = p.grounded ? GAME_CONSTANTS.GROUND_FRICTION : GAME_CONSTANTS.AIR_DRAG;
        const step = decel * dt;
        if (Math.abs(p.vx) <= step) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * step;
      }
    }

    // Dash / boost burst
    if (input.dashPressed && p.dashCooldown <= 0) {
      const dirX = Math.abs(input.moveX) > 0.1 ? Math.sign(input.moveX) : Math.cos(p.aimAngle) >= 0 ? 1 : -1;
      p.vx = dirX * GAME_CONSTANTS.DASH_SPEED;
      p.vy = Math.max(p.vy, 2.8);
      p.dashCooldown = GAME_CONSTANTS.DASH_COOLDOWN;
      p.dashTimer = 0.16;
      world.events.push({ type: 'dash', playerId: p.id, x: p.x, y: p.y + 0.8 });
    }

    // Coyote time & Jump
    if (p.grounded) p.coyoteTimer = 0.12;
    else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    if (input.jumpPressed && p.coyoteTimer > 0) {
      p.vy = GAME_CONSTANTS.JUMP_SPEED;
      p.grounded = false;
      p.coyoteTimer = 0;
    }

    // Jetpack overheat recovery & balanced hover-aware thruster curve
    if (p.jetOverheated && p.fuel >= GAME_CONSTANTS.FUEL_OVERHEAT_RECOVER) {
      p.jetOverheated = false;
    }

    const canJet = !p.jetOverheated && p.fuel > 0.5;
    const wantsJet = input.jet && canJet;
    p.prevJetting = p.jetting;
    p.jetting = wantsJet;

    if (wantsJet) {
      // Smoothly modulate thrust: stronger when catching a fall, gentle taper above cruise climb speed
      let thrustMult = 1.0;
      let burnMult = 1.0;
      if (p.vy < -1.2) {
        // Braking fall catch — gives that iconic responsive Mini Militia hover control
        const fallRatio = clamp(-p.vy / GAME_CONSTANTS.MAX_FALL_SPEED, 0, 1);
        thrustMult = 1.0 + (GAME_CONSTANTS.JETPACK_BRAKE_MULT - 1.0) * fallRatio;
        burnMult = 1.0 + (GAME_CONSTANTS.FUEL_BRAKE_BURN_MULT - 1.0) * fallRatio;
      } else if (p.vy > GAME_CONSTANTS.JETPACK_CRUISE_VY) {
        // Gently taper upward acceleration near cruise ceiling so you glide instead of rocketing
        const excess = (p.vy - GAME_CONSTANTS.JETPACK_CRUISE_VY) /
          Math.max(0.5, GAME_CONSTANTS.JETPACK_MAX_UP_SPEED - GAME_CONSTANTS.JETPACK_CRUISE_VY);
        thrustMult = Math.max(0.35, 1.0 - excess * 0.65);
        burnMult = 0.9;
      }

      p.vy += GAME_CONSTANTS.JETPACK_THRUST * thrustMult * dt;
      if (p.vy > GAME_CONSTANTS.JETPACK_MAX_UP_SPEED) {
        // Softly damp back down toward max jet climb speed rather than hard snapping
        p.vy += (GAME_CONSTANTS.JETPACK_MAX_UP_SPEED - p.vy) * Math.min(1, 10 * dt);
      }

      // Subtle directional steering boost while jetting
      if (hasMoveInput) {
        p.vx += clamp(input.moveX, -1, 1) * GAME_CONSTANTS.JETPACK_HORIZ_BOOST * dt;
        const maxAirVx = GAME_CONSTANTS.MOVE_SPEED * 1.12;
        if (Math.abs(p.vx) > maxAirVx && p.dashTimer <= 0) {
          p.vx = Math.sign(p.vx) * maxAirVx;
        }
      }

      p.fuel = Math.max(0, p.fuel - GAME_CONSTANTS.FUEL_BURN_RATE * burnMult * dt);
      p.fuelRegenDelay = GAME_CONSTANTS.FUEL_REGEN_DELAY;
      if (p.fuel <= 0.5) {
        p.fuel = 0;
        p.jetOverheated = true;
        p.jetting = false;
      }

      const targetPower = clamp(thrustMult * 0.78, 0.35, 1.0);
      p.jetPower += (targetPower - p.jetPower) * Math.min(1, 14 * dt);
    } else {
      // Variable jump cut when releasing thrust early while climbing fast
      if (p.prevJetting && p.vy > 4.2) {
        p.vy *= GAME_CONSTANTS.JUMP_CUT_MULT;
      }
      if (p.fuelRegenDelay > 0) {
        p.fuelRegenDelay = Math.max(0, p.fuelRegenDelay - dt);
      } else {
        const regen = p.grounded ? GAME_CONSTANTS.FUEL_REGEN_GROUND : GAME_CONSTANTS.FUEL_REGEN_AIR;
        p.fuel = Math.min(GAME_CONSTANTS.MAX_FUEL, p.fuel + regen * dt);
      }
      p.jetPower += (0 - p.jetPower) * Math.min(1, 12 * dt);
    }

    // Balanced Gravity with apex hang-time & slightly snappier descent
    let gravMult = 1.0;
    if (!p.grounded && !p.jetting) {
      if (Math.abs(p.vy) < GAME_CONSTANTS.APEX_VY_THRESHOLD) {
        gravMult = GAME_CONSTANTS.APEX_GRAVITY_MULT;
      } else if (p.vy < -GAME_CONSTANTS.APEX_VY_THRESHOLD) {
        gravMult = GAME_CONSTANTS.FALL_GRAVITY_MULT;
      }
    }
    p.vy -= GAME_CONSTANTS.GRAVITY * gravMult * dt;
    if (p.vy < -GAME_CONSTANTS.MAX_FALL_SPEED) p.vy = -GAME_CONSTANTS.MAX_FALL_SPEED;

    const prevX = p.x;
    const wasGrounded = p.grounded;
    const preLandVy = p.vy;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    resolvePlayerCollisions(p, map);
    if (!wasGrounded && p.grounded && preLandVy < -4.0) {
      world.events.push({
        type: 'land',
        playerId: p.id,
        x: p.x,
        y: p.y,
        impactSpeed: Math.min(1, Math.abs(preLandVy) / GAME_CONSTANTS.MAX_FALL_SPEED),
      });
    }
    if (p.grounded) {
      p.walkDist += Math.abs(p.x - prevX);
    }

    // Shooting (supports infinite ammo so midair dogfights never stall!)
    const wDef = WEAPONS[p.weaponId];
    if (input.fire && p.fireCooldown <= 0 && (GAME_CONSTANTS.INFINITE_AMMO || p.reloadTimer <= 0)) {
      if (GAME_CONSTANTS.INFINITE_AMMO || p.ammo[p.weaponId] > 0) {
        if (!GAME_CONSTANTS.INFINITE_AMMO) {
          p.ammo[p.weaponId] -= 1;
        } else {
          p.ammo[p.weaponId] = wDef.magSize;
        }
        p.fireCooldown = 1 / wDef.fireRate;
        const muzzleX = p.x + Math.cos(p.aimAngle) * 1.05;
        const muzzleY = p.y + 1.05 + Math.sin(p.aimAngle) * 1.05;

        for (let i = 0; i < wDef.pellets; i++) {
          const spreadOffset = (Math.random() - 0.5) * wDef.spread;
          const angle = p.aimAngle + spreadOffset;
          const proj: ProjectileState = {
            id: nextEntityId('pr'),
            ownerId: p.id,
            weaponId: wDef.id,
            x: muzzleX,
            y: muzzleY,
            prevX: p.x,
            prevY: p.y + 1.05,
            vx: Math.cos(angle) * wDef.projectileSpeed,
            vy: Math.sin(angle) * wDef.projectileSpeed,
            damage: wDef.damage,
            blastRadius: wDef.blastRadius,
            knockback: wDef.knockback,
            life: 0,
            maxLife: wDef.maxLife,
            color: wDef.accentHex,
            piercing: wDef.piercing,
            hitIds: wDef.piercing ? [] : undefined,
            bounces: wDef.bounces,
          };
          world.projectiles.push(proj);
        }

        world.events.push({
          type: 'shoot',
          ownerId: p.id,
          weaponId: wDef.id,
          x: muzzleX,
          y: muzzleY,
          angle: p.aimAngle,
        });

        // Recoil impulse (tuned heavier for Bazooka / Railgun / Shotgun, crisp for SMG)
        if (
          wDef.id === 'rocket' ||
          wDef.id === 'grenade_launcher' ||
          wDef.id === 'shotgun' ||
          wDef.id === 'sniper' ||
          wDef.id === 'railgun'
        ) {
          const airScale = p.grounded ? 0.78 : 1.08;
          const force =
            wDef.id === 'rocket'
              ? 3.4
              : wDef.id === 'railgun'
                ? 2.2
                : wDef.id === 'grenade_launcher'
                  ? 1.9
                  : wDef.id === 'shotgun'
                    ? 1.8
                    : 1.0;
          p.vx -= Math.cos(p.aimAngle) * force * airScale;
          if (!p.grounded) {
            p.vy -= Math.sin(p.aimAngle) * force * 0.35;
          }
        }

        if (!GAME_CONSTANTS.INFINITE_AMMO && p.ammo[p.weaponId] === 0) {
          p.reloadTimer = wDef.reloadTime;
        }
      } else {
        p.reloadTimer = wDef.reloadTime;
      }
    }

    // Grenade throw (infinite grenades with short cooldown for fluid nonstop throwing)
    if (
      input.grenadePressed &&
      p.grenadeCooldown <= 0 &&
      (GAME_CONSTANTS.INFINITE_GRENADES || p.grenades > 0)
    ) {
      if (!GAME_CONSTANTS.INFINITE_GRENADES) {
        p.grenades -= 1;
      }
      p.grenadeCooldown = GAME_CONSTANTS.GRENADE_COOLDOWN;
      const g: GrenadeState = {
        id: nextEntityId('gr'),
        ownerId: p.id,
        x: p.x + Math.cos(p.aimAngle) * 0.7,
        y: p.y + 1.2 + Math.sin(p.aimAngle) * 0.5,
        vx: Math.cos(p.aimAngle) * GAME_CONSTANTS.GRENADE_SPEED + p.vx * 0.35,
        vy: Math.sin(p.aimAngle) * GAME_CONSTANTS.GRENADE_SPEED + 4.2,
        fuse: GAME_CONSTANTS.GRENADE_FUSE,
        rot: 0,
      };
      world.grenades.push(g);
    }

    // Pickups
    for (const pk of world.pickups) {
      if (!pk.active) continue;
      if (Math.hypot(p.x - pk.x, p.y + 0.85 - pk.y) < 1.35) {
        let taken = false;
        if (pk.kind === 'medkit' && p.hp < GAME_CONSTANTS.MAX_HP) {
          p.hp = Math.min(GAME_CONSTANTS.MAX_HP, p.hp + 90);
          taken = true;
        } else if (pk.kind === 'fuel' && p.fuel < GAME_CONSTANTS.MAX_FUEL) {
          p.fuel = GAME_CONSTANTS.MAX_FUEL;
          p.grenades = Math.min(GAME_CONSTANTS.MAX_GRENADES, p.grenades + 2);
          taken = true;
        } else if (pk.kind === 'ammo') {
          p.ammo = createDefaultAmmo();
          p.grenades = Math.min(GAME_CONSTANTS.MAX_GRENADES, p.grenades + 3);
          p.reloadTimer = 0;
          taken = true;
        } else if (pk.kind === 'rocket') {
          p.ammo.rocket = WEAPONS.rocket.magSize;
          p.weaponId = 'rocket';
          p.reloadTimer = 0;
          taken = true;
        }
        if (taken) {
          pk.active = false;
          pk.respawnTimer = GAME_CONSTANTS.PICKUP_RESPAWN_TIME;
          world.events.push({ type: 'pickup', playerId: p.id, kind: pk.kind, x: pk.x, y: pk.y });
        }
      }
    }
  }

  // Respawn pickups
  for (const pk of world.pickups) {
    if (!pk.active) {
      pk.respawnTimer -= dt;
      if (pk.respawnTimer <= 0) {
        pk.active = true;
        pk.respawnTimer = 0;
      }
    }
  }

  // Update projectiles
  const aliveProjs: ProjectileState[] = [];
  for (const pr of world.projectiles) {
    pr.life += dt;
    if (pr.life >= pr.maxLife) {
      if (pr.weaponId === 'grenade_launcher' && pr.blastRadius > 0) {
        triggerExplosion(world, pr.x, pr.y, pr.blastRadius, pr.damage, pr.ownerId, pr.weaponId, pr.knockback);
      }
      continue;
    }
    pr.prevX = pr.x;
    pr.prevY = pr.y;
    if (pr.weaponId === 'rocket') {
      // Heavy bazooka rocket motor acceleration
      const speed = Math.hypot(pr.vx, pr.vy) || 1;
      const targetSpeed = Math.min(38, speed + 18 * dt);
      pr.vx = (pr.vx / speed) * targetSpeed;
      pr.vy = (pr.vy / speed) * targetSpeed - GAME_CONSTANTS.GRAVITY * 0.05 * dt;
    } else if (pr.weaponId === 'grenade_launcher') {
      // Arcing mortar shell affected by gravity
      pr.vy -= GAME_CONSTANTS.GRAVITY * 0.9 * dt;
    } else if (pr.weaponId === 'flamethrower') {
      // Flames expand & gently rise as they lose forward momentum
      pr.vx *= Math.max(0, 1 - 2.4 * dt);
      pr.vy += 4.5 * dt;
    }
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;

    let hit = false;

    // World bounds
    if (pr.x < -map.width - 1 || pr.x > map.width + 1 || pr.y < map.floorY || pr.y > map.ceilingY + 2) {
      if (pr.weaponId === 'grenade_launcher' && pr.bounces && pr.bounces > 0) {
        pr.bounces -= 1;
        if (pr.y < map.floorY) {
          pr.y = map.floorY + 0.15;
          pr.vy = Math.abs(pr.vy) * 0.62;
          pr.vx *= 0.85;
        } else {
          pr.vx = -pr.vx * 0.65;
        }
        world.events.push({ type: 'bounce', x: pr.x, y: pr.y });
      } else {
        hit = true;
      }
    }

    // Platform hit (grenade launcher bounces off walls/floors!)
    if (!hit) {
      for (const plat of map.platforms) {
        if (segmentIntersectsRect(pr.prevX, pr.prevY, pr.x, pr.y, plat)) {
          if (pr.weaponId === 'grenade_launcher' && pr.bounces && pr.bounces > 0) {
            pr.bounces -= 1;
            const dx = Math.abs(pr.prevX - plat.x) - plat.w * 0.5;
            const dy = Math.abs(pr.prevY - plat.y) - plat.h * 0.5;
            if (dx > dy) {
              pr.vx = -pr.vx * 0.68;
            } else {
              pr.vy = -pr.vy * 0.62;
              pr.vx *= 0.86;
            }
            pr.x = pr.prevX + pr.vx * dt * 0.5;
            pr.y = pr.prevY + pr.vy * dt * 0.5;
            world.events.push({ type: 'bounce', x: pr.x, y: pr.y });
          } else {
            hit = true;
          }
          break;
        }
      }
    }

    // Player hit (supports piercing railgun shots through multiple targets)
    if (!hit) {
      for (const pl of world.players) {
        if (!pl.alive || pl.id === pr.ownerId) continue;
        if (pr.piercing && pr.hitIds?.includes(pl.id)) continue;
        if (segmentHitsPlayer(pr.prevX, pr.prevY, pr.x, pr.y, pl)) {
          const sp = Math.hypot(pr.vx, pr.vy) || 1;
          if (pr.piercing) {
            pr.hitIds?.push(pl.id);
            applyDamageToPlayer(
              world,
              pl,
              pr.damage,
              pr.ownerId,
              pr.weaponId,
              (pr.vx / sp) * pr.knockback,
              (pr.vy / sp) * pr.knockback * 0.45 + 1.5
            );
            triggerExplosion(world, pr.x, pr.y, pr.blastRadius, Math.round(pr.damage * 0.35), pr.ownerId, pr.weaponId, pr.knockback * 0.4);
            continue;
          }
          hit = true;
          if (pr.blastRadius <= 0) {
            applyDamageToPlayer(
              world,
              pl,
              pr.damage,
              pr.ownerId,
              pr.weaponId,
              (pr.vx / sp) * pr.knockback,
              (pr.vy / sp) * pr.knockback * 0.45 + 1.5
            );
          }
          break;
        }
      }
    }

    if (hit) {
      if (pr.blastRadius > 0) {
        triggerExplosion(world, pr.x, pr.y, pr.blastRadius, pr.damage, pr.ownerId, pr.weaponId, pr.knockback);
      }
    } else {
      aliveProjs.push(pr);
    }
  }
  world.projectiles = aliveProjs;

  // Update grenades
  const aliveGrenades: GrenadeState[] = [];
  for (const g of world.grenades) {
    g.fuse -= dt;
    // Realistic air drag and balanced arc gravity
    const dragFactor = Math.max(0, 1 - GAME_CONSTANTS.GRENADE_AIR_DRAG * dt);
    g.vx *= dragFactor;
    g.vy -= GAME_CONSTANTS.GRAVITY * 0.92 * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.rot += g.vx * 0.85 * dt;

    let bounced = false;
    if (g.x < -map.width + 0.25) {
      g.x = -map.width + 0.25;
      g.vx = -g.vx * 0.56;
      bounced = true;
    } else if (g.x > map.width - 0.25) {
      g.x = map.width - 0.25;
      g.vx = -g.vx * 0.56;
      bounced = true;
    }
    if (g.y < map.floorY + 0.22) {
      g.y = map.floorY + 0.22;
      if (Math.abs(g.vy) > 1.8) bounced = true;
      g.vy = -g.vy * 0.46;
      if (Math.abs(g.vy) < 0.7) g.vy = 0;
      g.vx *= GAME_CONSTANTS.GRENADE_ROLL_FRICTION;
    }

    for (const plat of map.platforms) {
      if (pointInsideRect(g.x, g.y, plat)) {
        const dxL = Math.abs(g.x - (plat.x - plat.w * 0.5));
        const dxR = Math.abs(plat.x + plat.w * 0.5 - g.x);
        const dyT = Math.abs(plat.y + plat.h * 0.5 - g.y);
        const dyB = Math.abs(g.y - (plat.y - plat.h * 0.5));
        const m = Math.min(dxL, dxR, dyT, dyB);
        if (m === dyT) {
          g.y = plat.y + plat.h * 0.5 + 0.22;
          if (Math.abs(g.vy) > 1.8) bounced = true;
          g.vy = -g.vy * 0.48;
          g.vx *= 0.82;
        } else if (m === dyB) {
          g.y = plat.y - plat.h * 0.5 - 0.22;
          g.vy = -g.vy * 0.48;
          bounced = true;
        } else if (m === dxL) {
          g.x = plat.x - plat.w * 0.5 - 0.22;
          g.vx = -g.vx * 0.55;
          bounced = true;
        } else {
          g.x = plat.x + plat.w * 0.5 + 0.22;
          g.vx = -g.vx * 0.55;
          bounced = true;
        }
      }
    }

    if (bounced) {
      world.events.push({ type: 'bounce', x: g.x, y: g.y });
    }

    if (g.fuse <= 0) {
      triggerExplosion(
        world,
        g.x,
        g.y,
        GAME_CONSTANTS.GRENADE_BLAST_RADIUS,
        GAME_CONSTANTS.GRENADE_DAMAGE,
        g.ownerId,
        'grenade',
        16
      );
    } else {
      aliveGrenades.push(g);
    }
  }
  world.grenades = aliveGrenades;
}
