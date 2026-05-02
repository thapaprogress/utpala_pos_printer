/**
 * Utpala POS — Camera Module
 * Uses Capacitor Camera on Android, falls back to file input in browser.
 */

let Camera = null;
let CameraResultType = null;
let CameraSource = null;

async function loadCapacitorCamera() {
  try {
    const mod = await import('@capacitor/camera');
    Camera = mod.Camera;
    CameraResultType = mod.CameraResultType;
    CameraSource = mod.CameraSource;
  } catch {
    Camera = null;
  }
}

/**
 * Capture a photo using Capacitor Camera or file input fallback.
 * Returns a base64 data URL string or null.
 */
export async function capturePhoto() {
  if (!Camera) await loadCapacitorCamera();

  if (Camera) {
    try {
      const photo = await Camera.getPhoto({
        quality: 70,
        width: 800,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
      });
      return photo.dataUrl;
    } catch (err) {
      console.warn('Capacitor Camera failed:', err.message);
    }
  }

  // Fallback: browser file input
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.capture = 'environment';
    input.style.display = 'none';
    document.body.appendChild(input);

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); input.remove(); return; }

      const reader = new FileReader();
      reader.onload = () => {
        resolve(reader.result);
        input.remove();
      };
      reader.onerror = () => { resolve(null); input.remove(); };
      reader.readAsDataURL(file);
    });

    input.addEventListener('cancel', () => { resolve(null); input.remove(); });
    input.click();
  });
}

/**
 * Pick a photo from gallery.
 */
export async function pickFromGallery() {
  if (!Camera) await loadCapacitorCamera();

  if (Camera) {
    try {
      const photo = await Camera.getPhoto({
        quality: 70,
        width: 800,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Photos,
      });
      return photo.dataUrl;
    } catch (err) {
      console.warn('Capacitor Gallery failed:', err.message);
    }
  }

  // Fallback: browser file input (no capture attribute)
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); input.remove(); return; }
      const reader = new FileReader();
      reader.onload = () => { resolve(reader.result); input.remove(); };
      reader.onerror = () => { resolve(null); input.remove(); };
      reader.readAsDataURL(file);
    });

    input.addEventListener('cancel', () => { resolve(null); input.remove(); });
    input.click();
  });
}
