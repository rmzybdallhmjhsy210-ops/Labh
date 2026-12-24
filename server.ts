import http from 'http';
import os from 'os';
import path from 'path';
import fs from 'fs';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { RoomManager } from './src/game/rooms.ts';
import type { ClientMessage, NetworkInfo, ServerMessage } from './src/game/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

function getLocalNetworkInfo(): NetworkInfo {
  const ifaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(ifaces)) {
    for (const net of ifaces[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  // Prefer typical Wi-Fi / hotspot subnets first
  ips.sort((a, b) => {
    const score = (ip: string) => {
      if (ip.startsWith('192.168.43.') || ip.startsWith('192.168.137.') || ip.startsWith('172.20.10.')) return 0;
      if (ip.startsWith('192.168.')) return 1;
      if (ip.startsWith('10.')) return 2;
      return 3;
    };
    return score(a) - score(b);
  });

  const urls = ips.map((ip) => `http://${ip}:${PORT}`);
  return {
    port: PORT,
    urls,
    hostname: os.hostname(),
    primaryIp: ips[0] ?? null,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const roomManager = new RoomManager();
  const clients = new Map<string, WebSocket>();
  let clientSeq = 1;

  function sendJson(ws: WebSocket | undefined, msg: ServerMessage) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  function broadcastRoomsList() {
    const rooms = roomManager.listSummaries();
    const payload = JSON.stringify({ type: 'rooms_list', rooms } satisfies ServerMessage);
    for (const ws of clients.values()) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }

  function broadcastRoomUpdate(roomCode: string) {
    const room = roomManager.getRoomByCode(roomCode);
    if (!room) return;
    const snap = roomManager.toLobbySnapshot(room);
    const payload = JSON.stringify({ type: 'room_updated', room: snap } satisfies ServerMessage);
    for (const member of room.members) {
      const ws = clients.get(member.id);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }

  // API Routes
  app.get('/api/network-info', (_req, res) => {
    res.json(getLocalNetworkInfo());
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listSummaries() });
  });

  // Setup Vite middlewares in dev, static dist in prod
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `c_${clientSeq++}`;
    clients.set(clientId, ws);

    sendJson(ws, { type: 'welcome', clientId });
    sendJson(ws, { type: 'rooms_list', rooms: roomManager.listSummaries() });

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'ping':
          sendJson(ws, { type: 'pong', ts: msg.ts });
          break;

        case 'list_rooms':
          sendJson(ws, { type: 'rooms_list', rooms: roomManager.listSummaries() });
          break;

        case 'create_room': {
          const room = roomManager.createRoom(clientId, msg.playerName, {
            roomName: msg.roomName,
            mapId: msg.mapId,
            botCount: msg.botCount,
            targetKills: msg.targetKills,
            paletteIndex: msg.paletteIndex,
          });
          sendJson(ws, {
            type: 'room_joined',
            room: roomManager.toLobbySnapshot(room),
            youId: clientId,
          });
          broadcastRoomsList();
          break;
        }

        case 'join_room': {
          const result = roomManager.joinRoom(msg.code, clientId, msg.playerName);
          if (!result.ok) {
            sendJson(ws, { type: 'error', message: result.error });
            return;
          }
          sendJson(ws, {
            type: 'room_joined',
            room: roomManager.toLobbySnapshot(result.room),
            youId: clientId,
          });
          if (result.room.status === 'playing' && result.room.world) {
            sendJson(ws, {
              type: 'match_started',
              mapId: result.room.mapId,
              state: result.room.world,
            });
          }
          broadcastRoomUpdate(result.room.code);
          broadcastRoomsList();
          break;
        }

        case 'leave_room': {
          const { room } = roomManager.leaveRoom(clientId);
          sendJson(ws, { type: 'room_left' });
          if (room) broadcastRoomUpdate(room.code);
          broadcastRoomsList();
          break;
        }

        case 'update_room_settings': {
          const room = roomManager.updateSettings(clientId, {
            mapId: msg.mapId,
            botCount: msg.botCount,
            targetKills: msg.targetKills,
          });
          if (room) {
            broadcastRoomUpdate(room.code);
            broadcastRoomsList();
          }
          break;
        }

        case 'start_match':
        case 'rematch': {
          const room = roomManager.startMatch(clientId);
          if (room && room.world) {
            const payload = JSON.stringify({
              type: 'match_started',
              mapId: room.mapId,
              state: room.world,
            } satisfies ServerMessage);
            for (const m of room.members) {
              const target = clients.get(m.id);
              if (target && target.readyState === WebSocket.OPEN) {
                target.send(payload);
              }
            }
            broadcastRoomUpdate(room.code);
            broadcastRoomsList();
          }
          break;
        }

        case 'input':
          roomManager.setInput(clientId, msg.input);
          break;
      }
    });

    ws.on('close', () => {
      clients.delete(clientId);
      const { room } = roomManager.leaveRoom(clientId);
      if (room) broadcastRoomUpdate(room.code);
      broadcastRoomsList();
    });
  });

  // Authoritative simulation tick (30 Hz physics, 20 Hz state broadcast)
  const SIM_STEP = 1 / 30;
  let lastBroadcast = Date.now();
  let lastTick = Date.now();

  const simTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.05, (now - lastTick) / 1000);
    lastTick = now;

    const activeRooms = roomManager.stepAllRooms(dt);
    if (now - lastBroadcast >= 50 || activeRooms.some((r) => r.world && r.world.events.length > 0)) {
      lastBroadcast = now;
      for (const room of activeRooms) {
        if (!room.world) continue;
        const msg: ServerMessage = { type: 'state', state: room.world, serverTime: now };
        const serialized = JSON.stringify(msg);
        for (const m of room.members) {
          const ws = clients.get(m.id);
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(serialized);
          }
        }
        if (room.status === 'gameover') {
          broadcastRoomUpdate(room.code);
          broadcastRoomsList();
        }
      }
    }
  }, Math.round(SIM_STEP * 1000));

  server.on('close', () => {
    clearInterval(simTimer);
  });

  server.listen(PORT, '0.0.0.0', () => {
    const net = getLocalNetworkInfo();
    console.log(`Sky Commando LAN server running on http://localhost:${PORT}`);
    if (net.urls.length > 0) {
      console.log(`Local Wi-Fi join addresses: ${net.urls.join(', ')}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
