import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Usb, X } from 'lucide-react';
import { formatDateTime, formatMoney, ORDER_TYPE_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_META } from '../utils/format.js';
import { isQzScriptLoaded, printHtmlViaQz } from '../utils/qzTray.js';
import { useToast } from '../context/ToastContext.jsx';
import Spinner from './Spinner.jsx';

export function ReceiptPaper({ sale, business, paperWidth = '80mm', innerRef }) {
  const currency = business?.currency || '₦';
  const is58 = paperWidth === '58mm';
  const logoSrc = business?.logo || '/brand-logo.jpg';
  const showLogo = business?.showLogoOnReceipt !== false && Boolean(logoSrc);
  const showCustomer = business?.showCustomerDetailsOnReceipt !== false;
  const statusLabel = PAYMENT_STATUS_META[sale?.paymentStatus]?.label || sale?.paymentStatus;
  const isUnpaidOrPartial = sale?.paymentStatus === 'PENDING' || sale?.paymentStatus === 'PARTIALLY_PAID';
  const thankYou = business?.thankYouMessage || business?.receiptFooter || 'Thank you for dining with us!';

  return (
    <div
      ref={innerRef}
      className={`receipt-paper mx-auto border border-slate-200 shadow-sm ${is58 ? 'receipt-58mm' : 'receipt-80mm'}`}
    >
      {/* Business Header */}
      <div className="text-center">
        {showLogo && (
          <img
            src={logoSrc}
            alt={business?.businessName || 'Brand logo'}
            className={`mx-auto mb-1.5 object-contain ${is58 ? 'max-h-12' : 'max-h-16'}`}
          />
        )}
        <div className={`font-bold uppercase tracking-wide ${is58 ? 'text-[12px]' : 'text-[14px]'}`}>
          {business?.businessName || 'Restaurant POS'}
        </div>
        {business?.address && <div className="mt-0.5">{business.address}</div>}
        {business?.phone && <div>Tel: {business.phone}</div>}
        {business?.receiptHeader && <div className="mt-1 italic">{business.receiptHeader}</div>}
      </div>

      <div className="my-2 border-t border-dashed border-black" />

      {/* Meta Details */}
      <div className="space-y-0.5">
        <div className="flex justify-between gap-2">
          <span>Receipt:</span>
          <span className="font-bold">{sale.receiptNumber}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Date:</span>
          <span>{formatDateTime(sale.createdAt)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Cashier:</span>
          <span>{sale.cashierName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Order:</span>
          <span className="font-semibold">
            {ORDER_TYPE_LABELS[sale.orderType] || sale.orderType}
            {sale.orderType === 'DINE_IN' && sale.tableNumber ? ` (Table ${sale.tableNumber})` : ''}
          </span>
        </div>
        {showCustomer && sale.customerName && (
          <div className="flex justify-between gap-2">
            <span>Customer:</span>
            <span>{sale.customerName}</span>
          </div>
        )}
        {showCustomer && sale.customerPhone && (
          <div className="flex justify-between gap-2">
            <span>Phone:</span>
            <span>{sale.customerPhone}</span>
          </div>
        )}
      </div>

      <div className="my-2 border-t border-dashed border-black" />

      {/* Items */}
      <div>
        <div className="mb-1 flex justify-between font-bold">
          <span>Item</span>
          <span>Total</span>
        </div>
        <div className="space-y-1.5">
          {(sale.items || []).map((item, idx) => (
            <div key={`${item.productId}-${idx}`}>
              <div className="flex justify-between gap-2">
                <span className="font-semibold">{item.productName}</span>
                <span className="shrink-0 font-semibold">{formatMoney(item.total, currency)}</span>
              </div>
              <div className="flex justify-between text-[0.9em] opacity-80">
                <span>
                  {item.quantity} x {formatMoney(item.unitPrice, currency)}
                </span>
              </div>
              {item.notes && <div className="text-[0.88em] italic">Note: {item.notes}</div>}
            </div>
          ))}
        </div>
      </div>

      <div className="my-2 border-t border-dashed border-black" />

      {/* Totals */}
      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatMoney(sale.subtotal, currency)}</span>
        </div>
        {sale.discount > 0 && (
          <div className="flex justify-between">
            <span>Discount{sale.discountType === 'PERCENT' ? ` (${sale.discountValue}%)` : ''}</span>
            <span>-{formatMoney(sale.discount, currency)}</span>
          </div>
        )}
        {sale.serviceCharge > 0 && (
          <div className="flex justify-between">
            <span>Service Charge ({sale.serviceChargeRate}%)</span>
            <span>{formatMoney(sale.serviceCharge, currency)}</span>
          </div>
        )}
        {sale.vat > 0 && (
          <div className="flex justify-between">
            <span>
              VAT ({sale.vatRate}%){sale.pricesIncludeVat ? ' incl.' : ''}
            </span>
            <span>{formatMoney(sale.vat, currency)}</span>
          </div>
        )}
        <div className="mt-1 flex justify-between border-t border-black pt-1 text-[1.12em] font-bold">
          <span>GRAND TOTAL</span>
          <span>{formatMoney(sale.total, currency)}</span>
        </div>
      </div>

      <div className="my-2 border-t border-dashed border-black" />

      {/* Payment Breakdown - strictly truthful about paid/partial/unpaid/refunded */}
      <div className="space-y-0.5">
        <div className="flex justify-between font-bold">
          <span>PAYMENT STATUS</span>
          <span className="uppercase">{statusLabel}</span>
        </div>

        {sale.payments?.length > 0 ? (
          sale.payments.map((p, idx) => (
            <div key={p._id || idx} className="flex justify-between gap-2">
              <span>
                {PAYMENT_METHOD_LABELS[p.method] || p.method}
                {p.reference ? ` (${p.reference})` : ''}
              </span>
              <span>{formatMoney(p.tenderedAmount || p.amount, currency)}</span>
            </div>
          ))
        ) : (
          <div className="italic">No payment recorded yet</div>
        )}

        <div className="flex justify-between font-semibold">
          <span>Amount Paid</span>
          <span>{formatMoney(sale.amountPaid, currency)}</span>
        </div>

        {sale.changeReturned > 0 && (
          <div className="flex justify-between">
            <span>Change Returned</span>
            <span>{formatMoney(sale.changeReturned, currency)}</span>
          </div>
        )}

        {sale.balance > 0 && (
          <div className="flex justify-between font-bold">
            <span>OUTSTANDING BALANCE</span>
            <span>{formatMoney(sale.balance, currency)}</span>
          </div>
        )}

        {sale.refundedAmount > 0 && (
          <div className="flex justify-between font-bold">
            <span>Refunded Amount</span>
            <span>-{formatMoney(sale.refundedAmount, currency)}</span>
          </div>
        )}
      </div>

      {isUnpaidOrPartial && (
        <div className="mt-2 border border-black py-1 text-center font-bold uppercase">
          *** NOT FULLY PAID — BALANCE DUE ***
        </div>
      )}

      {sale.notes && (
        <>
          <div className="my-2 border-t border-dashed border-black" />
          <div className="text-[0.92em]">Order Notes: {sale.notes}</div>
        </>
      )}

      <div className="my-2 border-t border-dashed border-black" />

      <div className="text-center">
        <div className="font-semibold">{thankYou}</div>
        {business?.receiptFooter && business.receiptFooter !== thankYou && (
          <div className="mt-0.5 text-[0.92em]">{business.receiptFooter}</div>
        )}
      </div>
    </div>
  );
}

export default function ReceiptModal({ open, onClose, sale, business }) {
  const toast = useToast();
  const receiptRef = useRef(null);
  const [paperWidth, setPaperWidth] = useState(business?.defaultReceiptWidth || '80mm');
  const [qzPrinting, setQzPrinting] = useState(false);

  useEffect(() => {
    if (business?.defaultReceiptWidth) {
      setPaperWidth(business.defaultReceiptWidth);
    }
  }, [business?.defaultReceiptWidth]);

  useEffect(() => {
    if (!open || !sale) return;
    document.body.classList.add('printing-receipt');
    return () => {
      document.body.classList.remove('printing-receipt');
    };
  }, [open, sale]);

  if (!open || !sale) return null;

  const handleBrowserPrint = () => {
    window.print();
  };

  const handleQzPrint = async () => {
    if (!receiptRef.current) return;
    setQzPrinting(true);
    try {
      const widthMm = paperWidth === '58mm' ? 58 : 80;
      const html = `<!doctype html><html><head><meta charset="utf-8" /><style>
        body { margin: 0; padding: 0; font-family: monospace; color: #000; background: #fff; font-size: ${paperWidth === '58mm' ? '10.5px' : '12px'}; }
        .flex { display: flex; } .justify-between { justify-content: space-between; } .text-center { text-align: center; }
        .font-bold { font-weight: 700; } .font-semibold { font-weight: 600; } .uppercase { text-transform: uppercase; }
        .border-t { border-top: 1px dashed #000; margin: 6px 0; }
      </style></head><body>${receiptRef.current.outerHTML}</body></html>`;
      const printer = await printHtmlViaQz({
        html,
        printerName: business?.printerPreferences?.qzPrinterName || '',
        widthMm,
      });
      toast.success(`Sent receipt to QZ Tray printer: ${printer}`);
    } catch (err) {
      toast.error(err.message || 'QZ Tray print failed. Falling back to browser print is recommended.');
    } finally {
      setQzPrinting(false);
    }
  };

  const qzAvailable = isQzScriptLoaded();

  const modalNode = (
    <div id="receipt-print-portal" className="print-only-container fixed inset-0 z-50 flex items-center justify-center p-4">
      <style>{`@media print { @page { size: ${paperWidth} auto; margin: 0; } }`}</style>
      <div className="no-print fixed inset-0 bg-black/60 backdrop-blur-[1px]" onClick={onClose} />

      <div className="print-only-container relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white text-ink shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
        {/* Toolbar */}
        <div className="no-print flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold">Receipt Preview</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{sale.receiptNumber}</p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {['58mm', '80mm'].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setPaperWidth(size)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    paperWidth === size
                      ? 'bg-white text-ink shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt preview"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable area */}
        <div className="print-only-container min-h-0 flex-1 overflow-y-auto bg-slate-100 p-5 dark:bg-slate-950">
          <ReceiptPaper sale={sale} business={business} paperWidth={paperWidth} innerRef={receiptRef} />
        </div>

        {/* Action buttons */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Paper: <span className="font-semibold">{paperWidth}</span> thermal layout
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {(qzAvailable || business?.printerPreferences?.mode === 'qz') && (
              <button
                type="button"
                onClick={handleQzPrint}
                disabled={qzPrinting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {qzPrinting ? <Spinner size={15} /> : <Usb size={16} />}
                Direct Print (QZ)
              </button>
            )}
            <button
              type="button"
              onClick={handleBrowserPrint}
              className="inline-flex items-center gap-2 rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-amber-deep hover:text-white"
            >
              <Printer size={16} />
              Print Receipt
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
}
