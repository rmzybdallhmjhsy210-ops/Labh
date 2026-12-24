import { segmentIntersectsRect } from './physics.ts';
import type { MapDef, PlayerState, RectPlatform } from './types.ts';

export interface VisibilityResult {
  visible: boolean;
  alpha: number; // 0 (hidden) .. 1 (fully revealed)
  dist: number;
  reason: 'self' | 'clear' | 'wall' | 'far' | 'muzzle';
}

export const BASE_SIGHT_RADIUS = 26;
export const CLOSE_SENSE_RADIUS = 5.5;
export const MUZZLE_REVEAL_RADIUS = 42;
export const MUZZLE_FLASH_WINDOW = 0.7;

/**
 * Returns true when a solid (non-oneWay) obstacle blocks the line of sight
 * between two world coordinates. Thin grated catwalks (< 0.86m tall) allow
 * sight through slightly if looking steeply, while walls/bunkers/thick decks block sight.
 */
export function isSightBlockingPlatform(p: RectPlatform): boolean {
  if (p.oneWay) return false;
  if (p.material === 'steel' && p.h < 0.85) return false;
  return true;
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  map: MapDef
): boolean {
  for (const plat of map.platforms) {
    if (!isSightBlockingPlatform(plat)) continue;
    // Shrink blocker slightly so players peeking right along edges stay visible
    const shrunk: RectPlatform = {
      ...plat,
      w: Math.max(0.2, plat.w - 0.14),
      h: Math.max(0.2, plat.h - 0.14),
    };
    if (segmentIntersectsRect(x1, y1, x2, y2, shrunk)) {
      return false;
    }
  }
  return true;
}

export function computeEffectiveSightRadius(
  viewer: Pick<PlayerState, 'aimAngle'>,
  targetX: number,
  targetY: number,
  viewerX: number,
  viewerY: number,
  zoomLevel: number
): number {
  const base = BASE_SIGHT_RADIUS;
  if (zoomLevel <= 1) return base;

  // Direction match with scoped aim vector grants deep telescopic visibility
  const dx = targetX - viewerX;
  const dy = targetY - viewerY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return base;

  const aimCos = Math.cos(viewer.aimAngle);
  const aimSin = Math.sin(viewer.aimAngle);
  const dot = (dx * aimCos + dy * aimSin) / dist;

  // Narrower sight cone at higher zoom, massive reach along the optic line
  const coneThreshold = zoomLevel >= 20 ? 0.86 : zoomLevel >= 4 ? 0.72 : 0.55;
  if (dot >= coneThreshold) {
    const scopeBonus = Math.min(115, Math.sqrt(zoomLevel) * 18.5);
    return base + scopeBonus;
  }
  // Peripheral vision narrows subtly while zoomed into a scope
  return Math.max(12, base * 0.65);
}

/**
 * Evaluates whether `viewer` can currently see `target` in the tactical fog-of-war.
 * Players hidden inside bunkers/behind solid maze walls are completely concealed.
 */
export function computeVisibility(
  viewer: Pick<PlayerState, 'id' | 'x' | 'y' | 'aimAngle'>,
  target: Pick<PlayerState, 'id' | 'x' | 'y' | 'alive' | 'aiLastFireTime' | 'fireCooldown'>,
  map: MapDef,
  zoomLevel: number,
  recentShotAt: number,
  nowSec: number
): VisibilityResult {
  if (viewer.id === target.id) {
    return { visible: true, alpha: 1, dist: 0, reason: 'self' };
  }
  if (!target.alive) {
    return { visible: false, alpha: 0, dist: 999, reason: 'far' };
  }

  const vx = viewer.x;
  const vy = viewer.y + 1.15;
  const tx = target.x;
  const ty = target.y + 1.0;
  const dist = Math.hypot(tx - vx, ty - vy);

  // Check if target is firing right now (brief acoustic/muzzle reveal within hearing range)
  const recentlyFired = nowSec - recentShotAt <= MUZZLE_FLASH_WINDOW;

  // Direct geometric LOS check through solid walls and enclosed bunkers
  const clear = hasLineOfSight(vx, vy, tx, ty, map);
  if (!clear) {
    // Allow hearing nearby gunfire as a faint blip on radar only — never see body through walls
    if (recentlyFired && dist <= MUZZLE_REVEAL_RADIUS) {
      return { visible: false, alpha: 0, dist, reason: 'muzzle' };
    }
    return { visible: false, alpha: 0, dist, reason: 'wall' };
  }

  const maxSight = computeEffectiveSightRadius(viewer, tx, ty, vx, vy, zoomLevel);

  // Always spot players right next to you with clear LOS
  if (dist <= CLOSE_SENSE_RADIUS) {
    return { visible: true, alpha: 1, dist, reason: 'clear' };
  }

  if (dist > maxSight) {
    if (recentlyFired && dist <= Math.max(MUZZLE_REVEAL_RADIUS, maxSight)) {
      return { visible: true, alpha: 0.72, dist, reason: 'muzzle' };
    }
    return { visible: false, alpha: 0, dist, reason: 'far' };
  }

  // Smooth fade at outer 20% of sight radius
  const fadeStart = maxSight * 0.78;
  const alpha =
    dist <= fadeStart ? 1 : Math.max(0.18, 1 - (dist - fadeStart) / (maxSight - fadeStart));
  return { visible: true, alpha, dist, reason: 'clear' };
}

/**
 * Casts a ray from (ox, oy) in direction `angle` up to `maxDist`, returning
 * the hit point and distance against solid world geometry (for scope rangefinder).
 */
export function raycastSolidDistance(
  ox: number,
  oy: number,
  angle: number,
  maxDist: number,
  map: MapDef
): { dist: number; hitX: number; hitY: number; hitSolid: boolean } {
  const step = 0.75;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let prevX = ox;
  let prevY = oy;

  for (let d = step; d <= maxDist; d += step) {
    const cx = ox + dx * d;
    const cy = oy + dy * d;
    if (cx < -map.width || cx > map.width || cy < map.floorY || cy > map.ceilingY) {
      return { dist: Math.round(d * 10) / 10, hitX: cx, hitY: cy, hitSolid: true };
    }
    for (const plat of map.platforms) {
      if (!isSightBlockingPlatform(plat)) continue;
      if (segmentIntersectsRect(prevX, prevY, cx, cy, plat)) {
        return { dist: Math.round(d * 10) / 10, hitX: cx, hitY: cy, hitSolid: true };
      }
    }
    prevX = cx;
    prevY = cy;
  }
  return {
    dist: Math.round(maxDist * 10) / 10,
    hitX: ox + dx * maxDist,
    hitY: oy + dy * maxDist,
    hitSolid: false,
  };
}
