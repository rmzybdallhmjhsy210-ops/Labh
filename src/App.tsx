import { useEffect, useRef, useState } from 'react';
import { GameEngine, type HudSnapshot } from './game/engine.ts';
import type {
  ClientMessage,
  GamePhase,
  MapId,
  NetworkInfo,
  PlayerInput,
  RoomLobbySnapshot,
  RoomSummary,
  ServerMessage,
} from './game/types.ts';
import { TitleScreen } from './components/TitleScreen.tsx';
import { LobbyModal } from './components/LobbyModal.tsx';
import { GameHud } from './components/GameHud.tsx';
import { StatusModal } from './components/StatusModal.tsx';
import {
  loadControlLayout,
  saveControlLayout,
  type ControlLayout,
} from './game/controlLayout.ts';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'solo',
  mapId: 'canyon_outpost',
  mapNameAr: 'متاهة سراديب الوادي',
  timeRemaining: 300,
  targetKills: 15,
  myId: 'local_player',
  hp: 450,
  maxHp: 450,
  fuel: 220,
  maxFuel: 220,
  jetOverheated: false,
  grenades: 99,
  infiniteAmmo: true,
  infiniteGrenades: true,
  weaponId: 'rifle',
  zoomLevel: 1,
  scopeStyle: 'reddot',
  scopeLabelAr: 'كشف متوسط',
  opticMode: 'normal',
  rangeMeters: 0,
  scopeLocked: false,
  hiddenEnemyCount: 0,
  radar: {
    myX: 0,
    myY: 0,
    aimAngle: 0,
    mapWidth: 190,
    ceilingY: 61,
    rangeX: 48,
    rangeY: 24,
    zoomLevel: 1,
    walls: [],
    allWalls: [],
    blips: [],
    pickups: [],
  },
  ammo: 99,
  magSize: 99,
  reloading: false,
  reloadRatio: 1,
  dashReadyRatio: 1,
  kills: 0,
  deaths: 0,
  alive: true,
  respawnTimer: 0,
  leaderName: '',
  leaderKills: 0,
  winnerId: null,
  winnerName: null,
  killFeed: [],
  scoreboard: [],
  labels: [],
  hitmarker: 0,
  cursorX: 640,
  cursorY: 360,
  muted: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [lobbyMode, setLobbyMode] = useState<'host' | 'join'>('host');
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('sky_commando_name') || 'القائد';
    } catch {
      return 'القائد';
    }
  });
  const [selectedMap, setSelectedMap] = useState<MapId>('canyon_outpost');
  const [selectedPalette, setSelectedPalette] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('sky_commando_palette') || '0');
      return Number.isFinite(saved) && saved >= 0 ? saved % 12 : 0;
    } catch {
      return 0;
    }
  });

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [youId, setYouId] = useState('');
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomLobbySnapshot | null>(null);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [controlLayout, setControlLayout] = useState<ControlLayout>(() => loadControlLayout());
  const [editControls, setEditControls] = useState(false);

  const handleChangeControlLayout = (next: ControlLayout) => {
    setControlLayout(next);
    saveControlLayout(next);
  };

  const handleSetEditControls = (open: boolean) => {
    setEditControls(open);
    if (open) {
      engineRef.current?.clearHeldInputs();
    }
  };

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase === 'lobby' ? 'lobby' : phase;
  }, [phase]);

  // Persist player name & skin locally
  useEffect(() => {
    try {
      localStorage.setItem('sky_commando_name', playerName);
    } catch {
      // ignore storage errors
    }
  }, [playerName]);

  useEffect(() => {
    try {
      localStorage.setItem('sky_commando_palette', String(selectedPalette));
    } catch {
      // ignore storage errors
    }
  }, [selectedPalette]);

  // Fetch local Wi-Fi IP addresses for Hotspot sharing
  useEffect(() => {
    fetch('/api/network-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: NetworkInfo | null) => {
        if (data) setNetworkInfo(data);
      })
      .catch(() => {});
  }, []);

  const sendWs = (msg: ClientMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  };

  // Connect WebSocket once for local multiplayer rooms
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer = 0;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        setLobbyError(null);
        ws.send(JSON.stringify({ type: 'list_rooms' } satisfies ClientMessage));
      };

      ws.onmessage = (ev) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'welcome':
            setYouId(msg.clientId);
            break;
          case 'rooms_list':
            setRooms(msg.rooms);
            break;
          case 'room_joined':
            setLobbyError(null);
            setYouId(msg.youId);
            setCurrentRoom(msg.room);
            break;
          case 'room_updated':
            setCurrentRoom(msg.room);
            break;
          case 'room_left':
            setCurrentRoom(null);
            break;
          case 'match_started':
            setLobbyError(null);
            setPhase('playing');
            engineRef.current?.startMultiplayer(msg.mapId, youIdRef.current, msg.state);
            break;
          case 'state':
            engineRef.current?.applyServerState(msg.state);
            break;
          case 'error':
            setLobbyError(msg.message);
            break;
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(connect, 1800);
        }
      };
    };

    connect();
    return () => {
      closedByUnmount = true;
      window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  const youIdRef = useRef('');
  useEffect(() => {
    youIdRef.current = youId;
  }, [youId]);

  const phaseRef = useRef<GamePhase>('title');
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Mount Three.js WebGL Engine ONCE
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new GameEngine(el, {
      onHudUpdate: (snap) => setHud(snap),
      onSendInput: (input: PlayerInput) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'input', input } satisfies ClientMessage));
        }
      },
      onMatchEnded: (snap) => {
        setHud(snap);
        setPhase('gameover');
      },
    });
    engineRef.current = engine;

    // Support ?autostart=1 shortcut to jump straight into active combat
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startSolo('canyon_outpost', playerName || 'القائد', 7, 15, selectedPalette);
      setPhase('playing');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global keyboard transitions (Enter/Space on Title, Escape/P to Pause/Resume)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (phaseRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStartSolo();
      } else if (
        (e.code === 'Escape' || e.code === 'KeyP') &&
        (phaseRef.current === 'playing' || phaseRef.current === 'paused')
      ) {
        e.preventDefault();
        if (phaseRef.current === 'playing') {
          setPhase('paused');
          engineRef.current?.setPhase('paused');
        } else {
          setPhase('playing');
          engineRef.current?.setPhase('playing');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerName]);

  const blurActive = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleStartSolo = () => {
    blurActive();
    setCurrentRoom(null);
    setPhase('playing');
    engineRef.current?.startSolo(selectedMap, playerName.trim() || 'القائد', 7, 15, selectedPalette);
  };

  const handleSelectMap = (mapId: MapId) => {
    setSelectedMap(mapId);
    engineRef.current?.previewMap(mapId);
  };

  const handleOpenLobby = (mode: 'host' | 'join') => {
    blurActive();
    setLobbyError(null);
    setLobbyMode(mode);
    setPhase('lobby');
    engineRef.current?.setPhase('lobby');
    sendWs({ type: 'list_rooms' });
  };

  const handleCreateRoom = (opts: { mapId: MapId; botCount: number; targetKills: number }) => {
    sendWs({
      type: 'create_room',
      playerName: playerName.trim() || 'القائد',
      mapId: opts.mapId,
      botCount: opts.botCount,
      targetKills: opts.targetKills,
      paletteIndex: selectedPalette,
    });
  };

  const handleJoinByCode = (code: string) => {
    setLobbyError(null);
    sendWs({
      type: 'join_room',
      code,
      playerName: playerName.trim() || 'مقاتل',
    });
  };

  const handleLeaveRoom = () => {
    sendWs({ type: 'leave_room' });
    setCurrentRoom(null);
    setLobbyError(null);
  };

  const handleReturnTitle = () => {
    if (currentRoom) {
      sendWs({ type: 'leave_room' });
      setCurrentRoom(null);
    }
    setPhase('title');
    engineRef.current?.setPhase('title');
  };

  const handlePause = () => {
    setPhase('paused');
    engineRef.current?.setPhase('paused');
  };

  const handleResume = () => {
    blurActive();
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  };

  const handleRestart = () => {
    blurActive();
    if (hud.mode === 'lan' && currentRoom && currentRoom.hostId === youId) {
      sendWs({ type: 'rematch' });
    } else {
      setPhase('playing');
      engineRef.current?.restartSolo();
    }
  };

  const canRematch = hud.mode === 'solo' || (currentRoom !== null && currentRoom.hostId === youId);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#1b1915]">
      {/* Isolated WebGL Canvas Container (never torn down by React state updates) */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="fixed inset-0 z-0"
      />

      {phase === 'title' && (
        <TitleScreen
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          selectedMap={selectedMap}
          onSelectMap={handleSelectMap}
          selectedPalette={selectedPalette}
          onSelectPalette={setSelectedPalette}
          onStartSolo={handleStartSolo}
          onHostRoom={() => handleOpenLobby('host')}
          onJoinRoom={() => handleOpenLobby('join')}
          muted={hud.muted}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {phase === 'lobby' && (
        <LobbyModal
          mode={lobbyMode}
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          networkInfo={networkInfo}
          rooms={rooms}
          currentRoom={currentRoom}
          youId={youId}
          wsConnected={wsConnected}
          errorMsg={lobbyError}
          onCreateRoom={handleCreateRoom}
          onJoinByCode={handleJoinByCode}
          onRefreshRooms={() => sendWs({ type: 'list_rooms' })}
          onUpdateSettings={(patch) => sendWs({ type: 'update_room_settings', ...patch })}
          onStartMatch={() => sendWs({ type: 'start_match' })}
          onLeaveRoom={handleLeaveRoom}
          onBack={handleReturnTitle}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && (
        <GameHud
          hud={hud}
          controlLayout={controlLayout}
          editMode={editControls && phase === 'playing'}
          onSetEditMode={handleSetEditControls}
          onChangeControlLayout={handleChangeControlLayout}
          onPause={() => {
            setEditControls(false);
            handlePause();
          }}
          onRestart={() => {
            setEditControls(false);
            handleRestart();
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onSelectWeapon={(wid) => engineRef.current?.selectWeapon(wid)}
          onCycleZoom={() => engineRef.current?.cycleZoom()}
          onCycleOpticMode={() => engineRef.current?.cycleOpticMode()}
          onTouchControls={(ctrl) => engineRef.current?.setTouchControls(ctrl)}
          onTouchGrenade={() => engineRef.current?.triggerTouchGrenade()}
          onTouchReload={() => engineRef.current?.triggerTouchReload()}
          onTouchDash={() => engineRef.current?.triggerTouchDash()}
        />
      )}

      {(phase === 'paused' || phase === 'gameover') && (
        <StatusModal
          kind={phase === 'paused' ? 'paused' : 'gameover'}
          hud={hud}
          canRematch={canRematch}
          onResume={() => {
            setEditControls(false);
            handleResume();
          }}
          onRestart={() => {
            setEditControls(false);
            handleRestart();
          }}
          onReturnTitle={() => {
            setEditControls(false);
            handleReturnTitle();
          }}
          onEditControls={() => {
            handleResume();
            handleSetEditControls(true);
          }}
        />
      )}
    </main>
  );
}
