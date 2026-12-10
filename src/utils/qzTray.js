/**
 * Optional QZ Tray integration layer for direct thermal receipt printing.
 *
 * Browser printing (window.print + CSS @media print) works out of the box.
 * QZ Tray requires the QZ Tray desktop client installed on the POS computer
 * and window.qz loaded on the page. Never assumes Bluetooth/USB works without
 * testing on the target device and printer.
 */

export function isQzScriptLoaded() {
  return typeof window !== 'undefined' && Boolean(window.qz);
}

export async function connectQz() {
  if (!isQzScriptLoaded()) {
    throw new Error('QZ Tray client library is not loaded. Use Browser Print or install QZ Tray on this terminal.');
  }
  const qz = window.qz;
  if (!qz.websocket.isActive()) {
    await qz.websocket.connect({ retries: 1, delay: 1 });
  }
  return qz;
}

export async function listQzPrinters() {
  const qz = await connectQz();
  const printers = await qz.printers.find();
  return Array.isArray(printers) ? printers : [printers].filter(Boolean);
}

export async function printHtmlViaQz({ html, printerName, widthMm = 80 }) {
  const qz = await connectQz();
  const targetPrinter = printerName || (await qz.printers.getDefault());
  if (!targetPrinter) {
    throw new Error('No QZ Tray printer selected or configured as default.');
  }

  const config = qz.configs.create(targetPrinter, {
    units: 'mm',
    size: { width: widthMm },
    margins: 0,
    scaleContent: true,
  });

  const data = [
    {
      type: 'pixel',
      format: 'html',
      flavor: 'plain',
      data: html,
    },
  ];

  await qz.print(config, data);
  return targetPrinter;
}
