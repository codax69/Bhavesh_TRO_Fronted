import { useEffect, useId, useRef } from 'react';

/**
 * Accessible confirmation modal built on the native `<dialog>` top-layer API.
 * Replaces native `window.confirm` alert boxes for destructive actions.
 */
export default function ConfirmModal({
  open,
  title = 'Confirm Delete',
  message,
  confirmLabel = 'Delete',
  loadingLabel = 'Deleting...',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onClose,
}) {
  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native `closedby` support.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handlePointerDown = (e) => {
      pressedOutsideRef.current = !loading && isOutside(e);
    };

    const handlePointerUp = (e) => {
      if (pressedOutsideRef.current && !loading && isOutside(e)) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [loading]);

  const handleCancel = (e) => {
    if (loading) {
      e.preventDefault();
    }
  };

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      closedby={loading ? 'none' : 'any'}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={handleCancel}
      onClose={handleClose}
    >
      <div className="confirm-dialog-body">
        <div className="confirm-dialog-header">
          <div className="confirm-dialog-heading">
            <span className="confirm-dialog-icon" aria-hidden="true">
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
            </span>
            <h1 id={titleId} className="confirm-dialog-title">
              {title}
            </h1>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close dialog"
            onClick={() => !loading && onClose?.()}
            disabled={loading}
          >
            ×
          </button>
        </div>

        <p id={descId} className="confirm-dialog-message">
          {message}
        </p>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            autoFocus
            onClick={() => !loading && onClose?.()}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? (
              <>
                <span
                  className="spinner"
                  style={{
                    borderColor: 'rgba(255,255,255,0.3)',
                    borderTopColor: '#fff',
                    width: 14,
                    height: 14,
                  }}
                />
                {loadingLabel}
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </dialog>
  );
}
