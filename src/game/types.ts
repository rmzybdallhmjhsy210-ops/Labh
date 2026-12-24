export type GamePhase = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';

export type WeaponId =
  | 'rifle'
  | 'shotgun'
  | 'sniper'
  | 'rocket'
  | 'minigun'
  | 'railgun'
  | 'plasma'
  | 'flamethrower';

export type MapId =
  | 'canyon_outpost'
  | 'steel_bridge'
  | 'snow_citadel'
  | 'volcano_foundry';

export type BotArchetype = 'rusher' | 'sniper' | 'flanker';

export type ScopeStyle =
  | 'none'
  | 'reddot'
  | 'wide'
  | 'sniper50'
  | 'missile'
  | 'heavy'
  | 'rail'
  | 'plasma';

export interface WeaponDef {
  id: WeaponId;
  nameAr: string;
  roleAr: string;
  key: string;
  damage: number;
  fireRate: number; // shots per second
  projectileSpeed: number;
  magSize: number;
  reloadTime: number; // seconds
  pellets: number;
  spread: number; // radians
  blastRadius: number;
  knockback: number;
  color: string;
  accentHex: number;
  zoomLevels: number[];
  scopeStyle: ScopeStyle;
  scopeLabelAr: string;
  maxLife: number;
  piercing?: boolean;
}

export const WEAPON_ORDER: WeaponId[] = [
  'rifle',
  'shotgun',
  'sniper',
  'rocket',
  'minigun',
  'railgun',
  'plasma',
  'flamethrower',
];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  rifle: {
    id: 'rifle',
    nameAr: 'رشاش هجومي',
    roleAr: 'إطلاق متوازن وسريع',
    key: '1',
    damage: 18,
    fireRate: 8.5,
    projectileSpeed: 46,
    magSize: 99,
    reloadTime: 0.4,
    pellets: 1,
    spread: 0.035,
    blastRadius: 0,
    knockback: 3.4,
    color: '#e5b869',
    accentHex: 0xe5b869,
    zoomLevels: [1, 1.8, 3],
    scopeStyle: 'reddot',
    scopeLabelAr: 'منظار سريع',
    maxLife: 1.8,
  },
  shotgun: {
    id: 'shotgun',
    nameAr: 'شوتغن قتالي',
    roleAr: 'ضرر قوي للمدى القريب',
    key: '2',
    damage: 13,
    fireRate: 1.65,
    projectileSpeed: 34,
    magSize: 99,
    reloadTime: 0.4,
    pellets: 7,
    spread: 0.25,
    blastRadius: 0,
    knockback: 6.2,
    color: '#e07a5f',
    accentHex: 0xe07a5f,
    zoomLevels: [1, 1.4],
    scopeStyle: 'wide',
    scopeLabelAr: 'منظار واسع',
    maxLife: 1.1,
  },
  sniper: {
    id: 'sniper',
    nameAr: 'قناصة 50×',
    roleAr: 'منظار 50× ومدى خارق',
    key: '3',
    damage: 96,
    fireRate: 1.0,
    projectileSpeed: 84,
    magSize: 99,
    reloadTime: 0.5,
    pellets: 1,
    spread: 0.002,
    blastRadius: 0,
    knockback: 10.5,
    color: '#73b3d9',
    accentHex: 0x73b3d9,
    zoomLevels: [1, 4, 12, 25, 50],
    scopeStyle: 'sniper50',
    scopeLabelAr: 'منظار قناصة',
    maxLife: 2.8,
  },
  rocket: {
    id: 'rocket',
    nameAr: 'قاذف صواريخ',
    roleAr: 'انفجار واسع ومؤثر',
    key: '4',
    damage: 92,
    fireRate: 0.9,
    projectileSpeed: 24,
    magSize: 99,
    reloadTime: 0.5,
    pellets: 1,
    spread: 0.018,
    blastRadius: 4.2,
    knockback: 15,
    color: '#f26a4b',
    accentHex: 0xf26a4b,
    zoomLevels: [1, 2, 4],
    scopeStyle: 'missile',
    scopeLabelAr: 'منظار صواريخ',
    maxLife: 3.2,
  },
  minigun: {
    id: 'minigun',
    nameAr: 'مدفع دوار',
    roleAr: 'وابل رصاص متواصل',
    key: '5',
    damage: 13,
    fireRate: 18,
    projectileSpeed: 48,
    magSize: 99,
    reloadTime: 0.4,
    pellets: 1,
    spread: 0.08,
    blastRadius: 0,
    knockback: 2.5,
    color: '#f2b84b',
    accentHex: 0xf2b84b,
    zoomLevels: [1, 1.5, 2.5],
    scopeStyle: 'heavy',
    scopeLabelAr: 'تصويب ثقيل',
    maxLife: 1.6,
  },
  railgun: {
    id: 'railgun',
    nameAr: 'مدفع ليزر',
    roleAr: 'شعاع خارق للدروع',
    key: '6',
    damage: 120,
    fireRate: 0.72,
    projectileSpeed: 96,
    magSize: 99,
    reloadTime: 0.5,
    pellets: 1,
    spread: 0.001,
    blastRadius: 1.6,
    knockback: 13,
    color: '#4de8ff',
    accentHex: 0x4de8ff,
    zoomLevels: [1, 6, 20, 40],
    scopeStyle: 'rail',
    scopeLabelAr: 'منظار طاقة',
    maxLife: 2.8,
    piercing: true,
  },
  plasma: {
    id: 'plasma',
    nameAr: 'بندقية بلازما',
    roleAr: 'كرات طاقة متفجرة',
    key: '7',
    damage: 42,
    fireRate: 3.2,
    projectileSpeed: 36,
    magSize: 99,
    reloadTime: 0.4,
    pellets: 1,
    spread: 0.03,
    blastRadius: 2.2,
    knockback: 7.5,
    color: '#b07cff',
    accentHex: 0xb07cff,
    zoomLevels: [1, 2, 5],
    scopeStyle: 'plasma',
    scopeLabelAr: 'منظار بلازما',
    maxLife: 2.2,
  },
  flamethrower: {
    id: 'flamethrower',
    nameAr: 'قاذف لهب',
    roleAr: 'موجة نار حارقة',
    key: '8',
    damage: 12,
    fireRate: 15,
    projectileSpeed: 20,
    magSize: 99,
    reloadTime: 0.3,
    pellets: 2,
    spread: 0.2,
    blastRadius: 1.2,
    knockback: 1.8,
    color: '#ff6f2e',
    accentHex: 0xff6f2e,
    zoomLevels: [1, 1.3],
    scopeStyle: 'wide',
    scopeLabelAr: 'مدى قريب',
    maxLife: 0.42,
  },
};

export interface RectPlatform {
  id: string;
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  depth: number;
  material: 'sandstone' | 'concrete' | 'steel' | 'crate' | 'ice' | 'obsidian';
  oneWay?: boolean;
}

export interface PickupSpawn {
  id: string;
  x: number;
  y: number;
  kind: 'medkit' | 'fuel' | 'ammo' | 'rocket';
}

export interface MapTheme {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  groundTint: number;
  laneTint: number;
  cliffTint: number;
  mesaColors: number[];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  rimColor: number;
  rockColor: number;
  accentGlow?: number;
}

export interface MapDef {
  id: MapId;
  nameAr: string;
  descriptionAr: string;
  badgeAr: string;
  width: number; // half width from -width to +width
  floorY: number;
  ceilingY: number;
  theme: MapTheme;
  platforms: RectPlatform[];
  spawnPoints: { x: number; y: number }[];
  pickupSpawns: PickupSpawn[];
}

export const PLAYER_PALETTES = [
  { name: 'زيتوني', suit: 0x5c7344, trim: 0xd9a74a, hex: '#7c9a5a' },
  { name: 'بحري', suit: 0x3b6c94, trim: 0x8fd3fe, hex: '#4d8ec4' },
  { name: 'قرمزي', suit: 0x9e3e3b, trim: 0xf2a65a, hex: '#c8504c' },
  { name: 'رملي', suit: 0xb28b52, trim: 0x3a4238, hex: '#d4ab6f' },
  { name: 'فيروزي', suit: 0x2e7a78, trim: 0xe6e0c5, hex: '#42a3a0' },
  { name: 'برتقالي', suit: 0xb85e2c, trim: 0xf7d08a, hex: '#d97841' },
  { name: 'الشبح', suit: 0x3e4452, trim: 0x67e8f9, hex: '#64748b' },
  { name: 'الزمردي', suit: 0x216e4e, trim: 0xa7f3d0, hex: '#34d399' },
  { name: 'الملكي', suit: 0x563d7c, trim: 0xe9d5ff, hex: '#8b5cf6' },
  { name: 'الثلجي', suit: 0xcbd5e1, trim: 0x0ea5e9, hex: '#e2e8f0' },
  { name: 'الذهبي', suit: 0x8f6b20, trim: 0xfef08a, hex: '#eab308' },
  { name: 'البركاني', suit: 0x2f2523, trim: 0xff6b35, hex: '#f97316' },
];

export const GAME_CONSTANTS = {
  PLAYER_WIDTH: 0.92,
  PLAYER_HEIGHT: 1.65,
  MAX_HP: 450,
  HP_REGEN_DELAY: 3.4, // seconds after last hit before auto armor shield regen
  HP_REGEN_RATE: 18, // HP per second
  MAX_FUEL: 220,
  MAX_GRENADES: 99,
  INFINITE_AMMO: true,
  INFINITE_GRENADES: true,
  GRENADE_COOLDOWN: 0.65,
  // Balanced Mini Militia-style gravity with apex hang-time and controlled fall
  GRAVITY: 19.5,
  APEX_GRAVITY_MULT: 0.78,
  APEX_VY_THRESHOLD: 2.4,
  FALL_GRAVITY_MULT: 1.14,
  MOVE_SPEED: 9.2,
  GROUND_ACCEL: 58,
  GROUND_FRICTION: 44,
  AIR_ACCEL: 26,
  AIR_DRAG: 4.2,
  // Smooth, expansive hover-aware jetpack tuning
  JETPACK_THRUST: 29.0,
  JETPACK_BRAKE_MULT: 1.5,
  JETPACK_CRUISE_VY: 6.0,
  JETPACK_MAX_UP_SPEED: 8.0,
  JETPACK_HORIZ_BOOST: 9.0,
  MAX_UP_SPEED: 10.2,
  MAX_FALL_SPEED: 13.8,
  JUMP_SPEED: 9.8,
  JUMP_CUT_MULT: 0.65,
  FUEL_BURN_RATE: 12,
  FUEL_BRAKE_BURN_MULT: 1.12,
  FUEL_REGEN_DELAY: 0.25,
  FUEL_REGEN_GROUND: 68,
  FUEL_REGEN_AIR: 26,
  FUEL_OVERHEAT_RECOVER: 28,
  GRENADE_FUSE: 2.0,
  GRENADE_BLAST_RADIUS: 4.5,
  GRENADE_DAMAGE: 92,
  GRENADE_SPEED: 18.5,
  GRENADE_AIR_DRAG: 0.32,
  GRENADE_ROLL_FRICTION: 0.86,
  RESPAWN_TIME: 2.4,
  DASH_COOLDOWN: 1.8,
  DASH_SPEED: 18.5,
  MELEE_RANGE: 2.2,
  MELEE_DAMAGE: 42,
  PICKUP_RESPAWN_TIME: 12,
  MATCH_DEFAULT_TARGET_KILLS: 10,
  MATCH_TIME_LIMIT: 300, // seconds
  MAX_ROOM_PLAYERS: 8,
};

export interface PlayerInput {
  moveX: number; // -1 to 1
  jet: boolean;
  jumpPressed: boolean;
  aimAngle: number; // radians, 0 = +X, PI/2 = +Y
  fire: boolean;
  grenadePressed: boolean;
  reloadPressed: boolean;
  dashPressed: boolean;
  weaponId?: WeaponId;
}

export interface PlayerState {
  id: string;
  name: string;
  isBot: boolean;
  botArchetype?: BotArchetype;
  paletteIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jetting: boolean;
  jetPower: number; // 0..1 smoothed thruster output
  jetOverheated: boolean;
  fuelRegenDelay: number;
  prevJetting: boolean;
  hp: number;
  hpRegenDelay: number;
  fuel: number;
  weaponId: WeaponId;
  ammo: Record<WeaponId, number>;
  reloadTimer: number;
  fireCooldown: number;
  grenades: number;
  grenadeCooldown: number;
  dashCooldown: number;
  dashTimer: number;
  respawnTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  kills: number;
  deaths: number;
  streak: number;
  alive: boolean;
  walkDist: number;
  // AI internal runtime fields
  aiDecisionTimer: number;
  aiTargetId: string | null;
  aiStrafeDir: 1 | -1;
  aiTelegraphTimer: number;
  aiLastFireTime: number;
}

export interface ProjectileState {
  id: string;
  ownerId: string;
  weaponId: WeaponId;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  blastRadius: number;
  knockback: number;
  life: number;
  maxLife: number;
  color: number;
  piercing?: boolean;
  hitIds?: string[];
}

export interface GrenadeState {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  rot: number;
}

export interface PickupState {
  id: string;
  x: number;
  y: number;
  kind: 'medkit' | 'fuel' | 'ammo' | 'rocket';
  active: boolean;
  respawnTimer: number;
}

export interface KillFeedItem {
  id: string;
  killerName: string;
  victimName: string;
  weaponNameAr: string;
  time: number;
}

export type SimEvent =
  | { type: 'shoot'; ownerId: string; weaponId: WeaponId; x: number; y: number; angle: number }
  | { type: 'hit'; targetId: string; attackerId: string; x: number; y: number; damage: number; heavy: boolean }
  | { type: 'explosion'; x: number; y: number; radius: number; ownerId: string }
  | { type: 'kill'; killerId: string; victimId: string; killerName: string; victimName: string; weaponId: WeaponId }
  | { type: 'pickup'; playerId: string; kind: PickupState['kind']; x: number; y: number }
  | { type: 'bounce'; x: number; y: number }
  | { type: 'dash'; playerId: string; x: number; y: number }
  | { type: 'land'; playerId: string; x: number; y: number; impactSpeed: number };

export interface WorldState {
  mapId: MapId;
  phase: 'lobby' | 'playing' | 'gameover';
  timeElapsed: number;
  targetKills: number;
  timeLimit: number;
  winnerId: string | null;
  winnerName: string | null;
  players: PlayerState[];
  projectiles: ProjectileState[];
  grenades: GrenadeState[];
  pickups: PickupState[];
  killFeed: KillFeedItem[];
  events: SimEvent[];
}

export interface RoomSummary {
  code: string;
  name: string;
  hostName: string;
  mapId: MapId;
  playerCount: number;
  humanCount: number;
  maxPlayers: number;
  botCount: number;
  targetKills: number;
  status: 'lobby' | 'playing' | 'gameover';
}

export interface RoomMemberInfo {
  id: string;
  name: string;
  paletteIndex: number;
  isHost: boolean;
  isBot: boolean;
}

export interface RoomLobbySnapshot {
  code: string;
  name: string;
  hostId: string;
  mapId: MapId;
  botCount: number;
  targetKills: number;
  status: 'lobby' | 'playing' | 'gameover';
  members: RoomMemberInfo[];
}

export interface NetworkInfo {
  port: number;
  urls: string[];
  hostname: string;
  primaryIp: string | null;
}

// WebSocket protocol messages
export type ClientMessage =
  | { type: 'list_rooms' }
  | { type: 'create_room'; playerName: string; roomName?: string; mapId: MapId; botCount: number; targetKills: number; paletteIndex?: number }
  | { type: 'join_room'; code: string; playerName: string; paletteIndex?: number }
  | { type: 'leave_room' }
  | { type: 'update_room_settings'; mapId?: MapId; botCount?: number; targetKills?: number }
  | { type: 'start_match' }
  | { type: 'rematch' }
  | { type: 'input'; input: PlayerInput }
  | { type: 'ping'; ts: number };

export type ServerMessage =
  | { type: 'welcome'; clientId: string }
  | { type: 'rooms_list'; rooms: RoomSummary[] }
  | { type: 'room_joined'; room: RoomLobbySnapshot; youId: string }
  | { type: 'room_updated'; room: RoomLobbySnapshot }
  | { type: 'room_left' }
  | { type: 'match_started'; mapId: MapId; state: WorldState }
  | { type: 'state'; state: WorldState; serverTime: number }
  | { type: 'error'; message: string }
  | { type: 'pong'; ts: number };
