import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Backpack,
  Check,
  ChevronDown,
  Pickaxe,
  Search,
  Shirt,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { LOCKER_SKINS, type LockerSkin, type OutfitId, type OutfitRarity } from '../data/lockerskins';

export type PickerCategory =
  | 'outfit'
  | 'backBling'
  | 'pickaxe'
  | 'glider'
  | 'contrail'
  | 'emotes';

type PickerSort = 'rarity' | 'name' | 'owned';

interface PickerCatalogItem {
  id: string;
  name: string;
  rarity: OutfitRarity;
  icon: React.ComponentType<{ className?: string }>;
}

interface PickerItem extends PickerCatalogItem {
  outfit?: LockerSkin;
  owned: boolean;
}

interface LockerOutfitPickerProps {
  activeCategory: PickerCategory;
  outfit: LockerSkin | null;
  savedCharacterIds: OutfitId[];
  onCategoryChange: (category: PickerCategory) => void;
  onOutfitChange: (outfit: LockerSkin | null) => void;
  onNotify?: (message: string) => void;
  onBack: () => void;
}

const PICKER_CATEGORIES: Array<{ id: PickerCategory; label: string }> = [
  { id: 'outfit', label: 'Outfit' },
  { id: 'backBling', label: 'Back Bling' },
  { id: 'pickaxe', label: 'Pickaxe' },
  { id: 'glider', label: 'Glider' },
  { id: 'contrail', label: 'Contrails' },
  { id: 'emotes', label: 'Emotes' },
];

const PICKER_CATALOG: Record<Exclude<PickerCategory, 'outfit'>, PickerCatalogItem[]> = {
  backBling: [
    { id: 'rift-rock', name: 'Rift Rock', rarity: 'rare', icon: Backpack },
    { id: 'dark-wings', name: 'Dark Wings', rarity: 'epic', icon: Sparkles },
    { id: 'iron-cage', name: 'Iron Cage', rarity: 'legendary', icon: Backpack },
    { id: 'trail-pack', name: 'Trail Pack', rarity: 'common', icon: Backpack },
  ],
  pickaxe: [
    { id: 'default-pickaxe', name: 'Default Pickaxe', rarity: 'common', icon: Pickaxe },
    { id: 'harvesting-tool', name: 'Harvesting Tool', rarity: 'rare', icon: Pickaxe },
    { id: 'storm-smasher', name: 'Storm Smasher', rarity: 'epic', icon: Pickaxe },
    { id: 'golden-striker', name: 'Golden Striker', rarity: 'legendary', icon: Pickaxe },
  ],
  glider: [
    { id: 'downshift', name: 'Downshift', rarity: 'common', icon: Wind },
    { id: 'deep-space', name: 'Deep Space Lander', rarity: 'rare', icon: Wind },
    { id: 'storm-sail', name: 'Storm Sail', rarity: 'epic', icon: Sparkles },
    { id: 'victory-wings', name: 'Victory Wings', rarity: 'legendary', icon: Wind },
  ],
  contrail: [
    { id: 'spectral-essence', name: 'Spectral Essence', rarity: 'rare', icon: Sparkles },
    { id: 'bubbles', name: 'Bubbles', rarity: 'common', icon: Sparkles },
    { id: 'pixel-trail', name: 'Pixel Trail', rarity: 'epic', icon: Check },
    { id: 'wind-stream', name: 'Wind Stream', rarity: 'common', icon: Wind },
  ],
  emotes: [
    { id: 'dance-moves', name: 'Dance Moves', rarity: 'common', icon: Smile },
    { id: 'victory-spin', name: 'Victory Spin', rarity: 'rare', icon: Sparkles },
    { id: 'wave-check', name: 'Wave Check', rarity: 'epic', icon: Shirt },
    { id: 'salute', name: 'Salute', rarity: 'common', icon: Check },
  ],
};

const OUTFIT_DETAILS: Record<OutfitId, { description: string; introduced: string }> = {
  'renegade-raider': {
    description: 'A familiar face from the earliest days of the island.',
    introduced: 'Chapter 1, Season 1',
  },
  'psycho-bandit': {
    description: 'A chaotic vault hunter joins the fight.',
    introduced: 'Chapter 1, Season X',
  },
  deadpool: {
    description: 'The Merc with a Mouth drops into the Battle Bus.',
    introduced: 'Chapter 2, Season 2',
  },
  'leon-s-kennedy': {
    description: 'A rookie cop turned survival expert.',
    introduced: 'Chapter 4, Season 2',
  },
  midas: {
    description: 'Everything he touches turns to gold.',
    introduced: 'Chapter 2, Season 2',
  },
  'jonesy-the-secondst': {
    description: 'A classic recruit ready for the next drop.',
    introduced: 'Chapter 1, Season 1',
  },
};

const RARITY_ORDER: Record<OutfitRarity, number> = {
  icon: 0,
  'gaming-legends': 1,
  legendary: 2,
  epic: 3,
  rare: 4,
  common: 5,
};

const RARITY_BARS: Record<OutfitRarity, string> = {
  common: 'bg-slate-300',
  rare: 'bg-sky-400',
  epic: 'bg-purple-400',
  legendary: 'bg-amber-400',
  icon: 'bg-cyan-300',
  'gaming-legends': 'bg-fuchsia-400',
};

const MODE_CHIPS = ['Battle Royale', 'Fortnite Festival', 'Rocket Racing'];

export const LockerOutfitPicker: React.FC<LockerOutfitPickerProps> = ({
  activeCategory,
  outfit,
  savedCharacterIds,
  onCategoryChange,
  onOutfitChange,
  onNotify,
  onBack,
}) => {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<PickerSort>('rarity');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Partial<Record<PickerCategory, string | null>>>(
    () => ({ outfit: outfit?.id ?? null })
  );

  useEffect(() => {
    setSelectedIds((current) => ({ ...current, outfit: outfit?.id ?? null }));
  }, [outfit?.id]);

  useEffect(() => {
    setSearch('');
    setSortMenuOpen(false);
  }, [activeCategory]);

  const currentCategoryIndex = PICKER_CATEGORIES.findIndex(({ id }) => id === activeCategory);
  const moveCategory = (direction: -1 | 1) => {
    const nextIndex =
      (currentCategoryIndex + direction + PICKER_CATEGORIES.length) % PICKER_CATEGORIES.length;
    onCategoryChange(PICKER_CATEGORIES[nextIndex].id);
  };

  const items: PickerItem[] =
    activeCategory === 'outfit'
      ? LOCKER_SKINS.map((skin) => ({
          id: skin.id,
          name: skin.name,
          rarity: skin.rarity,
          icon: Shirt,
          outfit: skin,
          owned: savedCharacterIds.includes(skin.id) || outfit?.id === skin.id,
        }))
      : PICKER_CATALOG[activeCategory].map((item) => ({
          ...item,
          owned: selectedIds[activeCategory] === item.id,
        }));

  const filteredItems = items
    .filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((left, right) => {
      if (sort === 'name') return left.name.localeCompare(right.name);
      if (sort === 'owned' && left.owned !== right.owned) return left.owned ? -1 : 1;
      if (sort === 'rarity' && left.rarity !== right.rarity) {
        return RARITY_ORDER[left.rarity] - RARITY_ORDER[right.rarity];
      }
      return left.name.localeCompare(right.name);
    });

  const clearSelection = () => {
    setSelectedIds((current) => ({ ...current, [activeCategory]: null }));
    if (activeCategory === 'outfit') {
      onOutfitChange(null);
    } else {
      onNotify?.(`Cleared ${PICKER_CATEGORIES[currentCategoryIndex].label}`);
    }
  };

  const selectItem = (item: PickerItem) => {
    setSelectedIds((current) => ({ ...current, [activeCategory]: item.id }));
    if (item.outfit) {
      onOutfitChange(item.outfit);
    } else {
      onNotify?.(`Equipped ${item.name}`);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="pointer-events-none absolute left-4 top-3 font-display text-2xl font-black italic uppercase leading-none text-white drop-shadow-lg sm:left-6 sm:top-5 sm:text-3xl">
        Fortnite
      </div>

      <aside
        aria-label="Picker outfit details"
        className="pointer-events-none absolute bottom-20 left-4 z-10 max-w-[43%] text-left text-white sm:bottom-8 sm:left-7 sm:max-w-[42%]"
      >
        <p className="text-[9px] font-extrabold uppercase italic tracking-[0.16em] text-sky-100/85 sm:text-[11px]">
          Outfit - Fortnite Style
        </p>
        <h2 className="mt-1 font-display text-2xl font-black italic uppercase leading-[0.95] drop-shadow-[0_3px_12px_rgba(0,0,0,0.65)] sm:text-4xl">
          {outfit?.name ?? 'No Outfit Selected'}
        </h2>
        <p className="mt-1 max-w-[420px] text-[10px] font-semibold leading-snug text-white/90 sm:text-xs">
          {outfit
            ? OUTFIT_DETAILS[outfit.id].description
            : 'Choose an outfit from your locker collection.'}
        </p>
        {outfit && (
          <p className="mt-0.5 text-[9px] font-medium text-white/75 sm:text-[11px]">
            Introduced in {OUTFIT_DETAILS[outfit.id].introduced}
          </p>
        )}
        <p className="mt-2 text-[9px] font-bold text-white/90 sm:text-[11px]">
          This item is usable in:
        </p>
        <div className="mt-1 flex flex-wrap gap-1">
          {MODE_CHIPS.map((mode) => (
            <span
              key={mode}
              className="rounded-full border border-white/25 bg-[#061a3a]/55 px-1.5 py-0.5 text-[8px] font-semibold text-white sm:px-2 sm:text-[9px]"
            >
              {mode}
            </span>
          ))}
        </div>
      </aside>

      <section
        aria-label="Locker item picker"
        className="pointer-events-auto absolute bottom-[76px] left-[49%] right-3 top-3 flex min-h-0 flex-col sm:bottom-[84px] sm:right-6 sm:top-5"
      >
        <h1 className="font-display text-3xl font-black italic uppercase leading-none tracking-tight text-white sm:text-4xl">
          Character
        </h1>

        <div className="mt-1.5 flex min-w-0 items-center gap-1">
          <button
            type="button"
            aria-label="Previous picker category"
            onClick={() => moveCategory(-1)}
            className="flex h-7 w-5 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <nav
            aria-label="Picker categories"
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar"
          >
            {PICKER_CATEGORIES.map((category) => {
              const active = category.id === activeCategory;
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onCategoryChange(category.id)}
                  className={`shrink-0 rounded-full px-2 py-1 text-[8px] font-black uppercase tracking-wide transition-colors sm:px-3 sm:text-[10px] ${
                    active
                      ? 'bg-[#c5dcf7] text-[#08172b]'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            aria-label="Next picker category"
            onClick={() => moveCategory(1)}
            className="flex h-7 w-5 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mt-2 flex items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/70" />
            <input
              type="search"
              aria-label={`Search ${PICKER_CATEGORIES[currentCategoryIndex].label}`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search"
              className="h-8 w-full rounded-full border border-white/15 bg-white/15 py-1 pl-9 pr-3 text-[10px] font-semibold text-white outline-none placeholder:text-white/70 focus:border-white/55 focus:bg-white/20 sm:h-9 sm:text-xs"
            />
          </label>
          <div className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={sortMenuOpen}
              onClick={() => setSortMenuOpen((open) => !open)}
              className="flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-[#061a3a]/40 px-2.5 text-[8px] font-black uppercase tracking-wide text-white transition-colors hover:bg-white/20 sm:h-9 sm:px-3 sm:text-[10px]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Sort Filter
              <ChevronDown className="h-3 w-3" />
            </button>
            {sortMenuOpen && (
              <div
                role="menu"
                aria-label="Sort picker items"
                className="absolute right-0 top-full z-30 mt-1 min-w-28 rounded-lg border border-white/15 bg-[#071936]/95 p-1 shadow-xl backdrop-blur-md"
              >
                {(['rarity', 'name', 'owned'] as const).map((sortOption) => (
                  <button
                    key={sortOption}
                    type="button"
                    role="menuitemradio"
                    aria-checked={sort === sortOption}
                    onClick={() => {
                      setSort(sortOption);
                      setSortMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[9px] font-bold uppercase text-white ${
                      sort === sortOption ? 'bg-white/20' : 'hover:bg-white/10'
                    }`}
                  >
                    {sortOption}
                    {sort === sortOption && <Check className="h-3 w-3" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          aria-label={`${filteredItems.length} ${PICKER_CATEGORIES[currentCategoryIndex].label} items`}
          className="mt-2 min-h-0 flex-1 overflow-y-auto pb-2 pr-1 no-scrollbar"
        >
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5 lg:grid-cols-6 lg:gap-3">
            <button
              type="button"
              aria-label={`Clear ${PICKER_CATEGORIES[currentCategoryIndex].label} selection`}
              aria-pressed={selectedIds[activeCategory] === null}
              onClick={clearSelection}
              className={`relative aspect-square overflow-hidden rounded-xl border border-white/25 bg-[#6ea8e5]/60 text-white transition hover:border-white/70 hover:bg-[#82b8ed]/75 ${
                selectedIds[activeCategory] === null ? 'ring-2 ring-[#e5ff00]' : ''
              }`}
            >
              <X className="mx-auto h-7 w-7 sm:h-9 sm:w-9" strokeWidth={2.2} />
            </button>
            {filteredItems.map((item) => {
              const Icon = item.icon;
              const selected = selectedIds[activeCategory] === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Select ${item.name}`}
                  aria-pressed={selected}
                  onClick={() => selectItem(item)}
                  className={`group relative aspect-square overflow-hidden rounded-xl border border-white/20 bg-[#2b6cb0]/55 text-white transition ${
                    selected
                      ? 'border-[#e5ff00] ring-2 ring-[#e5ff00]'
                      : 'hover:border-white/70'
                  }`}
                >
                  {item.outfit?.iconUrl ? (
                    <img
                      src={item.outfit.iconUrl}
                      alt=""
                      className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                      draggable={false}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-white/10 to-[#071936]/35">
                      <Icon className="h-8 w-8 drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] sm:h-10 sm:w-10" />
                    </div>
                  )}
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-[#061a3a]/95 to-[#061a3a]/10 px-1 pb-1 pt-3 text-left text-[7px] font-black uppercase text-white sm:text-[9px]">
                    {item.name}
                  </span>
                  <span className={`absolute inset-x-0 bottom-0 h-1 ${RARITY_BARS[item.rarity]}`} />
                </button>
              );
            })}
          </div>
          {filteredItems.length === 0 && (
            <p className="mt-4 rounded-lg bg-[#071936]/45 px-3 py-2 text-center text-xs font-semibold text-white/80">
              No items match “{search}”.
            </p>
          )}
        </div>
      </section>

      <div className="pointer-events-auto absolute bottom-3 right-4 z-20 flex items-center gap-2 sm:bottom-5 sm:right-6">
        <button
          type="button"
          disabled
          title="No outfit styles are available"
          className="rounded-full border border-white/15 bg-white/15 px-5 py-1.5 text-[10px] font-black uppercase text-white/50"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={onBack}
          className="rounded-full bg-[#c5dcf7] px-5 py-1.5 text-[10px] font-black uppercase text-[#08172b] transition-colors hover:bg-white"
        >
          Back
        </button>
      </div>
    </div>
  );
};
