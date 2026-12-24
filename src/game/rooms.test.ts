import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from './rooms.ts';

test('create, join idempotently, and leave rooms with host migration', () => {
  const mgr = new RoomManager();
  const room = mgr.createRoom('host_1', 'خالد', { mapId: 'canyon_outpost', botCount: 2, targetKills: 8 });
  assert.equal(room.code.length, 4);
  assert.equal(room.hostId, 'host_1');

  // Second player joins
  const joinRes = mgr.joinRoom(room.code, 'p_2', 'سالم');
  assert.equal(joinRes.ok, true);
  assert.equal(room.members.length, 2);

  // Re-joining with same clientId is idempotent (no duplicate)
  const dupRes = mgr.joinRoom(room.code, 'p_2', 'سالم');
  assert.equal(dupRes.ok, true);
  assert.equal(room.members.length, 2);

  // Host leaves => host migrates to p_2
  const leave1 = mgr.leaveRoom('host_1');
  assert.equal(leave1.room?.hostId, 'p_2');
  assert.equal(mgr.listSummaries().length, 1);

  // Last player leaves => room deleted
  const leave2 = mgr.leaveRoom('p_2');
  assert.equal(leave2.deletedCode, room.code);
  assert.equal(mgr.listSummaries().length, 0);
});

test('join fails for nonexistent room code', () => {
  const mgr = new RoomManager();
  const res = mgr.joinRoom('9999', 'p_1', 'زائر');
  assert.equal(res.ok, false);
});

test('starting a match spawns humans plus configured AI bots', () => {
  const mgr = new RoomManager();
  const room = mgr.createRoom('h1', 'مضيف', { mapId: 'steel_bridge', botCount: 3, targetKills: 10 });
  const started = mgr.startMatch('h1');
  assert.ok(started?.world);
  assert.equal(started.status, 'playing');
  assert.equal(started.world.players.length, 4);
  assert.equal(started.world.players.filter((p) => p.isBot).length, 3);
  assert.equal(started.world.players.filter((p) => !p.isBot).length, 1);
});

test('supports all 4 giant worlds, palette selection, and up to 7 bots', () => {
  const mgr = new RoomManager();
  const snow = mgr.createRoom('h2', 'جليد', {
    mapId: 'snow_citadel',
    botCount: 7,
    targetKills: 15,
    paletteIndex: 9,
  });
  assert.equal(snow.mapId, 'snow_citadel');
  assert.equal(snow.members[0].paletteIndex, 9);
  const startedSnow = mgr.startMatch('h2');
  assert.equal(startedSnow?.world?.players.length, 8);

  const volcano = mgr.createRoom('h3', 'بركان', {
    mapId: 'volcano_foundry',
    botCount: 3,
    targetKills: 15,
    paletteIndex: 11,
  });
  assert.equal(volcano.mapId, 'volcano_foundry');
  assert.equal(volcano.members[0].paletteIndex, 11);
});
