import { useState } from 'react';
import { DIFFICULTIES, DIFFICULTY_LABELS } from '../engine/catalog';
import { formatPuzzleDate } from '../engine/prng';
import { buildShareText, formatMistakeLabel } from '../state/share';
import type { DailyProgress } from '../state/storage';
import { CheckIcon, CopyIcon, SparkleStarIcon } from './Icons';
import { ModalDialog } from './ModalDialog';

interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  progress: DailyProgress;
}

export function ShareDialog({ open, onClose, progress }: ShareDialogProps) {
  const [copied, setCopied] = useState(false);

  const shareText = buildShareText(progress);
  const totalMistakes = DIFFICULTIES.reduce(
    (sum, d) => sum + progress.blocks[d].mistakes,
    0,
  );
  
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = shareText;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Daily neighborhood cleared"
      titleId="share-dialog-title"
      className="clay-dialog--share"
    >
      <div className="pass-card">
        <div className="pass-card__top">
          <div className="pass-card__brand">
            <span className="pass-card__wordmark">Lipath</span>
            <span className="pass-card__date">
              {formatPuzzleDate(progress.dateKey)}
            </span>
          </div>
          <span className="pass-card__stamp">
            {totalMistakes === 0 ? 'Perfect Set' : 'Cleared'}
          </span>
        </div>

        <div className="pass-card__perforation" aria-hidden="true" />

        <ul className="pass-card__rows">
          {DIFFICULTIES.map((difficulty) => {
            const block = progress.blocks[difficulty];
            const isClean = block.mistakes === 0;
            return (
              <li key={difficulty} className="pass-card__row">
                <span className="pass-card__tier">
                  {DIFFICULTY_LABELS[difficulty]}
                </span>
                <span
                  className={`pass-card__result ${isClean ? 'pass-card__result--clean' : ''}`}
                >
                  {isClean && <SparkleStarIcon className="pass-card__star" />}
                  {formatMistakeLabel(block.mistakes)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="share-actions">
        <button
          type="button"
          className="btn-primary share-actions__btn"
          onClick={handleCopy}
        >
          {copied ? (
            <>
              <CheckIcon className="btn-icon" />
              <span>Copied to clipboard</span>
            </>
          ) : (
            <>
              <CopyIcon className="btn-icon" />
              <span>Copy result</span>
            </>
          )}
        </button>
      </div>
    </ModalDialog>
  );
}
