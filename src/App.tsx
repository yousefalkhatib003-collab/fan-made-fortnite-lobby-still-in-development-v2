import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutGrid,
  Loader2,
  Search,
  Shield,
  Settings as SettingsIcon,
} from 'lucide-react';
import { LobbyScene3D } from './components/LobbyScene3D';
import {
  DEFAULT_PAD_STAGE_CONFIG,
  PAD_STAGE_CONFIGS,
  type PadSlotStatus,
} from './components/LobbyPadsStage';
import { LobbyOverlay, type OverlayTab } from './components/LobbyOverlays';
import { LockerView } from './components/LockerView';
import {
  BottomDiscoverDrawer,
  ChatPanel,
  FriendsDrawer,
  MODE_OPTIONS,
  ModePickerModal,
  SettingsModal,
  type ModeOption,
} from './components/LobbyModals';
import {
  getLockerSkin,
  OUTFIT_STORAGE_KEY,
  type OutfitId,
} from './data/lockerskins';
import { publicAssetUrl } from './utils/publicAssetUrl';

interface NavTabDef {
  id: 'PLAY' | 'V-BUCKS' | OverlayTab;
  label: string;
  dot?: boolean;
  cornerDot?: boolean;
}

const NAV_TABS: NavTabDef[] = [
  { id: 'PLAY', label: 'PLAY' },
  { id: 'LOCKER', label: 'LOCKER', cornerDot: true },
  { id: 'SHOP', label: 'ITEM SHOP', dot: true },
  { id: 'PASSES', label: 'BATTLE PASS' },
  { id: 'QUESTS', label: 'QUESTS', dot: true },
  { id: 'COMPETE', label: 'COMPETE' },
  { id: 'CAREER', label: 'CAREER' },
  { id: 'V-BUCKS', label: 'V-BUCKS' },
];

type NavTab = NavTabDef['id'];

const PARTY_SIZES = ['SOLO', 'DUO', 'TRIO', 'SQUAD'] as const;
type PartySize = (typeof PARTY_SIZES)[number];

interface PartySlotState {
  id: number;
  label: string;
  mode: PadSlotStatus;
  inviteName?: string;
}

const INITIAL_PARTY_SLOTS: PartySlotState[] = [
  { id: 0, label: 'Left Slot', mode: 'empty' },
  { id: 1, label: 'Inner Right Slot', mode: 'empty' },
  { id: 2, label: 'Far Right Slot', mode: 'empty' },
];

const DISCOVER_TILES = [
  {
    id: 'br',
    modeId: 'br',
    title: 'Battle Royale',
    image: publicAssetUrl('images/battle royale.webp'),
    gradient: 'from-sky-900/90 to-slate-950/90',
  },
  {
    id: 'zb-br',
    modeId: 'zb-br',
    title: 'Zero Build',
    image: publicAssetUrl('images/zero build battle royale.webp'),
    gradient: 'from-cyan-900/90 to-slate-950/90',
  },
  {
    id: 'reload',
    modeId: 'reload',
    title: 'Reload',
    image: publicAssetUrl('images/reload.webp'),
    gradient: 'from-indigo-900/90 to-slate-950/90',
  },
];

const HUD_SETTINGS_STORAGE_KEY = 'fortnite-lobby-hud-settings';
const AUTO_HUD_SCALE_BOOST = 1.12;
const MAX_EFFECTIVE_HUD_SCALE = 1.8;

interface HudSettings {
  hudScale: number;
  manualOverride: boolean;
  showNameplate: boolean;
  showModeStrip: boolean;
}

const DEFAULT_HUD_SETTINGS: HudSettings = {
  hudScale: 1,
  manualOverride: false,
  showNameplate: true,
  showModeStrip: true,
};

function getInitialHudSettings(): HudSettings {
  try {
    const stored = window.localStorage.getItem(HUD_SETTINGS_STORAGE_KEY);
    if (!stored) return DEFAULT_HUD_SETTINGS;
    const parsed = JSON.parse(stored) as Partial<HudSettings>;
    const manualOverride = parsed.manualOverride === true;
    return {
      hudScale:
        manualOverride && typeof parsed.hudScale === 'number'
          ? Math.min(1.35, Math.max(0.75, parsed.hudScale))
          : DEFAULT_HUD_SETTINGS.hudScale,
      manualOverride,
      showNameplate:
        typeof parsed.showNameplate === 'boolean'
          ? parsed.showNameplate
          : DEFAULT_HUD_SETTINGS.showNameplate,
      showModeStrip:
        typeof parsed.showModeStrip === 'boolean'
          ? parsed.showModeStrip
          : DEFAULT_HUD_SETTINGS.showModeStrip,
    };
  } catch {
    return DEFAULT_HUD_SETTINGS;
  }
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('PLAY');
  const [selectedOutfitId, setSelectedOutfitId] = useState<OutfitId | null>(() => {
    const storedOutfitId = window.localStorage.getItem(OUTFIT_STORAGE_KEY);
    if (storedOutfitId === 'none') return null;
    const resolvedOutfitId = getLockerSkin(storedOutfitId).id;
    if (storedOutfitId !== resolvedOutfitId) {
      window.localStorage.setItem(OUTFIT_STORAGE_KEY, resolvedOutfitId);
    }
    return resolvedOutfitId;
  });
  const [lockerPickerOpen, setLockerPickerOpen] = useState(false);
  const [selectedMode, setSelectedMode] = useState<ModeOption>(MODE_OPTIONS[1]); // Battle Royale
  const [partyIndex, setPartyIndex] = useState(0); // SOLO
  const [isRanked, setIsRanked] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [vbucks] = useState(400);

  // Interactive panels & drawers
  const [modePickerOpen, setModePickerOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [hudSettings, setHudSettings] = useState<HudSettings>(getInitialHudSettings);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const wheelGestureLock = useRef(false);
  const wheelGestureTimer = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  // Interactive party pads beside character
  const [slots, setSlots] = useState<PartySlotState[]>(INITIAL_PARTY_SLOTS);
  const [openSlotId, setOpenSlotId] = useState<number | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<number | null>(null);
  const activePadConfig =
    PAD_STAGE_CONFIGS[selectedMode.id] ?? DEFAULT_PAD_STAGE_CONFIG;
  const backgroundUrl =
    selectedMode.bgImage ?? publicAssetUrl('images/lobby_bg.webp');
  const backgroundFallbackUrl =
    selectedMode.id === 'reload'
      ? selectedMode.image ?? publicAssetUrl('images/reload.webp')
      : publicAssetUrl('images/lobby_bg.webp');

  const slotStatuses = useMemo<[PadSlotStatus, PadSlotStatus, PadSlotStatus]>(
    () => [slots[0].mode, slots[1].mode, slots[2].mode],
    [slots]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const handleOutfitChange = useCallback((outfitId: OutfitId | null) => {
    setSelectedOutfitId(outfitId);
    window.localStorage.setItem(OUTFIT_STORAGE_KEY, outfitId ?? 'none');
  }, []);

  const partySize: PartySize = PARTY_SIZES[partyIndex];
  const selectedOutfit = selectedOutfitId ? getLockerSkin(selectedOutfitId) : null;
  const avatarOutfit = selectedOutfit ?? getLockerSkin(null);
  const isLockerOpen = activeTab === 'LOCKER';
  const isOverlayOpen = activeTab !== 'PLAY';
  const isModalOverlayOpen = isOverlayOpen && !isLockerOpen;
  const fitScale = Math.min(
    viewportSize.width / 1920,
    viewportSize.height / 1080
  );
  const autoHudScale = Math.min(
    MAX_EFFECTIVE_HUD_SCALE,
    Math.max(0.55, fitScale * AUTO_HUD_SCALE_BOOST)
  );
  const effectiveHudScale = Math.min(
    MAX_EFFECTIVE_HUD_SCALE,
    Math.max(
      0.55,
      autoHudScale * (hudSettings.manualOverride ? hudSettings.hudScale : 1)
    )
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    window.localStorage.setItem(HUD_SETTINGS_STORAGE_KEY, JSON.stringify(hudSettings));
  }, [hudSettings]);

  useEffect(() => {
    let frame = 0;
    const handleResize = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        setViewportSize({
          width: window.innerWidth,
          height: window.innerHeight,
        });
      });
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const hasOpenLobbyPanel =
    isOverlayOpen ||
    modePickerOpen ||
    discoverOpen ||
    friendsOpen ||
    chatOpen ||
    settingsOpen ||
    openSlotId !== null;

  const handleLobbyWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      if (hasOpenLobbyPanel) return;
      if (Math.abs(event.deltaY) < 40) return;
      if (wheelGestureLock.current) return;

      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[data-scrollable="true"]')
      ) {
        return;
      }

      if (event.deltaY > 0) {
        wheelGestureLock.current = true;
        setDiscoverOpen(true);
        if (wheelGestureTimer.current !== null) {
          window.clearTimeout(wheelGestureTimer.current);
        }
        wheelGestureTimer.current = window.setTimeout(() => {
          wheelGestureLock.current = false;
        }, 700);
      }
    },
    [hasOpenLobbyPanel]
  );

  const handleLobbyTouchStart = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      touchStartY.current = event.touches[0]?.clientY ?? null;
    },
    []
  );

  const handleLobbyTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (hasOpenLobbyPanel || touchStartY.current === null) return;
      const endY = event.changedTouches[0]?.clientY;
      if (typeof endY !== 'number') return;
      const swipeDistance = touchStartY.current - endY;
      touchStartY.current = null;
      if (swipeDistance < 40 || wheelGestureLock.current) return;

      wheelGestureLock.current = true;
      setDiscoverOpen(true);
      if (wheelGestureTimer.current !== null) {
        window.clearTimeout(wheelGestureTimer.current);
      }
      wheelGestureTimer.current = window.setTimeout(() => {
        wheelGestureLock.current = false;
      }, 700);
    },
    [hasOpenLobbyPanel]
  );

  useEffect(() => {
    if (!isSearching) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSearching]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (discoverOpen) setDiscoverOpen(false);
      else if (modePickerOpen) setModePickerOpen(false);
      else if (settingsOpen) setSettingsOpen(false);
      else if (friendsOpen) setFriendsOpen(false);
      else if (chatOpen) setChatOpen(false);
      else if (openSlotId !== null) setOpenSlotId(null);
      else if (isOverlayOpen) setActiveTab('PLAY');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chatOpen, discoverOpen, friendsOpen, isOverlayOpen, modePickerOpen, openSlotId, settingsOpen]);

  const handleToggleRanked = () => {
    if (isSearching || !selectedMode.rankedSupported) return;
    setIsRanked((prev) => !prev);
  };

  const handleCycleParty = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (isSearching) return;
    setPartyIndex((prev) => (prev + 1) % PARTY_SIZES.length);
  };

  const handleSlotAction = (
    slotId: number,
    action: 'invite' | 'fill' | 'ready' | 'clear'
  ) => {
    setSlots((prev) =>
      prev.map((s) => {
        if (s.id !== slotId) return s;
        if (action === 'invite') {
          showToast('Party invite link ready');
          return { ...s, mode: 'invited', inviteName: 'Invited' };
        }
        if (action === 'fill') {
          const nextFill = s.mode !== 'fill';
          return { ...s, mode: nextFill ? 'fill' : 'empty', inviteName: undefined };
        }
        if (action === 'ready') {
          return { ...s, mode: 'ready', inviteName: 'Ready' };
        }
        return { ...s, mode: 'empty', inviteName: undefined };
      })
    );
    setOpenSlotId(null);
  };

  const handleInviteFriend = (name: string) => {
    setSlots((prev) => {
      const idx = prev.findIndex((s) => s.mode === 'empty');
      if (idx === -1) return prev;
      return prev.map((s, i) =>
        i === idx ? { ...s, mode: 'invited', inviteName: name } : s
      );
    });
    showToast(`Invited ${name} to party`);
    setFriendsOpen(false);
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0b57d0] text-white"
      onWheel={handleLobbyWheel}
      onTouchStart={handleLobbyTouchStart}
      onTouchEnd={handleLobbyTouchEnd}
    >
      {/* Full-bleed non-Winterfest 3D Lobby Scene with perspective-matched 4-pad stage */}
      <LobbyScene3D
        outfit={selectedOutfit}
        overlayOpen={isModalOverlayOpen || modePickerOpen}
        lockerOpen={isLockerOpen}
        lockerPickerOpen={lockerPickerOpen}
        bgUrl={backgroundUrl}
        bgFallbackUrl={backgroundFallbackUrl}
        padConfig={activePadConfig}
        slotStatuses={slotStatuses}
        partySlots={slots}
        openSlotId={openSlotId}
        showNameplate={!isOverlayOpen && hudSettings.showNameplate}
        hudScale={effectiveHudScale}
        onSlotToggle={(slotId) =>
          setOpenSlotId((current) => (current === slotId ? null : slotId))
        }
        onSlotAction={handleSlotAction}
        onSlotHover={setHoveredSlotId}
        hoveredSlotId={hoveredSlotId}
        leaderReady={isSearching}
      />

      <div className="pointer-events-none fixed inset-0 z-20 flex h-screen w-screen flex-col">
      <header
        className={`pointer-events-none relative z-40 w-full shrink-0 bg-gradient-to-b from-black/55 via-black/20 to-transparent ${
          lockerPickerOpen ? 'hidden' : ''
        }`}
        style={{ height: `${72 * effectiveHudScale}px` }}
      >
        <div
          className="pointer-events-auto absolute left-1/2 top-0 grid h-[72px] grid-cols-[auto_1fr_auto] items-center gap-2 px-3 sm:px-6 lg:px-8"
          style={{
            width: `${100 / effectiveHudScale}%`,
            transform: `translateX(-50%) scale(${effectiveHudScale})`,
            transformOrigin: 'top center',
          }}
        >
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setModePickerOpen(true)}
              title="Discover"
              aria-label="Open mode picker"
              className="flex h-7 w-7 items-center justify-center text-white/90 transition-colors hover:text-white"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setModePickerOpen(true)}
              title="Search"
              aria-label="Search modes"
              className="flex h-7 w-7 items-center justify-center text-white/85 transition-colors hover:text-white"
            >
              <Search className="h-4 w-4" />
            </button>
            <span className="hidden h-5 w-px bg-white/25 sm:block" aria-hidden="true" />
          </div>

          <nav
            className="flex min-w-0 items-center justify-start gap-2 overflow-x-auto whitespace-nowrap no-scrollbar pl-2 md:gap-4 md:pl-4 lg:gap-6"
            aria-label="Lobby navigation"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setActiveTab(tab.id === 'V-BUCKS' ? 'SHOP' : tab.id)
                  }
                  className={`relative shrink-0 py-2 text-[20px] font-black uppercase tracking-wide transition-colors ${
                    isActive
                      ? 'rounded-[4px] bg-white px-6 text-[#111827] shadow-none ring-0'
                      : 'rounded-md px-2.5 text-white/85 hover:text-white'
                  }`}
                >
                  {tab.dot && (
                    <span
                      className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-yellow-400 align-middle"
                      aria-hidden="true"
                    />
                  )}
                  {tab.label}
                  {tab.cornerDot && (
                    <span
                      className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-yellow-400 ring-2 ring-[#071936]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-3 pr-4 sm:pr-6">
            <div
              className="flex shrink-0 items-center gap-1.5 select-none"
              aria-label={`${vbucks.toLocaleString()} V-Bucks`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 fill-none stroke-white sm:h-6 sm:w-6"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" strokeWidth="1.8" />
                <path d="M7.5 6.5h3l3.7 10.8 2.3-7.1h-3l1-3.7h4.8l-4.1 12.2h-4L7.5 6.5Z" fill="white" stroke="none" />
              </svg>
              <span className="font-display text-base font-extrabold leading-none tabular-nums text-white sm:text-lg">
                {vbucks.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFriendsOpen((value) => !value)}
              title={`${avatarOutfit.name} — Party & Social`}
              aria-label="Open friends drawer"
              className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-white/90 bg-slate-900/70 transition-colors hover:border-cyan-200 sm:h-11 sm:w-11"
            >
              {avatarOutfit.iconUrl && (
                <img
                  src={avatarOutfit.iconUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  draggable={false}
                />
              )}
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-950 bg-emerald-400" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen((value) => !value)}
              title="Settings"
              aria-label="Open settings"
              aria-expanded={settingsOpen}
              className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/30 bg-black/25 text-white/80 transition-colors hover:bg-white/20 hover:text-white sm:h-9 sm:w-9"
            >
              <SettingsIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <main className="pointer-events-none relative min-h-0 flex-1">

      {!isLockerOpen && (
        <button
          type="button"
          onClick={() => setModePickerOpen(true)}
          aria-label="Featured news: Gear Up - 4"
          className="pointer-events-auto absolute left-5 top-3 z-10 h-[140px] w-[250px] overflow-hidden rounded-xl border border-white/20 text-left shadow-lg"
          style={{
            transform: `scale(${effectiveHudScale})`,
            transformOrigin: 'top left',
          }}
        >
          <img
            src={publicAssetUrl('images/lobby_bg.webp')}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            draggable={false}
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
          <span className="absolute bottom-5 left-3 font-display text-sm font-black uppercase tracking-wide text-white drop-shadow">
            Gear Up - 4
          </span>
          <span className="absolute bottom-2.5 left-3 flex items-center gap-1">
            <span className="h-1.5 w-3 rounded-full bg-white" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/55" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/55" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/55" />
          </span>
        </button>
      )}

      {/* Compact Translucent Left Slate Card (exact reference proportions) */}
      <AnimatePresence>
        {!isOverlayOpen && !discoverOpen && (
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto absolute bottom-4 left-5 z-20 w-[250px] max-w-[calc(100vw-2.5rem)] shrink-0 sm:w-[270px]"
          >
            <div className="flex flex-col items-center gap-3 rounded-xl border border-white/10 bg-[#1f2329]/80 px-4 py-4 shadow-[0_14px_34px_rgba(0,6,18,0.48)] backdrop-blur-md">
              {/* Compact Title */}
              <h2 className="shrink-0 text-center font-display text-[26px] font-black not-italic uppercase leading-[1.02] tracking-tight text-white select-none">
                {selectedMode.label}
              </h2>

              {/* Ranked / Party Size Pill (click: Ranked, right-click: Party Size) */}
              <button
                type="button"
                onClick={handleToggleRanked}
                onContextMenu={handleCycleParty}
                disabled={isSearching || !selectedMode.rankedSupported}
                aria-pressed={isRanked}
                title="Click to toggle Ranked • Right-click to cycle party size"
                className={`h-[50px] min-h-[50px] w-full shrink-0 rounded-lg bg-[#e5e7eb]/90 px-3 text-[#111827] hover:bg-white active:scale-[0.985] flex flex-col items-center justify-center transition-all disabled:opacity-65 disabled:cursor-not-allowed ${
                  isRanked ? 'ring-2 ring-amber-300/80' : ''
                }`}
              >
                <span className="font-display font-black text-[13px] leading-none tracking-[0.04em] uppercase text-[#111827]">
                  RANKED: {selectedMode.rankedSupported ? (isRanked ? 'ON' : 'OFF') : 'N/A'}
                </span>
                <span className="font-display font-bold text-[10px] leading-none tracking-[0.06em] uppercase text-[#374151] mt-1">
                  {partySize}
                </span>
              </button>

              {/* Inline Matchmaking Status when searching */}
              <AnimatePresence>
                {isSearching && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                    className="w-full overflow-hidden"
                  >
                    <div className="rounded-lg bg-black/40 px-3 py-1 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 ui-label text-[9px] text-cyan-200 tracking-wider">
                        <Loader2 className="w-2.5 h-2.5 animate-spin text-[#fff200]" />
                        Finding Match
                      </span>
                      <span className="ui-label text-[9px] text-white tabular-nums">
                        {formatElapsed(elapsedSec)}
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Yellow PLAY / CANCEL Pill */}
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => setIsSearching((v) => !v)}
                className={`h-[54px] min-h-[54px] w-full shrink-0 rounded-lg px-4 font-display text-[24px] font-black uppercase leading-none tracking-wide transition-colors active:scale-[0.99] ${
                  isSearching
                    ? 'bg-[#e11d48] hover:brightness-105 text-white'
                    : 'bg-[#f4ff00] hover:brightness-105 text-[#111827]'
                }`}
              >
                {isSearching ? 'CANCEL' : 'PLAY'}
              </motion.button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Bottom-Right Toned-Down LVL & SPRITE Dark-Glass Tiles */}
      {!isOverlayOpen && !discoverOpen && (
        <div
          className="pointer-events-auto absolute bottom-4 right-5 z-20 flex flex-col items-end gap-2"
          style={{
            transform: `scale(${effectiveHudScale})`,
            transformOrigin: 'bottom right',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('PASSES')}
            title="View Battle Pass progress"
            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
          >
            <span className="ui-label text-[10px] font-bold tracking-wider text-white/75">LVL</span>
            <span className="font-display text-[24px] font-black leading-none tabular-nums">34</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('COMPETE')}
            title="View rank"
            aria-label="View competitive rank"
            className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
          >
            <Shield className="h-8 w-8" strokeWidth={2.2} />
            <span className="absolute text-[10px] font-black leading-none">I</span>
          </button>
        </div>
      )}

      </main>

      {/* Slim Bottom Discover Tile Strip + EMOTE / BACK / CHAT Triggers */}
      {!isOverlayOpen && !discoverOpen && (
        <>
        <div
          aria-hidden="true"
          className="pointer-events-none w-full shrink-0"
          style={{ height: `${92 * effectiveHudScale}px` }}
        />
        <footer
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 overflow-hidden"
          style={{ height: `${92 * effectiveHudScale}px` }}
        >
          <div
            className="pointer-events-none absolute bottom-0 left-1/2 flex h-[92px] items-center gap-3 px-4"
            style={{
              width: `${100 / effectiveHudScale}%`,
              transform: `translateX(-50%) scale(${effectiveHudScale})`,
              transformOrigin: 'bottom center',
            }}
          >
          {/* Clicking any bottom tile pulls up the Discover gamemode drawer */}
          {hudSettings.showModeStrip && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => setDiscoverOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') setDiscoverOpen(true);
              }}
              className="pointer-events-auto relative z-0 h-[92px] min-w-0 flex-1 flex items-center gap-2 px-1 overflow-x-auto no-scrollbar cursor-pointer"
              aria-label="Open Discover game modes"
            >
            {DISCOVER_TILES.map((tile) => {
              const isSelected = selectedMode.id === tile.modeId;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => setDiscoverOpen(true)}
                  title={`Browse gamemodes (${tile.title})`}
                  className={`no-hover-ring group relative min-w-[190px] sm:min-w-[220px] aspect-video shrink-0 rounded-t-md overflow-hidden border bg-gradient-to-br ${tile.gradient} ${
                    isSelected
                      ? 'border-white/70'
                      : 'border-white/20'
                  }`}
                  style={{ transform: 'translateY(55%)' }}
                >
                  <img
                    src={tile.image}
                    alt={tile.title}
                    className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                    draggable={false}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
                  <span className="absolute top-1 left-1.5 rounded bg-black/60 px-1.5 py-0.5 ui-label text-[7px] text-white/90 tracking-wider">
                    EPIC
                  </span>
                  <span className="absolute top-1 right-1.5 rounded bg-black/55 px-1.5 py-0.5 ui-label text-[7px] text-emerald-200 tabular-nums">
                    {tile.id === 'br' ? '184.2K' : tile.id === 'zb-br' ? '142.8K' : '96.4K'}
                  </span>
                  <span className="absolute bottom-1 left-1.5 right-1.5 text-left font-display font-bold text-[11px] leading-none text-white uppercase truncate drop-shadow">
                    {tile.title}
                  </span>
                </button>
              );
            })}
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent"
          />

          {/* Bottom-Right BACK / CHAT / EMOTE triggers */}
          <div className="pointer-events-auto relative z-20 flex items-center gap-1.5 shrink-0 self-center">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="h-[44px] min-h-[44px] shrink-0 rounded-full border border-white/15 bg-black/45 px-4 py-1.5 font-sans text-xs font-extrabold uppercase tracking-wide text-white backdrop-blur-md transition-colors hover:bg-black/60"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className={`h-[44px] min-h-[44px] shrink-0 rounded-full border px-4 py-1.5 font-sans text-xs font-extrabold uppercase tracking-wide backdrop-blur-md transition-colors ${
                chatOpen
                  ? 'bg-black/60 border-white/25 text-white'
                  : 'bg-black/45 hover:bg-black/60 border-white/15 text-white'
              }`}
            >
              Chat
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('LOCKER')}
              className="inline-flex h-[44px] min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 font-sans text-xs font-extrabold uppercase tracking-wide text-white backdrop-blur-md transition-colors hover:bg-black/60"
            >
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-white text-[10px] font-black leading-none text-slate-900">
                B
              </span>
              Emote
            </button>
          </div>
          </div>
        </footer>
        </>
      )}
      </div>

      {/* Ephemeral Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-slate-950/90 border border-white/15 backdrop-blur-md px-4 py-1.5 ui-label text-[10px] text-white/90 shadow-xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Split-Layout Live 3D Locker */}
      <AnimatePresence>
        {isLockerOpen && (
          <LockerView
            onNotify={showToast}
            outfitId={selectedOutfitId}
            onOutfitChange={handleOutfitChange}
            onPickerStateChange={setLockerPickerOpen}
          />
        )}
      </AnimatePresence>

      {/* Other Overlay Tabs */}
      <AnimatePresence>
        {isModalOverlayOpen && (
          <LobbyOverlay
            key={activeTab}
            tab={activeTab as OverlayTab}
            onClose={() => setActiveTab('PLAY')}
          />
        )}
      </AnimatePresence>

      {/* Pull-up Bottom Discover Gamemode Drawer (slides up when pressing a bottom tile) */}
      <AnimatePresence>
        {discoverOpen && !isOverlayOpen && (
          <BottomDiscoverDrawer
            selectedModeId={selectedMode.id}
            onSelect={(mode) => {
              setSelectedMode(mode);
              if (!mode.rankedSupported) setIsRanked(false);
              showToast(`Switched to ${mode.label}`);
            }}
            onClose={() => setDiscoverOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Mode Picker Modal */}
      <AnimatePresence>
        {modePickerOpen && (
          <ModePickerModal
            selectedModeId={selectedMode.id}
            onSelect={(mode) => {
              setSelectedMode(mode);
              if (!mode.rankedSupported) setIsRanked(false);
            }}
            onClose={() => setModePickerOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Friends Drawer */}
      <AnimatePresence>
        {friendsOpen && (
          <FriendsDrawer
            onClose={() => setFriendsOpen(false)}
            onInviteFriend={handleInviteFriend}
          />
        )}
      </AnimatePresence>

      {/* Party Chat Panel */}
      <AnimatePresence>
        {chatOpen && (
          <ChatPanel
            micMuted={micMuted}
            onToggleMic={() => setMicMuted((v) => !v)}
            onClose={() => setChatOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {settingsOpen && (
          <SettingsModal
            sfxEnabled={sfxEnabled}
            onToggleSfx={() => setSfxEnabled((v) => !v)}
            hudScale={hudSettings.hudScale}
            manualOverride={hudSettings.manualOverride}
            showNameplate={hudSettings.showNameplate}
            showModeStrip={hudSettings.showModeStrip}
            onHudScaleChange={(hudScale) =>
              setHudSettings((current) => ({ ...current, hudScale }))
            }
            onToggleManualOverride={() =>
              setHudSettings((current) => ({
                ...current,
                manualOverride: !current.manualOverride,
              }))
            }
            onToggleNameplate={() =>
              setHudSettings((current) => ({
                ...current,
                showNameplate: !current.showNameplate,
              }))
            }
            onToggleModeStrip={() =>
              setHudSettings((current) => ({
                ...current,
                showModeStrip: !current.showModeStrip,
              }))
            }
            onReset={() => setHudSettings(DEFAULT_HUD_SETTINGS)}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </AnimatePresence>

    </div>
  );
}

export default App;
