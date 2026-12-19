import type { MouseEvent } from 'react';
import { describeHouse, type LotHouse } from '../engine/catalog';
import { HouseIllustration } from './HouseIllustration';

interface HouseTileProps {
  house: LotHouse;
  sequenceNumber: number | null;
  previewSequenceNumber: number | null;
  isReachable: boolean;
  isDimmed: boolean;
  disabled: boolean;
  isErrorHighlight: boolean;
  onKeyboardSelect: (lot: number) => void;
}

export function HouseTile({
  house,
  sequenceNumber,
  previewSequenceNumber,
  isReachable,
  isDimmed,
  disabled,
  isErrorHighlight,
  onKeyboardSelect,
}: HouseTileProps) {
  const isSelected = sequenceNumber !== null;
  const isPreviewed = !isSelected && previewSequenceNumber !== null;
  const displayBadge = sequenceNumber ?? previewSequenceNumber;

  const ariaLabel = isSelected
    ? `Lot ${house.lot}: ${describeHouse(house)}, selected as step ${sequenceNumber}`
    : `Lot ${house.lot}: ${describeHouse(house)}`;

  const tileClasses = [
    'house-tile',
    isSelected ? 'house-tile--selected' : '',
    isPreviewed ? 'house-tile--preview' : '',
    isReachable ? 'house-tile--reachable' : '',
    isDimmed ? 'house-tile--dimmed' : '',
    isErrorHighlight ? 'house-tile--error' : '',
    disabled ? 'house-tile--settled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  // Mouse and touch interactions are handled via Pointer Events on NeighborhoodGrid
  // so taps and drags never double-fire; keyboard Enter/Space (detail === 0) uses onClick.
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail === 0) {
      onKeyboardSelect(house.lot);
    }
  };

  return (
    <button
      type="button"
      data-lot={house.lot}
      draggable={false}
      className={tileClasses}
      onClick={handleClick}
      disabled={disabled}
      aria-pressed={isSelected}
      aria-label={ariaLabel}
    >
      <span className="house-tile__lot" aria-hidden="true">
        {house.lot}
      </span>

      {displayBadge !== null && (
        <span
          className={`house-tile__badge ${isPreviewed ? 'house-tile__badge--preview' : ''}`}
          aria-hidden="true"
        >
          {displayBadge}
        </span>
      )}

      <HouseIllustration house={house} className="house-tile__svg" />
    </button>
  );
}
