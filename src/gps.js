/**
 * Utpala POS — GPS / Geolocation Module
 * Uses Capacitor Geolocation on Android, falls back to Web API in browser.
 */

let Geolocation = null;

// Dynamically import Capacitor if available
async function loadCapacitorGeo() {
  try {
    const mod = await import('@capacitor/geolocation');
    Geolocation = mod.Geolocation;
  } catch {
    Geolocation = null;
  }
}

/**
 * Get the current GPS position.
 * Returns { lat, lng, accuracy } or null if unavailable.
 */
export async function getCurrentLocation() {
  // Try Capacitor first
  if (!Geolocation) await loadCapacitorGeo();

  if (Geolocation) {
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
      });
      return {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      };
    } catch (err) {
      console.warn('Capacitor GPS failed, trying Web API:', err.message);
    }
  }

  // Fallback to Web Geolocation API
  if ('geolocation' in navigator) {
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          });
        },
        (err) => {
          console.warn('Web GPS failed:', err.message);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  return null;
}

/**
 * Format a location object into a human-readable string.
 */
export function formatLocation(loc) {
  if (!loc) return 'N/A';
  return `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`;
}

/**
 * Get a Google Maps URL for a location.
 */
export function getMapsUrl(loc) {
  if (!loc) return '#';
  return `https://maps.google.com/?q=${loc.lat},${loc.lng}`;
}
