import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Receipt,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  readStoredCustomerDisplay,
  requestCustomerDisplaySync,
  subscribeCustomerDisplay,
} from '../utils/customerDisplay.js';
import {
  formatMoney,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  POS_TIMEZONE,
} from '../utils/format.js';
import { ReceiptPaper } from '../components/ReceiptView.jsx';

export default function CustomerDisplay() {
  const { business: authBusiness } = useAuth();
  const [state, setState] = useState(() => readStoredCustomerDisplay() || { status: 'IDLE', items: [] });
  const [now, setNow] = useState(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const listEndRef = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeCustomerDisplay({
      onState: (payload) => setState(payload),
    });
    requestCustomerDisplaySync();
    return unsubscribe;
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-scroll itemized list to the latest item added
  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [state?.items?.length, state?.updatedAt]);

  // Auto-return from PAID screen to IDLE after 45 seconds if cashier hasn't started a new order
  useEffect(() => {
    if (state?.status !== 'PAID') return;
    const timer = setTimeout(() => {
      setState((prev) => (prev?.status === 'PAID' ? { ...prev, status: 'IDLE', items: [], completedSale: null } : prev));
    }, 45000);
    return () => clearTimeout(timer);
  }, [state?.status, state?.updatedAt]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* fullscreen blocked or unsupported */
    }
  };

  const business = state?.business || authBusiness || {};
  const currency = business.currency || '₦';
  const businessName = business.businessName || 'Restaurant & Lounge';
  const thankYou = business.thankYouMessage || business.receiptFooter || 'Thank you for dining with us!';

  useEffect(() => {
    document.title = `Customer Display | ${businessName}`;
  }, [businessName]);
  const timeStr = now.toLocaleTimeString('en-NG', {
    timeZone: POS_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const items = state?.items || [];
  const totals = state?.totals || {};
  const sale = state?.completedSale;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-ink select-none dark:bg-night dark:text-slate-100">
      {/* Top Hospitality Bar */}
      <header className="flex h-20 items-center justify-between gap-3 border-b border-slate-200 bg-ink px-4 text-white sm:px-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white px-2.5 py-1 shadow-xs sm:h-12">
            <img
              src={business.logo || '/brand-logo.jpg'}
              alt={businessName}
              className="h-9 w-auto max-w-[120px] object-contain sm:h-10 sm:max-w-[140px]"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold tracking-tight sm:text-xl">{businessName}</h1>
            <p className="text-xs font-medium text-slate-400">Customer Order Display</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-300">
            <Clock size={16} className="text-amber" />
            <span>{timeStr}</span>
          </div>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </header>

      {/* Main Display Area */}
      {state?.status === 'PAID' && sale ? (
        /* COMPLETED / PAYMENT CONFIRMATION + DIGITAL RECEIPT SCREEN */
        <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-8 p-6 lg:grid-cols-12">
          <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div
              className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${
                sale.paymentStatus === 'PAID'
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
                  : 'bg-amber/15 text-amber-deep dark:text-amber'
              }`}
            >
              {sale.paymentStatus === 'PAID' ? <CheckCircle2 size={44} /> : <Receipt size={40} />}
            </div>

            <h2 className="mt-5 text-3xl font-extrabold tracking-tight">
              {sale.paymentStatus === 'PAID' ? 'Payment Received' : 'Order Recorded'}
            </h2>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-500 dark:text-slate-400">
              Receipt #{sale.receiptNumber} · {PAYMENT_STATUS_META[sale.paymentStatus]?.label || sale.paymentStatus}
            </p>

            <div className="mt-7 grid grid-cols-1 gap-4 rounded-2xl bg-slate-50 p-6 sm:grid-cols-3 dark:bg-slate-950">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Bill</p>
                <p className="mt-1 text-2xl font-extrabold">{formatMoney(sale.total, currency)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Amount Paid</p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {formatMoney(sale.amountPaid, currency)}
                </p>
              </div>
              {sale.changeReturned > 0 ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Change</p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-deep dark:text-amber">
                    {formatMoney(sale.changeReturned, currency)}
                  </p>
                </div>
              ) : sale.balance > 0 ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Balance Due</p>
                  <p className="mt-1 text-2xl font-extrabold text-red-600 dark:text-red-400">
                    {formatMoney(sale.balance, currency)}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Method</p>
                  <p className="mt-1 text-lg font-bold">
                    {(sale.payments || []).map((p) => PAYMENT_METHOD_LABELS[p.method] || p.method).join(' + ') || '—'}
                  </p>
                </div>
              )}
            </div>

            <p className="mt-7 text-lg font-semibold text-slate-600 dark:text-slate-300">{thankYou}</p>
          </section>

          <aside className="flex flex-col items-center lg:col-span-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              Your Digital Receipt
            </p>
            <div className="max-h-[72vh] overflow-y-auto rounded-2xl bg-slate-200/70 p-4 shadow-inner dark:bg-slate-900">
              <ReceiptPaper sale={sale} business={business} paperWidth="80mm" />
            </div>
          </aside>
        </main>
      ) : state?.status === 'ACTIVE' && items.length > 0 ? (
        /* LIVE ACTIVE ORDER SCREEN */
        <main className="grid flex-1 grid-cols-1 gap-6 p-6 lg:grid-cols-12">
          {/* Itemized List */}
          <section className="flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:col-span-7 xl:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <ShoppingBag size={20} className="text-amber" />
                <h2 className="text-lg font-bold">Your Order</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {items.reduce((sum, i) => sum + i.quantity, 0)} item
                {items.reduce((sum, i) => sum + i.quantity, 0) === 1 ? '' : 's'}
              </span>
            </div>

            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto px-6 dark:divide-slate-800">
              {items.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="flex items-center justify-between gap-4 py-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber/15 text-base font-extrabold text-amber-deep dark:text-amber">
                      {item.quantity}×
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-lg font-bold">{item.productName}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {formatMoney(item.unitPrice, currency)} each
                      </p>
                      {item.notes && (
                        <p className="mt-0.5 text-xs italic text-amber-deep dark:text-amber">Note: {item.notes}</p>
                      )}
                    </div>
                  </div>
                  <p className="shrink-0 text-xl font-extrabold">
                    {formatMoney(item.total, currency)}
                  </p>
                </div>
              ))}
              <div ref={listEndRef} />
            </div>
          </section>

          {/* Bill Summary Panel */}
          <aside className="flex flex-col justify-between rounded-3xl bg-ink p-7 text-white shadow-lg lg:col-span-5 xl:col-span-4 dark:bg-slate-950">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-ink">
                  {ORDER_TYPE_LABELS[state.orderType] || 'Order'}
                </span>
                {state.orderType === 'DINE_IN' && state.tableNumber && (
                  <span className="rounded-full bg-white/10 px-3.5 py-1 text-xs font-bold text-white">
                    Table {state.tableNumber}
                  </span>
                )}
              </div>

              {state.customerName && (
                <p className="mt-3 text-sm text-slate-300">
                  Guest: <span className="font-bold text-white">{state.customerName}</span>
                </p>
              )}

              <div className="mt-8 space-y-3 border-t border-white/10 pt-6 text-base">
                <div className="flex justify-between text-slate-300">
                  <span>Subtotal</span>
                  <span className="font-semibold text-white">{formatMoney(totals.subtotal || 0, currency)}</span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Discount</span>
                    <span className="font-semibold">-{formatMoney(totals.discount, currency)}</span>
                  </div>
                )}
                {totals.serviceCharge > 0 && (
                  <div className="flex justify-between text-slate-300">
                    <span>Service Charge ({totals.serviceChargeRate}%)</span>
                    <span className="font-semibold text-white">{formatMoney(totals.serviceCharge, currency)}</span>
                  </div>
                )}
                {totals.vat > 0 && (
                  <div className="flex justify-between text-slate-300">
                    <span>
                      VAT ({totals.vatRate}%){totals.pricesIncludeVat ? ' incl.' : ''}
                    </span>
                    <span className="font-semibold text-white">{formatMoney(totals.vat, currency)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-8 border-t border-white/15 pt-6">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Total Amount Due</p>
              <p className="mt-2 break-words text-3xl font-extrabold tracking-tight text-amber sm:text-4xl xl:text-5xl">
                {formatMoney(totals.total || 0, currency)}
              </p>
              <p className="mt-4 text-xs text-slate-400">
                Please verify your items above before payment.
              </p>
            </div>
          </aside>
        </main>
      ) : (
        /* IDLE / WELCOME SCREEN */
        <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="flex items-center justify-center overflow-hidden rounded-3xl border border-slate-200 bg-white px-6 py-4 shadow-md sm:px-8 sm:py-5 dark:border-slate-700">
            <img
              src={business.logo || '/brand-logo.jpg'}
              alt={businessName}
              className="h-20 w-auto max-w-[260px] object-contain sm:h-28 sm:max-w-[340px]"
            />
          </div>
          <h2 className="mt-6 text-2xl font-extrabold tracking-tight sm:mt-7 sm:text-4xl">Welcome to {businessName}</h2>
          <p className="mt-3 max-w-lg text-base text-slate-500 sm:text-lg dark:text-slate-400">
            Your order items and bill total will appear here live as the cashier enters your order.
          </p>
          {business.receiptHeader && (
            <p className="mt-6 rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              {business.receiptHeader}
            </p>
          )}
        </main>
      )}
    </div>
  );
}
