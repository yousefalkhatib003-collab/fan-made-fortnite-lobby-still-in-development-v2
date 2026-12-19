import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Mic,
  MicOff,
  Send,
  Settings,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { ModeThumb } from './AssetFallbacks';

export interface ModeOption {
  id: string;
  lines: string[];
  label: string;
  subtitle: string;
  rankedSupported: boolean;
  image?: string;
  bgImage?: string;
  infiniteLvl?: number;
  bestRun?: string;
}

export const MODE_OPTIONS: ModeOption[] = [
  {
    id: 'zb-br',
    lines: ['ZERO BUILD -', 'BATTLE', 'ROYALE'],
    label: 'Zero Build - Battle Royale',
    subtitle: 'Infinite Season 1 • No Building',
    rankedSupported: true,
    image: '/images/zero build battle royale.webp',
    bgImage: '/images/zero build battle royale bg.png',
    infiniteLvl: 12,
    bestRun: '14 ELIMS',
  },
  {
    id: 'br',
    lines: ['BATTLE', 'ROYALE'],
    label: 'Battle Royale',
    subtitle: 'Classic Build • Official Playlist',
    rankedSupported: true,
    image: '/images/battle royale.webp',
    bgImage: '/images/battle royale bg.png',
    infiniteLvl: 9,
    bestRun: '11 ELIMS',
  },
  {
    id: 'override',
    lines: ['ZERO BUILD -', 'OVERRIDE'],
    label: 'Zero Build - Override',
    subtitle: 'Fast-Paced Modifiers • Limited',
    rankedSupported: false,
    infiniteLvl: 5,
    bestRun: '8 ELIMS',
  },
  {
    id: 'reload',
    lines: ['RELOAD', 'SQUADS'],
    label: 'Reload',
    subtitle: 'Respawn Enabled • High Action',
    rankedSupported: true,
    image: '/images/reload.webp',
    bgImage: '/images/reload bg.png',
    infiniteLvl: 7,
    bestRun: '17 ELIMS',
  },
];

interface ModePickerModalProps {
  selectedModeId: string;
  onSelect: (mode: ModeOption) => void;
  onClose: () => void;
}

export const ModePickerModal: React.FC<ModePickerModalProps> = ({
  selectedModeId,
  onSelect,
  onClose,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-auto"
    >
      <div
        className="absolute inset-0 bg-[#040c18]/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.2 }}
        className="relative z-10 w-full max-w-3xl rounded-3xl lobby-panel overflow-hidden shadow-[0_24px_64px_rgba(0,8,20,0.75)]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <div className="ui-label text-[11px] text-cyan-300 tracking-[0.14em]">
              Discover • By Epic
            </div>
            <h3 className="font-display font-black text-2xl uppercase text-white tracking-wide mt-0.5">
              Select Mode
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mode picker"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {MODE_OPTIONS.map((mode) => {
            const active = mode.id === selectedModeId;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  onSelect(mode);
                  onClose();
                }}
                className={`group text-left rounded-2xl overflow-hidden border transition-all bg-[#0c2138]/90 ${
                  active
                    ? 'border-[#fff200] ring-2 ring-[#fff200]/35 shadow-[0_0_24px_rgba(255,242,0,0.2)]'
                    : 'border-white/15 hover:border-cyan-300/60'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden">
                  {mode.image ? (
                    <img
                      src={encodeURI(mode.image)}
                      alt={mode.label}
                      className="w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                      draggable={false}
                    />
                  ) : (
                    <ModeThumb
                      title={mode.label}
                      subtitle={mode.subtitle}
                      ranked={false}
                      className="w-full h-full !rounded-none !border-0"
                    />
                  )}
                  {active && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[#fff200] text-[#0f172a] px-2.5 py-1 ui-label text-[10px] font-black shadow">
                      <Check className="w-3 h-3 stroke-[3]" /> Selected
                    </span>
                  )}
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-black text-lg uppercase text-white leading-tight">
                      {mode.label}
                    </div>
                    <div className="ui-label text-[10px] text-cyan-200/80 mt-0.5">
                      {mode.subtitle}
                    </div>
                  </div>
                  {mode.bestRun && (
                    <span className="ui-label text-[10px] text-amber-200 bg-amber-500/15 border border-amber-300/35 px-2 py-1 rounded-full shrink-0">
                      Best {mode.bestRun}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
};

export const BottomDiscoverDrawer: React.FC<ModePickerModalProps> = ({
  selectedModeId,
  onSelect,
  onClose,
}) => {
  const activeMode =
    MODE_OPTIONS.find((m) => m.id === selectedModeId) ?? MODE_OPTIONS[0];
  const [hoveredMode, setHoveredMode] = useState<ModeOption | null>(null);
  const displayMode = hoveredMode ?? activeMode;
  const isCurrent = displayMode.id === selectedModeId;

  const PLAYER_COUNTS: Record<string, string> = {
    br: '184.2K',
    'zb-br': '142.8K',
    reload: '96.4K',
    override: '28.1K',
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-30 flex flex-col justify-end pointer-events-auto"
    >
      {/* Clickable transparent upper area to dismiss back to lobby without hiding the character */}
      <div
        className="flex-1 w-full cursor-pointer"
        onClick={onClose}
        aria-label="Close gamemode drawer"
      />

      {/* Pull-up bottom Discover shelf matching the reference screenshot */}
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 38 }}
        className="w-full pt-16 pb-5 px-5 sm:px-7 bg-gradient-to-t from-[#040a14] via-[#06101f]/92 to-transparent"
      >
        <div className="w-full flex items-end justify-between gap-4 mb-3.5">
          <div>
            <h2 className="font-display font-black italic text-3xl sm:text-[38px] leading-[0.95] uppercase tracking-wide text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.65)]">
              {displayMode.label}
            </h2>
            <p className="text-sm text-white/80 font-sans mt-1 drop-shadow">
              {isCurrent ? 'Current Lobby' : `${displayMode.subtitle} • Click to switch`}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-950/70 hover:bg-slate-900 border border-white/20 px-3.5 py-1.5 ui-label text-[10px] text-white/90 tracking-wider flex items-center gap-1.5 backdrop-blur-md"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        </div>

        {/* Horizontal row of large 16:9 gamemode cards (padded so hover lift & white ring never clip) */}
        <div className="flex items-stretch gap-3.5 overflow-x-auto pt-2.5 pb-2 px-1.5 lobby-scroll">
          {MODE_OPTIONS.filter((m) => Boolean(m.image)).map((mode) => {
            const active = mode.id === selectedModeId;
            return (
              <button
                key={mode.id}
                type="button"
                onMouseEnter={() => setHoveredMode(mode)}
                onMouseLeave={() => setHoveredMode(null)}
                onFocus={() => setHoveredMode(mode)}
                onBlur={() => setHoveredMode(null)}
                onClick={() => {
                  onSelect(mode);
                  onClose();
                }}
                className={`group relative w-[230px] sm:w-[258px] aspect-[16/9.5] rounded-xl overflow-hidden border shrink-0 bg-[#0b1f35] transition-transform hover:-translate-y-1 ${
                  active
                    ? 'border-white ring-2 ring-white/80 shadow-[0_0_24px_rgba(255,255,255,0.22)]'
                    : 'border-white/20 hover:border-white'
                }`}
              >
                {mode.image ? (
                  <img
                    src={encodeURI(mode.image)}
                    alt={mode.label}
                    className="w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                    draggable={false}
                  />
                ) : (
                  <ModeThumb
                    title={mode.label}
                    subtitle={mode.subtitle}
                    ranked={false}
                    className="w-full h-full !rounded-none !border-0"
                  />
                )}

                {/* Subtle top/bottom contrast gradients */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />

                {/* Top-left EPIC tag */}
                <span className="absolute top-2 left-2 rounded bg-black/65 px-1.5 py-0.5 ui-label text-[8px] text-white/95 tracking-wider">
                  EPIC
                </span>

                {/* Active checkmark badge */}
                {active && (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded bg-[#fff200] text-[#0f172a] px-2 py-0.5 ui-label text-[8px] font-black shadow">
                    <Check className="w-2.5 h-2.5 stroke-[3]" /> Active
                  </span>
                )}

                {/* Bottom info bar */}
                <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 pt-4 flex items-end justify-between gap-2 text-left">
                  <span className="font-display font-black italic text-[14px] leading-none text-white uppercase truncate drop-shadow">
                    {mode.label}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 ui-label text-[8px] text-white/90 tabular-nums shrink-0">
                    <Users className="w-2.5 h-2.5 text-emerald-400" />
                    {PLAYER_COUNTS[mode.id] ?? '42.0K'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
};

interface FriendsDrawerProps {
  onClose: () => void;
  onInviteFriend: (name: string) => void;
}

const SAMPLE_FRIENDS = [
  { name: 'VexNova', status: 'In Lobby • Ready', online: true },
  { name: 'DriftKairo', status: 'Zero Build • Top 12', online: true },
  { name: 'SkylineMina', status: 'In Lobby • Away', online: true },
  { name: 'TacticalRex', status: 'Offline • 2h ago', online: false },
];

export const FriendsDrawer: React.FC<FriendsDrawerProps> = ({
  onClose,
  onInviteFriend,
}) => {
  return (
    <motion.aside
      initial={{ x: 320, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 320, opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-[300px] lobby-panel border-l border-white/15 flex flex-col pointer-events-auto shadow-[0_0_50px_rgba(0,0,0,0.65)]"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-cyan-300" />
          <h3 className="font-display font-black text-xl uppercase tracking-wide text-white">
            Friends
          </h3>
          <span className="rounded-full bg-emerald-500/20 text-emerald-300 ui-label text-[10px] px-2 py-0.5">
            3 Online
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close friends drawer"
          className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto lobby-scroll p-4 space-y-2.5">
        {SAMPLE_FRIENDS.map((f) => (
          <div
            key={f.name}
            className="rounded-2xl bg-white/[0.06] border border-white/10 p-3 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  f.online ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]' : 'bg-slate-500'
                }`}
              />
              <div className="min-w-0">
                <div className="font-display font-bold text-base text-white truncate leading-tight">
                  {f.name}
                </div>
                <div className="text-[11px] text-white/60 truncate font-sans">{f.status}</div>
              </div>
            </div>
            {f.online && (
              <button
                type="button"
                onClick={() => onInviteFriend(f.name)}
                className="rounded-lg bg-cyan-400/20 hover:bg-cyan-400 text-cyan-200 hover:text-[#071525] p-2 transition-colors shrink-0"
                title={`Invite ${f.name}`}
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </motion.aside>
  );
};

interface ChatPanelProps {
  micMuted: boolean;
  onToggleMic: () => void;
  onClose: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  micMuted,
  onToggleMic,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Array<{ sender: string; text: string }>>([
    { sender: 'System', text: 'Party channel connected • Infinite Season 1' },
  ]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { sender: 'You', text: trimmed }]);
    setDraft('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.96 }}
      transition={{ duration: 0.18 }}
      className="fixed bottom-16 right-5 z-50 w-72 rounded-2xl lobby-panel overflow-hidden shadow-2xl pointer-events-auto"
    >
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMic}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ui-label text-[10px] transition-colors ${
              micMuted
                ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
            }`}
          >
            {micMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
            {micMuted ? 'Muted' : 'Voice On'}
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat"
          className="text-white/70 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="h-36 overflow-y-auto lobby-scroll p-3 space-y-2 text-xs font-sans">
        {messages.map((m, i) => (
          <div key={i} className="leading-snug">
            <span className="font-semibold text-cyan-300">{m.sender}: </span>
            <span className="text-white/85">{m.text}</span>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSend}
        className="flex items-center gap-1.5 px-2.5 py-2 border-t border-white/10 bg-black/25"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message party..."
          className="flex-1 bg-transparent text-xs text-white placeholder-white/40 focus:outline-none px-1.5 font-sans"
        />
        <button
          type="submit"
          aria-label="Send message"
          className="w-7 h-7 rounded-lg bg-cyan-400/25 hover:bg-cyan-400 text-cyan-200 hover:text-[#071525] flex items-center justify-center transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </motion.div>
  );
};

interface SettingsModalProps {
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  sfxEnabled,
  onToggleSfx,
  onClose,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto"
    >
      <div
        className="absolute inset-0 bg-[#040c18]/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        className="relative z-10 w-full max-w-md rounded-3xl lobby-panel overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-cyan-300" />
            <h3 className="font-display font-black text-2xl uppercase text-white">Settings</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-4 h-4 text-cyan-300" />
              <span className="font-display font-bold text-lg text-white">Lobby Audio</span>
            </div>
            <button
              type="button"
              onClick={onToggleSfx}
              className={`rounded-lg px-4 py-1 ui-label text-[11px] font-black transition-colors ${
                sfxEnabled
                  ? 'bg-emerald-400 text-[#042316]'
                  : 'bg-white/15 text-white/75'
              }`}
            >
              {sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-lg py-3 bg-[#fff200] hover:bg-[#fff64d] text-[#0f172a] font-display font-black text-lg uppercase tracking-wide transition-colors"
          >
            Back to Lobby
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
