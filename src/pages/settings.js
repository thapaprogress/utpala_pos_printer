/**
 * Utpala POS — Page: Settings (Phase 4 — Enhanced Rate Engine)
 */
import { iconRaw } from '../icons.js';
import { toast } from '../main.js';
import { getSetting, setSetting, getRates, saveRates, getAllTickets, getAllShifts } from '../store.js';

export async function renderSettings() {
  const rates = await getRates();
  const bizName = await getSetting('biz_name', 'Utpala Parking');
  const bizAddr = await getSetting('biz_addr', '');
  const bizPhone = await getSetting('biz_phone', '');

  // App stats
  const allTickets = await getAllTickets();
  const allShifts = await getAllShifts();
  const totalRevenue = allTickets.filter(t => t.status === 'Exited').reduce((s, t) => s + (t.charge || 0), 0);

  return `
    <div class="fade-up">
      <h1 class="page-title">${iconRaw('settings')} Settings</h1>

      <div class="settings-grid">
        <!-- Rate Engine -->
        <div class="card">
          <h3 style="margin-bottom: 18px; display:flex; align-items:center; gap:8px;">
            ${iconRaw('wallet')} Parking Rates (per hour)
          </h3>
          <p style="font-size:0.8rem;color:var(--c-text-dim);margin-bottom:16px;">
            Configure hourly rates for each vehicle type. Changes apply to all new tickets immediately.
          </p>
          ${rates.map(v => `
            <div class="rate-row">
              <span style="display:flex;align-items:center;gap:8px;">
                ${iconRaw(v.name.toLowerCase()) || iconRaw('car')}
                <strong>${v.name}</strong>
              </span>
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="color:var(--c-text-dim);font-size:0.85rem;">Rs.</span>
                <input type="number" value="${v.rate}" data-vehicle="${v.name}" class="rate-input" min="0" step="5">
                <span style="color:var(--c-text-dim);font-size:0.85rem;">/hr</span>
              </div>
            </div>
          `).join('')}
          <button class="btn btn--primary" style="width:100%;margin-top:16px;" id="btn-save-rates">
            ${iconRaw('check')} Save Rates
          </button>
        </div>

        <!-- Printer Configuration -->
        <div class="card">
          <h3 style="margin-bottom: 18px; display:flex; align-items:center; gap:8px;">
            ${iconRaw('printer')} Printer Configuration
          </h3>
          <div class="form-group">
            <label class="form-label">Default Printer</label>
            <select class="form-select" id="sel-printer">
              <option>Thermal XP-58 (USB)</option>
              <option>Bluetooth Printer V2</option>
              <option>None (Preview Only)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Paper Width</label>
            <select class="form-select">
              <option>58mm</option>
              <option>80mm</option>
            </select>
          </div>
          <button class="btn btn--ghost" id="btn-test-print" style="width:100%;">
            ${iconRaw('printer')} Test Print
          </button>
        </div>

        <!-- Business Info -->
        <div class="card">
          <h3 style="margin-bottom: 18px; display:flex; align-items:center; gap:8px;">
            ${iconRaw('user')} Business Info
          </h3>
          <div class="form-group">
            <label class="form-label">Parking Name</label>
            <input class="form-input" value="${bizName}" id="inp-biz-name">
          </div>
          <div class="form-group">
            <label class="form-label">Address</label>
            <input class="form-input" placeholder="Enter address" value="${bizAddr}" id="inp-biz-addr">
          </div>
          <div class="form-group">
            <label class="form-label">Contact Number</label>
            <input class="form-input" type="tel" placeholder="+977-XXXXXXXXXX" value="${bizPhone}" id="inp-biz-phone">
          </div>
          <button class="btn btn--primary" style="width:100%;" id="btn-save-biz">
            ${iconRaw('check')} Save Info
          </button>
        </div>

        <!-- Data Management -->
        <div class="card">
          <h3 style="margin-bottom: 18px; display:flex; align-items:center; gap:8px;">
            ${iconRaw('download')} Data Management
          </h3>
          <div style="display:grid;gap:12px;">
            <button class="btn btn--ghost" id="btn-export-all" style="width:100%;">
              ${iconRaw('download')} Export All Data (CSV)
            </button>
            <button class="btn btn--danger" id="btn-clear-data" style="width:100%;">
              ${iconRaw('x')} Clear All Data
            </button>
          </div>
          <div style="margin-top:16px;padding:14px;background:rgba(0,0,0,0.2);border-radius:var(--r-md);">
            <div style="font-size:0.82rem;color:var(--c-text-dim);display:grid;gap:6px;">
              <div style="display:flex;justify-content:space-between;">
                <span>Total Tickets</span>
                <strong>${allTickets.length}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;">
                <span>Total Shifts</span>
                <strong>${allShifts.length}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;">
                <span>Lifetime Revenue</span>
                <strong style="color:var(--c-success);">Rs. ${totalRevenue.toLocaleString()}</strong>
              </div>
            </div>
          </div>
        </div>

        <!-- About -->
        <div class="card">
          <h3 style="margin-bottom: 18px;">About</h3>
          <p style="color:var(--c-text-muted);font-size:0.88rem;line-height:1.7;">
            <strong>Utpala POS</strong> v0.4.0<br>
            Premium Parking Management System<br><br>
            Built with ❤️ for smart parking operations.<br>
            Offline-first • Android Ready • No Registration Required
          </p>
          <div style="margin-top:16px;padding:10px;background:rgba(99,102,241,0.08);border-radius:var(--r-sm);font-size:0.78rem;color:var(--c-primary);">
            Phase 4: Business Logic Complete ✓<br>
            Rate Engine • Payment Tracking • Shifts • Reports • Export
          </div>
        </div>
      </div>
    </div>
  `;
}

export function attachSettingsListeners() {
  // Save rates
  document.getElementById('btn-save-rates')?.addEventListener('click', async () => {
    const inputs = document.querySelectorAll('.rate-input');
    const currentRates = await getRates();
    const newRates = Array.from(inputs).map(inp => {
      const existing = currentRates.find(r => r.name === inp.dataset.vehicle);
      return {
        name: inp.dataset.vehicle,
        rate: Math.max(0, Number(inp.value) || 0),
        icon: existing ? existing.icon : inp.dataset.vehicle.toLowerCase(),
      };
    });
    await saveRates(newRates);
    toast('✅ Rates saved! New rates will apply to all new tickets.', 'success');
  });

  // Test print
  document.getElementById('btn-test-print')?.addEventListener('click', () => {
    toast('🖨️ Test print sent to printer...', 'success');
  });

  // Save business info
  document.getElementById('btn-save-biz')?.addEventListener('click', async () => {
    await setSetting('biz_name', document.getElementById('inp-biz-name').value);
    await setSetting('biz_addr', document.getElementById('inp-biz-addr').value);
    await setSetting('biz_phone', document.getElementById('inp-biz-phone').value);
    toast('✅ Business info updated!', 'success');
  });

  // Export all data
  document.getElementById('btn-export-all')?.addEventListener('click', async () => {
    const allTickets = await getAllTickets();
    const headers = ['Ticket ID', 'Vehicle No', 'Type', 'Rate', 'Payment', 'Entry Time', 'Exit Time', 'Duration', 'Charge', 'Status', 'Operator', 'Shift'];
    const rows = allTickets.map(t => [
      t.id, t.vehicleNo, t.type, t.rate, t.payment || 'Cash',
      new Date(t.entryTime).toLocaleString('en-IN'),
      t.exitTime ? new Date(t.exitTime).toLocaleString('en-IN') : '',
      t.durationHours || '', t.charge || '', t.status,
      t.operatorName || '', t.shiftId || '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `utpala_all_data_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('📄 All data exported!', 'success');
  });

  // Clear data
  document.getElementById('btn-clear-data')?.addEventListener('click', async () => {
    if (confirm('⚠️ This will permanently delete ALL tickets, shifts, and settings.\n\nAre you absolutely sure?')) {
      if (confirm('FINAL WARNING: This cannot be undone. Proceed?')) {
        const req = indexedDB.deleteDatabase('utpala_pos');
        req.onsuccess = () => {
          toast('🗑️ All data cleared. Reloading...', 'success');
          setTimeout(() => location.reload(), 1000);
        };
      }
    }
  });
}
