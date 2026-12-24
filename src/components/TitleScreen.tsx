import React from 'react';
import { Play, Radio, Users, Volume2, VolumeX } from 'lucide-react';
import { MAP_LIST } from '../game/maps.ts';
import { PLAYER_PALETTES, type MapId } from '../game/types.ts';

interface TitleScreenProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  selectedMap: MapId;
  onSelectMap: (mapId: MapId) => void;
  selectedPalette: number;
  onSelectPalette: (idx: number) => void;
  onStartSolo: () => void;
  onHostRoom: () => void;
  onJoinRoom: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  playerName,
  onPlayerNameChange,
  selectedMap,
  onSelectMap,
  selectedPalette,
  onSelectPalette,
  onStartSolo,
  onHostRoom,
  onJoinRoom,
  muted,
  onToggleMute,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none overflow-y-auto"
      style={{
        background:
          'linear-gradient(270deg, rgba(16, 13, 10, 0.92) 0%, rgba(16, 13, 10, 0.72) 42%, rgba(16, 13, 10, 0.18) 74%, rgba(16, 13, 10, 0) 100%)',
      }}
    >
      {/* Top subtle utility action */}
      <div className="flex items-center justify-end px-5 pt-4 sm:px-10">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#e8cd98]/30 bg-[#1a1611]/80 text-[#f5e7cb] transition-colors hover:bg-[#2b241b] cursor-pointer"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Right-aligned Arabic RTL Title Lockup + World & Character Selectors */}
      <div className="flex flex-1 items-center justify-start px-5 py-3 sm:px-12 lg:px-16">
        <div className="pointer-events-auto flex w-full max-w-md flex-col items-start gap-3.5">
          {/* Custom Inline SVG Military Wings & Crosshair Emblem */}
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 64 40" className="h-9 w-14 shrink-0" aria-hidden="true">
              <path d="M2 10 L24 14 L20 20 L6 16 Z M8 20 L25 22 L22 27 L11 25 Z" fill="#e2ae55" />
              <path d="M62 10 L40 14 L44 20 L58 16 Z M56 20 L39 22 L42 27 L53 25 Z" fill="#e2ae55" />
              <circle cx="32" cy="20" r="11" fill="#1e1912" stroke="#f2ca78" strokeWidth="2.5" />
              <circle cx="32" cy="20" r="4" fill="#d95d39" />
              <path d="M32 6 V12 M32 28 V34 M18 20 H24 M40 20 H46" stroke="#f2ca78" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <div className="text-[11px] font-semibold tracking-wide text-[#ecc880] hud-text-shadow">
              4 متاهات عملاقة 420م · 10 أسلحة · كشف الخريطة 50×
            </div>
          </div>

          <h1
            className="font-display text-4xl font-extrabold leading-tight text-[#fbf3e4] sm:text-5xl hud-text-shadow"
            style={{ textWrap: 'balance' }}
          >
            كوماندو السماء
          </h1>

          {/* Player Name Input */}
          <div className="w-full">
            <label
              htmlFor="player-name-input"
              className="mb-1 block text-[11px] font-semibold text-[#e6d6b8] hud-text-shadow"
            >
              اسم المقاتل
            </label>
            <input
              id="player-name-input"
              type="text"
              maxLength={18}
              value={playerName}
              onChange={(e) => onPlayerNameChange(e.target.value)}
              placeholder="اكتب اسمك..."
              className="w-full rounded-lg border border-[#e8cd98]/35 bg-[#181510]/85 px-3.5 py-2 text-sm font-semibold text-[#fbf3e4] placeholder:text-[#9c8e74] outline-none transition-colors focus:border-[#e5b357]"
            />
          </div>

          {/* 12 Character Skins Picker */}
          <div className="w-full">
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#e6d6b8] hud-text-shadow">
              <span>اختر الشخصية</span>
              <span className="text-[#f7cc78]">
                {PLAYER_PALETTES[selectedPalette % PLAYER_PALETTES.length].name}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {PLAYER_PALETTES.map((pal, idx) => {
                const active = selectedPalette === idx;
                return (
                  <button
                    key={pal.name}
                    type="button"
                    aria-label={`شخصية ${pal.name}`}
                    title={pal.name}
                    onClick={() => onSelectPalette(idx)}
                    className={`h-8 rounded-md border-2 transition-transform cursor-pointer ${
                      active
                        ? 'border-[#f7cc78] scale-105'
                        : 'border-white/20 opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: pal.hex }}
                  />
                );
              })}
            </div>
          </div>

          {/* 4 Giant Worlds Selector (updates live 3D background!) */}
          <div className="w-full">
            <div className="mb-1 text-[11px] font-semibold text-[#e6d6b8] hud-text-shadow">
              اختر العالم
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MAP_LIST.map((m) => {
                const active = selectedMap === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMap(m.id)}
                    className={`rounded-lg border px-2.5 py-2 text-right transition-colors cursor-pointer ${
                      active
                        ? 'border-[#e5b357] bg-[#2e2415]/95 text-[#fbf3e4]'
                        : 'border-[#e8cd98]/20 bg-[#18140f]/80 text-[#d6c6a7] hover:bg-[#261f16]'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.nameAr}</div>
                    <div className="text-[10px] text-[#cab894]">{m.badgeAr}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 Primary Menu Actions */}
          <div className="flex w-full flex-col gap-2 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStartSolo}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#d98a2b] px-6 py-3 text-base font-bold text-[#17120b] shadow-lg transition-colors hover:bg-[#e89d3e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5cc7d] cursor-pointer whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>ابدأ اللعب</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onHostRoom}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#e8cd98]/35 bg-[#1d1812]/88 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#f7ebd4] transition-colors hover:bg-[#2c241b] hover:border-[#e8cd98]/60 cursor-pointer whitespace-nowrap"
              >
                <Radio className="h-4 w-4 text-[#e5b357] shrink-0" />
                <span>إنشاء غرفة</span>
              </button>
              <button
                type="button"
                onClick={onJoinRoom}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#e8cd98]/35 bg-[#1d1812]/88 px-3 py-2.5 text-xs sm:text-sm font-bold text-[#f7ebd4] transition-colors hover:bg-[#2c241b] hover:border-[#e8cd98]/60 cursor-pointer whitespace-nowrap"
              >
                <Users className="h-4 w-4 text-[#7ab8dc] shrink-0" />
                <span>انضمام لغرفة</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Single flat control hint line */}
      <div
        className="px-5 pb-4 pt-6 sm:px-12 lg:px-16"
        style={{
          background:
            'linear-gradient(0deg, rgba(18, 14, 9, 0.72) 0%, rgba(18, 14, 9, 0.22) 60%, rgba(18, 14, 9, 0) 100%)',
        }}
      >
        <p className="text-[11px] sm:text-xs font-semibold text-[#f5e7cb] hud-text-shadow">
          <span className="font-mono-num">A/D</span> حركة · <span className="font-mono-num">W/Space</span> نفاث · الماوس إطلاق بالجو · <span className="font-mono-num">Z</span> تكبير الخريطة 50× · <span className="font-mono-num">1-0</span> الأسلحة · <span className="font-mono-num">G</span> قنبلة ∞
        </p>
      </div>
    </div>
  );
};
