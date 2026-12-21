import {
  FEATURE_KEYS,
  getFeatureValue,
  type FeatureKey,
  type HouseSpec,
  type LotHouse,
} from './catalog';

export type LotPath = readonly [number, number, number, number];
export type StepFeatures = readonly [FeatureKey, FeatureKey, FeatureKey];

export interface ValidPath {
  readonly key: string;
  readonly lots: LotPath;
  readonly features: StepFeatures;
}

export type ValidationResult =
  | {
      readonly status: 'valid';
      readonly key: string;
      readonly canonicalLots: LotPath;
      readonly submittedFeatures: StepFeatures;
      readonly canonicalFeatures: StepFeatures;
      readonly message: string;
    }
  | {
      readonly status: 'duplicate';
      readonly key: string;
      readonly canonicalLots: LotPath;
      readonly message: 'Already found';
    }
  | {
      readonly status: 'invalid';
      readonly failedStep: 1 | 2 | 3;
      readonly message: string;
    };

export function diffFeatures(a: HouseSpec, b: HouseSpec): FeatureKey[] {
  const diffs: FeatureKey[] = [];
  for (const feature of FEATURE_KEYS) {
    if (getFeatureValue(a, feature) !== getFeatureValue(b, feature)) {
      diffs.push(feature);
    }
  }
  return diffs;
}

/**
 * Returns true iff two lots (1..9 on the 3x3 block) share a cardinal border
 * (up, down, left, or right — no diagonals).
 */
export function areLotsAdjacent(lotA: number, lotB: number): boolean {
  const idxA = lotA - 1;
  const idxB = lotB - 1;
  const rowA = Math.floor(idxA / 3);
  const colA = idxA % 3;
  const rowB = Math.floor(idxB / 3);
  const colB = idxB % 3;
  return Math.abs(rowA - rowB) + Math.abs(colA - colB) === 1;
}

export function getAdjacentLots(lot: number): number[] {
  const idx = lot - 1;
  const row = Math.floor(idx / 3);
  const col = idx % 3;
  const neighbors: number[] = [];
  if (row > 0) neighbors.push((row - 1) * 3 + col + 1);
  if (row < 2) neighbors.push((row + 1) * 3 + col + 1);
  if (col > 0) neighbors.push(row * 3 + (col - 1) + 1);
  if (col < 2) neighbors.push(row * 3 + (col + 1) + 1);
  return neighbors;
}

export function canonicalizeLots(lots: LotPath): LotPath {
  if (lots[0] > lots[3]) {
    return [lots[3], lots[2], lots[1], lots[0]];
  }
  return [lots[0], lots[1], lots[2], lots[3]];
}

export function pathKey(lots: LotPath): string {
  return `${lots[0]}-${lots[1]}-${lots[2]}-${lots[3]}`;
}

export function compareLotPaths(a: LotPath, b: LotPath): number {
  for (let i = 0; i < 4; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/**
 * Finds every unique undirected 4-house orthogonal path on the 3x3 block
 * in canonical order (lot(H1) < lot(H4)), sorted lexicographically by lot numbers.
 */
export function findAllValidPaths(houses: readonly LotHouse[]): ValidPath[] {
  const results: ValidPath[] = [];
  const n = houses.length;

  // Precompute orthogonal single-feature adjacency
  const singleDiff: (FeatureKey | null)[][] = Array.from({ length: n }, () =>
    Array<FeatureKey | null>(n).fill(null),
  );
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (!areLotsAdjacent(houses[i].lot, houses[j].lot)) continue;
      const d = diffFeatures(houses[i], houses[j]);
      if (d.length === 1) {
        singleDiff[i][j] = d[0];
        singleDiff[j][i] = d[0];
      }
    }
  }

  for (let i1 = 0; i1 < n; i1 += 1) {
    const h1 = houses[i1];
    for (let i2 = 0; i2 < n; i2 += 1) {
      const f1 = singleDiff[i1][i2];
      if (!f1) continue;
      for (let i3 = 0; i3 < n; i3 += 1) {
        if (i3 === i1) continue;
        const f2 = singleDiff[i2][i3];
        if (!f2 || f2 === f1) continue;
        for (let i4 = 0; i4 < n; i4 += 1) {
          if (i4 === i1 || i4 === i2 || houses[i4].lot <= h1.lot) continue;
          const f3 = singleDiff[i3][i4];
          if (!f3 || f3 === f1 || f3 === f2) continue;

          const lots: LotPath = [
            h1.lot,
            houses[i2].lot,
            houses[i3].lot,
            houses[i4].lot,
          ];
          results.push({
            key: pathKey(lots),
            lots,
            features: [f1, f2, f3],
          });
        }
      }
    }
  }

  results.sort((a, b) => compareLotPaths(a.lots, b.lots));
  return results;
}

export function maxPathsPerEndpointPair(paths: readonly ValidPath[]): number {
  const counts = new Map<string, number>();
  let maxCount = 0;
  for (const path of paths) {
    const pairKey = `${path.lots[0]}-${path.lots[3]}`;
    const next = (counts.get(pairKey) ?? 0) + 1;
    counts.set(pairKey, next);
    if (next > maxCount) maxCount = next;
  }
  return maxCount;
}

/**
 * Checks whether the block contains at least one orthogonal 3-house sequence
 * A -> B -> C where step 1 and step 2 each change a different single feature,
 * and no orthogonal neighbor of A or C extends the sequence by the third feature.
 */
export function hasUnextendableThreeHouseSequence(
  houses: readonly LotHouse[],
): boolean {
  const n = houses.length;
  const singleDiff: (FeatureKey | null)[][] = Array.from({ length: n }, () =>
    Array<FeatureKey | null>(n).fill(null),
  );

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (!areLotsAdjacent(houses[i].lot, houses[j].lot)) continue;
      const d = diffFeatures(houses[i], houses[j]);
      if (d.length === 1) {
        singleDiff[i][j] = d[0];
        singleDiff[j][i] = d[0];
      }
    }
  }

  for (let a = 0; a < n; a += 1) {
    for (let b = 0; b < n; b += 1) {
      const f1 = singleDiff[a][b];
      if (!f1) continue;
      for (let c = a + 1; c < n; c += 1) {
        if (c === b) continue;
        const f2 = singleDiff[b][c];
        if (!f2 || f2 === f1) continue;

        const remaining = FEATURE_KEYS.find((k) => k !== f1 && k !== f2)!;
        let extendable = false;
        for (let x = 0; x < n; x += 1) {
          if (x === a || x === b || x === c) continue;
          if (singleDiff[a][x] === remaining || singleDiff[c][x] === remaining) {
            extendable = true;
            break;
          }
        }
        if (!extendable) return true;
      }
    }
  }

  return false;
}

/** Shared by live Easy feedback and the final four-house check. */
export function inspectSelection(
  houses: readonly LotHouse[],
  selectedLots: readonly number[],
): Extract<ValidationResult, { status: 'invalid' }> | { status: 'valid'; steps: FeatureKey[] } {
  if (selectedLots.length > 4) throw new Error('Select at most four houses');
  const byLot = new Map<number, LotHouse>(houses.map((h) => [h.lot, h]));
  const seq = selectedLots.map((lot) => {
    const house = byLot.get(lot);
    if (!house) {
      throw new Error(`Invalid lot number: ${lot}`);
    }
    return house;
  });

  const used = new Set<FeatureKey>();
  const steps: FeatureKey[] = [];

  for (let i = 0; i < seq.length - 1; i += 1) {
    const stepNum = (i + 1) as 1 | 2 | 3;

    if (!areLotsAdjacent(seq[i].lot, seq[i + 1].lot)) {
      return {
        status: 'invalid',
        failedStep: stepNum,
        message: `Step ${stepNum} is not adjacent`,
      };
    }

    const diffs = diffFeatures(seq[i], seq[i + 1]);

    if (diffs.length !== 1) {
      return {
        status: 'invalid',
        failedStep: stepNum,
        message: `Step ${stepNum} changes ${diffs.length} features`,
      };
    }

    const feature = diffs[0];
    if (used.has(feature)) {
      return {
        status: 'invalid',
        failedStep: stepNum,
        message: `Step ${stepNum} changes ${feature} again`,
      };
    }

    used.add(feature);
    steps.push(feature);
  }

  return { status: 'valid', steps };
}

export function validateSubmission(
  houses: readonly LotHouse[],
  selectedLots: LotPath,
  foundPathKeys: ReadonlySet<string>,
): ValidationResult {
  const inspection = inspectSelection(houses, selectedLots);
  if (inspection.status === 'invalid') return inspection;
  const { steps } = inspection;
  const reversed = selectedLots[0] > selectedLots[3];
  const canonicalLots = canonicalizeLots(selectedLots);
  const key = pathKey(canonicalLots);

  if (foundPathKeys.has(key)) {
    return {
      status: 'duplicate',
      key,
      canonicalLots,
      message: 'Already found',
    };
  }

  const submittedFeatures: StepFeatures = [steps[0], steps[1], steps[2]];
  const canonicalFeatures: StepFeatures = reversed
    ? [steps[2], steps[1], steps[0]]
    : submittedFeatures;

  return {
    status: 'valid',
    key,
    canonicalLots,
    submittedFeatures,
    canonicalFeatures,
    message: `${submittedFeatures[0]} -> ${submittedFeatures[1]} -> ${submittedFeatures[2]}`,
  };
}
