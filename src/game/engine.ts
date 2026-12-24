import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getMap } from './maps.ts';
import {
  GAME_CONSTANTS,
  PLAYER_PALETTES,
  WEAPON_ORDER,
  WEAPONS,
  type BotArchetype,
  type GamePhase,
  type KillFeedItem,
  type MapId,
  type PlayerInput,
  type PlayerState,
  type ScopeStyle,
  type WeaponId,
  type WorldState,
} from './types.ts';
import { createPlayer, createWorld, stepWorld } from './physics.ts';
import { createArenaTextures, type ArenaTextures } from './textures.ts';
import {
  buildArenaEnvironment,
  buildSoldierModel,
  type ArenaBuild,
  type SoldierRig,
} from './models.ts';
import { raycastSolidDistance } from './visibility.ts';
import { soundEngine } from './audio.ts';

export type OpticMode = 'normal' | 'thermal' | 'night';

export interface RadarBlip {
  id: string;
  x: number;
  y: number;
  kind: 'enemy' | 'muzzle';
  color: string;
}

export interface RadarSnapshot {
  myX: number;
  myY: number;
  aimAngle: number;
  mapWidth: number;
  ceilingY: number;
  rangeX: number;
  rangeY: number;
  zoomLevel: number;
  walls: { x: number; y: number; w: number; h: number }[];
  allWalls: { x: number; y: number; w: number; h: number }[];
  blips: RadarBlip[];
  pickups: { x: number; y: number; kind: string }[];
}

export interface ProjectedLabel {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  color: string;
  x: number;
  y: number;
  isMe: boolean;
  alive: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: 'solo' | 'lan';
  mapId: MapId;
  mapNameAr: string;
  timeRemaining: number;
  targetKills: number;
  myId: string;
  hp: number;
  maxHp: number;
  fuel: number;
  maxFuel: number;
  jetOverheated: boolean;
  grenades: number;
  infiniteAmmo: boolean;
  infiniteGrenades: boolean;
  weaponId: WeaponId;
  zoomLevel: number;
  scopeStyle: ScopeStyle;
  scopeLabelAr: string;
  opticMode: OpticMode;
  rangeMeters: number;
  scopeLocked: boolean;
  hiddenEnemyCount: number;
  radar: RadarSnapshot;
  ammo: number;
  magSize: number;
  reloading: boolean;
  reloadRatio: number;
  dashReadyRatio: number;
  kills: number;
  deaths: number;
  alive: boolean;
  respawnTimer: number;
  leaderName: string;
  leaderKills: number;
  winnerId: string | null;
  winnerName: string | null;
  killFeed: KillFeedItem[];
  scoreboard: {
    id: string;
    name: string;
    kills: number;
    deaths: number;
    color: string;
    isBot: boolean;
    isMe: boolean;
  }[];
  labels: ProjectedLabel[];
  hitmarker: number; // 0..1
  cursorX: number;
  cursorY: number;
  muted: boolean;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  grow: number;
  color: THREE.Color;
  gravity: number;
}

const PARTICLE_COUNT = 220;
const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _white = new THREE.Color(0xffffff);
const _flashColor = new THREE.Color(0xfff1d6);

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onSendInput: (input: PlayerInput) => void;
  onMatchEnded: (snap: HudSnapshot) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ArenaTextures;
  private arena: ArenaBuild | null = null;
  private isSoftwareGl: boolean;
  private pmremGenerator: THREE.PMREMGenerator;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private playerLight: THREE.PointLight;

  private phase: GamePhase = 'title';
  private mode: 'solo' | 'lan' = 'solo';
  private myId = 'local_player';
  private mapId: MapId = 'canyon_outpost';
  private world: WorldState;
  private currentMap = getMap('canyon_outpost');

  private soldierRigs = new Map<string, SoldierRig>();
  private projectileMeshes = new Map<string, THREE.Mesh>();
  private grenadeMeshes = new Map<string, THREE.Mesh>();
  private projectileGeo: THREE.BoxGeometry;
  private grenadeGeo: THREE.SphereGeometry;
  private sniperLaser: THREE.Line;

  // Stealth LOS & radar runtime tracking
  private lastShotTime = new Map<string, number>();
  private visibilityMap = new Map<string, { visible: boolean; alpha: number; reason: string }>();
  private opticMode: OpticMode = 'normal';
  private ambientTimer = 0;

  // Particle ring buffer
  private particles: ParticleSlot[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;

  // Simulation / frame timing
  private frameId = 0;
  private destroyed = false;
  private lastTime = 0;
  private lastHudPush = 0;
  private lastInputSend = 0;
  private elapsedClock = 0;
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private hitmarker = 0;
  private matchEndNotified = false;
  private soloSettings = { playerName: 'القائد', botCount: 7, targetKills: 15, paletteIndex: 0 };
  private zoomIndex = 0;
  private currentFov = 48;
  private lastWeaponForZoom: WeaponId = 'rifle';

  // Camera smooth targets
  private camX = 0;
  private camY = 7.5;
  private camZ = 21;
  private lookX = 0;
  private lookY = 6.5;

  // Input state
  private keys = new Set<string>();
  private mouseDown = false;
  private pointerX = 640;
  private pointerY = 360;
  private pendingJump = false;
  private pendingGrenade = false;
  private pendingReload = false;
  private pendingDash = false;
  private pendingWeapon: WeaponId | undefined = undefined;
  private jumpBufferTimer = 0;

  // Touch virtual controls state
  private touchMoveX = 0;
  private touchAimAngle: number | null = null;
  private touchJet = false;
  private touchFire = false;

  // Bound event listeners
  private resizeObserver: ResizeObserver;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: () => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundBlur: () => void;

  // Smoothed LAN visual positions & spring animation states
  private renderPos = new Map<string, { x: number; y: number }>();
  private landSquash = new Map<string, number>();
  private visualTilt = new Map<string, number>();

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.pointerX = width * 0.65;
    this.pointerY = height * 0.48;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdec8a4);
    this.scene.fog = new THREE.FogExp2(0xdcc49e, 0.0115);

    this.camera = new THREE.PerspectiveCamera(48, width / Math.max(1, height), 0.2, 620);
    this.camera.position.set(0, 8.5, 25);

    // Mandatory RoomEnvironment PBR reflections
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.pmremGenerator.dispose();

    // Balanced outdoor lighting rig updated dynamically per world theme (<= 1 shadow caster)
    this.hemiLight = new THREE.HemisphereLight(0xaad0ef, 0xb58657, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 2.0);
    this.sunLight.position.set(28, 42, 26);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -48;
    this.sunLight.shadow.camera.right = 48;
    this.sunLight.shadow.camera.top = 30;
    this.sunLight.shadow.camera.bottom = -12;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 130;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x88b4e3, 0.55);
    this.rimLight.position.set(-22, 14, -20);
    this.scene.add(this.rimLight);

    // Local tactical helmet lamp illuminates dark bunkers & tunnels right around the player
    this.playerLight = new THREE.PointLight(0xffe9c2, 2.8, 32, 1.35);
    this.playerLight.position.set(0, 4, 4);
    this.scene.add(this.playerLight);

    this.textures = createArenaTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.projectileGeo = new THREE.BoxGeometry(0.55, 0.12, 0.12);
    this.grenadeGeo = new THREE.SphereGeometry(0.22, 10, 8);

    // Pooled InstancedMesh particles
    const pGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        size: 0.1,
        grow: 0,
        color: new THREE.Color(0xffffff),
        gravity: 0,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, _white);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // Sniper aim laser helper
    const laserGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(1, 0, 0),
    ]);
    this.sniperLaser = new THREE.Line(
      laserGeo,
      new THREE.LineBasicMaterial({ color: 0xff5a4f, transparent: true, opacity: 0.55 })
    );
    this.sniperLaser.visible = false;
    this.scene.add(this.sniperLaser);

    // Initialize live title background world with bots skirmishing
    this.world = this.buildDemoWorld('canyon_outpost');
    this.loadArena('canyon_outpost');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.boundKeyDown = (e) => {
      if (this.phase === 'lobby' && (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyM') {
        soundEngine.setMuted(!soundEngine.muted);
        this.pushHud(true);
        return;
      }
      if (this.phase === 'playing') {
        soundEngine.unlock();
        if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
          if (!this.keys.has(e.code)) {
            this.pendingJump = true;
            this.jumpBufferTimer = 0.12;
          }
        }
        if (e.code === 'KeyG' && !this.keys.has(e.code)) this.pendingGrenade = true;
        if (e.code === 'KeyR' && !this.keys.has(e.code)) this.pendingReload = true;
        if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') && !this.keys.has(e.code)) {
          this.pendingDash = true;
        }
        if (e.code === 'Digit1') this.pendingWeapon = 'smg';
        if (e.code === 'Digit2') this.pendingWeapon = 'rifle';
        if (e.code === 'Digit3') this.pendingWeapon = 'shotgun';
        if (e.code === 'Digit4') this.pendingWeapon = 'sniper';
        if (e.code === 'Digit5') this.pendingWeapon = 'rocket';
        if (e.code === 'Digit6') this.pendingWeapon = 'grenade_launcher';
        if (e.code === 'Digit7') this.pendingWeapon = 'minigun';
        if (e.code === 'Digit8') this.pendingWeapon = 'railgun';
        if (e.code === 'Digit9') this.pendingWeapon = 'plasma';
        if (e.code === 'Digit0') this.pendingWeapon = 'flamethrower';
        if ((e.code === 'KeyZ' || e.code === 'KeyV') && !this.keys.has(e.code)) {
          this.cycleZoom();
        }
        if (e.code === 'KeyT' && !this.keys.has(e.code)) {
          this.cycleOpticMode();
        }
        if (e.code === 'KeyQ' && !this.keys.has(e.code)) {
          const me = this.getMyPlayer();
          if (me) {
            const idx = WEAPON_ORDER.indexOf(me.weaponId);
            this.pendingWeapon = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
          }
        }
      }
      this.keys.add(e.code);
    };

    this.boundKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this.boundMouseMove = (e) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerX = e.clientX - rect.left;
      this.pointerY = e.clientY - rect.top;
    };

    this.boundMouseDown = (e) => {
      if (this.phase !== 'playing') return;
      const target = e.target as HTMLElement;
      if (target && target.closest('button')) return;
      soundEngine.unlock();
      if (e.button === 2) {
        this.pendingGrenade = true;
      } else if (e.button === 0) {
        this.mouseDown = true;
      }
    };

    this.boundMouseUp = () => {
      this.mouseDown = false;
    };

    this.boundWheel = (e) => {
      if (this.phase !== 'playing') return;
      const me = this.getMyPlayer();
      if (!me) return;
      const idx = WEAPON_ORDER.indexOf(me.weaponId);
      const next = (idx + (e.deltaY > 0 ? 1 : WEAPON_ORDER.length - 1)) % WEAPON_ORDER.length;
      this.pendingWeapon = WEAPON_ORDER[next];
    };

    this.boundContextMenu = (e) => {
      if (this.phase === 'playing') e.preventDefault();
    };

    this.boundBlur = () => {
      this.clearHeldInputs();
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    window.addEventListener('wheel', this.boundWheel, { passive: true });
    window.addEventListener('contextmenu', this.boundContextMenu);
    window.addEventListener('blur', this.boundBlur);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.tick();
  }

  private buildDemoWorld(mapId: MapId): WorldState {
    const map = getMap(mapId);
    const w = createWorld(mapId, 99, 9999);
    const names = ['الصقر', 'الذئب', 'العاصفة', 'الرعد'];
    const archs: BotArchetype[] = ['rusher', 'sniper', 'flanker', 'rusher'];
    names.forEach((n, i) => {
      w.players.push(createPlayer(`demo_${i}`, n, i, map, true, archs[i], i));
    });
    return w;
  }

  private loadArena(mapId: MapId): void {
    this.mapId = mapId;
    this.currentMap = getMap(mapId);
    const th = this.currentMap.theme;
    this.scene.background = new THREE.Color(th.skyColor);
    this.scene.fog = new THREE.FogExp2(th.fogColor, th.fogDensity);
    this.sunLight.color.setHex(th.sunColor);
    this.sunLight.intensity = th.sunIntensity;
    this.hemiLight.color.setHex(th.hemiSky);
    this.hemiLight.groundColor.setHex(th.hemiGround);
    this.rimLight.color.setHex(th.rimColor);

    if (this.arena) {
      this.scene.remove(this.arena.group);
      this.arena.dispose();
    }
    this.arena = buildArenaEnvironment(this.currentMap, this.textures);
    this.scene.add(this.arena.group);

    // Clear old actors/projectiles meshes
    for (const rig of this.soldierRigs.values()) {
      this.scene.remove(rig.root);
      this.scene.remove(rig.shadowDisc);
    }
    this.soldierRigs.clear();
    for (const m of this.projectileMeshes.values()) this.scene.remove(m);
    this.projectileMeshes.clear();
    for (const m of this.grenadeMeshes.values()) this.scene.remove(m);
    this.grenadeMeshes.clear();
    this.renderPos.clear();
  }

  clearHeldInputs(): void {
    this.keys.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchAimAngle = null;
    this.touchJet = false;
    this.touchFire = false;
    soundEngine.updateJetpack(false);
  }

  previewMap(mapId: MapId): void {
    if (this.mapId === mapId) return;
    this.loadArena(mapId);
    if (this.phase === 'title' || this.phase === 'lobby') {
      this.world = this.buildDemoWorld(mapId);
    }
    this.pushHud(true);
  }

  setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== 'playing') {
      this.clearHeldInputs();
    }
    if (phase === 'title' && this.mode === 'lan') {
      this.mode = 'solo';
      this.world = this.buildDemoWorld(this.mapId);
    }
    this.pushHud(true);
  }

  setTouchControls(ctrl: { moveX: number; aimAngle: number | null; jet: boolean; fire: boolean }): void {
    this.touchMoveX = ctrl.moveX;
    this.touchAimAngle = ctrl.aimAngle;
    this.touchJet = ctrl.jet;
    this.touchFire = ctrl.fire;
  }

  triggerTouchGrenade(): void {
    this.pendingGrenade = true;
  }

  triggerTouchReload(): void {
    this.pendingReload = true;
  }

  triggerTouchDash(): void {
    this.pendingDash = true;
  }

  selectWeapon(weaponId: WeaponId): void {
    this.pendingWeapon = weaponId;
    this.zoomIndex = 0;
  }

  cycleZoom(): void {
    const me = this.getMyPlayer();
    const wDef = WEAPONS[me?.weaponId ?? 'rifle'];
    this.zoomIndex = (this.zoomIndex + 1) % wDef.zoomLevels.length;
    if (this.zoomIndex === 0) this.opticMode = 'normal';
    this.pushHud(true);
  }

  cycleOpticMode(): void {
    const modes: OpticMode[] = ['normal', 'thermal', 'night'];
    const idx = modes.indexOf(this.opticMode);
    this.opticMode = modes[(idx + 1) % modes.length];
    this.pushHud(true);
  }

  resetZoom(): void {
    this.zoomIndex = 0;
    this.opticMode = 'normal';
    this.pushHud(true);
  }

  getActiveZoomLevel(): number {
    const me = this.getMyPlayer();
    const wId = me?.weaponId ?? 'rifle';
    if (wId !== this.lastWeaponForZoom) {
      this.lastWeaponForZoom = wId;
      this.zoomIndex = 0;
    }
    const levels = WEAPONS[wId].zoomLevels;
    return levels[this.zoomIndex % levels.length] ?? 1;
  }

  toggleMute(): void {
    soundEngine.unlock();
    soundEngine.setMuted(!soundEngine.muted);
    this.pushHud(true);
  }

  startSolo(
    mapId: MapId,
    playerName: string,
    botCount = 7,
    targetKills = 15,
    paletteIndex = 0
  ): void {
    soundEngine.unlock();
    this.mode = 'solo';
    this.myId = 'local_player';
    this.zoomIndex = 0;
    this.soloSettings = {
      playerName: playerName.trim() || 'القائد',
      botCount,
      targetKills,
      paletteIndex,
    };
    this.matchEndNotified = false;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.hitmarker = 0;

    if (this.mapId !== mapId) this.loadArena(mapId);
    else this.clearDynamicMeshes();

    const map = getMap(mapId);
    const w = createWorld(mapId, targetKills, GAME_CONSTANTS.MATCH_TIME_LIMIT);
    w.players.push(createPlayer(this.myId, this.soloSettings.playerName, paletteIndex, map, false, undefined, 0));
    const botNames = ['الذئب', 'الصقر', 'العاصفة', 'الرعد', 'النمر', 'العقرب', 'الشبح'];
    const archs: BotArchetype[] = ['rusher', 'sniper', 'flanker'];
    for (let i = 0; i < botCount; i++) {
      const botPalette = (paletteIndex + 1 + i) % PLAYER_PALETTES.length;
      w.players.push(
        createPlayer(
          `bot_${i}`,
          botNames[i % botNames.length],
          botPalette,
          map,
          true,
          archs[i % archs.length],
          1 + i
        )
      );
    }

    this.world = w;
    this.camX = w.players[0].x;
    this.camY = w.players[0].y + 2.8;
    this.camZ = 20.5;
    this.lookX = this.camX;
    this.lookY = this.camY;
    this.clearHeldInputs();
    this.phase = 'playing';
    this.pushHud(true);
  }

  restartSolo(): void {
    this.startSolo(
      this.mapId,
      this.soloSettings.playerName,
      this.soloSettings.botCount,
      this.soloSettings.targetKills,
      this.soloSettings.paletteIndex
    );
  }

  startMultiplayer(mapId: MapId, youId: string, initialState: WorldState): void {
    soundEngine.unlock();
    this.mode = 'lan';
    this.myId = youId;
    this.matchEndNotified = false;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.hitmarker = 0;

    if (this.mapId !== mapId) this.loadArena(mapId);
    else this.clearDynamicMeshes();

    this.world = initialState;
    const me = this.getMyPlayer();
    if (me) {
      this.camX = me.x;
      this.camY = me.y + 2.5;
      this.lookX = me.x;
      this.lookY = me.y + 2.0;
    }
    this.clearHeldInputs();
    this.phase = 'playing';
    this.pushHud(true);
  }

  applyServerState(state: WorldState): void {
    if (this.mode !== 'lan') return;
    this.world = state;
    this.consumeWorldEvents(state);
    if (state.phase === 'gameover' && !this.matchEndNotified && this.phase === 'playing') {
      this.matchEndNotified = true;
      this.phase = 'gameover';
      soundEngine.updateJetpack(false);
      soundEngine.playFanfare(state.winnerId === this.myId);
      const snap = this.buildHudSnapshot();
      this.callbacks.onHudUpdate(snap);
      this.callbacks.onMatchEnded(snap);
    }
  }

  private clearDynamicMeshes(): void {
    for (const rig of this.soldierRigs.values()) {
      this.scene.remove(rig.root);
      this.scene.remove(rig.shadowDisc);
    }
    this.soldierRigs.clear();
    for (const m of this.projectileMeshes.values()) this.scene.remove(m);
    this.projectileMeshes.clear();
    for (const m of this.grenadeMeshes.values()) this.scene.remove(m);
    this.grenadeMeshes.clear();
    this.renderPos.clear();
  }

  private handleResize(): void {
    if (this.destroyed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private getMyPlayer(): PlayerState | undefined {
    return this.world.players.find((p) => p.id === this.myId);
  }

  private computeAimAngle(me: PlayerState): number {
    if (this.touchAimAngle !== null) return this.touchAimAngle;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    const ndcX = (this.pointerX / w) * 2 - 1;
    const ndcY = -(this.pointerY / h) * 2 + 1;

    _vec3.set(ndcX, ndcY, 0.5).unproject(this.camera);
    const dirX = _vec3.x - this.camera.position.x;
    const dirY = _vec3.y - this.camera.position.y;
    const dirZ = _vec3.z - this.camera.position.z;
    const t = Math.abs(dirZ) > 0.0001 ? -this.camera.position.z / dirZ : 0;
    const worldX = this.camera.position.x + dirX * t;
    const worldY = this.camera.position.y + dirY * t;

    return Math.atan2(worldY - (me.y + 1.0), worldX - me.x);
  }

  private gatherLocalInput(me: PlayerState | undefined, dt: number): PlayerInput {
    let moveX = this.touchMoveX;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    moveX = Math.max(-1, Math.min(1, moveX));

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    const jet =
      this.touchJet ||
      this.keys.has('Space') ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp');

    const input: PlayerInput = {
      moveX,
      jet,
      jumpPressed: this.pendingJump || this.jumpBufferTimer > 0,
      aimAngle: me ? this.computeAimAngle(me) : 0,
      fire: this.mouseDown || this.touchFire,
      grenadePressed: this.pendingGrenade,
      reloadPressed: this.pendingReload,
      dashPressed: this.pendingDash,
      weaponId: this.pendingWeapon,
    };

    this.pendingJump = false;
    this.pendingGrenade = false;
    this.pendingReload = false;
    this.pendingDash = false;
    this.pendingWeapon = undefined;
    return input;
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    maxLife: number,
    colorHex: number,
    gravity = 0,
    grow = 0
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.size = size;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.gravity = gravity;
    slot.grow = grow;
    slot.color.setHex(colorHex);
  }

  private consumeWorldEvents(world: WorldState): void {
    const me = this.getMyPlayer();
    for (const ev of world.events) {
      if (ev.type === 'shoot') {
        this.lastShotTime.set(ev.ownerId, this.elapsedClock);
        if (this.phase === 'playing') {
          const dist = me ? Math.hypot(ev.x - me.x, ev.y - me.y) : 10;
          const vol = Math.max(0.08, 1 - dist / 52);
          soundEngine.playShot(ev.weaponId, vol);
        }
        // Muzzle flash burst
        for (let i = 0; i < 4; i++) {
          const sp = 2 + Math.random() * 6;
          const ang = ev.angle + (Math.random() - 0.5) * 0.5;
          this.spawnParticle(
            ev.x,
            ev.y,
            0.25,
            Math.cos(ang) * sp,
            Math.sin(ang) * sp,
            (Math.random() - 0.5) * 2,
            0.18 + Math.random() * 0.14,
            0.12 + Math.random() * 0.08,
            ev.weaponId === 'sniper' ? 0x99e0ff : 0xffcf6e,
            0,
            -0.3
          );
        }
        if (ev.ownerId === this.myId && (ev.weaponId === 'shotgun' || ev.weaponId === 'rocket' || ev.weaponId === 'sniper')) {
          this.shakeTrauma = Math.min(1, this.shakeTrauma + (ev.weaponId === 'rocket' ? 0.35 : 0.22));
        }
      } else if (ev.type === 'hit') {
        if (this.phase === 'playing' && ev.attackerId === this.myId) {
          this.hitmarker = 1;
          soundEngine.playHit(ev.heavy);
        }
        for (let i = 0; i < (ev.heavy ? 10 : 5); i++) {
          const a = Math.random() * Math.PI * 2;
          const s = 3 + Math.random() * 7;
          this.spawnParticle(
            ev.x,
            ev.y,
            0.2,
            Math.cos(a) * s,
            Math.sin(a) * s + 2,
            (Math.random() - 0.5) * 4,
            0.16,
            0.28 + Math.random() * 0.2,
            i % 2 === 0 ? 0xf25c54 : 0xffd166,
            18,
            0
          );
        }
      } else if (ev.type === 'explosion') {
        if (this.phase === 'playing') {
          const dist = me ? Math.hypot(ev.x - me.x, ev.y - me.y) : 12;
          soundEngine.playExplosion(Math.max(0.2, 1 - dist / 46));
          if (dist < 18) {
            this.shakeTrauma = Math.min(1, this.shakeTrauma + (1 - dist / 18) * 0.72);
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
          }
        }
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 2 + Math.random() * 14;
          const col = i % 3 === 0 ? 0xffe066 : i % 3 === 1 ? 0xf26419 : 0x5c5346;
          this.spawnParticle(
            ev.x,
            ev.y,
            (Math.random() - 0.5) * 1.4,
            Math.cos(a) * sp,
            Math.sin(a) * sp + 2.5,
            (Math.random() - 0.5) * 6,
            0.4 + Math.random() * 0.5,
            0.35 + Math.random() * 0.45,
            col,
            i % 3 === 2 ? -2 : 8,
            i % 3 === 2 ? 0.9 : -0.4
          );
        }
      } else if (ev.type === 'kill') {
        if (this.phase === 'playing' && ev.killerId === this.myId) {
          soundEngine.playKill();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.32);
        }
      } else if (ev.type === 'pickup') {
        if (this.phase === 'playing' && ev.playerId === this.myId) {
          soundEngine.playPickup();
        }
        const col = ev.kind === 'medkit' ? 0x4ade80 : ev.kind === 'fuel' ? 0xf59e0b : 0xe5b869;
        for (let i = 0; i < 10; i++) {
          this.spawnParticle(
            ev.x,
            ev.y,
            0.2,
            (Math.random() - 0.5) * 5,
            2 + Math.random() * 5,
            (Math.random() - 0.5) * 3,
            0.18,
            0.45,
            col,
            4,
            0
          );
        }
      } else if (ev.type === 'bounce') {
        if (this.phase === 'playing') soundEngine.playBounce();
      } else if (ev.type === 'dash') {
        if (this.phase === 'playing' && ev.playerId === this.myId) soundEngine.playDash();
        for (let i = 0; i < 8; i++) {
          this.spawnParticle(
            ev.x,
            ev.y,
            0,
            (Math.random() - 0.5) * 4,
            (Math.random() - 0.5) * 3,
            (Math.random() - 0.5) * 2,
            0.28,
            0.35,
            0xe8d9be,
            0,
            0.4
          );
        }
      } else if (ev.type === 'land') {
        this.landSquash.set(ev.playerId, Math.max(0.18, ev.impactSpeed * 0.28));
        if (this.phase === 'playing' && ev.playerId === this.myId && ev.impactSpeed > 0.65) {
          this.shakeTrauma = Math.min(1, this.shakeTrauma + ev.impactSpeed * 0.16);
        }
        const puffCount = 4 + Math.round(ev.impactSpeed * 5);
        for (let i = 0; i < puffCount; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          this.spawnParticle(
            ev.x + (Math.random() - 0.5) * 0.4,
            ev.y + 0.08,
            (Math.random() - 0.5) * 0.4,
            dir * (1.5 + Math.random() * 3.0 * ev.impactSpeed),
            0.4 + Math.random() * 1.4,
            (Math.random() - 0.5) * 1.5,
            0.2 + Math.random() * 0.14,
            0.28 + Math.random() * 0.18,
            0xdac49c,
            3.5,
            0.45
          );
        }
      }
    }
    world.events = [];
  }

  private findGroundBelow(x: number, y: number): number {
    let bestY = this.currentMap.floorY;
    for (const p of this.currentMap.platforms) {
      const top = p.y + p.h * 0.5;
      if (top <= y + 0.08 && top > bestY && Math.abs(x - p.x) <= p.w * 0.5 + 0.2) {
        bestY = top;
      }
    }
    return bestY;
  }

  private syncVisuals(dt: number): void {
    const seenPlayers = new Set<string>();
    const dampAlpha = 1 - Math.exp(-20 * dt);
    const localPlayer = this.getMyPlayer();
    const activeZoom = this.getActiveZoomLevel();
    this.visibilityMap.clear();

    // Update dynamic tactical helmet lamp & shadow camera following the player across the 420m maze
    if (localPlayer && this.phase === 'playing') {
      this.playerLight.position.set(localPlayer.x, localPlayer.y + 3.2, 7.5);
      if (this.opticMode === 'night') {
        this.playerLight.color.setHex(0x88ffaa);
        this.playerLight.intensity = 4.2;
        this.playerLight.distance = 62;
      } else if (this.opticMode === 'thermal') {
        this.playerLight.color.setHex(0x9ec5ff);
        this.playerLight.intensity = 3.0;
        this.playerLight.distance = 54;
      } else {
        this.playerLight.color.setHex(0xffe9c2);
        this.playerLight.intensity = 3.4;
        this.playerLight.distance = 48;
      }
      this.sunLight.position.set(localPlayer.x + 28, localPlayer.y + 42, 34);
      this.sunLight.target.position.set(localPlayer.x, localPlayer.y, 0);
      this.sunLight.target.updateMatrixWorld();
    } else {
      this.playerLight.position.set(this.camX, this.camY, 12);
      this.playerLight.intensity = 2.4;
      this.playerLight.distance = 60;
    }

    // Subtle atmospheric biome particles drifting across the active camera frame
    this.ambientTimer += dt;
    if (this.ambientTimer >= (this.isSoftwareGl ? 0.25 : 0.08)) {
      this.ambientTimer = 0;
      const sx = this.camX + (Math.random() - 0.5) * 44;
      const sy = this.mapId === 'volcano_foundry' ? 0.4 + Math.random() * 6 : this.camY + 12 + Math.random() * 6;
      const sz = (Math.random() - 0.5) * 14 - 2;
      if (this.mapId === 'snow_citadel') {
        this.spawnParticle(sx, sy, sz, (Math.random() - 0.5) * 1.4 - 0.6, -2.5 - Math.random() * 1.8, 0, 0.14, 3.2, 0xeef8ff, 0, 0);
      } else if (this.mapId === 'volcano_foundry') {
        this.spawnParticle(sx, sy, sz, (Math.random() - 0.5) * 1.6, 2.2 + Math.random() * 2.5, 0, 0.13, 2.6, Math.random() > 0.4 ? 0xff7729 : 0xffbe55, 0, 0);
      } else if (this.mapId === 'canyon_outpost') {
        this.spawnParticle(sx, this.camY + (Math.random() - 0.5) * 14, sz, 2.4 + Math.random() * 1.6, -0.3 + Math.random() * 0.4, 0, 0.12, 2.8, 0xe5cca0, 0, 0);
      }
    }

    for (const p of this.world.players) {
      seenPlayers.add(p.id);
      let rig = this.soldierRigs.get(p.id);
      if (!rig) {
        rig = buildSoldierModel(p.paletteIndex, this.textures.contactShadow);
        this.soldierRigs.set(p.id, rig);
        this.scene.add(rig.root);
        this.scene.add(rig.shadowDisc);
        this.renderPos.set(p.id, { x: p.x, y: p.y });
      }

      const rp = this.renderPos.get(p.id)!;
      if (this.mode === 'lan') {
        if (Math.hypot(p.x - rp.x, p.y - rp.y) > 6) {
          rp.x = p.x;
          rp.y = p.y;
        } else {
          rp.x += (p.x - rp.x) * dampAlpha;
          rp.y += (p.y - rp.y) * dampAlpha;
        }
      } else {
        rp.x = p.x;
        rp.y = p.y;
      }

      // Keep every living soldier 100% solid and fully rendered (fixes blinking / disappearing players!)
      this.visibilityMap.set(p.id, { visible: p.alive, alpha: 1, reason: 'clear' });
      const shouldShow = p.alive;
      rig.root.visible = shouldShow;
      rig.shadowDisc.visible = shouldShow;
      if (!shouldShow) continue;

      rig.root.position.set(rp.x, rp.y, 0);

      // Facing flip smoothly via Y rotation
      const targetRotY = p.facing === 1 ? 0 : Math.PI;
      rig.bodyGroup.rotation.y = targetRotY;

      // Smooth velocity-matched tilt while running or hovering
      const targetTilt = p.grounded ? -p.vx * 0.012 : -p.vx * 0.032 - (p.jetting ? Math.sign(p.vx || 0) * 0.04 : 0);
      const prevTilt = this.visualTilt.get(p.id) ?? 0;
      const nextTilt = prevTilt + (targetTilt - prevTilt) * Math.min(1, 12 * dt);
      this.visualTilt.set(p.id, nextTilt);
      rig.bodyGroup.rotation.z = p.facing === 1 ? nextTilt : -nextTilt;

      // Landing squash-and-stretch spring + gentle stretch when thrusting
      const squash = this.landSquash.get(p.id) ?? 0;
      if (squash > 0.001) {
        this.landSquash.set(p.id, squash * Math.exp(-13 * dt));
      } else {
        this.landSquash.delete(p.id);
      }
      const speedYScale = (p.jetting ? 1 + p.jetPower * 0.065 : 1.0) - squash;
      const clampedY = Math.max(0.76, Math.min(1.12, speedYScale));
      rig.bodyGroup.scale.set(1 / Math.sqrt(clampedY), clampedY, 1);

      // Gait synced to walkDist when grounded, dangling pose when flying
      if (p.grounded && Math.abs(p.vx) > 0.4) {
        const swing = Math.sin(p.walkDist * 2.2) * 0.58;
        rig.leftLeg.rotation.z = swing;
        rig.rightLeg.rotation.z = -swing;
      } else if (!p.grounded) {
        rig.leftLeg.rotation.z = 0.25 + Math.sin(this.elapsedClock * 7) * 0.08;
        rig.rightLeg.rotation.z = -0.32 - Math.sin(this.elapsedClock * 7) * 0.08;
      } else {
        rig.leftLeg.rotation.z *= 0.85;
        rig.rightLeg.rotation.z *= 0.85;
      }

      // Weapon arm rotation in facing-local space
      let localAim = p.aimAngle;
      if (p.facing === -1) {
        localAim = Math.PI - p.aimAngle;
      }
      rig.armPivot.rotation.z = localAim;

      // Show active weapon
      (Object.keys(rig.weapons) as WeaponId[]).forEach((wid) => {
        rig!.weapons[wid].visible = wid === p.weaponId;
      });

      // Jetpack flame scaled proportionally to live thruster output (stronger flare when catching fall)
      const showFlame = p.jetting || p.jetPower > 0.14;
      rig.jetFlameL.visible = showFlame;
      rig.jetFlameR.visible = showFlame;
      if (showFlame) {
        const power = Math.max(0.25, p.jetPower);
        const fl = (0.42 + power * 0.92) * (0.85 + Math.random() * 0.3);
        rig.jetFlameL.scale.set(0.85 + power * 0.25, fl, 0.85 + power * 0.25);
        rig.jetFlameR.scale.set(0.85 + power * 0.25, fl * 0.92, 0.85 + power * 0.25);
        if (p.jetting && Math.random() < 0.45 + power * 0.35) {
          this.spawnParticle(
            rp.x - p.facing * 0.36,
            rp.y + 0.35,
            (Math.random() - 0.5) * 0.35,
            -p.vx * 0.2 + (Math.random() - 0.5) * 1.4,
            -2.8 - power * 2.8,
            (Math.random() - 0.5) * 1.1,
            0.18 + power * 0.16,
            0.26 + Math.random() * 0.16,
            Math.random() > 0.42 ? 0xf5c372 : 0xd6cfc2,
            -2,
            0.65
          );
        }
      }

      // Hit flash white, thermal heat signature highlighting, or spawn shield emissive
      const flash = p.hitFlashTimer > 0;
      const blink = p.invulnTimer > 0 && Math.floor(this.elapsedClock * 10) % 2 === 0;
      const isThermalEnemy = this.phase === 'playing' && this.opticMode === 'thermal' && p.id !== this.myId;
      rig.hitMats.forEach((m, i) => {
        if (flash) {
          m.color.copy(_flashColor);
          m.emissive.setHex(0x553311);
        } else if (isThermalEnemy) {
          m.color.setHex(0xffae33);
          m.emissive.setHex(0xff4e00);
        } else {
          m.color.copy(rig!.baseColors[i]);
          m.emissive.setHex(blink ? 0x263826 : 0x000000);
        }
      });

      // Contact shadow grounded directly underneath player
      const groundY = this.findGroundBelow(rp.x, rp.y);
      const heightAbove = Math.max(0, rp.y - groundY);
      const sScale = Math.max(0.35, 1 - heightAbove * 0.08);
      rig.shadowDisc.position.set(rp.x, groundY + 0.035, 0);
      rig.shadowDisc.scale.setScalar(sScale);
      (rig.shadowDisc.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.65 - heightAbove * 0.075);
    }

    // Remove disconnected soldiers
    for (const [id, rig] of this.soldierRigs.entries()) {
      if (!seenPlayers.has(id)) {
        this.scene.remove(rig.root);
        this.scene.remove(rig.shadowDisc);
        this.soldierRigs.delete(id);
        this.renderPos.delete(id);
      }
    }

    // Sniper / Railgun aim laser accurately clipped against solid bunker walls
    const me = this.getMyPlayer();
    if (this.phase === 'playing' && me && me.alive && (me.weaponId === 'sniper' || me.weaponId === 'railgun')) {
      const posAttr = this.sniperLaser.geometry.getAttribute('position') as THREE.BufferAttribute;
      const mx = me.x + Math.cos(me.aimAngle) * 1.1;
      const my = me.y + 1.0 + Math.sin(me.aimAngle) * 1.1;
      const maxLaser = activeZoom > 1 ? 110 : 54;
      const ray = raycastSolidDistance(mx, my, me.aimAngle, maxLaser, this.currentMap);
      posAttr.setXYZ(0, mx, my, 0.2);
      posAttr.setXYZ(1, ray.hitX, ray.hitY, 0.2);
      posAttr.needsUpdate = true;
      (this.sniperLaser.material as THREE.LineBasicMaterial).color.setHex(
        me.weaponId === 'railgun' ? 0x4de8ff : 0xff5a4f
      );
      this.sniperLaser.visible = true;
    } else {
      this.sniperLaser.visible = false;
    }

    // Sync projectiles with custom visuals per weapon class
    const seenProj = new Set<string>();
    for (const pr of this.world.projectiles) {
      seenProj.add(pr.id);
      let mesh = this.projectileMeshes.get(pr.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          this.projectileGeo,
          new THREE.MeshBasicMaterial({ color: pr.color })
        );
        if (pr.weaponId === 'rocket') mesh.scale.set(2.3, 2.7, 2.7);
        else if (pr.weaponId === 'grenade_launcher') mesh.scale.set(1.5, 2.8, 2.8);
        else if (pr.weaponId === 'sniper') mesh.scale.set(3.2, 1.0, 1.0);
        else if (pr.weaponId === 'railgun') mesh.scale.set(5.2, 1.6, 1.6);
        else if (pr.weaponId === 'plasma') mesh.scale.set(1.4, 3.2, 3.2);
        else if (pr.weaponId === 'flamethrower') mesh.scale.set(1.6, 3.2, 3.2);
        else if (pr.weaponId === 'minigun') mesh.scale.set(1.45, 0.9, 0.9);
        else if (pr.weaponId === 'smg') mesh.scale.set(1.1, 0.72, 0.72);
        this.projectileMeshes.set(pr.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(pr.x, pr.y, 0.15);
      mesh.rotation.z = Math.atan2(pr.vy, pr.vx);
      if (pr.weaponId === 'rocket' && Math.random() < 0.85) {
        this.spawnParticle(pr.x, pr.y, 0.15, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4, 0, 0.36, 0.42, Math.random() > 0.35 ? 0xd9cbb5 : 0xff7729, -1, 0.9);
      } else if (pr.weaponId === 'grenade_launcher' && Math.random() < 0.55) {
        this.spawnParticle(pr.x, pr.y, 0.15, 0, 0.5, 0, 0.16, 0.25, 0xf5a623, 0, 0.3);
      } else if (pr.weaponId === 'plasma' && Math.random() < 0.5) {
        this.spawnParticle(pr.x, pr.y, 0.15, 0, 0, 0, 0.16, 0.2, 0xc29eff, 0, -0.2);
      } else if (pr.weaponId === 'flamethrower' && Math.random() < 0.45) {
        this.spawnParticle(pr.x, pr.y, 0.15, (Math.random() - 0.5) * 2, 1.5, 0, 0.26, 0.22, Math.random() > 0.5 ? 0xffae33 : 0xff4518, -3, 0.6);
      }
    }
    for (const [id, mesh] of this.projectileMeshes.entries()) {
      if (!seenProj.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.projectileMeshes.delete(id);
      }
    }

    // Sync grenades
    const seenGr = new Set<string>();
    for (const g of this.world.grenades) {
      seenGr.add(g.id);
      let mesh = this.grenadeMeshes.get(g.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          this.grenadeGeo,
          new THREE.MeshStandardMaterial({ color: 0x3b4d34, roughness: 0.45, metalness: 0.55 })
        );
        this.grenadeMeshes.set(g.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(g.x, g.y, 0.1);
      mesh.rotation.z = g.rot;
      if (Math.random() < 0.45) {
        this.spawnParticle(g.x, g.y + 0.2, 0.1, (Math.random() - 0.5) * 1.5, 2, 0, 0.1, 0.22, g.fuse < 0.6 ? 0xff4d4d : 0xffbe55, 0, 0);
      }
    }
    for (const [id, mesh] of this.grenadeMeshes.entries()) {
      if (!seenGr.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.grenadeMeshes.delete(id);
      }
    }

    // Sync pickup beacons & rotation
    if (this.arena) {
      if (this.arena.radarDish) {
        this.arena.radarDish.rotation.y += dt * 0.42;
      }
      for (const pk of this.world.pickups) {
        const vis = this.arena.pickups.get(pk.id);
        if (!vis) continue;
        vis.group.visible = pk.active;
        if (pk.active) {
          vis.group.position.y = pk.y + Math.sin(this.elapsedClock * 3.0 + pk.x) * 0.14;
          vis.group.rotation.y = this.elapsedClock * 1.2 + pk.x * 0.3;
          vis.beacon.rotation.z = -this.elapsedClock * 0.8;
        }
      }
    }

    // Update particle ring buffer
    let dirty = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const slot = this.particles[i];
      if (!slot.active) continue;
      dirty = true;
      slot.life += dt;
      if (slot.life >= slot.maxLife) {
        slot.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      slot.vy -= slot.gravity * dt;
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;
      const ratio = 1 - slot.life / slot.maxLife;
      const s = Math.max(0.01, (slot.size + slot.grow * slot.life) * ratio);
      _dummy.position.set(slot.x, slot.y, slot.z);
      _dummy.rotation.set(slot.life * 4, slot.life * 3, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      _tmpColor.copy(slot.color).multiplyScalar(0.6 + 0.5 * ratio);
      this.particleMesh.setColorAt(i, _tmpColor);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-5.5 * dt);
    if (this.phase === 'title' || this.phase === 'lobby') {
      if (Math.abs(this.currentFov - 48) > 0.1) {
        this.currentFov += (48 - this.currentFov) * Math.min(1, 6 * dt);
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }
      // Panoramic subterranean maze flyover camera showing multiple stacked floors & glowing corridors
      const targetX = Math.sin(this.elapsedClock * 0.14) * 14 - 4;
      const targetY = this.currentMap.ceilingY * 0.45 + Math.cos(this.elapsedClock * 0.2) * 2.5;
      const targetZ = 50;
      this.camX += (targetX - this.camX) * damp * 0.6;
      this.camY += (targetY - this.camY) * damp * 0.6;
      this.camZ += (targetZ - this.camZ) * damp * 0.6;
      this.lookX += (targetX + 4.5 - this.lookX) * damp * 0.6;
      this.lookY += (this.currentMap.ceilingY * 0.44 - this.lookY) * damp * 0.6;
    } else {
      const me = this.getMyPlayer();
      const zoom = this.getActiveZoomLevel();
      // True Mini Militia wide-map Zoom: higher zoom PULLS THE CAMERA BACK to show MUCH more of the 400m maze!
      const targetFov = zoom <= 1 ? 48 : zoom <= 4 ? 50 : zoom <= 8 ? 52 : 54;
      if (Math.abs(this.currentFov - targetFov) > 0.05) {
        this.currentFov += (targetFov - this.currentFov) * Math.min(1, 8 * dt);
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }

      if (me) {
        const rp = this.renderPos.get(me.id) ?? { x: me.x, y: me.y };
        const zoomCamZ =
          zoom <= 1
            ? 20.5
            : zoom <= 1.6
              ? 28
              : zoom <= 2.2
                ? 35
                : zoom <= 3
                  ? 44
                  : zoom <= 4
                    ? 54
                    : zoom <= 6
                      ? 66
                      : zoom <= 8
                        ? 78
                        : zoom <= 20
                          ? 92
                          : zoom <= 40
                            ? 104
                            : 112;
        const leadDist = zoom > 1 ? Math.min(36, Math.sqrt(zoom) * 5.2) : 2.0;
        const leadX = Math.cos(me.aimAngle) * leadDist;
        const leadY = Math.sin(me.aimAngle) * (zoom > 1 ? leadDist * 0.25 : 1.25);
        const speedZoom = zoom > 1 ? 0 : Math.min(3.5, Math.hypot(me.vx, me.vy) * 0.16);
        const aspect = this.camera.aspect || 1.6;
        const portraitBoost = aspect < 1 ? Math.min(16, (1 - aspect) * 24) : 0;
        const targetZ = zoomCamZ + speedZoom + portraitBoost;
        // Dynamically compute visible half-height at targetZ so camera stays framed INSIDE the enclosed maze
        const halfVisH = Math.tan(((targetFov * Math.PI) / 180) * 0.5) * targetZ;
        const minY = Math.min(this.currentMap.ceilingY * 0.5, Math.max(6.0, halfVisH - 1.5));
        const maxY = Math.max(this.currentMap.ceilingY * 0.5, this.currentMap.ceilingY - halfVisH + 1.5);
        const centerBlend = zoom <= 1 ? 0 : Math.min(0.85, (zoom - 1) / 12);
        const rawY = rp.y + 2.2 + leadY;
        const blendedY = rawY * (1 - centerBlend) + (this.currentMap.ceilingY * 0.5) * centerBlend;
        const halfVisW = halfVisH * aspect;
        const clampMarginX = Math.min(this.currentMap.width * 0.6, Math.max(10, halfVisW * 0.72));
        const targetX = Math.max(
          -this.currentMap.width + clampMarginX,
          Math.min(this.currentMap.width - clampMarginX, rp.x + leadX)
        );
        const targetY = Math.max(minY, Math.min(maxY, blendedY));
        const camDamp = zoom > 1 ? 1 - Math.exp(-6.5 * dt) : damp;
        this.camX += (targetX - this.camX) * camDamp;
        this.camY += (targetY - this.camY) * camDamp;
        this.camZ += (targetZ - this.camZ) * camDamp;
        this.lookX += (targetX - this.lookX) * camDamp;
        this.lookY += (targetY - 0.3 - this.lookY) * camDamp;
      }
    }

    // Decaying trauma*trauma camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.85);
      const power = this.shakeTrauma * this.shakeTrauma * 0.85;
      shakeX = (Math.random() - 0.5) * 2 * power;
      shakeY = (Math.random() - 0.5) * 2 * power;
    }

    this.camera.position.set(this.camX + shakeX, this.camY + shakeY, this.camZ);
    this.camera.lookAt(this.lookX + shakeX * 0.5, this.lookY + shakeY * 0.5, 0);
  }

  private buildHudSnapshot(): HudSnapshot {
    const me = this.getMyPlayer();
    const sorted = [...this.world.players].sort((a, b) =>
      b.kills !== a.kills ? b.kills - a.kills : a.deaths - b.deaths
    );
    const leader = sorted[0];

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    // Project floating nameplates cleanly (nearby enemies only when zoomed far out so wide map stays tidy)
    const labels: ProjectedLabel[] = [];
    const radarBlips: RadarBlip[] = []; // Minimap shows ONLY player's own position as requested!
    const hiddenEnemyCount = 0;
    let scopeLocked = false;
    const zoomLevel = this.getActiveZoomLevel();
    const myX = me?.x ?? 0;
    const myY = me?.y ?? 0;
    const myAim = me?.aimAngle ?? 0;

    if (this.phase === 'playing') {
      const aimCos = Math.cos(myAim);
      const aimSin = Math.sin(myAim);
      const maxLabelDist = zoomLevel > 4 ? 75 : 38;
      for (const p of this.world.players) {
        if (!p.alive) continue;
        const isMe = p.id === this.myId;
        const rp = this.renderPos.get(p.id) ?? { x: p.x, y: p.y };
        const dist = Math.hypot(rp.x - myX, rp.y - myY);

        if (!isMe && zoomLevel > 1 && dist > 0.5) {
          const dot = ((rp.x - myX) * aimCos + (rp.y + 0.9 - (myY + 1.0)) * aimSin) / dist;
          if (dot >= 0.992) scopeLocked = true;
        }

        if (!isMe && dist > maxLabelDist) continue;

        _vec3.set(rp.x, rp.y + 2.25, 0);
        _vec3.project(this.camera);
        if (_vec3.z >= -1 && _vec3.z <= 1) {
          const sx = (_vec3.x * 0.5 + 0.5) * w;
          const sy = (-_vec3.y * 0.5 + 0.5) * h;
          if (sx > -80 && sx < w + 80 && sy > -60 && sy < h + 60) {
            labels.push({
              id: p.id,
              name: p.name,
              hp: Math.round(p.hp),
              maxHp: GAME_CONSTANTS.MAX_HP,
              color: PLAYER_PALETTES[p.paletteIndex % PLAYER_PALETTES.length].hex,
              x: sx,
              y: sy,
              isMe,
              alive: p.alive,
            });
          }
        }
      }
    }

    const wId = me?.weaponId ?? 'rifle';
    const wDef = WEAPONS[wId];
    const rangeRay =
      this.phase === 'playing' && me
        ? raycastSolidDistance(myX, myY + 1.0, myAim, 160, this.currentMap)
        : { dist: 0, hitX: 0, hitY: 0, hitSolid: false };

    const radarRangeX = zoomLevel > 1 ? Math.min(140, 48 + Math.sqrt(zoomLevel) * 14) : 48;
    const radarRangeY = zoomLevel > 1 ? Math.min(40, 22 + Math.sqrt(zoomLevel) * 3) : 24;
    const allWalls = this.currentMap.platforms.map((pl) => ({ x: pl.x, y: pl.y, w: pl.w, h: pl.h }));
    const radarWalls = allWalls.filter(
      (pl) =>
        Math.abs(pl.x - myX) <= radarRangeX + pl.w * 0.6 &&
        Math.abs(pl.y - myY) <= radarRangeY + pl.h * 0.6
    );
    const radarPickups = this.world.pickups
      .filter(
        (pk) =>
          pk.active &&
          Math.abs(pk.x - myX) <= radarRangeX &&
          Math.abs(pk.y - myY) <= radarRangeY
      )
      .map((pk) => ({ x: pk.x, y: pk.y, kind: pk.kind }));

    return {
      phase: this.phase,
      mode: this.mode,
      mapId: this.mapId,
      mapNameAr: this.currentMap.nameAr,
      timeRemaining: Math.max(0, Math.round(this.world.timeLimit - this.world.timeElapsed)),
      targetKills: this.world.targetKills,
      myId: this.myId,
      hp: Math.round(me?.hp ?? 0),
      maxHp: GAME_CONSTANTS.MAX_HP,
      fuel: Math.round(me?.fuel ?? 0),
      maxFuel: GAME_CONSTANTS.MAX_FUEL,
      jetOverheated: Boolean(me?.jetOverheated),
      grenades: me?.grenades ?? 0,
      infiniteAmmo: GAME_CONSTANTS.INFINITE_AMMO,
      infiniteGrenades: GAME_CONSTANTS.INFINITE_GRENADES,
      weaponId: wId,
      zoomLevel,
      scopeStyle: wDef.scopeStyle,
      scopeLabelAr: wDef.scopeLabelAr,
      opticMode: this.opticMode,
      rangeMeters: Math.round(rangeRay.dist),
      scopeLocked,
      hiddenEnemyCount,
      radar: {
        myX,
        myY,
        aimAngle: myAim,
        mapWidth: this.currentMap.width,
        ceilingY: this.currentMap.ceilingY,
        rangeX: radarRangeX,
        rangeY: radarRangeY,
        zoomLevel,
        walls: radarWalls,
        allWalls,
        blips: radarBlips,
        pickups: radarPickups,
      },
      ammo: me?.ammo[wId] ?? 0,
      magSize: wDef.magSize,
      reloading: (me?.reloadTimer ?? 0) > 0,
      reloadRatio: me && me.reloadTimer > 0 ? 1 - me.reloadTimer / wDef.reloadTime : 1,
      dashReadyRatio: me ? 1 - me.dashCooldown / GAME_CONSTANTS.DASH_COOLDOWN : 1,
      kills: me?.kills ?? 0,
      deaths: me?.deaths ?? 0,
      alive: me?.alive ?? false,
      respawnTimer: me?.respawnTimer ?? 0,
      leaderName: leader?.name ?? '',
      leaderKills: leader?.kills ?? 0,
      winnerId: this.world.winnerId,
      winnerName: this.world.winnerName,
      killFeed: [...this.world.killFeed],
      scoreboard: sorted.map((p) => ({
        id: p.id,
        name: p.name,
        kills: p.kills,
        deaths: p.deaths,
        color: PLAYER_PALETTES[p.paletteIndex % PLAYER_PALETTES.length].hex,
        isBot: p.isBot,
        isMe: p.id === this.myId,
      })),
      labels,
      hitmarker: this.hitmarker,
      cursorX: this.pointerX,
      cursorY: this.pointerY,
      muted: soundEngine.muted,
    };
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 55) return;
    this.lastHudPush = now;
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.destroyed) return;

    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedClock += rawDt;

    if (this.hitmarker > 0) this.hitmarker = Math.max(0, this.hitmarker - rawDt * 4.5);

    if (this.phase === 'title' || this.phase === 'lobby') {
      // Animate ambient skirmish bots in live background
      stepWorld(this.world, new Map(), rawDt);
      this.consumeWorldEvents(this.world);
      soundEngine.updateJetpack(false);
    } else if (this.phase === 'playing') {
      const me = this.getMyPlayer();
      const input = this.gatherLocalInput(me, rawDt);

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      } else if (this.mode === 'solo') {
        const inputs = new Map<string, PlayerInput>([[this.myId, input]]);
        stepWorld(this.world, inputs, rawDt);
        this.consumeWorldEvents(this.world);
        if (this.world.phase === 'gameover' && !this.matchEndNotified) {
          this.matchEndNotified = true;
          this.phase = 'gameover';
          soundEngine.updateJetpack(false);
          soundEngine.playFanfare(this.world.winnerId === this.myId);
          const snap = this.buildHudSnapshot();
          this.callbacks.onHudUpdate(snap);
          this.callbacks.onMatchEnded(snap);
        }
      } else {
        // Send input to LAN WebSocket server at ~30Hz (or immediately on one-shot triggers)
        const hasEdge = input.jumpPressed || input.grenadePressed || input.reloadPressed || input.dashPressed || Boolean(input.weaponId);
        if (hasEdge || now - this.lastInputSend >= 32) {
          this.lastInputSend = now;
          this.callbacks.onSendInput(input);
        }
      }

      soundEngine.updateJetpack(Boolean(me?.alive && me?.jetting));
    } else {
      soundEngine.updateJetpack(false);
    }

    this.syncVisuals(rawDt);
    this.updateCamera(rawDt);
    this.renderer.render(this.scene, this.camera);

    if (this.phase === 'playing') {
      this.pushHud(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    soundEngine.updateJetpack(false);

    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('wheel', this.boundWheel);
    window.removeEventListener('contextmenu', this.boundContextMenu);
    window.removeEventListener('blur', this.boundBlur);
    this.resizeObserver.disconnect();

    this.clearDynamicMeshes();
    if (this.arena) this.arena.dispose();
    this.textures.dispose();
    this.projectileGeo.dispose();
    this.grenadeGeo.dispose();
    this.sniperLaser.geometry.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
