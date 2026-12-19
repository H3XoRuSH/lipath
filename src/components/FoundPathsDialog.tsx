import type { LotHouse } from '../engine/catalog';
import { diffFeatures, pathKey, type LotPath } from '../engine/solver';
import { ArrowRightIcon } from './Icons';
import { ModalDialog } from './ModalDialog';

interface FoundPathsDialogProps {
  open: boolean;
  onClose: () => void;
  houses: readonly LotHouse[];
  foundPaths: readonly LotPath[];
  onSelectPreview: (lots: LotPath) => void;
}

function getCanonicalFeatures(
  houses: readonly LotHouse[],
  lots: LotPath,
): [string, string, string] {
  const byLot = new Map(houses.map((h) => [h.lot, h]));
  const f1 = diffFeatures(byLot.get(lots[0])!, byLot.get(lots[1])!)[0] ?? '';
  const f2 = diffFeatures(byLot.get(lots[1])!, byLot.get(lots[2])!)[0] ?? '';
  const f3 = diffFeatures(byLot.get(lots[2])!, byLot.get(lots[3])!)[0] ?? '';
  return [f1, f2, f3];
}

export function FoundPathsDialog({
  open,
  onClose,
  houses,
  foundPaths,
  onSelectPreview,
}: FoundPathsDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Found paths (${foundPaths.length})`}
      titleId="found-paths-dialog-title"
      className="clay-dialog--paths"
    >
      {foundPaths.length === 0 ? (
        <p className="paths-panel__empty">No paths found on this block yet.</p>
      ) : (
        <ol className="paths-list">
          {foundPaths.map((lots) => {
            const key = pathKey(lots);
            const features = getCanonicalFeatures(houses, lots);

            return (
              <li key={key} className="paths-list__item">
                <button
                  type="button"
                  className="path-chip"
                  onClick={() => {
                    onSelectPreview(lots);
                    onClose();
                  }}
                  aria-label={`Highlight path ${lots.join(' to ')}, changing ${features.join(', then ')}`}
                >
                  <span className="path-chip__lots">
                    {lots.map((lot, idx) => (
                      <span key={`${key}-${lot}`} className="path-chip__lot-step">
                        <span className="path-chip__lot-num">{lot}</span>
                        {idx < 3 && (
                          <ArrowRightIcon className="path-chip__arrow" />
                        )}
                      </span>
                    ))}
                  </span>
                  <span className="path-chip__features">
                    {features.join(' → ')}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </ModalDialog>
  );
}
