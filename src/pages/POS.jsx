import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Building2,
  CreditCard,
  MessageSquarePlus,
  Minus,
  Monitor,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getCategories } from '../services/categoryService.js';
import { getProducts } from '../services/productService.js';
import { getSettings } from '../services/settingsService.js';
import { createSale } from '../services/saleService.js';
import { getErrorMessage } from '../services/api.js';
import { formatMoney, PAYMENT_METHOD_LABELS } from '../utils/format.js';
import { publishCustomerDisplay, subscribeCustomerDisplay } from '../utils/customerDisplay.js';
import Spinner from '../components/Spinner.jsx';
import Modal from '../components/Modal.jsx';
import ReceiptModal from '../components/ReceiptView.jsx';
import Alert from '../components/Alert.jsx';

const roundMoney = (v) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;

export default function POS() {
  const { business, updateBusiness } = useAuth();
  const toast = useToast();
  const searchRef = useRef(null);

  const [settings, setSettings] = useState(business || {});
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Catalog filters
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('ALL');

  // Order state
  const [orderType, setOrderType] = useState('DINE_IN');
  const [tableNumber, setTableNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [cart, setCart] = useState([]); // [{ product, quantity, notes, showNote }]
  const [discountType, setDiscountType] = useState('NONE');
  const [discountValue, setDiscountValue] = useState('');

  // Checkout / payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [paymentRows, setPaymentRows] = useState([]);
  const [confirmedManual, setConfirmedManual] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState('');

  // Receipt modal after successful order
  const [receiptState, setReceiptState] = useState({ open: false, sale: null, business: null });
  const lastCompletedSaleRef = useRef(null);

  const currency = settings?.currency || business?.currency || '₦';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, prods, latestSettings] = await Promise.all([
        getCategories({ activeOnly: 'true' }),
        getProducts({ availableOnly: 'true' }),
        getSettings(),
      ]);
      setCategories(cats);
      setProducts(prods);
      setSettings(latestSettings);
      updateBusiness(latestSettings);
      if (latestSettings.defaultDiscountPercentage > 0) {
        setDiscountType('PERCENT');
        setDiscountValue(String(latestSettings.defaultDiscountPercentage));
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast, updateBusiness]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keyboard shortcut: press "/" to jump to product search
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (activeCategory !== 'ALL' && String(p.category?._id || p.category) !== activeCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return p.name.toLowerCase().includes(q) || (p.category?.name || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [products, activeCategory, search]);

  const cartQtyMap = useMemo(() => {
    const map = new Map();
    cart.forEach((item) => map.set(item.product._id, item.quantity));
    return map;
  }, [cart]);

  const getItemUnitPrice = (item) =>
    item.product.allowPriceOverride ? Math.max(0, Number(item.unitPrice) || 0) : Number(item.product.price) || 0;

  // Financial preview (matches backend calculation exactly; backend recalculates authoritatively)
  const totals = useMemo(() => {
    const subtotal = roundMoney(cart.reduce((sum, item) => sum + getItemUnitPrice(item) * item.quantity, 0));
    const maxPct = Number(settings?.maxDiscountPercentage ?? 100);
    const rawVal = Math.max(0, Number(discountValue) || 0);
    let discount = 0;

    if (discountType === 'PERCENT') {
      discount = roundMoney(subtotal * (Math.min(rawVal, maxPct) / 100));
    } else if (discountType === 'AMOUNT') {
      discount = roundMoney(Math.min(rawVal, subtotal));
    }

    const discountedSubtotal = roundMoney(Math.max(0, subtotal - discount));
    const serviceChargeRate = Number(settings?.serviceChargePercentage || 0);
    const vatRate = Number(settings?.vatPercentage || 0);
    const pricesIncludeVat = Boolean(settings?.pricesIncludeVat);

    const serviceCharge = roundMoney(discountedSubtotal * (serviceChargeRate / 100));
    let vat = 0;
    let total = 0;

    if (pricesIncludeVat) {
      vat = vatRate > 0 ? roundMoney(discountedSubtotal - discountedSubtotal / (1 + vatRate / 100)) : 0;
      total = roundMoney(discountedSubtotal + serviceCharge);
    } else {
      vat = roundMoney(discountedSubtotal * (vatRate / 100));
      total = roundMoney(discountedSubtotal + serviceCharge + vat);
    }

    return { subtotal, discount, serviceCharge, serviceChargeRate, vat, vatRate, pricesIncludeVat, total };
  }, [cart, discountType, discountValue, settings]);

  // Cart manipulation
  const addToCart = (product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product._id === product._id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(999, next[idx].quantity + 1) };
        return next;
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          unitPrice: product.allowPriceOverride ? (product.price > 0 ? String(product.price) : '') : String(product.price),
          notes: '',
          showNote: false,
        },
      ];
    });
  };

  const updateItemPrice = (productId, nextPrice) => {
    setCart((prev) => prev.map((i) => (i.product._id === productId ? { ...i, unitPrice: nextPrice } : i)));
  };

  const updateQty = (productId, nextQty) => {
    const qty = Math.floor(Number(nextQty));
    if (!Number.isFinite(qty) || qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product._id !== productId));
      return;
    }
    setCart((prev) => prev.map((i) => (i.product._id === productId ? { ...i, quantity: Math.min(999, qty) } : i)));
  };

  const toggleItemNote = (productId) => {
    setCart((prev) => prev.map((i) => (i.product._id === productId ? { ...i, showNote: !i.showNote } : i)));
  };

  const updateItemNote = (productId, notes) => {
    setCart((prev) => prev.map((i) => (i.product._id === productId ? { ...i, notes } : i)));
  };

  const clearOrder = () => {
    setCart([]);
    setTableNumber('');
    setCustomerName('');
    setCustomerPhone('');
    setOrderNotes('');
    if (settings?.defaultDiscountPercentage > 0) {
      setDiscountType('PERCENT');
      setDiscountValue(String(settings.defaultDiscountPercentage));
    } else {
      setDiscountType('NONE');
      setDiscountValue('');
    }
  };

  // Payment modal calculations
  const openPaymentModal = () => {
    if (!cart.length) {
      toast.info('Add at least one item to the order first.');
      return;
    }
    if (orderType === 'DINE_IN' && !tableNumber.trim()) {
      toast.error('Please enter a table number for dine-in orders.');
      return;
    }
    const missingPriceItem = cart.find((item) => item.product.allowPriceOverride && getItemUnitPrice(item) <= 0);
    if (missingPriceItem) {
      toast.error(`Please enter a price for "${missingPriceItem.product.name}".`);
      return;
    }
    setPayError('');
    setConfirmedManual(true);
    setPaymentRows([{ id: 1, method: 'CASH', amount: String(totals.total), reference: '' }]);
    setPayOpen(true);
  };

  const paymentSummary = useMemo(() => {
    let due = totals.total;
    let appliedTotal = 0;
    let tenderedTotal = 0;
    let change = 0;
    let hasNonCash = false;

    for (const row of paymentRows) {
      const amt = roundMoney(Number(row.amount) || 0);
      if (amt <= 0) continue;
      tenderedTotal = roundMoney(tenderedTotal + amt);
      if (row.method !== 'CASH') hasNonCash = true;
      const applied = row.method === 'CASH' ? roundMoney(Math.min(amt, due)) : roundMoney(Math.min(amt, due));
      const rowChange = row.method === 'CASH' ? roundMoney(Math.max(0, amt - applied)) : 0;
      appliedTotal = roundMoney(appliedTotal + applied);
      change = roundMoney(change + rowChange);
      due = roundMoney(Math.max(0, due - applied));
    }

    return { appliedTotal, tenderedTotal, change, remaining: due, hasNonCash };
  }, [paymentRows, totals.total]);

  const addSplitRow = () => {
    const usedMethods = new Set(paymentRows.map((r) => r.method));
    const nextMethod = ['BANK_TRANSFER', 'CARD', 'CASH'].find((m) => !usedMethods.has(m)) || 'CARD';
    setPaymentRows((prev) => [
      ...prev,
      {
        id: Date.now(),
        method: nextMethod,
        amount: paymentSummary.remaining > 0 ? String(paymentSummary.remaining) : '',
        reference: '',
      },
    ]);
  };

  const updatePaymentRow = (id, patch) => {
    setPaymentRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removePaymentRow = (id) => {
    setPaymentRows((prev) => prev.filter((r) => r.id !== id));
  };

  const submitOrder = async ({ saveAsPending = false } = {}) => {
    setPayError('');

    const paymentsPayload = saveAsPending
      ? []
      : paymentRows
          .filter((r) => Number(r.amount) > 0)
          .map((r) => ({
            method: r.method,
            amount: Number(r.amount),
            reference: r.reference.trim(),
          }));

    if (!saveAsPending && !paymentsPayload.length) {
      setPayError('Enter at least one payment amount, or choose "Save as Pending (Pay Later)".');
      return;
    }

    if (!saveAsPending && paymentSummary.hasNonCash && !confirmedManual) {
      setPayError('Please confirm that the bank transfer or card payment has been received.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        orderType,
        tableNumber: orderType === 'DINE_IN' ? tableNumber.trim() : '',
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        notes: orderNotes.trim(),
        discountType,
        discountValue: discountType === 'NONE' ? 0 : Number(discountValue) || 0,
        items: cart.map((item) => ({
          productId: item.product._id,
          quantity: item.quantity,
          ...(item.product.allowPriceOverride ? { customPrice: roundMoney(getItemUnitPrice(item)) } : {}),
          notes: item.notes.trim(),
        })),
        payments: paymentsPayload,
      };

      const res = await createSale(payload);
      toast.success(`Order ${res.sale.receiptNumber} recorded!`);
      setPayOpen(false);
      lastCompletedSaleRef.current = { sale: res.sale, business: res.business };
      publishCustomerDisplay({
        status: 'PAID',
        business: res.business,
        completedSale: res.sale,
        items: [],
        totals: {},
      });
      clearOrder();
      setReceiptState({ open: true, sale: res.sale, business: res.business });
    } catch (err) {
      setPayError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  // Build & broadcast live state to the dual-screen Customer Display
  const buildCfdPayload = useCallback(() => {
    if (!cart.length && lastCompletedSaleRef.current) {
      return {
        status: 'PAID',
        business: lastCompletedSaleRef.current.business || settings || business,
        completedSale: lastCompletedSaleRef.current.sale,
        items: [],
        totals: {},
      };
    }
    return {
      status: cart.length > 0 ? 'ACTIVE' : 'IDLE',
      business: settings || business,
      orderType,
      tableNumber: tableNumber.trim(),
      customerName: customerName.trim(),
      items: cart.map((item) => {
        const price = getItemUnitPrice(item);
        return {
          productId: item.product._id,
          productName: item.product.name,
          unitPrice: price,
          quantity: item.quantity,
          total: roundMoney(price * item.quantity),
          notes: item.notes.trim(),
        };
      }),
      totals,
      completedSale: null,
    };
  }, [cart, settings, business, orderType, tableNumber, customerName, totals]);

  useEffect(() => {
    if (cart.length > 0) {
      lastCompletedSaleRef.current = null;
    }
    publishCustomerDisplay(buildCfdPayload());
  }, [buildCfdPayload, cart.length]);

  useEffect(() => {
    return subscribeCustomerDisplay({
      onSyncRequest: () => publishCustomerDisplay(buildCfdPayload()),
    });
  }, [buildCfdPayload]);

  const openCustomerDisplay = () => {
    const win = window.open(
      '/customer-display',
      'ot_pos_customer_display',
      'width=1100,height=740,menubar=no,toolbar=no,location=no,status=no'
    );
    if (!win) {
      toast.info('Popup blocked — allow popups or open /customer-display in a second window.');
      return;
    }
    win.focus();
    setTimeout(() => publishCustomerDisplay(buildCfdPayload()), 400);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size={28} className="text-amber" />
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-5 lg:grid-cols-12">
      {/* LEFT: Menu Catalog */}
      <section className="flex flex-col space-y-4 lg:col-span-7 xl:col-span-8">
        {/* Search & Categories */}
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder='Search menu items… (press "/" to focus)'
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-4 pl-10 text-sm focus:border-amber focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:focus:bg-slate-900"
              />
            </div>
            <button
              type="button"
              onClick={openCustomerDisplay}
              title="Open live Customer-Facing Display for second monitor"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-ink transition-colors hover:border-amber hover:bg-amber/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-amber"
            >
              <Monitor size={16} className="text-amber" />
              <span>Customer Screen</span>
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCategory('ALL')}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeCategory === 'ALL'
                  ? 'bg-ink text-white dark:bg-amber dark:text-ink'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              All ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setActiveCategory(cat._id)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  activeCategory === cat._id
                    ? 'bg-ink text-white dark:bg-amber dark:text-ink'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {!filteredProducts.length ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
            <UtensilsCrossed size={28} className="text-amber" />
            <h3 className="mt-3 text-base font-semibold">No menu items found</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {products.length ? 'Try another search term or category.' : 'Ask an administrator to add products to the menu.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((prod) => {
              const inCartQty = cartQtyMap.get(prod._id) || 0;
              return (
                <button
                  key={prod._id}
                  type="button"
                  onClick={() => addToCart(prod)}
                  className={`group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all active:scale-[0.98] ${
                    inCartQty > 0
                      ? 'border-amber bg-amber/5 ring-1 ring-amber dark:bg-amber/10'
                      : 'border-slate-200/80 bg-white hover:border-amber/70 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  {inCartQty > 0 && (
                    <span className="absolute top-2 right-2 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-amber px-1.5 text-xs font-extrabold text-ink shadow-sm">
                      {inCartQty}
                    </span>
                  )}

                  {prod.image ? (
                    <div className="h-24 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img
                        src={prod.image}
                        alt={prod.name}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="flex h-20 w-full items-center justify-center bg-slate-100 text-slate-400 dark:bg-slate-800/80">
                      <UtensilsCrossed size={22} />
                    </div>
                  )}

                  <div className="flex flex-1 flex-col p-3">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-medium text-slate-400">{prod.category?.name}</span>
                      {prod.allowPriceOverride && (
                        <span className="shrink-0 rounded bg-amber/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-deep dark:text-amber">
                          Custom
                        </span>
                      )}
                    </div>
                    <span className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug">{prod.name}</span>
                    <span className="mt-auto pt-2 text-sm font-extrabold text-amber-deep dark:text-amber">
                      {prod.allowPriceOverride && prod.price === 0 ? 'Enter price' : formatMoney(prod.price, currency)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* RIGHT: Order Cart & Checkout */}
      <aside className="flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:sticky lg:top-20 lg:col-span-5 lg:max-h-[calc(100vh-6.5rem)] xl:col-span-4 dark:border-slate-800 dark:bg-slate-900">
        {/* Order Header */}
        <div className="border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <ShoppingBag size={18} className="text-amber" />
              Current Order
            </h2>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearOrder}
                className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
              >
                Clear cart
              </button>
            )}
          </div>

          {/* Order Type Toggle */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {[
              { key: 'DINE_IN', label: 'Dine-in' },
              { key: 'TAKEAWAY', label: 'Takeaway' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setOrderType(t.key)}
                className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                  orderType === t.key
                    ? 'bg-ink text-white shadow-xs dark:bg-amber dark:text-ink'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Order Context Inputs */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {orderType === 'DINE_IN' ? (
              <input
                type="text"
                placeholder="Table # *"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            ) : (
              <input
                type="tel"
                placeholder="Customer phone"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            )}
            <input
              type="text"
              placeholder="Customer name (optional)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <input
            type="text"
            placeholder="Order notes (optional)"
            value={orderNotes}
            onChange={(e) => setOrderNotes(e.target.value)}
            className="mt-2 h-9 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        {/* Cart Items */}
        <div className="min-h-[180px] flex-1 overflow-y-auto divide-y divide-slate-100 px-4 dark:divide-slate-800">
          {!cart.length ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center text-slate-400">
              <ShoppingBag size={26} className="mb-2 opacity-60" />
              <p className="text-sm font-medium">Cart is empty</p>
              <p className="text-xs">Tap any product on the left to add it.</p>
            </div>
          ) : (
            cart.map((item) => {
              const unitPrice = getItemUnitPrice(item);
              return (
              <div key={item.product._id} className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{item.product.name}</p>
                    {item.product.allowPriceOverride ? (
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-amber-deep dark:text-amber">{currency}</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          autoFocus={!item.unitPrice}
                          placeholder="Enter price"
                          value={item.unitPrice}
                          onChange={(e) => updateItemPrice(item.product._id, e.target.value)}
                          className="h-7 w-28 rounded-lg border border-amber/70 bg-amber/5 px-2 text-xs font-bold text-ink focus:border-amber focus:outline-none dark:bg-amber/10 dark:text-white"
                        />
                        <span className="text-[11px] text-slate-400">each</span>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        {formatMoney(unitPrice, currency)} each
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 text-sm font-bold">
                    {formatMoney(unitPrice * item.quantity, currency)}
                  </p>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => updateQty(item.product._id, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Minus size={13} />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="999"
                      value={item.quantity}
                      onChange={(e) => updateQty(item.product._id, e.target.value)}
                      className="no-spinner h-7 w-11 bg-transparent text-center text-xs font-bold focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => updateQty(item.product._id, item.quantity + 1)}
                      aria-label="Increase quantity"
                      className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleItemNote(item.product._id)}
                      title="Special instructions"
                      className={`rounded-lg p-1.5 text-xs ${
                        item.notes || item.showNote
                          ? 'bg-amber/15 text-amber-deep dark:text-amber'
                          : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <MessageSquarePlus size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateQty(item.product._id, 0)}
                      aria-label="Remove item"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {(item.showNote || item.notes) && (
                  <input
                    type="text"
                    placeholder="Item note (e.g. extra spicy, no ice)"
                    value={item.notes}
                    onChange={(e) => updateItemNote(item.product._id, e.target.value)}
                    className="mt-2 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                  />
                )}
              </div>
              );
            })
          )}
        </div>

        {/* Discount & Totals */}
        <div className="border-t border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          {/* Discount selector */}
          <div className="mb-3 flex items-center gap-2">
            <select
              value={discountType}
              onChange={(e) => {
                setDiscountType(e.target.value);
                if (e.target.value === 'NONE') setDiscountValue('');
              }}
              className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="NONE">No discount</option>
              <option value="PERCENT">Discount (%)</option>
              <option value="AMOUNT">Discount ({currency})</option>
            </select>
            {discountType !== 'NONE' && (
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder={discountType === 'PERCENT' ? 'e.g. 10' : 'e.g. 500'}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="h-9 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            )}
          </div>

          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Subtotal</span>
              <span>{formatMoney(totals.subtotal, currency)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Discount</span>
                <span>-{formatMoney(totals.discount, currency)}</span>
              </div>
            )}
            {totals.serviceChargeRate > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Service Charge ({totals.serviceChargeRate}%)</span>
                <span>{formatMoney(totals.serviceCharge, currency)}</span>
              </div>
            )}
            {totals.vatRate > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>
                  VAT ({totals.vatRate}%){totals.pricesIncludeVat ? ' incl.' : ''}
                </span>
                <span>{formatMoney(totals.vat, currency)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-lg font-extrabold dark:border-slate-700">
              <span>Amount Due</span>
              <span className="text-amber-deep dark:text-amber">{formatMoney(totals.total, currency)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={!cart.length}
            onClick={openPaymentModal}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber text-sm font-bold text-ink shadow-sm transition-colors hover:bg-amber-deep hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Proceed to Payment · {formatMoney(totals.total, currency)}
          </button>
        </div>
      </aside>

      {/* Payment & Split Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => !submitting && setPayOpen(false)}
        title="Record Payment"
        subtitle={`${orderType === 'DINE_IN' ? `Dine-in · Table ${tableNumber}` : 'Takeaway'}${customerName ? ` · ${customerName}` : ''}`}
        size="md"
      >
        <div className="space-y-4">
          {payError && <Alert>{payError}</Alert>}

          {/* Bill Banner */}
          <div className="flex items-center justify-between rounded-2xl bg-ink px-5 py-4 text-white dark:bg-slate-950">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">Total Bill</p>
              <p className="text-2xl font-extrabold text-amber">{formatMoney(totals.total, currency)}</p>
            </div>
            <div className="text-right text-xs">
              <p className="text-slate-400">Remaining Balance</p>
              <p className={`text-base font-bold ${paymentSummary.remaining > 0 ? 'text-amber' : 'text-emerald-400'}`}>
                {formatMoney(paymentSummary.remaining, currency)}
              </p>
              {paymentSummary.change > 0 && (
                <p className="mt-0.5 font-semibold text-emerald-400">
                  Change: {formatMoney(paymentSummary.change, currency)}
                </p>
              )}
            </div>
          </div>

          {/* Payment rows (supports split payments) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Payment Method(s)</p>
              <button
                type="button"
                onClick={addSplitRow}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-ink hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Plus size={14} />
                Split Payment
              </button>
            </div>

            {paymentRows.map((row) => (
              <div
                key={row.id}
                className="space-y-2.5 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="grid flex-1 grid-cols-3 gap-1.5">
                    {[
                      { key: 'CASH', icon: Banknote },
                      { key: 'BANK_TRANSFER', icon: Building2 },
                      { key: 'CARD', icon: CreditCard },
                    ].map(({ key, icon: Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updatePaymentRow(row.id, { method: key })}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition-colors ${
                          row.method === key
                            ? 'border-amber bg-amber/15 text-ink dark:text-amber'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon size={14} />
                        <span className="truncate">{PAYMENT_METHOD_LABELS[key]}</span>
                      </button>
                    ))}
                  </div>
                  {paymentRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePaymentRow(row.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      Amount Received ({currency})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.amount}
                      onChange={(e) => updatePaymentRow(row.id, { amount: e.target.value })}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      Reference (optional)
                    </label>
                    <input
                      type="text"
                      placeholder={row.method === 'CASH' ? 'Optional note' : 'Transfer / POS terminal ref'}
                      value={row.reference}
                      onChange={(e) => updatePaymentRow(row.id, { reference: e.target.value })}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                {row.method === 'CASH' && (
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Exact', val: totals.total },
                      { label: '+1,000', val: (Number(row.amount) || 0) + 1000 },
                      { label: '+5,000', val: (Number(row.amount) || 0) + 5000 },
                      { label: '+10,000', val: (Number(row.amount) || 0) + 10000 },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        type="button"
                        onClick={() => updatePaymentRow(row.id, { amount: String(roundMoney(btn.val)) })}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {paymentSummary.hasNonCash && (
            <label className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
              <input
                type="checkbox"
                checked={confirmedManual}
                onChange={(e) => setConfirmedManual(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-amber"
              />
              <span>
                I manually confirm that the Bank Transfer / Card payment has been verified and received.
              </span>
            </label>
          )}

          {paymentSummary.remaining > 0 && paymentSummary.appliedTotal > 0 && (
            <Alert type="info">
              This will record a <strong>Partially Paid</strong> order with an outstanding balance of{' '}
              <strong>{formatMoney(paymentSummary.remaining, currency)}</strong>. The receipt will clearly show the
              balance due.
            </Alert>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-3 sm:flex-row sm:justify-between dark:border-slate-800">
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitOrder({ saveAsPending: true })}
              className="h-11 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Save as Pending (Pay Later)
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => submitOrder({ saveAsPending: false })}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-amber px-5 text-sm font-bold text-ink hover:bg-amber-deep hover:text-white disabled:opacity-60"
            >
              {submitting && <Spinner size={16} />}
              {paymentSummary.remaining > 0 ? 'Record Partial Payment' : 'Complete Sale & Print Receipt'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Receipt Preview & Print Modal */}
      <ReceiptModal
        open={receiptState.open}
        onClose={() => setReceiptState({ open: false, sale: null, business: null })}
        sale={receiptState.sale}
        business={receiptState.business}
      />
    </div>
  );
}
