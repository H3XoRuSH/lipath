import { DIFFICULTIES, type Difficulty } from '../engine/catalog';
import { generateBlock } from '../engine/generator';
import { compareLotPaths, pathKey, type LotPath } from '../engine/solver';

export interface BlockProgress {
  foundPaths: LotPath[];
  mistakes: number;
  cleared: boolean;
}

export interface DailyProgress {
  dateKey: string;
  activeDifficulty: Difficulty;
  blocks: Record<Difficulty, BlockProgress>;
}

const STORAGE_PREFIX = 'lipath:daily:v3:';

export function createEmptyDailyProgress(dateKey: string): DailyProgress {
  return {
    dateKey,
    activeDifficulty: 'normal',
    blocks: {
      normal: { foundPaths: [], mistakes: 0, cleared: false },
      expert: { foundPaths: [], mistakes: 0, cleared: false },
    },
  };
}

function isValidLotPath(value: unknown): value is LotPath {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((n) => typeof n === 'number' && n >= 1 && n <= 9)
  );
}

function sanitizeBlockProgress(raw: unknown): BlockProgress {
  if (!raw || typeof raw !== 'object') {
    return { foundPaths: [], mistakes: 0, cleared: false };
  }
  const obj = raw as Record<string, unknown>;
  const foundPaths = Array.isArray(obj.foundPaths)
    ? obj.foundPaths.filter(isValidLotPath).sort(compareLotPaths)
    : [];
  const mistakes =
    typeof obj.mistakes === 'number' && Number.isFinite(obj.mistakes) && obj.mistakes >= 0
      ? Math.floor(obj.mistakes)
      : 0;
  const cleared = Boolean(obj.cleared);
  return { foundPaths, mistakes, cleared };
}

export function isDailyComplete(progress: DailyProgress): boolean {
  return DIFFICULTIES.every((d) => progress.blocks[d].cleared);
}

export function getDailyStreak(dateKey: string, todayComplete: boolean): number {
  let streak = todayComplete ? 1 : 0;
  if (typeof window === 'undefined') return streak;

  // Work with calendar dates in UTC to avoid shifting the Manila date keys.
  const date = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return streak;
  try {
    while (true) {
      date.setUTCDate(date.getUTCDate() - 1);
      const previousKey = date.toISOString().slice(0, 10);
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${previousKey}`);
      if (!raw) break;

      // Historical clears reflect the puzzle as played on that day.
      const saved = JSON.parse(raw);
      if (!DIFFICULTIES.every((d) => saved?.blocks?.[d]?.cleared === true)) break;

      streak += 1;
    }
  } catch {
    // Unavailable storage or a damaged record ends the known streak.
  }

  return streak;
}

export function loadDailyProgress(dateKey: string): DailyProgress {
  if (typeof window === 'undefined') {
    return createEmptyDailyProgress(dateKey);
  }
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${dateKey}`);
    if (!raw) return createEmptyDailyProgress(dateKey);
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rawBlocks = (parsed.blocks ?? {}) as Record<string, unknown>;

    const base: DailyProgress = {
      dateKey,
      activeDifficulty: 'normal',
      blocks: {
        normal: sanitizeBlockProgress(rawBlocks.normal),
        expert: sanitizeBlockProgress(rawBlocks.expert),
      },
    };

    // Easy retains the old Normal storage key, but the daily layout may have changed.
    const easy = base.blocks.normal;
    if (easy.foundPaths.length || easy.cleared) {
      const { validPaths } = generateBlock(dateKey, 'normal');
      const found = new Set(easy.foundPaths.map(pathKey));
      easy.foundPaths = validPaths.filter(({ key }) => found.has(key)).map(({ lots }) => lots);
      easy.cleared = easy.foundPaths.length === validPaths.length;
    }

    const savedActive = parsed.activeDifficulty;
    if (
      typeof savedActive === 'string' &&
      (DIFFICULTIES as readonly string[]).includes(savedActive)
    ) {
      base.activeDifficulty = savedActive as Difficulty;
    } else if (base.blocks.normal.cleared && !base.blocks.expert.cleared) {
      base.activeDifficulty = 'expert';
    }

    return base;
  } catch {
    return createEmptyDailyProgress(dateKey);
  }
}

export function saveDailyProgress(progress: DailyProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${progress.dateKey}`,
      JSON.stringify(progress),
    );
  } catch {
    // Storage quota or private browsing mode — fail silently.
  }
}
