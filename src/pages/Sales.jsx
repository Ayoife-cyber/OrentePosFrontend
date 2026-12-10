import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  PlusCircle,
  Printer,
  Receipt,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  authorizeSaleRefund,
  getSale,
  getSaleReceipt,
  getSales,
  recordSalePayment,
} from '../services/saleService.js';
import { getStaff } from '../services/staffService.js';
import { getErrorMessage } from '../services/api.js';
import {
  formatDateTime,
  formatMoney,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  summarizePaymentMethods,
} from '../utils/format.js';
import Spinner from '../components/Spinner.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';
import ReceiptModal from '../components/ReceiptView.jsx';
import Alert from '../components/Alert.jsx';

export default function Sales() {
  const { business, isAdmin } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const currency = business?.currency || '₦';

  const [sales, setSales] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [orderType, setOrderType] = useState('');
  const [cashier, setCashier] = useState(() => searchParams.get('cashier') || '');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!isAdmin) return;
    getStaff()
      .then((list) => setStaffList(list))
      .catch(() => {});
  }, [isAdmin]);

  // Modals
  const [detailSale, setDetailSale] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [receiptState, setReceiptState] = useState({ open: false, sale: null, business: null });

  // Inline payment / refund forms inside detail modal
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [payForm, setPayForm] = useState({ method: 'CASH', amount: '', reference: '' });
  const [showRefund, setShowRefund] = useState(false);
  const [refundForm, setRefundForm] = useState({ amount: '', method: 'CASH', reason: '', reference: '' });
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const loadSales = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSales({
        search: search.trim() || undefined,
        from: from || undefined,
        to: to || undefined,
        paymentMethod: paymentMethod || undefined,
        paymentStatus: paymentStatus || undefined,
        orderType: orderType || undefined,
        cashier: isAdmin && cashier ? cashier : undefined,
        page,
        limit: 15,
      });
      setSales(res.sales);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, from, to, paymentMethod, paymentStatus, orderType, cashier, isAdmin, page, toast]);

  useEffect(() => {
    const t = setTimeout(() => loadSales(), 200);
    return () => clearTimeout(t);
  }, [loadSales]);

  const openDetails = async (id) => {
    setDetailLoading(true);
    setShowAddPayment(false);
    setShowRefund(false);
    setActionError('');
    try {
      const sale = await getSale(id);
      setDetailSale(sale);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const openReceipt = async (id) => {
    try {
      const res = await getSaleReceipt(id);
      setReceiptState({ open: true, sale: res.sale, business: res.business });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!detailSale) return;
    setActionError('');
    setActionBusy(true);
    try {
      const updated = await recordSalePayment(detailSale._id, {
        method: payForm.method,
        amount: Number(payForm.amount),
        reference: payForm.reference.trim(),
      });
      setDetailSale(updated);
      setShowAddPayment(false);
      toast.success('Payment recorded.');
      loadSales();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleAuthorizeRefund = async (e) => {
    e.preventDefault();
    if (!detailSale) return;
    setActionError('');
    setActionBusy(true);
    try {
      const updated = await authorizeSaleRefund(detailSale._id, {
        amount: Number(refundForm.amount),
        method: refundForm.method,
        reason: refundForm.reason.trim(),
        reference: refundForm.reference.trim(),
      });
      setDetailSale(updated);
      setShowRefund(false);
      toast.success('Refund authorized and recorded.');
      loadSales();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setFrom('');
    setTo('');
    setPaymentMethod('');
    setPaymentStatus('');
    setOrderType('');
    setCashier('');
    if (searchParams.has('cashier')) setSearchParams({});
    setPage(1);
  };

  const refundableBalance = detailSale
    ? Math.max(0, Math.round((detailSale.amountPaid - detailSale.refundedAmount) * 100) / 100)
    : 0;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sales History</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Search transactions, collect pending balances, reprint receipts, and record authorized refunds.
          </p>
        </div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {pagination.total} transaction{pagination.total === 1 ? '' : 's'}
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative sm:col-span-2">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Receipt #, customer name, or table…"
            className="h-10 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-9 text-sm focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <input
          type="date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setPage(1);
          }}
          aria-label="From date"
          className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            setPage(1);
          }}
          aria-label="To date"
          className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
        />

        <select
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All methods</option>
          <option value="CASH">Cash</option>
          <option value="BANK_TRANSFER">Bank Transfer</option>
          <option value="CARD">Card</option>
        </select>

        <div className="flex gap-2">
          <select
            value={orderType}
            onChange={(e) => {
              setOrderType(e.target.value);
              setPage(1);
            }}
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All types</option>
            <option value="DINE_IN">Dine-in</option>
            <option value="TAKEAWAY">Takeaway</option>
          </select>
          <select
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All status</option>
            <option value="PAID">Paid</option>
            <option value="PARTIALLY_PAID">Partial</option>
            <option value="PENDING">Pending</option>
            <option value="PARTIALLY_REFUNDED">Part. Refunded</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>

        {isAdmin && (
          <select
            value={cashier}
            onChange={(e) => {
              setCashier(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by cashier"
            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm sm:col-span-2 lg:col-span-2 dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All staff / cashiers</option>
            {staffList.map((member) => (
              <option key={member._id} value={member._id}>
                {member.fullName} ({member.role})
              </option>
            ))}
          </select>
        )}

        {(search || from || to || paymentMethod || paymentStatus || orderType || cashier) && (
          <div className="flex items-center sm:col-span-2 lg:col-span-4">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-amber-deep hover:underline dark:text-amber"
            >
              Clear all filters
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner size={28} className="text-amber" />
        </div>
      ) : !sales.length ? (
        <EmptyState
          icon={Receipt}
          title="No transactions found"
          description="No sales match your current filters."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Receipt #</th>
                  <th className="px-4 py-3 font-semibold">Date & Time</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Cashier</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {sales.map((sale) => (
                  <tr key={sale._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold">{sale.receiptNumber}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{formatDateTime(sale.createdAt)}</td>
                    <td className="px-4 py-3">{sale.customerName || 'Walk-in'}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="font-medium">{ORDER_TYPE_LABELS[sale.orderType]}</span>
                      {sale.tableNumber && <span className="ml-1 text-xs text-slate-500">T-{sale.tableNumber}</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">{sale.cashierName}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {summarizePaymentMethods(sale.payments)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={sale.paymentStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="font-semibold">{formatMoney(sale.total, currency)}</div>
                      {sale.balance > 0 && (
                        <div className="text-[11px] font-medium text-amber-deep dark:text-amber">
                          Bal: {formatMoney(sale.balance, currency)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetails(sale._id)}
                          title="View transaction details"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <Eye size={13} />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openReceipt(sale._id)}
                          title="Reprint receipt"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <Printer size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.pages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs dark:border-slate-800">
              <span className="text-slate-500">
                Page {pagination.page} of {pagination.pages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium disabled:opacity-40 dark:border-slate-700"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium disabled:opacity-40 dark:border-slate-700"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Transaction Details Modal */}
      <Modal
        open={Boolean(detailSale) || detailLoading}
        onClose={() => setDetailSale(null)}
        title={detailSale ? `Transaction ${detailSale.receiptNumber}` : 'Loading transaction…'}
        subtitle={detailSale ? `${formatDateTime(detailSale.createdAt)} · Cashier: ${detailSale.cashierName}` : ''}
        size="lg"
        footer={
          detailSale && (
            <>
              {detailSale.balance > 0 &&
                detailSale.paymentStatus !== 'REFUNDED' &&
                detailSale.paymentStatus !== 'PARTIALLY_REFUNDED' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRefund(false);
                      setShowAddPayment((v) => !v);
                      setPayForm({ method: 'CASH', amount: String(detailSale.balance), reference: '' });
                      setActionError('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <PlusCircle size={15} />
                    Record Payment
                  </button>
                )}

              {isAdmin && refundableBalance > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAddPayment(false);
                    setShowRefund((v) => !v);
                    setRefundForm({
                      amount: String(refundableBalance),
                      method: detailSale.payments?.[0]?.method || 'CASH',
                      reason: '',
                      reference: '',
                    });
                    setActionError('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 px-3.5 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/60"
                >
                  <RotateCcw size={15} />
                  Authorize Refund
                </button>
              )}

              <button
                type="button"
                onClick={() => openReceipt(detailSale._id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white"
              >
                <Printer size={15} />
                Reprint Receipt
              </button>
            </>
          )
        }
      >
        {detailLoading || !detailSale ? (
          <div className="flex justify-center py-12">
            <Spinner size={24} className="text-amber" />
          </div>
        ) : (
          <div className="space-y-5">
            {actionError && <Alert>{actionError}</Alert>}

            {/* Status & Context */}
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-4 dark:bg-slate-950">
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-1">
                  <StatusBadge status={detailSale.paymentStatus} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Order Type</p>
                <p className="mt-1 font-semibold">
                  {ORDER_TYPE_LABELS[detailSale.orderType]}
                  {detailSale.tableNumber ? ` (Table ${detailSale.tableNumber})` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Customer</p>
                <p className="mt-1 font-semibold">{detailSale.customerName || 'Walk-in'}</p>
                {detailSale.customerPhone && <p className="text-xs text-slate-500">{detailSale.customerPhone}</p>}
              </div>
              <div>
                <p className="text-xs text-slate-500">Balance Due</p>
                <p className="mt-1 font-bold text-amber-deep dark:text-amber">
                  {formatMoney(detailSale.balance, currency)}
                </p>
              </div>
            </div>

            {/* Inline Record Additional Payment Form */}
            {showAddPayment && (
              <form
                onSubmit={handleRecordPayment}
                className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30"
              >
                <h4 className="text-sm font-bold">Record Payment (Balance: {formatMoney(detailSale.balance, currency)})</h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <select
                    value={payForm.method}
                    onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CARD">Card</option>
                  </select>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    placeholder="Amount"
                    value={payForm.amount}
                    onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="text"
                    placeholder="Reference (optional)"
                    value={payForm.reference}
                    onChange={(e) => setPayForm((f) => ({ ...f, reference: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddPayment(false)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {actionBusy && <Spinner size={13} />}
                    Confirm Payment
                  </button>
                </div>
              </form>
            )}

            {/* Inline Authorize Refund Form (ADMIN) */}
            {showRefund && isAdmin && (
              <form
                onSubmit={handleAuthorizeRefund}
                className="space-y-3 rounded-xl border border-red-200 bg-red-50/50 p-4 dark:border-red-900 dark:bg-red-950/30"
              >
                <h4 className="text-sm font-bold text-red-700 dark:text-red-300">
                  Authorize Refund (Max refundable: {formatMoney(refundableBalance, currency)})
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="number"
                    min="0.01"
                    max={refundableBalance}
                    step="0.01"
                    required
                    placeholder="Refund amount"
                    value={refundForm.amount}
                    onChange={(e) => setRefundForm((f) => ({ ...f, amount: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                  <select
                    value={refundForm.method}
                    onChange={(e) => setRefundForm((f) => ({ ...f, method: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CARD">Card</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Reference (optional)"
                    value={refundForm.reference}
                    onChange={(e) => setRefundForm((f) => ({ ...f, reference: e.target.value }))}
                    className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <input
                  type="text"
                  required
                  minLength={3}
                  placeholder="Reason for refund (required for audit trail)"
                  value={refundForm.reason}
                  onChange={(e) => setRefundForm((f) => ({ ...f, reason: e.target.value }))}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRefund(false)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {actionBusy && <Spinner size={13} />}
                    Confirm Refund
                  </button>
                </div>
              </form>
            )}

            {/* Items */}
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Order Items</h4>
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {detailSale.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
                    <div>
                      <p className="font-semibold">
                        {item.productName}
                        {item.priceOverridden && (
                          <span className="ml-2 rounded bg-amber/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-deep dark:text-amber">
                            Custom price
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.quantity} × {formatMoney(item.unitPrice, currency)}
                      </p>
                      {item.notes && <p className="text-xs italic text-slate-500">Note: {item.notes}</p>}
                    </div>
                    <span className="font-semibold">{formatMoney(item.total, currency)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="space-y-1 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-950">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span>{formatMoney(detailSale.subtotal, currency)}</span>
              </div>
              {detailSale.discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Discount</span>
                  <span>-{formatMoney(detailSale.discount, currency)}</span>
                </div>
              )}
              {detailSale.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Service Charge ({detailSale.serviceChargeRate}%)</span>
                  <span>{formatMoney(detailSale.serviceCharge, currency)}</span>
                </div>
              )}
              {detailSale.vat > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    VAT ({detailSale.vatRate}%){detailSale.pricesIncludeVat ? ' incl.' : ''}
                  </span>
                  <span>{formatMoney(detailSale.vat, currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold dark:border-slate-800">
                <span>Grand Total</span>
                <span>{formatMoney(detailSale.total, currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Amount Paid</span>
                <span>{formatMoney(detailSale.amountPaid, currency)}</span>
              </div>
              {detailSale.changeReturned > 0 && (
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Change Returned</span>
                  <span>{formatMoney(detailSale.changeReturned, currency)}</span>
                </div>
              )}
            </div>

            {/* Payment Records */}
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Payments Recorded</h4>
              {!detailSale.payments?.length ? (
                <p className="text-sm text-slate-500">No payments recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {detailSale.payments.map((p, idx) => (
                    <div
                      key={p._id || idx}
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-800"
                    >
                      <div>
                        <p className="font-semibold">
                          {PAYMENT_METHOD_LABELS[p.method] || p.method}
                          {p.reference && <span className="ml-2 font-mono text-xs text-slate-500">Ref: {p.reference}</span>}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDateTime(p.createdAt)} · by {p.recordedByName}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{formatMoney(p.amount, currency)}</p>
                        {p.changeGiven > 0 && (
                          <p className="text-[11px] text-slate-500">
                            Tendered {formatMoney(p.tenderedAmount, currency)} (Chg {formatMoney(p.changeGiven, currency)})
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Refund Records */}
            {detailSale.refunds?.length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-red-500">Refunds History</h4>
                <div className="space-y-2">
                  {detailSale.refunds.map((r, idx) => (
                    <div
                      key={r._id || idx}
                      className="flex items-start justify-between rounded-xl border border-red-200 bg-red-50/40 px-3.5 py-2.5 text-sm dark:border-red-900/60 dark:bg-red-950/30"
                    >
                      <div>
                        <p className="font-semibold text-red-700 dark:text-red-300">
                          {PAYMENT_METHOD_LABELS[r.method]} Refund — {r.reason}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDateTime(r.createdAt)} · Authorized by {r.authorizedByName}
                          {r.reference ? ` · Ref: ${r.reference}` : ''}
                        </p>
                      </div>
                      <span className="font-bold text-red-600 dark:text-red-400">
                        -{formatMoney(r.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ReceiptModal
        open={receiptState.open}
        onClose={() => setReceiptState({ open: false, sale: null, business: null })}
        sale={receiptState.sale}
        business={receiptState.business}
      />
    </div>
  );
}
