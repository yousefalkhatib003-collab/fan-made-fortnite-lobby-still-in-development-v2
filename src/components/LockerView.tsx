import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Backpack,
  Car,
  Check,
  Guitar,
  Music,
  Palette,
  Pickaxe,
  Plus,
  Shirt,
  Shuffle,
  Smile,
  Sparkles,
  Trash2,
  User,
  Wind,
  X,
} from 'lucide-react';
import {
  DEFAULT_OUTFIT_ID,
  LOCKER_SKINS,
  type LockerSkin,
  type OutfitId,
  type OutfitRarity,
} from '../data/lockerskins';

type LockerCategory =
  | 'CHARACTER'
  | 'EMOTES'
  | 'WRAPS'
  | 'LOBBY'
  | 'INSTRUMENTS'
  | 'CARS'
  | 'JAM TRACKS';

type SlotKey = 'outfit' | 'backBling' | 'pickaxe' | 'glider' | 'contrail' | 'emotes';

interface CategoryItem {
  id: string;
  name: string;
  rarity: OutfitRarity;
  icon: React.ComponentType<{ className?: string }>;
}

const SAVED_CHARACTERS_STORAGE_KEY = 'fortnite-lobby-saved-characters';

const RARITY_TREATMENTS: Record<OutfitRarity, { bar: string; badge: string; text: string }> = {
  common: {
    bar: 'bg-slate-300',
    badge: 'bg-slate-300/20 text-slate-100',
    text: 'text-slate-200',
  },
  rare: {
    bar: 'bg-sky-400',
    badge: 'bg-sky-400/20 text-sky-200',
    text: 'text-sky-200',
  },
  epic: {
    bar: 'bg-purple-400',
    badge: 'bg-purple-400/20 text-purple-200',
    text: 'text-purple-200',
  },
  legendary: {
    bar: 'bg-amber-400',
    badge: 'bg-amber-400/20 text-amber-100',
    text: 'text-amber-200',
  },
  icon: {
    bar: 'bg-cyan-300',
    badge: 'bg-cyan-300/20 text-cyan-100',
    text: 'text-cyan-200',
  },
  'gaming-legends': {
    bar: 'bg-fuchsia-400',
    badge: 'bg-fuchsia-400/20 text-fuchsia-100',
    text: 'text-fuchsia-200',
  },
};

const CATEGORIES: Array<{
  id: LockerCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  soon?: boolean;
}> = [
  { id: 'CHARACTER', label: 'Character', icon: User },
  { id: 'EMOTES', label: 'Emotes', icon: Smile },
  { id: 'WRAPS', label: 'Wraps', icon: Palette },
  { id: 'LOBBY', label: 'Lobby', icon: Music },
  { id: 'INSTRUMENTS', label: 'Instruments', icon: Guitar, soon: true },
  { id: 'CARS', label: 'Cars', icon: Car, soon: true },
  { id: 'JAM TRACKS', label: 'Jam Tracks', icon: Sparkles, soon: true },
];

const SLOT_META: Array<{
  key: SlotKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'outfit', label: 'Outfit', icon: Shirt },
  { key: 'backBling', label: 'Back Bling', icon: Backpack },
  { key: 'pickaxe', label: 'Pickaxe', icon: Pickaxe },
  { key: 'glider', label: 'Glider', icon: Wind },
  { key: 'contrail', label: 'Contrail', icon: Sparkles },
  { key: 'emotes', label: 'Emotes', icon: Smile },
];

const CATEGORY_ITEMS: Partial<Record<LockerCategory, CategoryItem[]>> = {
  EMOTES: [
    { id: 'dance-moves', name: 'Dance Moves', rarity: 'common', icon: Smile },
    { id: 'victory-spin', name: 'Victory Spin', rarity: 'rare', icon: Sparkles },
    { id: 'wave-check', name: 'Wave Check', rarity: 'epic', icon: User },
    { id: 'salute', name: 'Salute', rarity: 'common', icon: Check },
  ],
  WRAPS: [
    { id: 'carbon-matte', name: 'Carbon Matte', rarity: 'rare', icon: Palette },
    { id: 'infinite-pulse', name: 'Infinite Pulse', rarity: 'epic', icon: Sparkles },
    { id: 'gilded-horizon', name: 'Gilded Horizon', rarity: 'legendary', icon: Check },
    { id: 'slate', name: 'Tactical Slate', rarity: 'common', icon: Palette },
  ],
  LOBBY: [
    { id: 'og-remix', name: 'OG Classic Remix', rarity: 'rare', icon: Music },
    { id: 'season-horizon', name: 'Season 1 Horizon', rarity: 'rare', icon: Sparkles },
    { id: 'cyan-crown', name: 'Cyan Crown Banner', rarity: 'common', icon: User },
  ],
};

function isOutfitId(value: unknown): value is OutfitId {
  return typeof value === 'string' && LOCKER_SKINS.some((skin) => skin.id === value);
}

function readSavedCharacters(): OutfitId[] {
  try {
    const stored = window.localStorage.getItem(SAVED_CHARACTERS_STORAGE_KEY);
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      console.warn('[LockerView] Saved characters data is not an array.');
      return [];
    }

    return [...new Set(parsed.filter(isOutfitId))];
  } catch (error) {
    console.warn('[LockerView] Could not read saved characters from localStorage.', error);
    return [];
  }
}

function getSeriesLabel(skin: LockerSkin): string {
  if (skin.id === 'deadpool') return 'Marvel';
  if (skin.rarity === 'gaming-legends') return 'Gaming Legends';
  return skin.rarity.replace('-', ' ');
}

const OutfitIcon: React.FC<{ outfit: LockerSkin; className?: string }> = ({
  outfit,
  className = '',
}) => (
  <img
    src={outfit.iconUrl ?? ''}
    alt={outfit.name}
    className={`h-full w-full object-cover object-top ${className}`}
    draggable={false}
  />
);

export interface LockerViewProps {
  onClose: () => void;
  onNotify?: (message: string) => void;
  onOutfitChange?: (outfitId: OutfitId) => void;
  outfitId?: OutfitId;
}

export const LockerView: React.FC<LockerViewProps> = ({
  onClose,
  onNotify,
  onOutfitChange,
  outfitId = DEFAULT_OUTFIT_ID,
}) => {
  const [category, setCategory] = useState<LockerCategory>('CHARACTER');
  const [outfitPickerOpen, setOutfitPickerOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [savedCharacterIds, setSavedCharacterIds] = useState<OutfitId[]>(readSavedCharacters);
  const outfit = LOCKER_SKINS.find((skin) => skin.id === outfitId) ?? LOCKER_SKINS[0];
  const savedCharacters = savedCharacterIds
    .map((id) => LOCKER_SKINS.find((skin) => skin.id === id))
    .filter((skin): skin is LockerSkin => Boolean(skin));
  const categoryItems = CATEGORY_ITEMS[category];

  const equipOutfit = (skin: LockerSkin) => {
    onOutfitChange?.(skin.id);
    setOutfitPickerOpen(false);
    onNotify?.(`Equipped ${skin.name}`);
  };

  const saveCharacter = () => {
    const nextSavedIds = [outfit.id, ...savedCharacterIds.filter((id) => id !== outfit.id)];
    try {
      window.localStorage.setItem(
        SAVED_CHARACTERS_STORAGE_KEY,
        JSON.stringify(nextSavedIds)
      );
      setSavedCharacterIds(nextSavedIds);
      onNotify?.(`Saved ${outfit.name}`);
    } catch (error) {
      console.error('[LockerView] Could not save character to localStorage.', error);
      onNotify?.('Could not save this character');
    }
  };

  const randomizeOutfit = () => {
    const choices = LOCKER_SKINS.filter((skin) => skin.id !== outfit.id);
    const next = choices[Math.floor(Math.random() * choices.length)] ?? outfit;
    equipOutfit(next);
  };

  const resetOutfit = () => {
    const defaultOutfit = LOCKER_SKINS.find((skin) => skin.id === DEFAULT_OUTFIT_ID);
    if (defaultOutfit) equipOutfit(defaultOutfit);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#06388a]/35 via-[#0a52b8]/15 to-transparent from-0% via-[38%] to-[64%]" />

      <nav
        aria-label="Locker categories"
        className="pointer-events-auto absolute left-2 top-[18vh] flex w-11 flex-col gap-1.5 sm:left-6 sm:w-[184px] lg:w-[200px]"
      >
        {CATEGORIES.map((item) => {
          const Icon = item.icon;
          const active = category === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              title={item.soon ? `${item.label} coming soon` : item.label}
              onClick={() => {
                setCategory(item.id);
                setOutfitPickerOpen(false);
                if (item.soon) onNotify?.(`${item.label} coming soon`);
              }}
              className={`flex h-10 w-10 items-center justify-center gap-2 rounded-md border transition-colors sm:h-9 sm:w-full sm:justify-start sm:px-3 ${
                active
                  ? 'border-white/25 bg-[#2b4c7e]/90 text-white'
                  : 'border-transparent bg-slate-950/20 text-white/85 hover:border-white/15 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="hidden flex-1 text-left text-[11px] font-bold uppercase tracking-[0.08em] sm:block">
                {item.label}
              </span>
              {item.soon && (
                <span className="hidden rounded-sm bg-white/10 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white/55 sm:block">
                  Soon
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <main className="pointer-events-auto absolute bottom-4 left-[58px] top-[12vh] w-[390px] max-w-[calc(100vw-72px)] overflow-y-auto overflow-x-hidden pr-1 no-scrollbar sm:left-[220px] sm:max-w-[calc(100vw-240px)] lg:left-[238px]">
        {category === 'CHARACTER' ? (
          <section aria-label="Character locker" className="relative flex flex-col items-start">
            <div className="flex w-full items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl font-black italic uppercase leading-none tracking-tight text-white lg:text-4xl">
                  Character
                </h1>
                <p className="mt-1 text-xs font-extrabold uppercase tracking-[0.18em] text-sky-200/90">
                  Outfit
                </p>
              </div>
              <div className="mb-0.5 flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-expanded={outfitPickerOpen}
                  onClick={() => setOutfitPickerOpen((open) => !open)}
                  className="rounded-sm border border-white/25 bg-[#9ec0ea]/85 px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 transition-colors hover:bg-white"
                >
                  All Outfits ({LOCKER_SKINS.length})
                </button>
                <button
                  type="button"
                  aria-label="Close Locker"
                  onClick={onClose}
                  className="rounded-sm border border-white/20 bg-slate-950/20 p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid w-fit grid-cols-3 gap-2.5">
              {SLOT_META.map((slot, index) => {
                const Icon = slot.icon;
                const isOutfitSlot = index === 0;
                return (
                  <button
                    key={slot.key}
                    type="button"
                    title={slot.label}
                    aria-label={isOutfitSlot ? `Outfit: ${outfit.name}` : `${slot.label}, soon`}
                    onClick={() => {
                      if (isOutfitSlot) {
                        setOutfitPickerOpen((open) => !open);
                      } else {
                        onNotify?.(`${slot.label} quick swap coming soon`);
                      }
                    }}
                    className={`group relative h-20 w-20 overflow-hidden rounded-md border bg-[#3a6ea5]/45 transition sm:h-24 sm:w-24 ${
                      isOutfitSlot
                        ? 'border-white ring-2 ring-white shadow-[0_0_0_1px_rgba(255,255,255,0.4)]'
                        : 'border-white/20 hover:border-white/55'
                    }`}
                  >
                    {isOutfitSlot ? (
                      <OutfitIcon outfit={outfit} />
                    ) : (
                      <>
                        <div className="absolute inset-0 flex items-center justify-center text-white/75 transition-transform group-hover:scale-110">
                          <Icon className="h-7 w-7" />
                        </div>
                        <span className="absolute bottom-1 left-1 right-1 truncate text-center text-[8px] font-bold uppercase tracking-wider text-white/70">
                          {slot.label}
                        </span>
                        <Plus className="absolute bottom-1 right-1 h-3 w-3 text-white/70" />
                      </>
                    )}
                    {isOutfitSlot && (
                      <>
                        <span className="absolute left-1 top-1 rounded-sm bg-black/55 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white">
                          Equipped
                        </span>
                        <span
                          className={`absolute inset-x-0 bottom-0 h-1 ${
                            RARITY_TREATMENTS[outfit.rarity].bar
                          }`}
                        />
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="relative mt-3 flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={saveCharacter}
                className="w-fit rounded-sm bg-[#dce8f8] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-slate-950 transition-colors hover:bg-white"
              >
                Save Character
              </button>
              <button
                type="button"
                aria-expanded={optionsOpen}
                onClick={() => setOptionsOpen((open) => !open)}
                className="w-fit rounded-sm bg-[#9ec0ea]/85 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-slate-950 transition-colors hover:bg-[#c5dcf8]"
              >
                Options
              </button>
              {optionsOpen && (
                <div className="absolute left-[105px] top-0 z-20 flex min-w-40 flex-col gap-1 rounded-sm border border-white/20 bg-[#12366b]/95 p-1.5 shadow-lg backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={randomizeOutfit}
                    className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-[10px] font-bold uppercase tracking-wider text-white hover:bg-white/10"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Random Outfit
                  </button>
                  <button
                    type="button"
                    onClick={resetOutfit}
                    className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-[10px] font-bold uppercase tracking-wider text-white hover:bg-white/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset Outfit
                  </button>
                </div>
              )}
            </div>

            <section aria-label="Saved characters" className="mt-5 w-full">
              <h2 className="font-display text-lg font-black italic uppercase tracking-wide text-white/90">
                Saved Character
              </h2>
              {savedCharacters.length ? (
                <div className="mt-2 flex max-w-full gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {savedCharacters.map((savedSkin) => (
                    <button
                      key={savedSkin.id}
                      type="button"
                      title={`Equip ${savedSkin.name}`}
                      aria-label={`Equip saved character ${savedSkin.name}`}
                      onClick={() => equipOutfit(savedSkin)}
                      className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-sm border sm:h-16 sm:w-16 ${
                        savedSkin.id === outfit.id
                          ? 'border-white ring-2 ring-white/80'
                          : 'border-white/25 hover:border-white/70'
                      }`}
                    >
                      <OutfitIcon outfit={savedSkin} />
                      <span className="absolute inset-x-0 bottom-0 bg-black/55 px-0.5 py-1 text-[7px] font-bold uppercase text-white">
                        {savedSkin.name}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/55">
                  Save an outfit to add it here
                </p>
              )}
            </section>

            {outfitPickerOpen && (
              <div
                role="dialog"
                aria-label="All outfits"
                className="absolute left-0 top-[125px] z-30 w-[min(360px,calc(100vw-76px))] rounded-md border border-white/20 bg-[#0b3474]/95 p-3 shadow-[0_12px_36px_rgba(0,12,42,0.4)] backdrop-blur-sm sm:w-[360px]"
              >
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-white">
                    Choose Outfit
                  </h2>
                  <button
                    type="button"
                    aria-label="Close outfit picker"
                    onClick={() => setOutfitPickerOpen(false)}
                    className="rounded-sm p-1 text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {LOCKER_SKINS.map((skin) => (
                    <button
                      key={skin.id}
                      type="button"
                      aria-label={`Equip ${skin.name}`}
                      onClick={() => equipOutfit(skin)}
                      className={`group relative aspect-square overflow-hidden rounded-sm border ${
                        skin.id === outfit.id
                          ? 'border-white ring-2 ring-white/80'
                          : 'border-white/20 hover:border-white/75'
                      }`}
                    >
                      <OutfitIcon outfit={skin} className="transition-transform group-hover:scale-105" />
                      <span className="absolute inset-x-0 bottom-0 truncate bg-black/65 px-1 py-1 text-left text-[9px] font-bold uppercase text-white">
                        {skin.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : categoryItems ? (
          <section aria-label={`${category.toLowerCase()} locker`} className="max-w-[390px]">
            <h1 className="font-display text-3xl font-black italic uppercase leading-none tracking-tight text-white lg:text-4xl">
              {category.toLowerCase()}
            </h1>
            <p className="mt-1 text-xs font-extrabold uppercase tracking-[0.18em] text-sky-200/90">
              Collection
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {categoryItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNotify?.(`Previewing ${item.name}`)}
                    className="relative flex aspect-square flex-col items-center justify-center gap-2 overflow-hidden rounded-md border border-white/20 bg-[#3a6ea5]/45 p-2 text-white/85 transition hover:border-white/60"
                  >
                    <Icon className="h-7 w-7" />
                    <span className="text-center text-[10px] font-bold uppercase tracking-wider">
                      {item.name}
                    </span>
                    <span className={`absolute inset-x-0 bottom-0 h-1 ${RARITY_TREATMENTS[item.rarity].bar}`} />
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section
            aria-label={`${category.toLowerCase()} coming soon`}
            className="max-w-[390px] rounded-md border border-white/15 bg-[#12366b]/45 px-5 py-4"
          >
            <h1 className="font-display text-3xl font-black italic uppercase leading-none text-white">
              {category.toLowerCase()}
            </h1>
            <p className="mt-2 text-xs font-bold uppercase tracking-[0.12em] text-sky-100/70">
              This locker category is coming soon.
            </p>
          </section>
        )}
      </main>

      {category === 'CHARACTER' && (
        <aside
          aria-label="Equipped outfit details"
          className="pointer-events-none fixed bottom-6 right-4 z-30 max-w-xs text-right text-white sm:right-6"
        >
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span
              className={`rounded-sm px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                RARITY_TREATMENTS[outfit.rarity].badge
              }`}
            >
              {getSeriesLabel(outfit)}
            </span>
            <span className="text-[10px] font-bold uppercase italic tracking-[0.12em] text-white/75">
              Outfit - Fortnite Style
            </span>
          </div>
          <h2 className="mt-1 font-display text-3xl font-black italic uppercase leading-[0.95] drop-shadow-[0_3px_14px_rgba(0,0,0,0.7)] lg:text-5xl">
            {outfit.name}
          </h2>
          <p className="mt-2 text-[11px] font-semibold text-white/90">
            This item is usable in:
          </p>
          <div className="mt-1 flex flex-wrap justify-end gap-1">
            {['Battle Royale', 'Fortnite Festival', 'Rocket Racing'].map((mode) => (
              <span
                key={mode}
                className="rounded-sm bg-slate-950/55 px-1.5 py-0.5 text-[9px] font-semibold text-white/90"
              >
                {mode}
              </span>
            ))}
          </div>
        </aside>
      )}
    </motion.div>
  );
};

export default LockerView;
