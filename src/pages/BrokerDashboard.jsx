import { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList
} from 'recharts';
import api from '../services/api';

function StatCard({ icon, label, value, color, bgColor }) {
  return (
    <div className="stat-card">
      <div className="stat-icon" style={{ background: bgColor }}>
        {icon}
      </div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value" style={{ color }}>{value}</div>
      </div>
    </div>
  );
}

const CountTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 16px', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }}>
        <p style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>{label}</p>
        <p style={{ fontSize: 16, fontWeight: 700, color: '#92400e' }}>{payload[0].value.toLocaleString('en-IN')} broker records</p>
      </div>
    );
  }
  return null;
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 16px', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }}>
        <p style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>{label}</p>
        <p style={{ fontSize: 16, fontWeight: 700, color: '#92400e' }}>₹{payload[0].value.toLocaleString('en-IN')}</p>
      </div>
    );
  }
  return null;
};

const MONTHS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

// Amber/orange palette for broker dashboard to visually distinguish it

// Broker service cards (keys match BROKER_SERVICES in the broker form and the
// `categoryCounts` keys returned by /dashboard/broker-summary).
const CATEGORY_CARDS = [
  {
    key: 'transfer', label: 'Transfer', color: '#1d4ed8', bg: '#dbeafe', iconColor: '#1e40af',
    icon: <path d="M7 16V4M7 4L3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4" />,
  },
  {
    key: 'hpt', label: 'HPT', color: '#0f766e', bg: '#ccfbf1', iconColor: '#0f766e',
    icon: <path d="M20 7h-9M14 17H5M17 3l3 4-3 4M7 13l-3 4 3 4" />,
  },
  {
    key: 'hpa', label: 'HPA', color: '#7c3aed', bg: '#ede9fe', iconColor: '#7c3aed',
    icon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  },
  {
    key: 'insurance', label: 'Insurance', color: '#0369a1', bg: '#e0f2fe', iconColor: '#0369a1',
    icon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  },
  {
    key: 'permit', label: 'Permit', color: '#0891b2', bg: '#cffafe', iconColor: '#0e7490',
    icon: <path d="M2 5h20M2 10h20M7 14h10M7 19h10" />,
  },
  {
    key: 'fitness', label: 'Fitness', color: '#be185d', bg: '#fce7f3', iconColor: '#be185d',
    icon: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />,
  },
  {
    key: 'tax', label: 'Tax', color: '#b45309', bg: '#fef3c7', iconColor: '#b45309',
    icon: <path d="M6 2v20M6 2l9 8-9 8" />,
  },
  {
    key: 'odit', label: 'Odit', color: '#4338ca', bg: '#e0e7ff', iconColor: '#4338ca',
    icon: <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 12h6M9 16h4" />,
  },
  {
    key: 'other', label: 'Other', color: '#475569', bg: '#f1f5f9', iconColor: '#475569',
    icon: <path d="M12 12h.01M8 12h.01M16 12h.01M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" />,
  },
];

export default function BrokerDashboard() {
  const [summary, setSummary] = useState(null);
  const [monthly, setMonthly] = useState([]);
  const [monthlyBrokers, setMonthlyBrokers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCat, setActiveCat] = useState(null);
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [month, setMonth] = useState('');

  useEffect(() => {
    const params = {};
    if (year) params.year = year;
    if (month) params.month = month;
    Promise.all([
      api.get('/dashboard/broker-summary', { params }),
      api.get('/dashboard/broker-monthly-collection', { params }),
      api.get('/dashboard/broker-monthly-customers', { params }),
    ]).then(([sumRes, monthRes, custRes]) => {
      setSummary(sumRes.data.data);
      setMonthly(monthRes.data.data);
      setMonthlyBrokers(custRes.data.data);
    }).finally(() => setLoading(false));
  }, [year, month]);

  // The year filter no longer has an "All Years" option, so make sure the
  // selected year is always one that actually exists in the data.
  useEffect(() => {
    const years = summary?.years || [];
    if (years.length && !years.includes(Number(year))) setYear(String(years[0]));
  }, [summary, year]);

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div className="spinner" style={{ width: 36, height: 36, border: '3px solid #e2e8f0', borderTopColor: '#d97706' }} />
    </div>
  );

  return (
    <div>
      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 20 }}>
        <StatCard
          label="Total Broker Records"
          value={summary?.totalCustomers ?? 0}
          color="#92400e"
          bgColor="#fef3c7"
          icon={
            <svg width="22" height="22" fill="none" stroke="#d97706" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          }
        />
        <StatCard
          label="Total Collection"
          value={`₹${parseFloat(summary?.totalCollection || 0).toLocaleString('en-IN')}`}
          color="#065f46"
          bgColor="#d1fae5"
          icon={
            <svg width="22" height="22" fill="none" stroke="#059669" strokeWidth="2" viewBox="0 0 24 24">
              <text x="12" y="18" textAnchor="middle" fontSize="18" fontWeight="600" fill="#059669" stroke="none">₹</text>
            </svg>
          }
        />
        <StatCard
          label="Pending Collection"
          value={`₹${parseFloat(summary?.pendingCollection || 0).toLocaleString('en-IN')}`}
          color="#92400e"
          bgColor="#fef3c7"
          icon={
            <svg width="22" height="22" fill="none" stroke="#d97706" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          }
        />
      </div>

      {/* Broker Records by Category */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header" style={{ paddingBottom: 12, flexWrap: 'wrap', gap: 12 }}>
          <h2 className="card-title" style={{ margin: 0 }}>Broker Records by Service</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginLeft: 'auto' }}>
            <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600, whiteSpace: 'nowrap' }}>Filter:</span>
            <select
              className="form-control"
              style={{ width: 120, height: 34, padding: '0 8px' }}
              value={year}
              onChange={(e) => { setYear(e.target.value); setMonth(''); }}
            >
              {(summary?.years?.length ? summary.years : [new Date().getFullYear()]).map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select
              className="form-control"
              style={{ width: 120, height: 34, padding: '0 8px' }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            >
              <option value="">All Months</option>
              {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            {month && (
              <button className="btn btn-ghost btn-sm" style={{ height: 34 }} onClick={() => setMonth('')}>Clear</button>
            )}
            <span style={{ fontSize: 12, color: '#94a3b8', whiteSpace: 'nowrap' }}>
              {month ? `${MONTHS.find((m) => m.value === month)?.label} ${year}` : year}
            </span>
          </div>
        </div>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14 }}>
            {CATEGORY_CARDS.map((cat) => (
              <button
                key={cat.key}
                type="button"
                className="stat-card clickable"
                style={{ borderLeft: `4px solid ${cat.color}`, background: cat.bg, cursor: 'pointer' }}
                onClick={() => setActiveCat(cat.key)}
                title={`View ${cat.label} amounts`}
              >
                <div className="stat-icon" style={{ background: '#fff' }}>
                  <svg width="18" height="18" fill="none" stroke={cat.iconColor} strokeWidth="2" viewBox="0 0 24 24">
                    {cat.icon}
                  </svg>
                </div>
                <div>
                  <div className="stat-label">{cat.label}</div>
                  <div className="stat-value" style={{ color: cat.color }}>
                    {summary?.categoryCounts?.[cat.key] ?? 0}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20, marginTop: 20 }}>
        {/* Monthly Collection Chart */}
        <div className="card">
          <div className="card-header" style={{ paddingBottom: 12 }}>
            <h2 className="card-title">Monthly Collection</h2>
            <span style={{ fontSize: 12, color: '#64748b' }}>
              {month
                ? `Daily — ${MONTHS.find((m) => m.value === month)?.label} ${year}`
                : year ? year : 'All years'}
            </span>
          </div>
          <div className="card-body">
            {monthly.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 0' }}>
                <p>No payment data yet for broker records.</p>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={monthly} margin={{ top: 16, right: 16, bottom: 4, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={52} fill="#d97706">
                      <LabelList dataKey="total" position="top" style={{ fontSize: 10, fill: '#64748b' }} formatter={(v) => v > 0 ? (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v) : ''} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div style={{ marginTop: 12, textAlign: 'center', fontSize: 14, fontWeight: 'bold', color: '#92400e' }}>
                  Total Collection: ₹{monthly.reduce((sum, item) => sum + (parseFloat(item.total) || 0), 0).toLocaleString('en-IN')}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Monthly Broker Records Chart */}
        <div className="card">
          <div className="card-header" style={{ paddingBottom: 12 }}>
            <h2 className="card-title">Monthly Broker Records</h2>
            <span style={{ fontSize: 12, color: '#64748b' }}>
              {month
                ? `Daily — ${MONTHS.find((m) => m.value === month)?.label} ${year}`
                : year ? year : 'All years'}
            </span>
          </div>
          <div className="card-body">
            {monthlyBrokers.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 0' }}>
                <p>No broker records added yet.</p>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={monthlyBrokers} margin={{ top: 16, right: 16, bottom: 4, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                    <Tooltip content={<CountTooltip />} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={52} fill="#ea580c">
                      <LabelList dataKey="count" position="top" style={{ fontSize: 10, fill: '#64748b' }} formatter={(v) => v > 0 ? v : ''} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div style={{ marginTop: 12, textAlign: 'center', fontSize: 14, fontWeight: 'bold', color: '#92400e' }}>
                  Total Records: {monthlyBrokers.reduce((sum, item) => sum + (parseInt(item.count) || 0), 0).toLocaleString('en-IN')}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Category detail modal */}
      {(() => {
        const cat = CATEGORY_CARDS.find((c) => c.key === activeCat);
        if (!cat) return null;
        const info = summary?.categoryTotals?.[cat.key] || {};
        const total = parseFloat(info.total || 0);
        const paid = parseFloat(info.paid || 0);
        const pending = parseFloat(info.pending || 0);
        return (
          <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setActiveCat(null); }} style={{ zIndex: 1000 }}>
            <div className="modal" style={{ maxWidth: 420, width: '100%' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="stat-icon" style={{ background: cat.bg }}>
                    <svg width="16" height="16" fill="none" stroke={cat.iconColor} strokeWidth="2" viewBox="0 0 24 24">{cat.icon}</svg>
                  </span>
                  {cat.label} — Broker Summary
                </h3>
                <button className="btn btn-ghost btn-sm" onClick={() => setActiveCat(null)} aria-label="Close">
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <div className="modal-body">
                <div style={{ marginBottom: 12 }}>
                  <div className="form-label">Total {cat.label} Broker Records</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: cat.color }}>{info.count ?? 0}</div>
                </div>
                {[
                  { label: 'Total Amount', value: total, color: '#1e3a5f', bg: '#dbeafe' },
                  { label: 'Amount Paid', value: paid, color: '#065f46', bg: '#d1fae5' },
                  { label: 'Pending Amount', value: pending, color: '#92400e', bg: '#fef3c7' },
                ].map((row) => (
                  <div key={row.label} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '12px 14px', borderRadius: 10, background: row.bg, marginBottom: 8,
                  }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: row.color }}>{row.label}</span>
                    <span style={{ fontSize: 16, fontWeight: 700, color: row.color }}>&#8377;{row.value.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
              <div className="modal-footer" style={{ paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                <button className="btn btn-primary" onClick={() => setActiveCat(null)}>Close</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
