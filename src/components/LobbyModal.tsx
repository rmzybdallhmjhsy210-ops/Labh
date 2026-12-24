import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  HelpCircle,
  Play,
  RefreshCw,
  Users,
  Wifi,
} from 'lucide-react';
import { MAP_LIST } from '../game/maps.ts';
import {
  PLAYER_PALETTES,
  type MapId,
  type NetworkInfo,
  type RoomLobbySnapshot,
  type RoomSummary,
} from '../game/types.ts';

interface LobbyModalProps {
  mode: 'host' | 'join';
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  networkInfo: NetworkInfo | null;
  rooms: RoomSummary[];
  currentRoom: RoomLobbySnapshot | null;
  youId: string;
  wsConnected: boolean;
  errorMsg: string | null;
  onCreateRoom: (opts: { mapId: MapId; botCount: number; targetKills: number }) => void;
  onJoinByCode: (code: string) => void;
  onRefreshRooms: () => void;
  onUpdateSettings: (patch: { mapId?: MapId; botCount?: number; targetKills?: number }) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onBack: () => void;
}

export const LobbyModal: React.FC<LobbyModalProps> = ({
  mode,
  playerName,
  onPlayerNameChange,
  networkInfo,
  rooms,
  currentRoom,
  youId,
  wsConnected,
  errorMsg,
  onCreateRoom,
  onJoinByCode,
  onRefreshRooms,
  onUpdateSettings,
  onStartMatch,
  onLeaveRoom,
  onBack,
}) => {
  const [selectedMap, setSelectedMap] = useState<MapId>('canyon_outpost');
  const [botCount, setBotCount] = useState(2);
  const [targetKills, setTargetKills] = useState(10);
  const [joinCode, setJoinCode] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showHotspotGuide, setShowHotspotGuide] = useState(false);

  const primaryUrl =
    networkInfo?.urls?.[0] ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

  const isHost = currentRoom ? currentRoom.hostId === youId : false;

  const handleCopy = (text: string, which: 'url' | 'code') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    if (which === 'url') {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#120f0b]/60">
      <div className="hud-surface-strong flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl text-[#f7ebd4]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e8cd98]/20 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={currentRoom ? onLeaveRoom : onBack}
              aria-label="رجوع"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e8cd98]/25 bg-[#252019] text-[#f5e7cb] hover:bg-[#332c22] cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-display text-xl font-bold leading-none text-[#fbf3e4]">
                {currentRoom
                  ? `غرفة اللعب المحلي · ${currentRoom.code}`
                  : mode === 'host'
                    ? 'إنشاء غرفة واي فاي محلية'
                    : 'الانضمام لغرفة محلية'}
              </h2>
              <p className="mt-1 text-xs text-[#cab894]">
                {wsConnected ? 'متصل بالخادم المحلي' : 'جاري الاتصال بالخادم المحلي...'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowHotspotGuide((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-[#e8cd98]/25 bg-[#231e17] px-3 py-1.5 text-xs font-semibold text-[#ecc880] hover:bg-[#2f271d] cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>دليل نقطة الاتصال</span>
          </button>
        </div>

        {/* Content */}
        <div className="lobby-scroll flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Collapsible Hotspot Guide */}
          {showHotspotGuide && (
            <div className="rounded-lg border border-[#e5b357]/30 bg-[#262015] p-3.5 text-xs leading-relaxed text-[#ebdcb9]">
              <div className="mb-1.5 flex items-center gap-2 font-bold text-[#f4c76e]">
                <Wifi className="h-4 w-4" />
                <span>طريقة اللعب مع الأصدقاء عبر نقطة الاتصال (بدون إنترنت)</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-[#dfd0b1]">
                <li>افتح نقطة الاتصال (Hotspot) في هاتفك أو اتصل بنفس شبكة الواي فاي المحلية.</li>
                <li>اطلب من أصدقائك الاتصال بنفس نقطة الاتصال، ثم فتح العنوان المحلي الظاهر بالأسفل في متصفحهم.</li>
                <li>اضغط «انضمام لغرفة» واختر الغرفة أو أدخل رمزها المكوّن من 4 أرقام للبدء فوراً.</li>
              </ol>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[#d95d39]/60 bg-[#421f18] px-3.5 py-2.5 text-xs font-semibold text-[#ffd8cc]"
            >
              {errorMsg}
            </div>
          )}

          {/* Local Wi-Fi Address Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e8cd98]/20 bg-[#1a1610] px-4 py-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#cab894]">
                عنوان الانضمام عبر الواي فاي المحلي
              </div>
              <div
                dir="ltr"
                className="font-mono-num truncate text-sm font-bold text-[#f4c76e]"
              >
                {primaryUrl}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(primaryUrl, 'url')}
              className="flex items-center gap-1.5 rounded-lg border border-[#e8cd98]/30 bg-[#2a2319] px-3 py-1.5 text-xs font-bold text-[#fbf3e4] hover:bg-[#382f22] cursor-pointer whitespace-nowrap"
            >
              {copiedUrl ? <Check className="h-3.5 w-3.5 text-[#5ed18b]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedUrl ? 'تم النسخ' : 'نسخ العنوان'}</span>
            </button>
          </div>

          {/* VIEW A: Active Room Lobby */}
          {currentRoom ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-lg border border-[#e5b357]/35 bg-[#231d15] px-4 py-3">
                  <div>
                    <div className="text-[11px] text-[#cab894]">رمز الغرفة للأصدقاء</div>
                    <div className="font-mono-num text-2xl font-extrabold tracking-widest text-[#f7cc78]">
                      {currentRoom.code}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(currentRoom.code, 'code')}
                    aria-label="نسخ رمز الغرفة"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e8cd98]/30 bg-[#30281d] hover:bg-[#3e3425] cursor-pointer"
                  >
                    {copiedCode ? <Check className="h-4 w-4 text-[#5ed18b]" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>

                <div className="rounded-lg border border-[#e8cd98]/20 bg-[#1c1812] px-4 py-3">
                  <div className="text-[11px] text-[#cab894]">إعدادات الجولة</div>
                  <div className="mt-1 text-sm font-bold text-[#fbf3e4]">
                    {MAP_LIST.find((m) => m.id === currentRoom.mapId)?.nameAr}
                    <span className="mx-2 text-[#cab894]">·</span>
                    <span className="font-mono-num">{currentRoom.targetKills}</span> قتلات للفوز
                  </div>
                </div>
              </div>

              {/* Host Settings Controls */}
              {isHost && (
                <div className="grid gap-3 sm:grid-cols-3 border-t border-b border-[#e8cd98]/15 py-3">
                  <div>
                    <label htmlFor="lobby-map-select" className="mb-1 block text-[11px] font-semibold text-[#cab894]">
                      الخريطة
                    </label>
                    <select
                      id="lobby-map-select"
                      value={currentRoom.mapId}
                      onChange={(e) =>
                        onUpdateSettings({ mapId: e.target.value as MapId })
                      }
                      className="w-full rounded-lg border border-[#e8cd98]/25 bg-[#18140f] px-2.5 py-2 text-xs font-bold text-[#fbf3e4] outline-none"
                    >
                      {MAP_LIST.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lobby-bot-select" className="mb-1 block text-[11px] font-semibold text-[#cab894]">
                      مقاتلو الذكاء
                    </label>
                    <select
                      id="lobby-bot-select"
                      value={currentRoom.botCount}
                      onChange={(e) =>
                        onUpdateSettings({ botCount: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-[#e8cd98]/25 bg-[#18140f] px-2.5 py-2 text-xs font-bold text-[#fbf3e4] outline-none"
                    >
                      <option value={0}>بدون بوتات</option>
                      <option value={1}>بوت واحد</option>
                      <option value={2}>بوتان</option>
                      <option value={3}>3 بوتات</option>
                      <option value={4}>4 بوتات</option>
                      <option value={5}>5 بوتات</option>
                      <option value={6}>6 بوتات</option>
                      <option value={7}>7 بوتات</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lobby-target-select" className="mb-1 block text-[11px] font-semibold text-[#cab894]">
                      هدف الفوز
                    </label>
                    <select
                      id="lobby-target-select"
                      value={currentRoom.targetKills}
                      onChange={(e) =>
                        onUpdateSettings({ targetKills: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-[#e8cd98]/25 bg-[#18140f] px-2.5 py-2 text-xs font-bold text-[#fbf3e4] outline-none"
                    >
                      <option value={5}>5 قتلات</option>
                      <option value={10}>10 قتلات</option>
                      <option value={15}>15 قتلة</option>
                      <option value={20}>20 قتلة</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Roster */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#e6d6b8]">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-[#e5b357]" />
                    <span>اللاعبون في الغرفة ({currentRoom.members.length}/8)</span>
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {currentRoom.members.map((m) => {
                    const pal = PLAYER_PALETTES[m.paletteIndex % PLAYER_PALETTES.length];
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-lg border border-[#e8cd98]/15 bg-[#1b1711] px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 rounded-sm border border-black/40"
                            style={{ backgroundColor: pal.hex }}
                          />
                          <span className="text-sm font-bold text-[#fbf3e4]">
                            {m.name}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-[#cab894]">
                          {m.isHost ? 'المضيف' : m.isBot ? 'بوت' : 'لاعب'}
                          {m.id === youId ? ' · أنت' : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Start / Waiting Action */}
              {isHost ? (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#d98a2b] px-5 py-3 text-base font-bold text-[#17120b] hover:bg-[#e89d3e] cursor-pointer"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>بدء المعركة الآن</span>
                </button>
              ) : (
                <div className="rounded-lg border border-[#e8cd98]/20 bg-[#1a1611] px-4 py-3 text-center text-sm font-semibold text-[#e6d6b8]">
                  بانتظار المضيف لبدء المعركة...
                </div>
              )}
            </div>
          ) : mode === 'host' ? (
            /* VIEW B: Create Room Form */
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="host-name-input"
                  className="mb-1.5 block text-xs font-semibold text-[#cab894]"
                >
                  اسم المضيف
                </label>
                <input
                  id="host-name-input"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => onPlayerNameChange(e.target.value)}
                  className="w-full rounded-lg border border-[#e8cd98]/30 bg-[#18140f] px-3.5 py-2.5 text-sm font-bold text-[#fbf3e4] outline-none focus:border-[#e5b357]"
                />
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold text-[#cab894]">اختر ساحة القتال</div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {MAP_LIST.map((m) => {
                    const active = selectedMap === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMap(m.id)}
                        className={`rounded-lg border px-4 py-3 text-right transition-colors cursor-pointer ${
                          active
                            ? 'border-[#e5b357] bg-[#2e2415] text-[#fbf3e4]'
                            : 'border-[#e8cd98]/20 bg-[#1a1610] text-[#d6c6a7] hover:bg-[#241e16]'
                        }`}
                      >
                        <div className="text-sm font-bold">{m.nameAr}</div>
                        <div className="mt-1 text-[11px] leading-snug text-[#cab894]">
                          {m.descriptionAr}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="bot-count-select"
                    className="mb-1.5 block text-xs font-semibold text-[#cab894]"
                  >
                    عدد مقاتلي الذكاء الاصطناعي
                  </label>
                  <select
                    id="bot-count-select"
                    value={botCount}
                    onChange={(e) => setBotCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#e8cd98]/30 bg-[#18140f] px-3 py-2.5 text-sm font-bold text-[#fbf3e4] outline-none"
                  >
                    <option value={0}>بدون بوتات (أصدقاء فقط)</option>
                    <option value={1}>بوت واحد</option>
                    <option value={2}>بوتان</option>
                    <option value={3}>3 بوتات</option>
                    <option value={4}>4 بوتات</option>
                    <option value={5}>5 بوتات</option>
                    <option value={6}>6 بوتات</option>
                    <option value={7}>7 بوتات</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="target-kills-select"
                    className="mb-1.5 block text-xs font-semibold text-[#cab894]"
                  >
                    القتلات المطلوبة للفوز
                  </label>
                  <select
                    id="target-kills-select"
                    value={targetKills}
                    onChange={(e) => setTargetKills(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#e8cd98]/30 bg-[#18140f] px-3 py-2.5 text-sm font-bold text-[#fbf3e4] outline-none"
                  >
                    <option value={5}>5 قتلات</option>
                    <option value={10}>10 قتلات</option>
                    <option value={15}>15 قتلة</option>
                    <option value={20}>20 قتلة</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={!wsConnected}
                onClick={() =>
                  onCreateRoom({ mapId: selectedMap, botCount, targetKills })
                }
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#d98a2b] px-5 py-3 text-base font-bold text-[#17120b] hover:bg-[#e89d3e] disabled:opacity-50 cursor-pointer"
              >
                <Wifi className="h-5 w-5" />
                <span>إنشاء الغرفة المحلية</span>
              </button>
            </div>
          ) : (
            /* VIEW C: Join Room Browser & Code Input */
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="join-name-input"
                    className="mb-1.5 block text-xs font-semibold text-[#cab894]"
                  >
                    اسمك
                  </label>
                  <input
                    id="join-name-input"
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => onPlayerNameChange(e.target.value)}
                    className="w-full rounded-lg border border-[#e8cd98]/30 bg-[#18140f] px-3.5 py-2.5 text-sm font-bold text-[#fbf3e4] outline-none focus:border-[#e5b357]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="join-code-input"
                    className="mb-1.5 block text-xs font-semibold text-[#cab894]"
                  >
                    أدخل رمز الغرفة (4 أرقام)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="join-code-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="1234"
                      dir="ltr"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="font-mono-num w-full rounded-lg border border-[#e8cd98]/30 bg-[#18140f] px-3.5 py-2.5 text-center text-sm font-bold tracking-widest text-[#fbf3e4] outline-none focus:border-[#e5b357]"
                    />
                    <button
                      type="button"
                      disabled={joinCode.length < 4 || !wsConnected}
                      onClick={() => onJoinByCode(joinCode)}
                      className="rounded-lg bg-[#d98a2b] px-4 py-2.5 text-sm font-bold text-[#17120b] hover:bg-[#e89d3e] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                    >
                      دخول
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#e6d6b8]">
                    الغرف المتاحة على الشبكة المحلية ({rooms.length})
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    className="flex items-center gap-1 rounded-md border border-[#e8cd98]/20 bg-[#231d16] px-2.5 py-1 text-[11px] font-semibold text-[#e6d6b8] hover:bg-[#31281d] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>تحديث</span>
                  </button>
                </div>

                {rooms.length === 0 ? (
                  <div className="rounded-lg border border-[#e8cd98]/15 bg-[#191510] px-4 py-6 text-center text-xs text-[#b8a786]">
                    لا توجد غرف مفتوحة حالياً على الشبكة. اطلب من صديقك الضغط على «إنشاء غرفة».
                  </div>
                ) : (
                  <div className="space-y-2">
                    {rooms.map((r) => (
                      <div
                        key={r.code}
                        className="flex items-center justify-between rounded-lg border border-[#e8cd98]/20 bg-[#1a1610] px-4 py-2.5"
                      >
                        <div>
                          <div className="text-sm font-bold text-[#fbf3e4]">
                            {r.name}
                            <span className="mx-2 text-xs font-mono-num text-[#e5b357]">
                              #{r.code}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#cab894]">
                            {MAP_LIST.find((m) => m.id === r.mapId)?.nameAr}
                            <span className="mx-1.5">·</span>
                            {r.humanCount}/{r.maxPlayers} لاعبين
                            <span className="mx-1.5">·</span>
                            {r.status === 'playing' ? 'جارية الآن' : 'في الانتظار'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJoinByCode(r.code)}
                          className="rounded-lg bg-[#d98a2b] px-4 py-1.5 text-xs font-bold text-[#17120b] hover:bg-[#e89d3e] cursor-pointer whitespace-nowrap"
                        >
                          انضمام
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
