import { formatMoney } from '../utils/format.js';

export function SalesBarChart({ series = [], currency = '₦', isSingleDay = false }) {
  if (!series.length) {
    return <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">No sales data for this period.</p>;
  }

  const maxVal = Math.max(...series.map((s) => s.netRevenue || 0), 1);
  const visible = isSingleDay
    ? series.filter((s, idx) => s.netRevenue > 0 || (idx >= 8 && idx <= 23))
    : series;
  const items = visible.length ? visible : series;

  return (
    <div className="space-y-2">
      <div className="flex h-52 items-end gap-1.5 overflow-x-auto pb-1 pt-4">
        {items.map((item) => {
          const pct = Math.max(item.netRevenue > 0 ? 4 : 0, Math.round(((item.netRevenue || 0) / maxVal) * 100));
          const shortLabel = isSingleDay ? item.label.slice(0, 2) : item.label.slice(5);
          return (
            <div key={item.label} className="group flex min-w-[24px] flex-1 flex-col items-center gap-1.5">
              <div className="relative flex h-40 w-full items-end justify-center">
                <div
                  title={`${item.label}: ${formatMoney(item.netRevenue, currency)} (${item.transactions} order${item.transactions === 1 ? '' : 's'})`}
                  style={{ height: `${pct}%` }}
                  className={`w-full max-w-[34px] rounded-t-md transition-all ${
                    item.netRevenue > 0
                      ? 'bg-amber group-hover:bg-amber-deep'
                      : 'h-[3px] bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              </div>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{shortLabel}</span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>Peak: {formatMoney(maxVal, currency)}</span>
        <span>Hover any bar for details</span>
      </div>
    </div>
  );
}

export function PaymentBreakdownChart({ breakdown, currency = '₦' }) {
  const rows = [
    { key: 'CASH', label: 'Cash', color: 'bg-emerald-500', value: breakdown?.CASH?.net || 0, count: breakdown?.CASH?.count || 0 },
    { key: 'BANK_TRANSFER', label: 'Bank Transfer', color: 'bg-sky-500', value: breakdown?.BANK_TRANSFER?.net || 0, count: breakdown?.BANK_TRANSFER?.count || 0 },
    { key: 'CARD', label: 'Card', color: 'bg-amber', value: breakdown?.CARD?.net || 0, count: breakdown?.CARD?.count || 0 },
  ];
  const total = rows.reduce((s, r) => s + r.value, 0);

  return (
    <div className="space-y-4">
      {rows.map((row) => {
        const pct = total > 0 ? Math.round((row.value / total) * 100) : 0;
        return (
          <div key={row.key} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${row.color}`} />
                <span className="font-medium">{row.label}</span>
                <span className="text-xs text-slate-400">({row.count})</span>
              </div>
              <div className="text-right">
                <span className="font-semibold">{formatMoney(row.value, currency)}</span>
                <span className="ml-2 text-xs text-slate-400">{pct}%</span>
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className={`h-full rounded-full transition-all ${row.color}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
