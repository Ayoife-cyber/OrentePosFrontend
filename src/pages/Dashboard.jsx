import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Banknote,
  BarChart3,
  Building2,
  CreditCard,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getDashboardStats } from '../services/reportService.js';
import { getSaleReceipt } from '../services/saleService.js';
import { getErrorMessage } from '../services/api.js';
import {
  formatDateTime,
  formatMoney,
  ORDER_TYPE_LABELS,
  summarizePaymentMethods,
  toInputDate,
} from '../utils/format.js';
import Spinner from '../components/Spinner.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { PaymentBreakdownChart, SalesBarChart } from '../components/Charts.jsx';
import ReceiptModal from '../components/ReceiptView.jsx';

const RANGE_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'custom', label: 'Custom' },
];

export default function Dashboard() {
  const { user, business, isAdmin } = useAuth();
  const toast = useToast();
  const currency = business?.currency || '₦';
  const firstName = (user?.fullName || 'Staff').split(' ')[0];

  const [range, setRange] = useState('today');
  const [from, setFrom] = useState(toInputDate());
  const [to, setTo] = useState(toInputDate());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [receiptState, setReceiptState] = useState({ open: false, sale: null, business: null });

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const params = range === 'custom' ? { range, from, to } : { range };
      const res = await getDashboardStats(params);
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [range, from, to, toast]);

  useEffect(() => {
    if (range !== 'custom') loadStats();
  }, [range, loadStats]);

  const openReceipt = async (saleId) => {
    try {
      const res = await getSaleReceipt(saleId);
      setReceiptState({ open: true, sale: res.sale, business: res.business });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const s = data?.summary;

  const cards = [
    {
      label: range === 'today' ? "Today's Net Sales" : 'Net Sales',
      value: formatMoney(s?.totalRevenue || 0, currency),
      sub: s?.outstandingBalance > 0 ? `${formatMoney(s.outstandingBalance, currency)} unpaid balance` : `Gross billed: ${formatMoney(s?.grossSales || 0, currency)}`,
      icon: TrendingUp,
      accent: 'bg-amber/15 text-amber-deep dark:text-amber',
    },
    {
      label: 'Transactions',
      value: String(s?.transactionCount || 0),
      sub: `${s?.dineInCount || 0} dine-in · ${s?.takeawayCount || 0} takeaway`,
      icon: Receipt,
      accent: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'Cash Payments',
      value: formatMoney(s?.cashRevenue || 0, currency),
      sub: `${data?.paymentBreakdown?.CASH?.count || 0} payments`,
      icon: Banknote,
      accent: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Bank Transfers',
      value: formatMoney(s?.bankTransferRevenue || 0, currency),
      sub: `${data?.paymentBreakdown?.BANK_TRANSFER?.count || 0} payments`,
      icon: Building2,
      accent: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    },
    {
      label: 'Card Payments',
      value: formatMoney(s?.cardRevenue || 0, currency),
      sub: `${data?.paymentBreakdown?.CARD?.count || 0} payments`,
      icon: CreditCard,
      accent: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    },
    {
      label: 'Avg. Transaction',
      value: formatMoney(s?.averageOrderValue || 0, currency),
      sub: `Across ${s?.paidOrdersCount || 0} paid order${s?.paidOrdersCount === 1 ? '' : 's'}`,
      icon: ShoppingBag,
      accent: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Greeting + Date Filter */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome back, {firstName}</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {isAdmin ? 'Live overview across all restaurant & lounge sales.' : 'Live overview of your recorded POS sales.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  range === opt.key
                    ? 'bg-ink text-white dark:bg-amber dark:text-ink'
                    : 'text-slate-600 hover:text-ink dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadStats}
            disabled={loading}
            title="Refresh dashboard"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {range === 'custom' && (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">From</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">To</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button
            type="button"
            onClick={loadStats}
            className="h-10 rounded-xl bg-amber px-4 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white"
          >
            Apply range
          </button>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link
          to="/pos"
          className="flex items-center justify-between rounded-2xl bg-amber px-4 py-3.5 font-semibold text-ink shadow-sm transition-colors hover:bg-amber-deep hover:text-white"
        >
          <span className="flex items-center gap-2 text-sm">
            <Plus size={18} />
            New Order
          </span>
          <ArrowRight size={16} />
        </Link>
        <Link
          to="/sales"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold transition-colors hover:border-amber dark:border-slate-800 dark:bg-slate-900"
        >
          <span className="flex items-center gap-2">
            <Receipt size={18} className="text-amber" />
            View Sales
          </span>
          <ArrowRight size={16} className="text-slate-400" />
        </Link>
        {isAdmin && (
          <>
            <Link
              to="/menu"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold transition-colors hover:border-amber dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="flex items-center gap-2">
                <UtensilsCrossed size={18} className="text-amber" />
                Manage Products
              </span>
              <ArrowRight size={16} className="text-slate-400" />
            </Link>
            <Link
              to="/reports"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold transition-colors hover:border-amber dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="flex items-center gap-2">
                <BarChart3 size={18} className="text-amber" />
                View Reports
              </span>
              <ArrowRight size={16} className="text-slate-400" />
            </Link>
          </>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {card.label}
                  </p>
                  <p className="mt-2 truncate text-xl font-bold tracking-tight sm:text-2xl">
                    {loading && !data ? '—' : card.value}
                  </p>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{card.sub}</p>
                </div>
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.accent}`}>
                  <Icon size={20} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts & Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Sales Overview</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Net collected revenue ({data?.period?.isSingleDay ? 'hourly' : 'daily'})
              </p>
            </div>
            {loading && <Spinner size={16} className="text-amber" />}
          </div>
          <SalesBarChart series={data?.series || []} currency={currency} isSingleDay={data?.period?.isSingleDay} />
        </section>

        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-bold">Payment Breakdown</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Net payments received by method</p>
          </div>
          <PaymentBreakdownChart breakdown={data?.paymentBreakdown} currency={currency} />

          <div className="space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Sales Summary</h3>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Dine-in Sales</span>
              <span className="font-semibold">{formatMoney(s?.dineInSales || 0, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Takeaway Sales</span>
              <span className="font-semibold">{formatMoney(s?.takeawaySales || 0, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Discounts Given</span>
              <span className="font-semibold">{formatMoney(s?.totalDiscounts || 0, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Refunds Issued</span>
              <span className="font-semibold text-red-600 dark:text-red-400">
                {formatMoney(s?.totalRefunds || 0, currency)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold">Recent Transactions</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Latest orders in the selected period</p>
          </div>
          <Link to="/sales" className="text-sm font-semibold text-amber-deep hover:underline dark:text-amber">
            View all sales →
          </Link>
        </div>

        {!data?.recentTransactions?.length ? (
          <div className="px-5 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No transactions recorded in this period yet.{' '}
            <Link to="/pos" className="font-semibold text-amber-deep underline dark:text-amber">
              Create your first order
            </Link>
            .
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Receipt #</th>
                  <th className="px-4 py-3 font-semibold">Date & Time</th>
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-5 py-3 text-right font-semibold">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {data.recentTransactions.map((sale) => (
                  <tr key={sale._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold">{sale.receiptNumber}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{formatDateTime(sale.createdAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="font-medium">{ORDER_TYPE_LABELS[sale.orderType]}</span>
                      {sale.tableNumber && (
                        <span className="ml-1.5 text-xs text-slate-500">T-{sale.tableNumber}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{sale.customerName || 'Walk-in'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {summarizePaymentMethods(sale.payments)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={sale.paymentStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatMoney(sale.total, currency)}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openReceipt(sale._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        <Printer size={13} />
                        Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ReceiptModal
        open={receiptState.open}
        onClose={() => setReceiptState({ open: false, sale: null, business: null })}
        sale={receiptState.sale}
        business={receiptState.business}
      />
    </div>
  );
}
