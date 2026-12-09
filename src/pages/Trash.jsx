import { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '../services/api';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';

const CATEGORY_LABELS = {
  insurance: 'Insurance',
  permit: 'Permit',
  fitness: 'Fitness',
  puc: 'PUC',
  tax: 'Tax',
  fitness_puc: 'Fitness / PUC',
  license: 'License',
  broker: 'Broker',
  transfer: 'Transfer',
  hpt: 'HPT',
  hpa: 'HPA',
  odit: 'Audit',
  other: 'Other',
};

const CATEGORY_COLORS = {
  insurance: 'badge-info',
  permit: 'badge-success',
  fitness: 'badge-warning',
  puc: 'badge-info',
  tax: 'badge-danger',
  license: 'badge-danger',
  transfer: 'badge-indigo',
};

const CASE_TYPE_LABELS = {
  mobile_otp: 'Mobile OTP',
  aadhaar_otp: 'Aadhaar OTP',
};

const ITEMS_PER_PAGE = 15;

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getServiceList(record) {
  const details = record.service_details || {};
  if (record.is_broker) {
    const broker = details.broker || {};
    const keys = Array.isArray(broker.services) && broker.services.length
      ? broker.services
      : Array.isArray(record.categories) && record.categories.length
        ? record.categories
        : [record.category || 'broker'];
    return [...new Set(keys.filter(Boolean))].map((key) => {
      const base = CATEGORY_LABELS[key] || key;
      const otherText = typeof broker.other_service === 'string' ? broker.other_service.trim() : '';
      return {
        key,
        label: key === 'other' && otherText ? `Other (${otherText})` : base,
        detail: null,
      };
    });
  }

  const keys = Array.isArray(record.categories) && record.categories.length
    ? record.categories
    : record.category
      ? [record.category]
      : [];
  return [...new Set(keys.filter(Boolean))].map((key) => {
    const d = details[key] && typeof details[key] === 'object' ? details[key] : {};
    return {
      key,
      label: CATEGORY_LABELS[key] || key,
      detail: d,
    };
  });
}

export default function Trash() {
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'customer' | 'broker'
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [restoringId, setRestoringId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [detailRecord, setDetailRecord] = useState(null);
  const detailDialogRef = useRef(null);
  const queryClient = useQueryClient();

  useLayoutEffect(() => {
    if (!detailRecord || !detailDialogRef.current) return undefined;
    const dialog = detailDialogRef.current;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[autofocus]')?.focus();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [detailRecord]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(id);
  }, [search]);

  const {
    data: trashedRecords = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['customers-trash', { search: debouncedSearch }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      params.set('page_size', '10000');
      const res = await api.get('/customers/trash', { params });
      return res.data?.data || [];
    },
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const invalidateRelated = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['customers-trash'] });
    queryClient.invalidateQueries({ queryKey: ['customers'] });
    queryClient.invalidateQueries({ queryKey: ['brokers'] });
    queryClient.invalidateQueries({ queryKey: ['category'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['receipts'] });
    queryClient.invalidateQueries({ queryKey: ['remarks'] });
  }, [queryClient]);

  const counts = useMemo(() => {
    let customer = 0;
    let broker = 0;
    for (const r of trashedRecords) {
      if (r.is_broker) broker += 1;
      else customer += 1;
    }
    return { all: trashedRecords.length, customer, broker };
  }, [trashedRecords]);

  const filtered = useMemo(() => {
    if (typeFilter === 'customer') return trashedRecords.filter((r) => !r.is_broker);
    if (typeFilter === 'broker') return trashedRecords.filter((r) => r.is_broker);
    return trashedRecords;
  }, [trashedRecords, typeFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, debouncedSearch]);

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
    setCurrentPage((prev) => Math.min(prev, maxPage));
  }, [filtered.length]);

  const handleRestore = async (id, name) => {
    if (restoringId || deleting) return;
    setRestoringId(id);
    try {
      await api.post(`/customers/${id}/restore`);
      toast.success(`Restored "${name}"`);
      setDetailRecord((current) => (current?.id === id ? null : current));
      invalidateRelated();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Restore failed');
    } finally {
      setRestoringId(null);
    }
  };

  const confirmPermanentDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/customers/${deleteTarget.id}/permanent`);
      toast.success('Record permanently deleted');
      if (detailRecord?.id === deleteTarget.id) setDetailRecord(null);
      setDeleteTarget(null);
      invalidateRelated();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Permanent delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const paginated = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="app-content">
      {/* Filters Bar */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: '14px 20px', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', background: '#f1f5f9', borderRadius: 8, padding: 3, gap: 2 }}>
            {[
              { key: 'all', label: `All (${counts.all})` },
              { key: 'customer', label: `Customers (${counts.customer})` },
              { key: 'broker', label: `Brokers (${counts.broker})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: typeFilter === tab.key ? 700 : 500,
                  background: typeFilter === tab.key ? '#1e3a5f' : 'transparent',
                  color: typeFilter === tab.key ? '#fff' : '#64748b',
                  transition: 'all 0.15s',
                  whiteSpace: 'nowrap',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            className="form-control"
            style={{ maxWidth: 320 }}
            placeholder="Search name, contact, vehicle, broker, RTO, city…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <span style={{ fontSize: 13, color: '#64748b' }}>
            {filtered.length} trashed record{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        {isLoading ? (
          <div style={{ padding: 60, textAlign: 'center' }}>
            <div className="spinner" style={{ width: 32, height: 32, border: '3px solid #e2e8f0', borderTopColor: '#1e3a5f', margin: '0 auto' }} />
          </div>
        ) : isError ? (
          <div className="empty-state">
            <h3>Failed to load trash</h3>
            <p>Could not fetch deleted records from the server.</p>
            <button type="button" className="btn btn-primary" onClick={() => refetch()}>Retry</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <svg width="56" height="56" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
            <h3>Trash is empty</h3>
            <p>Deleted customers and brokers appear here with all their data until restored or permanently deleted.</p>
          </div>
        ) : (
          <div className="table-wrapper" style={{ opacity: isFetching ? 0.9 : 1, transition: 'opacity 0.2s ease' }}>
            <table>
              <thead>
                <tr>
                  <th>Name / Type</th>
                  <th>Contact</th>
                  <th>Services</th>
                  <th>Vehicle / Work Info</th>
                  <th>Deleted On</th>
                  <th>Total</th>
                  <th>Paid</th>
                  <th>Pending</th>
                  <th>Remarks</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((c) => {
                  const services = getServiceList(c);
                  const workInfo = c.is_broker
                    ? [
                        c.vehicle_number,
                        c.rto_name ? `RTO: ${c.rto_name}` : null,
                        c.application_number ? `App: ${c.application_number}` : null,
                      ]
                        .filter(Boolean)
                        .join(' • ')
                    : [
                        c.vehicle_number,
                        c.reference_name ? `Ref: ${c.reference_name}` : null,
                        c.end_date ? `Exp: ${formatDate(c.end_date)}` : null,
                      ]
                        .filter(Boolean)
                        .join(' • ');
                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
                          <span>{c.name}</span>
                          {c.is_broker ? (
                            <span className="badge badge-warning" style={{ fontSize: 10 }}>
                              Broker{c.broker_name ? `: ${c.broker_name}` : ''}
                            </span>
                          ) : (
                            <span className="badge badge-secondary" style={{ fontSize: 10 }}>Customer</span>
                          )}
                        </div>
                      </td>
                      <td>{c.contact_number || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {services.map((svc) => (
                            <span
                              key={svc.key}
                              className={`badge ${c.is_broker ? 'badge-indigo' : CATEGORY_COLORS[svc.key] || 'badge-info'}`}
                            >
                              {svc.label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td style={{ fontSize: 12, color: '#475569', maxWidth: 220 }}>
                        {workInfo || '—'}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12.5, color: '#64748b' }}>
                        {formatDateTime(c.deleted_at)}
                      </td>
                      <td>₹{parseFloat(c.amount_total || 0).toLocaleString('en-IN')}</td>
                      <td style={{ color: '#059669' }}>₹{parseFloat(c.amount_paid || 0).toLocaleString('en-IN')}</td>
                      <td style={{ color: parseFloat(c.amount_pending) > 0 ? '#dc2626' : '#059669', fontWeight: 600 }}>
                        ₹{parseFloat(c.amount_pending || 0).toLocaleString('en-IN')}
                      </td>
                      <td style={{ maxWidth: 180 }}>
                        {c.remarks_count > 0 ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span className="badge badge-warning" style={{ fontSize: 10, padding: '1px 6px' }}>{c.remarks_count}</span>
                            <span style={{ fontSize: 12, color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {c.latest_remark || ''}
                            </span>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setDetailRecord(c)}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleRestore(c.id, c.name)}
                            disabled={Boolean(restoringId) || deleting}
                          >
                            {restoringId === c.id ? 'Restoring...' : 'Restore'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() => setDeleteTarget({ id: c.id, name: c.name })}
                            disabled={restoringId === c.id || deleting}
                          >
                            Delete Forever
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && filtered.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalItems={filtered.length}
            pageSize={ITEMS_PER_PAGE}
            onPageChange={setCurrentPage}
          />
        )}
      </div>

      {/* Full Record Details Modal */}
      {detailRecord && (
        <dialog
          ref={detailDialogRef}
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailRecord(null);
          }}
          onCancel={(e) => {
            e.preventDefault();
            setDetailRecord(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="trash-record-detail-title"
          style={{
            zIndex: 1000,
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
            style={{ maxWidth: 660, width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 id="trash-record-detail-title" className="modal-title" style={{ margin: 0 }}>{detailRecord.name}</h3>
                <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#64748b' }}>
                  {detailRecord.is_broker ? 'Broker Record' : 'Customer Record'} • Deleted {formatDateTime(detailRecord.deleted_at)}
                </p>
              </div>
              <button type="button" className="modal-close" onClick={() => setDetailRecord(null)} autoFocus aria-label="Close">
                ×
              </button>
            </div>

            <div className="modal-body" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                <div>
                  <div className="form-label">Contact Number</div>
                  <div style={{ fontWeight: 600 }}>{detailRecord.contact_number || '—'}</div>
                </div>
                <div>
                  <div className="form-label">Vehicle Number</div>
                  <div style={{ fontWeight: 600 }}>{detailRecord.vehicle_number || '—'}</div>
                </div>
                {detailRecord.is_broker ? (
                  <>
                    <div>
                      <div className="form-label">Broker Name</div>
                      <div style={{ fontWeight: 600 }}>{detailRecord.broker_name || '—'}</div>
                    </div>
                    <div>
                      <div className="form-label">RTO Name</div>
                      <div>{detailRecord.rto_name || '—'}</div>
                    </div>
                    <div>
                      <div className="form-label">RTO Agent</div>
                      <div>{detailRecord.rto_agent_name || '—'}</div>
                    </div>
                    <div>
                      <div className="form-label">Application No.</div>
                      <div>{detailRecord.application_number || '—'}</div>
                    </div>
                    <div>
                      <div className="form-label">City</div>
                      <div>{detailRecord.city || '—'}</div>
                    </div>
                    <div>
                      <div className="form-label">Case Type</div>
                      <div>{CASE_TYPE_LABELS[detailRecord.case_type] || detailRecord.case_type || '—'}</div>
                    </div>
                    <div>
                      <div className="form-label">Date of Work</div>
                      <div>{formatDate(detailRecord.date_of_work)}</div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="form-label">Reference Name</div>
                      <div>{detailRecord.reference_name || '—'}</div>
                    </div>
                    <div>
                      <div className="form-label">Primary Start Date</div>
                      <div>{formatDate(detailRecord.start_date)}</div>
                    </div>
                    <div>
                      <div className="form-label">Primary End Date</div>
                      <div>{formatDate(detailRecord.end_date)}</div>
                    </div>
                  </>
                )}
              </div>

              {/* Per-service breakdown */}
              <div>
                <div className="form-label" style={{ marginBottom: 8 }}>Services Used</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {getServiceList(detailRecord).map((svc) => {
                    const d = svc.detail || {};
                    const extra = [];
                    if (d.company_name) extra.push(`Company: ${d.company_name}`);
                    if (d.policy_type) extra.push(`Policy Type: ${d.policy_type}`);
                    if (d.policy_number) extra.push(`Policy No: ${d.policy_number}`);
                    if (d.license_type) extra.push(`License Type: ${d.license_type}`);
                    if (d.license_number) extra.push(`License No: ${d.license_number}`);
                    if (d.license_dob) extra.push(`DOB: ${formatDate(d.license_dob)}`);
                    if (d.buyer_name) extra.push(`Buyer: ${d.buyer_name}`);
                    if (d.seller_name) extra.push(`Seller: ${d.seller_name}`);
                    if (d.rto_office) extra.push(`RTO Office: ${d.rto_office}`);
                    if (d.hpt_hpa) {
                      const hptLabel = d.hpt_hpa === 'both' ? 'HPT & HPA' : String(d.hpt_hpa).toUpperCase();
                      extra.push(hptLabel);
                    }
                    const start = d[`${svc.key}_start`] || d.transfer_date || d.start_date;
                    const end = d[`${svc.key}_end`] || d.end_date;

                    return (
                      <div
                        key={svc.key}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                          <span style={{ fontWeight: 700, color: '#0f294a' }}>{svc.label}</span>
                          {(start || end) && (
                            <span style={{ fontSize: 12.5, color: '#475569' }}>
                              {start ? `Start: ${formatDate(start)}` : ''}{start && end ? ' • ' : ''}{end ? `End: ${formatDate(end)}` : ''}
                            </span>
                          )}
                        </div>
                        {extra.length > 0 && (
                          <div style={{ marginTop: 4, fontSize: 12.5, color: '#64748b' }}>
                            {extra.join(' • ')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Amounts */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                <div style={{ padding: 10, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>Total</div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>₹{parseFloat(detailRecord.amount_total || 0).toLocaleString('en-IN')}</div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                  <div style={{ fontSize: 11.5, color: '#065f46' }}>Paid</div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#065f46' }}>₹{parseFloat(detailRecord.amount_paid || 0).toLocaleString('en-IN')}</div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: '#fffbeb', border: '1px solid #fde68a' }}>
                  <div style={{ fontSize: 11.5, color: '#92400e' }}>Pending</div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#92400e' }}>₹{parseFloat(detailRecord.amount_pending || 0).toLocaleString('en-IN')}</div>
                </div>
              </div>

              {(detailRecord.notes || detailRecord.latest_remark) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {detailRecord.notes && (
                    <div>
                      <div className="form-label">Notes</div>
                      <div style={{ fontSize: 13.5, color: '#334155', whiteSpace: 'pre-wrap' }}>{detailRecord.notes}</div>
                    </div>
                  )}
                  {detailRecord.latest_remark && (
                    <div>
                      <div className="form-label">Latest Remark ({detailRecord.remarks_count || 1})</div>
                      <div style={{ fontSize: 13.5, color: '#334155', whiteSpace: 'pre-wrap' }}>{detailRecord.latest_remark}</div>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#94a3b8', flexWrap: 'wrap', gap: 8 }}>
                <span>Created: {formatDateTime(detailRecord.created_at)}</span>
                <span>Updated: {formatDateTime(detailRecord.updated_at)}</span>
              </div>
            </div>

            <div className="modal-footer" style={{ paddingTop: 14, borderTop: '1px solid #e2e8f0' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setDetailRecord(null)}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-danger-ghost"
                onClick={() => setDeleteTarget({ id: detailRecord.id, name: detailRecord.name })}
                disabled={Boolean(restoringId) || deleting}
              >
                Delete Forever
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleRestore(detailRecord.id, detailRecord.name)}
                disabled={Boolean(restoringId) || deleting}
              >
                {restoringId === detailRecord.id ? 'Restoring...' : 'Restore'}
              </button>
            </div>
          </div>
        </dialog>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Forever"
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}" and all linked payments, remarks, and logs? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Forever"
        loadingLabel="Deleting..."
        loading={deleting}
        onConfirm={confirmPermanentDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
