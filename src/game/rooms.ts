import {
  GAME_CONSTANTS,
  PLAYER_PALETTES,
  type BotArchetype,
  type MapId,
  type PlayerInput,
  type RoomLobbySnapshot,
  type RoomSummary,
  type WorldState,
} from './types.ts';
import { getMap } from './maps.ts';
import { createPlayer, createWorld, stepWorld } from './physics.ts';

const VALID_MAP_IDS = new Set<MapId>([
  'canyon_outpost',
  'steel_bridge',
  'snow_citadel',
  'volcano_foundry',
]);
const BOT_NAMES_AR = ['الصقر', 'الذئب', 'العاصفة', 'الرعد', 'النمر', 'السهم', 'العقرب', 'الشبح'];
const BOT_ARCHETYPES: BotArchetype[] = ['rusher', 'sniper', 'flanker'];

export interface RoomMember {
  id: string;
  name: string;
  paletteIndex: number;
}

export interface Room {
  code: string;
  name: string;
  hostId: string;
  mapId: MapId;
  botCount: number;
  targetKills: number;
  status: 'lobby' | 'playing' | 'gameover';
  members: RoomMember[];
  inputs: Map<string, PlayerInput>;
  world: WorldState | null;
}

export function generateRoomCode(existing: Set<string>): string {
  for (let i = 0; i < 100; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!existing.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

export function sanitizeName(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || fallback;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private clientToRoom = new Map<string, string>();

  getRoomByCode(code: string): Room | undefined {
    return this.rooms.get(code.trim());
  }

  getRoomForClient(clientId: string): Room | undefined {
    const code = this.clientToRoom.get(clientId);
    if (!code) return undefined;
    return this.rooms.get(code);
  }

  listSummaries(): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      const host = room.members.find((m) => m.id === room.hostId);
      const effectiveBots = Math.min(
        room.botCount,
        Math.max(0, GAME_CONSTANTS.MAX_ROOM_PLAYERS - room.members.length)
      );
      list.push({
        code: room.code,
        name: room.name,
        hostName: host?.name ?? 'مضيف',
        mapId: room.mapId,
        playerCount: room.members.length + effectiveBots,
        humanCount: room.members.length,
        maxPlayers: GAME_CONSTANTS.MAX_ROOM_PLAYERS,
        botCount: effectiveBots,
        targetKills: room.targetKills,
        status: room.status,
      });
    }
    return list;
  }

  toLobbySnapshot(room: Room): RoomLobbySnapshot {
    const effectiveBots = Math.min(
      room.botCount,
      Math.max(0, GAME_CONSTANTS.MAX_ROOM_PLAYERS - room.members.length)
    );
    const members = room.members.map((m) => ({
      id: m.id,
      name: m.name,
      paletteIndex: m.paletteIndex,
      isHost: m.id === room.hostId,
      isBot: false,
    }));
    for (let i = 0; i < effectiveBots; i++) {
      members.push({
        id: `bot_${i}`,
        name: BOT_NAMES_AR[i % BOT_NAMES_AR.length],
        paletteIndex: (room.members.length + i) % PLAYER_PALETTES.length,
        isHost: false,
        isBot: true,
      });
    }
    return {
      code: room.code,
      name: room.name,
      hostId: room.hostId,
      mapId: room.mapId,
      botCount: room.botCount,
      targetKills: room.targetKills,
      status: room.status,
      members,
    };
  }

  createRoom(
    hostId: string,
    playerName: string,
    options: { roomName?: string; mapId?: MapId; botCount?: number; targetKills?: number; paletteIndex?: number } = {}
  ): Room {
    // Ensure client leaves any previous room
    this.leaveRoom(hostId);

    const existing = new Set(this.rooms.keys());
    const code = generateRoomCode(existing);
    const hostName = sanitizeName(playerName, 'القائد');
    const roomName = sanitizeName(options.roomName ?? '', `غرفة ${hostName}`);
    const mapId: MapId = options.mapId && VALID_MAP_IDS.has(options.mapId) ? options.mapId : 'canyon_outpost';
    const botCount = Math.max(0, Math.min(7, Math.round(options.botCount ?? 2)));
    const targetKills = Math.max(3, Math.min(30, Math.round(options.targetKills ?? GAME_CONSTANTS.MATCH_DEFAULT_TARGET_KILLS)));
    const paletteIndex = typeof options.paletteIndex === 'number'
      ? Math.max(0, Math.min(PLAYER_PALETTES.length - 1, Math.round(options.paletteIndex)))
      : 0;

    const room: Room = {
      code,
      name: roomName,
      hostId,
      mapId,
      botCount,
      targetKills,
      status: 'lobby',
      members: [{ id: hostId, name: hostName, paletteIndex }],
      inputs: new Map(),
      world: null,
    };

    this.rooms.set(code, room);
    this.clientToRoom.set(hostId, code);
    return room;
  }

  joinRoom(
    code: string,
    clientId: string,
    playerName: string
  ): { ok: true; room: Room } | { ok: false; error: string } {
    const room = this.rooms.get(code.trim());
    if (!room) {
      return { ok: false, error: 'لم يتم العثور على غرفة بهذا الرمز.' };
    }

    // Idempotent check: already inside this room
    const existing = room.members.find((m) => m.id === clientId);
    if (existing) {
      existing.name = sanitizeName(playerName, existing.name);
      return { ok: true, room };
    }

    if (room.members.length >= GAME_CONSTANTS.MAX_ROOM_PLAYERS) {
      return { ok: false, error: 'الغرفة ممتلئة بالكامل.' };
    }

    this.leaveRoom(clientId);

    // Pick first unused palette index
    const used = new Set(room.members.map((m) => m.paletteIndex));
    let paletteIndex = 0;
    for (let i = 0; i < PLAYER_PALETTES.length; i++) {
      if (!used.has(i)) {
        paletteIndex = i;
        break;
      }
    }

    const name = sanitizeName(playerName, `مقاتل ${room.members.length + 1}`);
    room.members.push({ id: clientId, name, paletteIndex });
    this.clientToRoom.set(clientId, room.code);

    // If joining mid-match, spawn the player immediately
    if (room.status === 'playing' && room.world) {
      const map = getMap(room.mapId);
      const p = createPlayer(clientId, name, paletteIndex, map, false, undefined, room.world.players.length);
      room.world.players.push(p);
    }

    return { ok: true, room };
  }

  leaveRoom(clientId: string): { room: Room | null; deletedCode: string | null } {
    const code = this.clientToRoom.get(clientId);
    if (!code) return { room: null, deletedCode: null };

    this.clientToRoom.delete(clientId);
    const room = this.rooms.get(code);
    if (!room) return { room: null, deletedCode: null };

    room.members = room.members.filter((m) => m.id !== clientId);
    room.inputs.delete(clientId);
    if (room.world) {
      room.world.players = room.world.players.filter((p) => p.id !== clientId);
    }

    if (room.members.length === 0) {
      this.rooms.delete(code);
      return { room: null, deletedCode: code };
    }

    // Migrate host if previous host left
    if (room.hostId === clientId) {
      room.hostId = room.members[0].id;
    }

    return { room, deletedCode: null };
  }

  updateSettings(
    clientId: string,
    patch: { mapId?: MapId; botCount?: number; targetKills?: number }
  ): Room | null {
    const room = this.getRoomForClient(clientId);
    if (!room || room.hostId !== clientId || room.status === 'playing') return null;

    if (patch.mapId && VALID_MAP_IDS.has(patch.mapId)) {
      room.mapId = patch.mapId;
    }
    if (typeof patch.botCount === 'number' && Number.isFinite(patch.botCount)) {
      room.botCount = Math.max(0, Math.min(7, Math.round(patch.botCount)));
    }
    if (typeof patch.targetKills === 'number' && Number.isFinite(patch.targetKills)) {
      room.targetKills = Math.max(3, Math.min(30, Math.round(patch.targetKills)));
    }
    return room;
  }

  startMatch(clientId: string): Room | null {
    const room = this.getRoomForClient(clientId);
    if (!room || room.hostId !== clientId) return null;

    const map = getMap(room.mapId);
    const world = createWorld(room.mapId, room.targetKills, GAME_CONSTANTS.MATCH_TIME_LIMIT);

    room.members.forEach((m, idx) => {
      world.players.push(createPlayer(m.id, m.name, m.paletteIndex, map, false, undefined, idx));
    });

    const effectiveBots = Math.min(
      room.botCount,
      Math.max(0, GAME_CONSTANTS.MAX_ROOM_PLAYERS - room.members.length)
    );
    for (let i = 0; i < effectiveBots; i++) {
      const botId = `bot_${room.code}_${i}`;
      const arch = BOT_ARCHETYPES[i % BOT_ARCHETYPES.length];
      world.players.push(
        createPlayer(
          botId,
          BOT_NAMES_AR[i % BOT_NAMES_AR.length],
          (room.members.length + i) % PLAYER_PALETTES.length,
          map,
          true,
          arch,
          room.members.length + i
        )
      );
    }

    room.world = world;
    room.status = 'playing';
    room.inputs.clear();
    return room;
  }

  setInput(clientId: string, input: PlayerInput): void {
    const room = this.getRoomForClient(clientId);
    if (!room || room.status !== 'playing') return;
    const prev = room.inputs.get(clientId);
    // Preserve edge triggers until consumed by next simulation tick
    room.inputs.set(clientId, {
      ...input,
      jumpPressed: Boolean(input.jumpPressed || prev?.jumpPressed),
      grenadePressed: Boolean(input.grenadePressed || prev?.grenadePressed),
      reloadPressed: Boolean(input.reloadPressed || prev?.reloadPressed),
      dashPressed: Boolean(input.dashPressed || prev?.dashPressed),
    });
  }

  stepAllRooms(dt: number): Room[] {
    const active: Room[] = [];
    for (const room of this.rooms.values()) {
      if (room.status === 'playing' && room.world) {
        stepWorld(room.world, room.inputs, dt);
        // Clear one-shot edge triggers after tick
        for (const [cid, inp] of room.inputs.entries()) {
          room.inputs.set(cid, {
            ...inp,
            jumpPressed: false,
            grenadePressed: false,
            reloadPressed: false,
            dashPressed: false,
          });
        }
        if (room.world.phase === 'gameover') {
          room.status = 'gameover';
        }
        active.push(room);
      }
    }
    return active;
  }
}
