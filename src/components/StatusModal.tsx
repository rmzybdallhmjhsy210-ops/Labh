import React from 'react';
import { Home, Play, RotateCcw, SlidersHorizontal, Trophy } from 'lucide-react';
import type { HudSnapshot } from '../game/engine.ts';

interface StatusModalProps {
  kind: 'paused' | 'gameover';
  hud: HudSnapshot;
  canRematch: boolean;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onEditControls?: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  kind,
  hud,
  canRematch,
  onResume,
  onRestart,
  onReturnTitle,
  onEditControls,
}) => {
  const isVictory = kind === 'gameover' && hud.winnerId === hud.myId;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#120e09]/68">
      <div className="hud-surface-strong w-full max-w-md rounded-xl p-6 text-[#f7ebd4]">
        <div className="text-center">
          {kind === 'gameover' && (
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#e5b357]/45 bg-[#2d2314]">
              <Trophy
                className="h-6 w-6"
                style={{ color: isVictory ? '#f7cc78' : '#c8a586' }}
              />
            </div>
          )}
          <h2 className="font-display text-3xl font-extrabold text-[#fbf3e4]">
            {kind === 'paused'
              ? 'اللعبة متوقفة'
              : isVictory
                ? 'انتصار ساحق'
                : 'انتهت المعركة'}
          </h2>
          {kind === 'gameover' && hud.winnerName && (
            <p className="mt-1 text-sm font-semibold text-[#e6c989]">
              الفائز: {hud.winnerName}
            </p>
          )}
        </div>

        {/* Stat tiles */}
        <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-lg border border-[#e8cd98]/20 bg-[#1a1610] py-2.5">
            <div className="font-mono-num text-2xl font-extrabold text-[#f7cc78]">
              {hud.kills}
            </div>
            <div className="text-[11px] text-[#cab894]">القتلات</div>
          </div>
          <div className="rounded-lg border border-[#e8cd98]/20 bg-[#1a1610] py-2.5">
            <div className="font-mono-num text-2xl font-extrabold text-[#e28572]">
              {hud.deaths}
            </div>
            <div className="text-[11px] text-[#cab894]">الوفيات</div>
          </div>
          <div className="rounded-lg border border-[#e8cd98]/20 bg-[#1a1610] py-2.5">
            <div className="font-mono-num text-2xl font-extrabold text-[#fbf3e4]">
              {hud.targetKills}
            </div>
            <div className="text-[11px] text-[#cab894]">الهدف</div>
          </div>
        </div>

        {/* Leaderboard Table */}
        {kind === 'gameover' && hud.scoreboard.length > 0 && (
          <div className="mt-4 max-h-44 overflow-y-auto lobby-scroll rounded-lg border border-[#e8cd98]/15 bg-[#17130e]">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-[#e8cd98]/15 text-[#cab894]">
                <tr>
                  <th className="px-3 py-2 font-semibold">#</th>
                  <th className="px-3 py-2 font-semibold">المقاتل</th>
                  <th className="px-3 py-2 font-semibold">قتلات</th>
                  <th className="px-3 py-2 font-semibold">موت</th>
                </tr>
              </thead>
              <tbody>
                {hud.scoreboard.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={`border-b border-[#e8cd98]/10 last:border-none ${
                      row.isMe ? 'bg-[#2a2215] font-bold text-[#fbf3e4]' : 'text-[#e2d4b8]'
                    }`}
                  >
                    <td className="px-3 py-2 font-mono-num">{idx + 1}</td>
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: row.color }}
                        />
                        <span>{row.name}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono-num text-[#f7cc78]">{row.kills}</td>
                    <td className="px-3 py-2 font-mono-num text-[#d4a092]">{row.deaths}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Primary & Secondary Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          {kind === 'paused' ? (
            <button
              type="button"
              onClick={onResume}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#d98a2b] px-5 py-3 text-sm font-bold text-[#17120b] hover:bg-[#e89d3e] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>استئناف اللعب</span>
            </button>
          ) : canRematch ? (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#d98a2b] px-5 py-3 text-sm font-bold text-[#17120b] hover:bg-[#e89d3e] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>إعادة المعركة</span>
            </button>
          ) : (
            <div className="rounded-lg border border-[#e8cd98]/20 bg-[#1a1610] px-4 py-2.5 text-center text-xs font-semibold text-[#e6d6b8]">
              بانتظار المضيف لبدء جولة جديدة...
            </div>
          )}

          {kind === 'paused' && onEditControls && (
            <button
              type="button"
              onClick={onEditControls}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#e8cd98]/30 bg-[#231d16] px-5 py-2.5 text-sm font-bold text-[#f7cc78] hover:bg-[#31281d] cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>تعديل أماكن الأزرار</span>
            </button>
          )}

          {kind === 'paused' && hud.mode === 'solo' && (
            <button
              type="button"
              onClick={onRestart}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#e8cd98]/30 bg-[#231d16] px-5 py-2.5 text-sm font-bold text-[#fbf3e4] hover:bg-[#31281d] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>إعادة الجولة</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReturnTitle}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#e8cd98]/25 bg-[#1c1812] px-5 py-2.5 text-sm font-semibold text-[#e5d6b8] hover:bg-[#2a2319] cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>القائمة الرئيسية</span>
          </button>
        </div>
      </div>
    </div>
  );
};
