/**
 * Utpala POS — SUNMI Hardware Scanner Module
 * Bridges the SUNMI V3's professional 2D scan head into the web app.
 *
 * On SUNMI devices:
 *   - Listens for hardware scan trigger (orange side buttons)
 *   - Receives barcode/QR data via native BroadcastReceiver → Capacitor event
 *
 * On non-SUNMI devices:
 *   - Falls back to manual text entry (no-op)
 */
import { registerPlugin } from '@capacitor/core';

const SunmiHardware = registerPlugin('SunmiHardware');

let scanCallback = null;
let listenerRegistered = false;
let _isSunmi = null;

/**
 * Check if running on a SUNMI device with hardware scanner.
 * Caches the result after first call.
 */
export async function isSunmiScanner() {
  if (_isSunmi !== null) return _isSunmi;
  try {
    const result = await SunmiHardware.isScannerAvailable();
    _isSunmi = result.available === true;
  } catch {
    _isSunmi = false;
  }
  return _isSunmi;
}

/**
 * Check if the SUNMI thermal printer is available.
 */
export async function isSunmiPrinter() {
  try {
    const result = await SunmiHardware.isPrinterAvailable();
    return result.available === true;
  } catch {
    return false;
  }
}

/**
 * Start listening for hardware scan results.
 * @param {function(string)} callback — called with the scanned string data
 * @returns {function} cleanup function to stop listening
 */
export function startScanListener(callback) {
  scanCallback = callback;

  if (!listenerRegistered) {
    SunmiHardware.addListener('onScanResult', (event) => {
      if (scanCallback && event.data) {
        scanCallback(event.data);
      }
    });
    listenerRegistered = true;
  }

  return () => { scanCallback = null; };
}

/**
 * Programmatically trigger the SUNMI scan head (e.g. from a software button).
 */
export async function triggerScan() {
  try {
    await SunmiHardware.triggerScan();
  } catch (e) {
    console.warn('triggerScan failed (not SUNMI?):', e);
  }
}
