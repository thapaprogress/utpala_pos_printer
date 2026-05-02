/**
 * Utpala POS — Thermal Printer Module
 * v0.5.0 — SUNMI V3 Native + Web Fallback
 *
 * Priority chain:
 *   1. SUNMI native printer (via SunmiHardware Capacitor plugin)
 *   2. window.print() fallback (generic Android / browser)
 */
import { registerPlugin } from '@capacitor/core';

const SunmiHardware = registerPlugin('SunmiHardware');

/**
 * Generate receipt HTML optimized for 58mm thermal printers.
 */
function buildReceiptHTML(ticket, qrDataUrl) {
  const entryDate = new Date(ticket.entryTime);
  const dateStr = entryDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = entryDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  const locationStr = ticket.location
    ? `${ticket.location.lat.toFixed(4)}, ${ticket.location.lng.toFixed(4)}`
    : '';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Ticket ${ticket.id}</title>
      <style>
        @page {
          size: 58mm auto;
          margin: 0;
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: 'Courier New', Courier, monospace;
          font-size: 12px;
          width: 58mm;
          padding: 4mm;
          color: #000;
          background: #fff;
        }
        .center { text-align: center; }
        .bold { font-weight: bold; }
        .divider {
          border: none;
          border-top: 1px dashed #000;
          margin: 4px 0;
        }
        .row {
          display: flex;
          justify-content: space-between;
          padding: 2px 0;
        }
        .header {
          font-size: 16px;
          font-weight: bold;
          text-align: center;
          margin-bottom: 2px;
        }
        .sub {
          font-size: 10px;
          text-align: center;
          color: #444;
          margin-bottom: 6px;
        }
        .qr-container {
          text-align: center;
          margin: 8px 0;
        }
        .qr-container img {
          width: 35mm;
          height: 35mm;
        }
        .footer {
          text-align: center;
          font-size: 9px;
          color: #666;
          margin-top: 6px;
          padding-bottom: 8px;
        }
        .ticket-id {
          font-size: 14px;
          font-weight: bold;
          text-align: center;
          letter-spacing: 1px;
          margin: 4px 0;
        }
        @media print {
          body { width: 58mm; }
        }
      </style>
    </head>
    <body>
      <div class="header">UTPALA PARKING</div>
      <div class="sub">Smart Parking System</div>
      <hr class="divider">

      <div class="ticket-id">${ticket.id}</div>
      <hr class="divider">

      <div class="row"><span>Vehicle:</span><span class="bold">${ticket.vehicleNo}</span></div>
      <div class="row"><span>Type:</span><span>${ticket.type}</span></div>
      <div class="row"><span>Rate:</span><span>Rs. ${ticket.rate}/hr</span></div>
      <div class="row"><span>Payment:</span><span>${ticket.payment || 'Cash'}</span></div>
      <hr class="divider">

      <div class="row"><span>Date:</span><span>${dateStr}</span></div>
      <div class="row"><span>Entry:</span><span class="bold">${timeStr}</span></div>
      ${locationStr ? `<div class="row"><span>GPS:</span><span style="font-size:9px">${locationStr}</span></div>` : ''}
      <hr class="divider">

      ${qrDataUrl ? `
        <div class="qr-container">
          <img src="${qrDataUrl}" alt="QR Code">
        </div>
        <div class="center" style="font-size:9px;color:#666;">Scan to verify ticket</div>
        <hr class="divider">
      ` : ''}

      <div class="footer">
        Keep this ticket safe.<br>
        Required at exit for charge calculation.<br>
        Thank you for parking with us!
      </div>
    </body>
    </html>
  `;
}

/**
 * Attempt SUNMI native printing, fall back to web print.
 */
async function tryNativePrint(ticket, qrDataUrl) {
  try {
    const result = await SunmiHardware.isPrinterAvailable();
    if (!result.available) return false;

    // SUNMI OS routes window.print() to the built-in thermal printer
    // without a print dialog — this is the most reliable path.
    // We just need to ensure the receipt HTML is correct.
    console.log('[Printer] SUNMI native printer detected, using silent print');
    return true; // signal that native is available
  } catch {
    return false;
  }
}

/**
 * Print a receipt. Tries SUNMI native first, then web fallback.
 * On SUNMI devices, window.print() routes silently to the thermal printer.
 */
export async function printReceipt(ticket, qrDataUrl) {
  const html = buildReceiptHTML(ticket, qrDataUrl);
  const isNative = await tryNativePrint(ticket, qrDataUrl);

  if (isNative) {
    // On SUNMI: use an iframe to trigger silent print
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:58mm;height:200mm;';
    document.body.appendChild(iframe);
    iframe.contentDocument.write(html);
    iframe.contentDocument.close();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => iframe.remove(), 1500);
    }, 200);
    return;
  }

  // Web fallback (non-SUNMI)
  const printWindow = window.open('', '_blank', 'width=300,height=600');
  if (!printWindow) {
    // Popup blocked — use iframe fallback
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:300px;height:600px;';
    document.body.appendChild(iframe);
    iframe.contentDocument.write(html);
    iframe.contentDocument.close();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => iframe.remove(), 1000);
    }, 300);
    return;
  }

  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.onload = () => {
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 300);
  };
}

/**
 * Generate a receipt preview as an HTML string (for inline display).
 */
export function getReceiptPreviewHTML(ticket, qrDataUrl) {
  const entryDate = new Date(ticket.entryTime || Date.now());
  const dateStr = entryDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = entryDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  return `
    <div class="ticket-preview__header">UTPALA PARKING</div>
    <div class="ticket-preview__sub">Smart Parking System</div>
    <hr class="ticket-preview__divider">
    <div class="ticket-preview__id">${ticket.id || '---'}</div>
    <hr class="ticket-preview__divider">
    <div class="ticket-preview__row"><span>Vehicle:</span><span>${ticket.vehicleNo || '----'}</span></div>
    <div class="ticket-preview__row"><span>Type:</span><span>${ticket.type || '----'}</span></div>
    <div class="ticket-preview__row"><span>Rate:</span><span>Rs. ${ticket.rate || 0}/hr</span></div>
    <hr class="ticket-preview__divider">
    <div class="ticket-preview__row"><span>Entry:</span><span>${timeStr}</span></div>
    <div class="ticket-preview__row"><span>Date:</span><span>${dateStr}</span></div>
    <hr class="ticket-preview__divider">
    ${qrDataUrl
      ? `<div class="ticket-preview__qr-img"><img src="${qrDataUrl}" alt="QR"></div>`
      : `<div class="ticket-preview__qr">[ QR CODE ]</div>`
    }
    <div style="margin-top:8px;font-size:0.6rem;color:#999;">Keep this ticket safe</div>
  `;
}
