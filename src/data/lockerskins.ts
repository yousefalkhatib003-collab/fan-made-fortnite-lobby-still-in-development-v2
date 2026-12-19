export type OutfitId =
  | 'renegade-raider'
  | 'psycho-bandit'
  | 'deadpool'
  | 'leon-s-kennedy'
  | 'midas'
  | 'jonesy-the-secondst';
export type OutfitRarity =
  | 'common'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'icon'
  | 'gaming-legends';

export interface LockerSkin {
  id: OutfitId;
  name: string;
  rarity: OutfitRarity;
  modelUrl: string;
  iconUrl: string | null;
  targetHeight: number;
  groundOffsetY: number;
  idlePose?: 'procedural';
}

export const LOCKER_SKINS: readonly LockerSkin[] = [
  {
    id: 'renegade-raider',
    name: 'Renegade Raider',
    rarity: 'rare',
    modelUrl: '/models/renegade%20raider.glb',
    iconUrl: '/images/renegade%20raider.jpg',
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'psycho-bandit',
    name: 'Psycho Bandit',
    rarity: 'epic',
    modelUrl: '/models/psyco%20bandit.glb',
    iconUrl: '/images/psyco%20bandit%20icon.jpg',
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'deadpool',
    name: 'Deadpool',
    rarity: 'epic',
    modelUrl: '/models/deadpool_fortnite_skin.glb',
    iconUrl: '/images/deadpool.jpg',
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'leon-s-kennedy',
    name: 'Leon S. Kennedy',
    rarity: 'gaming-legends',
    modelUrl: '/models/leon_s._kennedy_-_fortnite_skin.glb',
    iconUrl: '/images/leon.jpg',
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'midas',
    name: 'Midas',
    rarity: 'legendary',
    modelUrl: '/models/midas_fortnite_skin.glb',
    iconUrl: '/images/midas.jpg',
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'jonesy-the-secondst',
    name: 'Jonesy The Secondst',
    rarity: 'common',
    modelUrl: '/models/jonesy_the_secondst_-_fortnite_skin.glb',
    iconUrl: '/images/jonesy.jpg',
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
];

export const DEFAULT_OUTFIT_ID: OutfitId = 'renegade-raider';
export const OUTFIT_STORAGE_KEY = 'fortnite-lobby-outfit';

export function getLockerSkin(id: string | null | undefined): LockerSkin {
  return LOCKER_SKINS.find((skin) => skin.id === id) ?? LOCKER_SKINS[0];
}
