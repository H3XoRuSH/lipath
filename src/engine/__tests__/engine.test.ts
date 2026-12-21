import { describe, expect, it } from 'vitest';
import { HOUSE_CATALOG, type LotHouse } from '../catalog';
import { generateBlock, generateDailySet } from '../generator';
import { fnv1a32, getManilaDateKey, mulberry32 } from '../prng';
import {
  areLotsAdjacent,
  canonicalizeLots,
  findAllValidPaths,
  hasUnextendableThreeHouseSequence,
  inspectSelection,
  maxPathsPerEndpointPair,
  pathKey,
  validateSubmission,
} from '../solver';
import { buildShareText } from '../../state/share';
import { createEmptyDailyProgress } from '../../state/storage';

describe('House catalog', () => {
  it('contains 27 unique houses across Wall x Roof x Window', () => {
    expect(HOUSE_CATALOG).toHaveLength(27);
    const ids = new Set(HOUSE_CATALOG.map((h) => h.id));
    expect(ids.size).toBe(27);
  });
});

describe('PRNG and Asia/Manila date key', () => {
  it('derives the PHT (UTC+8) calendar date across UTC midnight boundaries', () => {
    // 2026-12-19 16:30 UTC === 2026-12-20 00:30 PHT
    expect(getManilaDateKey(new Date('2026-12-19T16:30:00Z'))).toBe('2026-12-20');
    // 2026-12-19 15:59 UTC === 2026-12-19 23:59 PHT
    expect(getManilaDateKey(new Date('2026-12-19T15:59:00Z'))).toBe('2026-12-19');
  });

  it('is deterministic for identical seeds', () => {
    const a = mulberry32(fnv1a32('2026-12-19:easy'));
    const b = mulberry32(fnv1a32('2026-12-19:easy'));
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).toEqual(seqB);
  });
});

describe('Validation algorithm and feedback messages', () => {
  // 3x3 reading-order grid:
  // 1 2 3
  // 4 5 6
  // 7 8 9
  const sampleBlock: LotHouse[] = [
    { id: '1', lot: 1, wall: 'Red', roof: 'Pitched', window: 'Round' },
    { id: '2', lot: 2, wall: 'Blue', roof: 'Pitched', window: 'Round' },
    { id: '3', lot: 3, wall: 'Blue', roof: 'Flat', window: 'Round' },
    { id: '4', lot: 4, wall: 'Red', roof: 'Flat', window: 'Twin' },
    { id: '5', lot: 5, wall: 'Gold', roof: 'Pitched', window: 'Round' },
    { id: '6', lot: 6, wall: 'Blue', roof: 'Flat', window: 'Wide' },
    { id: '7', lot: 7, wall: 'Gold', roof: 'Dome', window: 'Twin' },
    { id: '8', lot: 8, wall: 'Red', roof: 'Dome', window: 'Wide' },
    { id: '9', lot: 9, wall: 'Blue', roof: 'Dome', window: 'Twin' },
  ];

  it('accepts a valid 4-house orthogonal path and canonicalizes reversals', () => {
    const found = new Set<string>();
    // 1 -> 2 -> 3 -> 6 is strictly orthogonal (right, right, down)
    const forward = validateSubmission(sampleBlock, [1, 2, 3, 6], found);
    expect(forward.status).toBe('valid');
    if (forward.status === 'valid') {
      expect(forward.canonicalLots).toEqual([1, 2, 3, 6]);
      expect(forward.message).toBe('Wall -> Roof -> Window');
      found.add(forward.key);
    }

    const reversed = validateSubmission(sampleBlock, [6, 3, 2, 1], found);
    expect(reversed.status).toBe('duplicate');
    expect(reversed.message).toBe('Already found');
  });

  it('rejects non-adjacent (diagonal or jumping) steps', () => {
    // 1 -> 5 is diagonal, not cardinally adjacent
    const res = validateSubmission(sampleBlock, [1, 5, 2, 3], new Set());
    expect(res).toEqual({
      status: 'invalid',
      failedStep: 1,
      message: 'Step 1 is not adjacent',
    });
  });

  it('rejects a step changing more than one feature with exact message', () => {
    // 1 -> 4 is orthogonal (down) and changes Roof + Front (2 features)
    const res = validateSubmission(sampleBlock, [1, 4, 5, 6], new Set());
    expect(res).toEqual({
      status: 'invalid',
      failedStep: 1,
      message: 'Step 1 changes 2 features',
    });
  });

  it('rejects reusing a feature with exact message', () => {
    // 1 -> 2 changes Wall, 2 -> 5 is orthogonal (down) and changes Wall again
    const res = validateSubmission(sampleBlock, [1, 2, 5, 6], new Set());
    expect(res).toEqual({
      status: 'invalid',
      failedStep: 2,
      message: 'Step 2 changes Wall again',
    });
  });

  it('tracks partial selections and flags invalid steps before submission', () => {
    expect(inspectSelection(sampleBlock, [1])).toEqual({ status: 'valid', steps: [] });
    expect(inspectSelection(sampleBlock, [1, 2, 3])).toEqual({
      status: 'valid', steps: ['Wall', 'Roof'],
    });
    expect(inspectSelection(sampleBlock, [1, 2, 5])).toMatchObject({
      status: 'invalid', failedStep: 2, message: 'Step 2 changes Wall again',
    });
    expect(inspectSelection(sampleBlock, [1, 4])).toMatchObject({
      status: 'invalid', failedStep: 1, message: 'Step 1 changes 2 features',
    });
  });

  it('canonicalizes higher-start paths by reversing', () => {
    expect(canonicalizeLots([6, 3, 2, 1])).toEqual([1, 2, 3, 6]);
    expect(pathKey(canonicalizeLots([6, 3, 2, 1]))).toBe('1-2-3-6');
  });
});

describe('Block generator constraints', () => {
  it('generates deterministic Easy and Expert sets with strictly orthogonal paths', () => {
    const setA = generateDailySet('2026-12-19');
    const setB = generateDailySet('2026-12-19');
    expect(setA).toEqual(setB);

    const assertAllOrthogonal = (
      paths: readonly { lots: readonly [number, number, number, number] }[],
    ) => {
      for (const p of paths) {
        expect(areLotsAdjacent(p.lots[0], p.lots[1])).toBe(true);
        expect(areLotsAdjacent(p.lots[1], p.lots[2])).toBe(true);
        expect(areLotsAdjacent(p.lots[2], p.lots[3])).toBe(true);
      }
    };

    for (let day = 1; day <= 30; day += 1) {
      const dateKey = `2026-11-${String(day).padStart(2, '0')}`;
      const normal = generateBlock(dateKey, 'normal');
      expect(normal.houses).toHaveLength(9);
      expect(normal.validPaths.length).toBeGreaterThanOrEqual(2);
      expect(normal.validPaths.length).toBeLessThanOrEqual(4);
      expect(maxPathsPerEndpointPair(normal.validPaths)).toBeLessThanOrEqual(2);
      assertAllOrthogonal(normal.validPaths);

      const expert = generateBlock(dateKey, 'expert');
      if (expert.isZeroPathBlock) {
        expect(expert.validPaths).toHaveLength(0);
        expect(hasUnextendableThreeHouseSequence(expert.houses)).toBe(true);
      } else {
        expect(expert.validPaths.length).toBeGreaterThanOrEqual(4);
        expect(expert.validPaths.length).toBeLessThanOrEqual(6);
        expect(maxPathsPerEndpointPair(expert.validPaths)).toBeLessThanOrEqual(2);
        expect(hasUnextendableThreeHouseSequence(expert.houses)).toBe(true);
        assertAllOrthogonal(expert.validPaths);
      }
    }
  });

  it('triggers ~5% zero-path blocks on Expert across a year of seeds', () => {
    let zeroCount = 0;
    for (let i = 1; i <= 200; i += 1) {
      const block = generateBlock(`2026-seed-${i}`, 'expert');
      if (block.isZeroPathBlock) {
        expect(findAllValidPaths(block.houses)).toHaveLength(0);
        zeroCount += 1;
      }
    }
    expect(zeroCount).toBeGreaterThan(0);
    expect(zeroCount).toBeLessThan(30);
  });
});

describe('Spoiler-free share summary', () => {
  it('omits path counts and timers while including date and mistake indicators', () => {
    const progress = createEmptyDailyProgress('2026-12-19');
    progress.blocks.normal = {
      foundPaths: [[1, 2, 3, 6], [2, 3, 6, 5]],
      mistakes: 0,
      cleared: true,
    };
    progress.blocks.expert = { foundPaths: [], mistakes: 2, cleared: true };

    const text = buildShareText(progress);
    expect(text).toContain('2026-12-19');
    expect(text).toContain('Easy');
    expect(text).toContain('Expert');
    expect(text).toContain('Clean');
    expect(text).toContain('2 mistakes');
    expect(text).not.toMatch(/paths/i);
    expect(text).not.toMatch(/\d+:\d+/);
  });
});
