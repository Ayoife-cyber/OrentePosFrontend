import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  downloadReportCsv,
  getCustomReport,
  getDailyReport,
  getMonthlyReport,
  getWeeklyReport,
} from '../services/reportService.js';
import { getErrorMessage } from '../services/api.js';
import { formatMoney, toInputDate } from '../utils/format.js';
import Spinner from '../components/Spinner.jsx';
import { PaymentBreakdownChart, SalesBarChart } from '../components/Charts.jsx';

const TABS = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly (7d)' },
  { key: 'monthly', label: 'Monthly (30d)' },
  { key: 'custom', label: 'Custom Range' },
];

export default function Reports() {
  const { business } = useAuth();
  const toast = useToast();
  const currency = business?.currency || '₦';

  const [tab, setTab] = useState('daily');
  const [dailyDate, setDailyDate] = useState(toInputDate());
  const [from, setFrom] = useState(toInputDate(new Date(Date.now() - 6 * 86400000)));
  const [to, setTo] = useState(toInputDate());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      let data;
      if (tab === 'daily') data = await getDailyReport(dailyDate);
      else if (tab === 'weekly') data = await getWeeklyReport();
      else if (tab === 'monthly') data = await getMonthlyReport();
      else data = await getCustomReport(from, to);
      setReport(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, dailyDate, from, to, toast]);

  useEffect(() => {
    if (tab !== 'custom') loadReport();
  }, [tab, dailyDate, loadReport]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const params =
        tab === 'daily'
          ? { range: 'custom', from: dailyDate, to: dailyDate }
          : tab === 'custom'
            ? { range: 'custom', from, to }
            : { range: tab };
      await downloadReportCsv(params);
      toast.success('CSV report downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const s = report?.summary;

  const metrics = [
    { label: 'Net Revenue', value: formatMoney(s?.totalRevenue || 0, currency), highlight: true },
    { label: 'Transactions', value: String(s?.transactionCount || 0) },
    { label: 'Cash Revenue', value: formatMoney(s?.cashRevenue || 0, currency) },
    { label: 'Bank Transfer', value: formatMoney(s?.bankTransferRevenue || 0, currency) },
    { label: 'Card Revenue', value: formatMoney(s?.cardRevenue || 0, currency) },
    { label: 'Average Order Value', value: formatMoney(s?.averageOrderValue || 0, currency) },
    { label: 'Dine-in Sales', value: `${formatMoney(s?.dineInSales || 0, currency)} (${s?.dineInCount || 0})` },
    { label: 'Takeaway Sales', value: `${formatMoney(s?.takeawaySales || 0, currency)} (${s?.takeawayCount || 0})` },
    { label: 'Discounts', value: formatMoney(s?.totalDiscounts || 0, currency) },
    { label: 'Refunds', value: formatMoney(s?.totalRefunds || 0, currency), danger: true },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports & Analytics</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Calculated directly from actual sales, partial payments, and refund records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadReport}
            disabled={loading}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber px-4 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white disabled:opacity-60"
          >
            {exporting ? <Spinner size={15} /> : <Download size={16} />}
            Export CSV
          </button>
        </div>
      </div>

      {/* Period selector */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.key
                  ? 'bg-ink text-white dark:bg-amber dark:text-ink'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'daily' && (
          <input
            type="date"
            value={dailyDate}
            onChange={(e) => setDailyDate(e.target.value)}
            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        )}

        {tab === 'custom' && (
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-500">From</label>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">To</label>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="button"
              onClick={loadReport}
              className="h-10 rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-navy dark:bg-amber dark:text-ink"
            >
              Run Report
            </button>
          </div>
        )}
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {m.label}
            </p>
            <p
              className={`mt-2 truncate text-lg font-bold ${
                m.highlight
                  ? 'text-amber-deep dark:text-amber'
                  : m.danger
                    ? 'text-red-600 dark:text-red-400'
                    : ''
              }`}
            >
              {loading && !report ? '—' : m.value}
            </p>
          </div>
        ))}
      </div>

      {/* Secondary Financial Breakdown */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        {[
          { label: 'Gross Billed', val: s?.grossSales || 0 },
          { label: 'Total VAT', val: s?.totalVat || 0 },
          { label: 'Service Charge', val: s?.totalServiceCharge || 0 },
          { label: 'Unpaid / Outstanding Balance', val: s?.outstandingBalance || 0 },
        ].map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <span className="text-slate-500 dark:text-slate-400">{item.label}</span>
            <span className="font-bold">{formatMoney(item.val, currency)}</span>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-base font-bold">Revenue Trend</h2>
          <SalesBarChart
            series={report?.series || []}
            currency={currency}
            isSingleDay={report?.period?.isSingleDay}
          />
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-base font-bold">Payment Methods</h2>
          <PaymentBreakdownChart breakdown={report?.paymentBreakdown} currency={currency} />
        </section>
      </div>

      {/* Sales by Cashier Breakdown */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold">Sales by Cashier</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Net revenue, payment methods, and refunds per staff member for this period
          </p>
        </div>
        {!report?.cashierBreakdown?.length ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">No staff sales recorded in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
                <tr>
                  <th className="px-5 py-3 font-semibold">Cashier</th>
                  <th className="px-4 py-3 text-right font-semibold">Orders</th>
                  <th className="px-4 py-3 text-right font-semibold">Cash</th>
                  <th className="px-4 py-3 text-right font-semibold">Transfer</th>
                  <th className="px-4 py-3 text-right font-semibold">Card</th>
                  <th className="px-4 py-3 text-right font-semibold">Refunds</th>
                  <th className="px-4 py-3 text-right font-semibold">Net Revenue</th>
                  <th className="px-5 py-3 text-right font-semibold">Records</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {report.cashierBreakdown.map((c) => (
                  <tr key={c.cashierId || c.cashierName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-5 py-3 font-semibold">{c.cashierName}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">{c.transactions}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">{formatMoney(c.cash, currency)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">{formatMoney(c.bankTransfer, currency)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">{formatMoney(c.card, currency)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-red-600 dark:text-red-400">
                      {formatMoney(c.refunds, currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-amber-deep dark:text-amber">
                      {formatMoney(c.netRevenue, currency)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {c.cashierId ? (
                        <Link
                          to={`/sales?cashier=${c.cashierId}`}
                          className="text-xs font-semibold text-amber-deep hover:underline dark:text-amber"
                        >
                          View sales →
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Top Selling Products */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold">Top Selling Items</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Excludes fully refunded orders</p>
        </div>
        {!report?.topProducts?.length ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">No item sales in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
                <tr>
                  <th className="px-5 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 text-right font-semibold">Quantity Sold</th>
                  <th className="px-5 py-3 text-right font-semibold">Sales Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {report.topProducts.map((p, idx) => (
                  <tr key={`${p.productId || p.productName}-${idx}`}>
                    <td className="px-5 py-3 font-semibold">{p.productName}</td>
                    <td className="px-4 py-3 text-right">{p.quantity}</td>
                    <td className="px-5 py-3 text-right font-semibold">{formatMoney(p.revenue, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
