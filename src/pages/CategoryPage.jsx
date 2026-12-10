import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { toast } from 'sonner';
import ConfirmModal from '../components/ConfirmModal';
import Pagination from '../components/Pagination';
import WhatsAppSendModal from '../components/WhatsAppSendModal';

// Quick presets for the days-wise expiry filter
const DAY_PRESETS = [7, 15, 30, 45, 60, 90];

// Category config — title, columns, badge style
const CATEGORY_CONFIG = {
  insurance: {
    title: 'Insurance',
    subtitle: 'Vehicle insurance records and renewal reminders',
    color: '#1e40af',
    bg: '#dbeafe',
    columns: [
      { key: 'name', label: 'Customer Name' },
      { key: 'contact_number', label: 'Contact' },
      { key: 'vehicle_number', label: 'Vehicle No.' },
      { key: 'start_date', label: 'Start Date', isDate: true },
      { key: 'end_date', label: 'Expiry Date', isDate: true },
      { key: 'amount_total', label: 'Total', isMoney: true },
      { key: 'amount_paid', label: 'Paid', isMoney: true },
    ],
  },
  permit: {
    title: 'Permit',
    subtitle: 'Vehicle permit records',
    color: '#065f46',
    bg: '#d1fae5',
    columns: [
      { key: 'name', label: 'Customer Name' },
      { key: 'contact_number', label: 'Contact' },
      { key: 'vehicle_number', label: 'Vehicle No.' },
      { key: 'start_date', label: 'Start Date', isDate: true },
      { key: 'end_date', label: 'Expiry Date', isDate: true },
      { key: 'amount_total', label: 'Total', isMoney: true },
      { key: 'amount_paid', label: 'Paid', isMoney: true },
    ],
  },
  fitness: {
    title: 'Fitness',
    subtitle: 'Vehicle fitness certificate records',
    color: '#92400e',
    bg: '#fef3c7',
    columns: [
      { key: 'name', label: 'Customer Name' },
      { key: 'contact_number', label: 'Contact' },
      { key: 'start_date', label: 'Fitness Start Date', isDate: true },
      { key: 'end_date', label: 'Fitness End Date', isDate: true },
      { key: 'amount_total', label: 'Total', isMoney: true },
      { key: 'amount_paid', label: 'Paid', isMoney: true },
    ],
  },
  puc: {
    title: 'PUC',
    subtitle: 'Pollution Under Control certificate records',
    color: '#0e7490',
    bg: '#cffafe',
    columns: [
      { key: 'name', label: 'Customer Name' },
      { key: 'contact_number', label: 'Contact' },
      { key: 'start_date', label: 'PUC Start Date', isDate: true },
      { key: 'end_date', label: 'PUC End Date', isDate: true },
      { key: 'amount_total', label: 'Total', isMoney: true },
      { key: 'amount_paid', label: 'Paid', isMoney: true },
    ],
  },
  tax: {
    title: 'Tax',
    subtitle: 'Road tax records',
    color: '#7c3aed',
    bg: '#ede9fe',
    columns: [
      { key: 'name', label: 'Customer Name' },
      { key: 'contact_number', label: 'Contact' },
      { key: 'vehicle_number', label: 'Vehicle No.' },
      { key: 'start_date', label: 'Tax Start Date', isDate: true },
      { key: 'end_date', label: 'Tax Expiry Date', isDate: true },
      { key: 'amount_total', label: 'Total', isMoney: true },
      { key: 'amount_paid', label: 'Paid', isMoney: true },
    ],
  },
  license: {
    title: 'License',
    subtitle: 'Driving license records and renewal reminders',
    color: '#6d28d9',
    bg: '#ede9fe',
    columns: [
      { key: 'name', label: 'Customer Name' },
      { key: 'contact_number', label: 'Contact' },
      { key: 'start_date', label: 'Issue Date', isDate: true },
      { key: 'end_date', label: 'Expiry Date', isDate: true },
      { key: 'amount_total', label: 'Total', isMoney: true },
      { key: 'amount_paid', label: 'Paid', isMoney: true },
    ],
  },
  transfer: {
    title: 'Transfer',
    subtitle: 'Vehicle transfer records (Standard & Broker)',
    color: '#4338ca',
    bg: '#e0e7ff',
    isTransfer: true,
    columns: [
      { key: 'record_type', label: 'Type' },
      { key: 'name', label: 'Customer Name' },
      { key: 'contact_number', label: 'Contact' },
      { key: 'vehicle_number', label: 'Vehicle No.' },
      { key: 'broker_name', label: 'Broker Name' },
      { key: 'buyer_name', label: 'Buyer Name' },
      { key: 'seller_name', label: 'Seller Name' },
      { key: 'transfer_date', label: 'Transfer Date', isDate: true },
      { key: 'date_of_work', label: 'Work Date', isDate: true },
      { key: 'rto_office', label: 'RTO Office' },
      { key: 'rto_name', label: 'RTO Name' },
      { key: 'rto_agent_name', label: 'RTO Agent' },
      { key: 'application_number', label: 'App No.' },
      { key: 'city', label: 'City' },
      { key: 'case_type', label: 'Case Type' },
      { key: 'hpt_hpa', label: 'HPT / HPA' },
      { key: 'services', label: 'Services' },
      { key: 'reference_name', label: 'Reference' },
      { key: 'notes', label: 'Notes' },
      { key: 'latest_remark', label: 'Remarks' },
      { key: 'amount_total', label: 'Total', isMoney: true },
      { key: 'amount_paid', label: 'Paid', isMoney: true },
      { key: 'amount_pending', label: 'Pending', isMoney: true },
    ],
  },
};

const SERVICE_LABELS = {
  insurance: 'Insurance',
  permit: 'Permit',
  fitness: 'Fitness',
  puc: 'PUC',
  tax: 'Tax',
  fitness_puc: 'Fitness / PUC',
  license: 'License',
  transfer: 'Transfer',
  hpt: 'HPT',
  hpa: 'HPA',
  odit: 'Audit',
  other: 'Other',
  broker: 'Broker',
};

const HPT_HPA_LABELS = {
  hpt: 'HPT',
  hpa: 'HPA',
  both: 'HPT & HPA',
};

const CASE_TYPE_LABELS = {
  mobile_otp: 'Mobile OTP',
  aadhar_otp: 'Aadhaar OTP',
  aadhaar_otp: 'Aadhaar OTP',
};

function formatDateCell(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function formatMoney(value) {
  return `₹${parseFloat(value || 0).toLocaleString('en-IN')}`;
}

function getCustomerServiceLabels(c) {
  const brokerServices = c.service_details?.broker?.services;
  const rawKeys = c.is_broker && Array.isArray(brokerServices) && brokerServices.length
    ? brokerServices
    : Array.isArray(c.categories) && c.categories.length
      ? c.categories
      : c.category ? [c.category] : [];
  const otherText = (c.other_service || c.service_details?.broker?.other_service || '').trim();
  return [...new Set(rawKeys.filter(Boolean))].map((key) => {
    const base = SERVICE_LABELS[key] || key;
    return key === 'other' && otherText ? `${base} (${otherText})` : base;
  });
}

function matchesTransferSearch(c, needle) {
  const fields = [
    c.name,
    c.contact_number,
    c.vehicle_number,
    c.broker_name,
    c.buyer_name,
    c.seller_name,
    c.rto_office,
    c.rto_name,
    c.rto_agent_name,
    c.application_number,
    c.city,
    c.reference_name,
    c.notes,
    c.latest_remark,
    HPT_HPA_LABELS[c.hpt_hpa],
    CASE_TYPE_LABELS[c.case_type],
    ...getCustomerServiceLabels(c),
  ];
  return fields.some((value) => typeof value === 'string' && value.toLowerCase().includes(needle));
}

function renderCell(c, col) {
  if (col.key === 'record_type') {
    return (
      <span className={`badge ${c.is_broker ? 'badge-primary' : 'badge-info'}`} style={{ whiteSpace: 'nowrap' }}>
        {c.is_broker ? 'Broker' : 'Standard'}
      </span>
    );
  }
  if (col.key === 'case_type') {
    if (!c.case_type) return '—';
    const isAadhaar = c.case_type === 'aadhar_otp' || c.case_type === 'aadhaar_otp';
    return (
      <span className={`badge ${isAadhaar ? 'badge-warning' : 'badge-info'}`} style={{ whiteSpace: 'nowrap' }}>
        {CASE_TYPE_LABELS[c.case_type] || c.case_type}
      </span>
    );
  }
  if (col.key === 'hpt_hpa') {
    if (!c.hpt_hpa) return '—';
    return (
      <span className="badge badge-indigo" style={{ whiteSpace: 'nowrap' }}>
        {HPT_HPA_LABELS[c.hpt_hpa] || c.hpt_hpa}
      </span>
    );
  }
  if (col.key === 'services') {
    const labels = getCustomerServiceLabels(c);
    if (!labels.length) return '—';
    return (
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', minWidth: 120 }}>
        {labels.map((label) => (
          <span key={label} className="badge badge-secondary" style={{ whiteSpace: 'nowrap' }}>
            {label}
          </span>
        ))}
      </div>
    );
  }
  if (col.key === 'latest_remark') {
    if (!c.latest_remark && !c.remarks_count) return '—';
    return (
      <div style={{ minWidth: 150, maxWidth: 240, whiteSpace: 'normal' }}>
        {c.latest_remark ? <span>{c.latest_remark}</span> : null}
        {c.remarks_count > 0 && (
          <span className="badge badge-secondary" style={{ marginLeft: c.latest_remark ? 6 : 0, whiteSpace: 'nowrap' }}>
            {c.remarks_count} {c.remarks_count === 1 ? 'remark' : 'remarks'}
          </span>
        )}
      </div>
    );
  }
  if (col.key === 'notes') {
    return c.notes ? (
      <div style={{ minWidth: 140, maxWidth: 240, whiteSpace: 'normal' }}>{c.notes}</div>
    ) : '—';
  }
  if (col.isDate) {
    return <span style={{ whiteSpace: 'nowrap' }}>{formatDateCell(c[col.key])}</span>;
  }
  if (col.isMoney) {
    const num = parseFloat(c[col.key] || 0);
    const color = col.key === 'amount_pending' && num > 0 ? '#dc2626' : col.key === 'amount_paid' && num > 0 ? '#16a34a' : undefined;
    return <span style={{ whiteSpace: 'nowrap', fontWeight: col.key === 'amount_pending' && num > 0 ? 600 : undefined, color }}>{formatMoney(c[col.key])}</span>;
  }
  return <span style={{ whiteSpace: 'nowrap' }}>{c[col.key] || '—'}</span>;
}

function getDaysUntilExpiry(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const parts = typeof dateStr === 'string'
    ? dateStr.split('T')[0].split('-').map(Number)
    : [dateStr.getFullYear(), dateStr.getMonth() + 1, dateStr.getDate()];

  const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
  expiry.setHours(0, 0, 0, 0);

  const diffMs = expiry.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

function isExpiringSoon(dateStr, days = 30) {
  const diffDays = getDaysUntilExpiry(dateStr);
  return diffDays !== null && diffDays >= 0 && diffDays <= days;
}

export default function CategoryPage({ category }) {
  const config = CATEGORY_CONFIG[category];
  const isTransfer = Boolean(config?.isTransfer);
  const [whatsAppTarget, setWhatsAppTarget] = useState(null);
  const [filter, setFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [agentFilter, setAgentFilter] = useState('');
  const [daysFilter, setDaysFilter] = useState(null);
  const [customDays, setCustomDays] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: customers = [], isLoading: loading, isFetching: refreshing, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ['category', category, isTransfer],
    queryFn: async () => {
      const baseParams = isTransfer
        ? { category, include_brokers: 'true', page_size: 10000 }
        : { category, page_size: 10000 };
      const all = [];
      let page = 1;
      while (true) {
        const res = await api.get('/customers', { params: { ...baseParams, page } });
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        all.push(...rows);
        const total = typeof res.data?.total === 'number' ? res.data.total : all.length;
        if (!res.data?.next || rows.length === 0 || all.length >= total) {
          break;
        }
        page += 1;
      }
      return all;
    },
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const load = useCallback(async () => {
    const res = await refetch();
    if (res.isError) {
      toast.error('Failed to load records');
    }
  }, [refetch]);

  useEffect(() => {
    setFilter('all');
    setPaymentFilter('all');
    setSearch('');
    setAgentFilter('');
    setDaysFilter(null);
    setCustomDays('');
    setCurrentPage(1);
  }, [category]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, paymentFilter, search, agentFilter, daysFilter, customDays]);

  const handleSend = (customer) => {
    setWhatsAppTarget(customer);
  };

  const handleDelete = (customer) => {
    setDeleteTarget(customer);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/customers/${deleteTarget.id}`);
      toast.success('Customer moved to trash');
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['category', category] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['brokers'] });
      queryClient.invalidateQueries({ queryKey: ['customers-trash'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['receipts'] });
      queryClient.invalidateQueries({ queryKey: ['remarks'] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const expiredList = isTransfer ? [] : customers.filter((c) => {
    const days = getDaysUntilExpiry(c.end_date);
    return days !== null && days < 0;
  });
  const expiredCount = expiredList.length;

  // Customers expiring within 1 month (not yet expired)
  const expiringList = isTransfer ? [] : customers.filter((c) => isExpiringSoon(c.end_date));
  const expiringCount = expiringList.length;

  // Active: no expiry date, or expiry more than 1 month away
  const activeList = isTransfer ? [] : customers.filter((c) => {
    const days = getDaysUntilExpiry(c.end_date);
    return days === null || days > 30;
  });
  const activeCount = activeList.length;

  const standardCount = isTransfer ? customers.filter((c) => !c.is_broker).length : 0;
  const brokerCount = isTransfer ? customers.filter((c) => c.is_broker).length : 0;
  const totalPending = isTransfer
    ? customers.reduce((sum, c) => sum + Math.max(0, parseFloat(c.amount_pending || 0)), 0)
    : 0;

  const trimmedSearch = search.trim().toLowerCase();
  const trimmedAgent = agentFilter.trim().toLowerCase();
  const filteredCustomers = isTransfer
    ? customers.filter((c) => {
      if (filter === 'standard' && c.is_broker) return false;
      if (filter === 'broker' && !c.is_broker) return false;
      const pending = parseFloat(c.amount_pending || 0);
      if (paymentFilter === 'pending' && pending <= 0) return false;
      if (paymentFilter === 'paid' && pending > 0) return false;
      if (trimmedAgent && !(c.rto_agent_name || '').toLowerCase().includes(trimmedAgent)) return false;
      if (trimmedSearch && !matchesTransferSearch(c, trimmedSearch)) return false;
      return true;
    })
    : daysFilter !== null
      ? customers.filter((c) => {
        const days = getDaysUntilExpiry(c.end_date);
        return days !== null && days >= 0 && days <= daysFilter;
      })
      : filter === 'expired' ? expiredList
        : filter === 'expiring' ? expiringList
          : filter === 'active' ? activeList
            : customers;

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(filteredCustomers.length / ITEMS_PER_PAGE));
    if (currentPage > maxPage) {
      setCurrentPage(maxPage);
    }
  }, [filteredCustomers.length, currentPage]);

  const clearTransferFilters = () => {
    setFilter('all');
    setPaymentFilter('all');
    setSearch('');
    setAgentFilter('');
  };

  const hasTransferFilter = isTransfer && (filter !== 'all' || paymentFilter !== 'all' || trimmedSearch !== '' || trimmedAgent !== '');

  const FILTER_LABELS = { all: config.title, active: 'Active', expiring: 'Expiring', expired: 'Expired', standard: 'Standard', broker: 'Broker' };
  const activeFilterLabel = isTransfer
    ? 'filtered Transfer'
    : daysFilter !== null
      ? `Expiring in ${daysFilter} day${daysFilter === 1 ? '' : 's'}`
      : FILTER_LABELS[filter];

  const selectDays = (value) => {
    if (value === null || value === '') {
      setDaysFilter(null);
      setCustomDays('');
    } else {
      setDaysFilter(Number(value));
      setCustomDays(String(value));
      setFilter('all');
    }
  };

  const cards = isTransfer
    ? [
      {
        key: 'all',
        active: filter === 'all' && paymentFilter === 'all',
        label: 'Total Transfer Records',
        value: customers.length,
        color: config.color,
        bg: config.bg,
        onClick: () => { setFilter('all'); setPaymentFilter('all'); },
        icon: (
          <svg width="22" height="22" fill="none" stroke={config.color} strokeWidth="2" viewBox="0 0 24 24">
            <polyline points="17 1 21 5 17 9" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        ),
      },
      {
        key: 'standard',
        active: filter === 'standard',
        label: 'Standard Transfer',
        value: standardCount,
        color: '#1e40af',
        bg: '#dbeafe',
        onClick: () => setFilter((prev) => (prev === 'standard' ? 'all' : 'standard')),
        icon: (
          <svg width="22" height="22" fill="none" stroke="#1e40af" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
          </svg>
        ),
      },
      {
        key: 'broker',
        active: filter === 'broker',
        label: 'Broker Transfer',
        value: brokerCount,
        color: '#1e3a5f',
        bg: '#e8eef6',
        onClick: () => setFilter((prev) => (prev === 'broker' ? 'all' : 'broker')),
        icon: (
          <svg width="22" height="22" fill="none" stroke="#1e3a5f" strokeWidth="2" viewBox="0 0 24 24">
            <rect x="2" y="7" width="20" height="14" rx="2" />
            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
          </svg>
        ),
      },
      {
        key: 'pending',
        active: paymentFilter === 'pending',
        label: 'Total Pending',
        value: formatMoney(totalPending),
        color: '#dc2626',
        bg: '#fee2e2',
        onClick: () => setPaymentFilter((prev) => (prev === 'pending' ? 'all' : 'pending')),
        icon: (
          <svg width="22" height="22" fill="none" stroke="#dc2626" strokeWidth="2" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        ),
      },
    ]
    : [
      {
        key: 'all',
        active: filter === 'all',
        label: `Total ${config.title} Customers`,
        value: customers.length,
        color: config.color,
        bg: config.bg,
        onClick: () => { setFilter('all'); setDaysFilter(null); setCustomDays(''); },
        icon: (
          <svg width="22" height="22" fill="none" stroke={config.color} strokeWidth="2" viewBox="0 0 24 24">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        key: 'active',
        active: filter === 'active',
        label: 'Active',
        value: activeCount,
        color: '#16a34a',
        bg: '#dcfce7',
        onClick: () => { setFilter('active'); setDaysFilter(null); setCustomDays(''); },
        icon: (
          <svg width="22" height="22" fill="none" stroke="#16a34a" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        ),
      },
      {
        key: 'expiring',
        active: filter === 'expiring',
        label: 'Expiring in 1 Month',
        value: expiringCount,
        color: '#d97706',
        bg: '#fef3c7',
        onClick: () => { setFilter('expiring'); setDaysFilter(null); setCustomDays(''); },
        icon: (
          <svg width="22" height="22" fill="none" stroke="#d97706" strokeWidth="2" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        ),
      },
      {
        key: 'expired',
        active: filter === 'expired',
        label: 'Expired',
        value: expiredCount,
        color: '#dc2626',
        bg: '#fee2e2',
        onClick: () => { setFilter('expired'); setDaysFilter(null); setCustomDays(''); },
        icon: (
          <svg width="22" height="22" fill="none" stroke="#dc2626" strokeWidth="2" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        ),
      },
    ];

  return (
    <div className="app-content">
      {isTransfer ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body" style={{ padding: '12px 20px', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              className="form-control"
              style={{ flex: '1 1 220px', maxWidth: 300 }}
              placeholder="Search name, contact, vehicle, buyer, seller, broker, RTO, app no..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <input
              type="text"
              className="form-control"
              style={{ maxWidth: 190 }}
              placeholder="Filter by agent name..."
              aria-label="Filter by agent name"
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
            />
            <select
              className="form-control"
              style={{ maxWidth: 160 }}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Filter by record type"
            >
              <option value="all">All Types</option>
              <option value="standard">Standard Only</option>
              <option value="broker">Broker Only</option>
            </select>
            <select
              className="form-control"
              style={{ maxWidth: 170 }}
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              aria-label="Filter by payment status"
            >
              <option value="all">All Payments</option>
              <option value="pending">Pending Due</option>
              <option value="paid">Fully Paid</option>
            </select>
            {hasTransferFilter && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearTransferFilters}>
                Clear
              </button>
            )}
            <span style={{ fontSize: 13, color: '#94a3b8' }}>
              {hasTransferFilter
                ? `${filteredCustomers.length} of ${customers.length} record${customers.length !== 1 ? 's' : ''}`
                : `${customers.length} record${customers.length !== 1 ? 's' : ''}`}
            </span>
          </div>
        </div>
      ) : (
        /* Days-wise expiry filter */
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body" style={{ padding: '12px 20px', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>Expiry within:</span>
            <select
              className="form-control"
              style={{ maxWidth: 170 }}
              value={daysFilter === null ? '' : String(daysFilter)}
              onChange={(e) => selectDays(e.target.value)}
            >
              <option value="">All days</option>
              {DAY_PRESETS.map((d) => (
                <option key={d} value={d}>Next {d} days</option>
              ))}
              {daysFilter !== null && !DAY_PRESETS.includes(daysFilter) && (
                <option value={daysFilter}>{daysFilter} days (custom)</option>
              )}
            </select>
            <input
              type="number"
              min="0"
              className="form-control"
              style={{ maxWidth: 150 }}
              placeholder="Custom days…"
              value={customDays}
              onChange={(e) => {
                const v = e.target.value;
                setCustomDays(v);
                if (v !== '' && Number(v) >= 0) {
                  selectDays(v);
                } else {
                  setDaysFilter(null);
                }
              }}
            />
            {daysFilter !== null && (
              <button className="btn btn-ghost btn-sm" onClick={() => selectDays('')}>Clear</button>
            )}
            <span style={{ fontSize: 13, color: '#94a3b8' }}>
              {daysFilter !== null ? `${filteredCustomers.length} expiring in ${daysFilter} day${daysFilter === 1 ? '' : 's'}` : `${customers.length} record${customers.length !== 1 ? 's' : ''}`}
            </span>
          </div>
        </div>
      )}

      {/* Summary stat cards — click to filter the table */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
        gap: 12,
        marginBottom: 16,
      }}>
        {cards.map((card) => (
          <button
            key={card.key}
            type="button"
            className={`stat-card clickable ${card.active ? 'active' : ''}`}
            style={{ borderLeft: `4px solid ${card.color}` }}
            onClick={card.onClick}
            title={`Filter: ${card.label}`}
          >
            <div className="stat-icon" style={{ background: card.bg }}>
              {card.icon}
            </div>
            <div>
              <div className="stat-label">{card.label}</div>
              <div className="stat-value" style={{ color: card.color }}>
                {loading ? '—' : card.value}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="card">
        {loading || isPlaceholderData ? (
          <div style={{ padding: 60, textAlign: 'center' }}>
            <div className="spinner" style={{ width: 32, height: 32, border: '3px solid #e2e8f0', borderTopColor: '#1e3a5f', margin: '0 auto' }} />
          </div>
        ) : isError ? (
          <div className="empty-state">
            <h3>Failed to load {config.title} records</h3>
            <p>Could not fetch data from the server.</p>
            <button className="btn btn-primary" onClick={load}>Retry</button>
          </div>
        ) : customers.length === 0 ? (
          <div className="empty-state">
            <h3>No {config.title} records</h3>
            <p>
              {isTransfer
                ? 'Add Standard or Broker records and assign the Transfer service to see them here.'
                : `Add customers from the "All Customers" section and assign the ${config.title} category.`}
            </p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="empty-state">
            <h3>No {activeFilterLabel} records</h3>
            <p>Nothing matches the current filter.</p>
            <button
              className="btn btn-primary"
              onClick={isTransfer ? clearTransferFilters : () => { setFilter('all'); setDaysFilter(null); setCustomDays(''); }}
            >
              Show all records
            </button>
          </div>
        ) : (
          <div className="table-wrapper" style={{ opacity: refreshing ? 0.9 : 1, transition: 'opacity 0.2s ease' }}>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  {config.columns.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                  <th>Status</th>
                  <th>{isTransfer ? 'WhatsApp' : 'Send Reminder'}</th>
                  <th>Edit</th>
                  <th>Delete</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map((c, idx) => {
                  const daysUntilExpiry = isTransfer ? null : getDaysUntilExpiry(c.end_date);
                  const expiring = !isTransfer && isExpiringSoon(c.end_date);
                  const expired = !isTransfer && daysUntilExpiry !== null && daysUntilExpiry < 0;
                  const pendingAmount = parseFloat(c.amount_pending || 0);
                  return (
                    <tr key={c.id} className={expiring ? 'expiring' : ''}>
                      <td style={{ color: '#94a3b8', fontSize: 12 }}>{(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}</td>
                      {config.columns.map((col) => (
                        <td key={col.key}>
                          {renderCell(c, col)}
                        </td>
                      ))}
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {isTransfer ? (
                          pendingAmount > 0 ? (
                            <span className="badge badge-danger">Pending</span>
                          ) : (
                            <span className="badge badge-success">✓ Paid</span>
                          )
                        ) : expiring ? (
                          <span className="badge badge-warning">
                            ⚠️ {daysUntilExpiry === 0 ? 'Expires today' : daysUntilExpiry === 1 ? 'Expires in 1 day' : `Expires in ${daysUntilExpiry} days`}
                          </span>
                        ) : expired ? (
                          <span className="badge badge-danger">
                            Expired {Math.abs(daysUntilExpiry)} {Math.abs(daysUntilExpiry) === 1 ? 'day' : 'days'} ago
                          </span>
                        ) : (
                          <span className="badge badge-success">✓ Active</span>
                        )}
                      </td>
                      <td>
                        <button
                          className={`btn btn-sm ${expiring ? 'btn-accent' : 'btn-ghost'}`}
                          onClick={() => handleSend(c)}
                          title={`Preview & send WhatsApp ${isTransfer ? 'update' : 'reminder'} to ${c.name}`}
                        >
                          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.49 2 2 0 0 1 3.6 1.28h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9c1.06 1.88 2.6 3.45 4.5 4.56l1.88-1.88a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7a2 2 0 0 1 1.72 2z" />
                          </svg>
                          Send
                        </button>
                      </td>
                      <td>
                        <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/customers/${c.id}/edit`)}>Edit</button>
                      </td>
                      <td>
                        <button className="btn btn-danger-ghost btn-sm" onClick={() => handleDelete(c)} title="Delete">
                          <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            <line x1="10" y1="11" x2="10" y2="17" />
                            <line x1="14" y1="11" x2="14" y2="17" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && filteredCustomers.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalItems={filteredCustomers.length}
            pageSize={ITEMS_PER_PAGE}
            onPageChange={setCurrentPage}
          />
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Move Customer to Trash"
        message={deleteTarget ? `Move customer "${deleteTarget.name}" to Trash? You can restore it later from Trash.` : ''}
        confirmLabel="Move to Trash"
        loadingLabel="Moving..."
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />

      <WhatsAppSendModal
        open={Boolean(whatsAppTarget)}
        title={isTransfer ? 'Send WhatsApp Update' : 'Send WhatsApp Reminder'}
        subtitle={config.title}
        previewUrl={whatsAppTarget ? `/customers/${whatsAppTarget.id}/reminder-preview?category=${encodeURIComponent(category)}` : ''}
        sendUrl={whatsAppTarget ? `/customers/${whatsAppTarget.id}/send-reminder` : ''}
        sendPayload={{ category }}
        onSent={(resData) => {
          if (resData?.log_persisted === false) {
            toast.warning(resData.message);
          } else {
            toast.success(
              resData?.message ||
                `${isTransfer ? 'Message' : 'Reminder'} sent to ${whatsAppTarget?.name} via WhatsApp!`,
            );
          }
        }}
        onClose={() => setWhatsAppTarget(null)}
      />
    </div>
  );
}
