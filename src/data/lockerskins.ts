import { publicAssetUrl } from '../utils/publicAssetUrl';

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
  /** Optional per-skin correction added after scaled Box3 floor alignment. */
  groundOffsetY: number;
  idlePose?: 'procedural';
}

export const LOCKER_SKINS: readonly LockerSkin[] = [
  {
    id: 'renegade-raider',
    name: 'Renegade Raider',
    rarity: 'rare',
    modelUrl: publicAssetUrl('models/renegade raider.glb'),
    iconUrl: publicAssetUrl('images/renegade raider.jpg'),
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'psycho-bandit',
    name: 'Psycho Bandit',
    rarity: 'epic',
    modelUrl: publicAssetUrl('models/psyco bandit.glb'),
    iconUrl: publicAssetUrl('images/psyco bandit icon.jpg'),
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'deadpool',
    name: 'Deadpool',
    rarity: 'epic',
    modelUrl: publicAssetUrl('models/deadpool_fortnite_skin.glb'),
    iconUrl: publicAssetUrl('images/deadpool.jpg'),
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'leon-s-kennedy',
    name: 'Leon S. Kennedy',
    rarity: 'gaming-legends',
    modelUrl: publicAssetUrl('models/leon_s._kennedy_-_fortnite_skin.glb'),
    iconUrl: publicAssetUrl('images/leon.jpg'),
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'midas',
    name: 'Midas',
    rarity: 'legendary',
    modelUrl: publicAssetUrl('models/midas_fortnite_skin.glb'),
    iconUrl: publicAssetUrl('images/midas.jpg'),
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
  {
    id: 'jonesy-the-secondst',
    name: 'Jonesy The Secondst',
    rarity: 'common',
    modelUrl: publicAssetUrl('models/jonesy_the_secondst_-_fortnite_skin.glb'),
    iconUrl: publicAssetUrl('images/jonesy.jpg'),
    targetHeight: 1.9,
    groundOffsetY: 0,
  },
];

export const DEFAULT_OUTFIT_ID: OutfitId = 'renegade-raider';
export const OUTFIT_STORAGE_KEY = 'fortnite-lobby-outfit';

export function getLockerSkin(id: string | null | undefined): LockerSkin {
  return LOCKER_SKINS.find((skin) => skin.id === id) ?? LOCKER_SKINS[0];
}
