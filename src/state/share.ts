import { DIFFICULTIES, DIFFICULTY_LABELS } from '../engine/catalog';
import type { DailyProgress } from './storage';

export function formatMistakeLabel(mistakes: number): string {
  if (mistakes === 0) return 'Clean';
  return mistakes === 1 ? '1 mistake' : `${mistakes} mistakes`;
}

/**
 * Generates a spoiler-free share text containing the PHT puzzle date and
 * per-block mistake counts (or clean-solve markers), with no hidden path counts
 * and no timers.
 */
export function buildShareText(progress: DailyProgress): string {
  const lines = [`Lipath · ${progress.dateKey}`];

  for (const difficulty of DIFFICULTIES) {
    const block = progress.blocks[difficulty];
    const label = DIFFICULTY_LABELS[difficulty].padEnd(6, ' ');
    const mark = block.mistakes === 0 ? '★' : '●';
    lines.push(`${label} ${mark} ${formatMistakeLabel(block.mistakes)}`);
  }

  lines.push('https://lipath.bygab.dev/');
  return lines.join('\n');
}
