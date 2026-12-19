export type WallColor = 'Red' | 'Blue' | 'Gold';
export type RoofStyle = 'Pitched' | 'Flat' | 'Dome';
export type WindowStyle = 'Round' | 'Twin' | 'Wide';
export type FeatureKey = 'Wall' | 'Roof' | 'Window';
export type Difficulty = 'normal' | 'expert';

export interface HouseSpec {
  readonly id: string;
  readonly wall: WallColor;
  readonly roof: RoofStyle;
  readonly window: WindowStyle;
}

export interface LotHouse extends HouseSpec {
  readonly lot: number;
}

export const WALL_COLORS: readonly WallColor[] = ['Red', 'Blue', 'Gold'];
export const ROOF_STYLES: readonly RoofStyle[] = ['Pitched', 'Flat', 'Dome'];
export const WINDOW_STYLES: readonly WindowStyle[] = ['Round', 'Twin', 'Wide'];
export const FEATURE_KEYS: readonly FeatureKey[] = ['Wall', 'Roof', 'Window'];
export const DIFFICULTIES: readonly Difficulty[] = ['normal', 'expert'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  normal: 'Normal',
  expert: 'Expert',
};

export const HOUSE_CATALOG: readonly HouseSpec[] = WALL_COLORS.flatMap((wall) =>
  ROOF_STYLES.flatMap((roof) =>
    WINDOW_STYLES.map((windowStyle) => ({
      id: `${wall.toLowerCase()}-${roof.toLowerCase()}-${windowStyle.toLowerCase()}`,
      wall,
      roof,
      window: windowStyle,
    })),
  ),
);

export function getFeatureValue(house: HouseSpec, feature: FeatureKey): string {
  switch (feature) {
    case 'Wall':
      return house.wall;
    case 'Roof':
      return house.roof;
    case 'Window':
      return house.window;
  }
}

export function describeHouse(house: HouseSpec): string {
  return `${house.wall} wall, ${house.roof} roof, ${house.window} window`;
}
