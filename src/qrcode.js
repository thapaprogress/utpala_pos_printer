/**
 * Utpala POS — QR Code Generator
 * Generates QR codes as canvas or data URL for tickets.
 */
import QRCode from 'qrcode';

/**
 * Generate a QR code data URL (base64 PNG) for a ticket.
 * The QR encodes a JSON payload with ticket ID, vehicle, entry time.
 */
export async function generateQRDataURL(ticket) {
  const payload = JSON.stringify({
    id: ticket.id,
    v: ticket.vehicleNo,
    t: ticket.type,
    e: ticket.entryTime,
    r: ticket.rate,
  });

  try {
    const url = await QRCode.toDataURL(payload, {
      width: 200,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    });
    return url;
  } catch (err) {
    console.error('QR generation failed:', err);
    return null;
  }
}

/**
 * Render a QR code directly into a canvas element.
 */
export async function renderQRToCanvas(canvasElement, ticket) {
  const payload = JSON.stringify({
    id: ticket.id,
    v: ticket.vehicleNo,
    t: ticket.type,
    e: ticket.entryTime,
    r: ticket.rate,
  });

  try {
    await QRCode.toCanvas(canvasElement, payload, {
      width: 150,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    });
  } catch (err) {
    console.error('QR canvas render failed:', err);
  }
}
