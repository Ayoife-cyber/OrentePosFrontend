import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';

const DEFAULT_PUBLIC_ORIGIN = 'https://orentepos-menu.vercel.app';

function getInitialBaseUrl() {
  if (typeof window === 'undefined') return `${DEFAULT_PUBLIC_ORIGIN}/order`;
  const origin = window.location.origin;
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  return `${isLocal ? DEFAULT_PUBLIC_ORIGIN : origin}/order`;
}

export default function MenuQrGenerator({ business }) {
  const toast = useToast();
  const [baseUrl, setBaseUrl] = useState(getInitialBaseUrl);
  const [tableLabel, setTableLabel] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [exporting, setExporting] = useState(false);

  const businessName = business?.businessName || 'Orente Treat and More';
  const tagline = business?.publicMenuTagline || '...Taste the sweetness, Share the delight';
  const logoSrc = business?.logo || '/brand-logo.jpg';

  const trimmedBase = baseUrl.trim().replace(/\/+$/, '') || `${DEFAULT_PUBLIC_ORIGIN}/order`;
  const cleanTable = tableLabel.trim();
  const targetUrl = cleanTable ? `${trimmedBase}?table=${encodeURIComponent(cleanTable)}` : trimmedBase;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(targetUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 600,
      color: {
        dark: '#0e1a2b',
        light: '#ffffff',
      },
    })
      .then((url) => active && setQrDataUrl(url))
      .catch(() => active && setQrDataUrl(''));
    return () => {
      active = false;
    };
  }, [targetUrl]);

  const downloadQrOnly = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    const suffix = cleanTable ? `-table-${cleanTable.replace(/[^a-z0-9_-]/gi, '')}` : '';
    link.download = `orente-menu-qr${suffix}.png`;
    link.href = qrDataUrl;
    link.click();
    toast.success('QR code PNG downloaded.');
  };

  const downloadBrandedCard = async () => {
    if (!qrDataUrl) return;
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1220;
      const ctx = canvas.getContext('2d');

      // Card background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Top navy header band
      ctx.fillStyle = '#0e1a2b';
      ctx.fillRect(0, 0, canvas.width, 300);

      // Warm amber accent strip
      ctx.fillStyle = '#f4a11d';
      ctx.fillRect(0, 300, canvas.width, 10);

      // Load & draw brand logo inside clean white rounded pill
      const loadImg = (src) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });

      try {
        const logoImg = await loadImg(logoSrc);
        const boxW = 300;
        const boxH = 135;
        const boxX = (canvas.width - boxW) / 2;
        const boxY = 34;

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 20);
        ctx.fill();

        const ratio = Math.min((boxW - 28) / logoImg.width, (boxH - 22) / logoImg.height);
        const dw = logoImg.width * ratio;
        const dh = logoImg.height * ratio;
        ctx.drawImage(logoImg, boxX + (boxW - dw) / 2, boxY + (boxH - dh) / 2, dw, dh);
      } catch {
        /* continue cleanly if logo image fails to load */
      }

      // Business name & tagline
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 38px Figtree, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(businessName.toUpperCase(), canvas.width / 2, 224, 820);

      ctx.fillStyle = '#f4a11d';
      ctx.font = 'italic 600 22px Figtree, system-ui, sans-serif';
      ctx.fillText(tagline, canvas.width / 2, 266, 820);

      // Call to action
      ctx.fillStyle = '#0e1a2b';
      ctx.font = '800 34px Figtree, system-ui, sans-serif';
      ctx.fillText('SCAN FOR DIGITAL MENU', canvas.width / 2, 382);

      ctx.fillStyle = '#475569';
      ctx.font = '500 22px Figtree, system-ui, sans-serif';
      ctx.fillText('Browse dishes & place your order straight on WhatsApp', canvas.width / 2, 422);

      // QR frame
      const qrSize = 510;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 462;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 28);
      ctx.stroke();

      const qrImg = await loadImg(qrDataUrl);
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // Optional Table badge or URL pill
      if (cleanTable) {
        const pillW = 340;
        const pillH = 64;
        const pillX = (canvas.width - pillW) / 2;
        const pillY = 1030;
        ctx.fillStyle = '#f4a11d';
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 32);
        ctx.fill();

        ctx.fillStyle = '#0e1a2b';
        ctx.font = '800 30px Figtree, system-ui, sans-serif';
        ctx.fillText(`TABLE ${cleanTable.toUpperCase()}`, canvas.width / 2, pillY + 43);
      } else {
        ctx.fillStyle = '#0e1a2b';
        ctx.font = '700 24px monospace';
        ctx.fillText(trimmedBase.replace(/^https?:\/\//i, ''), canvas.width / 2, 1072, 820);
      }

      // Footer note
      ctx.fillStyle = '#64748b';
      ctx.font = '500 20px Figtree, system-ui, sans-serif';
      ctx.fillText('Point your phone camera at the QR code to open the menu', canvas.width / 2, 1160);

      const link = document.createElement('a');
      const suffix = cleanTable ? `-table-${cleanTable.replace(/[^a-z0-9_-]/gi, '')}` : '';
      link.download = `orente-table-qr-card${suffix}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success('Branded print-ready QR table card downloaded!');
    } catch {
      toast.error('Could not generate branded QR card. Try "QR Image Only".');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
      <div className="flex items-center gap-2">
        <QrCode size={17} className="text-amber" />
        <h3 className="text-sm font-bold">Public Menu QR Code (Print for Tables &amp; Flyers)</h3>
      </div>

      <div className="flex flex-col items-start gap-5 sm:flex-row">
        {/* Live QR preview */}
        <div className="flex shrink-0 flex-col items-center rounded-2xl border border-slate-200 bg-white p-3.5 text-ink shadow-xs dark:border-slate-700">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="Public menu QR code" className="h-40 w-40 rounded-lg object-contain" />
          ) : (
            <div className="flex h-40 w-40 items-center justify-center text-xs text-slate-400">Generating…</div>
          )}
          <span className="mt-2 rounded-full bg-ink px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber">
            {cleanTable ? `Table ${cleanTable}` : 'Scan for Menu'}
          </span>
        </div>

        {/* Controls & downloads */}
        <div className="min-w-0 flex-1 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="qr-base-url" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Public menu link
              </label>
              <input
                id="qr-base-url"
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label htmlFor="qr-table" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Table # (optional)
              </label>
              <input
                id="qr-table"
                type="text"
                placeholder="Leave blank, or e.g. 5 / VIP 1"
                value={tableLabel}
                onChange={(e) => setTableLabel(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-amber focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Scanning a table-specific QR code automatically selects <strong>Dine-in</strong> and pre-fills that table
            number on the customer&apos;s order.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!qrDataUrl || exporting}
              onClick={downloadBrandedCard}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber px-3.5 text-xs font-bold text-ink transition-colors hover:bg-amber-deep hover:text-white disabled:opacity-60"
            >
              <Download size={14} />
              {exporting ? 'Preparing card…' : 'Download Branded Table Card (PNG)'}
            </button>
            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={downloadQrOnly}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download size={14} />
              QR Image Only
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
