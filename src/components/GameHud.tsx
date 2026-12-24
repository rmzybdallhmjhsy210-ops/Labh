import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Crosshair,
  Flame,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { WEAPON_ORDER, WEAPONS, type WeaponId } from '../game/types.ts';
import type { HudSnapshot } from '../game/engine.ts';
import {
  CONTROL_LABELS_AR,
  DEFAULT_CONTROL_LAYOUT,
  clampControlPos,
  cloneLayout,
  flipControlSide,
  getHorizontalSide,
  mirrorControlLayout,
  swapMoveAndAimPads,
  type ControlId,
  type ControlLayout,
} from '../game/controlLayout.ts';

interface GameHudProps {
  hud: HudSnapshot;
  controlLayout: ControlLayout;
  editMode: boolean;
  onSetEditMode: (open: boolean) => void;
  onChangeControlLayout: (next: ControlLayout) => void;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onCycleZoom: () => void;
  onCycleOpticMode: () => void;
  onTouchControls: (ctrl: { moveX: number; aimAngle: number | null; jet: boolean; fire: boolean }) => void;
  onTouchGrenade: () => void;
  onTouchReload: () => void;
  onTouchDash: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  controlLayout,
  editMode,
  onSetEditMode,
  onChangeControlLayout,
  onPause,
  onRestart,
  onToggleMute,
  onSelectWeapon,
  onCycleZoom,
  onCycleOpticMode,
  onTouchControls,
  onTouchGrenade,
  onTouchReload,
  onTouchDash,
}) => {
  const safeMaxHp = Math.max(1, hud.maxHp || 450);
  const safeMaxFuel = Math.max(1, hud.maxFuel || 220);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / safeMaxHp) * 100));
  const fuelPct = Math.max(0, Math.min(100, (hud.fuel / safeMaxFuel) * 100));

  // Delayed trailing damage ghost bar for HP readability
  const [ghostHp, setGhostHp] = useState(hud.hp);
  useEffect(() => {
    if (hud.hp >= ghostHp) {
      setGhostHp(hud.hp);
      return;
    }
    const step = Math.max(12, Math.round(safeMaxHp * 0.08));
    const timer = window.setTimeout(() => {
      setGhostHp((prev) => Math.max(hud.hp, prev - step));
    }, 120);
    return () => window.clearTimeout(timer);
  }, [hud.hp, ghostHp, safeMaxHp]);
  const ghostHpPct = Math.max(0, Math.min(100, (ghostHp / safeMaxHp) * 100));

  // Show touch controls on coarse pointer / small screens
  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    const check = () => {
      setIsTouch(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 820);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Independent multi-touch virtual control state using per-control pointerId tracking
  // Fixes midair firing bug: holding Move or Jetpack with thumb #1 NEVER blocks Aim/Fire with thumb #2!
  const touchState = useRef({ moveX: 0, aimAngle: null as number | null, jet: false, fire: false });
  const padJetRef = useRef(false);
  const btnJetRef = useRef(false);
  const movePointerIdRef = useRef<number | null>(null);
  const aimPointerIdRef = useRef<number | null>(null);
  const jetPointerIdRef = useRef<number | null>(null);
  const [visualJetActive, setVisualJetActive] = useState(false);
  const [visualFireActive, setVisualFireActive] = useState(false);

  const pushTouch = () => {
    touchState.current.jet = padJetRef.current || btnJetRef.current;
    onTouchControls({ ...touchState.current });
  };

  useEffect(() => {
    if (editMode) {
      movePointerIdRef.current = null;
      aimPointerIdRef.current = null;
      jetPointerIdRef.current = null;
      padJetRef.current = false;
      btnJetRef.current = false;
      setVisualJetActive(false);
      setVisualFireActive(false);
      touchState.current = { moveX: 0, aimAngle: null, jet: false, fire: false };
      onTouchControls({ moveX: 0, aimAngle: null, jet: false, fire: false });
    }
  }, [editMode, onTouchControls]);

  const movePadRef = useRef<HTMLDivElement | null>(null);
  const aimPadRef = useRef<HTMLDivElement | null>(null);

  const updateMoveFromPointer = (clientX: number, clientY: number) => {
    const rect = movePadRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    touchState.current.moveX = Math.max(-1, Math.min(1, dx));
    padJetRef.current = dy < -0.35;
    pushTouch();
  };

  const updateAimFromPointer = (clientX: number, clientY: number) => {
    const rect = aimPadRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) > 6) {
      touchState.current.aimAngle = Math.atan2(-dy, dx);
    }
    touchState.current.fire = true;
    pushTouch();
  };

  // Drag-and-drop state for Edit Mode
  const draggingIdRef = useRef<ControlId | null>(null);
  const [activeDragId, setActiveDragId] = useState<ControlId | null>(null);

  const handleDragStart = (id: ControlId) => (e: React.PointerEvent<HTMLElement>) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    draggingIdRef.current = id;
    setActiveDragId(id);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  };

  const handleDragMove = (id: ControlId) => (e: React.PointerEvent<HTMLElement>) => {
    if (!editMode || draggingIdRef.current !== id) return;
    e.preventDefault();
    e.stopPropagation();
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const nextPos = clampControlPos(
      { xPct: (e.clientX / w) * 100, yPct: (e.clientY / h) * 100 },
      id
    );
    const next = cloneLayout(controlLayout);
    next[id] = nextPos;
    onChangeControlLayout(next);
  };

  const handleDragEnd = (id: ControlId) => (e: React.PointerEvent<HTMLElement>) => {
    if (draggingIdRef.current !== id) return;
    e.stopPropagation();
    draggingIdRef.current = null;
    setActiveDragId(null);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const lowHp = hud.alive && hud.hp > 0 && hpPct <= 30;
  const jetSide = getHorizontalSide(controlLayout.jetBtn);
  const showCustomizableControls = isTouch || editMode;
  const zoomed = hud.zoomLevel > 1 && hud.alive && !editMode;
  const activeWeapon = WEAPONS[hud.weaponId];

  const posStyle = (id: ControlId): React.CSSProperties => ({
    left: `${controlLayout[id].xPct}%`,
    top: `${controlLayout[id].yPct}%`,
    transform: 'translate(-50%, -50%)',
    touchAction: 'none',
  });

  const editHighlight = (id: ControlId) =>
    editMode
      ? `ring-2 ring-dashed cursor-grab active:cursor-grabbing ${
          activeDragId === id ? 'ring-[#f7cc78] scale-105' : 'ring-[#e8cd98]/85'
        }`
      : '';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden select-none">
      {/* Optic Scope Reticle Overlay + Thermal / Night Vision + Rangefinder + Target Lock */}
      {zoomed && (
        <div
          data-testid="scope-overlay"
          className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center"
          style={{
            background:
              hud.opticMode === 'thermal'
                ? 'radial-gradient(circle at center, rgba(16,42,88,0.18) 28%, rgba(8,14,34,0.82) 56%, rgba(4,8,20,0.94) 100%)'
                : hud.opticMode === 'night'
                  ? 'radial-gradient(circle at center, rgba(20,95,48,0.16) 28%, rgba(4,24,10,0.82) 56%, rgba(2,12,6,0.94) 100%)'
                  : hud.scopeStyle === 'sniper50' || hud.scopeStyle === 'rail'
                    ? 'radial-gradient(circle at center, rgba(0,0,0,0) 26%, rgba(8,10,12,0.74) 54%, rgba(6,8,10,0.94) 100%)'
                    : 'radial-gradient(circle at center, rgba(0,0,0,0) 38%, rgba(8,10,12,0.44) 100%)',
          }}
        >
          <svg
            viewBox="0 0 400 400"
            className="h-[72vmin] w-[72vmin] max-h-[540px] max-w-[540px]"
            aria-hidden="true"
          >
            {hud.scopeStyle === 'sniper50' && (
              <>
                <circle
                  cx="200"
                  cy="200"
                  r="158"
                  fill="none"
                  stroke={hud.scopeLocked ? '#ff4d42' : hud.opticMode === 'night' ? 'rgba(92,255,148,0.85)' : hud.opticMode === 'thermal' ? 'rgba(255,174,51,0.9)' : 'rgba(247,204,120,0.85)'}
                  strokeWidth={hud.scopeLocked ? '3.5' : '2.5'}
                />
                <circle cx="200" cy="200" r="150" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                <line x1="20" y1="200" x2="184" y2="200" stroke={hud.scopeLocked ? '#ff4d42' : 'rgba(247,204,120,0.9)'} strokeWidth="1.6" />
                <line x1="216" y1="200" x2="380" y2="200" stroke={hud.scopeLocked ? '#ff4d42' : 'rgba(247,204,120,0.9)'} strokeWidth="1.6" />
                <line x1="200" y1="20" x2="200" y2="184" stroke={hud.scopeLocked ? '#ff4d42' : 'rgba(247,204,120,0.9)'} strokeWidth="1.6" />
                <line x1="200" y1="216" x2="200" y2="380" stroke={hud.scopeLocked ? '#ff4d42' : 'rgba(247,204,120,0.9)'} strokeWidth="1.6" />
                {[-105, -75, -45, -20, 20, 45, 75, 105].map((d) => (
                  <React.Fragment key={d}>
                    <line x1={200 + d} y1="194" x2={200 + d} y2="206" stroke="rgba(247,204,120,0.8)" strokeWidth="1.4" />
                    <line x1="194" y1={200 + d} x2="206" y2={200 + d} stroke="rgba(247,204,120,0.8)" strokeWidth="1.4" />
                  </React.Fragment>
                ))}
                <circle cx="200" cy="200" r={hud.scopeLocked ? '5' : '3'} fill={hud.scopeLocked ? '#ff2a1f' : '#ff5442'} />
                {hud.scopeLocked && (
                  <circle cx="200" cy="200" r="22" fill="none" stroke="#ff4d42" strokeWidth="2" strokeDasharray="8 6" />
                )}
              </>
            )}
            {hud.scopeStyle === 'rail' && (
              <>
                <polygon
                  points="110,90 290,90 320,200 290,310 110,310 80,200"
                  fill="none"
                  stroke={hud.scopeLocked ? '#ff4d42' : 'rgba(77,232,255,0.88)'}
                  strokeWidth="2.5"
                />
                <line x1="90" y1="200" x2="182" y2="200" stroke={hud.scopeLocked ? '#ff4d42' : '#4de8ff'} strokeWidth="1.6" />
                <line x1="218" y1="200" x2="310" y2="200" stroke={hud.scopeLocked ? '#ff4d42' : '#4de8ff'} strokeWidth="1.6" />
                <circle cx="200" cy="200" r="14" fill="none" stroke={hud.scopeLocked ? '#ff4d42' : '#4de8ff'} strokeWidth="1.8" />
                <circle cx="200" cy="200" r="3" fill="#ffffff" />
              </>
            )}
            {hud.scopeStyle !== 'sniper50' && hud.scopeStyle !== 'rail' && (
              <>
                <circle cx="200" cy="200" r="120" fill="none" stroke={hud.scopeLocked ? '#ff4d42' : activeWeapon.color} strokeOpacity="0.78" strokeWidth="2" strokeDasharray="18 10" />
                <line x1="115" y1="200" x2="185" y2="200" stroke={hud.scopeLocked ? '#ff4d42' : activeWeapon.color} strokeWidth="2" />
                <line x1="215" y1="200" x2="285" y2="200" stroke={hud.scopeLocked ? '#ff4d42' : activeWeapon.color} strokeWidth="2" />
                <line x1="200" y1="115" x2="200" y2="185" stroke={hud.scopeLocked ? '#ff4d42' : activeWeapon.color} strokeWidth="2" />
                <line x1="200" y1="215" x2="200" y2="285" stroke={hud.scopeLocked ? '#ff4d42' : activeWeapon.color} strokeWidth="2" />
                <circle cx="200" cy="200" r="3" fill={hud.scopeLocked ? '#ff4d42' : activeWeapon.color} />
              </>
            )}
          </svg>
          <div className="fixed top-28 sm:top-20 left-1/2 -translate-x-1/2 flex max-w-[94vw] flex-wrap items-center justify-center gap-1.5 sm:gap-2 pointer-events-auto">
            <div className="hud-surface rounded-lg px-2.5 sm:px-3 py-1 font-mono-num text-[11px] sm:text-xs font-extrabold text-[#f7cc78] whitespace-nowrap">
              {hud.scopeLabelAr} · {hud.zoomLevel}× · {hud.rangeMeters}م
              {hud.scopeLocked && <span className="mr-2 text-[#ff5a4f]">· قفل!</span>}
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleOpticMode();
              }}
              aria-label="تبديل نمط الرؤية البصرية"
              className={`hud-surface rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap border ${
                hud.opticMode === 'thermal'
                  ? 'border-[#ff9b3d] text-[#ffbe6b]'
                  : hud.opticMode === 'night'
                    ? 'border-[#4ade80] text-[#86efac]'
                    : 'border-[#e8cd98]/30 text-[#f5ebd6]'
              }`}
            >
              {hud.opticMode === 'thermal' ? 'حراري' : hud.opticMode === 'night' ? 'ليلي' : 'عادي'}
            </button>
          </div>
        </div>
      )}

      {/* Tactical Fog-of-War Corner Radar (shows nearby walls, aim cone, and ONLY revealed / firing enemies) */}
      {!editMode && hud.alive && (
        <div
          data-testid="tactical-radar"
          className={`${zoomed ? 'hidden sm:block' : ''} fixed top-14 left-2.5 sm:top-auto sm:bottom-16 sm:left-4 z-10 pointer-events-none hud-surface rounded-lg p-1.5`}
        >
          <div className="mb-1 flex items-center justify-between text-[9px] font-bold text-[#cab894] px-0.5">
            <span>رادار التسلل</span>
            <span className="font-mono-num text-[#e5b357]">
              {hud.radar.blips.length} مرصود
            </span>
          </div>
          <svg
            viewBox="0 0 140 76"
            className="h-[60px] w-[116px] sm:h-[78px] sm:w-[144px] rounded bg-[#14110c] border border-[#e8cd98]/20"
            aria-label="رادار ساحة المعركة"
          >
            {/* Subtle tactical grid */}
            <line x1="0" y1="38" x2="140" y2="38" stroke="rgba(232,205,152,0.1)" strokeWidth="0.7" />
            <line x1="70" y1="0" x2="70" y2="76" stroke="rgba(232,205,152,0.1)" strokeWidth="0.7" />

            {/* Live aim sight cone */}
            {(() => {
              const r = hud.radar;
              const ang = r.aimAngle;
              const spread = r.zoomLevel >= 20 ? 0.14 : r.zoomLevel > 1 ? 0.28 : 0.42;
              const len = r.zoomLevel > 1 ? 66 : 44;
              const x1 = 70 + Math.cos(ang - spread) * len;
              const y1 = 38 - Math.sin(ang - spread) * len;
              const x2 = 70 + Math.cos(ang + spread) * len;
              const y2 = 38 - Math.sin(ang + spread) * len;
              return (
                <polygon
                  points={`70,38 ${x1},${y1} ${x2},${y2}`}
                  fill={r.zoomLevel > 1 ? 'rgba(77,232,255,0.2)' : 'rgba(247,204,120,0.14)'}
                />
              );
            })()}

            {/* Nearby walls & stealth bunkers */}
            {hud.radar.walls.map((w, idx) => {
              const sx = 70 + ((w.x - hud.radar.myX) / hud.radar.rangeX) * 66;
              const sy = 38 - ((w.y - hud.radar.myY) / hud.radar.rangeY) * 34;
              const sw = Math.max(2, (w.w / hud.radar.rangeX) * 66);
              const sh = Math.max(2, (w.h / hud.radar.rangeY) * 34);
              return (
                <rect
                  key={idx}
                  x={sx - sw * 0.5}
                  y={sy - sh * 0.5}
                  width={sw}
                  height={sh}
                  fill="rgba(218,196,154,0.42)"
                />
              );
            })}

            {/* Nearby active pickups */}
            {hud.radar.pickups.map((pk, idx) => {
              const px = 70 + ((pk.x - hud.radar.myX) / hud.radar.rangeX) * 66;
              const py = 38 - ((pk.y - hud.radar.myY) / hud.radar.rangeY) * 34;
              return (
                <circle
                  key={`pk-${idx}`}
                  cx={px}
                  cy={py}
                  r="2"
                  fill={pk.kind === 'medkit' ? '#4ade80' : '#f59e0b'}
                  opacity="0.85"
                />
              );
            })}

            {/* Revealed enemies & faint gunfire muzzle pings */}
            {hud.radar.blips.map((b) => {
              const bx = 70 + ((b.x - hud.radar.myX) / hud.radar.rangeX) * 66;
              const by = 38 - ((b.y - hud.radar.myY) / hud.radar.rangeY) * 34;
              const cx = Math.max(4, Math.min(136, bx));
              const cy = Math.max(4, Math.min(72, by));
              return b.kind === 'muzzle' ? (
                <circle key={b.id} cx={cx} cy={cy} r="4.5" fill="none" stroke="#ff6b35" strokeWidth="1.5" />
              ) : (
                <circle key={b.id} cx={cx} cy={cy} r="3" fill="#ff4d42" stroke="#18120c" strokeWidth="0.8" />
              );
            })}

            {/* Local player dot */}
            <circle cx="70" cy="38" r="3.4" fill="#4ade80" stroke="#111" strokeWidth="1" />
          </svg>
        </div>
      )}

      {/* Semi-opaque scrim while editing button layout */}
      {editMode && (
        <div
          className="fixed inset-0 z-20 pointer-events-auto bg-[#120e09]/45"
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        />
      )}

      {/* Low HP peripheral vignette */}
      {lowHp && !editMode && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 110px rgba(196, 48, 36, 0.55)',
          }}
        />
      )}

      {/* Projected floating name & mini HP tags above soldiers */}
      {!editMode &&
        hud.labels.map((lbl) => (
          <div
            key={lbl.id}
            className="fixed pointer-events-none flex flex-col items-center"
            style={{
              left: `${lbl.x}px`,
              top: `${lbl.y}px`,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <span
              className="mb-0.5 whitespace-nowrap text-[11px] font-bold hud-text-shadow"
              style={{ color: lbl.isMe ? '#f8dfa0' : '#f5ede0' }}
            >
              {lbl.name}
            </span>
            <div className="h-1.5 w-12 overflow-hidden rounded-full bg-black/70 border border-white/20">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${Math.max(0, Math.min(100, (lbl.hp / Math.max(1, lbl.maxHp)) * 100))}%`,
                  backgroundColor: lbl.isMe ? '#5cd17f' : lbl.color,
                }}
              />
            </div>
          </div>
        ))}

      {/* Dynamic Desktop Aiming Crosshair */}
      {!isTouch && !editMode && !zoomed && hud.alive && (
        <div
          className="fixed pointer-events-none"
          style={{
            left: `${hud.cursorX}px`,
            top: `${hud.cursorY}px`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
            <circle cx="18" cy="18" r="9" fill="none" stroke="rgba(255,244,218,0.85)" strokeWidth="1.5" />
            <circle cx="18" cy="18" r="1.8" fill="#f5b851" />
            <path d="M18 3 V10 M18 26 V33 M3 18 H10 M26 18 H33" stroke="rgba(255,244,218,0.9)" strokeWidth="1.8" strokeLinecap="round" />
            {hud.hitmarker > 0.05 && (
              <path
                d="M11 11 L15 15 M25 11 L21 15 M11 25 L15 21 M25 25 L21 21"
                stroke="#ff5e47"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity={hud.hitmarker}
              />
            )}
          </svg>
        </div>
      )}

      {/* Top-Right Cluster (RTL primary): Vitality (450 HP), Expanded Jetpack Fuel & K/D */}
      <div className="fixed top-3 right-2.5 flex flex-col gap-2 sm:top-4 sm:right-5 z-10">
        <div className="hud-surface flex items-center gap-2 sm:gap-3 rounded-lg px-2.5 py-2 sm:px-3.5 sm:py-2.5">
          <div className="w-28 sm:w-48 space-y-1.5 sm:space-y-2">
            {/* HP Bar with delayed ghost */}
            <div>
              <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold">
                <span className="text-[#f3d8a3]">الصحة</span>
                <span className="font-mono-num text-[#fbf3e4]">{hud.hp}</span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-sm bg-[#120f0c]">
                <div
                  className="absolute inset-y-0 right-0 bg-[#e6b665] transition-[width] duration-150"
                  style={{ width: `${ghostHpPct}%` }}
                />
                <div
                  className="absolute inset-y-0 right-0 transition-[width] duration-75"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hpPct <= 30 ? '#dc4c3c' : '#4cc274',
                  }}
                />
              </div>
            </div>

            {/* Expanded Jetpack Fuel Bar */}
            <div>
              <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold">
                <span
                  className="flex items-center gap-1"
                  style={{ color: hud.jetOverheated ? '#f0826c' : '#e8c37a' }}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>{hud.jetOverheated ? 'شحن النفاث' : 'النفاث'}</span>
                </span>
                <span className="font-mono-num text-[#fbf3e4]">{Math.round(fuelPct)}%</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-sm bg-[#120f0c] border border-[#e8cd98]/15">
                <div
                  className="h-full transition-[width] duration-75"
                  style={{
                    width: `${fuelPct}%`,
                    backgroundColor: hud.jetOverheated
                      ? '#d95344'
                      : fuelPct < 22
                        ? '#e6783c'
                        : '#e89d3e',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center border-r border-[#e8cd98]/20 pr-2 sm:pr-3">
            <span className="font-mono-num text-xl sm:text-2xl font-extrabold leading-none text-[#f7cc78]">
              {hud.kills}
            </span>
            <span className="mt-0.5 text-[10px] font-semibold text-[#cab894]">
              قتلات
            </span>
            <span className="mt-0.5 sm:mt-1 font-mono-num text-[10px] sm:text-[11px] text-[#a99b82]">
              {hud.deaths} موت
            </span>
          </div>
        </div>
      </div>

      {/* Top-Center: Compact Match Timer, Map & Leader */}
      {!editMode && (
        <div className="fixed top-3.5 left-1/2 -translate-x-1/2 hidden sm:flex items-center gap-3 hud-surface rounded-lg px-4 py-1.5 text-xs font-bold z-10">
          <span className="font-mono-num text-sm text-[#f7cc78]">
            {formatTime(hud.timeRemaining)}
          </span>
          <span className="text-[#cab894]">·</span>
          <span className="text-[#e8c37a]">{hud.mapNameAr}</span>
          <span className="text-[#cab894]">·</span>
          <span className="text-[#f5ebd6]">
            المتصدر: {hud.leaderName || '—'} ({hud.leaderKills}/{hud.targetKills})
          </span>
        </div>
      )}

      {/* Top-Left Cluster: Utility Icons & Kill Feed */}
      <div className="fixed top-3 left-2.5 flex flex-col items-end gap-2 sm:top-4 sm:left-5 z-30">
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              e.stopPropagation();
              onSetEditMode(!editMode);
            }}
            aria-label="تعديل أماكن الأزرار"
            title="تعديل أماكن الأزرار"
            className={`flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-1.5 rounded-lg sm:px-2.5 text-xs font-bold cursor-pointer transition-colors ${
              editMode
                ? 'bg-[#d98a2b] text-[#17120b] border border-[#f7cc78]/70 shadow-md'
                : 'hud-surface text-[#f7cc78] hover:bg-[#2e261c]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">تعديل الأزرار</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="hud-surface flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-[#f5e7cb] hover:bg-[#2e261c] cursor-pointer"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          {hud.mode === 'solo' && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="إعادة الجولة"
              className="hud-surface flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-[#f5e7cb] hover:bg-[#2e261c] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="إيقاف مؤقت"
            className="hud-surface flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-[#f5e7cb] hover:bg-[#2e261c] cursor-pointer"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>

        {!editMode && hud.killFeed.length > 0 && (
          <div className="flex flex-col items-end gap-1 text-[11px] font-semibold hud-text-shadow">
            {hud.killFeed.slice(0, 3).map((kf) => (
              <div key={kf.id} className="text-[#f5ebd6]/90">
                <span className="text-[#f5cc78]">{kf.killerName}</span>
                <span className="mx-1 text-[#cbbba0]">[{kf.weaponNameAr}]</span>
                <span className="text-[#e28572]">{kf.victimName}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Control Layout Editor Toolbar */}
      {editMode && (
        <div
          className="fixed top-20 sm:top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-auto hud-surface-strong rounded-xl px-3.5 py-3 w-[calc(100%-24px)] max-w-xl text-center"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="text-sm font-bold text-[#fbf3e4]">تعديل أماكن الأزرار</div>
          <p className="mt-0.5 text-[11px] text-[#d9c8a8]">
            اسحب أي زر مباشرة لتغيير مكانه، أو استخدم أزرار العكس السريع (تُحفظ تلقائياً).
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeControlLayout(flipControlSide(controlLayout, 'jetBtn'))}
              className="flex items-center gap-1.5 rounded-lg border border-[#e8cd98]/35 bg-[#2a2216] px-2.5 py-1.5 text-xs font-bold text-[#f7cc78] hover:bg-[#3a2f1f] cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>عكس النفاث ({jetSide === 'right' ? 'يمين → يسار' : 'يسار → يمين'})</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeControlLayout(swapMoveAndAimPads(controlLayout))}
              className="flex items-center gap-1.5 rounded-lg border border-[#e8cd98]/30 bg-[#231d16] px-2.5 py-1.5 text-xs font-bold text-[#f5ebd6] hover:bg-[#332a1f] cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>عكس الحركة والتصويب</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeControlLayout(mirrorControlLayout(controlLayout))}
              className="rounded-lg border border-[#e8cd98]/30 bg-[#231d16] px-2.5 py-1.5 text-xs font-bold text-[#f5ebd6] hover:bg-[#332a1f] cursor-pointer"
            >
              عكس الكل
            </button>
            <button
              type="button"
              onClick={() => onChangeControlLayout(cloneLayout(DEFAULT_CONTROL_LAYOUT))}
              className="rounded-lg border border-[#e8cd98]/25 bg-[#1c1812] px-2.5 py-1.5 text-xs font-semibold text-[#d9c8a8] hover:bg-[#2a2319] cursor-pointer"
            >
              افتراضي
            </button>
            <button
              type="button"
              onClick={() => onSetEditMode(false)}
              className="flex items-center gap-1 rounded-lg bg-[#d98a2b] px-3 py-1.5 text-xs font-bold text-[#17120b] hover:bg-[#e89d3e] cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>حفظ</span>
            </button>
          </div>
        </div>
      )}

      {/* Respawn overlay cue */}
      {!editMode && !hud.alive && (
        <div className="fixed inset-x-0 top-1/3 flex justify-center pointer-events-none">
          <div className="hud-surface-strong rounded-xl px-6 py-3 text-center">
            <div className="font-display text-xl font-bold text-[#f2846a]">تم إسقاطك</div>
            <div className="mt-1 text-xs font-semibold text-[#e6d6b8]">
              العودة للقتال خلال{' '}
              <span className="font-mono-num text-[#f7cc78]">
                {hud.respawnTimer.toFixed(1)}
              </span>{' '}
              ثانية
            </div>
          </div>
        </div>
      )}

      {/* Bottom 8-Weapon & Infinite Ammo/Grenades Dock (Desktop) */}
      {!isTouch && !editMode && (
        <div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 pointer-events-auto flex items-center gap-2 max-w-[96vw] z-10">
          <div className="hud-surface flex items-center gap-1 rounded-lg p-1.5 overflow-x-auto">
            {WEAPON_ORDER.map((wid) => {
              const def = WEAPONS[wid];
              const active = hud.weaponId === wid;
              return (
                <button
                  key={wid}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectWeapon(wid);
                  }}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#d98a2b] text-[#17120b]'
                      : 'text-[#e8dac0] hover:bg-[#2d251b]'
                  }`}
                >
                  <span className="font-mono-num text-[10px] opacity-80">{def.key}</span>
                  <span>{def.nameAr}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleZoom();
            }}
            aria-label="تبديل منظار التكبير"
            className={`hud-surface flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap ${
              hud.zoomLevel > 1 ? 'text-[#4de8ff] border border-[#4de8ff]/60' : 'text-[#f5ebd6]'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="font-mono-num">{hud.zoomLevel}×</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleOpticMode();
            }}
            aria-label="تبديل الرؤية الحرارية والليلية"
            className={`hud-surface rounded-lg px-2.5 py-2 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
              hud.opticMode === 'thermal'
                ? 'text-[#ffbe6b] border border-[#ff9b3d]/60'
                : hud.opticMode === 'night'
                  ? 'text-[#86efac] border border-[#4ade80]/60'
                  : 'text-[#e8dac0]'
            }`}
          >
            {hud.opticMode === 'thermal' ? 'حراري' : hud.opticMode === 'night' ? 'ليلي' : 'رؤية'}
          </button>

          <div className="hud-surface flex items-center gap-3 rounded-lg px-3 py-1.5 text-xs font-bold shrink-0">
            <div>
              <div className="text-[10px] text-[#cab894]">الذخيرة</div>
              <div className="font-mono-num text-base font-extrabold leading-none text-[#fbf3e4]">
                {hud.infiniteAmmo ? '∞' : `${hud.ammo}/${hud.magSize}`}
              </div>
            </div>
            <div className="border-r border-[#e8cd98]/20 pr-3">
              <div className="text-[10px] text-[#cab894]">قنابل</div>
              <div className="font-mono-num text-base font-extrabold leading-none text-[#f7cc78]">
                {hud.infiniteGrenades ? '∞' : hud.grenades}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* True Independent Multi-Touch Controls (pointerId-isolated so ALL buttons work simultaneously in midair!) */}
      {showCustomizableControls && (
        <>
          {/* Movement joystick pad */}
          <div
            ref={movePadRef}
            data-testid="ctrl-movePad"
            data-side={getHorizontalSide(controlLayout.movePad)}
            style={posStyle('movePad')}
            onPointerDown={(e) => {
              if (editMode) {
                handleDragStart('movePad')(e);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              movePointerIdRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              updateMoveFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (editMode) {
                handleDragMove('movePad')(e);
                return;
              }
              if (movePointerIdRef.current !== e.pointerId) return;
              e.preventDefault();
              updateMoveFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (editMode) {
                handleDragEnd('movePad')(e);
                return;
              }
              if (movePointerIdRef.current !== e.pointerId) return;
              movePointerIdRef.current = null;
              touchState.current.moveX = 0;
              padJetRef.current = false;
              pushTouch();
            }}
            onPointerCancel={(e) => {
              if (editMode) {
                handleDragEnd('movePad')(e);
                return;
              }
              if (movePointerIdRef.current !== e.pointerId) return;
              movePointerIdRef.current = null;
              touchState.current.moveX = 0;
              padJetRef.current = false;
              pushTouch();
            }}
            className={`pointer-events-auto fixed z-30 flex h-28 w-28 flex-col items-center justify-center rounded-full border-2 border-[#e8cd98]/45 bg-[#1a1610]/60 text-[11px] font-bold text-[#f3e5cb] ${editHighlight('movePad')}`}
          >
            <span className="pointer-events-none">{CONTROL_LABELS_AR.movePad}</span>
            {editMode && (
              <span className="pointer-events-none mt-0.5 text-[9px] text-[#f7cc78]">
                اسحب للتعديل
              </span>
            )}
          </div>

          {/* Aim + Fire joystick pad — independent pointerId so it fires smoothly while flying! */}
          <div
            ref={aimPadRef}
            data-testid="ctrl-aimPad"
            data-side={getHorizontalSide(controlLayout.aimPad)}
            style={posStyle('aimPad')}
            onPointerDown={(e) => {
              if (editMode) {
                handleDragStart('aimPad')(e);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              aimPointerIdRef.current = e.pointerId;
              setVisualFireActive(true);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              updateAimFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (editMode) {
                handleDragMove('aimPad')(e);
                return;
              }
              if (aimPointerIdRef.current !== e.pointerId) return;
              e.preventDefault();
              updateAimFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (editMode) {
                handleDragEnd('aimPad')(e);
                return;
              }
              if (aimPointerIdRef.current !== e.pointerId) return;
              aimPointerIdRef.current = null;
              setVisualFireActive(false);
              touchState.current.fire = false;
              pushTouch();
            }}
            onPointerCancel={(e) => {
              if (editMode) {
                handleDragEnd('aimPad')(e);
                return;
              }
              if (aimPointerIdRef.current !== e.pointerId) return;
              aimPointerIdRef.current = null;
              setVisualFireActive(false);
              touchState.current.fire = false;
              pushTouch();
            }}
            className={`pointer-events-auto fixed z-30 flex h-28 w-28 flex-col items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors ${
              visualFireActive
                ? 'border-[#ff7f45] bg-[#6e2412]/80 text-white'
                : 'border-[#e5924f]/55 bg-[#2a1911]/65 text-[#ffd8be]'
            } ${editHighlight('aimPad')}`}
          >
            <span className="pointer-events-none">تصويب / نار</span>
            {editMode && (
              <span className="pointer-events-none mt-0.5 text-[9px] text-[#f7cc78]">
                اسحب للتعديل
              </span>
            )}
          </div>

          {/* Dedicated Jetpack button (independent pointerId & customizable side) */}
          <button
            type="button"
            data-testid="ctrl-jetBtn"
            data-side={jetSide}
            aria-label="زر النفاث"
            style={posStyle('jetBtn')}
            onPointerDown={(e) => {
              if (editMode) {
                handleDragStart('jetBtn')(e);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              jetPointerIdRef.current = e.pointerId;
              btnJetRef.current = true;
              setVisualJetActive(true);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              pushTouch();
            }}
            onPointerMove={(e) => {
              if (editMode) handleDragMove('jetBtn')(e);
            }}
            onPointerUp={(e) => {
              if (editMode) {
                handleDragEnd('jetBtn')(e);
                return;
              }
              if (jetPointerIdRef.current !== e.pointerId) return;
              jetPointerIdRef.current = null;
              btnJetRef.current = false;
              setVisualJetActive(false);
              pushTouch();
            }}
            onPointerCancel={(e) => {
              if (editMode) {
                handleDragEnd('jetBtn')(e);
                return;
              }
              if (jetPointerIdRef.current !== e.pointerId) return;
              jetPointerIdRef.current = null;
              btnJetRef.current = false;
              setVisualJetActive(false);
              pushTouch();
            }}
            className={`pointer-events-auto fixed z-30 flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors ${
              visualJetActive
                ? 'border-[#ffd166] bg-[#9c5b14]/90 text-white'
                : 'border-[#e89d3e]/75 bg-[#2c1f10]/80 text-[#ffd993]'
            } ${editHighlight('jetBtn')}`}
          >
            <Flame className="pointer-events-none h-5 w-5 text-[#f7a844]" />
            <span className="pointer-events-none">نفاث</span>
          </button>

          {/* Variable Optic Scope Zoom button (up to 50× on Sniper!) */}
          <button
            type="button"
            data-testid="ctrl-zoomBtn"
            aria-label="تكبير المنظار"
            style={posStyle('zoomBtn')}
            onPointerDown={(e) => {
              if (editMode) {
                handleDragStart('zoomBtn')(e);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              onCycleZoom();
            }}
            onPointerMove={handleDragMove('zoomBtn')}
            onPointerUp={handleDragEnd('zoomBtn')}
            onPointerCancel={handleDragEnd('zoomBtn')}
            className={`pointer-events-auto fixed z-30 flex h-11 min-w-[54px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-bold whitespace-nowrap ${
              hud.zoomLevel > 1
                ? 'border border-[#4de8ff]/70 bg-[#123038]/90 text-[#4de8ff]'
                : 'hud-surface text-[#f7cc78]'
            } ${editHighlight('zoomBtn')}`}
          >
            <Crosshair className="pointer-events-none h-3.5 w-3.5" />
            <span className="pointer-events-none font-mono-num">{hud.zoomLevel}×</span>
          </button>

          {/* Weapon swap button (cycles all 8 weapons) */}
          <button
            type="button"
            data-testid="ctrl-weaponBtn"
            style={posStyle('weaponBtn')}
            onPointerDown={(e) => {
              if (editMode) {
                handleDragStart('weaponBtn')(e);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              const idx = WEAPON_ORDER.indexOf(hud.weaponId);
              onSelectWeapon(WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length]);
            }}
            onPointerMove={handleDragMove('weaponBtn')}
            onPointerUp={handleDragEnd('weaponBtn')}
            onPointerCancel={handleDragEnd('weaponBtn')}
            className={`pointer-events-auto fixed z-30 hud-surface min-h-[40px] rounded-lg px-2.5 py-2 text-xs font-bold text-[#f5e7cb] whitespace-nowrap ${editHighlight('weaponBtn')}`}
          >
            {WEAPONS[hud.weaponId].nameAr}
          </button>

          {/* Infinite Grenade button */}
          <button
            type="button"
            data-testid="ctrl-grenadeBtn"
            style={posStyle('grenadeBtn')}
            onPointerDown={(e) => {
              if (editMode) {
                handleDragStart('grenadeBtn')(e);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              onTouchGrenade();
            }}
            onPointerMove={handleDragMove('grenadeBtn')}
            onPointerUp={handleDragEnd('grenadeBtn')}
            onPointerCancel={handleDragEnd('grenadeBtn')}
            className={`pointer-events-auto fixed z-30 hud-surface min-h-[40px] rounded-lg px-3 py-2 text-xs font-bold text-[#f7cc78] whitespace-nowrap ${editHighlight('grenadeBtn')}`}
          >
            قنبلة ({hud.infiniteGrenades ? '∞' : hud.grenades})
          </button>

          {/* Infinite Ammo readout / manual reload button */}
          <button
            type="button"
            data-testid="ctrl-reloadBtn"
            style={posStyle('reloadBtn')}
            onPointerDown={(e) => {
              if (editMode) {
                handleDragStart('reloadBtn')(e);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              onTouchReload();
            }}
            onPointerMove={handleDragMove('reloadBtn')}
            onPointerUp={handleDragEnd('reloadBtn')}
            onPointerCancel={handleDragEnd('reloadBtn')}
            className={`pointer-events-auto fixed z-30 hud-surface min-h-[40px] rounded-lg px-3 py-2 font-mono-num text-xs font-bold text-[#fbf3e4] whitespace-nowrap ${editHighlight('reloadBtn')}`}
          >
            {hud.infiniteAmmo ? '∞ رصاص' : `${hud.ammo}/${hud.magSize}`}
          </button>

          {/* Dash button */}
          <button
            type="button"
            data-testid="ctrl-dashBtn"
            aria-label="اندفاع"
            style={posStyle('dashBtn')}
            onPointerDown={(e) => {
              if (editMode) {
                handleDragStart('dashBtn')(e);
                return;
              }
              e.preventDefault();
              e.stopPropagation();
              onTouchDash();
            }}
            onPointerMove={handleDragMove('dashBtn')}
            onPointerUp={handleDragEnd('dashBtn')}
            onPointerCancel={handleDragEnd('dashBtn')}
            className={`pointer-events-auto fixed z-30 hud-surface flex h-11 w-11 items-center justify-center rounded-lg text-[#8fd3fe] ${editHighlight('dashBtn')}`}
          >
            <Zap className="pointer-events-none h-4 w-4" />
          </button>
        </>
      )}
    </div>
  );
};
