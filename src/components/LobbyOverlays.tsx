import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Lock,
  Shield,
  Shirt,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { VBucksBadge } from './AssetFallbacks';

export type OverlayTab =
  | 'OVERRIDE'
  | 'SHOP'
  | 'LOCKER'
  | 'PASSES'
  | 'QUESTS'
  | 'COMPETE'
  | 'CAREER';

interface LobbyOverlayProps {
  tab: OverlayTab;
  onClose: () => void;
}

const LOCKER_SLOTS = [
  { label: 'Outfit', value: 'Renegade Raider', rarity: 'from-amber-500/40 to-orange-700/30', equipped: true },
  { label: 'Back Bling', value: 'No Back Bling', rarity: 'from-slate-600/40 to-slate-800/30', equipped: false },
  { label: 'Pickaxe', value: "Raider's Revenge", rarity: 'from-purple-500/40 to-indigo-800/30', equipped: true },
  { label: 'Glider', value: 'Aerial Assault One', rarity: 'from-sky-500/40 to-blue-800/30', equipped: true },
  { label: 'Contrail', value: 'Cyan Slipstream', rarity: 'from-cyan-400/40 to-teal-800/30', equipped: true },
  { label: 'Emotes', value: '6 Equipped', rarity: 'from-emerald-500/35 to-teal-800/30', equipped: true },
];

const SHOP_ITEMS = [
  { name: 'Cobalt Vanguard', type: 'Outfit', price: '1,200', accent: 'from-sky-500/40 via-blue-700/30 to-slate-900/70' },
  { name: 'Storm Edge', type: 'Pickaxe', price: '800', accent: 'from-cyan-400/40 via-teal-700/30 to-slate-900/70' },
  { name: 'Solar Drift', type: 'Glider', price: '1,200', accent: 'from-amber-400/40 via-orange-700/30 to-slate-900/70' },
  { name: 'Victory Spin', type: 'Emote', price: '500', accent: 'from-fuchsia-500/35 via-purple-700/30 to-slate-900/70' },
  { name: 'Hyperwave', type: 'Wrap', price: '500', accent: 'from-indigo-400/40 via-violet-700/30 to-slate-900/70' },
  { name: 'Horizon Bundle', type: 'Bundle', price: '2,100', accent: 'from-yellow-400/45 via-amber-700/30 to-slate-900/70' },
];

const PASS_TIERS = [
  { tier: 1, reward: 'Vanguard Jacket', type: 'Outfit', unlocked: true },
  { tier: 2, reward: '100 V-Bucks', type: 'Currency', unlocked: true },
  { tier: 3, reward: 'Skyline Banner', type: 'Banner', unlocked: true },
  { tier: 4, reward: 'Apex Glider', type: 'Glider', unlocked: false },
  { tier: 5, reward: 'Pulse Pickaxe', type: 'Harvesting Tool', unlocked: false },
  { tier: 6, reward: 'Summit Emote', type: 'Emote', unlocked: false },
];

const QUEST_LIST = [
  { title: 'Land at Named Locations', progress: 2, total: 3, xp: '25K XP' },
  { title: 'Deal Damage to Opponents', progress: 420, total: 500, xp: '25K XP' },
  { title: 'Open Rare or Supply Chests', progress: 7, total: 7, xp: '15K XP' },
  { title: 'Outlast Opponents in Battle Royale', progress: 64, total: 100, xp: '30K XP' },
];

const OVERRIDE_MODES = [
  { name: 'Zero Build - Override', desc: 'Fast-paced tactical modifiers enabled', tag: 'Featured' },
  { name: 'Reload Blitz', desc: 'High-speed respawns and mythic drops', tag: 'Limited' },
  { name: 'Low Gravity Arena', desc: 'Reduced gravity & enhanced mobility', tag: 'Event' },
];

const COMPETE_EVENTS = [
  { name: 'Solo Cash Cup', region: 'EU • Starts in 2d 4h', reward: 'Cash Prize Pool' },
  { name: 'Ranked Cup', region: 'EU • Live This Weekend', reward: 'Exclusive Glider' },
  { name: 'Duo Victory Cup', region: 'EU • Next Friday', reward: 'Top 50 Finals' },
];

const CAREER_STATS = [
  { label: 'Wins', value: '48' },
  { label: 'Top 10', value: '192' },
  { label: 'Matches', value: '614' },
  { label: 'Eliminations', value: '1,842' },
];

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({ tab, onClose }) => {
  const [selectedSlot, setSelectedSlot] = useState(0);

  const meta = {
    OVERRIDE: { icon: Zap, eyebrow: 'Special Event Mode', title: 'Override' },
    SHOP: { icon: ShoppingBag, eyebrow: 'Daily Rotation • Refreshes 00:00 UTC', title: 'Item Shop' },
    LOCKER: { icon: Shirt, eyebrow: 'Loadout & Cosmetics', title: 'Locker' },
    PASSES: { icon: Trophy, eyebrow: 'Season Level 34 • 18,450 XP to next', title: 'Passes' },
    QUESTS: { icon: Target, eyebrow: 'Match & Weekly Objectives', title: 'Quests' },
    COMPETE: { icon: Swords, eyebrow: 'Tournaments & Arena Events', title: 'Compete' },
    CAREER: { icon: BarChart3, eyebrow: 'Lifetime Stats & Replays', title: 'Career' },
  }[tab];

  const Icon = meta.icon;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-30 flex flex-col justify-center pt-20 pb-6 px-6 pointer-events-none"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[#040d1b]/55 backdrop-blur-[3px]"
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.985 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-auto relative z-10 w-full max-w-5xl max-h-[calc(100vh-128px)] mx-auto flex flex-col lobby-panel rounded-2xl overflow-hidden"
      >
        <div className="h-[3px] w-full bg-gradient-to-r from-cyan-300 via-sky-400 to-yellow-300" />

        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-400/15 border border-cyan-300/40 flex items-center justify-center text-cyan-300">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="ui-label text-[11px] text-cyan-300/90 tracking-[0.14em]">
                {meta.eyebrow}
              </div>
              <h2 className="heading-display text-3xl text-white italic mt-0.5">
                {meta.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-5 py-2.5 bg-white/10 hover:bg-white text-white hover:text-[#071525] border border-white/25 transition-colors flex items-center gap-2 ui-label text-xs tracking-widest"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Lobby
          </button>
        </div>

        <div className="flex-1 overflow-y-auto lobby-scroll p-6">
          {tab === 'OVERRIDE' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {OVERRIDE_MODES.map((mode) => (
                <div
                  key={mode.name}
                  className="p-5 rounded-xl border border-purple-300/30 bg-gradient-to-br from-purple-700/35 via-indigo-900/40 to-slate-950/70 flex flex-col justify-between min-h-[155px]"
                >
                  <div>
                    <span className="ui-label text-[10px] text-purple-200 bg-purple-500/30 px-2 py-1 rounded">
                      {mode.tag}
                    </span>
                    <div className="heading-display text-2xl text-white mt-3">{mode.name}</div>
                    <p className="text-sm text-white/75 mt-1.5 font-sans">{mode.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'LOCKER' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {LOCKER_SLOTS.map((slot, idx) => {
                const isSelected = selectedSlot === idx;
                return (
                  <button
                    key={slot.label}
                    type="button"
                    onClick={() => setSelectedSlot(idx)}
                    className={`text-left p-4 rounded-xl border bg-gradient-to-br transition-all ${slot.rarity} ${
                      isSelected
                        ? 'border-yellow-300 shadow-[0_0_20px_rgba(255,234,0,0.22)] scale-[1.01]'
                        : 'border-white/15 hover:border-cyan-300/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="ui-label text-[11px] text-white/70">{slot.label}</span>
                      {slot.equipped && (
                        <span className="inline-flex items-center gap-1 ui-label text-[10px] text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded">
                          <Check className="w-3 h-3" /> Equipped
                        </span>
                      )}
                    </div>
                    <div className="heading-display-bold text-2xl text-white mt-3">{slot.value}</div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'SHOP' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {SHOP_ITEMS.map((item) => (
                <div
                  key={item.name}
                  className={`p-4 rounded-xl border border-white/15 hover:border-cyan-300/60 bg-gradient-to-br ${item.accent} flex flex-col justify-between min-h-[150px] transition-all hover:-translate-y-0.5`}
                >
                  <div>
                    <span className="ui-label text-[10px] text-cyan-200/90 bg-black/35 px-2 py-1 rounded inline-block">
                      {item.type}
                    </span>
                    <div className="heading-display text-2xl text-white italic mt-2.5">{item.name}</div>
                  </div>
                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-white/10">
                    <div className="flex items-center gap-1.5">
                      <VBucksBadge className="w-5 h-5" />
                      <span className="heading-display-bold text-lg text-white tabular-nums">{item.price}</span>
                    </div>
                    <span className="ui-label text-[11px] text-yellow-300">Preview</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'PASSES' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-white/5 border border-white/15 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  <div>
                    <div className="ui-label text-[11px] text-white/70">Current Progress</div>
                    <div className="heading-display text-2xl text-white">Level 34</div>
                  </div>
                </div>
                <div className="w-full sm:w-72">
                  <div className="flex justify-between ui-label text-[10px] text-cyan-200 mb-1.5">
                    <span>Tier 34</span>
                    <span>77%</span>
                  </div>
                  <div className="h-2.5 w-full bg-black/45 overflow-hidden rounded-full">
                    <div className="h-full w-[77%] bg-gradient-to-r from-cyan-400 to-yellow-300" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {PASS_TIERS.map((entry) => (
                  <div
                    key={entry.tier}
                    className={`p-4 rounded-xl border flex flex-col justify-between min-h-[120px] ${
                      entry.unlocked
                        ? 'bg-gradient-to-br from-cyan-500/20 to-slate-900/70 border-cyan-300/45'
                        : 'bg-white/[0.04] border-white/10 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="ui-label text-[11px] text-white/70">Tier {entry.tier}</span>
                      {entry.unlocked ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Lock className="w-4 h-4 text-white/45" />
                      )}
                    </div>
                    <div className="mt-3">
                      <div className="heading-display-bold text-xl text-white">{entry.reward}</div>
                      <div className="ui-label text-[10px] text-cyan-200/80 mt-1">{entry.type}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'QUESTS' && (
            <div className="space-y-3">
              {QUEST_LIST.map((quest) => {
                const pct = Math.min(100, Math.round((quest.progress / quest.total) * 100));
                const done = quest.progress >= quest.total;
                return (
                  <div
                    key={quest.title}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      done
                        ? 'bg-emerald-500/10 border-emerald-400/40'
                        : 'bg-white/[0.05] border-white/15'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {done ? (
                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Shield className="w-4 h-4 text-cyan-300 shrink-0" />
                        )}
                        <span className="heading-display-bold text-xl text-white truncate">
                          {quest.title}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="flex-1 h-2 bg-black/50 overflow-hidden rounded-full">
                          <div
                            className={`h-full transition-all ${
                              done
                                ? 'bg-emerald-400'
                                : 'bg-gradient-to-r from-cyan-400 to-sky-300'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="ui-label text-[11px] text-white/80 tabular-nums shrink-0">
                          {quest.progress} / {quest.total}
                        </span>
                      </div>
                    </div>

                    <div className="px-3.5 py-2 rounded-lg bg-yellow-400/15 border border-yellow-300/40 ui-label text-xs text-yellow-200 shrink-0 text-center">
                      {quest.xp}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'COMPETE' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {COMPETE_EVENTS.map((ev) => (
                <div
                  key={ev.name}
                  className="p-5 rounded-xl border border-amber-300/30 bg-gradient-to-br from-amber-600/25 via-slate-900/50 to-slate-950/75 flex flex-col justify-between min-h-[150px]"
                >
                  <div>
                    <div className="ui-label text-[10px] text-amber-300">{ev.region}</div>
                    <div className="heading-display text-2xl text-white mt-2">{ev.name}</div>
                  </div>
                  <div className="ui-label text-[11px] text-white/80 pt-3 mt-4 border-t border-white/10">
                    {ev.reward}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'CAREER' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {CAREER_STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="p-5 rounded-xl border border-white/15 bg-white/[0.05] flex flex-col items-center justify-center text-center"
                >
                  <div className="ui-label text-[11px] text-cyan-200/80">{stat.label}</div>
                  <div className="heading-display text-4xl text-white mt-2 tabular-nums">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
