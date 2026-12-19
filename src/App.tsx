import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Crown,
  LayoutGrid,
  Loader2,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { LobbyScene3D } from './components/LobbyScene3D';
import {
  DEFAULT_PAD_STAGE_CONFIG,
  PAD_STAGE_CONFIGS,
  type PadSlotStatus,
  type ProjectedPadAnchor,
} from './components/LobbyPadsStage';
import { VBucksBadge } from './components/AssetFallbacks';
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

interface NavTabDef {
  id: 'PLAY' | OverlayTab;
  label: string;
  dot?: boolean;
}

const NAV_TABS: NavTabDef[] = [
  { id: 'PLAY', label: 'PLAY' },
  { id: 'LOCKER', label: 'LOCKER', dot: true },
  { id: 'SHOP', label: 'ITEM SHOP' },
  { id: 'PASSES', label: 'BATTLE PASS' },
  { id: 'QUESTS', label: 'QUESTS', dot: true },
  { id: 'COMPETE', label: 'COMPETE' },
  { id: 'CAREER', label: 'CAREER' },
];

type NavTab = NavTabDef['id'];

const PARTY_SIZES = ['SOLO', 'DUO', 'TRIO', 'SQUAD'] as const;
type PartySize = (typeof PARTY_SIZES)[number];

interface PartySlotState {
  id: number;
  label: string;
  posClass: string;
  mode: PadSlotStatus;
  inviteName?: string;
}

const INITIAL_PARTY_SLOTS: PartySlotState[] = [
  { id: 0, label: 'Left Slot', posClass: 'left-[35%] top-[44%]', mode: 'empty' },
  { id: 1, label: 'Inner Right Slot', posClass: 'left-[62.5%] top-[44%]', mode: 'empty' },
  { id: 2, label: 'Far Right Slot', posClass: 'left-[74%] top-[44%]', mode: 'empty' },
];

const DISCOVER_TILES = [
  {
    id: 'br',
    modeId: 'br',
    title: 'Battle Royale',
    image: '/images/battle royale.webp',
    gradient: 'from-sky-900/90 to-slate-950/90',
  },
  {
    id: 'zb-br',
    modeId: 'zb-br',
    title: 'Zero Build',
    image: '/images/zero build battle royale.webp',
    gradient: 'from-cyan-900/90 to-slate-950/90',
  },
  {
    id: 'reload',
    modeId: 'reload',
    title: 'Reload',
    image: '/images/reload.webp',
    gradient: 'from-indigo-900/90 to-slate-950/90',
  },
];

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('PLAY');
  const [selectedOutfitId, setSelectedOutfitId] = useState<OutfitId>(() => {
    const storedOutfitId = window.localStorage.getItem(OUTFIT_STORAGE_KEY);
    const resolvedOutfitId = getLockerSkin(storedOutfitId).id;
    if (storedOutfitId !== resolvedOutfitId) {
      window.localStorage.setItem(OUTFIT_STORAGE_KEY, resolvedOutfitId);
    }
    return resolvedOutfitId;
  });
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
  const [spriteActive, setSpriteActive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Interactive party pads beside character
  const [slots, setSlots] = useState<PartySlotState[]>(INITIAL_PARTY_SLOTS);
  const [openSlotId, setOpenSlotId] = useState<number | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<number | null>(null);
  const [projectedAnchors, setProjectedAnchors] = useState<ProjectedPadAnchor[]>([]);

  const activePadConfig =
    PAD_STAGE_CONFIGS[selectedMode.id] ?? DEFAULT_PAD_STAGE_CONFIG;

  const slotStatuses = useMemo<[PadSlotStatus, PadSlotStatus, PadSlotStatus]>(
    () => [slots[0].mode, slots[1].mode, slots[2].mode],
    [slots]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const handleOutfitChange = useCallback((outfitId: OutfitId) => {
    setSelectedOutfitId(outfitId);
    window.localStorage.setItem(OUTFIT_STORAGE_KEY, outfitId);
  }, []);

  const partySize: PartySize = PARTY_SIZES[partyIndex];
  const selectedOutfit = getLockerSkin(selectedOutfitId);
  const isLockerOpen = activeTab === 'LOCKER';
  const isOverlayOpen = activeTab !== 'PLAY';
  const isModalOverlayOpen = isOverlayOpen && !isLockerOpen;

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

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
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b57d0] text-white">
      {/* Full-bleed non-Winterfest 3D Lobby Scene with perspective-matched 4-pad stage */}
      <LobbyScene3D
        outfit={selectedOutfit}
        overlayOpen={isModalOverlayOpen || modePickerOpen}
        lockerOpen={isLockerOpen}
        padConfig={activePadConfig}
        slotStatuses={slotStatuses}
        hoveredSlotId={hoveredSlotId}
        leaderReady={isSearching}
        onProjectAnchors={setProjectedAnchors}
      />

      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 h-12 bg-gradient-to-b from-slate-950/45 to-transparent px-3 sm:px-6 lg:px-8">
        <div className="pointer-events-auto grid h-full grid-cols-[auto_1fr_auto] items-center gap-2">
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
            className="flex min-w-0 items-center justify-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar md:gap-4 lg:gap-6"
            aria-label="Lobby navigation"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative shrink-0 rounded-sm px-1.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.1em] transition-colors sm:text-[11px] lg:text-xs lg:tracking-[0.14em] ${
                    isActive
                      ? 'bg-white text-slate-950'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  {tab.label}
                  {tab.dot && !isActive && (
                    <span
                      className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-amber-300"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <div
              className="flex items-center gap-1.5 select-none"
              aria-label={`${vbucks.toLocaleString()} V-Bucks`}
            >
              <VBucksBadge className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
              <span className="font-display text-[12px] font-black leading-none tabular-nums text-white sm:text-[14px]">
                {vbucks.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFriendsOpen((value) => !value)}
              title="Party & Social"
              aria-label="Open friends drawer"
              className="relative flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-slate-900/45 text-white/90 transition-colors hover:bg-slate-800/70 sm:h-8 sm:w-8"
            >
              <Users className="h-4 w-4" />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
            </button>
          </div>
        </div>
      </header>

      {/* Compact Player Nameplate above Character (generous padding so READY never clips) */}
      {!isOverlayOpen && (
        <div className="pointer-events-none fixed top-[12.5%] left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 rounded-md bg-slate-950/50 backdrop-blur-sm border border-white/12 px-2 py-1">
          <div className="inline-flex items-center gap-1">
            <Crown className="w-3.5 h-3.5 text-[#ffd43b] fill-[#ffd43b]/30 shrink-0" />
            <span className="font-display font-bold text-[14px] tracking-wide text-white leading-none drop-shadow whitespace-nowrap">
              You
            </span>
          </div>
          <span
            className={`inline-flex items-center justify-center ui-label text-[9px] leading-none tracking-[0.10em] px-2 py-1 rounded-md whitespace-nowrap border ${
              isSearching
                ? 'bg-emerald-500/28 border-emerald-400/50 text-emerald-200'
                : 'bg-slate-950/45 border-white/10 text-white/80'
            }`}
          >
            {isSearching ? 'Ready' : 'Not Ready'}
          </span>
        </div>
      )}

      {/* 3 Projected "+" Party Buttons anchored directly over their 3D floor pads */}
      {!isOverlayOpen && !modePickerOpen && !discoverOpen && (
        <div className="pointer-events-none fixed inset-0 z-20 hidden md:block">
          {slots.map((slot) => {
            const isOpen = openSlotId === slot.id;
            const anchor = projectedAnchors.find((a) => a.id === slot.id);
            const isHovered = hoveredSlotId === slot.id;
            const anchorStyle = anchor
              ? { left: `${anchor.x}%`, top: `${anchor.y}%` }
              : undefined;
            return (
              <div
                key={slot.id}
                style={anchorStyle}
                onMouseEnter={() => setHoveredSlotId(slot.id)}
                onMouseLeave={() =>
                  setHoveredSlotId((curr) => (curr === slot.id ? null : curr))
                }
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                  anchor ? '' : slot.posClass
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenSlotId(isOpen ? null : slot.id)}
                  aria-label={`${slot.label} party pad`}
                  className={`group relative w-9 h-9 rounded-full flex items-center justify-center transition-all backdrop-blur-md border shadow-[inset_0_1px_4px_rgba(0,0,0,0.45),0_4px_14px_rgba(0,6,18,0.42)] ${
                    slot.mode === 'ready'
                      ? 'bg-emerald-400/22 border-emerald-300/80 text-emerald-100 ring-1 ring-emerald-300/35'
                      : slot.mode === 'invited'
                        ? 'bg-amber-400/22 border-amber-300/75 text-amber-200 ring-1 ring-amber-300/30'
                        : slot.mode === 'fill'
                          ? 'bg-cyan-400/22 border-cyan-300/75 text-cyan-100 ring-1 ring-cyan-300/30'
                          : 'bg-slate-950/48 hover:bg-slate-900/70 border-white/22 hover:border-cyan-200/80 text-white/80 hover:text-white'
                  }`}
                >
                  <Plus
                    className={`w-4 h-4 transition-transform ${
                      isOpen ? 'rotate-45' : 'group-hover:scale-110'
                    }`}
                  />
                </button>

                {!isOpen && (slot.mode !== 'empty' || isHovered) && (
                  <span className="mt-1.5 rounded-md bg-slate-950/70 border border-white/12 px-2 py-0.5 ui-label text-[8px] text-white/90 tracking-wider whitespace-nowrap">
                    {slot.mode === 'ready'
                      ? 'READY'
                      : slot.mode === 'fill'
                        ? 'FILL'
                        : slot.mode === 'invited'
                          ? slot.inviteName || 'INVITED'
                          : 'INVITE / FILL'}
                  </span>
                )}

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.94 }}
                      transition={{ duration: 0.14 }}
                      className="mt-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/15 p-1.5 flex flex-col gap-1 min-w-[124px] shadow-xl"
                    >
                      <button
                        type="button"
                        onClick={() => handleSlotAction(slot.id, 'invite')}
                        className="w-full rounded-lg px-2.5 py-1.5 text-left ui-label text-[10px] text-white hover:bg-white/15 flex items-center gap-1.5"
                      >
                        <UserPlus className="w-3 h-3 text-cyan-300" />
                        Invite
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSlotAction(slot.id, 'fill')}
                        className="w-full rounded-lg px-2.5 py-1.5 text-left ui-label text-[10px] text-white hover:bg-white/15"
                      >
                        {slot.mode === 'fill' ? 'No Fill' : 'Fill Slot'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSlotAction(slot.id, 'ready')}
                        className="w-full rounded-lg px-2.5 py-1.5 text-left ui-label text-[10px] text-emerald-300 hover:bg-emerald-500/20"
                      >
                        Mark Ready
                      </button>
                      {slot.mode !== 'empty' && (
                        <button
                          type="button"
                          onClick={() => handleSlotAction(slot.id, 'clear')}
                          className="w-full rounded-lg px-2.5 py-1.5 text-left ui-label text-[10px] text-rose-300 hover:bg-rose-500/20"
                        >
                          Clear
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {/* Compact Translucent Left Slate Card (exact reference proportions) */}
      <AnimatePresence>
        {!isOverlayOpen && !discoverOpen && (
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto fixed bottom-[82px] left-5 sm:left-7 z-20 w-[224px]"
          >
            <div className="bg-slate-950/65 backdrop-blur-md border border-white/10 rounded-2xl px-4 pt-5 pb-3.5 shadow-[0_14px_34px_rgba(0,6,18,0.48)] flex flex-col items-center">
              {/* Compact Title */}
              <h2 className="font-display font-black italic text-[22px] leading-[1.02] tracking-wide text-center uppercase text-white select-none mb-4">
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
                className={`w-full rounded-xl bg-[#e6e8eb] hover:bg-white active:scale-[0.985] text-[#111827] py-2 px-3 flex flex-col items-center justify-center transition-all disabled:opacity-65 disabled:cursor-not-allowed ${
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
                whileTap={{ scale: 0.97 }}
                onClick={() => setIsSearching((v) => !v)}
                className={`w-full mt-2.5 rounded-xl py-2.5 px-4 font-display font-black text-[22px] leading-none uppercase tracking-wide transition-colors ${
                  isSearching
                    ? 'bg-[#e11d48] hover:bg-[#f43f5e] text-white'
                    : 'bg-[#fff200] hover:bg-[#fff64d] text-[#0f172a]'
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
        <div className="pointer-events-auto fixed bottom-[62px] right-5 sm:right-7 z-20 flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('PASSES')}
            title="View Battle Pass progress"
            className="relative w-12 h-12 rounded-xl bg-slate-950/55 backdrop-blur-md border border-white/10 hover:border-white/25 flex flex-col items-center justify-center transition-colors"
          >
            <svg className="w-9 h-9 -rotate-90" viewBox="0 0 40 40">
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="3.5"
              />
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke="#d8c84a"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="100.53"
                strokeDashoffset="28"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
              <span className="ui-label text-[7px] text-white/60">LVL</span>
              <span className="font-display font-bold text-[13px] text-white/95 leading-none mt-0.5 tabular-nums">
                34
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setSpriteActive((v) => !v);
              showToast(!spriteActive ? 'Sprite equipped' : 'Sprite hidden');
            }}
            title="Toggle Sprite"
            className={`w-12 h-12 rounded-xl border backdrop-blur-md flex flex-col items-center justify-center gap-0.5 transition-colors ${
              spriteActive
                ? 'bg-slate-800/75 border-cyan-300/45 text-cyan-200'
                : 'bg-slate-950/55 border-white/10 hover:border-white/25 text-white/70 hover:text-white/90'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 opacity-80" />
            <span className="ui-label text-[7px] tracking-wider">Sprite</span>
          </button>
        </div>
      )}

      {/* Slim Bottom Discover Tile Strip + EMOTE / BACK / CHAT Triggers */}
      {!isOverlayOpen && !discoverOpen && (
        <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-5 sm:px-7 pb-3 pt-2 flex items-end justify-between gap-4">
          {/* Clicking any bottom tile pulls up the Discover gamemode drawer */}
          <div className="pointer-events-auto flex items-end gap-2.5 pb-1.5 overflow-x-auto no-scrollbar max-w-[44vw]">
            {DISCOVER_TILES.map((tile) => {
              const isSelected = selectedMode.id === tile.modeId;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => setDiscoverOpen(true)}
                  title={`Browse gamemodes (${tile.title})`}
                  className={`no-hover-ring group relative w-32 sm:w-36 h-[46px] rounded-lg overflow-hidden border bg-gradient-to-br ${tile.gradient} shrink-0 hover:-translate-y-0.5 ${
                    isSelected
                      ? 'border-white/70'
                      : 'border-white/20'
                  }`}
                >
                  <img
                    src={encodeURI(tile.image)}
                    alt={tile.title}
                    className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                    draggable={false}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
                  <span className="absolute top-1 left-1.5 rounded bg-black/60 px-1.5 py-0.5 ui-label text-[7px] text-white/90 tracking-wider">
                    EPIC
                  </span>
                  <span className="absolute bottom-1 left-1.5 right-1.5 text-left font-display font-bold text-[11px] leading-none text-white uppercase truncate drop-shadow">
                    {tile.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom-Right EMOTE / BACK / CHAT triggers */}
          <div className="pointer-events-auto flex items-center gap-1.5 pb-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('LOCKER')}
              className="rounded-lg bg-slate-950/65 hover:bg-slate-900/80 border border-white/12 px-3 py-1.5 ui-label text-[10px] text-white/90 tracking-wider backdrop-blur-md transition-colors"
            >
              Emote
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-lg bg-slate-950/65 hover:bg-slate-900/80 border border-white/12 px-3 py-1.5 ui-label text-[10px] text-white/90 tracking-wider backdrop-blur-md transition-colors"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 ui-label text-[10px] tracking-wider backdrop-blur-md transition-colors ${
                chatOpen
                  ? 'bg-white/20 border-white/35 text-white'
                  : 'bg-slate-950/65 hover:bg-slate-900/80 border-white/12 text-white/90'
              }`}
            >
              Chat
            </button>
          </div>
        </footer>
      )}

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
            onClose={() => setActiveTab('PLAY')}
            onNotify={showToast}
            outfitId={selectedOutfitId}
            onOutfitChange={handleOutfitChange}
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
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </AnimatePresence>

    </div>
  );
}

export default App;
