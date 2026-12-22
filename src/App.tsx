import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  FEATURE_KEYS,
  type Difficulty,
} from './engine/catalog';
import { generateDailySet } from './engine/generator';
import { formatPuzzleDate, getManilaDateKey } from './engine/prng';
import {
  areLotsAdjacent,
  compareLotPaths,
  inspectSelection,
  pathKey,
  validateSubmission,
  type LotPath,
} from './engine/solver';
import {
  getDailyStreak,
  isDailyComplete,
  loadDailyProgress,
  saveDailyProgress,
  type DailyProgress,
} from './state/storage';
import { FoundPathsDialog } from './components/FoundPathsDialog';
import { HowToPlayDialog } from './components/HowToPlayDialog';
import {
  ArrowRightIcon,
  CheckIcon,
  FlameIcon,
  HelpIcon,
  ShareIcon,
  UndoIcon,
} from './components/Icons';
import {
  NeighborhoodGrid,
  type DragMoveOutcome,
  type DragStartOutcome,
} from './components/NeighborhoodGrid';
import { ShareDialog } from './components/ShareDialog';

interface FeedbackState {
  readonly tone: 'success' | 'error' | 'duplicate' | 'solved' | 'info';
  readonly message: string;
}

export function App() {
  const [dateKey, setDateKey] = useState<string>(() => getManilaDateKey());
  const dailySet = useMemo(() => generateDailySet(dateKey), [dateKey]);

  const [progress, setProgress] = useState<DailyProgress>(() =>
    loadDailyProgress(dateKey),
  );
  const [selectedLots, setSelectedLots] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [shakeVariant, setShakeVariant] = useState<'none' | 'error' | 'duplicate'>(
    'none',
  );
  const [previewLots, setPreviewLots] = useState<LotPath | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [foundDialogOpen, setFoundDialogOpen] = useState(false);

  // Sync refs so rapid drag pointermove events never read stale React closures
  const selectedLotsRef = useRef<number[]>([]);
  const isResolvingRef = useRef(false);
  const clearTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const activeDifficulty = progress.activeDifficulty;
  const activeBlock = dailySet[activeDifficulty];
  const activeProgress = progress.blocks[activeDifficulty];
  const todayComplete = isDailyComplete(progress);
  const streak = useMemo(
    () => getDailyStreak(dateKey, todayComplete),
    [dateKey, todayComplete],
  );
  const streakState = todayComplete
    ? 'lit'
    : streak > 0
      ? 'pending'
      : 'idle';
  const streakTitle = todayComplete
    ? `${streak}-day streak — today cleared`
    : streak > 0
      ? `${streak}-day streak — clear Easy and Expert today to extend`
      : 'Clear Easy and Expert each day to start a streak';
  const streakAriaLabel = `${streak}-day streak${
    todayComplete
      ? ', cleared today'
      : streak > 0
        ? ', clear today to extend'
        : ''
  }`;

  const foundKeySet = useMemo(
    () => new Set(activeProgress.foundPaths.map((p) => pathKey(p))),
    [activeProgress.foundPaths],
  );

  const setSelectionSync = useCallback((next: number[]) => {
    selectedLotsRef.current = next;
    setSelectedLots(next);
  }, []);

  const showFeedback = useCallback(
    (next: FeedbackState, persist = false) => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      setFeedback(next);
      if (!persist) {
        feedbackTimerRef.current = window.setTimeout(() => {
          setFeedback(null);
          feedbackTimerRef.current = null;
        }, 2200);
      }
    },
    [],
  );

  const clearFeedback = useCallback(() => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setFeedback(null);
  }, []);

  // Persist progress whenever it changes
  useEffect(() => {
    saveDailyProgress(progress);
  }, [progress]);

  // Watch for Asia/Manila midnight rollover while tab stays open
  useEffect(() => {
    const checkDateRollover = () => {
      const current = getManilaDateKey();
      if (current !== dateKey) {
        setDateKey(current);
        setProgress(loadDailyProgress(current));
        setSelectionSync([]);
        setPreviewLots(null);
        clearFeedback();
      }
    };
    const interval = window.setInterval(checkDateRollover, 30_000);
    window.addEventListener('focus', checkDateRollover);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', checkDateRollover);
    };
  }, [clearFeedback, dateKey, setSelectionSync]);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const cancelPendingClear = useCallback(() => {
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    isResolvingRef.current = false;
    setShakeVariant('none');
  }, []);

  const scheduleSelectionReset = useCallback(
    (delayMs: number) => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
      isResolvingRef.current = true;
      clearTimerRef.current = window.setTimeout(() => {
        setSelectionSync([]);
        isResolvingRef.current = false;
        setShakeVariant('none');
        clearTimerRef.current = null;
      }, delayMs);
    },
    [setSelectionSync],
  );

  const triggerShake = useCallback((variant: 'error' | 'duplicate') => {
    setShakeVariant(variant);
    setShakeKey((k) => k + 1);
  }, []);

  const submitFourLots = useCallback(
    (lots: LotPath) => {
      const result = validateSubmission(activeBlock.houses, lots, foundKeySet);

      if (result.status === 'invalid') {
        setProgress((prev) => ({
          ...prev,
          blocks: {
            ...prev.blocks,
            [activeDifficulty]: {
              ...prev.blocks[activeDifficulty],
              mistakes: prev.blocks[activeDifficulty].mistakes + 1,
            },
          },
        }));
        showFeedback({ tone: 'error', message: result.message });
        triggerShake('error');
        scheduleSelectionReset(560);
        return;
      }

      if (result.status === 'duplicate') {
        showFeedback({ tone: 'duplicate', message: result.message });
        triggerShake('duplicate');
        scheduleSelectionReset(500);
        return;
      }

      const currentBlock = progress.blocks[activeDifficulty];
      const nextPaths = [...currentBlock.foundPaths, result.canonicalLots].sort(
        compareLotPaths,
      );
      const autoCleared =
        activeDifficulty === 'normal' &&
        nextPaths.length === activeBlock.validPaths.length;

      const nextProgress: DailyProgress = {
        ...progress,
        blocks: {
          ...progress.blocks,
          [activeDifficulty]: {
            ...currentBlock,
            foundPaths: nextPaths,
            cleared: currentBlock.cleared || autoCleared,
          },
        },
      };

      setProgress(nextProgress);

      if (autoCleared) {
        showFeedback(
          {
            tone: 'solved',
            message: `${result.submittedFeatures.join(' → ')} · Easy cleared!`,
          },
          true,
        );
        scheduleSelectionReset(460);
        if (isDailyComplete(nextProgress)) {
          window.setTimeout(() => setShareOpen(true), 520);
        }
        return;
      }

      showFeedback({
        tone: 'success',
        message: result.submittedFeatures.join(' → '),
      });
      scheduleSelectionReset(420);
    },
    [
      activeBlock.houses,
      activeBlock.validPaths.length,
      activeDifficulty,
      foundKeySet,
      progress,
      scheduleSelectionReset,
      showFeedback,
      triggerShake,
    ],
  );

  const handleSelectDifficulty = useCallback(
    (difficulty: Difficulty) => {
      cancelPendingClear();
      setSelectionSync([]);
      setPreviewLots(null);
      setProgress((prev) => ({ ...prev, activeDifficulty: difficulty }));
      if (progress.blocks[difficulty].cleared) {
        showFeedback(
          {
            tone: 'solved',
            message: `${DIFFICULTY_LABELS[difficulty]} block cleared`,
          },
          true,
        );
      } else {
        clearFeedback();
      }
    },
    [cancelPendingClear, clearFeedback, progress, setSelectionSync, showFeedback],
  );

  const handleDragStartLot = useCallback(
    (lot: number): DragStartOutcome => {
      if (activeProgress.cleared) return 'ignored';
      if (activeDifficulty === 'normal') clearFeedback();
      setPreviewLots(null);

      let base = selectedLotsRef.current;
      if (isResolvingRef.current) {
        cancelPendingClear();
        base = [];
      }

      const existingIdx = base.indexOf(lot);
      if (existingIdx !== -1) {
        if (existingIdx === base.length - 1) {
          return 'last-selected';
        }
        // Pressing an earlier selected tile trims back to it so dragging can re-branch immediately
        setSelectionSync(base.slice(0, existingIdx + 1));
        return 'selected';
      }

      // Starting fresh on a non-adjacent lot or when 4 are already selected
      if (
        base.length >= 4 ||
        (base.length > 0 && !areLotsAdjacent(base[base.length - 1], lot))
      ) {
        setSelectionSync([lot]);
        return 'selected';
      }

      const next = [...base, lot];
      setSelectionSync(next);
      return 'selected';
    },
    [activeDifficulty, activeProgress.cleared, cancelPendingClear, clearFeedback, setSelectionSync],
  );

  const handleDragEnterLot = useCallback(
    (lot: number): DragMoveOutcome => {
      if (activeProgress.cleared || isResolvingRef.current) return 'ignored';
      const cur = selectedLotsRef.current;
      if (cur.length === 0) return 'ignored';

      const lastLot = cur[cur.length - 1];
      if (lot === lastLot) return 'ignored';

      // Slide back onto the previous house (works even from the 4th house)
      if (cur.length >= 2 && lot === cur[cur.length - 2]) {
        setSelectionSync(cur.slice(0, -1));
        return 'backtracked';
      }

      if (cur.length >= 4 || cur.includes(lot) || !areLotsAdjacent(lastLot, lot)) {
        return 'ignored';
      }

      setSelectionSync([...cur, lot]);
      return 'extended';
    },
    [activeProgress.cleared, setSelectionSync],
  );

  const handleSubmitPath = useCallback(() => {
    if (activeProgress.cleared || isResolvingRef.current) return;
    const cur = selectedLotsRef.current;
    if (cur.length !== 4) return;
    submitFourLots(cur as unknown as LotPath);
  }, [activeProgress.cleared, submitFourLots]);

  const handlePopLastLot = useCallback(() => {
    if (isResolvingRef.current) return;
    const cur = selectedLotsRef.current;
    if (cur.length === 0) return;
    setSelectionSync(cur.slice(0, -1));
  }, [setSelectionSync]);

  const handleKeyboardSelectLot = useCallback(
    (lot: number) => {
      const outcome = handleDragStartLot(lot);
      if (outcome === 'last-selected') {
        handlePopLastLot();
      }
    },
    [handleDragStartLot, handlePopLastLot],
  );

  const handleResetSelection = useCallback(() => {
    cancelPendingClear();
    setSelectionSync([]);
  }, [cancelPendingClear, setSelectionSync]);

  const handlePreviewFromDialog = useCallback(
    (lots: LotPath) => {
      clearFeedback();
      setPreviewLots(lots);
    },
    [clearFeedback],
  );

  const handleClearBlock = useCallback(() => {
    if (activeProgress.cleared) return;
    cancelPendingClear();
    setSelectionSync([]);
    setPreviewLots(null);

    const exactMatch =
      activeProgress.foundPaths.length === activeBlock.validPaths.length;

    if (!exactMatch) {
      setProgress((prev) => ({
        ...prev,
        blocks: {
          ...prev.blocks,
          [activeDifficulty]: {
            ...prev.blocks[activeDifficulty],
            mistakes: prev.blocks[activeDifficulty].mistakes + 1,
          },
        },
      }));
      showFeedback({ tone: 'error', message: 'Paths remaining' });
      triggerShake('error');
      window.setTimeout(() => setShakeVariant('none'), 520);
      return;
    }

    const updatedBlocks = {
      ...progress.blocks,
      [activeDifficulty]: {
        ...activeProgress,
        cleared: true,
      },
    };
    const nextProgress: DailyProgress = {
      ...progress,
      blocks: updatedBlocks,
    };

    setProgress(nextProgress);
    showFeedback(
      {
        tone: 'solved',
        message: activeBlock.isZeroPathBlock
          ? 'Zero-path block cleared!'
          : `${DIFFICULTY_LABELS[activeDifficulty]} block cleared!`,
      },
      true,
    );

    if (isDailyComplete(nextProgress)) {
      window.setTimeout(() => setShareOpen(true), 420);
    }
  }, [
    activeBlock.isZeroPathBlock,
    activeBlock.validPaths.length,
    activeDifficulty,
    activeProgress,
    cancelPendingClear,
    progress,
    setSelectionSync,
    showFeedback,
    triggerShake,
  ]);

  // Keyboard shortcuts for desktop play (1-9 lots, Backspace pop, Escape reset)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (helpOpen || shareOpen || foundDialogOpen) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }

      if (event.key >= '1' && event.key <= '9') {
        event.preventDefault();
        handleKeyboardSelectLot(Number(event.key));
      } else if (event.key === 'Backspace' && selectedLotsRef.current.length > 0) {
        event.preventDefault();
        if (isResolvingRef.current) {
          handleResetSelection();
        } else {
          handlePopLastLot();
        }
      } else if (
        event.key === 'Escape' &&
        (selectedLotsRef.current.length > 0 || previewLots !== null)
      ) {
        event.preventDefault();
        setPreviewLots(null);
        if (selectedLotsRef.current.length > 0) {
          handleResetSelection();
        }
      } else if (
        event.key === 'Enter' &&
        selectedLotsRef.current.length === 4 &&
        !isResolvingRef.current &&
        !target?.closest('button, a, [role="button"]')
      ) {
        event.preventDefault();
        handleSubmitPath();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    foundDialogOpen,
    handleKeyboardSelectLot,
    handlePopLastLot,
    handleResetSelection,
    handleSubmitPath,
    helpOpen,
    previewLots,
    shareOpen,
  ]);

  const otherDifficulty: Difficulty =
    activeDifficulty === 'normal' ? 'expert' : 'normal';
  const isEasyMode = activeDifficulty === 'normal';
  const selection = isEasyMode && selectedLots.length > 0 && !feedback
    ? inspectSelection(activeBlock.houses, selectedLots)
    : null;
  const canExtend = (chain: readonly number[]) =>
    activeBlock.validPaths.some(({ lots }) =>
      chain.every((lot, i) => lot === lots[i]) ||
      chain.every((lot, i) => lot === lots[3 - i]),
    );
  const needsReverse = selection?.status === 'valid' && selectedLots.length === 3 &&
    !canExtend(selectedLots) && canExtend([...selectedLots].reverse());
  const foundCount = activeProgress.foundPaths.length;
  const totalPaths = activeBlock.validPaths.length;
  const displayedFeedback: FeedbackState | null =
    feedback ??
    (previewLots && selectedLots.length === 0
      ? {
          tone: 'info',
          message: `Showing path ${previewLots.join(' → ')}`,
        }
      : activeProgress.cleared
        ? {
            tone: 'solved',
            message: activeBlock.isZeroPathBlock
              ? 'Zero-path block cleared!'
              : `${DIFFICULTY_LABELS[activeDifficulty]} block cleared`,
          }
        : null);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar__brand">
          <h1 className="brand-title">Lipath</h1>
          <span className="date-pill">{formatPuzzleDate(dateKey)}</span>
        </div>

        <div className="top-bar__actions">
          <div
            className={`streak-pill streak-pill--${streakState}`}
            role="status"
            aria-label={streakAriaLabel}
            title={streakTitle}
          >
            <FlameIcon className="streak-pill__icon" />
            <span className="streak-pill__value" aria-hidden="true">
              {streak}
            </span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setHelpOpen(true)}
            aria-label="How to play"
          >
            <HelpIcon className="icon-svg" />
          </button>
        </div>
      </header>

      <nav className="tier-stepper" aria-label="Puzzle mode">
        {DIFFICULTIES.map((difficulty) => {
          const blockState = progress.blocks[difficulty];
          const isActive = activeDifficulty === difficulty;

          return (
            <button
              key={difficulty}
              type="button"
              className={[
                'tier-pill',
                isActive ? 'tier-pill--active' : '',
                blockState.cleared ? 'tier-pill--cleared' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => handleSelectDifficulty(difficulty)}
            >
              {blockState.cleared && (
                <span className="tier-pill__icon" aria-hidden="true">
                  <CheckIcon className="tier-icon" />
                </span>
              )}
              <span className="tier-pill__label">
                {DIFFICULTY_LABELS[difficulty]}
              </span>
            </button>
          );
        })}
      </nav>

      <main className="board-stage" aria-label="Active neighborhood puzzle">
        <div className="feedback-slot" role="status" aria-live="polite">
          {displayedFeedback ? (
            <span
              className={`feedback-pill feedback-pill--${displayedFeedback.tone}`}
            >
              {displayedFeedback.message}
            </span>
          ) : selection?.status === 'invalid' ? (
            <span className="feedback-pill feedback-pill--error">{selection.message}</span>
          ) : needsReverse ? (
            <span className="feedback-pill feedback-pill--info">
              Trace these 3 houses in reverse to continue
            </span>
          ) : selection ? (
            <div className="feature-tracker">
              {FEATURE_KEYS.map((feature) => {
                const used = selection.steps.includes(feature);
                return (
                  <span key={feature} className={`feedback-pill feedback-pill--${used ? 'success' : 'info'}`}>
                    <span aria-hidden="true">{used ? '✓' : '○'}</span>
                    {feature}
                    <span className="feature-tracker__status">{used ? ' changed' : ' remaining'}</span>
                  </span>
                );
              })}
            </div>
          ) : (
            foundCount === 0 && (
              <p className="feedback-hint">
                Pick 4 adjacent houses. Change each feature once.
              </p>
            )
          )}
        </div>

        <NeighborhoodGrid
          houses={activeBlock.houses}
          selectedLots={selectedLots}
          previewLots={selectedLots.length === 0 ? previewLots : null}
          disabled={activeProgress.cleared}
          shakeKey={shakeKey}
          shakeVariant={shakeVariant}
          onDragStartLot={handleDragStartLot}
          onDragEnterLot={handleDragEnterLot}
          onPopLastLot={handlePopLastLot}
          onKeyboardSelectLot={handleKeyboardSelectLot}
        />

        <div className="control-dock">
          <div className="status-pills">
            <button
              type="button"
              className="stat-pill stat-pill--interactive"
              onClick={() => setFoundDialogOpen(true)}
              disabled={foundCount === 0}
              aria-label={
                isEasyMode
                  ? `View ${foundCount} of ${totalPaths} found paths`
                  : `View ${foundCount} found ${foundCount === 1 ? 'path' : 'paths'}`
              }
            >
              <span className="stat-pill__value">
                {isEasyMode ? `${foundCount}/${totalPaths}` : foundCount}
              </span>
              <span className="stat-pill__label">found</span>
            </button>
          </div>

          <div className="control-dock__buttons">
            {!activeProgress.cleared && selectedLots.length > 0 && (
              <button
                type="button"
                className="btn-secondary btn-secondary--compact"
                onClick={handleResetSelection}
                aria-label="Reset current selection"
              >
                <UndoIcon className="btn-icon" />
              </button>
            )}

            {!activeProgress.cleared ? (
              isEasyMode ? (
                <button
                  type="button"
                  className="btn-submit"
                  onClick={handleSubmitPath}
                  disabled={selectedLots.length !== 4}
                >
                  <ArrowRightIcon className="btn-icon" />
                  <span>Check path</span>
                </button>
              ) : selectedLots.length === 4 ? (
                <button
                  type="button"
                  className="btn-submit"
                  onClick={handleSubmitPath}
                >
                  <ArrowRightIcon className="btn-icon" />
                  <span>Check path</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleClearBlock}
                >
                  <CheckIcon className="btn-icon" />
                  <span>Clear</span>
                </button>
              )
            ) : !progress.blocks[otherDifficulty].cleared ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => handleSelectDifficulty(otherDifficulty)}
              >
                <span>
                  {otherDifficulty === 'expert' ? 'Try Expert' : 'Play Easy'}
                </span>
                <ArrowRightIcon className="btn-icon" />
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => setShareOpen(true)}
              >
                <ShareIcon className="btn-icon" />
                <span>Summary</span>
              </button>
            )}
          </div>
        </div>
      </main>

      <footer className="app-footer">
        <a
          className="bygab-link"
          href="https://bygab.dev"
          aria-label="More projects on bygab.dev"
          title="bygab.dev"
        >
          <svg className="bygab-mark" viewBox="0 0 310 96" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M0 0h16v27q6-8 17-8c15 0 25 12 25 29S48 77 33 77q-12 0-17-9v7H0zm29 33c-8 0-13 6-13 15s5 15 13 15 13-6 13-15-5-15-13-15Z"
            />
            <path d="M55 21h17l12 34 11-34h17L90 78Q84 96 66 96h-7V83h6q8 0 10-8Z" />
            <path
              fillRule="evenodd"
              d="M151 21h16v48q0 27-30 27-23 0-27-18h17q2 6 11 6 13 0 13-14v-5q-6 8-17 8c-15 0-25-11-25-27 0-15 10-27 25-27q11 0 17 8zm-13 12c-8 0-13 5-13 13s5 14 13 14 13-6 13-14-5-13-13-13Z"
            />
            <path
              fillRule="evenodd"
              d="M211 75v-6q-6 8-19 8c-12 0-20-7-20-17 0-13 9-17 23-19l15-2v-1q0-7-10-7-9 0-10 7h-16q2-19 27-19 25 0 25 22v34zm-1-26-11 2q-11 1-11 8 0 6 9 6 13 0 13-13Z"
            />
            <path
              transform="translate(232 0)"
              fillRule="evenodd"
              d="M0 0h16v27q6-8 17-8c15 0 25 12 25 29S48 77 33 77q-12 0-17-9v7H0zm29 33c-8 0-13 6-13 15s5 15 13 15 13-6 13-15-5-15-13-15Z"
            />
            <path className="bygab-period" d="M295 60h15v15h-15z" />
          </svg>
        </a>
      </footer>

      <FoundPathsDialog
        open={foundDialogOpen}
        onClose={() => setFoundDialogOpen(false)}
        houses={activeBlock.houses}
        foundPaths={activeProgress.foundPaths}
        onSelectPreview={handlePreviewFromDialog}
      />
      <HowToPlayDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ShareDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        progress={progress}
      />
    </div>
  );
}
