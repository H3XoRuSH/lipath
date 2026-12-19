import {
  DIFFICULTIES,
  HOUSE_CATALOG,
  type Difficulty,
  type HouseSpec,
  type LotHouse,
} from './catalog';
import { createBlockRng } from './prng';
import {
  diffFeatures,
  findAllValidPaths,
  getAdjacentLots,
  hasUnextendableThreeHouseSequence,
  maxPathsPerEndpointPair,
  type ValidPath,
} from './solver';

export interface GeneratedBlock {
  readonly dateKey: string;
  readonly difficulty: Difficulty;
  readonly houses: readonly LotHouse[];
  readonly validPaths: readonly ValidPath[];
  readonly isZeroPathBlock: boolean;
}

const MAX_ATTEMPTS = 10_000;
const EXPERT_ZERO_PATH_CHANCE = 0.05;
const MAX_PATHS_PER_ENDPOINT = 2;
const NORMAL_EDGE_BIAS = 0.75;
const EXPERT_EDGE_BIAS = 0.9;

/**
 * Builds a 9-house 3x3 block by growing outward from a seeded starting lot.
 * Each frontier lot picks an unused house differing by 1 feature from a random
 * placed cardinal neighbor with probability edgeBias.
 */
function drawNeighborBiasedBlock(
  rng: () => number,
  edgeBias: number,
): LotHouse[] {
  const grid: (HouseSpec | null)[] = Array<HouseSpec | null>(9).fill(null);
  const used = new Set<number>();

  const startIndex = Math.floor(rng() * 9);
  const firstCatalogIdx = Math.floor(rng() * HOUSE_CATALOG.length);
  grid[startIndex] = HOUSE_CATALOG[firstCatalogIdx];
  used.add(firstCatalogIdx);

  let placedCount = 1;
  while (placedCount < 9) {
    const frontier: number[] = [];
    for (let idx = 0; idx < 9; idx += 1) {
      if (grid[idx] !== null) continue;
      const hasPlacedNeighbor = getAdjacentLots(idx + 1).some(
        (lot) => grid[lot - 1] !== null,
      );
      if (hasPlacedNeighbor) frontier.push(idx);
    }

    const cellIdx = frontier[Math.floor(rng() * frontier.length)];
    const placedNeighbors = getAdjacentLots(cellIdx + 1)
      .map((lot) => grid[lot - 1])
      .filter((h): h is HouseSpec => h !== null);

    let chosenIdx = -1;
    if (rng() < edgeBias) {
      const anchor =
        placedNeighbors[Math.floor(rng() * placedNeighbors.length)];
      const singleDiffCandidates: number[] = [];
      for (let k = 0; k < HOUSE_CATALOG.length; k += 1) {
        if (!used.has(k) && diffFeatures(HOUSE_CATALOG[k], anchor).length === 1) {
          singleDiffCandidates.push(k);
        }
      }
      if (singleDiffCandidates.length > 0) {
        chosenIdx =
          singleDiffCandidates[
            Math.floor(rng() * singleDiffCandidates.length)
          ];
      }
    }

    if (chosenIdx === -1) {
      const fallbackCandidates: number[] = [];
      for (let k = 0; k < HOUSE_CATALOG.length; k += 1) {
        if (!used.has(k)) fallbackCandidates.push(k);
      }
      chosenIdx =
        fallbackCandidates[Math.floor(rng() * fallbackCandidates.length)];
    }

    grid[cellIdx] = HOUSE_CATALOG[chosenIdx];
    used.add(chosenIdx);
    placedCount += 1;
  }

  return grid.map((house, index) => ({
    ...house!,
    lot: index + 1,
  }));
}

function matchesConstraints(
  difficulty: Difficulty,
  houses: readonly LotHouse[],
  validPaths: readonly ValidPath[],
  targetZeroPath: boolean,
): boolean {
  const count = validPaths.length;

  if (difficulty === 'normal') {
    return (
      count >= 2 &&
      count <= 4 &&
      maxPathsPerEndpointPair(validPaths) <= MAX_PATHS_PER_ENDPOINT
    );
  }

  if (targetZeroPath) {
    return count === 0 && hasUnextendableThreeHouseSequence(houses);
  }

  return (
    count >= 4 &&
    count <= 6 &&
    maxPathsPerEndpointPair(validPaths) <= MAX_PATHS_PER_ENDPOINT &&
    hasUnextendableThreeHouseSequence(houses)
  );
}

export function generateBlock(
  dateKey: string,
  difficulty: Difficulty,
): GeneratedBlock {
  const rng = createBlockRng(dateKey, difficulty);
  const edgeBias =
    difficulty === 'normal' ? NORMAL_EDGE_BIAS : EXPERT_EDGE_BIAS;
  const targetZeroPath =
    difficulty === 'expert' ? rng() < EXPERT_ZERO_PATH_CHANCE : false;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const houses = drawNeighborBiasedBlock(rng, edgeBias);
    const validPaths = findAllValidPaths(houses);

    if (matchesConstraints(difficulty, houses, validPaths, targetZeroPath)) {
      return {
        dateKey,
        difficulty,
        houses,
        validPaths,
        isZeroPathBlock: validPaths.length === 0,
      };
    }
  }

  throw new Error(
    `Failed to generate ${difficulty} block for ${dateKey} within ${MAX_ATTEMPTS} draws.`,
  );
}

export function generateDailySet(
  dateKey: string,
): Record<Difficulty, GeneratedBlock> {
  return DIFFICULTIES.reduce(
    (acc, difficulty) => {
      acc[difficulty] = generateBlock(dateKey, difficulty);
      return acc;
    },
    {} as Record<Difficulty, GeneratedBlock>,
  );
}
