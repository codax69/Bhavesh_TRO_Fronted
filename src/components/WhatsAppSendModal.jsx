import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import api from '../services/api';

/**
 * Preview and customize a WhatsApp reminder or receipt PDF caption before
 * sending it through the backend provider.
 */
export default function WhatsAppSendModal({
  open,
  title = 'Send WhatsApp Message',
  subtitle = '',
  previewUrl,
  sendUrl,
  sendPayload = {},
  isReceipt = false,
  onSent,
  onClose,
}) {
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  const [recipient, setRecipient] = useState({ name: '', contact_number: '' });
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [sending, setSending] = useState(false);
  const dialogRef = useRef(null);
  const previewReqIdRef = useRef(0);
  const previewAbortRef = useRef(null);

  const loadPreview = useCallback(async () => {
    if (!previewUrl) return;
    previewAbortRef.current?.abort();
    const controller = new AbortController();
    previewAbortRef.current = controller;
    const reqId = ++previewReqIdRef.current;

    setLoadingPreview(true);
    setPreviewError('');
    try {
      const res = await api.get(previewUrl, { signal: controller.signal });
      if (previewReqIdRef.current !== reqId) return;
      const data = res.data?.data || {};
      const nextMessage = data.message || '';
      setMessage(nextMessage);
      setInitialMessage(nextMessage);
      setRecipient({
        name: data.customer_name || data.name || '',
        contact_number: data.contact_number || '',
      });
    } catch (err) {
      if (controller.signal.aborted || err?.code === 'ERR_CANCELED' || previewReqIdRef.current !== reqId) {
        return;
      }
      setPreviewError(err.response?.data?.message || 'Failed to load message preview.');
    } finally {
      if (previewReqIdRef.current === reqId) {
        setLoadingPreview(false);
      }
    }
  }, [previewUrl]);

  useLayoutEffect(() => {
    if (!open || !dialogRef.current) return undefined;
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[autofocus]')?.focus();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      previewAbortRef.current?.abort();
      previewAbortRef.current = null;
      previewReqIdRef.current += 1;
      setLoadingPreview(false);
      setMessage('');
      setInitialMessage('');
      setPreviewError('');
      setRecipient({ name: '', contact_number: '' });
      return undefined;
    }
    loadPreview();
    return () => {
      previewAbortRef.current?.abort();
      previewAbortRef.current = null;
      previewReqIdRef.current += 1;
    };
  }, [open, loadPreview]);

  if (!open) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!message.trim() || sending || loadingPreview) {
      if (!message.trim()) toast.error('Message cannot be empty.');
      return;
    }

    setSending(true);
    let res;
    try {
      res = await api.post(sendUrl, { ...sendPayload, message });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send WhatsApp message.');
      setSending(false);
      return;
    }
    setSending(false);
    onSent?.(res.data);
    onClose?.();
  };

  const handleEditTemplates = () => {
    if (sending) return;
    onClose?.();
    navigate('/whatsapp-templates');
  };

  return (
      <dialog
        ref={dialogRef}
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget && !sending) onClose?.();
      }}
        onCancel={(e) => {
          e.preventDefault();
          if (!sending) onClose?.();
        }}
        aria-labelledby="wa-send-modal-title"
        style={{
          zIndex: 1050,
          border: 0,
          margin: 0,
          width: '100vw',
          height: '100vh',
          maxWidth: 'none',
          maxHeight: 'none',
          background: 'rgba(0, 0, 0, 0.45)',
          color: 'inherit',
        }}
    >
      <div
        className="modal"
        style={{ maxWidth: 620, width: '100%', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3 id="wa-send-modal-title" className="modal-title" style={{ margin: 0 }}>
              {title}
            </h3>
            {(subtitle || recipient.contact_number) && (
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#64748b' }}>
                {[subtitle, recipient.name, recipient.contact_number].filter(Boolean).join(' • ')}
              </p>
            )}
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={() => !sending && onClose?.()}
            disabled={sending}
            autoFocus
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSend}>
          <div className="modal-body" style={{ padding: '18px 22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10, flexWrap: 'wrap' }}>
              <label className="form-label" htmlFor="wa-message-editor" style={{ margin: 0 }}>
                {isReceipt ? 'WhatsApp Caption (sent with Receipt PDF)' : 'WhatsApp Message'}
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {message !== initialMessage && !loadingPreview && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setMessage(initialMessage)}
                    disabled={sending}
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleEditTemplates}
                  disabled={sending}
                  style={{ color: '#1e3a5f' }}
                >
                  Edit Default Templates →
                </button>
              </div>
            </div>

            {loadingPreview ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
                <div className="spinner" style={{ width: 28, height: 28, borderColor: '#e2e8f0', borderTopColor: '#1e3a5f' }} />
              </div>
            ) : previewError ? (
              <div style={{ padding: 16, borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13 }}>
                <div style={{ marginBottom: 10 }}>{previewError}</div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={loadPreview}>
                  Retry
                </button>
              </div>
            ) : (
              <>
                <textarea
                  id="wa-message-editor"
                  className="form-control"
                  rows={isReceipt ? 4 : 12}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={sending}
                  style={{
                    fontFamily: 'inherit',
                    lineHeight: 1.5,
                    resize: 'vertical',
                    minHeight: isReceipt ? 96 : 240,
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: '#64748b' }}>
                  <span>Supports WhatsApp formatting: *bold*, _italic_, line breaks</span>
                  <span>{message.length} chars</span>
                </div>
              </>
            )}
          </div>

          <div className="modal-footer" style={{ padding: '14px 22px', borderTop: '1px solid #e2e8f0' }}>
            <button type="button" className="btn btn-ghost" onClick={() => !sending && onClose?.()} disabled={sending}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-success"
              disabled={sending || loadingPreview || Boolean(previewError) || !message.trim()}
              style={{ background: '#16a34a', color: '#fff' }}
            >
              {sending ? (
                <>
                  <span className="spinner" style={{ width: 14, height: 14, borderColor: 'rgba(255,255,255,0.35)', borderTopColor: '#fff' }} />
                  Sending...
                </>
              ) : (
                isReceipt ? 'Send Receipt via WhatsApp' : 'Send via WhatsApp'
              )}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
