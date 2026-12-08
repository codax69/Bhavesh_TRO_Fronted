import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '../services/api';

const GROUP_SECTIONS = [
  { kind: 'header', title: 'Header' },
  { kind: 'reminder', title: 'Category Renewal Reminders' },
  { kind: 'receipt', title: 'Receipt PDF Captions' },
];

const SAMPLE_VALUES = {
  name: 'Ramesh Patel',
  end_date: '25 Dec 2026',
  start_date: '26 Dec 2025',
  vehicle_number: 'GJ05AB1234',
  category: 'Insurance',
  services: 'Insurance, Fitness, PUC',
  contact_number: '9876543210',
  amount_total: '₹5,500.00',
  amount_paid: '₹3,000.00',
  amount_pending: '₹2,500.00',
  receipt_number: 'RCT-2026-0042',
};

function renderPreview(text) {
  return text.replace(/\{([a-z_]+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(SAMPLE_VALUES, key) ? SAMPLE_VALUES[key] : match,
  );
}

export default function WhatsAppTemplates() {
  const textareaRef = useRef(null);
  const selectedKeyRef = useRef('insurance');
  const draftRevisionRef = useRef(0);
  const cleanRevisionRef = useRef(0);
  const lastSyncedRef = useRef({ key: null, body: null });
  const draftBodyRef = useRef('');
  const [selectedKey, setSelectedKey] = useState('insurance');
  const [draftBody, setDraftBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['whatsapp-templates'],
    queryFn: async () => {
      const res = await api.get('/reminders/templates');
      return res.data?.data;
    },
  });

  const templates = useMemo(() => data?.templates || [], [data]);
  const placeholders = useMemo(() => data?.placeholders || [], [data]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.key === selectedKey) || templates[0] || null,
    [templates, selectedKey],
  );

  const headerTemplate = useMemo(
    () => templates.find((t) => t.key === 'header'),
    [templates],
  );

  const selectedTemplateKey = selectedTemplate?.key ?? null;
  const selectedTemplateBody = selectedTemplate?.body ?? null;
  selectedKeyRef.current = selectedTemplateKey ?? selectedKey;

  useEffect(() => {
    if (selectedTemplateKey === null || selectedTemplateBody === null) return;
    const isKeyChange = selectedTemplateKey !== lastSyncedRef.current.key;
    const isDraftClean =
      draftRevisionRef.current === cleanRevisionRef.current ||
      draftBodyRef.current === lastSyncedRef.current.body;
    lastSyncedRef.current = { key: selectedTemplateKey, body: selectedTemplateBody };

    if (isKeyChange || isDraftClean) {
      cleanRevisionRef.current = draftRevisionRef.current;
      draftBodyRef.current = selectedTemplateBody;
      setDraftBody(selectedTemplateBody);
    }
  }, [selectedTemplateKey, selectedTemplateBody]);

  const isDirty = selectedTemplate ? draftBody !== selectedTemplate.body : false;

  const updateDraft = (nextBody) => {
    draftRevisionRef.current += 1;
    if (
      lastSyncedRef.current.key === selectedKeyRef.current &&
      nextBody === lastSyncedRef.current.body
    ) {
      cleanRevisionRef.current = draftRevisionRef.current;
    }
    draftBodyRef.current = nextBody;
    setDraftBody(nextBody);
  };

  const insertPlaceholder = (token) => {
    if (saving || resetting) return;
    const tag = `{${token}}`;
    const el = textareaRef.current;
    if (!el) {
      updateDraft(`${draftBodyRef.current}${tag}`);
      return;
    }
    const start = el.selectionStart ?? draftBodyRef.current.length;
    const end = el.selectionEnd ?? draftBodyRef.current.length;
    const next = `${draftBodyRef.current.slice(0, start)}${tag}${draftBodyRef.current.slice(end)}`;
    updateDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + tag.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const handleSave = async () => {
    if (!selectedTemplate || saving || resetting) return;
    const targetKey = selectedTemplate.key;
    const bodyToSave = draftBody;
    if (targetKey !== 'header' && !bodyToSave.trim()) {
      toast.error('Template body cannot be empty.');
      return;
    }
    const submittedRevision = draftRevisionRef.current;
    setSaving(true);
    try {
      const res = await api.put(`/reminders/templates/${targetKey}`, { body: bodyToSave });
      const savedBody = res.data?.data?.body ?? bodyToSave;
      toast.success(res.data?.message || 'Template saved.');
      if (selectedKeyRef.current === targetKey) {
        lastSyncedRef.current = { key: targetKey, body: savedBody };
        if (draftRevisionRef.current === submittedRevision || draftBodyRef.current === savedBody) {
          cleanRevisionRef.current = draftRevisionRef.current;
          draftBodyRef.current = savedBody;
          setDraftBody(savedBody);
        }
      }
      await refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save template.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!selectedTemplate || resetting || saving) return;
    const targetKey = selectedTemplate.key;
    const fallbackDefault = selectedTemplate.default_body;
    setResetting(true);
    try {
      const res = await api.delete(`/reminders/templates/${targetKey}`);
      const resetBody = res.data?.data?.body ?? fallbackDefault;
      toast.success(res.data?.message || 'Template reset to default.');
      if (selectedKeyRef.current === targetKey && resetBody !== undefined) {
        lastSyncedRef.current = { key: targetKey, body: resetBody };
        draftRevisionRef.current += 1;
        cleanRevisionRef.current = draftRevisionRef.current;
        draftBodyRef.current = resetBody;
        setDraftBody(resetBody);
      }
      await refetch();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset template.');
    } finally {
      setResetting(false);
    }
  };

  const sampleOutput = useMemo(() => {
    if (!selectedTemplate) return '';
    if (selectedTemplate.kind === 'reminder') {
      const headerText = (headerTemplate?.body || '').trimEnd();
      const combined = headerText ? `${headerText}\n\n${draftBody}` : draftBody;
      return renderPreview(combined);
    }
    return renderPreview(draftBody);
  }, [selectedTemplate, headerTemplate, draftBody]);

  if (isLoading) {
    return (
      <div className="app-content">
        <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
          <div className="spinner" style={{ width: 36, height: 36, border: '3px solid #e2e8f0', borderTopColor: '#1e3a5f' }} />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="app-content">
        <div className="card">
          <div className="card-body" style={{ padding: 28, textAlign: 'center' }}>
            <p style={{ color: '#dc2626', marginBottom: 12 }}>Failed to load WhatsApp templates.</p>
            <button type="button" className="btn btn-primary" onClick={() => refetch()}>Retry</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-content">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start' }}>
        {/* Left template selector */}
        <div className="card" style={{ flex: '1 1 260px', maxWidth: '100%' }}>
          <div className="card-header">
            <h2 className="card-title" style={{ margin: 0 }}>Templates</h2>
          </div>
          <div className="card-body" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {GROUP_SECTIONS.map((group) => {
              const items = templates.filter((t) => t.kind === group.kind);
              if (!items.length) return null;
              return (
                <div key={group.kind}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 8px 6px' }}>
                    {group.title}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {items.map((item) => {
                      const active = selectedTemplate?.key === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setSelectedKey(item.key)}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '9px 10px',
                            borderRadius: 8,
                            border: active ? '1.5px solid #1e3a5f' : '1px solid transparent',
                            background: active ? '#eff6ff' : 'transparent',
                            color: active ? '#0f294a' : '#334155',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            fontSize: 13.5,
                            fontWeight: active ? 700 : 500,
                          }}
                        >
                          <span>{item.label}</span>
                          {item.is_customized && (
                            <span className="badge badge-info" style={{ fontSize: 10.5, padding: '2px 7px' }}>Custom</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right editor + live preview */}
        {selectedTemplate && (
          <div style={{ flex: '999 1 460px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 className="card-title" style={{ margin: 0 }}>{selectedTemplate.label}</h2>
                    <span className={`badge ${selectedTemplate.is_customized ? 'badge-info' : 'badge-secondary'}`}>
                      {selectedTemplate.is_customized ? 'Customized' : 'Default'}
                    </span>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                    {selectedTemplate.description}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 8, marginLeft: 'auto', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handleReset}
                    disabled={resetting || saving || (!selectedTemplate.is_customized && !isDirty)}
                  >
                    {resetting ? 'Resetting...' : 'Reset to Default'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleSave}
                    disabled={saving || resetting || (!isDirty && selectedTemplate.is_customized)}
                  >
                    {saving ? 'Saving...' : 'Save Template'}
                  </button>
                </div>
              </div>

              <div className="card-body">
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                    Click a variable to insert at cursor:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {placeholders.map((token) => (
                      <button
                        key={token}
                        type="button"
                        onClick={() => insertPlaceholder(token)}
                        disabled={saving || resetting}
                        style={{
                          padding: '4px 9px',
                          borderRadius: 6,
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
                          color: '#0f294a',
                          fontFamily: 'monospace',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: saving || resetting ? 'not-allowed' : 'pointer',
                          opacity: saving || resetting ? 0.6 : 1,
                        }}
                      >
                        {`{${token}}`}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  ref={textareaRef}
                  className="form-control"
                  rows={selectedTemplate.kind === 'reminder' ? 12 : 5}
                  value={draftBody}
                  onChange={(e) => updateDraft(e.target.value)}
                  disabled={saving || resetting}
                  placeholder={selectedTemplate.key === 'header' ? 'Leave blank to send reminders without a header' : 'Enter message format...'}
                  style={{
                    fontFamily: 'inherit',
                    lineHeight: 1.55,
                    resize: 'vertical',
                    minHeight: selectedTemplate.kind === 'reminder' ? 240 : 110,
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: '#64748b' }}>
                  <span>WhatsApp styling: *bold*, _italic_, ~strike~, ```mono```</span>
                  <span>{draftBody.length} chars</span>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title" style={{ margin: 0 }}>Sample Live Preview</h3>
              </div>
              <div className="card-body">
                <pre
                  style={{
                    margin: 0,
                    padding: 16,
                    borderRadius: 10,
                    background: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    color: '#0f172a',
                    fontFamily: 'inherit',
                    fontSize: 13.5,
                    lineHeight: 1.55,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {sampleOutput || '(Empty message)'}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
