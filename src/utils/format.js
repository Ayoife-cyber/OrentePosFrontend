export const POS_TIMEZONE = 'Africa/Lagos';

export function formatMoney(amount, currency = '₦') {
  const num = Number(amount) || 0;
  const formatted = num.toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency}${formatted}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-NG', {
    timeZone: POS_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-NG', {
    timeZone: POS_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function toInputDate(d = new Date()) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-CA', { timeZone: POS_TIMEZONE });
}

export const ORDER_TYPE_LABELS = {
  DINE_IN: 'Dine-in',
  TAKEAWAY: 'Takeaway',
};

export const PAYMENT_METHOD_LABELS = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CARD: 'Card',
};

export const PAYMENT_STATUS_META = {
  PENDING: {
    label: 'Pending',
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  PARTIALLY_PAID: {
    label: 'Partially Paid',
    badge: 'bg-amber/15 text-amber-deep dark:bg-amber/20 dark:text-amber',
  },
  PAID: {
    label: 'Paid',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300',
  },
  PARTIALLY_REFUNDED: {
    label: 'Partially Refunded',
    badge: 'bg-orange-100 text-orange-800 dark:bg-orange-950/80 dark:text-orange-300',
  },
  REFUNDED: {
    label: 'Refunded',
    badge: 'bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300',
  },
};

export function summarizePaymentMethods(payments = []) {
  if (!payments.length) return 'Unpaid';
  const unique = [...new Set(payments.map((p) => PAYMENT_METHOD_LABELS[p.method] || p.method))];
  return unique.join(' + ');
}
