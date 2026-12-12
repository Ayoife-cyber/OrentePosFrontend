import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Globe,
  Instagram,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Minus,
  Moon,
  Music2,
  Phone,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Sun,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getPublicMenu } from '../services/publicService.js';
import { getErrorMessage } from '../services/api.js';
import { formatMoney } from '../utils/format.js';
import Spinner from '../components/Spinner.jsx';
import Alert from '../components/Alert.jsx';

const roundMoney = (v) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;

/**
 * Normalizes Nigerian or international phone numbers into wa.me digits format.
 * Examples:
 *  - "0801 234 5678" -> "2348012345678"
 *  - "+234 801 234 5678" -> "2348012345678"
 *  - "2348012345678" -> "2348012345678"
 */
function normalizeWhatsAppDigits(raw) {
  if (!raw) return '';
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  if (digits.startsWith('2340') && digits.length === 14) {
    return `234${digits.slice(4)}`;
  }
  return digits;
}

function buildSocialItems(socialLinks = {}) {
  const defs = [
    { key: 'instagram', label: 'Instagram', icon: Instagram, base: 'https://instagram.com/' },
    { key: 'tiktok', label: 'TikTok', icon: Music2, base: 'https://www.tiktok.com/@' },
    { key: 'facebook', label: 'Facebook', icon: Share2, base: 'https://facebook.com/' },
    { key: 'x', label: 'X', icon: Share2, base: 'https://x.com/' },
    { key: 'snapchat', label: 'Snapchat', icon: Share2, base: 'https://www.snapchat.com/add/' },
    { key: 'website', label: 'Website', icon: Globe, base: 'https://' },
  ];

  const items = [];
  for (const def of defs) {
    const raw = (socialLinks?.[def.key] || '').trim();
    if (!raw) continue;
    // Block unsafe schemes
    if (/^(javascript|data|vbscript):/i.test(raw)) continue;

    let href = raw;
    let display = raw;
    if (/^https?:\/\//i.test(raw)) {
      href = raw;
      display = def.label;
    } else {
      const cleanHandle = raw.replace(/^@+/, '');
      href = def.key === 'website' ? `https://${cleanHandle}` : `${def.base}${encodeURIComponent(cleanHandle)}`;
      display = def.key === 'website' ? cleanHandle : `@${cleanHandle}`;
    }

    items.push({ ...def, href, display });
  }
  return items;
}

const ORDER_MODES = [
  { key: 'TAKEAWAY', label: 'Pickup / Takeaway' },
  { key: 'DELIVERY', label: 'Delivery' },
  { key: 'DINE_IN', label: 'Dine-in (Table)' },
];

export default function PublicMenu() {
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const initialTable = (searchParams.get('table') || '').trim();

  const [business, setBusiness] = useState(null);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Menu browsing
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('ALL');

  // Customer basket: [{ product, quantity, customAmount, notes, showNote }]
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderMode, setOrderMode] = useState(initialTable ? 'DINE_IN' : 'TAKEAWAY');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [tableNumber, setTableNumber] = useState(initialTable);
  const [orderNotes, setOrderNotes] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPublicMenu()
      .then((res) => {
        if (!active) return;
        setBusiness(res.business);
        setCategories(res.categories || []);
        setProducts(res.products || []);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getErrorMessage(err, 'Unable to load the menu right now. Please try again.'));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const businessName = business?.businessName || 'Orente Treat and More';
  const currency = business?.currency || '₦';
  const logoSrc = business?.logo || '/brand-logo.jpg';
  const whatsappDigits = normalizeWhatsAppDigits(business?.whatsappNumber || business?.phone || '');
  const socialItems = useMemo(() => buildSocialItems(business?.socialLinks), [business?.socialLinks]);

  useEffect(() => {
    document.title = `Menu & Order | ${businessName}`;
  }, [businessName]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (activeCategory !== 'ALL' && String(p.category?._id || p.category) !== activeCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.category?.name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, activeCategory, search]);

  const cartMap = useMemo(() => {
    const map = new Map();
    cart.forEach((item) => map.set(item.product._id, item));
    return map;
  }, [cart]);

  const getLineUnitPrice = (item) => {
    if (item.product.allowPriceOverride) {
      const custom = Number(item.customAmount);
      return Number.isFinite(custom) && custom > 0 ? custom : Number(item.product.price) || 0;
    }
    return Number(item.product.price) || 0;
  };

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const hasVariableUnpriced = useMemo(
    () => cart.some((i) => i.product.allowPriceOverride && getLineUnitPrice(i) <= 0),
    [cart]
  );
  const subtotal = useMemo(
    () => roundMoney(cart.reduce((sum, item) => sum + getLineUnitPrice(item) * item.quantity, 0)),
    [cart]
  );

  // Cart actions
  const addItem = (product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product._id === product._id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(99, next[idx].quantity + 1) };
        return next;
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          customAmount: product.allowPriceOverride && product.price > 0 ? String(product.price) : '',
          notes: '',
          showNote: false,
        },
      ];
    });
  };

  const updateQty = (productId, nextQty) => {
    const qty = Math.floor(Number(nextQty));
    if (!Number.isFinite(qty) || qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product._id !== productId));
      return;
    }
    setCart((prev) => prev.map((i) => (i.product._id === productId ? { ...i, quantity: Math.min(99, qty) } : i)));
  };

  const updateCartField = (productId, patch) => {
    setCart((prev) => prev.map((i) => (i.product._id === productId ? { ...i, ...patch } : i)));
  };

  const buildOrderMessage = () => {
    const modeLabel = ORDER_MODES.find((m) => m.key === orderMode)?.label || orderMode;
    const lines = [
      `Hello *${businessName}*! I would like to place an order:`,
      '',
      `*Order Type:* ${modeLabel}`,
      `*Customer:* ${customerName.trim() || 'Guest'}`,
    ];

    if (customerPhone.trim()) lines.push(`*Phone:* ${customerPhone.trim()}`);
    if (orderMode === 'DELIVERY' && deliveryAddress.trim()) {
      lines.push(`*Delivery Address:* ${deliveryAddress.trim()}`);
    }
    if (orderMode === 'DINE_IN' && tableNumber.trim()) {
      lines.push(`*Table Number:* ${tableNumber.trim()}`);
    }

    lines.push('', '*Order Items:*');
    cart.forEach((item, idx) => {
      const price = getLineUnitPrice(item);
      const priceLabel =
        item.product.allowPriceOverride && price <= 0
          ? 'Custom price (confirm on WhatsApp)'
          : formatMoney(price * item.quantity, currency);
      lines.push(`${idx + 1}. ${item.quantity}x ${item.product.name} — ${priceLabel}`);
      if (item.notes.trim()) {
        lines.push(`   _Note: ${item.notes.trim()}_`);
      }
    });

    lines.push('');
    lines.push(
      hasVariableUnpriced
        ? `*Estimated Subtotal:* ${formatMoney(subtotal, currency)} (+ custom priced item)`
        : `*Estimated Total:* ${formatMoney(subtotal, currency)}`
    );

    if (orderNotes.trim()) {
      lines.push(`*Order Notes:* ${orderNotes.trim()}`);
    }

    lines.push('', `_Sent from ${businessName} Digital Menu_`);
    return lines.join('\n');
  };

  const validateBeforeSend = () => {
    if (!cart.length) {
      toast.info('Add at least one item to your order first.');
      return false;
    }
    if (!customerName.trim()) {
      toast.error('Please enter your name so we know who the order is for.');
      return false;
    }
    if (orderMode === 'DELIVERY' && !deliveryAddress.trim()) {
      toast.error('Please enter your delivery address.');
      return false;
    }
    if (orderMode === 'DINE_IN' && !tableNumber.trim()) {
      toast.error('Please enter your table number.');
      return false;
    }
    return true;
  };

  const handleSendWhatsApp = () => {
    if (!validateBeforeSend()) return;
    if (!whatsappDigits) {
      toast.error('WhatsApp number is not configured yet. Use "Copy Order" to send manually.');
      return;
    }
    const text = buildOrderMessage();
    const url = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    toast.success('Opening WhatsApp with your order!');
  };

  const handleCopyOrder = async () => {
    if (!validateBeforeSend()) return;
    try {
      await navigator.clipboard.writeText(buildOrderMessage());
      setCopied(true);
      toast.success('Order copied! You can paste it directly into WhatsApp.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Could not copy automatically. Please try sending via WhatsApp.');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-ink dark:bg-night dark:text-slate-100">
        <Spinner size={30} className="text-amber" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading menu…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-ink dark:bg-night dark:text-slate-100">
      {/* Top Public Brand Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white px-2 py-1 shadow-xs dark:border-slate-700">
              <img src={logoSrc} alt={businessName} className="h-8 w-auto max-w-[84px] object-contain sm:max-w-[100px]" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight sm:text-base">{businessName}</h1>
              <p className="hidden truncate text-[11px] font-medium text-slate-500 sm:block dark:text-slate-400">
                Digital Menu &amp; WhatsApp Order
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber px-2.5 text-xs font-bold text-ink shadow-xs transition-colors hover:bg-amber-deep hover:text-white sm:gap-2 sm:px-3.5 sm:text-sm"
            >
              <ShoppingBag size={16} />
              <span>Order</span>
              {cartCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-[11px] font-extrabold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="border-b border-slate-200/80 bg-ink text-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-4 py-7 text-center sm:px-6 lg:flex-row lg:justify-between lg:py-8 lg:text-left">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:text-left">
            <div className="flex h-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white px-4 py-2 shadow-md">
              <img src={logoSrc} alt={businessName} className="h-16 w-auto max-w-[200px] object-contain" />
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h2 className="text-xl font-extrabold tracking-tight sm:text-3xl">{businessName}</h2>
                {initialTable && (
                  <span className="rounded-full bg-amber px-3 py-0.5 text-xs font-extrabold uppercase text-ink">
                    Table {initialTable}
                  </span>
                )}
              </div>
              {business?.publicMenuTagline && (
                <p className="mt-1 text-sm italic text-amber">{business.publicMenuTagline}</p>
              )}
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-300 sm:justify-start">
                {business?.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} className="shrink-0 text-amber" />
                    {business.address}
                  </span>
                )}
                {(business?.whatsappNumber || business?.phone) && (
                  <span className="inline-flex items-center gap-1">
                    <Phone size={13} className="shrink-0 text-amber" />
                    {business.whatsappNumber || business.phone}
                  </span>
                )}
              </div>
              {socialItems.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  {socialItems.map(({ key, label, display, href, icon: Icon }) => (
                    <a
                      key={key}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Follow on ${label}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white transition-colors hover:border-amber hover:bg-amber hover:text-ink"
                    >
                      <Icon size={13} />
                      <span>{display}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="inline-flex shrink-0 items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300">
            <MessageCircle size={15} className="shrink-0" />
            <span>Select items below &amp; order on WhatsApp</span>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {loadError ? (
          <Alert>{loadError}</Alert>
        ) : business && !business.publicMenuEnabled ? (
          <div className="mx-auto max-w-md rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
            <UtensilsCrossed size={32} className="mx-auto text-amber" />
            <h3 className="mt-4 text-lg font-bold">Online menu is currently paused</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Please check back shortly or contact {businessName} directly.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Search & Category Pills */}
            <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="relative">
                <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dishes, drinks, small chops, cocktails…"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pr-4 pl-10 text-sm focus:border-amber focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:focus:bg-slate-900"
                />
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
                  All Menu ({products.length})
                </button>
                {categories.map((cat) => {
                  const count = products.filter((p) => String(p.category?._id || p.category) === cat._id).length;
                  if (!count) return null;
                  return (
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
                      {cat.name} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Menu Grid */}
            {!filteredProducts.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
                <UtensilsCrossed size={28} className="mx-auto text-amber" />
                <h3 className="mt-3 text-base font-semibold">No menu items available</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {products.length ? 'Try another search term or category.' : 'Menu items are being updated. Check back soon!'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((prod) => {
                  const inCart = cartMap.get(prod._id);
                  return (
                    <article
                      key={prod._id}
                      className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all dark:bg-slate-900 ${
                        inCart
                          ? 'border-amber ring-1 ring-amber/70'
                          : 'border-slate-200/80 hover:border-amber/60 dark:border-slate-800'
                      }`}
                    >
                      <div className="relative h-44 bg-slate-100 dark:bg-slate-800">
                        {prod.image ? (
                          <img src={prod.image} alt={prod.name} className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-400">
                            <UtensilsCrossed size={30} />
                          </div>
                        )}
                        <span className="absolute top-2.5 left-2.5 rounded-full bg-ink/80 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                          {prod.category?.name}
                        </span>
                        {prod.allowPriceOverride && (
                          <span className="absolute top-2.5 right-2.5 rounded-full bg-amber px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-xs">
                            Custom Price
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold leading-snug">{prod.name}</h3>
                          <span className="shrink-0 text-base font-extrabold text-amber-deep dark:text-amber">
                            {prod.allowPriceOverride && prod.price === 0
                              ? 'Your Choice'
                              : formatMoney(prod.price, currency)}
                          </span>
                        </div>
                        {prod.description && (
                          <p className="mt-1.5 mb-4 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                            {prod.description}
                          </p>
                        )}

                        <div className="mt-auto flex items-center justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
                          {inCart ? (
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                In your order
                              </span>
                              <div className="inline-flex items-center rounded-xl border border-amber bg-amber/10">
                                <button
                                  type="button"
                                  onClick={() => updateQty(prod._id, inCart.quantity - 1)}
                                  aria-label={`Remove one ${prod.name}`}
                                  className="flex h-8 w-8 items-center justify-center text-ink hover:bg-amber/20 dark:text-amber"
                                >
                                  <Minus size={14} />
                                </button>
                                <span className="w-8 text-center text-sm font-extrabold">{inCart.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => updateQty(prod._id, inCart.quantity + 1)}
                                  aria-label={`Add one ${prod.name}`}
                                  className="flex h-8 w-8 items-center justify-center text-ink hover:bg-amber/20 dark:text-amber"
                                >
                                  <Plus size={14} />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addItem(prod)}
                              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-ink px-4 text-xs font-bold text-white transition-colors hover:bg-amber hover:text-ink dark:bg-amber dark:text-ink dark:hover:bg-amber-deep dark:hover:text-white"
                            >
                              <Plus size={15} />
                              Add to Order
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Sticky Bottom Cart Bar (when items selected) */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {cartCount} item{cartCount === 1 ? '' : 's'} selected
              </p>
              <p className="truncate text-sm font-extrabold text-amber-deep sm:text-base dark:text-amber">
                {formatMoney(subtotal, currency)}
                {hasVariableUnpriced ? ' + custom' : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 sm:px-5 sm:text-sm"
            >
              <MessageCircle size={17} />
              <span>Order via WhatsApp</span>
            </button>
          </div>
        </div>
      )}

      {/* Order Basket & WhatsApp Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-[1px]" onClick={() => setCartOpen(false)} />
          <aside className="relative z-10 flex h-[100dvh] w-full max-w-md flex-col bg-white text-ink shadow-2xl dark:bg-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold">Your WhatsApp Order</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{businessName}</p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close order drawer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X size={20} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {!cart.length ? (
                <div className="py-16 text-center text-slate-400">
                  <ShoppingBag size={30} className="mx-auto mb-2 opacity-60" />
                  <p className="text-sm font-semibold">Your order basket is empty</p>
                  <p className="mt-1 text-xs">Tap &ldquo;Add to Order&rdquo; on any item from the menu.</p>
                </div>
              ) : (
                <>
                  {/* Basket Items */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Selected Items</h3>
                      <button
                        type="button"
                        onClick={() => setCart([])}
                        className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                      >
                        Clear all
                      </button>
                    </div>

                    <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 px-3.5 dark:divide-slate-800 dark:border-slate-800">
                      {cart.map((item) => {
                        const unitPrice = getLineUnitPrice(item);
                        return (
                          <div key={item.product._id} className="py-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold">{item.product.name}</p>
                                {item.product.allowPriceOverride ? (
                                  <div className="mt-1.5 flex items-center gap-1.5">
                                    <span className="text-xs font-semibold text-amber-deep dark:text-amber">
                                      Budget ({currency}):
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="100"
                                      placeholder="e.g. 5000"
                                      value={item.customAmount}
                                      onChange={(e) =>
                                        updateCartField(item.product._id, { customAmount: e.target.value })
                                      }
                                      className="h-7 w-28 rounded-lg border border-amber/70 bg-amber/5 px-2 text-xs font-bold focus:border-amber focus:outline-none dark:bg-amber/10"
                                    />
                                  </div>
                                ) : (
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {formatMoney(unitPrice, currency)} each
                                  </p>
                                )}
                              </div>
                              <p className="shrink-0 text-sm font-bold">
                                {item.product.allowPriceOverride && unitPrice <= 0
                                  ? 'Custom'
                                  : formatMoney(unitPrice * item.quantity, currency)}
                              </p>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2">
                              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700">
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.product._id, item.quantity - 1)}
                                  className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                                >
                                  <Minus size={13} />
                                </button>
                                <span className="w-8 text-center text-xs font-bold">{item.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => updateQty(item.product._id, item.quantity + 1)}
                                  className="flex h-7 w-7 items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                                >
                                  <Plus size={13} />
                                </button>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => updateCartField(item.product._id, { showNote: !item.showNote })}
                                  title="Add special note"
                                  className={`rounded-lg p-1.5 ${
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
                                placeholder="Special request (e.g. extra spicy, no ice)"
                                value={item.notes}
                                onChange={(e) => updateCartField(item.product._id, { notes: e.target.value })}
                                className="mt-2 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Order Type & Customer Details */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Order Details</h3>

                    <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                      {ORDER_MODES.map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setOrderMode(m.key)}
                          className={`rounded-lg px-2 py-2 text-[11px] font-bold transition-colors ${
                            orderMode === m.key
                              ? 'bg-ink text-white shadow-xs dark:bg-amber dark:text-ink'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2.5">
                      <input
                        type="text"
                        placeholder="Your full name *"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                      />
                      <input
                        type="tel"
                        placeholder="Phone number (optional)"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                      />
                      {orderMode === 'DELIVERY' && (
                        <textarea
                          rows={2}
                          placeholder="Delivery address & landmark *"
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                        />
                      )}
                      {orderMode === 'DINE_IN' && (
                        <input
                          type="text"
                          placeholder="Table number *"
                          value={tableNumber}
                          onChange={(e) => setTableNumber(e.target.value)}
                          className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                        />
                      )}
                      <input
                        type="text"
                        placeholder="Additional notes (optional)"
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  </div>

                  {!whatsappDigits && (
                    <Alert type="info">
                      WhatsApp order number hasn&apos;t been added in Business Settings yet. You can still copy your
                      order below.
                    </Alert>
                  )}
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="space-y-3 border-t border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500 dark:text-slate-400">Estimated Subtotal</span>
                  <span className="text-lg font-extrabold text-amber-deep dark:text-amber">
                    {formatMoney(subtotal, currency)}
                    {hasVariableUnpriced ? '+' : ''}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Final total (including any delivery fee or custom portions) will be confirmed on WhatsApp.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyOrder}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {copied ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSendWhatsApp}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700"
                  >
                    <MessageCircle size={18} />
                    Send Order on WhatsApp
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Public Footer */}
      <footer
        className={`mt-auto border-t border-slate-200/80 bg-white px-4 py-5 text-xs text-slate-500 sm:px-6 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 ${
          cartCount > 0 ? 'pb-24' : ''
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 sm:flex-row">
          <span>
            &copy; {new Date().getFullYear()} {businessName}
          </span>
          {socialItems.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {socialItems.map(({ key, label, href, icon: Icon }) => (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:border-amber hover:text-amber-deep dark:border-slate-700 dark:text-slate-300 dark:hover:border-amber dark:hover:text-amber"
                >
                  <Icon size={12} />
                  <span>{label}</span>
                </a>
              ))}
            </div>
          )}
          <div className="group flex items-center gap-2">
            <img
              src="/creator-logo.jpg"
              alt="Shughar_Cyber logo"
              className="relative z-20 h-7 w-7 shrink-0 cursor-pointer origin-bottom-right rounded-full object-cover shadow-xs ring-1 ring-sky-500/40 transition-all duration-300 ease-out group-hover:scale-[3.5] group-hover:shadow-xl group-hover:ring-2 group-hover:ring-sky-400"
            />
            <span>
              Built by <span className="font-semibold text-ink dark:text-amber">Shughar_Cyber</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
