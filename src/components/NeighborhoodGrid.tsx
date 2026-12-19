import { useRef, type PointerEvent } from 'react';
import type { LotHouse } from '../engine/catalog';
import { areLotsAdjacent } from '../engine/solver';
import { HouseTile } from './HouseTile';

export type DragStartOutcome = 'selected' | 'last-selected' | 'completed' | 'ignored';
export type DragMoveOutcome = 'extended' | 'backtracked' | 'completed' | 'ignored';

interface NeighborhoodGridProps {
  houses: readonly LotHouse[];
  selectedLots: readonly number[];
  previewLots: readonly number[] | null;
  disabled: boolean;
  shakeKey: number;
  shakeVariant: 'none' | 'error' | 'duplicate';
  onDragStartLot: (lot: number) => DragStartOutcome;
  onDragEnterLot: (lot: number) => DragMoveOutcome;
  onPopLastLot: () => void;
  onKeyboardSelectLot: (lot: number) => void;
}

/**
 * Returns the center coordinates (0..300 viewBox) for lot 1..9 on the 3x3 grid.
 */
function lotCenter(lot: number): { x: number; y: number } {
  const index = lot - 1;
  const col = index % 3;
  const row = Math.floor(index / 3);
  return {
    x: col * 100 + 50,
    y: row * 100 + 50,
  };
}

function getLotFromPoint(
  clientX: number,
  clientY: number,
  insetRatio = 0,
): number | null {
  const el = document.elementFromPoint(clientX, clientY);
  const tile = el?.closest<HTMLElement>('[data-lot]');
  if (!tile) return null;

  if (insetRatio > 0) {
    const rect = tile.getBoundingClientRect();
    const padX = rect.width * insetRatio;
    const padY = rect.height * insetRatio;
    if (
      clientX < rect.left + padX ||
      clientX > rect.right - padX ||
      clientY < rect.top + padY ||
      clientY > rect.bottom - padY
    ) {
      return null;
    }
  }

  const lot = Number(tile.dataset.lot);
  return Number.isInteger(lot) && lot >= 1 && lot <= 9 ? lot : null;
}

export function NeighborhoodGrid({
  houses,
  selectedLots,
  previewLots,
  disabled,
  shakeKey,
  shakeVariant,
  onDragStartLot,
  onDragEnterLot,
  onPopLastLot,
  onKeyboardSelectLot,
}: NeighborhoodGridProps) {
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startedOnLast: boolean;
    didMove: boolean;
  }>({
    active: false,
    pointerId: null,
    startedOnLast: false,
    didMove: false,
  });

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const lot = getLotFromPoint(event.clientX, event.clientY, 0);
    if (lot === null) return;

    event.preventDefault();

    const outcome = onDragStartLot(lot);
    if (outcome === 'ignored' || outcome === 'completed') return;

    dragStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      startedOnLast: outcome === 'last-selected',
      didMove: false,
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if capture is unavailable in synthetic test events
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) return;

    if (event.pointerType === 'mouse' && (event.buttons & 1) === 0) {
      endDrag(event, true);
      return;
    }

    // Slight inner hit margin prevents accidental corner-skims while dragging
    const lot = getLotFromPoint(event.clientX, event.clientY, 0.08);
    if (lot === null) return;

    const moveOutcome = onDragEnterLot(lot);
    if (moveOutcome === 'extended' || moveOutcome === 'backtracked') {
      drag.didMove = true;
    } else if (moveOutcome === 'completed') {
      drag.didMove = true;
      drag.active = false;
      drag.pointerId = null;
    }
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) return;

    const shouldPopLast = !cancelled && drag.startedOnLast && !drag.didMove;
    dragStateRef.current = {
      active: false,
      pointerId: null,
      startedOnLast: false,
      didMove: false,
    };

    if (shouldPopLast) {
      onPopLastLot();
    }
  };

  const activeTrail = selectedLots.length > 0 ? selectedLots : (previewLots ?? []);
  const isPreviewTrail = selectedLots.length === 0 && (previewLots?.length ?? 0) > 0;

  const polylinePoints = activeTrail
    .map((lot) => {
      const pt = lotCenter(lot);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');

  const shakeParity = shakeKey % 2 === 0 ? 'a' : 'b';
  const boardClasses = [
    'neighborhood-board',
    shakeVariant === 'error' ? `neighborhood-board--shake-error-${shakeParity}` : '',
    shakeVariant === 'duplicate' ? `neighborhood-board--shake-duplicate-${shakeParity}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={boardClasses}>
      <div
        className="neighborhood-grid"
        role="group"
        aria-label="3 by 3 neighborhood block"
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => endDrag(e, false)}
        onPointerCancel={(e) => endDrag(e, true)}
      >
        {houses.map((house) => {
          const selIdx = selectedLots.indexOf(house.lot);
          const prevIdx = previewLots ? previewLots.indexOf(house.lot) : -1;
          const hasSelection = !disabled && selectedLots.length > 0;
          const canExtend = hasSelection && selectedLots.length < 4;
          const lastLot = canExtend
            ? selectedLots[selectedLots.length - 1]
            : null;
          const isReachable =
            lastLot !== null &&
            selIdx === -1 &&
            areLotsAdjacent(lastLot, house.lot);
          const isDimmed =
            hasSelection && selIdx === -1 && !isReachable;

          return (
            <HouseTile
              key={house.id}
              house={house}
              sequenceNumber={selIdx >= 0 ? selIdx + 1 : null}
              previewSequenceNumber={prevIdx >= 0 ? prevIdx + 1 : null}
              isReachable={isReachable}
              isDimmed={isDimmed}
              disabled={disabled}
              isErrorHighlight={shakeVariant === 'error' && selIdx >= 0}
              onKeyboardSelect={onKeyboardSelectLot}
            />
          );
        })}

        {/* Dashed route overlay connecting active selection */}
        {activeTrail.length >= 2 && (
          <svg
            className={`route-overlay ${isPreviewTrail ? 'route-overlay--preview' : ''}`}
            viewBox="0 0 300 300"
            aria-hidden="true"
            focusable="false"
          >
            <polyline
              points={polylinePoints}
              className="route-overlay__halo"
            />
            <polyline
              points={polylinePoints}
              className="route-overlay__line"
            />
            {activeTrail.map((lot) => {
              const pt = lotCenter(lot);
              return (
                <circle
                  key={lot}
                  cx={pt.x}
                  cy={pt.y}
                  r="4.2"
                  className="route-overlay__node"
                />
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
