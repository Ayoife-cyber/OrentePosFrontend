import { useEffect, useState } from 'react';
import { Copy, ExternalLink, Image as ImageIcon, MessageCircle, Printer, Save, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getSettings, updateSettings } from '../services/settingsService.js';
import { getErrorMessage } from '../services/api.js';
import { compressImageFile } from '../utils/image.js';
import { isQzScriptLoaded, listQzPrinters } from '../utils/qzTray.js';
import FormField from '../components/FormField.jsx';
import Spinner from '../components/Spinner.jsx';
import Alert from '../components/Alert.jsx';
import { ReceiptPaper } from '../components/ReceiptView.jsx';
import MenuQrGenerator from '../components/MenuQrGenerator.jsx';

const SAMPLE_SALE = {
  receiptNumber: 'POS-2026-000042',
  createdAt: new Date().toISOString(),
  cashierName: 'Staff Preview',
  orderType: 'DINE_IN',
  tableNumber: '5',
  customerName: 'Chidi Obi',
  items: [
    { productId: '1', productName: 'Grilled Catfish Platter', unitPrice: 8500, quantity: 1, total: 8500, notes: 'Extra pepper sauce' },
    { productId: '2', productName: 'Chapman Cocktail', unitPrice: 2500, quantity: 2, total: 5000, notes: '' },
  ],
  subtotal: 13500,
  discount: 0,
  serviceChargeRate: 0,
  serviceCharge: 0,
  vatRate: 7.5,
  pricesIncludeVat: false,
  vat: 1012.5,
  total: 14512.5,
  payments: [{ method: 'CASH', amount: 14512.5, tenderedAmount: 15000, changeGiven: 487.5 }],
  amountPaid: 14512.5,
  changeReturned: 487.5,
  balance: 0,
  refundedAmount: 0,
  paymentStatus: 'PAID',
};

export default function Settings() {
  const { updateBusiness } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [qzPrinters, setQzPrinters] = useState([]);
  const [qzStatus, setQzStatus] = useState('');

  useEffect(() => {
    getSettings()
      .then((s) => setForm(s))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, { maxWidth: 400, maxHeight: 400, quality: 0.85 });
      setForm((f) => ({ ...f, logo: dataUrl }));
      toast.success('Logo loaded. Save settings to apply.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      e.target.value = '';
    }
  };

  const detectQzPrinters = async () => {
    setQzStatus('Checking QZ Tray…');
    try {
      const printers = await listQzPrinters();
      setQzPrinters(printers);
      setQzStatus(printers.length ? `Found ${printers.length} printer(s) via QZ Tray.` : 'Connected to QZ Tray, no printers listed.');
    } catch (err) {
      setQzStatus(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        vatPercentage: Number(form.vatPercentage) || 0,
        serviceChargePercentage: Number(form.serviceChargePercentage) || 0,
        defaultDiscountPercentage: Number(form.defaultDiscountPercentage) || 0,
        maxDiscountPercentage: Number(form.maxDiscountPercentage) || 100,
      };
      const saved = await updateSettings(payload);
      setForm(saved);
      updateBusiness(saved);
      toast.success('Business settings saved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size={28} className="text-amber" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Business Settings</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Configure restaurant branding, VAT/service charge rules, receipt templates, and thermal printing.
          </p>
        </div>
        <button
          type="submit"
          form="settings-form"
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber px-5 text-sm font-semibold text-ink hover:bg-amber-deep hover:text-white disabled:opacity-60"
        >
          {saving ? <Spinner size={15} /> : <Save size={16} />}
          Save Settings
        </button>
      </div>

      <form id="settings-form" onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          {/* Business Information */}
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold">Business Information</h2>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-16 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white px-2.5 py-1 dark:border-slate-700">
                <img
                  src={form.logo || '/brand-logo.jpg'}
                  alt="Business logo"
                  className="h-14 w-auto max-w-[160px] object-contain"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3.5 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                  <Upload size={15} />
                  Upload Custom Logo
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                {form.logo && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, logo: '' }))}
                    className="h-10 rounded-xl border border-red-200 px-3 text-xs font-semibold text-red-600 dark:border-red-900 dark:text-red-400"
                  >
                    Reset to Default
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Business name"
                id="set-name"
                value={form.businessName}
                onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
                required
              />
              <FormField
                label="Currency symbol"
                id="set-currency"
                value={form.currency}
                onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                required
              />
              <FormField
                label="Phone number"
                id="set-phone"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
              <FormField
                label="Email address"
                id="set-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>

            <FormField
              label="Business address"
              id="set-address"
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            />
          </section>

          {/* Public Digital Menu & WhatsApp Ordering */}
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircle size={18} className="text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-base font-bold">Public Menu &amp; WhatsApp Ordering</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const url = `${window.location.origin}/order`;
                    try {
                      await navigator.clipboard.writeText(url);
                      toast.success('Public menu link copied!');
                    } catch {
                      toast.info(url);
                    }
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Copy size={13} />
                  Copy Link
                </button>
                <a
                  href="/order"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <ExternalLink size={13} />
                  Open Menu
                </a>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Share your public digital menu link on WhatsApp, Instagram, or table QR codes so customers can browse
              available items and send orders straight to your WhatsApp.
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="WhatsApp order number"
                id="set-whatsapp"
                placeholder="e.g. 08012345678 or 2348012345678"
                hint="Defaults to Business phone number if left blank."
                value={form.whatsappNumber || ''}
                onChange={(e) => setForm((f) => ({ ...f, whatsappNumber: e.target.value }))}
              />
              <FormField
                label="Public menu tagline"
                id="set-tagline"
                placeholder="e.g. ...Taste the sweetness, Share the delight"
                value={form.publicMenuTagline || ''}
                onChange={(e) => setForm((f) => ({ ...f, publicMenuTagline: e.target.value }))}
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.publicMenuEnabled !== false}
                onChange={(e) => setForm((f) => ({ ...f, publicMenuEnabled: e.target.checked }))}
                className="h-4 w-4 accent-amber"
              />
              Enable public customer menu &amp; WhatsApp ordering (/order)
            </label>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <h3 className="text-sm font-bold">Social Media Handles</h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Enter your @handle or full profile link. Only filled platforms will appear on the public menu page.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  { key: 'instagram', label: 'Instagram', placeholder: '@orentetreatandmore or https://instagram.com/...' },
                  { key: 'tiktok', label: 'TikTok', placeholder: '@orentetreatandmore or https://tiktok.com/@...' },
                  { key: 'facebook', label: 'Facebook', placeholder: 'Page username or https://facebook.com/...' },
                  { key: 'x', label: 'X (Twitter)', placeholder: '@orentetreat or https://x.com/...' },
                  { key: 'snapchat', label: 'Snapchat', placeholder: 'Snapchat username or URL' },
                  { key: 'website', label: 'Website / Other Link', placeholder: 'https://yourwebsite.com' },
                ].map(({ key, label, placeholder }) => (
                  <FormField
                    key={key}
                    label={label}
                    id={`set-social-${key}`}
                    placeholder={placeholder}
                    value={form.socialLinks?.[key] || ''}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        socialLinks: { ...(f.socialLinks || {}), [key]: e.target.value },
                      }))
                    }
                  />
                ))}
              </div>
            </div>

            <MenuQrGenerator business={form} />
          </section>

          {/* Financial Settings */}
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold">Financial Settings</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="VAT (%)"
                id="set-vat"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.vatPercentage}
                onChange={(e) => setForm((f) => ({ ...f, vatPercentage: e.target.value }))}
              />
              <FormField
                label="Service Charge (%)"
                id="set-sc"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.serviceChargePercentage}
                onChange={(e) => setForm((f) => ({ ...f, serviceChargePercentage: e.target.value }))}
              />
              <FormField
                label="Default Discount (%)"
                id="set-def-disc"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={form.defaultDiscountPercentage}
                onChange={(e) => setForm((f) => ({ ...f, defaultDiscountPercentage: e.target.value }))}
              />
              <FormField
                label="Maximum Allowed Discount (%)"
                id="set-max-disc"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={form.maxDiscountPercentage}
                onChange={(e) => setForm((f) => ({ ...f, maxDiscountPercentage: e.target.value }))}
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.pricesIncludeVat}
                onChange={(e) => setForm((f) => ({ ...f, pricesIncludeVat: e.target.checked }))}
                className="h-4 w-4 accent-amber"
              />
              Menu prices already include VAT
            </label>
          </section>

          {/* Receipt & Printer Settings */}
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold">Receipt & Thermal Printer Settings</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Default receipt paper width"
                id="set-width"
                as="select"
                value={form.defaultReceiptWidth}
                onChange={(e) => setForm((f) => ({ ...f, defaultReceiptWidth: e.target.value }))}
              >
                <option value="58mm">58mm Thermal Paper</option>
                <option value="80mm">80mm Thermal Paper</option>
              </FormField>

              <FormField
                label="Printing mode"
                id="set-print-mode"
                as="select"
                value={form.printerPreferences?.mode || 'browser'}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    printerPreferences: { ...f.printerPreferences, mode: e.target.value },
                  }))
                }
              >
                <option value="browser">Browser Print (Standard, recommended)</option>
                <option value="qz">Optional QZ Tray Direct Print</option>
              </FormField>
            </div>

            <FormField
              label="Receipt header note (optional)"
              id="set-header"
              placeholder="e.g. Fine Dining & Rooftop Lounge"
              value={form.receiptHeader}
              onChange={(e) => setForm((f) => ({ ...f, receiptHeader: e.target.value }))}
            />
            <FormField
              label="Thank-you message"
              id="set-ty"
              value={form.thankYouMessage}
              onChange={(e) => setForm((f) => ({ ...f, thankYouMessage: e.target.value }))}
            />
            <FormField
              label="Receipt footer note"
              id="set-footer"
              value={form.receiptFooter}
              onChange={(e) => setForm((f) => ({ ...f, receiptFooter: e.target.value }))}
            />

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.showLogoOnReceipt}
                  onChange={(e) => setForm((f) => ({ ...f, showLogoOnReceipt: e.target.checked }))}
                  className="h-4 w-4 accent-amber"
                />
                Show logo on receipt
              </label>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.showCustomerDetailsOnReceipt}
                  onChange={(e) => setForm((f) => ({ ...f, showCustomerDetailsOnReceipt: e.target.checked }))}
                  className="h-4 w-4 accent-amber"
                />
                Show customer details on receipt
              </label>
            </div>

            {form.printerPreferences?.mode === 'qz' && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold">
                    QZ Tray Status: {isQzScriptLoaded() ? 'Library detected' : 'Library not loaded in browser'}
                  </p>
                  <button
                    type="button"
                    onClick={detectQzPrinters}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <Printer size={14} />
                    Detect Printers
                  </button>
                </div>
                {qzStatus && <Alert type="info">{qzStatus}</Alert>}
                <FormField
                  label="Preferred QZ Tray Printer Name"
                  id="set-qz-printer"
                  placeholder="Exact printer name installed on this terminal"
                  value={form.printerPreferences?.qzPrinterName || ''}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      printerPreferences: { ...f.printerPreferences, qzPrinterName: e.target.value },
                    }))
                  }
                />
                {qzPrinters.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {qzPrinters.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            printerPreferences: { ...f.printerPreferences, qzPrinterName: p },
                          }))
                        }
                        className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium shadow-xs dark:bg-slate-800"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-slate-500">
                  Note: USB and Bluetooth thermal printer compatibility varies by device and driver. Test your target
                  printer directly before relying on unattended printing; Browser Print remains available at all times.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Live Thermal Receipt Preview */}
        <aside className="lg:col-span-5 xl:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">Live Receipt Preview</h2>
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">
                {form.defaultReceiptWidth}
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl bg-slate-100 p-4 dark:bg-slate-950">
              <ReceiptPaper sale={SAMPLE_SALE} business={form} paperWidth={form.defaultReceiptWidth} />
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
