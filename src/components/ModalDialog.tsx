import { useEffect, useRef, type ReactNode } from 'react';
import { CloseIcon } from './Icons';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  titleId: string;
  className?: string;
  children: ReactNode;
}

/**
 * Accessible native <dialog> modal following Modern Web Guidance:
 * - Opened via showModal() for native top-layer, inert backdrop, Esc handling, and focus return.
 * - Uses closedby="any" with a pointerdown/pointerup outside-bounds fallback when unsupported.
 * - Never adds redundant role="dialog" or aria-modal.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  titleId,
  className,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native closedby support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`clay-dialog ${className ?? ''}`}
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="clay-dialog__inner">
        <header className="clay-dialog__header">
          <h2 id={titleId} className="clay-dialog__title">
            {title}
          </h2>
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close dialog"
            autoFocus
          >
            <CloseIcon className="icon-svg" />
          </button>
        </header>
        <div className="clay-dialog__body">{children}</div>
      </div>
    </dialog>
  );
}
