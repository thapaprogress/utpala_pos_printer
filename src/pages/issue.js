/**
 * Utpala POS — Page: Issue Ticket (Phase 5 — SUNMI V3 Integration)
 * QR Code + GPS + Camera + Thermal Print + Hardware Scanner
 */
import { iconRaw } from '../icons.js';
import { addTicket, getSetting } from '../store.js';
import { toast, navigate } from '../main.js';
import { generateQRDataURL } from '../qrcode.js';
import { getCurrentLocation, formatLocation } from '../gps.js';
import { capturePhoto } from '../camera.js';
import { printReceipt, getReceiptPreviewHTML } from '../printer.js';
import { isSunmiScanner, startScanListener, triggerScan } from '../scanner.js';

const DEFAULT_VEHICLE_TYPES = [
  { name: 'Bike', rate: 20, icon: 'bike' },
  { name: 'Car', rate: 50, icon: 'car' },
  { name: 'Auto', rate: 30, icon: 'auto' },
  { name: 'Bus', rate: 80, icon: 'bus' },
  { name: 'Truck', rate: 100, icon: 'truck' },
  { name: 'Cycle', rate: 10, icon: 'cycle' },
];

function genId() {
  return 'TKT-' + Date.now().toString(36).toUpperCase();
}

export async function renderIssueTicket() {
  const rates = await getSetting('vehicle_rates', DEFAULT_VEHICLE_TYPES);

  return `
    <div class="fade-up">
      <h1 class="page-title">${iconRaw('ticket')} Issue New Ticket</h1>
      <div class="ticket-layout">
        <div class="card">
          <form id="ticket-form">
            <div class="form-group">
              <label class="form-label">Vehicle Number *</label>
              <div class="input-with-scan">
                <input class="form-input" type="text" id="inp-vehicle-no"
                       placeholder="e.g. BA 12 PA 4567" required autocomplete="off"
                       style="text-transform:uppercase; font-size:1.1rem; letter-spacing:1px;">
                <button type="button" class="btn btn--ghost btn--sm" id="btn-scan-vehicle" title="Scan with hardware scanner">
                  ${iconRaw('search')} Scan
                </button>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Select Vehicle Type *</label>
              <div class="type-grid">
                ${rates.map((v, i) => `
                  <button type="button" class="type-btn ${i === 1 ? 'selected' : ''}" data-type="${v.name}" data-rate="${v.rate}">
                    ${iconRaw(v.name.toLowerCase()) || iconRaw('car')}
                    <span>${v.name}</span>
                    <small>Rs. ${v.rate}/hr</small>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="form-row">
              <div class="form-group" style="flex:1;">
                <label class="form-label">Payment Mode</label>
                <select class="form-select" id="inp-payment">
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Free">Free / Pass</option>
                </select>
              </div>
            </div>

            <!-- GPS & Camera Row -->
            <div class="hw-actions">
              <button type="button" class="btn btn--ghost btn--sm" id="btn-gps">
                ${iconRaw('search')} Get GPS Location
              </button>
              <button type="button" class="btn btn--ghost btn--sm" id="btn-camera">
                ${iconRaw('plus')} Take Vehicle Photo
              </button>
            </div>

            <div id="hw-status" class="hw-status">
              <div id="gps-status" class="hw-chip">📍 GPS: Waiting...</div>
              <div id="photo-status" class="hw-chip">📷 Photo: None</div>
            </div>

            <!-- Photo preview -->
            <div id="photo-preview-wrap" class="photo-preview-wrap" style="display:none;">
              <img id="photo-preview-img" class="photo-preview-img" alt="Vehicle photo">
              <button type="button" class="btn btn--danger btn--sm" id="btn-remove-photo" style="margin-top:8px;">Remove Photo</button>
            </div>

            <button type="submit" class="btn btn--primary" style="width:100%;margin-top:16px;padding:14px;" id="btn-submit">
              ${iconRaw('printer')} Generate Ticket, Print & Save
            </button>
          </form>
        </div>

        <!-- Live Ticket Preview -->
        <div>
          <div class="ticket-preview" id="ticket-live-preview">
            <div class="ticket-preview__header">UTPALA PARKING</div>
            <div class="ticket-preview__sub">Smart Parking System</div>
            <hr class="ticket-preview__divider">
            <div class="ticket-preview__id" id="prev-id">---</div>
            <hr class="ticket-preview__divider">
            <div class="ticket-preview__row"><span>Vehicle:</span><span id="prev-vno">----</span></div>
            <div class="ticket-preview__row"><span>Type:</span><span id="prev-type">Car</span></div>
            <div class="ticket-preview__row"><span>Rate:</span><span id="prev-rate">Rs. 50/hr</span></div>
            <hr class="ticket-preview__divider">
            <div class="ticket-preview__row"><span>Entry:</span><span id="prev-time">${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span></div>
            <div class="ticket-preview__row"><span>Date:</span><span>${new Date().toLocaleDateString('en-IN')}</span></div>
            <div class="ticket-preview__row" id="prev-gps-row" style="display:none;"><span>GPS:</span><span id="prev-gps" style="font-size:0.7rem;">—</span></div>
            <hr class="ticket-preview__divider">
            <div class="ticket-preview__qr" id="prev-qr-area">[ QR CODE ]</div>
            <div style="margin-top:8px;font-size:0.6rem;color:#999;">Keep this ticket safe</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function attachIssueTicketListeners() {
  const form = document.getElementById('ticket-form');
  const typeButtons = document.querySelectorAll('.type-btn');
  const vehicleInput = document.getElementById('inp-vehicle-no');

  let selectedType = 'Car';
  let selectedRate = 50;
  let currentLocation = null;
  let currentPhoto = null;
  let currentQR = null;
  const ticketId = genId();

  // Show ticket ID in preview
  document.getElementById('prev-id').textContent = ticketId;

  // ---- SUNMI Hardware Scanner ----
  let cleanupScan = null;
  (async () => {
    const hasSunmi = await isSunmiScanner();
    if (hasSunmi) {
      // Listen for hardware scan results
      cleanupScan = startScanListener((data) => {
        vehicleInput.value = data.toUpperCase();
        document.getElementById('prev-vno').textContent = data.toUpperCase();
        updateQRPreview();
        toast('📷 Vehicle scanned: ' + data, 'success');
      });
    }
  })();

  // Scan button (triggers hardware scanner or shows message)
  document.getElementById('btn-scan-vehicle')?.addEventListener('click', async () => {
    const hasSunmi = await isSunmiScanner();
    if (hasSunmi) {
      triggerScan();
      toast('Point scanner at barcode...', 'info');
    } else {
      toast('Hardware scanner not available on this device', 'error');
    }
  });

  // Vehicle type selection
  typeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      typeButtons.forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedType = btn.dataset.type;
      selectedRate = parseInt(btn.dataset.rate);
      document.getElementById('prev-type').textContent = selectedType;
      document.getElementById('prev-rate').textContent = `Rs. ${selectedRate}/hr`;
      updateQRPreview();
    });
  });

  // Live preview for vehicle number
  vehicleInput.addEventListener('input', () => {
    const val = vehicleInput.value.toUpperCase();
    document.getElementById('prev-vno').textContent = val || '----';
    updateQRPreview();
  });

  // GPS button
  document.getElementById('btn-gps').addEventListener('click', async () => {
    const gpsChip = document.getElementById('gps-status');
    gpsChip.textContent = '📍 GPS: Acquiring...';
    gpsChip.classList.add('hw-chip--loading');

    currentLocation = await getCurrentLocation();

    if (currentLocation) {
      const locStr = formatLocation(currentLocation);
      gpsChip.textContent = `📍 ${locStr}`;
      gpsChip.classList.remove('hw-chip--loading');
      gpsChip.classList.add('hw-chip--ok');
      document.getElementById('prev-gps').textContent = locStr;
      document.getElementById('prev-gps-row').style.display = 'flex';
      toast('GPS location captured!', 'success');
    } else {
      gpsChip.textContent = '📍 GPS: Unavailable';
      gpsChip.classList.remove('hw-chip--loading');
      gpsChip.classList.add('hw-chip--err');
      toast('Could not get GPS location', 'error');
    }
  });

  // Camera button
  document.getElementById('btn-camera').addEventListener('click', async () => {
    const photoChip = document.getElementById('photo-status');
    photoChip.textContent = '📷 Capturing...';

    currentPhoto = await capturePhoto();

    if (currentPhoto) {
      photoChip.textContent = '📷 Photo captured ✓';
      photoChip.classList.add('hw-chip--ok');
      document.getElementById('photo-preview-wrap').style.display = 'block';
      document.getElementById('photo-preview-img').src = currentPhoto;
      toast('Vehicle photo captured!', 'success');
    } else {
      photoChip.textContent = '📷 Photo: Cancelled';
      toast('Photo capture cancelled', 'error');
    }
  });

  // Remove photo
  document.getElementById('btn-remove-photo')?.addEventListener('click', () => {
    currentPhoto = null;
    document.getElementById('photo-preview-wrap').style.display = 'none';
    document.getElementById('photo-status').textContent = '📷 Photo: None';
    document.getElementById('photo-status').classList.remove('hw-chip--ok');
  });

  // Update QR preview live
  async function updateQRPreview() {
    const vehicleNo = vehicleInput.value.trim().toUpperCase();
    if (vehicleNo.length < 3) return;

    const tempTicket = {
      id: ticketId,
      vehicleNo,
      type: selectedType,
      rate: selectedRate,
      entryTime: Date.now(),
    };

    currentQR = await generateQRDataURL(tempTicket);
    if (currentQR) {
      document.getElementById('prev-qr-area').innerHTML =
        `<img src="${currentQR}" style="width:90px;height:90px;" alt="QR">`;
    }
  }

  // Form submit — full flow
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const vehicleNo = vehicleInput.value.trim().toUpperCase();
    if (!vehicleNo) return;

    const submitBtn = document.getElementById('btn-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Generating...';

    const ticket = {
      id: ticketId,
      vehicleNo,
      type: selectedType,
      rate: selectedRate,
      payment: document.getElementById('inp-payment').value,
      entryTime: Date.now(),
      status: 'Active',
      location: currentLocation || null,
      photo: currentPhoto || null,
    };

    // Generate final QR
    const qrUrl = await generateQRDataURL(ticket);
    ticket.qrDataUrl = qrUrl;

    // Save to DB
    await addTicket(ticket);

    // Print receipt
    try {
      printReceipt(ticket, qrUrl);
    } catch (err) {
      console.warn('Print failed:', err);
    }

    toast(`✅ Ticket ${ticket.id} issued for ${vehicleNo}`, 'success');

    // Small delay so user sees the toast
    setTimeout(() => navigate('active'), 800);
  });
}
